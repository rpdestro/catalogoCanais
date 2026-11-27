import { PROVIDERS, getProvider } from '../config/providers.js';
import { daysFrom, isoDate, mapLimit } from '../lib/async.js';
import { TtlCache } from '../lib/cache.js';
import { notFound } from '../lib/http-error.js';

/**
 * Consultas usadas pelas telas. Lê do banco (mudanças detectadas) e do TMDB (rankings,
 * lançamentos, prévias), com cache em memória para não estourar limites da API.
 *
 * @typedef {import('../domain/types.js').Title} Title
 * @typedef {import('../domain/types.js').Change} Change
 * @typedef {import('../domain/types.js').MediaType} MediaType
 * @typedef {import('../repositories/index.js').Repositories} Repositories
 * @typedef {import('./tmdb/source.js').CatalogSource} CatalogSource
 * @typedef {{ id: string, title: string, subtitle?: string, provider?: string, items: (Title & { provider?: string, kind?: string })[] }} Row
 */

const SIX_HOURS = 6 * 60 * 60 * 1000;

/** @param {{ repos: Repositories, source: CatalogSource, cacheTtlMs?: number }} deps */
export function createCatalogService({ repos, source, cacheTtlMs = SIX_HOURS }) {
  const cache = new TtlCache(cacheTtlMs);

  /** Ranking por popularidade no TMDB, restrito ao catálogo de assinatura da plataforma. */
  async function topFor(/** @type {import('../config/providers.js').Provider} */ p, /** @type {MediaType} */ mediaType) {
    return cache.wrap(`top:${p.key}:${mediaType}`, async () => {
      const { results } = await source.discover({ providerId: p.tmdbId, mediaType, sort: 'popularity' });
      return results.slice(0, 20);
    });
  }

  /** Lançamentos (estreias dos últimos 45 dias) já disponíveis na plataforma. */
  async function freshReleases(/** @type {import('../config/providers.js').Provider} */ p) {
    return cache.wrap(`fresh:${p.key}`, async () => {
      const releasedAfter = isoDate(daysFrom(-45));
      const [movies, tv] = await Promise.all(
        /** @type {MediaType[]} */ (['movie', 'tv']).map((mediaType) =>
          source.discover({ providerId: p.tmdbId, mediaType, sort: 'popularity', releasedAfter }),
        ),
      );
      return [...movies.results, ...tv.results].sort((a, b) => b.popularity - a.popularity).slice(0, 20);
    });
  }

  async function upcomingFor(/** @type {import('../config/providers.js').Provider} */ p) {
    return cache.wrap(`upcoming:${p.key}`, () => source.upcomingSeries(p.networkIds));
  }

  /** @param {Change[]} changes */
  const dedupe = (changes) => {
    const seen = new Set();
    return changes.filter((c) => {
      const k = `${c.mediaType}:${c.tmdbId}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  return {
    clearCache: () => cache.clear(),

    /** Tela inicial: destaque + fileiras estilo streaming. */
    async home() {
      const since = isoDate(daysFrom(-7));
      const [added, removed, upcoming] = await Promise.all([
        repos.changes.list({ kind: 'added', since, limit: 300 }),
        repos.changes.list({ kind: 'removed', since, limit: 60 }),
        repos.changes.list({ kind: 'upcoming', since: isoDate(daysFrom(-30)), limit: 60 }),
      ]);

      /** @type {Row[]} */
      const rows = [];
      if (added.length) {
        rows.push({ id: 'new-all', title: 'Novidades da semana', items: dedupe(added).slice(0, 30) });
      }
      for (const p of PROVIDERS) {
        const items = added.filter((c) => c.provider === p.key);
        if (items.length) rows.push({ id: `new-${p.key}`, title: `Chegou na ${p.name}`, provider: p.key, items: items.slice(0, 30) });
      }
      const top = await mapLimit(PROVIDERS, 3, async (p) => ({ p, items: await topFor(p, 'tv') }));
      for (const { p, items } of top) {
        rows.push({ id: `top-${p.key}`, title: `Em alta na ${p.name}`, provider: p.key, items });
      }
      if (upcoming.length) {
        rows.push({ id: 'upcoming', title: 'Em breve', subtitle: 'Prévias de lançamentos', items: dedupe(upcoming).slice(0, 30) });
      }
      if (removed.length) {
        rows.push({ id: 'removed', title: 'Saíram recentemente', items: removed.slice(0, 30) });
      }

      // Destaque: o título mais popular, preferindo os que têm imagem de fundo.
      const heroPool = [...added, ...top.flatMap((t) => t.items)];
      const hero =
        heroPool.sort((a, b) => Number(!!b.backdropPath) - Number(!!a.backdropPath) || b.popularity - a.popularity)[0] ||
        null;
      const latestRun = await repos.jobRuns.latest();
      return { hero, rows, lastSync: latestRun?.finishedAt || null };
    },

    /** Mais vistos por plataforma (popularidade TMDB). */
    async top(/** @type {MediaType} */ mediaType) {
      const result = await mapLimit(PROVIDERS, 3, async (p) => ({
        provider: p.key,
        name: p.name,
        color: p.color,
        items: await topFor(p, mediaType),
      }));
      return { mediaType, providers: result };
    },

    /** Lançamentos: o que entrou recentemente, estreias e prévias por plataforma. */
    async releases(/** @type {string | undefined} */ providerKey) {
      const list = providerKey ? [getProvider(providerKey)].filter((p) => p !== undefined) : PROVIDERS;
      if (!list.length) throw notFound('Plataforma desconhecida.');
      const since = isoDate(daysFrom(-30));
      const providers = await mapLimit(list, 3, async (p) => {
        const [arrivals, fresh, upcoming] = await Promise.all([
          repos.changes.list({ provider: p.key, kind: 'added', since, limit: 40 }),
          freshReleases(p),
          upcomingFor(p),
        ]);
        return { provider: p.key, name: p.name, color: p.color, arrivals, fresh, upcoming };
      });
      const upcomingMovies = await cache.wrap('upcoming:movies', () => source.upcomingMovies());
      return { providers, upcomingMovies };
    },

    /** @param {{ provider?: string, kind?: import('../domain/types.js').ChangeKind, days?: number }} q */
    async changes({ provider, kind, days = 30 }) {
      return repos.changes.list({ provider, kind, since: isoDate(daysFrom(-days)), limit: 500 });
    },

    /** @param {MediaType} mediaType @param {number} id */
    async details(mediaType, id) {
      return cache.wrap(`details:${mediaType}:${id}`, () => source.details(mediaType, id));
    },

    async providerStats() {
      return mapLimit(PROVIDERS, 5, async (p) => ({
        provider: p.key,
        name: p.name,
        color: p.color,
        activeTitles: await repos.catalog.countActive(p.key),
      }));
    },
  };
}

/** @typedef {ReturnType<typeof createCatalogService>} CatalogService */
