import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PREFERENCES } from '../src/domain/types.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { createConsoleMailer } from '../src/services/email/mailer.js';
import { createNotificationService } from '../src/services/notification-service.js';
import { createSyncService } from '../src/services/sync-service.js';
import { title } from './helpers.js';

/** @typedef {import('../src/services/tmdb/source.js').CatalogSource} CatalogSource */
/** @typedef {import('../src/domain/types.js').Title} Title */

/** Fonte controlada pelo teste: `catalog` define o que cada plataforma tem "hoje". */
function fakeSource() {
  /** @type {Record<number, Title[]>} */
  const catalog = {};
  /** @type {Title[]} */
  let upcoming = [];
  /** @type {Set<number>} */
  const failing = new Set();
  /** @type {CatalogSource} */
  const source = {
    providerIdsByName: async () => new Map([['netflix', 8]]),
    discover: async () => ({ results: [], totalPages: 0 }),
    crawlCatalog: async ({ providerId, mediaType }) => {
      if (failing.has(providerId)) throw new Error('TMDB fora do ar');
      return mediaType === 'movie' ? catalog[providerId] || [] : [];
    },
    upcomingSeries: async (networkIds) => (networkIds.length ? upcoming : []),
    upcomingMovies: async () => [],
    details: async () => {
      throw new Error('não usado');
    },
  };
  return {
    source,
    catalog,
    failing,
    /** @param {Title[]} list */
    setUpcoming: (list) => {
      upcoming = list;
    },
  };
}

const NETFLIX = {
  key: 'netflix',
  name: 'Netflix',
  tmdbId: 8,
  aliases: ['Netflix'],
  networkIds: [213],
  color: '#e50914',
};
const LOOKE = { ...NETFLIX, key: 'looke', name: 'Looke', tmdbId: 47, aliases: ['Looke'], networkIds: [] };

async function setup() {
  const repos = createMemoryRepositories();
  const mailer = createConsoleMailer();
  await repos.users.create({
    name: 'Ana',
    email: 'ana@example.com',
    picture: null,
    role: 'admin',
    passwordHash: null,
    notify: true,
    preferences: { ...DEFAULT_PREFERENCES, kinds: ['added', 'removed', 'upcoming'] },
  });
  const fake = fakeSource();
  const notifications = createNotificationService({ users: repos.users, mailer, appUrl: 'http://x' });
  const sync = createSyncService({
    repos,
    source: fake.source,
    notifications,
    maxPages: 5,
    providers: [NETFLIX, LOOKE],
  });
  return { repos, mailer, fake, sync };
}

describe('sync-service', () => {
  it('1º dia grava o baseline sem notificar; 2º dia registra entradas/saídas e envia e-mail', async () => {
    const { repos, mailer, fake, sync } = await setup();

    fake.catalog[8] = [title(1), title(2), title(3)];
    const day1 = await sync.runDaily({ date: '2025-03-01' });
    assert.equal(day1.status, 'success');
    assert.equal(mailer.sent.length, 0);
    assert.equal(await repos.catalog.countActive('netflix'), 3);

    fake.catalog[8] = [title(2), title(3), title(4)];
    const day2 = await sync.runDaily({ date: '2025-03-02' });
    assert.equal(day2.status, 'success');

    const changes = await repos.changes.list({ provider: 'netflix' });
    assert.deepEqual(
      changes.map((c) => [c.kind, c.tmdbId]).sort(),
      [
        ['added', 4],
        ['removed', 1],
      ],
    );
    assert.equal(mailer.sent.length, 1);
    assert.match(mailer.sent[0].subject, /1 novidade\(s\), 1 saída\(s\)/);
  });

  it('título que volta ao catálogo aparece de novo como novidade', async () => {
    const { repos, fake, sync } = await setup();
    fake.catalog[8] = [title(1), title(2)];
    await sync.runDaily({ date: '2025-03-01' });
    fake.catalog[8] = [title(2)];
    await sync.runDaily({ date: '2025-03-02' });
    fake.catalog[8] = [title(1), title(2)];
    await sync.runDaily({ date: '2025-03-03' });

    const added = await repos.changes.list({ kind: 'added' });
    assert.deepEqual(added.map((c) => [c.date, c.tmdbId]), [['2025-03-03', 1]]);
  });

  it('prévias novas geram mudança "upcoming", e lançadas não geram "removed"', async () => {
    const { repos, fake, sync } = await setup();
    fake.setUpcoming([title(100, { mediaType: 'tv' })]);
    await sync.runDaily({ date: '2025-03-01' });
    fake.setUpcoming([title(101, { mediaType: 'tv' })]);
    await sync.runDaily({ date: '2025-03-02' });

    const list = await repos.changes.list({});
    assert.deepEqual(list.map((c) => [c.kind, c.tmdbId, c.provider]), [['upcoming', 101, 'netflix']]);
  });

  it('falha em uma plataforma não impede as outras', async () => {
    const { repos, fake, sync } = await setup();
    fake.failing.add(8);
    fake.catalog[47] = [title(7)];
    const r = await sync.runDaily({ date: '2025-03-01' });
    assert.equal(r.status, 'success');
    assert.equal(await repos.catalog.countActive('looke'), 1);
    const run = await repos.jobRuns.latest();
    assert.match(JSON.stringify(run?.stats), /TMDB fora do ar/);
  });

  it('não roda duas buscas ao mesmo tempo', async () => {
    const { repos, sync } = await setup();
    await repos.jobRuns.start();
    const r = await sync.runDaily();
    assert.equal(r.status, 'already-running');
  });
});
