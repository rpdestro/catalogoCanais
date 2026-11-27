/**
 * Cache em memória com TTL. Evita bater no TMDB a cada visita às telas.
 */
export class TtlCache {
  /** @param {number} ttlMs */
  constructor(ttlMs) {
    this.ttlMs = ttlMs;
    /** @type {Map<string, { value: unknown, expires: number }>} */
    this.store = new Map();
  }

  /**
   * Retorna o valor em cache ou calcula, guarda e retorna.
   * Chamadas simultâneas para a mesma chave compartilham a mesma Promise.
   * @template T
   * @param {string} key
   * @param {() => Promise<T>} compute
   * @returns {Promise<T>}
   */
  async wrap(key, compute) {
    const hit = this.store.get(key);
    if (hit && hit.expires > Date.now()) return /** @type {Promise<T>} */ (hit.value);
    const promise = compute();
    this.store.set(key, { value: promise, expires: Date.now() + this.ttlMs });
    try {
      return await promise;
    } catch (err) {
      this.store.delete(key);
      throw err;
    }
  }

  clear() {
    this.store.clear();
  }
}
