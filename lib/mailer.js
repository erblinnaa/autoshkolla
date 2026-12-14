// @ts-check
import nodemailer from 'nodemailer';

// Dërgimi i email-eve me Gmail (SMTP) dhe "App Password" – falas, rreth 500 email në ditë.
// Kërkon në Vercel: GMAIL_USER dhe GMAIL_APP_PASSWORD. Pa to, aplikacioni punon si më parë:
// llogaritë e reja aktivizohen menjëherë dhe rikthimi i fjalëkalimit nuk ofrohet.
/** @param {string} k */
const env = (k) => process.env[k]?.trim();

export function mailEnabled() {
  return Boolean(env('GMAIL_USER') && env('GMAIL_APP_PASSWORD'));
}

/**
 * Adresa bazë për linket në email. Merret nga konfigurimi (APP_URL ose domeni i Vercel-it),
 * KURRË nga header-i Host i kërkesës, që askush të mos fusë link të rremë në email-in e rikthimit.
 */
export function appUrl() {
  const fromEnv = env('APP_URL') || (env('VERCEL_PROJECT_PRODUCTION_URL') && `https://${env('VERCEL_PROJECT_PRODUCTION_URL')}`);
  return (fromEnv || 'http://localhost:3000').replace(/\/+$/, '');
}

/** @type {import('nodemailer').Transporter | undefined} */
let transport;
/**
 * @param {{ to: string, subject: string, html?: string, text?: string }} message
 * @returns {Promise<void>}
 */
export async function sendMail({ to, subject, html, text }) {
  if (!mailEnabled()) throw new Error('Email-i nuk është konfiguruar.');
  transport ??= nodemailer.createTransport({
    service: 'gmail',
    auth: { user: env('GMAIL_USER'), pass: /** @type {string} */ (env('GMAIL_APP_PASSWORD')).replace(/\s+/g, '') },
  });
  await transport.sendMail({ from: `"Autoshkolla" <${env('GMAIL_USER')}>`, to, subject, html, text });
}
