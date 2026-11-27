/**
 * Executa `fn` sobre `items` com no máximo `limit` execuções simultâneas,
 * preservando a ordem dos resultados.
 * @template T, R
 * @param {readonly T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} fn
 * @returns {Promise<R[]>}
 */
export async function mapLimit(items, limit, fn) {
  /** @type {R[]} */
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** @param {number} ms */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Data no formato YYYY-MM-DD (UTC). @param {Date} [d] */
export function isoDate(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

/** @param {number} days @param {Date} [from] */
export function daysFrom(days, from = new Date()) {
  return new Date(from.getTime() + days * 86_400_000);
}
