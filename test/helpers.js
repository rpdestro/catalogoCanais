process.env.NODE_ENV = 'test';

import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { createAuthService } from '../src/services/auth-service.js';
import { createCatalogService } from '../src/services/catalog-service.js';
import { createConsoleMailer } from '../src/services/email/mailer.js';
import { createNotificationService } from '../src/services/notification-service.js';
import { createSyncService } from '../src/services/sync-service.js';
import { createMockSource } from '../src/services/tmdb/mock-source.js';

/**
 * @typedef {import('../src/domain/types.js').Title} Title
 */

/** @param {number} id @param {Partial<Title>} [extra] @returns {Title} */
export function title(id, extra = {}) {
  return {
    tmdbId: id,
    mediaType: 'movie',
    title: `Filme ${id}`,
    overview: '',
    posterPath: null,
    backdropPath: null,
    releaseDate: '2024-01-01',
    voteAverage: 7,
    popularity: id,
    ...extra,
  };
}

/**
 * Monta a aplicação inteira com fakes (memória, fonte fictícia, e-mail em memória)
 * e sobe um servidor HTTP numa porta livre.
 * @param {{ googleProfile?: import('../src/services/auth-service.js').GoogleProfile, adminEmails?: string[] }} [options]
 */
export async function startTestApp(options = {}) {
  const config = loadConfig({ NODE_ENV: 'test', JOB_TOKEN: 'job-secret', JWT_SECRET: 'test-secret' });
  config.adminEmails = options.adminEmails || [];
  const repos = createMemoryRepositories();
  const source = createMockSource();
  const mailer = createConsoleMailer();
  /** @type {Array<[string, string | undefined]>} chamadas ao verificador do Google: [token, tipo] */
  const googleCalls = [];
  const auth = createAuthService({
    users: repos.users,
    jwtSecret: config.jwtSecret,
    adminEmails: config.adminEmails,
    verifyGoogle: options.googleProfile
      ? async (token, kind) => {
          googleCalls.push([token, kind]);
          return /** @type {any} */ (options.googleProfile);
        }
      : null,
  });
  const catalog = createCatalogService({ repos, source });
  const notifications = createNotificationService({ users: repos.users, mailer, appUrl: 'http://test' });
  const sync = createSyncService({ repos, source, notifications, maxPages: 5, onFinished: () => catalog.clearCache() });
  const app = createApp({ config, repos, auth, catalog, sync, notifications, mailerName: mailer.name });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = /** @type {import('node:net').AddressInfo} */ (/** @type {import('node:http').Server} */ (server).address());
  const base = `http://127.0.0.1:${port}`;

  /** Cliente HTTP com "pote de cookies" simples. */
  function client() {
    let cookie = '';
    /**
     * @param {string} path
     * @param {{ method?: string, body?: unknown, headers?: Record<string, string> }} [opts]
     */
    return async function call(path, { method = 'GET', body, headers = {} } = {}) {
      const res = await fetch(base + path, {
        method,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
          ...headers,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0];
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : null };
    };
  }

  return {
    repos,
    source,
    mailer,
    googleCalls,
    sync,
    client,
    close: () => new Promise((r) => /** @type {import('node:http').Server} */ (server).close(() => r(undefined))),
  };
}
