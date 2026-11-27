import { Router } from 'express';
import { DEFAULT_PREFERENCES, publicUser } from '../domain/types.js';
import { asyncHandler, requireAdmin, requireUser } from '../middleware/auth.js';
import { HttpError, badRequest, forbidden, notFound } from '../lib/http-error.js';
import { optionalBoolean, optionalPreferences, requireEmail, requireString } from '../lib/validate.js';

/** @typedef {import('../app.js').AppDeps} AppDeps */
/** @typedef {import('../domain/types.js').User} User */

/** @param {AppDeps} deps */
export function userRoutes({ repos, auth }) {
  const router = Router();
  router.use(requireUser);

  // Lista de usuários (admin).
  router.get(
    '/',
    requireAdmin,
    asyncHandler(async (_req, res) => res.json((await repos.users.list()).map(publicUser))),
  );

  // Cadastro de usuário/e-mail (admin). Senha é opcional: quem não tiver, entra com Google.
  router.post(
    '/',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const body = req.body || {};
      const email = requireEmail(body.email);
      if (await repos.users.findByEmail(email)) throw new HttpError(409, 'E-mail já cadastrado.');
      const role = body.role === 'admin' ? 'admin' : 'user';
      const user = await repos.users.create({
        name: requireString(body.name, 'name', { max: 100 }),
        email,
        picture: null,
        role,
        passwordHash: body.password ? await auth.hashPassword(String(body.password)) : null,
        notify: optionalBoolean(body.notify, 'notify') ?? true,
        preferences: optionalPreferences(body.preferences) || structuredClone(DEFAULT_PREFERENCES),
      });
      res.status(201).json(publicUser(user));
    }),
  );

  // Atualização: o próprio usuário edita nome/notificações/preferências/senha;
  // o admin pode também alterar e-mail e perfil de outros usuários.
  router.patch(
    '/:id',
    asyncHandler(async (req, res) => {
      const me = /** @type {User} */ (req.user);
      const id = req.params.id === 'me' ? me.id : req.params.id;
      const isSelf = id === me.id;
      if (!isSelf && me.role !== 'admin') throw forbidden();

      const body = req.body || {};
      /** @type {Partial<User>} */
      const patch = {};
      if (body.name !== undefined) patch.name = requireString(body.name, 'name', { max: 100 });
      const notify = optionalBoolean(body.notify, 'notify');
      if (notify !== undefined) patch.notify = notify;
      const prefs = optionalPreferences(body.preferences);
      if (prefs) patch.preferences = prefs;
      if (body.password) patch.passwordHash = await auth.hashPassword(String(body.password));

      if (body.email !== undefined || body.role !== undefined) {
        if (me.role !== 'admin') throw forbidden();
        if (body.email !== undefined) {
          const email = requireEmail(body.email);
          const other = await repos.users.findByEmail(email);
          if (other && other.id !== id) throw new HttpError(409, 'E-mail já cadastrado.');
          patch.email = email;
        }
        if (body.role !== undefined) {
          if (!['admin', 'user'].includes(body.role)) throw badRequest('Perfil inválido.');
          if (isSelf && body.role !== 'admin') throw badRequest('Você não pode remover seu próprio acesso de administrador.');
          patch.role = body.role;
        }
      }

      const updated = await repos.users.update(id, patch);
      if (!updated) throw notFound('Usuário não encontrado.');
      res.json(publicUser(updated));
    }),
  );

  router.delete(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      if (req.params.id === req.user?.id) throw badRequest('Você não pode excluir a si mesmo.');
      if (!(await repos.users.remove(req.params.id))) throw notFound('Usuário não encontrado.');
      res.status(204).end();
    }),
  );

  return router;
}
