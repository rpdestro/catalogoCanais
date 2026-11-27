import { h } from '../core/dom.js';

/**
 * Fileira horizontal com rolagem e setas (estilo streaming).
 * @param {{ title: string, subtitle?: string, color?: string, cards: HTMLElement[], empty?: string }} props
 */
export function row({ title, subtitle, color, cards, empty = 'Nada por aqui ainda.' }) {
  const track = h('div', { class: 'row__track' }, cards);
  /** @param {1 | -1} dir */
  const scroll = (dir) => track.scrollBy({ left: dir * track.clientWidth * 0.85 });

  return h(
    'section',
    { class: 'row' },
    h(
      'div',
      { class: 'row__header' },
      color ? h('span', { class: 'row__dot', style: { background: color } }) : null,
      h('h2', { class: 'row__title' }, title),
      subtitle ? h('span', { class: 'row__subtitle' }, subtitle) : null,
    ),
    cards.length
      ? h(
          'div',
          { class: 'row__viewport' },
          h('button', { class: 'row__arrow row__arrow--prev', type: 'button', 'aria-label': 'Anterior', onClick: () => scroll(-1) }, '‹'),
          track,
          h('button', { class: 'row__arrow row__arrow--next', type: 'button', 'aria-label': 'Próximo', onClick: () => scroll(1) }, '›'),
        )
      : h('p', { class: 'row__empty' }, empty),
  );
}

/** Placeholder animado enquanto carrega. @param {number} [rows] */
export function skeletonRows(rows = 3) {
  return Array.from({ length: rows }, () =>
    h('div', { class: 'row' }, h('div', { class: 'skeleton-row' }, Array.from({ length: 8 }, () => h('div', { class: 'skeleton' })))),
  );
}
