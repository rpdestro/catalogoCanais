import { h } from '../core/dom.js';
import { gradientFor, shortDate, tmdbImage } from '../core/format.js';
import { store } from '../core/store.js';
import { openTitle } from './modal.js';

/**
 * @typedef {{
 *   tmdbId: number, mediaType: 'movie' | 'tv', title: string, overview: string,
 *   posterPath: string | null, backdropPath: string | null, releaseDate: string | null,
 *   voteAverage: number, popularity: number, provider?: string, kind?: string, date?: string
 * }} TitleItem
 */

/** Capa gerada quando não há imagem. @param {string} title */
export function placeholder(title) {
  return h('div', { class: 'placeholder', style: { background: gradientFor(title) } }, title);
}

/**
 * Imagem com fallback para capa gerada se a URL falhar.
 * @param {string | null} src @param {string} title @param {string} className
 */
export function image(src, title, className) {
  if (!src) return placeholder(title);
  const img = h('img', { class: className, src, alt: '', loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => img.replaceWith(placeholder(title)), { once: true });
  return img;
}

/**
 * Card horizontal (16:9) como na referência.
 * @param {TitleItem} item
 * @param {{ showProvider?: boolean, ribbon?: 'kind' | 'release' | null }} [options]
 */
export function titleCard(item, { showProvider = true, ribbon = 'kind' } = {}) {
  const provider = item.provider ? store.provider(item.provider) : undefined;
  const src = tmdbImage(item.backdropPath, 'w780') || tmdbImage(item.posterPath, 'w342');

  /** @type {HTMLElement | null} */
  let ribbonEl = null;
  if (ribbon === 'kind' && item.kind === 'added') ribbonEl = h('div', { class: 'card__ribbon' }, h('span', { class: 'is-new' }, 'Novo'));
  if (ribbon === 'kind' && item.kind === 'removed') ribbonEl = h('div', { class: 'card__ribbon' }, h('span', { class: 'is-out' }, 'Saiu'));
  if ((ribbon === 'kind' && item.kind === 'upcoming') || ribbon === 'release') {
    ribbonEl = h(
      'div',
      { class: 'card__ribbon' },
      h('span', { class: item.kind === 'upcoming' || ribbon === 'release' ? 'is-soon' : 'is-new' }, ribbon === 'release' ? 'Estreia' : 'Em breve'),
      item.releaseDate ? h('span', { class: 'is-date' }, shortDate(item.releaseDate)) : null,
    );
  }

  return h(
    'button',
    {
      class: 'card',
      type: 'button',
      'aria-label': item.title,
      onClick: () => openTitle(item),
    },
    image(src, item.title, 'card__img'),
    src ? h('div', { class: 'card__shade' }) : null,
    showProvider && provider ? h('span', { class: 'card__provider', style: { color: provider.color } }, provider.name) : null,
    src ? h('span', { class: 'card__title', style: ribbonEl ? { bottom: '26px' } : undefined }, item.title) : null,
    ribbonEl,
  );
}

/**
 * Card do ranking "Top 10" (número grande + pôster vertical).
 * @param {TitleItem} item @param {number} rank
 */
export function rankedCard(item, rank) {
  return h(
    'button',
    { class: 'card card--ranked', type: 'button', 'aria-label': `${rank}º — ${item.title}`, onClick: () => openTitle(item) },
    h('span', { class: 'card__rank', 'aria-hidden': 'true' }, rank),
    h('div', { class: 'card__poster' }, image(tmdbImage(item.posterPath, 'w342'), item.title, '')),
  );
}
