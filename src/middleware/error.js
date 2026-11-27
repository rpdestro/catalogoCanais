import { HttpError } from '../lib/http-error.js';
import { logger } from '../lib/logger.js';

/** @type {import('express').ErrorRequestHandler} */
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'JSON inválido.' });
    return;
  }
  if (err?.code === 11000) {
    res.status(409).json({ error: 'Registro duplicado.' });
    return;
  }
  logger.error('Erro não tratado', { path: req.path, error: String(err?.stack || err) });
  res.status(500).json({ error: 'Erro interno. Tente novamente em instantes.' });
}
