/**
 * Helper para criar elementos sem innerHTML (evita XSS com dados externos).
 *
 * h('a', { class: 'link', href: '#/', onClick: fn }, 'texto', outroElemento)
 */

/** @typedef {Node | string | number | null | undefined | false} Child */
/** @typedef {Child | readonly Child[] | readonly (readonly Child[] | Child)[][] | readonly any[]} Children  aceita listas aninhadas */

/**
 * @param {string} tag
 * @param {Record<string, any> | null} [props]
 * @param {...Children} children
 * @returns {HTMLElement}
 */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'style' && typeof value === 'object') {
      for (const [prop, v] of Object.entries(value)) {
        if (v === undefined || v === null) continue;
        // setProperty aceita variáveis CSS (--x) e nomes com hífen; camelCase vai direto.
        if (prop.includes('-')) el.style.setProperty(prop, String(v));
        else /** @type {any} */ (el.style)[prop] = v;
      }
    }
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  append(el, children);
  return el;
}

/** @param {Element} el @param {Children[]} children */
function append(el, children) {
  for (const child of /** @type {Child[]} */ (children.flat(Infinity))) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
}

/** Substitui todo o conteúdo de um elemento. @param {Element} el @param {...Children} children */
export function mount(el, ...children) {
  el.replaceChildren();
  append(el, children);
}

/** @param {string} selector @returns {HTMLElement} */
export function $(selector) {
  const el = document.querySelector(selector);
  if (!(el instanceof HTMLElement)) throw new Error(`Elemento não encontrado: ${selector}`);
  return el;
}
