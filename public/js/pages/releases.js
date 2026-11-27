import { api } from '../core/api.js';
import { h, mount } from '../core/dom.js';
import { store } from '../core/store.js';
import { titleCard } from '../components/card.js';
import { row, skeletonRows } from '../components/row.js';

/**
 * Lançamentos das plataformas: o que entrou, estreias recentes e prévias.
 * Filtro por plataforma via ?plataforma=netflix
 * @param {HTMLElement} el
 * @param {import('../core/router.js').RouteContext} ctx
 */
export async function renderReleases(el, ctx) {
  const selected = ctx.query.get('plataforma') || '';
  const providers = store.get().config?.providers || [];
  const content = h('div', null, skeletonRows(4));

  mount(
    el,
    h(
      'div',
      { class: 'page page--rows' },
      h(
        'div',
        { class: 'page__head' },
        h('h1', { class: 'page__title' }, 'Lançamentos das plataformas'),
        h('p', { class: 'page__subtitle' }, 'O que acabou de entrar nos catálogos, as estreias mais recentes e as prévias do que vem por aí.'),
        h(
          'div',
          { class: 'tabs' },
          h('a', { class: `chip${!selected ? ' is-active' : ''}`, href: '#/lancamentos' }, 'Todas'),
          providers.map((p) =>
            h('a', { class: `chip${selected === p.key ? ' is-active' : ''}`, href: `#/lancamentos?plataforma=${p.key}` }, p.name),
          ),
        ),
      ),
      content,
    ),
  );

  try {
    /** @type {{ providers: any[], upcomingMovies: any[] }} */
    const data = await api.releases(selected || undefined);
    const sections = data.providers.map((p) => [
      h('h2', { class: 'section-title' }, h('span', { class: 'row__dot', style: { background: p.color } }), p.name),
      row({
        title: 'Chegaram nos últimos 30 dias',
        cards: p.arrivals.map((/** @type {any} */ i) => titleCard(i, { showProvider: false })),
        empty: 'Nenhuma entrada detectada ainda — as entradas aparecem a partir da segunda busca diária.',
      }),
      row({
        title: 'Estreias recentes',
        subtitle: 'lançados nos últimos 45 dias',
        cards: p.fresh.map((/** @type {any} */ i) => titleCard({ ...i, provider: p.provider }, { showProvider: false, ribbon: null })),
      }),
      row({
        title: 'Prévias — em breve',
        cards: p.upcoming.map((/** @type {any} */ i) =>
          titleCard({ ...i, provider: p.provider, kind: 'upcoming' }, { showProvider: false }),
        ),
        empty: 'Nenhuma prévia de série anunciada para esta plataforma.',
      }),
    ]);

    mount(
      content,
      sections,
      !selected
        ? [
            h('h2', { class: 'section-title' }, 'Próximas estreias no cinema'),
            row({
              title: 'Chegam aos streamings nos meses seguintes',
              cards: data.upcomingMovies.map((i) => titleCard({ ...i, kind: 'upcoming' })),
            }),
          ]
        : null,
    );
  } catch (err) {
    mount(content, h('div', { class: 'empty-state' }, String(/** @type {Error} */ (err).message)));
  }
}
