import { api } from '../core/api.js';
import { h, mount } from '../core/dom.js';
import { rankedCard } from '../components/card.js';
import { row, skeletonRows } from '../components/row.js';

/**
 * Mais vistos por plataforma (Top 10 com números grandes).
 * @param {HTMLElement} el
 * @param {import('../core/router.js').RouteContext} ctx
 */
export async function renderTop(el, ctx) {
  const type = ctx.query.get('tipo') === 'filmes' ? 'movie' : 'tv';
  const list = h('div', null, skeletonRows(5));

  mount(
    el,
    h(
      'div',
      { class: 'page page--rows' },
      h(
        'div',
        { class: 'page__head' },
        h('h1', { class: 'page__title' }, 'Mais vistos por plataforma'),
        h(
          'p',
          { class: 'page__subtitle' },
          'Os 10 títulos em maior destaque em cada serviço hoje, pelo índice de popularidade do TMDB (as plataformas não divulgam audiência oficial).',
        ),
        h(
          'div',
          { class: 'tabs', role: 'tablist' },
          h('a', { class: `chip${type === 'tv' ? ' is-active' : ''}`, href: '#/mais-vistos?tipo=series', role: 'tab' }, 'Séries'),
          h('a', { class: `chip${type === 'movie' ? ' is-active' : ''}`, href: '#/mais-vistos?tipo=filmes', role: 'tab' }, 'Filmes'),
        ),
      ),
      list,
    ),
  );

  try {
    /** @type {{ providers: { provider: string, name: string, color: string, items: any[] }[] }} */
    const data = await api.top(type);
    mount(
      list,
      data.providers.map((p) =>
        row({
          title: `Top 10 ${type === 'tv' ? 'séries' : 'filmes'} — ${p.name}`,
          color: p.color,
          cards: p.items.slice(0, 10).map((item, i) => rankedCard({ ...item, provider: p.provider }, i + 1)),
        }),
      ),
    );
  } catch (err) {
    mount(list, h('div', { class: 'empty-state' }, String(/** @type {Error} */ (err).message)));
  }
}
