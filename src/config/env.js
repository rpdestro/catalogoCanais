/**
 * Leitura e validação centralizada das variáveis de ambiente.
 * Nenhum outro módulo deve ler `process.env` diretamente.
 */

/**
 * @typedef {Object} AppConfig
 * @property {number} port
 * @property {boolean} isProduction
 * @property {string} appUrl
 * @property {{ token: string, region: string, language: string, maxPages: number }} tmdb
 * @property {{ uri: string, dbName: string }} mongo
 * @property {string} jwtSecret
 * @property {string} googleClientId
 * @property {string[]} adminEmails
 * @property {{ brevoApiKey: string, fromEmail: string, fromName: string }} mail
 * @property {string} jobToken
 * @property {boolean} demoMode  true quando não há TMDB_TOKEN: usa dados fictícios
 */

const DEFAULT_JWT_SECRET = 'troque-este-segredo-em-producao';

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {AppConfig}
 */
export function loadConfig(env = process.env) {
  const isProduction = env.NODE_ENV === 'production';
  const port = Number(env.PORT) || 3000;

  /** @type {AppConfig} */
  const config = {
    port,
    isProduction,
    // RENDER_EXTERNAL_URL é definido automaticamente pelo Render.
    appUrl: (env.APP_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${port}`).replace(/\/$/, ''),
    tmdb: {
      token: env.TMDB_TOKEN || '',
      region: env.TMDB_REGION || 'BR',
      language: env.TMDB_LANGUAGE || 'pt-BR',
      maxPages: clamp(Number(env.TMDB_MAX_PAGES) || 500, 1, 500),
    },
    mongo: {
      uri: env.MONGODB_URI || '',
      dbName: env.MONGODB_DB || 'novidestro',
    },
    jwtSecret: env.JWT_SECRET || DEFAULT_JWT_SECRET,
    googleClientId: env.GOOGLE_CLIENT_ID || '',
    adminEmails: (env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
    mail: {
      brevoApiKey: env.BREVO_API_KEY || '',
      fromEmail: env.MAIL_FROM_EMAIL || '',
      fromName: env.MAIL_FROM_NAME || 'Catálogo NoviDestro',
    },
    jobToken: env.JOB_TOKEN || '',
    demoMode: !env.TMDB_TOKEN,
  };

  validate(config);
  return config;
}

/** @param {AppConfig} config */
function validate(config) {
  if (!config.isProduction) return;
  const missing = [];
  if (config.jwtSecret === DEFAULT_JWT_SECRET) missing.push('JWT_SECRET');
  if (!config.mongo.uri) missing.push('MONGODB_URI');
  if (!config.jobToken) missing.push('JOB_TOKEN');
  if (missing.length) {
    throw new Error(`Variáveis obrigatórias em produção ausentes: ${missing.join(', ')}`);
  }
}

/** @param {number} n @param {number} min @param {number} max */
function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
