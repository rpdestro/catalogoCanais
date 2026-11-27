/**
 * Logger mínimo em JSON (uma linha por evento) — legível nos logs do Render.
 */

/** @typedef {'debug' | 'info' | 'warn' | 'error'} Level */

/** @param {Level} level @param {string} msg @param {Record<string, unknown>} [extra] */
function write(level, msg, extra) {
  // Durante `node --test` (que define NODE_TEST_CONTEXT) os testes simulam falhas de propósito;
  // não poluir a saída do build com erros que não são reais. DEBUG_TEST_LOGS=1 reativa.
  if ((process.env.NODE_TEST_CONTEXT || process.env.NODE_ENV === 'test') && !process.env.DEBUG_TEST_LOGS) return;
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg, ...extra });
  if (level === 'error' || level === 'warn') console.error(line);
  else console.log(line);
}

export const logger = {
  /** @param {string} msg @param {Record<string, unknown>} [extra] */
  debug: (msg, extra) => write('debug', msg, extra),
  /** @param {string} msg @param {Record<string, unknown>} [extra] */
  info: (msg, extra) => write('info', msg, extra),
  /** @param {string} msg @param {Record<string, unknown>} [extra] */
  warn: (msg, extra) => write('warn', msg, extra),
  /** @param {string} msg @param {Record<string, unknown>} [extra] */
  error: (msg, extra) => write('error', msg, extra),
};
