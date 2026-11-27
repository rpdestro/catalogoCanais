/**
 * Tipos de domínio compartilhados (JSDoc). Checados por `npm run typecheck`.
 */

/** @typedef {'movie' | 'tv'} MediaType */
/**
 * added    → entrou no catálogo
 * removed  → saiu do catálogo
 * upcoming → apareceu como prévia (lançamento futuro anunciado)
 * @typedef {'added' | 'removed' | 'upcoming'} ChangeKind
 */
/** @typedef {ChangeKind} NotifyKind */
/** @typedef {'admin' | 'user'} Role */

/**
 * Título normalizado vindo do TMDB.
 * @typedef {Object} Title
 * @property {number} tmdbId
 * @property {MediaType} mediaType
 * @property {string} title
 * @property {string} overview
 * @property {string | null} posterPath
 * @property {string | null} backdropPath
 * @property {string | null} releaseDate
 * @property {number} voteAverage
 * @property {number} popularity
 */

/**
 * Título presente (ou que esteve presente) no catálogo de uma plataforma.
 * @typedef {Title & {
 *   provider: string,
 *   firstSeen: string,
 *   lastSeen: string,
 *   active: boolean,
 * }} CatalogEntry
 */

/**
 * Entrada ou saída de um título em uma plataforma, detectada na busca diária.
 * @typedef {Title & {
 *   provider: string,
 *   kind: ChangeKind,
 *   date: string,
 * }} Change
 */

/**
 * @typedef {Object} UserPreferences
 * @property {string[]} providers   plataformas de interesse (vazio = todas)
 * @property {NotifyKind[]} kinds   tipos de novidade que geram e-mail
 * @property {MediaType[]} mediaTypes
 */

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} email
 * @property {string} name
 * @property {string | null} picture
 * @property {Role} role
 * @property {string | null} passwordHash
 * @property {boolean} notify
 * @property {UserPreferences} preferences
 * @property {Date} createdAt
 * @property {Date | null} lastLoginAt
 */

/**
 * @typedef {Object} JobRun
 * @property {string} id
 * @property {Date} startedAt
 * @property {Date | null} finishedAt
 * @property {'running' | 'success' | 'failed'} status
 * @property {Record<string, unknown>} stats
 * @property {string | null} error
 */

/** @type {UserPreferences} */
export const DEFAULT_PREFERENCES = Object.freeze({
  providers: [],
  kinds: ['added', 'upcoming'],
  mediaTypes: ['movie', 'tv'],
});

/**
 * Remove dados sensíveis antes de enviar ao navegador.
 * @param {User} user
 */
export function publicUser(user) {
  const { passwordHash, ...rest } = user;
  return { ...rest, hasPassword: Boolean(passwordHash) };
}

export {};
