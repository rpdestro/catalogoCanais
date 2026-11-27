import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { DEFAULT_PREFERENCES } from '../domain/types.js';
import { HttpError, badRequest, unauthorized } from '../lib/http-error.js';

/**
 * Autenticação: login com Google (ID token do Google Identity Services),
 * login com e-mail/senha e criação do primeiro administrador.
 *
 * Regra de acesso: só entra quem foi cadastrado nas Configurações, exceto
 * e-mails listados em ADMIN_EMAILS (viram admin no primeiro login com Google).
 *
 * @typedef {import('../domain/types.js').User} User
 * @typedef {import('../repositories/index.js').UserRepository} UserRepository
 * @typedef {{ email: string, emailVerified: boolean, name: string, picture: string | null }} GoogleProfile
 * @typedef {'id' | 'access'} GoogleTokenKind
 *   id: ID token do botão "Fazer login com o Google";
 *   access: access token do seletor de contas ("Entrar com outra conta Google").
 * @typedef {(token: string, kind?: GoogleTokenKind) => Promise<GoogleProfile>} GoogleVerifier
 */

export const SESSION_COOKIE = 'nd_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Verificador real do ID token do Google.
 * @param {string} clientId
 * @returns {Promise<GoogleVerifier>}
 */
export async function createGoogleVerifier(clientId) {
  const { OAuth2Client } = await import('google-auth-library');
  const client = new OAuth2Client(clientId);
  return async (token, kind = 'id') => {
    if (kind === 'access') {
      // O access token precisa ter sido emitido para o NOSSO client ID (evita token de outro app).
      const info = await client.getTokenInfo(token);
      if (info.aud !== clientId && /** @type {any} */ (info).azp !== clientId) {
        throw unauthorized('Token do Google emitido para outro aplicativo.');
      }
      if (!info.email) throw unauthorized('Token do Google sem e-mail.');
      const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const p = res.ok ? /** @type {{ name?: string, picture?: string }} */ (await res.json()) : {};
      return {
        email: info.email,
        emailVerified: Boolean(info.email_verified),
        name: p.name || info.email,
        picture: p.picture || null,
      };
    }
    const ticket = await client.verifyIdToken({ idToken: token, audience: clientId });
    const p = ticket.getPayload();
    if (!p?.email) throw unauthorized('Token do Google sem e-mail.');
    return {
      email: p.email,
      emailVerified: Boolean(p.email_verified),
      name: p.name || p.email,
      picture: p.picture || null,
    };
  };
}

/**
 * @param {{
 *   users: UserRepository,
 *   jwtSecret: string,
 *   adminEmails: string[],
 *   verifyGoogle: GoogleVerifier | null,
 * }} deps
 */
export function createAuthService({ users, jwtSecret, adminEmails, verifyGoogle }) {
  /** @param {User} user */
  function issueToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn: SESSION_TTL_SECONDS });
  }

  /** @param {User} user */
  async function touch(user) {
    return (await users.update(user.id, { lastLoginAt: new Date() })) || user;
  }

  return {
    sessionTtlSeconds: SESSION_TTL_SECONDS,

    /** @param {string} token @returns {Promise<User | null>} */
    async userFromToken(token) {
      try {
        const payload = /** @type {{ sub: string }} */ (jwt.verify(token, jwtSecret));
        return await users.findById(payload.sub);
      } catch {
        return null;
      }
    },

    async needsSetup() {
      return (await users.count()) === 0;
    },

    /**
     * Cria o primeiro administrador (só funciona com o banco vazio).
     * @param {{ name: string, email: string, password: string }} input
     */
    async setup({ name, email, password }) {
      if ((await users.count()) > 0) throw new HttpError(409, 'O administrador já foi criado.');
      validatePassword(password);
      const user = await users.create({
        name,
        email,
        picture: null,
        role: 'admin',
        passwordHash: await bcrypt.hash(password, 10),
        notify: true,
        preferences: structuredClone(DEFAULT_PREFERENCES),
      });
      const updated = await touch(user);
      return { user: updated, token: issueToken(updated) };
    },

    /** @param {string} email @param {string} password */
    async loginWithPassword(email, password) {
      const user = await users.findByEmail(email);
      // Mesma mensagem para e-mail inexistente e senha errada (não revela quem está cadastrado).
      if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
        throw unauthorized('E-mail ou senha inválidos.');
      }
      const updated = await touch(user);
      return { user: updated, token: issueToken(updated) };
    },

    /** @param {string} token @param {GoogleTokenKind} [kind] */
    async loginWithGoogle(token, kind = 'id') {
      if (!verifyGoogle) throw new HttpError(503, 'Login com Google não configurado (GOOGLE_CLIENT_ID).');
      const profile = await verifyGoogle(token, kind).catch((err) => {
        throw err instanceof HttpError ? err : unauthorized('Não foi possível validar o login do Google.');
      });
      if (!profile.emailVerified) throw unauthorized('E-mail do Google não verificado.');

      const email = profile.email.toLowerCase();
      let user = await users.findByEmail(email);
      if (!user) {
        const isBootstrapAdmin = adminEmails.includes(email) || (await users.count()) === 0;
        if (!isBootstrapAdmin) {
          throw new HttpError(403, 'Este e-mail não está cadastrado. Peça acesso ao administrador.');
        }
        user = await users.create({
          name: profile.name,
          email,
          picture: profile.picture,
          role: 'admin',
          passwordHash: null,
          notify: true,
          preferences: structuredClone(DEFAULT_PREFERENCES),
        });
      } else if (profile.picture && user.picture !== profile.picture) {
        user = (await users.update(user.id, { picture: profile.picture })) || user;
      }
      const updated = await touch(user);
      return { user: updated, token: issueToken(updated) };
    },

    hashPassword: (/** @type {string} */ password) => {
      validatePassword(password);
      return bcrypt.hash(password, 10);
    },
  };
}

/** @param {string} password */
function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw badRequest('A senha precisa ter pelo menos 8 caracteres.');
  }
}

/** @typedef {ReturnType<typeof createAuthService>} AuthService */
