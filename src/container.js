import { createMemoryRepositories } from './repositories/memory.js';
import { createAuthService, createGoogleVerifier } from './services/auth-service.js';
import { createCatalogService } from './services/catalog-service.js';
import { createBrevoMailer, createConsoleMailer } from './services/email/mailer.js';
import { createNotificationService } from './services/notification-service.js';
import { createSyncService } from './services/sync-service.js';
import { createMockSource } from './services/tmdb/mock-source.js';
import { createTmdbClient } from './services/tmdb/tmdb-client.js';
import { logger } from './lib/logger.js';

/**
 * Raiz de composição: escolhe as implementações conforme a configuração.
 * Sem chaves → tudo em modo local (memória, dados fictícios, e-mail no console).
 *
 * @param {import('./config/env.js').AppConfig} config
 * @returns {Promise<import('./app.js').AppDeps>}
 */
export async function buildContainer(config) {
  let repos;
  if (config.mongo.uri) {
    const { createMongoRepositories } = await import('./repositories/mongo.js');
    repos = await createMongoRepositories(config.mongo);
    logger.info('Banco: MongoDB', { db: config.mongo.dbName });
  } else {
    repos = createMemoryRepositories();
    logger.warn('Banco: memória (MONGODB_URI não definido) — dados se perdem ao reiniciar');
  }

  const mockSource = config.demoMode ? createMockSource() : null;
  const source = mockSource || createTmdbClient(config.tmdb);
  if (mockSource) {
    logger.warn('Modo demonstração: TMDB_TOKEN não definido, usando dados fictícios');
    if (config.mongo.uri) {
      // Catálogo fictício fica só em memória: se fosse gravado no banco, a primeira busca
      // real veria todos os títulos de verdade como "novidades" e os fictícios como "saídas".
      const demo = createMemoryRepositories();
      repos = { ...repos, catalog: demo.catalog, changes: demo.changes, jobRuns: demo.jobRuns };
      logger.warn('Modo demonstração: catálogo fictício em memória; só os usuários vão para o MongoDB');
    }
  }

  const mailer =
    config.mail.brevoApiKey && config.mail.fromEmail
      ? createBrevoMailer({
          apiKey: config.mail.brevoApiKey,
          fromEmail: config.mail.fromEmail,
          fromName: config.mail.fromName,
        })
      : createConsoleMailer();

  const verifyGoogle = config.googleClientId ? await createGoogleVerifier(config.googleClientId) : null;

  const auth = createAuthService({
    users: repos.users,
    jwtSecret: config.jwtSecret,
    adminEmails: config.adminEmails,
    verifyGoogle,
  });
  const catalog = createCatalogService({ repos, source });
  const notifications = createNotificationService({ users: repos.users, mailer, appUrl: config.appUrl });
  const sync = createSyncService({
    repos,
    source,
    notifications,
    maxPages: config.tmdb.maxPages,
    onFinished: () => catalog.clearCache(),
  });

  // Demonstração: simula dois dias de busca para já existirem entradas/saídas na tela.
  if (mockSource) {
    await sync.runDaily({ notify: false });
    mockSource.advance();
    await sync.runDaily({ notify: false });
  }

  return { config, repos, auth, catalog, sync, notifications, mailerName: mailer.name };
}
