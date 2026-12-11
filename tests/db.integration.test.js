// Teste integrimi për rregullat e rezervimit në databazë (Java 12 dhe 14).
// Ekzekutohen vetëm kur ka TEST_DATABASE_URL: një Postgres BOSH me schema.sql.
// Në CI e ngre GitHub Actions; lokalisht kalohen (skip). MOS e drejto kurrë te Neon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const DB = process.env.TEST_DATABASE_URL;
const skip = DB ? false : 'TEST_DATABASE_URL mungon (testet e databazës ekzekutohen në CI)';

/** Ekzekuton SQL me psql; kthen { ok, out, code } ku code është SQLSTATE kur dështon. */
async function q(sqlText) {
  try {
    const { stdout } = await run('psql', [DB, '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-c', '\\set VERBOSITY verbose', '-c', sqlText]);
    return { ok: true, out: stdout.trim() };
  } catch (err) {
    const code = /ERROR:\s+([0-9A-Z]{5})/.exec(err.stderr || '')?.[1];
    return { ok: false, code, out: (err.stderr || '').trim() };
  }
}

let n = 0;
async function candidate() {
  n += 1;
  const r = await q(`INSERT INTO users (auth_id, name, role) VALUES ('test:k${n}:${Date.now()}', 'Kandidat test', 'kandidat') RETURNING id`);
  assert.ok(r.ok, r.out);
  return Number(r.out);
}
async function instructor() {
  n += 1;
  const r = await q(`INSERT INTO users (auth_id, name, role) VALUES ('test:i${n}:${Date.now()}', 'Instruktor test', 'instruktor') RETURNING id`);
  assert.ok(r.ok, r.out);
  return Number(r.out);
}
/** start: tekst me zonë, p.sh. '2030-01-10 09:00+01' (në të ardhmen, që rregullat e statusit të lejojnë anulimin). */
async function slot(instructorId, start, minutes = 45) {
  const r = await q(`INSERT INTO lesson_slots (instructor_id, starts_at, ends_at, duration_min, meeting_point)
    VALUES (${instructorId}, '${start}', '${start}'::timestamptz + interval '${minutes} minutes', ${minutes}, 'Test') RETURNING id`);
  assert.ok(r.ok, r.out);
  return Number(r.out);
}
const book = (slotId, candId) => q(`INSERT INTO bookings (slot_id, candidate_id) VALUES (${slotId}, ${candId}) RETURNING id`);

test('1 orë në ditë: e dyta në të njëjtën ditë refuzohet me P0006', { skip }, async () => {
  const k = await candidate();
  const a = await instructor();
  const b = await instructor();
  const s1 = await slot(a, '2030-01-10 09:00+01');
  const s2 = await slot(b, '2030-01-10 14:00+01');
  assert.ok((await book(s1, k)).ok);
  const second = await book(s2, k);
  assert.equal(second.ok, false);
  assert.equal(second.code, 'P0006');
});

test('1 orë në ditë: pas anulimit lejohet sërish, dhe dita tjetër lejohet', { skip }, async () => {
  const k = await candidate();
  const a = await instructor();
  const s1 = await slot(a, '2030-01-11 09:00+01');
  const s2 = await slot(a, '2030-01-11 14:00+01');
  const s3 = await slot(a, '2030-01-12 00:30+01', 30);
  const first = await book(s1, k);
  assert.ok(first.ok);
  assert.ok((await q(`UPDATE bookings SET status = 'anuluar' WHERE id = ${first.out}`)).ok);
  assert.ok((await book(s2, k)).ok, 'pas anulimit duhet lejuar');
  assert.ok((await book(s3, k)).ok, '00:30 i ditës tjetër (ora e Kosovës) duhet lejuar');
});

test('1 orë në ditë: 23:30 numërohet në të njëjtën ditë sipas orës së Kosovës', { skip }, async () => {
  const k = await candidate();
  const a = await instructor();
  const s1 = await slot(a, '2030-01-13 09:00+01');
  const s2 = await slot(a, '2030-01-13 23:30+01', 30);
  assert.ok((await book(s1, k)).ok);
  assert.equal((await book(s2, k)).code, 'P0006');
});

test('maksimum 3 rezervime aktive: e katërta refuzohet me P0004', { skip }, async () => {
  const k = await candidate();
  const a = await instructor();
  for (const day of ['20', '21', '22']) assert.ok((await book(await slot(a, `2030-02-${day} 10:00+01`), k)).ok);
  const fourth = await book(await slot(a, '2030-02-23 10:00+01'), k);
  assert.equal(fourth.ok, false);
  assert.equal(fourth.code, 'P0004');
});

test('rezervim i dyfishtë: dy kandidatë nuk mund ta marrin të njëjtën orë (23505)', { skip }, async () => {
  const a = await instructor();
  const s = await slot(a, '2030-03-01 10:00+01');
  assert.ok((await book(s, await candidate())).ok);
  const other = await book(s, await candidate());
  assert.equal(other.ok, false);
  assert.equal(other.code, '23505');
});

test('orë të mbivendosura: instruktori nuk mund të ketë dy orë që prekin njëra-tjetrën (23P01)', { skip }, async () => {
  const a = await instructor();
  await slot(a, '2030-03-02 10:00+01', 60);
  const r = await q(`INSERT INTO lesson_slots (instructor_id, starts_at, ends_at, duration_min, meeting_point)
    VALUES (${a}, '2030-03-02 10:30+01', '2030-03-02 11:15+01', 45, 'Test')`);
  assert.equal(r.ok, false);
  assert.equal(r.code, '23P01');
});

test('kërkesa paralele: 5 rezervime njëkohësisht në ditë të ndryshme → kalojnë vetëm 3', { skip }, async () => {
  const k = await candidate();
  const a = await instructor();
  const slots = [];
  for (const day of ['10', '11', '12', '13', '14']) slots.push(await slot(a, `2030-04-${day} 10:00+01`));
  const results = await Promise.all(slots.map((s) => book(s, k)));
  assert.equal(results.filter((r) => r.ok).length, 3);
  assert.ok(results.filter((r) => !r.ok).every((r) => r.code === 'P0004'));
});

test('kërkesa paralele: 5 rezervime njëkohësisht në të njëjtën ditë → kalon vetëm 1', { skip }, async () => {
  const k = await candidate();
  const slots = [];
  for (let i = 0; i < 5; i += 1) slots.push(await slot(await instructor(), '2030-05-10 10:00+01'));
  const results = await Promise.all(slots.map((s) => book(s, k)));
  assert.equal(results.filter((r) => r.ok).length, 1);
});
