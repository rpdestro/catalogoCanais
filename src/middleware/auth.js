import { SESSION_COOKIE } from '../services/auth-service.js';
import { forbidden, unauthorized } from '../lib/http-error.js';

/**
 * @typedef {import('../domain/types.js').User} User
 * @typedef {import('../services/auth-service.js').AuthService} AuthService
 * @typedef {import('express').Request & { user?: User }} AuthedRequest
 */

/**
 * Carrega o usuário da sessão (se houver) em `req.user`. Não bloqueia.
 * @param {AuthService} auth
 * @returns {import('express').RequestHandler}
 */
export function loadUser(auth) {
  return async (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) /** @type {AuthedRequest} */ (req).user = (await auth.userFromToken(token)) || undefined;
    next();
  };
}

/** @type {import('express').RequestHandler} */
export function requireUser(req, _res, next) {
  if (!(/** @type {AuthedRequest} */ (req).user)) return next(unauthorized());
  next();
}

/** @type {import('express').RequestHandler} */
export function requireAdmin(req, _res, next) {
  const user = /** @type {AuthedRequest} */ (req).user;
  if (!user) return next(unauthorized());
  if (user.role !== 'admin') return next(forbidden());
  next();
}

/**
 * Envolve handlers async para que erros cheguem ao middleware de erro.
 * @param {(req: AuthedRequest, res: import('express').Response) => Promise<unknown>} fn
 * @returns {import('express').RequestHandler}
 */
export const asyncHandler = (fn) => (req, res, next) => {
  fn(/** @type {AuthedRequest} */ (req), res).catch(next);
};
