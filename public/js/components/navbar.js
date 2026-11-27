import { api } from '../core/api.js';
import { $, h, mount } from '../core/dom.js';
import { navigate } from '../core/router.js';
import { store } from '../core/store.js';
import { toastError } from './toast.js';

/** Liga a navbar: fundo sólido ao rolar, link ativo e área do usuário. */
export function initNavbar() {
  const bar = $('#navbar');
  const onScroll = () => bar.classList.toggle('is-solid', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  renderUser();
  store.subscribe(renderUser);
}

/** @param {string} routeName */
export function setActiveRoute(routeName) {
  document.querySelectorAll('.nav a').forEach((a) => {
    a.classList.toggle('is-active', /** @type {HTMLElement} */ (a).dataset.route === routeName);
  });
}

function renderUser() {
  const slot = $('#navbar-user');
  const { user } = store.get();
  if (!user) {
    mount(slot, h('a', { class: 'btn btn--accent btn--small', href: '#/entrar' }, 'Entrar'));
    return;
  }
  const avatar = user.picture
    ? h('img', { class: 'avatar', src: user.picture, alt: '', referrerpolicy: 'no-referrer' })
    : h('span', { class: 'avatar', 'aria-hidden': 'true' }, user.name.charAt(0).toUpperCase());

  mount(
    slot,
    h('a', { href: '#/configuracoes', title: `${user.name} — Configurações`, 'aria-label': 'Minha conta' }, avatar),
    h(
      'button',
      {
        class: 'btn btn--ghost btn--small',
        type: 'button',
        onClick: async () => {
          try {
            await api.logout();
            // Impede que o Google entre de novo sozinho com a mesma conta.
            /** @type {any} */ (window).google?.accounts?.id?.disableAutoSelect();
            store.set({ user: null });
            navigate('/');
          } catch (err) {
            toastError(err);
          }
        },
      },
      'Sair',
    ),
  );
}
