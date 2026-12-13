// Teste integrimi për tabelën email_tokens (migrimi 012). Ekzekutohen vetëm me TEST_DATABASE_URL (në CI).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const DB = process.env.TEST_DATABASE_URL;
const skip = DB ? false : 'TEST_DATABASE_URL mungon (testet e databazës ekzekutohen në CI)';

async function q(sqlText) {
  try {
    const { stdout } = await run('psql', [DB, '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-c', '\\set VERBOSITY verbose', '-c', sqlText]);
    return { ok: true, out: stdout.trim() };
  } catch (err) {
    return { ok: false, code: /ERROR:\s+([0-9A-Z]{5})/.exec(err.stderr || '')?.[1], out: (err.stderr || '').trim() };
  }
}

async function user() {
  const r = await q(`INSERT INTO users (auth_id, name, role, password_hash) VALUES ('test:e:${Date.now()}:${Math.random()}', 'Email test', 'kandidat', 'x') RETURNING id`);
  assert.ok(r.ok, r.out);
  return Number(r.out);
}

test('email_tokens: lejohen vetëm qëllimet verifiko/rivendos (23514)', { skip }, async () => {
  const u = await user();
  assert.ok((await q(`INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at) VALUES (${u}, 'verifiko', 'h1-${u}', now() + interval '1 hour')`)).ok);
  const bad = await q(`INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at) VALUES (${u}, 'tjeter', 'h2-${u}', now())`);
  assert.equal(bad.code, '23514');
});

test('email_tokens: i njëjti hash nuk ruhet dy herë (23505)', { skip }, async () => {
  const u = await user();
  const sqlText = `INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at) VALUES (${u}, 'rivendos', 'dup-${u}', now() + interval '1 hour')`;
  assert.ok((await q(sqlText)).ok);
  assert.equal((await q(sqlText)).code, '23505');
});

test('email_tokens: fshihen bashkë me përdoruesin (ON DELETE CASCADE)', { skip }, async () => {
  const u = await user();
  await q(`INSERT INTO email_tokens (user_id, purpose, token_hash, expires_at) VALUES (${u}, 'verifiko', 'del-${u}', now() + interval '1 hour')`);
  assert.ok((await q(`DELETE FROM users WHERE id = ${u}`)).ok);
  assert.equal((await q(`SELECT count(*) FROM email_tokens WHERE user_id = ${u}`)).out, '0');
});
