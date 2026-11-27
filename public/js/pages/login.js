import { api } from '../core/api.js';
import { h, mount } from '../core/dom.js';
import { navigate } from '../core/router.js';
import { store } from '../core/store.js';
import { toast } from '../components/toast.js';

/**
 * Login com Google (Google Identity Services) ou e-mail/senha.
 * Se ainda não existir nenhum usuário, mostra a criação do administrador.
 * @param {HTMLElement} el
 * @param {import('../core/router.js').RouteContext} ctx
 */
export function renderLogin(el, ctx) {
  const back = ctx.query.get('voltar') || '';
  const { user, needsSetup, config } = store.get();
  if (user) {
    navigate(`/${back}`);
    return;
  }

  const error = h('p', { class: 'error-text', role: 'alert' });
  /** @param {{ user: any }} res */
  const onLoggedIn = async (res) => {
    store.set({ user: res.user, needsSetup: false });
    toast(`Bem-vindo(a), ${res.user.name.split(' ')[0]}!`);
    navigate(`/${back}`);
  };
  /** @param {unknown} err */
  const onError = (err) => {
    error.textContent = err instanceof Error ? err.message : 'Falha no login.';
  };

  const googleSlot = h('div', { class: 'auth__google' });
  // O botão do Google mostra a última conta usada no navegador; este link abre o seletor de contas.
  const otherAccount = h(
    'button',
    {
      class: 'auth__link',
      type: 'button',
      onClick: () => {
        error.textContent = '';
        chooseGoogleAccount(/** @type {string} */ (config?.googleClientId), (accessToken) =>
          api.loginGoogleAccessToken(accessToken).then(onLoggedIn, onError),
        ).catch(onError);
      },
    },
    'Entrar com outra conta Google',
  );
  const googleBlock = config?.googleClientId
    ? [googleSlot, otherAccount, h('div', { class: 'auth__divider' }, needsSetup ? 'ou crie com senha' : 'ou entre com e-mail')]
    : [];

  /** @type {HTMLFormElement} */
  const form = /** @type {any} */ (
    h(
      'form',
      null,
      needsSetup
        ? h('div', { class: 'field' }, h('label', { for: 'lg-name' }, 'Seu nome'), h('input', { id: 'lg-name', name: 'name', type: 'text', required: true, autocomplete: 'name' }))
        : null,
      h('div', { class: 'field' }, h('label', { for: 'lg-email' }, 'E-mail'), h('input', { id: 'lg-email', name: 'email', type: 'email', required: true, autocomplete: 'email' })),
      h(
        'div',
        { class: 'field' },
        h('label', { for: 'lg-pass' }, 'Senha'),
        h('input', { id: 'lg-pass', name: 'password', type: 'password', required: true, minlength: needsSetup ? 8 : undefined, autocomplete: needsSetup ? 'new-password' : 'current-password' }),
      ),
      error,
      h('button', { class: 'btn btn--accent', type: 'submit' }, needsSetup ? 'Criar administrador' : 'Entrar'),
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.textContent = '';
    const v = (/** @type {string} */ n) => /** @type {HTMLInputElement} */ (form.elements.namedItem(n)).value;
    try {
      const res = needsSetup
        ? await api.setup({ name: v('name'), email: v('email'), password: v('password') })
        : await api.login(v('email'), v('password'));
      await onLoggedIn(res);
    } catch (err) {
      onError(err);
    }
  });

  mount(
    el,
    h(
      'div',
      { class: 'auth' },
      h(
        'div',
        { class: 'auth__box' },
        h('h1', null, needsSetup ? 'Primeiro acesso' : 'Entrar'),
        needsSetup
          ? h('p', { class: 'muted', style: { marginTop: '-10px', marginBottom: '20px' } }, 'Nenhum usuário cadastrado ainda. Crie a conta de administrador.')
          : null,
        googleBlock,
        form,
        h('p', { class: 'muted', style: { marginTop: '20px' } }, 'O acesso é liberado pelo administrador em Configurações › Usuários e e-mails.'),
      ),
    ),
  );

  if (config?.googleClientId) renderGoogleButton(googleSlot, config.googleClientId, (credential) => api.loginGoogle(credential).then(onLoggedIn, onError));
}

/** @type {Promise<void> | null} */
let gsiLoading = null;
function loadGsi() {
  gsiLoading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Falha ao carregar o login do Google.'));
    document.head.append(s);
  });
  return gsiLoading;
}

/**
 * @param {HTMLElement} slot
 * @param {string} clientId
 * @param {(credential: string) => void} onCredential
 */
async function renderGoogleButton(slot, clientId, onCredential) {
  try {
    await loadGsi();
    const google = /** @type {any} */ (window).google;
    google.accounts.id.initialize({
      client_id: clientId,
      callback: (/** @type {{ credential: string }} */ r) => onCredential(r.credential),
      ux_mode: 'popup',
      auto_select: false,
    });
    google.accounts.id.renderButton(slot, { theme: 'filled_black', size: 'large', shape: 'rectangular', text: 'signin_with', locale: 'pt-BR', width: 320 });
  } catch (err) {
    slot.textContent = err instanceof Error ? err.message : 'Login do Google indisponível.';
  }
}

/**
 * Abre o seletor de contas do Google (sempre pergunta qual conta usar) e devolve um access token.
 * @param {string} clientId
 * @param {(accessToken: string) => void} onToken
 */
async function chooseGoogleAccount(clientId, onToken) {
  await loadGsi();
  const google = /** @type {any} */ (window).google;
  const client = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: 'openid email profile',
    prompt: 'select_account',
    callback: (/** @type {{ access_token?: string, error?: string }} */ r) => {
      if (r.access_token) onToken(r.access_token);
    },
  });
  client.requestAccessToken();
}
