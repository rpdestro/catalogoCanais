import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PREFERENCES } from '../src/domain/types.js';
import { createMemoryRepositories } from '../src/repositories/memory.js';
import { createConsoleMailer } from '../src/services/email/mailer.js';
import { escapeHtml, renderDigestEmail } from '../src/services/email/templates.js';
import { createNotificationService, filterChangesForUser } from '../src/services/notification-service.js';
import { title } from './helpers.js';

/** @typedef {import('../src/domain/types.js').Change} Change */
/** @typedef {import('../src/domain/types.js').User} User */

/** @param {number} id @param {Partial<Change>} extra @returns {Change} */
const change = (id, extra) => ({ ...title(id), provider: 'netflix', kind: 'added', date: '2025-03-01', ...extra });

/** @param {Partial<User>} extra @returns {User} */
const user = (extra = {}) => ({
  id: 'u1',
  email: 'ana@example.com',
  name: 'Ana',
  picture: null,
  role: 'user',
  passwordHash: null,
  notify: true,
  preferences: structuredClone(DEFAULT_PREFERENCES),
  createdAt: new Date(),
  lastLoginAt: null,
  ...extra,
});

describe('filterChangesForUser', () => {
  const changes = [
    change(1, { provider: 'netflix', kind: 'added' }),
    change(2, { provider: 'hbo', kind: 'added', mediaType: 'tv' }),
    change(3, { provider: 'netflix', kind: 'removed' }),
    change(4, { provider: 'prime', kind: 'upcoming', mediaType: 'tv' }),
  ];

  it('preferências padrão: entradas e prévias de todas as plataformas', () => {
    assert.deepEqual(filterChangesForUser(user(), changes).map((c) => c.tmdbId), [1, 2, 4]);
  });

  it('filtra por plataforma, tipo de mudança e tipo de mídia', () => {
    const u = user({ preferences: { providers: ['netflix'], kinds: ['added', 'removed'], mediaTypes: ['movie'] } });
    assert.deepEqual(filterChangesForUser(u, changes).map((c) => c.tmdbId), [1, 3]);
  });

  it('usuário com notificações desligadas não recebe nada', () => {
    assert.deepEqual(filterChangesForUser(user({ notify: false }), changes), []);
  });
});

describe('renderDigestEmail', () => {
  it('escapa HTML vindo de dados externos', () => {
    const { html } = renderDigestEmail({
      userName: '<b>Ana</b>',
      date: '2025-03-01',
      changes: [change(1, { title: '<script>alert(1)</script>' })],
      appUrl: 'http://x',
    });
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes(escapeHtml('<script>alert(1)</script>')));
    assert.ok(!html.includes('<b>Ana</b>'));
  });

  it('assunto resume as quantidades e a data', () => {
    const { subject, text } = renderDigestEmail({
      userName: 'Ana',
      date: '2025-03-01',
      changes: [change(1, {}), change(2, {}), change(3, { kind: 'removed' })],
      appUrl: 'http://x',
    });
    assert.match(subject, /2 novidade\(s\), 1 saída\(s\) em 01\/03\/2025/);
    assert.match(text, /\[Netflix\]/);
  });
});

describe('sendDailyDigest', () => {
  it('envia um e-mail por usuário com novidades relevantes e conta os pulados', async () => {
    const repos = createMemoryRepositories();
    const mailer = createConsoleMailer();
    const { id, createdAt, lastLoginAt, ...base } = user();
    await repos.users.create({ ...base, email: 'ana@example.com' });
    await repos.users.create({ ...base, email: 'bia@example.com', name: 'Bia', notify: false });
    await repos.users.create({
      ...base,
      email: 'caio@example.com',
      name: 'Caio',
      preferences: { providers: ['looke'], kinds: ['added'], mediaTypes: ['movie', 'tv'] },
    });
    const service = createNotificationService({ users: repos.users, mailer, appUrl: 'http://x' });

    const stats = await service.sendDailyDigest([change(1, {})], '2025-03-01');

    assert.deepEqual(stats, { sent: 1, skipped: 2, failed: 0 });
    assert.equal(mailer.sent[0].to.email, 'ana@example.com');
  });

  it('falha de envio para um usuário não interrompe os outros', async () => {
    const repos = createMemoryRepositories();
    const { id, createdAt, lastLoginAt, ...base } = user();
    await repos.users.create({ ...base, email: 'a@example.com' });
    await repos.users.create({ ...base, email: 'b@example.com' });
    let calls = 0;
    const mailer = {
      name: 'flaky',
      async send() {
        if (++calls === 1) throw new Error('boom');
      },
    };
    const service = createNotificationService({ users: repos.users, mailer, appUrl: 'http://x' });
    const stats = await service.sendDailyDigest([change(1, {})], '2025-03-01');
    assert.deepEqual(stats, { sent: 1, skipped: 0, failed: 1 });
  });
});
