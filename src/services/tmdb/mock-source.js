import { daysFrom, isoDate } from '../../lib/async.js';

/**
 * Fonte fictícia e determinística para o modo demonstração e os testes.
 * Os títulos são inventados; as capas são geradas no front a partir do nome.
 * `advance()` simula a passagem de um dia: alguns títulos entram e outros saem.
 *
 * @typedef {import('./source.js').CatalogSource} CatalogSource
 * @typedef {import('../../domain/types.js').Title} Title
 * @typedef {import('../../domain/types.js').MediaType} MediaType
 */

const ADJ = ['Sombras', 'Ecos', 'Segredos', 'Fronteiras', 'Lendas', 'Ruínas', 'Vozes', 'Marés', 'Cinzas', 'Horizontes'];
const NOUN = ['do Norte', 'de Vidro', 'da Meia-Noite', 'Perdidas', 'do Cerrado', 'de Neon', 'do Abismo', 'em Chamas', 'da Serra', 'Invisíveis'];
const OVERVIEW =
  'Título fictício do modo demonstração. Configure TMDB_TOKEN para ver os catálogos reais das plataformas.';

/** Gerador pseudo-aleatório determinístico (mulberry32). @param {number} seed */
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} providerId @param {MediaType} mediaType @param {number} count @returns {Title[]} */
function pool(providerId, mediaType, count) {
  const rand = rng(providerId * 31 + (mediaType === 'movie' ? 1 : 2));
  return Array.from({ length: count }, (_, i) => {
    const name = `${ADJ[Math.floor(rand() * ADJ.length)]} ${NOUN[Math.floor(rand() * NOUN.length)]}`;
    return {
      tmdbId: providerId * 10_000 + (mediaType === 'movie' ? 0 : 5_000) + i,
      mediaType,
      title: mediaType === 'tv' ? `${name}: A Série` : name,
      overview: OVERVIEW,
      posterPath: null,
      backdropPath: null,
      releaseDate: isoDate(daysFrom(-Math.floor(rand() * 900))),
      voteAverage: Math.round((5 + rand() * 4.5) * 10) / 10,
      popularity: Math.round(rand() * 1000),
    };
  });
}

/** @returns {CatalogSource & { advance: () => void }} */
export function createMockSource() {
  let day = 0;
  /** Em cada "dia", ~1 de cada 6 títulos fica fora do catálogo, variando com o dia. */
  const visible = (/** @type {Title} */ t) => (t.tmdbId + day) % 6 !== 0;

  return {
    advance() {
      day++;
    },

    async providerIdsByName() {
      return new Map();
    },

    async discover({ providerId, mediaType, page = 1, sort = 'popularity', releasedAfter }) {
      let list = pool(providerId, mediaType, 40).filter(visible);
      if (releasedAfter) list = list.filter((t) => (t.releaseDate || '') >= releasedAfter);
      list.sort((a, b) =>
        sort === 'popularity'
          ? b.popularity - a.popularity
          : (b.releaseDate || '').localeCompare(a.releaseDate || ''),
      );
      return { results: list.slice((page - 1) * 20, page * 20), totalPages: Math.ceil(list.length / 20) };
    },

    async crawlCatalog({ providerId, mediaType }) {
      return pool(providerId, mediaType, 40).filter(visible);
    },

    async upcomingSeries(networkIds) {
      if (!networkIds.length) return [];
      return pool(networkIds[0] + 900, 'tv', 8)
        .filter(visible)
        .map((t, i) => ({ ...t, releaseDate: isoDate(daysFrom(3 + i * 6)) }));
    },

    async upcomingMovies() {
      return pool(777, 'movie', 10).map((t, i) => ({ ...t, releaseDate: isoDate(daysFrom(2 + i * 4)) }));
    },

    async details(mediaType, id) {
      const providerId = Math.floor(id / 10_000);
      const found =
        pool(providerId, mediaType, 40).find((t) => t.tmdbId === id) ||
        pool(providerId, mediaType, 10).find((t) => t.tmdbId === id);
      const title = found || { ...pool(1, mediaType, 1)[0], tmdbId: id };
      return {
        title,
        genres: ['Drama', 'Suspense'],
        runtime: mediaType === 'movie' ? 112 : 48,
        seasons: mediaType === 'tv' ? 2 : null,
        trailerKey: null,
        cast: ['Elenco fictício'],
        watchProviders: [],
      };
    },
  };
}
