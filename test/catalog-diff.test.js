import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffCatalog } from '../src/services/catalog-diff.js';
import { title } from './helpers.js';

describe('diffCatalog', () => {
  it('primeira execução é baseline: nada entra nem sai', () => {
    const r = diffCatalog(new Set(), [title(1), title(2)]);
    assert.equal(r.baseline, true);
    assert.deepEqual(r.added, []);
    assert.deepEqual(r.removedIds, []);
  });

  it('detecta entradas e saídas', () => {
    const r = diffCatalog(new Set([1, 2, 3]), [title(2), title(3), title(4)]);
    assert.equal(r.baseline, false);
    assert.deepEqual(r.added.map((t) => t.tmdbId), [4]);
    assert.deepEqual(r.removedIds, [1]);
  });

  it('ignora saídas quando o catálogo atual encolhe demais (falha parcial da API)', () => {
    const previous = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const r = diffCatalog(previous, [title(1), title(2), title(11)]);
    assert.equal(r.removalsSkipped, true);
    assert.deepEqual(r.removedIds, []);
    assert.deepEqual(r.added.map((t) => t.tmdbId), [11]);
  });

  it('minRatio 0 sempre registra saídas', () => {
    const r = diffCatalog(new Set([1, 2, 3]), [], { minRatio: 0 });
    assert.deepEqual(r.removedIds, [1, 2, 3]);
  });
});
