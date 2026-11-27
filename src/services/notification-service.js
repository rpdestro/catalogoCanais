import { logger } from '../lib/logger.js';
import { renderDigestEmail } from './email/templates.js';

/**
 * @typedef {import('../domain/types.js').User} User
 * @typedef {import('../domain/types.js').Change} Change
 * @typedef {import('./email/mailer.js').Mailer} Mailer
 * @typedef {import('../repositories/index.js').UserRepository} UserRepository
 */

/**
 * Aplica as regras do usuário às mudanças do dia.
 * Ponto central para futuras regras (gêneros, nota mínima, palavras-chave...).
 * @param {User} user
 * @param {Change[]} changes
 * @returns {Change[]}
 */
export function filterChangesForUser(user, changes) {
  if (!user.notify) return [];
  const { providers, kinds, mediaTypes } = user.preferences;
  return changes.filter(
    (c) =>
      (providers.length === 0 || providers.includes(c.provider)) &&
      kinds.includes(c.kind) &&
      mediaTypes.includes(c.mediaType),
  );
}

/**
 * @param {{ users: UserRepository, mailer: Mailer, appUrl: string }} deps
 */
export function createNotificationService({ users, mailer, appUrl }) {
  return {
    /**
     * Envia um e-mail por usuário com as novidades que casam com as regras dele.
     * Falha no envio para um usuário não impede os demais.
     * @param {Change[]} changes
     * @param {string} date
     * @returns {Promise<{ sent: number, skipped: number, failed: number }>}
     */
    async sendDailyDigest(changes, date) {
      const stats = { sent: 0, skipped: 0, failed: 0 };
      if (!changes.length) return stats;

      for (const user of await users.list()) {
        const mine = filterChangesForUser(user, changes);
        if (!mine.length) {
          stats.skipped++;
          continue;
        }
        const email = renderDigestEmail({ userName: user.name, date, changes: mine, appUrl });
        try {
          await mailer.send({ to: { email: user.email, name: user.name }, ...email });
          stats.sent++;
        } catch (err) {
          stats.failed++;
          logger.error('Falha ao enviar e-mail', { to: user.email, error: String(err) });
        }
      }
      return stats;
    },

    /**
     * E-mail de teste (botão nas Configurações).
     * @param {User} user
     */
    async sendTest(user) {
      await mailer.send({
        to: { email: user.email, name: user.name },
        subject: 'Catálogo NoviDestro — e-mail de teste',
        html: `<p>Olá, ${user.name.replace(/[<>&]/g, '')}! O envio de e-mails está funcionando. ✅</p>`,
        text: `Olá, ${user.name}! O envio de e-mails está funcionando.`,
      });
    },
  };
}
