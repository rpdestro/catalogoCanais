import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { PROVIDERS } from './config/providers.js';
import { errorHandler } from './middleware/error.js';
import { loadUser } from './middleware/auth.js';
import { authRoutes } from './routes/auth.js';
import { catalogRoutes } from './routes/catalog.js';
import { jobRoutes } from './routes/jobs.js';
import { userRoutes } from './routes/users.js';

/**
 * @typedef {Object} AppDeps
 * @property {import('./config/env.js').AppConfig} config
 * @property {import('./repositories/index.js').Repositories} repos
 * @property {import('./services/auth-service.js').AuthService} auth
 * @property {import('./services/catalog-service.js').CatalogService} catalog
 * @property {import('./services/sync-service.js').SyncService} sync
 * @property {ReturnType<typeof import('./services/notification-service.js').createNotificationService>} notifications
 * @property {string} mailerName
 */

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

/**
 * Cria o app Express a partir das dependências (facilita testes com fakes).
 * @param {AppDeps} deps
 */
export function createApp(deps) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render fica atrás de proxy (necessário p/ rate limit e cookie secure)

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style', 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'https://image.tmdb.org', 'https://*.googleusercontent.com'],
          connectSrc: ["'self'", 'https://accounts.google.com/gsi/'],
          frameSrc: ['https://accounts.google.com/gsi/', 'https://www.youtube-nocookie.com'],
        },
      },
      // Necessário para o popup do "Entrar com Google".
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(loadUser(deps.auth));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.get('/api/config', (_req, res) =>
    res.json({
      appName: 'Catálogo NoviDestro',
      googleClientId: deps.config.googleClientId || null,
      demoMode: deps.config.demoMode,
      mailer: deps.mailerName,
      providers: PROVIDERS.map(({ key, name, color }) => ({ key, name, color })),
    }),
  );

  app.use('/api/auth', authRoutes(deps));
  app.use('/api/users', userRoutes(deps));
  app.use('/api/jobs', jobRoutes(deps));
  app.use('/api', catalogRoutes(deps));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  app.use(express.static(PUBLIC_DIR, { maxAge: deps.config.isProduction ? '1h' : 0 }));
  // SPA: qualquer outra rota devolve o index.html (o roteamento é por hash no front).
  app.get('*', (_req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

  app.use(errorHandler);
  return app;
}
