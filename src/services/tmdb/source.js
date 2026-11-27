/**
 * Contrato da "fonte de catálogo". Implementações: tmdb-client.js (real) e
 * mock-source.js (modo demonstração / testes).
 *
 * @typedef {import('../../domain/types.js').Title} Title
 * @typedef {import('../../domain/types.js').MediaType} MediaType
 */

/**
 * @typedef {Object} DiscoverOptions
 * @property {number} providerId
 * @property {MediaType} mediaType
 * @property {number} [page]
 * @property {'popularity' | 'release'} [sort]
 * @property {string} [releasedAfter]   YYYY-MM-DD
 */

/**
 * @typedef {Object} TitleDetails
 * @property {Title} title
 * @property {string[]} genres
 * @property {number | null} runtime         minutos (filmes) ou duração média do episódio
 * @property {number | null} seasons
 * @property {string | null} trailerKey      id do vídeo no YouTube
 * @property {string[]} cast
 * @property {{ name: string, logoPath: string | null }[]} watchProviders
 */

/**
 * @typedef {Object} CatalogSource
 * @property {() => Promise<Map<string, number>>} providerIdsByName  nome normalizado → id
 * @property {(opts: DiscoverOptions) => Promise<{ results: Title[], totalPages: number }>} discover
 * @property {(opts: { providerId: number, mediaType: MediaType, maxPages: number }) => Promise<Title[]>} crawlCatalog
 * @property {(networkIds: number[]) => Promise<Title[]>} upcomingSeries
 * @property {() => Promise<Title[]>} upcomingMovies
 * @property {(mediaType: MediaType, id: number) => Promise<TitleDetails>} details
 */

/** Normaliza nome de provider para comparação ("HBO Max" → "hbomax"). @param {string} name */
export const normalizeName = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export {};
