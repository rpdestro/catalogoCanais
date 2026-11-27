import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { buildContainer } from './container.js';
import { logger } from './lib/logger.js';

const config = loadConfig();
const deps = await buildContainer(config);
const app = createApp(deps);

const server = app.listen(config.port, () => {
  logger.info('Catálogo NoviDestro no ar', { url: config.appUrl, port: config.port });
});

/** Encerramento gracioso (Render envia SIGTERM em deploys). */
async function shutdown(/** @type {string} */ signal) {
  logger.info('Encerrando', { signal });
  server.close();
  await deps.repos.close().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
