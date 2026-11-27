import { PROVIDER_KEYS } from '../config/providers.js';
import { badRequest } from './http-error.js';

/**
 * Validadores simples de entrada (sem dependência externa).
 * @typedef {import('../domain/types.js').UserPreferences} UserPreferences
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KINDS = ['added', 'removed', 'upcoming'];
const MEDIA = ['movie', 'tv'];

/** @param {unknown} v @param {string} field @param {{ max?: number }} [opts] */
export function requireString(v, field, { max = 200 } = {}) {
  if (typeof v !== 'string' || !v.trim()) throw badRequest(`Campo "${field}" é obrigatório.`);
  if (v.length > max) throw badRequest(`Campo "${field}" muito longo.`);
  return v.trim();
}

/** @param {unknown} v */
export function requireEmail(v) {
  const email = requireString(v, 'email', { max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw badRequest('E-mail inválido.');
  return email;
}

/** @param {unknown} v @param {string} field */
export function optionalBoolean(v, field) {
  if (v === undefined) return undefined;
  if (typeof v !== 'boolean') throw badRequest(`Campo "${field}" deve ser verdadeiro/falso.`);
  return v;
}

/**
 * @param {unknown} v
 * @returns {UserPreferences | undefined}
 */
export function optionalPreferences(v) {
  if (v === undefined) return undefined;
  if (!v || typeof v !== 'object') throw badRequest('Preferências inválidas.');
  const p = /** @type {Record<string, unknown>} */ (v);
  return {
    providers: subsetOf(p.providers, PROVIDER_KEYS, 'providers'),
    kinds: /** @type {UserPreferences['kinds']} */ (subsetOf(p.kinds, KINDS, 'kinds')),
    mediaTypes: /** @type {UserPreferences['mediaTypes']} */ (subsetOf(p.mediaTypes, MEDIA, 'mediaTypes')),
  };
}

/** @param {unknown} v @param {readonly string[]} allowed @param {string} field */
function subsetOf(v, allowed, field) {
  if (!Array.isArray(v) || v.some((x) => !allowed.includes(x))) {
    throw badRequest(`Valores inválidos em "${field}".`);
  }
  return [...new Set(/** @type {string[]} */ (v))];
}

/** @param {unknown} v @returns {'movie' | 'tv'} */
export function mediaType(v) {
  if (v !== 'movie' && v !== 'tv') throw badRequest('Tipo deve ser "movie" ou "tv".');
  return v;
}
