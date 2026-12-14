// @ts-check
// Logjika e pastër (pa databazë) për linket e email-it: kohëzgjatja, vlefshmëria dhe përmbajtja e email-eve.
/** @type {Record<string, number>} */
export const TOKEN_HOURS = { verifiko: 24, rivendos: 1 };

/**
 * @param {string} purpose 'verifiko' | 'rivendos'
 * @param {number} [now]
 * @returns {Date}
 */
export function tokenExpiry(purpose, now = Date.now()) {
  const hours = TOKEN_HOURS[purpose];
  if (!hours) throw new Error(`Qëllim i panjohur: ${purpose}`);
  return new Date(now + hours * 60 * 60 * 1000);
}

/**
 * Token-i vlen vetëm një herë, vetëm për qëllimin e vet dhe vetëm para skadimit.
 * @param {{ purpose: string, used_at?: unknown, expires_at: string | Date } | null | undefined} row
 * @param {string} purpose
 * @param {number} [now]
 * @returns {boolean}
 */
export function isTokenUsable(row, purpose, now = Date.now()) {
  return Boolean(row && row.purpose === purpose && !row.used_at && new Date(row.expires_at).getTime() > now);
}

/** @type {Record<string, string>} */
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** @param {unknown} s */
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);

/**
 * @param {string} title
 * @param {string} intro
 * @param {string} buttonText
 * @param {string} url
 * @param {string} note
 * @returns {{ html: string, text: string }}
 */
function layout(title, intro, buttonText, url, note) {
  const html = `<!doctype html><html lang="sq"><body style="font-family:Arial,sans-serif;background:#F7F6F1;padding:24px;color:#18201B">
<div style="max-width:480px;margin:auto;background:#fff;border-radius:12px;padding:28px">
<div style="width:40px;height:40px;border-radius:10px;background:#2E5640;color:#fff;font-weight:800;text-align:center;line-height:40px">A</div>
<h1 style="font-size:20px;margin:18px 0 8px">${escapeHtml(title)}</h1>
<p style="font-size:15px;line-height:1.5">${escapeHtml(intro)}</p>
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="background:#2E5640;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700">${escapeHtml(buttonText)}</a></p>
<p style="font-size:13px;color:#5d655f">${escapeHtml(note)}</p>
</div></body></html>`;
  const text = `${title}\n\n${intro}\n\n${buttonText}: ${url}\n\n${note}`;
  return { html, text };
}

/**
 * @param {string} name
 * @param {string} url
 */
export function verifyEmailMessage(name, url) {
  return {
    subject: 'Konfirmo email-in – Autoshkolla',
    ...layout(
      `Mirë se erdhe, ${name}!`,
      'Konfirmo adresën e email-it që të aktivizohet llogaria jote në Autoshkolla.',
      'Konfirmo email-in',
      url,
      `Linku vlen ${TOKEN_HOURS.verifiko} orë. Nëse nuk e ke krijuar ti këtë llogari, injoroje këtë email.`,
    ),
  };
}

/**
 * @param {string} name
 * @param {string} url
 */
export function resetPasswordMessage(name, url) {
  return {
    subject: 'Ndrysho fjalëkalimin – Autoshkolla',
    ...layout(
      `Përshëndetje, ${name}`,
      'Kemi marrë një kërkesë për të ndryshuar fjalëkalimin e llogarisë tënde.',
      'Vendos fjalëkalim të ri',
      url,
      `Linku vlen ${TOKEN_HOURS.rivendos} orë dhe përdoret vetëm një herë. Nëse nuk e ke kërkuar ti, injoroje këtë email: fjalëkalimi yt mbetet i njëjtë.`,
    ),
  };
}
