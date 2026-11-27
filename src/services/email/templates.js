import { PROVIDERS } from '../../config/providers.js';

/**
 * @typedef {import('../../domain/types.js').Change} Change
 * @typedef {import('../../domain/types.js').ChangeKind} ChangeKind
 */

const KIND_LABEL = /** @type {Record<ChangeKind, string>} */ ({
  added: 'Entraram no catálogo',
  upcoming: 'Prévias de lançamentos',
  removed: 'Saíram do catálogo',
});
const KIND_ORDER = /** @type {ChangeKind[]} */ (['added', 'upcoming', 'removed']);

/** @param {string} s */
export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** @param {string | null} date */
function formatDate(date) {
  if (!date) return '';
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Agrupa por tipo de mudança e depois por plataforma, ordenando por popularidade.
 * @param {Change[]} changes
 * @returns {{ kind: ChangeKind, providers: { key: string, name: string, color: string, items: Change[] }[] }[]}
 */
export function groupChanges(changes) {
  return KIND_ORDER.map((kind) => ({
    kind,
    providers: PROVIDERS.map((p) => ({
      key: p.key,
      name: p.name,
      color: p.color,
      items: changes
        .filter((c) => c.kind === kind && c.provider === p.key)
        .sort((a, b) => b.popularity - a.popularity),
    })).filter((g) => g.items.length > 0),
  })).filter((g) => g.providers.length > 0);
}

/**
 * Monta o e-mail diário de novidades.
 * @param {{ userName: string, date: string, changes: Change[], appUrl: string, maxPerGroup?: number }} input
 * @returns {{ subject: string, html: string, text: string }}
 */
export function renderDigestEmail({ userName, date, changes, appUrl, maxPerGroup = 12 }) {
  const groups = groupChanges(changes);
  const counts = KIND_ORDER.map((k) => [k, changes.filter((c) => c.kind === k).length]).filter(
    ([, n]) => Number(n) > 0,
  );
  const summary = counts
    .map(([k, n]) => `${n} ${k === 'added' ? 'novidade(s)' : k === 'removed' ? 'saída(s)' : 'prévia(s)'}`)
    .join(', ');
  const subject = `🎬 Catálogo NoviDestro — ${summary} em ${formatDate(date)}`;

  const sections = groups
    .map(
      (g) => `
      <h2 style="color:#fff;font-size:20px;margin:32px 0 8px">${KIND_LABEL[g.kind]}</h2>
      ${g.providers
        .map(
          (p) => `
        <h3 style="color:${p.color};font-size:15px;margin:16px 0 8px;text-transform:uppercase;letter-spacing:1px">${escapeHtml(p.name)}</h3>
        <table role="presentation" cellspacing="0" cellpadding="0" width="100%">
          ${p.items
            .slice(0, maxPerGroup)
            .map(
              (c) => `
            <tr>
              <td width="56" style="padding:6px 12px 6px 0;vertical-align:top">
                ${
                  c.posterPath
                    ? `<img src="https://image.tmdb.org/t/p/w92${escapeHtml(c.posterPath)}" width="46" style="border-radius:4px;display:block" alt="">`
                    : `<div style="width:46px;height:69px;background:#333;border-radius:4px"></div>`
                }
              </td>
              <td style="padding:6px 0;vertical-align:top;color:#ddd;font-size:14px">
                <a href="${escapeHtml(appUrl)}/#/titulo/${c.mediaType}/${c.tmdbId}" style="color:#fff;font-weight:bold;text-decoration:none">${escapeHtml(c.title)}</a>
                <span style="color:#999"> · ${c.mediaType === 'movie' ? 'Filme' : 'Série'}${c.releaseDate ? ` · ${formatDate(c.releaseDate)}` : ''}</span><br>
                <span style="color:#aaa;font-size:13px">${escapeHtml(truncate(c.overview, 140))}</span>
              </td>
            </tr>`,
            )
            .join('')}
        </table>
        ${p.items.length > maxPerGroup ? `<p style="color:#999;font-size:13px">+ ${p.items.length - maxPerGroup} outros títulos</p>` : ''}`,
        )
        .join('')}`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#141414;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:640px;margin:0 auto;padding:24px">
    <h1 style="color:#e50914;font-size:26px;margin:0 0 4px">Catálogo NoviDestro</h1>
    <p style="color:#ccc;margin:0 0 8px">Olá, ${escapeHtml(userName)}! Estas são as novidades de ${formatDate(date)}.</p>
    ${sections}
    <p style="margin:32px 0 0"><a href="${escapeHtml(appUrl)}" style="background:#e50914;color:#fff;padding:12px 20px;border-radius:4px;text-decoration:none;font-weight:bold">Abrir o catálogo</a></p>
    <p style="color:#777;font-size:12px;margin-top:32px">Você recebe este e-mail porque está cadastrado no Catálogo NoviDestro.
      Ajuste suas preferências em <a href="${escapeHtml(appUrl)}/#/configuracoes" style="color:#999">Configurações</a>.
      Dados fornecidos por TMDB.</p>
  </div>
</body></html>`;

  const text = [
    `Catálogo NoviDestro — novidades de ${formatDate(date)}`,
    '',
    ...groups.flatMap((g) => [
      `== ${KIND_LABEL[g.kind]} ==`,
      ...g.providers.flatMap((p) => [
        `[${p.name}]`,
        ...p.items.slice(0, maxPerGroup).map((c) => `- ${c.title} (${c.mediaType === 'movie' ? 'Filme' : 'Série'})`),
        '',
      ]),
    ]),
    `Abrir: ${appUrl}`,
  ].join('\n');

  return { subject, html, text };
}

/** @param {string} s @param {number} n */
function truncate(s, n) {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
