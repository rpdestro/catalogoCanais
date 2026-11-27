import { h } from '../core/dom.js';
import { gradientFor, mediaLabel, stars, tmdbImage, year } from '../core/format.js';
import { store } from '../core/store.js';
import { openTitle } from './modal.js';

/**
 * Grande destaque no topo da tela inicial (como na referência).
 * @param {import('./card.js').TitleItem} item
 */
export function hero(item) {
  const provider = item.provider ? store.provider(item.provider) : undefined;
  const bg = tmdbImage(item.backdropPath, 'w1280');
  const style = bg ? { backgroundImage: `url("${bg}")` } : { backgroundImage: gradientFor(item.title) };

  const badge =
    item.kind === 'added'
      ? ['Novidade', provider?.name || '']
      : item.kind === 'upcoming'
        ? ['Em breve', provider?.name || '']
        : ['Em alta', provider?.name || ''];

  return h(
    'section',
    { class: 'hero', style },
    h(
      'div',
      { class: 'hero__content' },
      h('span', { class: 'hero__badge' }, badge[0], badge[1] ? h('b', null, badge[1]) : null),
      h('h1', { class: 'hero__title' }, item.title),
      h(
        'div',
        { class: 'hero__meta' },
        item.voteAverage ? h('span', { class: 'stars', 'aria-label': `Nota ${item.voteAverage}` }, stars(item.voteAverage)) : null,
        year(item.releaseDate) ? h('span', null, year(item.releaseDate)) : null,
        h('span', { class: 'tag' }, mediaLabel(item.mediaType)),
      ),
      item.overview ? h('p', { class: 'hero__overview' }, item.overview) : null,
      h(
        'div',
        { class: 'hero__actions' },
        h('button', { class: 'btn btn--primary', type: 'button', onClick: () => openTitle(item) }, '▶ Ver detalhes'),
        h('a', { class: 'btn btn--ghost', href: '#/lancamentos' }, 'ⓘ Lançamentos'),
      ),
    ),
  );
}
