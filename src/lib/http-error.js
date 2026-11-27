/** Erro com status HTTP, tratado pelo middleware de erros. */
export class HttpError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (/** @type {string} */ msg) => new HttpError(400, msg);
export const unauthorized = (msg = 'Faça login para continuar.') => new HttpError(401, msg);
export const forbidden = (msg = 'Acesso restrito a administradores.') => new HttpError(403, msg);
export const notFound = (msg = 'Não encontrado.') => new HttpError(404, msg);
