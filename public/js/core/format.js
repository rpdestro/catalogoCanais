/**
 * Formatação e utilidades de exibição (puras — testáveis sem navegador).
 */

const IMG = 'https://image.tmdb.org/t/p';

/** @param {string | null | undefined} path @param {'w300' | 'w342' | 'w780' | 'w1280' | 'w92'} size */
export function tmdbImage(path, size) {
  return path ? `${IMG}/${size}${path}` : null;
}

/** "2024-05-10" → "10/05/2024" @param {string | null | undefined} date */
export function formatDate(date) {
  if (!date) return '';
  const [y, m, d] = date.split('-');
  return d && m && y ? `${d}/${m}/${y}` : date;
}

/** "2024-05-10" → "10 mai" @param {string | null | undefined} date */
export function shortDate(date) {
  if (!date) return '';
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const [, m, d] = date.split('-');
  return `${Number(d)} ${months[Number(m) - 1] || ''}`.trim();
}

/** @param {string | null | undefined} date */
export const year = (date) => (date ? date.slice(0, 4) : '');

/** Nota 0–10 → estrelas 0–5. @param {number} vote */
export function stars(vote) {
  const n = Math.round((vote || 0) / 2);
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

/**
 * Gradiente determinístico a partir do título (capas no modo demonstração).
 * @param {string} text
 */
export function gradientFor(text) {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  return `linear-gradient(135deg, hsl(${hue} 65% 32%), hsl(${(hue + 50) % 360} 70% 14%))`;
}

/** @param {string | null | undefined} iso */
export function relativeTime(iso) {
  if (!iso) return 'nunca';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.round(h / 24)} dia(s)`;
}

export const mediaLabel = (/** @type {string} */ t) => (t === 'movie' ? 'Filme' : 'Série');
