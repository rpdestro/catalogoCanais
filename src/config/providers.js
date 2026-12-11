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

/**
 * Ordem = popularidade no Brasil (participação de mercado JustWatch, 3º tri/2026):
 * Prime Video, Netflix, Disney+, HBO Max, Apple TV, Globoplay, Paramount+.
 * Looke e AMC+ não aparecem no ranking e ficam por último.
 *
 * Atenção aos aliases: o nome é normalizado (sem espaços/símbolos), então "Apple TV+"
 * viraria "appletv". No TMDB-BR a assinatura se chama "Apple TV" e a loja de aluguel
 * "Apple TV Store" (outro id): nenhum alias aqui pode coincidir com a loja.
 */
/** @type {readonly Provider[]} */
export const PROVIDERS = Object.freeze([
  {
    key: 'prime',
    name: 'Prime Video',
    tmdbId: 119,
    aliases: ['Amazon Prime Video', 'Prime Video'],
    networkIds: [1024],
    color: '#00a8e1',
  },
  {
    key: 'netflix',
    name: 'Netflix',
    tmdbId: 8,
    aliases: ['Netflix'],
    networkIds: [213],
    color: '#e50914',
  },
  {
    key: 'disney',
    name: 'Disney+',
    tmdbId: 337,
    aliases: ['Disney Plus'],
    networkIds: [2739],
    color: '#113ccf',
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
    key: 'appletv',
    name: 'Apple TV',
    tmdbId: 350,
    aliases: ['Apple TV', 'Apple TV Plus'],
    networkIds: [2552],
    color: '#a2aaad',
  },
  {
    key: 'globoplay',
    name: 'Globoplay',
    tmdbId: 307,
    aliases: ['Globoplay'],
    networkIds: [3290],
    color: '#fb0234',
  },
  {
    key: 'paramount',
    name: 'Paramount+',
    tmdbId: 531,
    aliases: ['Paramount Plus'],
    networkIds: [4330, 5511],
    color: '#0064ff',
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
