import { isoDate, daysFrom, mapLimit, sleep } from '../../lib/async.js';
import { logger } from '../../lib/logger.js';
import { normalizeName } from './source.js';

/**
 * Cliente da API v3 do TMDB autenticado com o "API Read Access Token" (v4).
 * Docs: https://developer.themoviedb.org/reference
 *
 * @typedef {import('./source.js').CatalogSource} CatalogSource
 * @typedef {import('../../domain/types.js').Title} Title
 * @typedef {import('../../domain/types.js').MediaType} MediaType
 */

const BASE_URL = 'https://api.themoviedb.org/3';
const CONCURRENCY = 6;
const MAX_RETRIES = 4;

/**
 * @param {{ token: string, region: string, language: string, fetchImpl?: typeof fetch }} options
 * @returns {CatalogSource}
 */
export function createTmdbClient({ token, region, language, fetchImpl = fetch }) {
  /**
   * @param {string} path
   * @param {Record<string, string | number | boolean | undefined>} [params]
   * @returns {Promise<any>}
   */
  async function get(path, params = {}) {
    const url = new URL(BASE_URL + path);
    url.searchParams.set('language', language);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
    }
    for (let attempt = 0; ; attempt++) {
      const res = await fetchImpl(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      if (res.ok) return res.json();
      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= MAX_RETRIES) {
        throw new Error(`TMDB ${res.status} em ${path}: ${await res.text().catch(() => '')}`);
      }
      const retryAfter = Number(res.headers.get('retry-after')) || 2 ** attempt;
      await sleep(retryAfter * 1000);
    }
  }

  /** @param {any} r @param {MediaType} mediaType @returns {Title} */
  function toTitle(r, mediaType) {
    return {
      tmdbId: r.id,
      mediaType,
      title: (mediaType === 'movie' ? r.title : r.name) || r.original_title || r.original_name || '',
      overview: r.overview || '',
      posterPath: r.poster_path || null,
      backdropPath: r.backdrop_path || null,
      releaseDate: (mediaType === 'movie' ? r.release_date : r.first_air_date) || null,
      voteAverage: Number(r.vote_average) || 0,
      popularity: Number(r.popularity) || 0,
    };
  }

  /** @type {CatalogSource['discover']} */
  async function discover({ providerId, mediaType, page = 1, sort = 'popularity', releasedAfter }) {
    const dateField = mediaType === 'movie' ? 'primary_release_date' : 'first_air_date';
    const data = await get(`/discover/${mediaType}`, {
      watch_region: region,
      with_watch_providers: providerId,
      with_watch_monetization_types: 'flatrate',
      include_adult: false,
      // Ordenação por data é mais estável que popularidade durante a varredura completa.
      sort_by: sort === 'popularity' ? 'popularity.desc' : `${dateField}.desc`,
      [`${dateField}.gte`]: releasedAfter,
      [`${dateField}.lte`]: releasedAfter ? isoDate() : undefined,
      page,
    });
    return {
      results: (data.results || []).map((/** @type {any} */ r) => toTitle(r, mediaType)),
      totalPages: Math.min(Number(data.total_pages) || 0, 500),
    };
  }

  return {
    async providerIdsByName() {
      const [movie, tv] = await Promise.all([
        get('/watch/providers/movie', { watch_region: region }),
        get('/watch/providers/tv', { watch_region: region }),
      ]);
      /** @type {Map<string, number>} */
      const map = new Map();
      for (const p of [...(movie.results || []), ...(tv.results || [])]) {
        map.set(normalizeName(p.provider_name), p.provider_id);
      }
      return map;
    },

    discover,

    async crawlCatalog({ providerId, mediaType, maxPages }) {
      const first = await discover({ providerId, mediaType, page: 1, sort: 'release' });
      const total = Math.min(first.totalPages, maxPages);
      const pages = Array.from({ length: Math.max(0, total - 1) }, (_, i) => i + 2);
      const rest = await mapLimit(pages, CONCURRENCY, (page) =>
        discover({ providerId, mediaType, page, sort: 'release' }).then((r) => r.results),
      );
      /** @type {Map<number, Title>} */
      const byId = new Map();
      for (const t of [...first.results, ...rest.flat()]) byId.set(t.tmdbId, t);
      if (first.totalPages > maxPages) {
        logger.warn('Varredura truncada por TMDB_MAX_PAGES', { providerId, mediaType, total: first.totalPages });
      }
      return [...byId.values()];
    },

    async upcomingSeries(networkIds) {
      if (!networkIds.length) return [];
      const data = await get('/discover/tv', {
        with_networks: networkIds.join('|'),
        'first_air_date.gte': isoDate(daysFrom(1)),
        'first_air_date.lte': isoDate(daysFrom(120)),
        sort_by: 'popularity.desc',
        include_adult: false,
      });
      return (data.results || []).map((/** @type {any} */ r) => toTitle(r, 'tv'));
    },

    async upcomingMovies() {
      const data = await get('/movie/upcoming', { region });
      const today = isoDate();
      return (data.results || [])
        .map((/** @type {any} */ r) => toTitle(r, 'movie'))
        .filter((/** @type {Title} */ t) => !t.releaseDate || t.releaseDate >= today);
    },

    async details(mediaType, id) {
      const d = await get(`/${mediaType}/${id}`, {
        append_to_response: 'videos,credits,watch/providers',
        include_video_language: `${language.split('-')[0]},en`,
      });
      const videos = d.videos?.results || [];
      const trailer =
        videos.find((/** @type {any} */ v) => v.site === 'YouTube' && v.type === 'Trailer') ||
        videos.find((/** @type {any} */ v) => v.site === 'YouTube');
      const regional = d['watch/providers']?.results?.[region]?.flatrate || [];
      return {
        title: toTitle(d, mediaType),
        genres: (d.genres || []).map((/** @type {any} */ g) => g.name),
        runtime: d.runtime ?? d.episode_run_time?.[0] ?? null,
        seasons: d.number_of_seasons ?? null,
        trailerKey: trailer?.key || null,
        cast: (d.credits?.cast || []).slice(0, 6).map((/** @type {any} */ c) => c.name),
        watchProviders: regional.map((/** @type {any} */ p) => ({
          name: p.provider_name,
          logoPath: p.logo_path || null,
        })),
      };
    },
  };
}
