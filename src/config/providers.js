/**
 * Plataformas acompanhadas. Para incluir uma nova, basta adicionar um item aqui.
 *
 * - tmdbId:     id do "watch provider" no TMDB (região BR). Se o TMDB mudar o id,
 *               o sync tenta resolver pelo nome (`aliases`) automaticamente.
 * - networkIds: ids de "network" no TMDB, usados para achar séries ainda não lançadas
 *               (prévias), já que títulos futuros não têm provider associado.
 */

/**
 * @typedef {Object} Provider
 * @property {string} key          identificador estável usado no banco e na URL
 * @property {string} name         nome exibido
 * @property {number} tmdbId
 * @property {string[]} aliases    nomes aceitos ao resolver o id pelo TMDB
 * @property {number[]} networkIds
 * @property {string} color        cor de destaque na interface
 */

/** @type {readonly Provider[]} */
export const PROVIDERS = Object.freeze([
  {
    key: 'netflix',
    name: 'Netflix',
    tmdbId: 8,
    aliases: ['Netflix'],
    networkIds: [213],
    color: '#e50914',
  },
  {
    key: 'prime',
    name: 'Prime Video',
    tmdbId: 119,
    aliases: ['Amazon Prime Video', 'Prime Video'],
    networkIds: [1024],
    color: '#00a8e1',
  },
  {
    key: 'hbo',
    name: 'HBO Max',
    tmdbId: 1899,
    aliases: ['HBO Max', 'Max'],
    networkIds: [49, 3186],
    color: '#7b2ff7',
  },
  {
    key: 'looke',
    name: 'Looke',
    tmdbId: 47,
    aliases: ['Looke'],
    networkIds: [],
    color: '#ff6a00',
  },
  {
    key: 'amc',
    name: 'AMC+',
    tmdbId: 526,
    aliases: ['AMC+', 'AMC Plus'],
    networkIds: [174, 4661],
    color: '#c8a24a',
  },
]);

/** @param {string} key */
export function getProvider(key) {
  return PROVIDERS.find((p) => p.key === key);
}

export const PROVIDER_KEYS = PROVIDERS.map((p) => p.key);
