/**
 * Contrato dos repositórios. Existem duas implementações intercambiáveis:
 *  - memory.js  → desenvolvimento local e testes (sem dependências externas)
 *  - mongo.js   → produção (MongoDB Atlas)
 *
 * @typedef {import('../domain/types.js').User} User
 * @typedef {import('../domain/types.js').CatalogEntry} CatalogEntry
 * @typedef {import('../domain/types.js').Change} Change
 * @typedef {import('../domain/types.js').ChangeKind} ChangeKind
 * @typedef {import('../domain/types.js').MediaType} MediaType
 * @typedef {import('../domain/types.js').JobRun} JobRun
 * @typedef {import('../domain/types.js').Title} Title
 */

/**
 * @typedef {Object} UserRepository
 * @property {() => Promise<User[]>} list
 * @property {() => Promise<number>} count
 * @property {(id: string) => Promise<User | null>} findById
 * @property {(email: string) => Promise<User | null>} findByEmail
 * @property {(data: Omit<User, 'id' | 'createdAt' | 'lastLoginAt'>) => Promise<User>} create
 * @property {(id: string, patch: Partial<Omit<User, 'id'>>) => Promise<User | null>} update
 * @property {(id: string) => Promise<boolean>} remove
 */

/**
 * @typedef {Object} CatalogRepository
 * @property {(provider: string, mediaType: MediaType) => Promise<Set<number>>} activeIds
 * @property {(provider: string, mediaType: MediaType, titles: Title[], date: string) => Promise<void>} upsertSeen
 * @property {(provider: string, mediaType: MediaType, ids: number[], date: string) => Promise<CatalogEntry[]>} markRemoved
 * @property {(provider: string) => Promise<number>} countActive
 */

/**
 * @typedef {Object} ChangeQuery
 * @property {string} [provider]
 * @property {ChangeKind} [kind]
 * @property {string} [since]   data mínima (YYYY-MM-DD), inclusiva
 * @property {number} [limit]
 */

/**
 * @typedef {Object} ChangeRepository
 * @property {(changes: Change[]) => Promise<void>} insertMany
 * @property {(query: ChangeQuery) => Promise<Change[]>} list
 */

/**
 * @typedef {Object} JobRunRepository
 * @property {() => Promise<JobRun>} start
 * @property {(id: string, patch: Partial<JobRun>) => Promise<void>} finish
 * @property {() => Promise<JobRun | null>} latest
 * @property {() => Promise<JobRun | null>} running
 */

/**
 * @typedef {Object} Repositories
 * @property {UserRepository} users
 * @property {CatalogRepository} catalog
 * @property {ChangeRepository} changes
 * @property {JobRunRepository} jobRuns
 * @property {() => Promise<void>} close
 */

export {};
