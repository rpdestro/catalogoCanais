import { api } from '../core/api.js';
import { h, mount } from '../core/dom.js';
import { relativeTime } from '../core/format.js';
import { navigate } from '../core/router.js';
import { store } from '../core/store.js';
import { toast, toastError } from '../components/toast.js';

/** @typedef {import('../core/store.js').User} User */

const KINDS = [
  ['added', 'Títulos que entraram'],
  ['upcoming', 'Prévias de lançamentos'],
  ['removed', 'Títulos que saíram'],
];
const MEDIA = [
  ['movie', 'Filmes'],
  ['tv', 'Séries'],
];

/**
 * Menu de configurações: preferências do usuário, cadastro de usuários (admin)
 * e controle da busca diária (admin).
 * @param {HTMLElement} el
 */
export async function renderSettings(el) {
  const user = store.get().user;
  if (!user) {
    navigate('/entrar?voltar=configuracoes');
    return;
  }

  mount(
    el,
    h(
      'div',
      { class: 'page' },
      h('h1', { class: 'page__title' }, 'Configurações'),
      h('p', { class: 'page__subtitle' }, 'Gerencie seu perfil, as regras de notificação por e-mail e os usuários cadastrados.'),
      profilePanel(user),
      user.role === 'admin' ? usersPanel(user) : null,
      user.role === 'admin' ? jobPanel() : null,
      futurePanel(),
    ),
  );
}

/** Checkbox com rótulo. @param {string} name @param {string} value @param {string} label @param {boolean} checked */
function check(name, value, label, checked) {
  return h('label', { class: 'check' }, h('input', { type: 'checkbox', name, value, checked }), label);
}

/** @param {HTMLFormElement} form @param {string} name */
const checkedValues = (form, name) =>
  [...form.querySelectorAll(`input[name="${name}"]:checked`)].map((i) => /** @type {HTMLInputElement} */ (i).value);

/** @param {HTMLFormElement} form @param {string} name */
const field = (form, name) => /** @type {HTMLInputElement} */ (form.elements.namedItem(name));

/** @param {User} user */
function profilePanel(user) {
  const providers = store.get().config?.providers || [];
  const allProviders = user.preferences.providers.length === 0;

  /** @type {HTMLFormElement} */
  const form = /** @type {any} */ (
    h(
      'form',
      { class: 'panel' },
      h('h2', { class: 'panel__title' }, 'Meu perfil e notificações'),
      h('p', { class: 'panel__hint' }, `Os e-mails de novidades são enviados para ${user.email} após a busca diária.`),
      h(
        'div',
        { class: 'grid-2' },
        h(
          'div',
          null,
          h('div', { class: 'field' }, h('label', { for: 'pf-name' }, 'Nome'), h('input', { id: 'pf-name', name: 'name', type: 'text', value: user.name, required: true, maxlength: 100 })),
          h(
            'div',
            { class: 'field' },
            h('label', { for: 'pf-pass' }, user.hasPassword ? 'Nova senha (opcional)' : 'Criar senha (opcional — você já entra com Google)'),
            h('input', { id: 'pf-pass', name: 'password', type: 'password', minlength: 8, autocomplete: 'new-password', placeholder: 'mínimo 8 caracteres' }),
          ),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'notify', checked: user.notify }), 'Receber e-mails de novidades'),
        ),
        h(
          'div',
          null,
          h(
            'fieldset',
            { class: 'field' },
            h('legend', null, 'Plataformas de interesse (nenhuma marcada = todas)'),
            h('div', { class: 'checks' }, providers.map((p) => check('providers', p.key, p.name, !allProviders && user.preferences.providers.includes(p.key)))),
          ),
          h(
            'fieldset',
            { class: 'field' },
            h('legend', null, 'Avisar sobre'),
            h('div', { class: 'checks' }, KINDS.map(([v, l]) => check('kinds', v, l, user.preferences.kinds.includes(v)))),
          ),
          h(
            'fieldset',
            { class: 'field' },
            h('legend', null, 'Tipos'),
            h('div', { class: 'checks' }, MEDIA.map(([v, l]) => check('mediaTypes', v, l, user.preferences.mediaTypes.includes(v)))),
          ),
        ),
      ),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn btn--accent', type: 'submit' }, 'Salvar')),
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = field(form, 'password').value;
    try {
      const updated = await api.updateUser('me', {
        name: field(form, 'name').value,
        notify: field(form, 'notify').checked,
        preferences: {
          providers: checkedValues(form, 'providers'),
          kinds: checkedValues(form, 'kinds'),
          mediaTypes: checkedValues(form, 'mediaTypes'),
        },
        ...(password ? { password } : {}),
      });
      store.set({ user: updated });
      field(form, 'password').value = '';
      toast('Preferências salvas.');
    } catch (err) {
      toastError(err);
    }
  });
  return form;
}

/** @param {User} me */
function usersPanel(me) {
  const tbody = h('tbody', null, h('tr', null, h('td', { colspan: 6 }, 'Carregando...')));

  async function load() {
    try {
      /** @type {User[]} */
      const users = await api.users();
      mount(tbody, users.map((u) => userRow(u, me, load)));
    } catch (err) {
      toastError(err);
    }
  }

  /** @type {HTMLFormElement} */
  const form = /** @type {any} */ (
    h(
      'form',
      { class: 'grid-2', style: { alignItems: 'end' } },
      h('div', { class: 'field' }, h('label', { for: 'nu-name' }, 'Nome'), h('input', { id: 'nu-name', name: 'name', type: 'text', required: true, maxlength: 100 })),
      h('div', { class: 'field' }, h('label', { for: 'nu-email' }, 'E-mail (Gmail para login com Google)'), h('input', { id: 'nu-email', name: 'email', type: 'email', required: true })),
      h(
        'div',
        { class: 'field' },
        h('label', { for: 'nu-role' }, 'Perfil'),
        h('select', { id: 'nu-role', name: 'role' }, h('option', { value: 'user' }, 'Usuário'), h('option', { value: 'admin' }, 'Administrador')),
      ),
      h('div', { class: 'field' }, h('label', { for: 'nu-pass' }, 'Senha (opcional)'), h('input', { id: 'nu-pass', name: 'password', type: 'password', minlength: 8, autocomplete: 'new-password' })),
      h('div', { class: 'form-actions' }, h('button', { class: 'btn btn--accent', type: 'submit' }, '+ Cadastrar usuário')),
    )
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const password = field(form, 'password').value;
    try {
      await api.createUser({
        name: field(form, 'name').value,
        email: field(form, 'email').value,
        role: /** @type {HTMLSelectElement} */ (form.elements.namedItem('role')).value,
        ...(password ? { password } : {}),
      });
      form.reset();
      toast('Usuário cadastrado.');
      load();
    } catch (err) {
      toastError(err);
    }
  });

  load();
  return h(
    'section',
    { class: 'panel' },
    h('h2', { class: 'panel__title' }, 'Usuários e e-mails'),
    h('p', { class: 'panel__hint' }, 'Somente e-mails cadastrados aqui conseguem entrar. Usuários sem senha entram com a conta Google do mesmo e-mail.'),
    form,
    h(
      'div',
      { class: 'table-wrap', style: { marginTop: '18px' } },
      h(
        'table',
        { class: 'table' },
        h('thead', null, h('tr', null, ['Nome', 'E-mail', 'Perfil', 'Notificações', 'Último acesso', ''].map((t) => h('th', null, t)))),
        tbody,
      ),
    ),
  );
}

/** @param {User} u @param {User} me @param {() => void} reload */
function userRow(u, me, reload) {
  const isMe = u.id === me.id;
  /** @param {() => Promise<unknown>} fn @param {string} ok */
  const act = (fn, ok) => async () => {
    try {
      await fn();
      toast(ok);
      reload();
    } catch (err) {
      toastError(err);
    }
  };
  return h(
    'tr',
    null,
    h('td', null, u.name, isMe ? h('span', { class: 'muted' }, ' (você)') : null),
    h('td', null, u.email),
    h('td', null, h('span', { class: `badge${u.role === 'admin' ? ' badge--admin' : ''}` }, u.role === 'admin' ? 'Admin' : 'Usuário')),
    h('td', null, h('span', { class: `badge${u.notify ? ' badge--ok' : ''}` }, u.notify ? 'Ativas' : 'Desligadas')),
    h('td', { class: 'muted' }, u.lastLoginAt ? relativeTime(u.lastLoginAt) : 'nunca'),
    h(
      'td',
      { style: { whiteSpace: 'nowrap', textAlign: 'right' } },
      h(
        'button',
        { class: 'btn btn--ghost btn--small', type: 'button', onClick: act(() => api.updateUser(u.id, { notify: !u.notify }), 'Notificações atualizadas.') },
        u.notify ? 'Pausar e-mails' : 'Ativar e-mails',
      ),
      ' ',
      !isMe
        ? h(
            'button',
            {
              class: 'btn btn--ghost btn--small',
              type: 'button',
              onClick: act(() => api.updateUser(u.id, { role: u.role === 'admin' ? 'user' : 'admin' }), 'Perfil atualizado.'),
            },
            u.role === 'admin' ? 'Tornar usuário' : 'Tornar admin',
          )
        : null,
      ' ',
      !isMe
        ? h(
            'button',
            {
              class: 'btn btn--danger btn--small',
              type: 'button',
              onClick: () => {
                if (confirm(`Excluir ${u.name} (${u.email})?`)) act(() => api.deleteUser(u.id), 'Usuário excluído.')();
              },
            },
            'Excluir',
          )
        : null,
    ),
  );
}

function jobPanel() {
  const status = h('div', { class: 'muted' }, 'Carregando...');
  const stats = h('div', { class: 'stat-grid', style: { marginTop: '14px' } });
  const config = store.get().config;

  async function load() {
    try {
      const [run, providerStats] = await Promise.all([api.latestJob(), api.stats()]);
      mount(
        status,
        run
          ? [
              'Última busca: ',
              h('span', { class: `badge ${run.status === 'success' ? 'badge--ok' : run.status === 'failed' ? 'badge--fail' : ''}` }, statusLabel(run.status)),
              ` iniciada ${relativeTime(run.startedAt)}`,
              run.stats?.changes !== undefined ? ` · ${run.stats.changes} mudança(s) · ${run.stats.emails?.sent ?? 0} e-mail(s) enviados` : '',
              run.error ? h('div', { class: 'error-text' }, run.error) : null,
            ]
          : 'Nenhuma busca executada ainda.',
      );
      mount(
        stats,
        providerStats.map((/** @type {any} */ p) =>
          h('div', { class: 'stat', style: { '--c': p.color } }, h('div', { class: 'stat__value' }, p.activeTitles.toLocaleString('pt-BR')), h('div', { class: 'stat__label' }, `títulos na ${p.name}`)),
        ),
      );
      return run;
    } catch (err) {
      toastError(err);
      return null;
    }
  }

  const runBtn = h('button', { class: 'btn btn--accent', type: 'button' }, 'Buscar agora');
  runBtn.addEventListener('click', async () => {
    runBtn.setAttribute('disabled', '');
    try {
      await api.runJob();
      toast('Busca iniciada. Isso pode levar alguns minutos.');
      // Acompanha até terminar.
      const timer = setInterval(async () => {
        const run = await load();
        if (!run || run.status !== 'running') {
          clearInterval(timer);
          runBtn.removeAttribute('disabled');
        }
      }, 5000);
    } catch (err) {
      toastError(err);
      runBtn.removeAttribute('disabled');
    }
  });

  load();
  return h(
    'section',
    { class: 'panel' },
    h('h2', { class: 'panel__title' }, 'Busca diária nos catálogos'),
    h(
      'p',
      { class: 'panel__hint' },
      `Roda automaticamente todo dia às 06:00 (Brasília) via GitHub Actions. Envio de e-mails: ${config?.mailer === 'brevo' ? 'Brevo' : 'somente log (configure BREVO_API_KEY)'}.`,
    ),
    status,
    stats,
    h(
      'div',
      { class: 'form-actions', style: { marginTop: '18px' } },
      runBtn,
      h(
        'button',
        {
          class: 'btn btn--ghost',
          type: 'button',
          onClick: async () => {
            try {
              await api.testEmail();
              toast('E-mail de teste enviado para você.');
            } catch (err) {
              toastError(err);
            }
          },
        },
        'Enviar e-mail de teste',
      ),
    ),
  );
}

function futurePanel() {
  return h(
    'section',
    { class: 'panel', style: { opacity: 0.75 } },
    h('h2', { class: 'panel__title' }, 'Regras adicionais'),
    h('p', { class: 'panel__hint', style: { margin: 0 } }, 'Em breve: filtros por gênero, nota mínima, palavras-chave e frequência do resumo (diário/semanal).'),
  );
}

/** @param {string} s */
function statusLabel(s) {
  return s === 'success' ? 'Concluída' : s === 'failed' ? 'Falhou' : 'Em andamento';
}
