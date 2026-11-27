import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatDate, gradientFor, shortDate, stars, tmdbImage } from '../public/js/core/format.js';
import { compile, match } from '../public/js/core/router.js';

/** Módulos puros do front são testáveis no Node, sem navegador. */
describe('front: format', () => {
  it('datas', () => {
    assert.equal(formatDate('2025-03-09'), '09/03/2025');
    assert.equal(formatDate(null), '');
    assert.equal(shortDate('2025-12-05'), '5 dez');
  });

  it('estrelas a partir da nota 0–10', () => {
    assert.equal(stars(10), '★★★★★');
    assert.equal(stars(6.1), '★★★☆☆');
    assert.equal(stars(0), '☆☆☆☆☆');
  });

  it('imagens do TMDB', () => {
    assert.equal(tmdbImage('/a.jpg', 'w300'), 'https://image.tmdb.org/t/p/w300/a.jpg');
    assert.equal(tmdbImage(null, 'w300'), null);
  });

  it('gradiente é determinístico', () => {
    assert.equal(gradientFor('Abc'), gradientFor('Abc'));
    assert.notEqual(gradientFor('Abc'), gradientFor('Xyz'));
  });
});

describe('front: router', () => {
  const noop = () => {};
  const routes = [
    { name: 'home', pattern: '/', render: noop },
    { name: 'title', pattern: '/titulo/:type/:id', render: noop },
    { name: 'releases', pattern: '/lancamentos', render: noop },
  ];

  it('casa rotas com parâmetros e query string', () => {
    const r = match('#/titulo/tv/42', routes);
    assert.equal(r?.route.name, 'title');
    assert.deepEqual(r?.ctx.params, { type: 'tv', id: '42' });

    const q = match('#/lancamentos?plataforma=netflix', routes);
    assert.equal(q?.ctx.query.get('plataforma'), 'netflix');
  });

  it('hash vazio vai para a home; rota desconhecida retorna null', () => {
    assert.equal(match('', routes)?.route.name, 'home');
    assert.equal(match('#/nada', routes), null);
    assert.ok(compile('/a/:b').test('/a/1'));
  });
});
