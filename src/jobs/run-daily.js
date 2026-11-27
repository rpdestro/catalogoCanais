/**
 * Executa a busca diária pela linha de comando: `npm run job:daily`.
 * Útil para rodar manualmente ou num Cron Job do Render (plano pago).
 */
import { loadConfig } from '../config/env.js';
import { buildContainer } from '../container.js';
import { logger } from '../lib/logger.js';

const deps = await buildContainer(loadConfig());
try {
  const result = await deps.sync.runDaily();
  logger.info('Resultado', { result });
} finally {
  await deps.repos.close();
}
