/**
 * Roteador por hash (#/rota). Funciona com hospedagem estática e não exige
 * configuração no servidor.
 *
 * @typedef {{ params: Record<string, string>, query: URLSearchParams }} RouteContext
 * @typedef {{ name: string, pattern: string, render: (el: HTMLElement, ctx: RouteContext) => Promise<void> | void }} Route
 */

/**
 * Converte "/titulo/:type/:id" em regex com grupos nomeados.
 * @param {string} pattern
 */
export function compile(pattern) {
  const source = pattern.replace(/\//g, '\\/').replace(/:(\w+)/g, '(?<$1>[^/]+)');
  return new RegExp(`^${source}$`);
}

/**
 * @param {string} hash  ex.: "#/lancamentos?provider=netflix"
 * @param {Route[]} routes
 * @returns {{ route: Route, ctx: RouteContext } | null}
 */
export function match(hash, routes) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, search = ''] = raw.split('?');
  for (const route of routes) {
    const m = compile(route.pattern).exec(path);
    if (m) {
      const params = Object.fromEntries(
        Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]),
      );
      return { route, ctx: { params, query: new URLSearchParams(search) } };
    }
  }
  return null;
}

/**
 * @param {{ routes: Route[], outlet: HTMLElement, onChange?: (name: string) => void, notFound: Route }} options
 */
export function startRouter({ routes, outlet, onChange, notFound }) {
  let current = 0;
  async function resolve() {
    const token = ++current;
    const found = match(location.hash, routes);
    const route = found?.route || notFound;
    const ctx = found?.ctx || { params: {}, query: new URLSearchParams() };
    onChange?.(route.name);
    await route.render(outlet, ctx);
    if (token === current) outlet.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', resolve);
  return resolve();
}

/** @param {string} path */
export function navigate(path) {
  location.hash = path;
}
