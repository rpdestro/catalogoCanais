import { PROVIDERS } from '../config/providers.js';
import { isoDate } from '../lib/async.js';
import { logger } from '../lib/logger.js';
import { diffCatalog } from './catalog-diff.js';
import { normalizeName } from './tmdb/source.js';

/**
 * Busca diária: varre o catálogo de cada plataforma, compara com o dia anterior,
 * grava entradas/saídas/prévias e dispara os e-mails.
 *
 * @typedef {import('../domain/types.js').Change} Change
 * @typedef {import('../domain/types.js').ChangeKind} ChangeKind
 * @typedef {import('../domain/types.js').MediaType} MediaType
 * @typedef {import('../domain/types.js').Title} Title
 * @typedef {import('../config/providers.js').Provider} Provider
 * @typedef {import('../repositories/index.js').Repositories} Repositories
 * @typedef {import('./tmdb/source.js').CatalogSource} CatalogSource
 * @typedef {ReturnType<typeof import('./notification-service.js').createNotificationService>} NotificationService
 */

/** Execuções "running" mais antigas que isso são consideradas travadas. */
const STALE_RUN_MS = 3 * 60 * 60 * 1000;
const MEDIA_TYPES = /** @type {MediaType[]} */ (['movie', 'tv']);

/**
 * @param {{
 *   repos: Repositories,
 *   source: CatalogSource,
 *   notifications: NotificationService,
 *   maxPages: number,
 *   providers?: readonly Provider[],
 *   onFinished?: () => void,
 * }} deps
 */
export function createSyncService({ repos, source, notifications, maxPages, providers = PROVIDERS, onFinished }) {
  /** Descobre o id atual de cada plataforma no TMDB (com fallback para o id configurado). */
  async function resolveProviderIds() {
    /** @type {Map<string, number>} */
    const ids = new Map(providers.map((p) => [p.key, p.tmdbId]));
    try {
      const byName = await source.providerIdsByName();
      for (const p of providers) {
        const match = p.aliases.map(normalizeName).find((n) => byName.has(n));
        if (match) ids.set(p.key, /** @type {number} */ (byName.get(match)));
      }
    } catch (err) {
      logger.warn('Não foi possível resolver ids das plataformas; usando os configurados', {
        error: String(err),
      });
    }
    return ids;
  }

  /**
   * Compara um "catálogo" (real ou de prévias) com o snapshot e persiste o resultado.
   * @param {string} catalogKey  chave no repositório (ex.: "netflix" ou "netflix#upcoming")
   * @param {string} providerKey
   * @param {MediaType} mediaType
   * @param {Title[]} titles
   * @param {string} date
   * @param {{ addedKind: ChangeKind, trackRemovals: boolean }} mode
   * @returns {Promise<{ changes: Change[], baseline: boolean, removalsSkipped: boolean, total: number }>}
   */
  async function reconcile(catalogKey, providerKey, mediaType, titles, date, mode) {
    const previous = await repos.catalog.activeIds(catalogKey, mediaType);
    const diff = diffCatalog(previous, titles, { minRatio: mode.trackRemovals ? 0.5 : 0 });
    await repos.catalog.upsertSeen(catalogKey, mediaType, titles, date);
    const removed = await repos.catalog.markRemoved(catalogKey, mediaType, diff.removedIds, date);

    /** @param {Title} t @param {ChangeKind} kind @returns {Change} */
    const toChange = (t, kind) => ({
      tmdbId: t.tmdbId,
      mediaType: t.mediaType,
      title: t.title,
      overview: t.overview,
      posterPath: t.posterPath,
      backdropPath: t.backdropPath,
      releaseDate: t.releaseDate,
      voteAverage: t.voteAverage,
      popularity: t.popularity,
      provider: providerKey,
      kind,
      date,
    });

    const changes = [
      ...diff.added.map((t) => toChange(t, mode.addedKind)),
      ...(mode.trackRemovals ? removed.map((t) => toChange(t, 'removed')) : []),
    ];
    return { changes, baseline: diff.baseline, removalsSkipped: diff.removalsSkipped, total: titles.length };
  }

  /**
   * @param {{ date?: string, notify?: boolean }} [options]
   */
  async function runDaily({ date = isoDate(), notify = true } = {}) {
    const running = await repos.jobRuns.running();
    if (running && Date.now() - new Date(running.startedAt).getTime() < STALE_RUN_MS) {
      return { status: /** @type {const} */ ('already-running'), runId: running.id };
    }
    if (running) await repos.jobRuns.finish(running.id, { status: 'failed', error: 'Execução travada' });

    const run = await repos.jobRuns.start();
    const started = Date.now();
    logger.info('Busca diária iniciada', { runId: run.id, date });

    try {
      const ids = await resolveProviderIds();
      /** @type {Change[]} */
      const allChanges = [];
      /** @type {Record<string, unknown>} */
      const perProvider = {};

      for (const p of providers) {
        const providerId = /** @type {number} */ (ids.get(p.key));
        /** @type {Record<string, unknown>} */
        const info = { tmdbId: providerId };

        for (const mediaType of MEDIA_TYPES) {
          try {
            const titles = await source.crawlCatalog({ providerId, mediaType, maxPages });
            const r = await reconcile(p.key, p.key, mediaType, titles, date, {
              addedKind: 'added',
              trackRemovals: true,
            });
            allChanges.push(...r.changes);
            info[mediaType] = {
              total: r.total,
              added: r.changes.filter((c) => c.kind === 'added').length,
              removed: r.changes.filter((c) => c.kind === 'removed').length,
              baseline: r.baseline,
              removalsSkipped: r.removalsSkipped,
            };
          } catch (err) {
            // Falha em uma plataforma não derruba as outras.
            info[mediaType] = { error: String(err) };
            logger.error('Falha na varredura', { provider: p.key, mediaType, error: String(err) });
          }
        }

        try {
          const upcoming = await source.upcomingSeries(p.networkIds);
          const r = await reconcile(`${p.key}#upcoming`, p.key, 'tv', upcoming, date, {
            addedKind: 'upcoming',
            trackRemovals: false,
          });
          allChanges.push(...r.changes);
          info.upcoming = { total: r.total, new: r.changes.length, baseline: r.baseline };
        } catch (err) {
          info.upcoming = { error: String(err) };
          logger.error('Falha nas prévias', { provider: p.key, error: String(err) });
        }

        perProvider[p.key] = info;
      }

      await repos.changes.insertMany(allChanges);
      const emails = notify
        ? await notifications.sendDailyDigest(allChanges, date)
        : { sent: 0, skipped: 0, failed: 0 };

      const stats = {
        date,
        durationMs: Date.now() - started,
        changes: allChanges.length,
        emails,
        providers: perProvider,
      };
      await repos.jobRuns.finish(run.id, { status: 'success', stats });
      logger.info('Busca diária concluída', { runId: run.id, changes: allChanges.length, emails });
      onFinished?.();
      return { status: /** @type {const} */ ('success'), runId: run.id, stats };
    } catch (err) {
      await repos.jobRuns.finish(run.id, { status: 'failed', error: String(err) });
      logger.error('Busca diária falhou', { runId: run.id, error: String(err) });
      throw err;
    }
  }

  return { runDaily };
}

/** @typedef {ReturnType<typeof createSyncService>} SyncService */
