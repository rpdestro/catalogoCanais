import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { asyncHandler, requireAdmin } from '../middleware/auth.js';
import { forbidden, unauthorized } from '../lib/http-error.js';
import { logger } from '../lib/logger.js';

/** @typedef {import('../app.js').AppDeps} AppDeps */
/** @typedef {import('../domain/types.js').User} User */

/** @param {string} a @param {string} b */
function safeEqual(a, b) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** @param {AppDeps} deps */
export function jobRoutes({ config, repos, sync, notifications }) {
  const router = Router();

  /**
   * Dispara a busca diária. Aceita o token do GitHub Actions (Bearer JOB_TOKEN)
   * ou um administrador logado (botão "Buscar agora" nas Configurações).
   * Responde 202 imediatamente e processa em segundo plano.
   */
  router.post(
    '/daily',
    asyncHandler(async (req, res) => {
      const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const byToken = Boolean(config.jobToken && bearer && safeEqual(bearer, config.jobToken));
      if (!byToken) {
        if (!req.user) throw unauthorized();
        if (req.user.role !== 'admin') throw forbidden();
      }
      const running = await repos.jobRuns.running();
      if (running) return res.status(409).json({ error: 'A busca já está em andamento.', runId: running.id });

      sync.runDaily().catch((err) => logger.error('Job diário falhou', { error: String(err) }));
      res.status(202).json({ status: 'started' });
    }),
  );

  router.get(
    '/latest',
    requireAdmin,
    asyncHandler(async (_req, res) => res.json(await repos.jobRuns.latest())),
  );

  router.post(
    '/test-email',
    requireAdmin,
    asyncHandler(async (req, res) => {
      await notifications.sendTest(/** @type {User} */ (req.user));
      res.json({ ok: true });
    }),
  );

  return router;
}
