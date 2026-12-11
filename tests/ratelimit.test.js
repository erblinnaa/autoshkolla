import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failureResult, limitError, LIMITS } from '../lib/ratelimitCore.js';

test('kufizuesi pa databazë: hyrja, regjistrimi dhe ftesat bllokohen (fail-closed)', () => {
  for (const name of ['login-ip', 'login-email', 'register', 'invite']) {
    const r = failureResult(name);
    assert.equal(r.ok, false, name);
    assert.equal(r.unavailable, true, name);
  }
});

test('kufizuesi pa databazë: rezervimet dhe raportet lejohen (fail-open)', () => {
  for (const name of ['booking', 'report']) assert.equal(failureResult(name).ok, true, name);
  assert.ok(Object.keys(LIMITS).length >= 6);
});

test('mesazhi: "i padisponueshëm" kur bie kufizuesi, "shumë tentativa" kur kalohet kufiri', () => {
  assert.match(limitError(failureResult('login-ip')).error, /padisponueshëm/);
  assert.match(limitError({ ok: false, retryAfter: 600 }, { ok: true, retryAfter: 0 }).error, /10 minutash/);
});
