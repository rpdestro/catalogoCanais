import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';

/**
 * Repositórios sobre MongoDB. Usa ids string (UUID) para manter o mesmo
 * formato da implementação em memória.
 *
 * @typedef {import('./index.js').Repositories} Repositories
 * @typedef {import('../domain/types.js').User} User
 * @typedef {import('../domain/types.js').CatalogEntry} CatalogEntry
 * @typedef {import('../domain/types.js').Change} Change
 * @typedef {import('../domain/types.js').JobRun} JobRun
 */

/**
 * @param {{ uri: string, dbName: string }} options
 * @returns {Promise<Repositories>}
 */
export async function createMongoRepositories({ uri, dbName }) {
  const client = new MongoClient(uri, { maxPoolSize: 10 });
  await client.connect();
  const db = client.db(dbName);

  /** @type {import('mongodb').Collection<any>} */
  const usersCol = db.collection('users');
  /** @type {import('mongodb').Collection<any>} */
  const catalogCol = db.collection('catalog');
  /** @type {import('mongodb').Collection<any>} */
  const changesCol = db.collection('changes');
  /** @type {import('mongodb').Collection<any>} */
  const jobsCol = db.collection('job_runs');

  await Promise.all([
    usersCol.createIndex({ email: 1 }, { unique: true }),
    catalogCol.createIndex({ provider: 1, mediaType: 1, active: 1 }),
    changesCol.createIndex({ date: -1, provider: 1, kind: 1 }),
    jobsCol.createIndex({ startedAt: -1 }),
  ]);

  /** @param {any} doc @returns {any} */
  const fromDoc = (doc) => {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return { id: String(_id), ...rest };
  };
  /** @param {any} doc */
  const stripId = (doc) => {
    const { _id, ...rest } = doc;
    return rest;
  };

  return {
    users: {
      async list() {
        return (await usersCol.find().sort({ name: 1 }).toArray()).map(fromDoc);
      },
      async count() {
        return usersCol.countDocuments();
      },
      async findById(id) {
        return fromDoc(await usersCol.findOne({ _id: id }));
      },
      async findByEmail(email) {
        return fromDoc(await usersCol.findOne({ email: email.toLowerCase() }));
      },
      async create(data) {
        const doc = {
          ...data,
          _id: randomUUID(),
          email: data.email.toLowerCase(),
          createdAt: new Date(),
          lastLoginAt: null,
        };
        await usersCol.insertOne(doc);
        return fromDoc(doc);
      },
      async update(id, patch) {
        const { id: _ignored, ...set } = /** @type {any} */ (patch);
        if (set.email) set.email = set.email.toLowerCase();
        const res = await usersCol.findOneAndUpdate(
          { _id: id },
          { $set: set },
          { returnDocument: 'after' },
        );
        return fromDoc(res);
      },
      async remove(id) {
        const res = await usersCol.deleteOne({ _id: id });
        return res.deletedCount === 1;
      },
    },

    catalog: {
      async activeIds(provider, mediaType) {
        const docs = await catalogCol
          .find({ provider, mediaType, active: true }, { projection: { tmdbId: 1 } })
          .toArray();
        return new Set(docs.map((d) => d.tmdbId));
      },
      async upsertSeen(provider, mediaType, titles, date) {
        if (!titles.length) return;
        const ops = titles.map((t) => ({
          updateOne: {
            filter: { _id: `${provider}:${mediaType}:${t.tmdbId}` },
            update: [
              {
                $set: {
                  ...t,
                  provider,
                  // Mantém firstSeen se já estava ativo; reinicia se voltou ao catálogo.
                  firstSeen: {
                    $cond: [{ $eq: ['$active', true] }, { $ifNull: ['$firstSeen', date] }, date],
                  },
                  lastSeen: date,
                  active: true,
                },
              },
            ],
            upsert: true,
          },
        }));
        for (let i = 0; i < ops.length; i += 1000) {
          await catalogCol.bulkWrite(ops.slice(i, i + 1000), { ordered: false });
        }
      },
      async markRemoved(provider, mediaType, ids, date) {
        if (!ids.length) return [];
        const filter = { provider, mediaType, tmdbId: { $in: ids }, active: true };
        const docs = await catalogCol.find(filter).toArray();
        await catalogCol.updateMany(filter, { $set: { active: false, lastSeen: date } });
        return docs.map((d) => ({ ...stripId(d), active: false, lastSeen: date }));
      },
      async countActive(provider) {
        return catalogCol.countDocuments({ provider, active: true });
      },
    },

    changes: {
      async insertMany(list) {
        if (list.length) await changesCol.insertMany(list.map((c) => ({ ...c })));
      },
      async list({ provider, kind, since, limit = 100 }) {
        /** @type {Record<string, unknown>} */
        const filter = {};
        if (provider) filter.provider = provider;
        if (kind) filter.kind = kind;
        if (since) filter.date = { $gte: since };
        const docs = await changesCol
          .find(filter)
          .sort({ date: -1, popularity: -1 })
          .limit(limit)
          .toArray();
        return docs.map(stripId);
      },
    },

    jobRuns: {
      async start() {
        const doc = {
          _id: randomUUID(),
          startedAt: new Date(),
          finishedAt: null,
          status: 'running',
          stats: {},
          error: null,
        };
        await jobsCol.insertOne(doc);
        return fromDoc(doc);
      },
      async finish(id, patch) {
        const { id: _ignored, ...set } = /** @type {any} */ (patch);
        await jobsCol.updateOne({ _id: id }, { $set: { ...set, finishedAt: new Date() } });
      },
      async latest() {
        return fromDoc(await jobsCol.findOne({}, { sort: { startedAt: -1 } }));
      },
      async running() {
        return fromDoc(await jobsCol.findOne({ status: 'running' }, { sort: { startedAt: -1 } }));
      },
    },

    async close() {
      await client.close();
    },
  };
}
