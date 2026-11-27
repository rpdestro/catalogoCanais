/**
 * Ponto de entrada do front: carrega configuração e sessão, liga a navbar e o roteador.
 */
import { api } from './core/api.js';
import { $, h, mount } from './core/dom.js';
import { startRouter } from './core/router.js';
import { store } from './core/store.js';
import { initNavbar, setActiveRoute } from './components/navbar.js';
import { renderHome } from './pages/home.js';
import { renderLogin } from './pages/login.js';
import { renderReleases } from './pages/releases.js';
import { renderSettings } from './pages/settings.js';
import { renderTop } from './pages/top.js';

/** @type {import('./core/router.js').Route[]} */
const routes = [
  { name: 'home', pattern: '/', render: renderHome },
  { name: 'home', pattern: '/titulo/:type/:id', render: renderHome },
  { name: 'top', pattern: '/mais-vistos', render: renderTop },
  { name: 'releases', pattern: '/lancamentos', render: renderReleases },
  { name: 'settings', pattern: '/configuracoes', render: renderSettings },
  { name: 'login', pattern: '/entrar', render: renderLogin },
];

/** @type {import('./core/router.js').Route} */
const notFound = {
  name: 'notfound',
  pattern: '',
  render: (el) =>
    mount(el, h('div', { class: 'page empty-state' }, h('h1', null, 'Página não encontrada'), h('a', { class: 'btn btn--accent', href: '#/' }, 'Voltar ao início'))),
};

async function boot() {
  const outlet = $('#view');
  try {
    const [config, status] = await Promise.all([api.config(), api.authStatus()]);
    store.set({ config, user: status.user, needsSetup: status.needsSetup });
    $('#demo-banner').hidden = !config.demoMode;
  } catch {
    mount(outlet, h('div', { class: 'page empty-state' }, 'Servidor indisponível. Tente novamente em instantes.'));
    return;
  }

  initNavbar();
  await startRouter({
    routes,
    outlet,
    notFound,
    onChange: (name) => {
      setActiveRoute(name);
      window.scrollTo({ top: 0 });
    },
  });
}

boot();
