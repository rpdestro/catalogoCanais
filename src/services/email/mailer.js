import { logger } from '../../lib/logger.js';

/**
 * @typedef {Object} EmailMessage
 * @property {{ email: string, name?: string }} to
 * @property {string} subject
 * @property {string} html
 * @property {string} text
 */

/**
 * @typedef {Object} Mailer
 * @property {string} name
 * @property {(msg: EmailMessage) => Promise<void>} send
 */

/**
 * Envio pela API HTTP transacional do Brevo (funciona no plano free do Render,
 * que bloqueia SMTP de saída). Docs: https://developers.brevo.com/reference/sendtransacemail
 * @param {{ apiKey: string, fromEmail: string, fromName: string, fetchImpl?: typeof fetch }} options
 * @returns {Mailer}
 */
export function createBrevoMailer({ apiKey, fromEmail, fromName, fetchImpl = fetch }) {
  return {
    name: 'brevo',
    async send({ to, subject, html, text }) {
      const res = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: fromEmail, name: fromName },
          to: [to],
          subject,
          htmlContent: html,
          textContent: text,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`Brevo ${res.status}: ${await res.text().catch(() => '')}`);
      }
    },
  };
}

/**
 * Apenas registra no log — usado em desenvolvimento quando não há BREVO_API_KEY.
 * Guarda as mensagens em `sent` para inspeção nos testes.
 * @returns {Mailer & { sent: EmailMessage[] }}
 */
export function createConsoleMailer() {
  /** @type {EmailMessage[]} */
  const sent = [];
  return {
    name: 'console',
    sent,
    async send(msg) {
      sent.push(msg);
      logger.info('E-mail (console)', { to: msg.to.email, subject: msg.subject });
    },
  };
}
