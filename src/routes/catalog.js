import { Router } from 'express';
import { asyncHandler } from '../middleware/auth.js';
import { badRequest } from '../lib/http-error.js';
import { mediaType } from '../lib/validate.js';

/** @typedef {import('../app.js').AppDeps} AppDeps */

/** @param {AppDeps} deps */
export function catalogRoutes({ catalog }) {
  const router = Router();

  router.get('/home', asyncHandler(async (_req, res) => res.json(await catalog.home())));

  router.get(
    '/top',
    asyncHandler(async (req, res) => res.json(await catalog.top(mediaType(req.query.type || 'tv')))),
  );

  router.get(
    '/releases',
    asyncHandler(async (req, res) => {
      const provider = typeof req.query.provider === 'string' ? req.query.provider : undefined;
      res.json(await catalog.releases(provider));
    }),
  );

  router.get(
    '/changes',
    asyncHandler(async (req, res) => {
      const { provider, kind, days } = req.query;
      if (kind !== undefined && !['added', 'removed', 'upcoming'].includes(String(kind))) {
        throw badRequest('Tipo de mudança inválido.');
      }
      res.json(
        await catalog.changes({
          provider: typeof provider === 'string' ? provider : undefined,
          kind: /** @type {any} */ (kind),
          days: Math.min(Number(days) || 30, 365),
        }),
      );
    }),
  );

  router.get(
    '/titles/:type/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) throw badRequest('Id inválido.');
      res.json(await catalog.details(mediaType(req.params.type), id));
    }),
  );

  router.get('/stats', asyncHandler(async (_req, res) => res.json(await catalog.providerStats())));

  return router;
}
