/**
 * Estado global mínimo com assinatura de mudanças.
 *
 * @typedef {{ key: string, name: string, color: string }} ProviderInfo
 * @typedef {{
 *   appName: string, googleClientId: string | null, demoMode: boolean,
 *   mailer: string, providers: ProviderInfo[]
 * }} AppConfig
 * @typedef {{
 *   id: string, name: string, email: string, picture: string | null, role: 'admin' | 'user',
 *   notify: boolean, hasPassword: boolean,
 *   preferences: { providers: string[], kinds: string[], mediaTypes: string[] },
 *   lastLoginAt: string | null, createdAt: string
 * }} User
 * @typedef {{ config: AppConfig | null, user: User | null, needsSetup: boolean }} State
 */

/** @type {State} */
const state = { config: null, user: null, needsSetup: false };
/** @type {Set<(s: State) => void>} */
const listeners = new Set();

export const store = {
  get: () => state,
  /** @param {Partial<State>} patch */
  set(patch) {
    Object.assign(state, patch);
    listeners.forEach((fn) => fn(state));
  },
  /** @param {(s: State) => void} fn */
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** @param {string} key */
  provider(key) {
    return state.config?.providers.find((p) => p.key === key);
  },
};
