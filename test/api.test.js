import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { startTestApp } from './helpers.js';

describe('API', () => {
  /** @type {Awaited<ReturnType<typeof startTestApp>>} */
  let app;
  before(async () => {
    app = await startTestApp({
      googleProfile: { email: 'Convidado@Gmail.com', emailVerified: true, name: 'Convidado', picture: null },
    });
  });
  after(() => app.close());

  it('health e config públicos', async () => {
    const call = app.client();
    assert.equal((await call('/api/health')).status, 200);
    const cfg = await call('/api/config');
    assert.equal(cfg.body.appName, 'Catálogo NoviDestro');
    assert.equal(cfg.body.providers.length, 5);
  });

  it('fluxo completo: setup do admin, cadastro de usuário, login com Google, permissões', async () => {
    const admin = app.client();

    let r = await admin('/api/auth/status');
    assert.equal(r.body.needsSetup, true);

    r = await admin('/api/auth/setup', { method: 'POST', body: { name: 'Renato', email: 'admin@example.com', password: 'curta' } });
    assert.equal(r.status, 400, 'senha curta é rejeitada');

    r = await admin('/api/auth/setup', { method: 'POST', body: { name: 'Renato', email: 'admin@example.com', password: 'senha-forte-123' } });
    assert.equal(r.status, 201);
    assert.equal(r.body.user.role, 'admin');
    assert.equal(r.body.user.passwordHash, undefined, 'hash nunca vai para o cliente');

    r = await admin('/api/auth/setup', { method: 'POST', body: { name: 'X', email: 'x@example.com', password: 'senha-forte-123' } });
    assert.equal(r.status, 409, 'setup só funciona uma vez');

    // Google com e-mail não cadastrado é recusado.
    const guest = app.client();
    r = await guest('/api/auth/google', { method: 'POST', body: { credential: 'fake' } });
    assert.equal(r.status, 403);

    // Admin cadastra o e-mail → login com Google passa a funcionar.
    r = await admin('/api/users', { method: 'POST', body: { name: 'Convidado', email: 'convidado@gmail.com' } });
    assert.equal(r.status, 201);
    r = await admin('/api/users', { method: 'POST', body: { name: 'Dup', email: 'CONVIDADO@gmail.com' } });
    assert.equal(r.status, 409, 'e-mail duplicado (sem diferenciar maiúsculas)');

    r = await guest('/api/auth/google', { method: 'POST', body: { credential: 'fake' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.role, 'user');

    // Seletor "Entrar com outra conta Google" manda access token em vez de ID token.
    const other = app.client();
    r = await other('/api/auth/google', { method: 'POST', body: { accessToken: 'fake-access' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.email, 'convidado@gmail.com');
    assert.deepEqual(app.googleCalls.at(-1), ['fake-access', 'access']);
    r = await other('/api/auth/google', { method: 'POST', body: {} });
    assert.equal(r.status, 400, 'sem credential nem accessToken');

    // Usuário comum: edita as próprias preferências, mas não administra.
    r = await guest('/api/users/me', {
      method: 'PATCH',
      body: { notify: false, preferences: { providers: ['netflix'], kinds: ['added'], mediaTypes: ['tv'] } },
    });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.preferences.providers, ['netflix']);

    r = await guest('/api/users/me', { method: 'PATCH', body: { preferences: { providers: ['xpto'], kinds: [], mediaTypes: [] } } });
    assert.equal(r.status, 400, 'plataforma inválida');

    r = await guest('/api/users/me', { method: 'PATCH', body: { role: 'admin' } });
    assert.equal(r.status, 403, 'não pode se promover');

    assert.equal((await guest('/api/users')).status, 403);
    assert.equal((await guest('/api/jobs/daily', { method: 'POST' })).status, 403);

    // Logout encerra a sessão.
    await guest('/api/auth/logout', { method: 'POST' });
    assert.equal((await guest('/api/users/me', { method: 'PATCH', body: {} })).status, 401);

    // Login com senha.
    const again = app.client();
    r = await again('/api/auth/login', { method: 'POST', body: { email: 'admin@example.com', password: 'errada-123' } });
    assert.equal(r.status, 401);
    r = await again('/api/auth/login', { method: 'POST', body: { email: 'ADMIN@example.com', password: 'senha-forte-123' } });
    assert.equal(r.status, 200);

    // Admin não pode excluir a si mesmo.
    r = await again(`/api/users/${r.body.user.id}`, { method: 'DELETE' });
    assert.equal(r.status, 400);
  });

  it('job diário exige token ou admin e dispara em segundo plano', async () => {
    const anon = app.client();
    assert.equal((await anon('/api/jobs/daily', { method: 'POST' })).status, 401);
    assert.equal(
      (await anon('/api/jobs/daily', { method: 'POST', headers: { authorization: 'Bearer errado' } })).status,
      401,
    );
    const r = await anon('/api/jobs/daily', { method: 'POST', headers: { authorization: 'Bearer job-secret' } });
    assert.equal(r.status, 202);

    // Espera terminar.
    for (let i = 0; i < 50; i++) {
      const run = await app.repos.jobRuns.latest();
      if (run && run.status !== 'running') break;
      await new Promise((res) => setTimeout(res, 20));
    }
    assert.equal((await app.repos.jobRuns.latest())?.status, 'success');
  });

  it('telas do catálogo respondem', async () => {
    const call = app.client();
    // Simula um segundo dia para existirem novidades.
    app.source.advance();
    await app.sync.runDaily({ notify: false, date: '2099-01-01' });

    const home = await call('/api/home');
    assert.equal(home.status, 200);
    assert.ok(home.body.rows.length > 0);

    const top = await call('/api/top?type=movie');
    assert.equal(top.status, 200);
    assert.equal(top.body.providers.length, 5);
    assert.ok(top.body.providers[0].items.length > 0);

    assert.equal((await call('/api/top?type=xyz')).status, 400);

    const releases = await call('/api/releases?provider=netflix');
    assert.equal(releases.status, 200);
    assert.equal(releases.body.providers.length, 1);
    assert.equal((await call('/api/releases?provider=nada')).status, 404);

    const changes = await call('/api/changes?kind=added&days=365000');
    assert.equal(changes.status, 200);

    assert.equal((await call('/api/titles/movie/80001')).status, 200);
    assert.equal((await call('/api/titles/movie/abc')).status, 400);
    assert.equal((await call('/api/rota-inexistente')).status, 404);
  });
});
