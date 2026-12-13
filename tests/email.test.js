import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenExpiry, isTokenUsable, verifyEmailMessage, resetPasswordMessage, TOKEN_HOURS } from '../lib/emailTokens.js';
import { checkNewPassword } from '../lib/validation.js';
import { failureResult, LIMITS } from '../lib/ratelimitCore.js';

const NOW = Date.parse('2030-01-10T08:00:00Z');

test('email: linku i konfirmimit vlen 24 orë, ai i rikthimit 1 orë', () => {
  assert.equal(tokenExpiry('verifiko', NOW).getTime() - NOW, 24 * 3600 * 1000);
  assert.equal(tokenExpiry('rivendos', NOW).getTime() - NOW, 3600 * 1000);
  assert.throws(() => tokenExpiry('tjeter', NOW));
});

test('email: linku përdoret vetëm një herë, vetëm për qëllimin e vet dhe para skadimit', () => {
  const row = { purpose: 'rivendos', used_at: null, expires_at: new Date(NOW + 60_000).toISOString() };
  assert.equal(isTokenUsable(row, 'rivendos', NOW), true);
  assert.equal(isTokenUsable(row, 'verifiko', NOW), false, 'qëllim tjetër');
  assert.equal(isTokenUsable({ ...row, used_at: new Date(NOW).toISOString() }, 'rivendos', NOW), false, 'i përdorur');
  assert.equal(isTokenUsable({ ...row, expires_at: new Date(NOW - 1).toISOString() }, 'rivendos', NOW), false, 'i skaduar');
  assert.equal(isTokenUsable(undefined, 'rivendos', NOW), false, 'nuk ekziston');
});

test('email: emri në email shfaqet si tekst, jo si HTML (mbrojtje nga injektimi)', () => {
  const m = verifyEmailMessage('<script>alert(1)</script>', 'https://autoshkolla-tau.vercel.app/verifiko/abc');
  assert.ok(!m.html.includes('<script>'));
  assert.ok(m.html.includes('&lt;script&gt;'));
  assert.ok(m.text.includes('https://autoshkolla-tau.vercel.app/verifiko/abc'));
  assert.match(resetPasswordMessage('Blerta', 'https://x/rivendos/t').text, new RegExp(`${TOKEN_HOURS.rivendos} orë`));
});

test('fjalëkalimi i ri: të paktën 8 shenja dhe një numër', () => {
  assert.equal(checkNewPassword('fjalekalim1').length, 0);
  assert.ok(checkNewPassword('shkurt1').length > 0);
  assert.ok(checkNewPassword('panumrafare').length > 0);
});

test('email: dërgimi kufizohet (5 në orë) dhe bllokohet nëse kufizuesi nuk punon', () => {
  assert.equal(LIMITS['email-send'].max, 5);
  assert.equal(failureResult('email-send').ok, false);
});

test('email: linket ndërtohen nga konfigurimi, jo nga kërkesa (APP_URL / domeni i Vercel)', async () => {
  const before = { ...process.env };
  try {
    delete process.env.GMAIL_USER; delete process.env.GMAIL_APP_PASSWORD; delete process.env.APP_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'autoshkolla-tau.vercel.app';
    const { appUrl, mailEnabled } = await import('../lib/mailer.js');
    assert.equal(mailEnabled(), false);
    assert.equal(appUrl(), 'https://autoshkolla-tau.vercel.app');
    process.env.APP_URL = 'http://localhost:3000/';
    assert.equal(appUrl(), 'http://localhost:3000');
  } finally {
    process.env = before;
  }
});
