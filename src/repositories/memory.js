import { randomUUID } from 'node:crypto';

/**
 * Repositórios em memória (dados se perdem ao reiniciar).
 * @typedef {import('./index.js').Repositories} Repositories
 * @typedef {import('../domain/types.js').User} User
 * @typedef {import('../domain/types.js').CatalogEntry} CatalogEntry
 * @typedef {import('../domain/types.js').Change} Change
 * @typedef {import('../domain/types.js').JobRun} JobRun
 */

/** @returns {Repositories} */
export function createMemoryRepositories() {
  /** @type {Map<string, User>} */
  const users = new Map();
  /** @type {Map<string, CatalogEntry>} chave: provider:mediaType:tmdbId */
  const catalog = new Map();
  /** @type {Change[]} */
  const changes = [];
  /** @type {JobRun[]} */
  const jobRuns = [];

  const key = (/** @type {string} */ p, /** @type {string} */ m, /** @type {number} */ id) =>
    `${p}:${m}:${id}`;
  const clone = (/** @type {any} */ v) => structuredClone(v);

  return {
    users: {
      async list() {
        return [...users.values()].map(clone).sort((a, b) => a.name.localeCompare(b.name));
      },
      async count() {
        return users.size;
      },
      async findById(id) {
        const u = users.get(id);
        return u ? clone(u) : null;
      },
      async findByEmail(email) {
        const target = email.toLowerCase();
        for (const u of users.values()) if (u.email === target) return clone(u);
        return null;
      },
      async create(data) {
        /** @type {User} */
        const user = {
          ...clone(data),
          email: data.email.toLowerCase(),
          id: randomUUID(),
          createdAt: new Date(),
          lastLoginAt: null,
        };
        users.set(user.id, user);
        return clone(user);
      },
      async update(id, patch) {
        const current = users.get(id);
        if (!current) return null;
        const next = { ...current, ...clone(patch), id };
        if (patch.email) next.email = patch.email.toLowerCase();
        users.set(id, next);
        return clone(next);
      },
      async remove(id) {
        return users.delete(id);
      },
    },

    catalog: {
      async activeIds(provider, mediaType) {
        const ids = new Set();
        for (const e of catalog.values()) {
          if (e.provider === provider && e.mediaType === mediaType && e.active) ids.add(e.tmdbId);
        }
        return ids;
      },
      async upsertSeen(provider, mediaType, titles, date) {
        for (const t of titles) {
          const k = key(provider, mediaType, t.tmdbId);
          const prev = catalog.get(k);
          const reentered = prev && !prev.active;
          catalog.set(k, {
            ...t,
            provider,
            firstSeen: prev && !reentered ? prev.firstSeen : date,
            lastSeen: date,
            active: true,
          });
        }
      },
      async markRemoved(provider, mediaType, ids, date) {
        /** @type {CatalogEntry[]} */
        const removed = [];
        for (const id of ids) {
          const e = catalog.get(key(provider, mediaType, id));
          if (e && e.active) {
            e.active = false;
            e.lastSeen = date;
            removed.push(clone(e));
          }
        }
        return removed;
      },
      async countActive(provider) {
        let n = 0;
        for (const e of catalog.values()) if (e.provider === provider && e.active) n++;
        return n;
      },
    },

    changes: {
      async insertMany(list) {
        changes.push(...clone(list));
      },
      async list({ provider, kind, since, limit = 100 }) {
        return changes
          .filter(
            (c) =>
              (!provider || c.provider === provider) &&
              (!kind || c.kind === kind) &&
              (!since || c.date >= since),
          )
          .sort((a, b) => b.date.localeCompare(a.date) || b.popularity - a.popularity)
          .slice(0, limit)
          .map(clone);
      },
    },

    jobRuns: {
      async start() {
        /** @type {JobRun} */
        const run = {
          id: randomUUID(),
          startedAt: new Date(),
          finishedAt: null,
          status: 'running',
          stats: {},
          error: null,
        };
        jobRuns.push(run);
        return clone(run);
      },
      async finish(id, patch) {
        const run = jobRuns.find((r) => r.id === id);
        if (run) Object.assign(run, clone(patch), { finishedAt: new Date() });
      },
      async latest() {
        const run = jobRuns.at(-1);
        return run ? clone(run) : null;
      },
      async running() {
        const run = jobRuns.find((r) => r.status === 'running');
        return run ? clone(run) : null;
      },
    },

    async close() {},
  };
}
