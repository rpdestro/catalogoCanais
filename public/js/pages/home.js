import { api } from '../core/api.js';
import { h, mount } from '../core/dom.js';
import { relativeTime } from '../core/format.js';
import { store } from '../core/store.js';
import { titleCard } from '../components/card.js';
import { hero } from '../components/hero.js';
import { openTitle } from '../components/modal.js';
import { row, skeletonRows } from '../components/row.js';

/**
 * Tela inicial: destaque + fileiras (novidades, por plataforma, em alta, em breve, saíram).
 * @param {HTMLElement} el
 * @param {import('../core/router.js').RouteContext} ctx
 */
export async function renderHome(el, ctx) {
  mount(el, h('div', { class: 'page page--rows' }, skeletonRows(4)));

  // Link vindo do e-mail: #/titulo/:type/:id abre o modal direto.
  if (ctx.params.type && ctx.params.id) {
    api
      .details(ctx.params.type === 'movie' ? 'movie' : 'tv', Number(ctx.params.id))
      .then((/** @type {any} */ d) => openTitle(d.title))
      .catch(() => {});
  }

  try {
    /** @type {{ hero: any, rows: any[], lastSync: string | null }} */
    const data = await api.home();
    const rows = data.rows.map((r) => {
      const provider = r.provider ? store.provider(r.provider) : undefined;
      return row({
        title: r.title,
        subtitle: r.subtitle,
        color: provider?.color,
        cards: r.items.map((/** @type {any} */ item) =>
          titleCard({ ...item, provider: item.provider || r.provider }, { showProvider: !r.provider }),
        ),
      });
    });

    mount(
      el,
      data.hero ? hero(data.hero) : null,
      h(
        'div',
        { class: data.hero ? 'rows' : 'rows page page--rows' },
        rows.length ? rows : h('div', { class: 'empty-state' }, 'Ainda não há dados. A primeira busca diária vai preencher o catálogo.'),
        h('p', { class: 'muted', style: { padding: '0 var(--gutter)' } }, `Última busca nos catálogos: ${relativeTime(data.lastSync)}.`),
      ),
    );
  } catch (err) {
    mount(el, h('div', { class: 'page empty-state' }, 'Não foi possível carregar o catálogo. ', String(/** @type {Error} */ (err).message)));
  }
}
