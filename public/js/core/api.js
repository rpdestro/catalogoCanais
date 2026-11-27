/**
 * Cliente HTTP da API. Todas as chamadas ao backend passam por aqui.
 */

export class ApiError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * @param {string} path
 * @param {{ method?: string, body?: unknown }} [options]
 * @returns {Promise<any>}
 */
async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return undefined;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Erro ${res.status}`);
  return data;
}

/** @param {Record<string, string | number | undefined>} params */
const qs = (params) => {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') s.set(k, String(v));
  const str = s.toString();
  return str ? `?${str}` : '';
};

export const api = {
  config: () => request('/config'),
  authStatus: () => request('/auth/status'),
  setup: (/** @type {any} */ body) => request('/auth/setup', { method: 'POST', body }),
  login: (/** @type {string} */ email, /** @type {string} */ password) =>
    request('/auth/login', { method: 'POST', body: { email, password } }),
  loginGoogle: (/** @type {string} */ credential) => request('/auth/google', { method: 'POST', body: { credential } }),
  loginGoogleAccessToken: (/** @type {string} */ accessToken) =>
    request('/auth/google', { method: 'POST', body: { accessToken } }),
  logout: () => request('/auth/logout', { method: 'POST' }),

  home: () => request('/home'),
  top: (/** @type {'movie' | 'tv'} */ type) => request(`/top${qs({ type })}`),
  releases: (/** @type {string | undefined} */ provider) => request(`/releases${qs({ provider })}`),
  changes: (/** @type {{ provider?: string, kind?: string, days?: number }} */ q) => request(`/changes${qs(q)}`),
  details: (/** @type {string} */ type, /** @type {number} */ id) => request(`/titles/${type}/${id}`),
  stats: () => request('/stats'),

  users: () => request('/users'),
  createUser: (/** @type {any} */ body) => request('/users', { method: 'POST', body }),
  updateUser: (/** @type {string} */ id, /** @type {any} */ body) =>
    request(`/users/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  deleteUser: (/** @type {string} */ id) => request(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  runJob: () => request('/jobs/daily', { method: 'POST' }),
  latestJob: () => request('/jobs/latest'),
  testEmail: () => request('/jobs/test-email', { method: 'POST' }),
};
