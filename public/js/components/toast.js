import { $, h } from '../core/dom.js';

/**
 * Notificação temporária no canto da tela.
 * @param {string} message
 * @param {{ type?: 'info' | 'error', timeout?: number }} [options]
 */
export function toast(message, { type = 'info', timeout = 4000 } = {}) {
  const el = h('div', { class: `toast${type === 'error' ? ' toast--error' : ''}`, role: 'status' }, message);
  $('#toast-root').append(el);
  setTimeout(() => el.remove(), timeout);
}

/** Mostra a mensagem de um erro de API. @param {unknown} err */
export function toastError(err) {
  toast(err instanceof Error ? err.message : 'Algo deu errado.', { type: 'error' });
}
