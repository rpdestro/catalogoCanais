import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { publicUser } from '../domain/types.js';
import { asyncHandler } from '../middleware/auth.js';
import { SESSION_COOKIE } from '../services/auth-service.js';
import { requireEmail, requireString } from '../lib/validate.js';

/** @typedef {import('../app.js').AppDeps} AppDeps */

/** @param {AppDeps} deps */
export function authRoutes({ auth, config }) {
  const router = Router();

  // Protege contra força bruta nas rotas de login.
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

  /** @param {import('express').Response} res @param {string} token */
  const setSession = (res, token) =>
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      maxAge: auth.sessionTtlSeconds * 1000,
      path: '/',
    });

  router.get(
    '/status',
    asyncHandler(async (req, res) => {
      res.json({
        user: req.user ? publicUser(req.user) : null,
        needsSetup: await auth.needsSetup(),
        googleEnabled: Boolean(config.googleClientId),
      });
    }),
  );

  router.post(
    '/setup',
    limiter,
    asyncHandler(async (req, res) => {
      const { user, token } = await auth.setup({
        name: requireString(req.body?.name, 'name', { max: 100 }),
        email: requireEmail(req.body?.email),
        password: requireString(req.body?.password, 'password', { max: 200 }),
      });
      setSession(res, token);
      res.status(201).json({ user: publicUser(user) });
    }),
  );

  router.post(
    '/login',
    limiter,
    asyncHandler(async (req, res) => {
      const { user, token } = await auth.loginWithPassword(
        requireEmail(req.body?.email),
        requireString(req.body?.password, 'password', { max: 200 }),
      );
      setSession(res, token);
      res.json({ user: publicUser(user) });
    }),
  );

  router.post(
    '/google',
    limiter,
    asyncHandler(async (req, res) => {
      // credential = ID token do botão; accessToken = seletor "Entrar com outra conta Google".
      const { user, token } = req.body?.accessToken
        ? await auth.loginWithGoogle(requireString(req.body.accessToken, 'accessToken', { max: 5000 }), 'access')
        : await auth.loginWithGoogle(requireString(req.body?.credential, 'credential', { max: 5000 }), 'id');
      setSession(res, token);
      res.json({ user: publicUser(user) });
    }),
  );

  router.post('/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.status(204).end();
  });

  return router;
}
