import { api } from '../core/api.js';
import { $, h, mount } from '../core/dom.js';
import { formatDate, mediaLabel, stars, tmdbImage } from '../core/format.js';
import { store } from '../core/store.js';
import { image } from './card.js';

/** @type {(() => void) | null} */
let closeCurrent = null;

/**
 * Abre o modal de detalhes. Mostra os dados já conhecidos na hora e
 * completa com detalhes (trailer, elenco, onde assistir) ao carregar.
 * @param {import('./card.js').TitleItem} item
 */
export function openTitle(item) {
  closeCurrent?.();
  const root = $('#modal-root');
  const previousFocus = document.activeElement;
  const details = h('div', { class: 'modal__side' }, h('div', { class: 'spinner', style: { margin: '10px 0' } }));
  const media = h('div', { class: 'modal__media' }, image(tmdbImage(item.backdropPath, 'w1280') || tmdbImage(item.posterPath, 'w780'), item.title, ''));
  const provider = item.provider ? store.provider(item.provider) : undefined;

  const closeBtn = h('button', { class: 'modal__close', type: 'button', 'aria-label': 'Fechar' }, '✕');
  const dialog = h(
    'div',
    { class: 'modal__dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': item.title },
    closeBtn,
    media,
    h(
      'div',
      { class: 'modal__body' },
      h(
        'div',
        null,
        h('h2', { class: 'modal__title' }, item.title),
        h(
          'div',
          { class: 'modal__meta' },
          item.voteAverage ? h('span', { class: 'stars' }, stars(item.voteAverage)) : null,
          item.releaseDate ? h('span', null, formatDate(item.releaseDate)) : null,
          h('span', { class: 'tag' }, mediaLabel(item.mediaType)),
          provider ? h('span', { class: 'tag', style: { borderColor: provider.color, color: provider.color } }, provider.name) : null,
          item.kind === 'removed' && item.date ? h('span', { class: 'badge badge--fail' }, `Saiu em ${formatDate(item.date)}`) : null,
          item.kind === 'added' && item.date ? h('span', { class: 'badge badge--ok' }, `Entrou em ${formatDate(item.date)}`) : null,
        ),
        h('p', { class: 'modal__overview' }, item.overview || 'Sinopse indisponível.'),
      ),
      details,
    ),
  );
  const overlay = h('div', { class: 'modal' }, dialog);

  function close() {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    document.body.style.overflow = '';
    closeCurrent = null;
    if (previousFocus instanceof HTMLElement) previousFocus.focus();
    if (location.hash.startsWith('#/titulo/')) history.replaceState(null, '', '#/');
  }
  /** @param {KeyboardEvent} e */
  function onKey(e) {
    if (e.key === 'Escape') close();
  }

  overlay.addEventListener('click', (e) => e.target === overlay && close());
  closeBtn.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.style.overflow = 'hidden';
  closeCurrent = close;
  root.append(overlay);
  closeBtn.focus();

  api
    .details(item.mediaType, item.tmdbId)
    .then((/** @type {any} */ d) => {
      if (!overlay.isConnected) return;
      if (d.trailerKey) {
        media.classList.add('has-video');
        mount(
          media,
          h('iframe', {
            src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(d.trailerKey)}?rel=0`,
            title: `Trailer de ${item.title}`,
            allow: 'encrypted-media; picture-in-picture',
            allowfullscreen: true,
            loading: 'lazy',
          }),
        );
      }
      mount(
        details,
        d.cast?.length ? h('p', null, h('b', null, 'Elenco: '), d.cast.join(', ')) : null,
        d.genres?.length ? h('p', null, h('b', null, 'Gêneros: '), d.genres.join(', ')) : null,
        d.runtime ? h('p', null, h('b', null, 'Duração: '), `${d.runtime} min`) : null,
        d.seasons ? h('p', null, h('b', null, 'Temporadas: '), d.seasons) : null,
        d.watchProviders?.length
          ? h(
              'div',
              null,
              h('b', null, 'Onde assistir:'),
              h(
                'div',
                { class: 'providers-list' },
                d.watchProviders.map((/** @type {{ name: string, logoPath: string | null }} */ p) =>
                  p.logoPath ? h('img', { src: tmdbImage(p.logoPath, 'w92'), alt: p.name, title: p.name }) : h('span', { class: 'tag' }, p.name),
                ),
              ),
            )
          : null,
      );
    })
    .catch(() => mount(details, h('p', null, 'Não foi possível carregar mais detalhes.')));
}
