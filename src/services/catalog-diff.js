/**
 * Lógica pura de comparação entre o snapshot anterior e o atual de um catálogo.
 * Sem I/O — fácil de testar.
 *
 * @typedef {import('../domain/types.js').Title} Title
 */

/**
 * @typedef {Object} DiffResult
 * @property {Title[]} added
 * @property {number[]} removedIds
 * @property {boolean} baseline         primeira execução: tudo é registrado, nada é notificado
 * @property {boolean} removalsSkipped  saídas ignoradas por suspeita de varredura incompleta
 */

/**
 * @param {Set<number>} previousIds  ids ativos no snapshot anterior
 * @param {Title[]} current          títulos encontrados hoje
 * @param {{ minRatio?: number }} [options]
 *   minRatio: se o catálogo atual tiver menos que essa fração do anterior, considera
 *   que a API falhou parcialmente e NÃO registra saídas (evita e-mails falsos de "saiu").
 * @returns {DiffResult}
 */
export function diffCatalog(previousIds, current, { minRatio = 0.5 } = {}) {
  if (previousIds.size === 0) {
    return { added: [], removedIds: [], baseline: true, removalsSkipped: false };
  }

  const currentIds = new Set(current.map((t) => t.tmdbId));
  const added = current.filter((t) => !previousIds.has(t.tmdbId));
  const suspicious = currentIds.size < previousIds.size * minRatio;
  const removedIds = suspicious ? [] : [...previousIds].filter((id) => !currentIds.has(id));

  return { added, removedIds, baseline: false, removalsSkipped: suspicious };
}
