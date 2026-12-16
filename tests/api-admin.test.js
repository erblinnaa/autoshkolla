// Teste për API-të e administratorit, ftesave, raporteve dhe të preferuarve: thirren funksionet e vërteta
// të Next.js, ndërsa databaza dhe sesioni zëvendësohen me versione testi (pa Neon, pa internet).
// Kontrollohet: pa hyrje (401), rol i gabuar (403), payload i pavlefshëm (400), objekti që nuk ekziston (404),
// konfliktet (409), që admini demo punon si admini real dhe që email-et nuk dalin në demo.
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const file = (p) => new URL(`../${p}`, import.meta.url).href;

// --- versionet e testit ---
const state = { user: null, queue: [], queries: [] };
function fakeSql(strings, ...values) {
  state.queries.push(strings.join('?').replace(/\s+/g, ' ').trim());
  const next = state.queue.shift();
  if (next === undefined) return Promise.reject(new Error(`Query e papritur: ${state.queries.at(-1)}`));
  if (next instanceof Error) return Promise.reject(next);
  return Promise.resolve(typeof next === 'function' ? next(values) : next);
}
fakeSql.transaction = (list) => Promise.all(list);
const dbError = (code, message = 'db') => Object.assign(new Error(message), { code });

mock.module(file('lib/db.js'), { namedExports: { sql: fakeSql, UNIQUE_VIOLATION: '23505' } });
mock.module(file('lib/user.js'), { namedExports: { getCurrentUser: async () => state.user } });
mock.module(file('lib/ratelimit.js'), {
  namedExports: {
    hit: async () => ({ ok: true, retryAfter: 0 }),
    tooManyResponse: (s) => Response.json({ error: 'Shumë kërkesa' }, { status: 429, headers: { 'Retry-After': String(s) } }),
  },
});

const users = await import(file('app/api/admin/users/[id]/route.js'));
const invites = await import(file('app/api/admin/invites/route.js'));
const inviteById = await import(file('app/api/admin/invites/[id]/route.js'));
const report = await import(file('app/api/bookings/[id]/report/route.js'));
const exportCsv = await import(file('app/api/admin/export/route.js'));
const alerts = await import(file('app/api/admin/alerts/route.js'));
const favorites = await import(file('app/api/favorites/route.js'));

const ADMIN = { id: 1, role: 'admin', name: 'Admin' };
const DEMO_ADMIN = { id: 2, role: 'admin', name: 'Demo', is_demo: true };
const KANDIDAT = { id: 10, role: 'kandidat', name: 'Blerta' };
const INSTRUKTOR = { id: 20, role: 'instruktor', name: 'Arben' };
const past = new Date(Date.now() - 2 * 36e5).toISOString();
const future = new Date(Date.now() + 2 * 864e5).toISOString();

const params = (id) => ({ params: Promise.resolve({ id: String(id) }) });
const json = (url, method, body) => new Request(`http://t${url}`, { method, body: JSON.stringify(body) });
const patchUser = (id, body) => users.PATCH(json(`/api/admin/users/${id}`, 'PATCH', body), params(id));
const postReport = (id, body) => report.POST(json(`/api/bookings/${id}/report`, 'POST', body), params(id));
const goodReport = { durationMin: 45, rating: 4, skills: ['parkimi'], notes: 'Mirë' };

beforeEach(() => { state.user = null; state.queue = []; state.queries = []; });

test('API admin/users: ID e pavlefshme → 400, pa hyrje → 401, kandidati/instruktori → 403; admini demo punon si real', async () => {
  assert.equal((await patchUser('abc', { role: 'instruktor' })).status, 400);
  assert.equal((await patchUser(5, { role: 'instruktor' })).status, 401);
  for (const u of [KANDIDAT, INSTRUKTOR]) {
    state.user = u;
    assert.equal((await patchUser(5, { requiredLessons: 20 })).status, 403);
    assert.equal((await patchUser(5, { primaryInstructorId: 20 })).status, 403);
  }
  assert.equal(state.queries.length, 0);

  state.user = DEMO_ADMIN;
  state.queue = [[{ id: 5, required_lessons: 20 }]];
  assert.equal((await patchUser(5, { requiredLessons: 20 })).status, 200);
  state.queue = [[{ id: 5, primary_instructor_id: 20 }]];
  assert.equal((await patchUser(5, { primaryInstructorId: 20 })).status, 200);
  state.queue = [[{ role: 'kandidat', has_future_slots: false, admin_count: 1 }], [{}], [{ id: 5, role: 'instruktor' }]];
  assert.equal((await patchUser(5, { role: 'instruktor' })).status, 200);
});

test('API admin/users: rolet – i panjohur 400, vetes 409, i fundit admin 409, me orë të ardhshme 409', async () => {
  state.user = ADMIN;
  state.queue = [[]];
  assert.equal((await patchUser(99, { role: 'instruktor' })).status, 404);
  state.queue = [[{ role: 'kandidat', has_future_slots: false, admin_count: 1 }]];
  assert.equal((await patchUser(5, { role: 'shofer' })).status, 400);
  state.queue = [[{ role: 'admin', has_future_slots: false, admin_count: 1 }]];
  assert.equal((await patchUser(ADMIN.id, { role: 'kandidat' })).status, 409);
  state.queue = [[{ role: 'admin', has_future_slots: false, admin_count: 1 }]];
  assert.equal((await patchUser(3, { role: 'kandidat' })).status, 409);
  state.queue = [[{ role: 'instruktor', has_future_slots: true, admin_count: 1 }]];
  assert.equal((await patchUser(20, { role: 'kandidat' })).status, 409);
});

test('API admin/users: ndryshimi i rolit kalon nën bllokim; gjendja e ndryshuar ndërkohë → 409', async () => {
  state.user = ADMIN;
  state.queue = [[{ role: 'kandidat', has_future_slots: false, admin_count: 1 }], [{}], [{ id: 5, role: 'instruktor' }]];
  const ok = await patchUser(5, { role: 'instruktor' });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { id: 5, role: 'instruktor' });
  assert.ok(state.queries.some((q) => q.includes('pg_advisory_xact_lock')));
  state.queue = [[{ role: 'kandidat', has_future_slots: false, admin_count: 1 }], [{}], []];
  assert.equal((await patchUser(5, { role: 'instruktor' })).status, 409);
});

test('API admin/users: orët e kërkuara (1–60) dhe instruktori kryesor', async () => {
  state.user = ADMIN;
  for (const v of [0, 61, 2.5, 'x']) assert.equal((await patchUser(10, { requiredLessons: v })).status, 400);
  assert.equal(state.queries.length, 0);
  state.queue = [[{ id: 10, required_lessons: 30 }]];
  assert.equal((await patchUser(10, { requiredLessons: 30 })).status, 200);
  state.queue = [[]];
  assert.equal((await patchUser(20, { requiredLessons: 30 })).status, 404);

  assert.equal((await patchUser(10, { primaryInstructorId: 'abc' })).status, 400);
  state.queue = [[{ id: 10, primary_instructor_id: 20 }]];
  assert.deepEqual(await (await patchUser(10, { primaryInstructorId: 20 })).json(), { id: 10, primary_instructor_id: 20 });
  state.queue = [[], [{ id: 10, primary_instructor_id: 20 }]];
  assert.equal((await patchUser(10, { primaryInstructorId: 20 })).status, 200);
  state.queue = [[], []];
  assert.equal((await patchUser(99, { primaryInstructorId: 20 })).status, 404);
  state.queue = [dbError('P0005')];
  assert.equal((await patchUser(10, { primaryInstructorId: 11 })).status, 400);
  state.queue = [dbError('XX000')];
  await assert.rejects(patchUser(10, { primaryInstructorId: 20 }));
});

test('API admin/invites: vetëm admini; demo krijon/anulon ftesa, por nuk sheh email-et', async () => {
  assert.equal((await invites.GET()).status, 403);
  state.user = INSTRUKTOR;
  assert.equal((await invites.GET()).status, 403);
  assert.equal((await invites.POST(json('/api/admin/invites', 'POST', { email: 'a@b.com' }))).status, 403);
  assert.equal((await inviteById.DELETE(null, params(1))).status, 403);

  const row = { id: 1, email: 'arben@shembull.com', created_at: past, expires_at: future };
  state.user = DEMO_ADMIN;
  state.queue = [[row]];
  const demoRows = await (await invites.GET()).json();
  assert.equal(demoRows[0].email, '•••@•••');
  state.queue = [[], [], [{ ...row, id: 2, email: 'a@b.com' }]];
  assert.equal((await invites.POST(json('/api/admin/invites', 'POST', { email: 'a@b.com' }))).status, 201);
  state.queue = [[{ id: 1 }]];
  assert.equal((await inviteById.DELETE(null, params(1))).status, 200);

  state.user = ADMIN;
  state.queue = [[row]];
  const res = await invites.GET();
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.equal((await res.json())[0].email, 'arben@shembull.com');
});

test('API admin/invites: krijimi – email i pavlefshëm 400, email i zënë 409, sukses 201 me link një-herësh', async () => {
  state.user = ADMIN;
  assert.equal((await invites.POST(json('/api/admin/invites', 'POST', { email: 'jo-email' }))).status, 400);
  assert.equal(state.queries.length, 0);
  state.queue = [[{ role: 'instruktor' }]];
  assert.equal((await invites.POST(json('/api/admin/invites', 'POST', { email: 'Arben@Shembull.com' }))).status, 409);

  const invite = { id: 7, email: 'ri@shembull.com', created_at: past, expires_at: future };
  state.queue = [[], [], [invite]];
  const res = await invites.POST(json('/api/admin/invites', 'POST', { email: ' Ri@Shembull.com ' }));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.deepEqual(body.invite, invite);
  assert.match(body.link, /^http:\/\/t\/ftesa\/[A-Za-z0-9_-]{20,}$/);
  // Në databazë ruhet vetëm hash-i, jo token-i i linkut
  const token = body.link.split('/').pop();
  assert.ok(!state.queries.join(' ').includes(token));
});

test('API admin/invites/:id: ID e pavlefshme 400, e përdorur/anuluar 409, sukses 200', async () => {
  state.user = ADMIN;
  assert.equal((await inviteById.DELETE(null, params('x'))).status, 400);
  state.queue = [[]];
  assert.equal((await inviteById.DELETE(null, params(3))).status, 409);
  state.queue = [[{ id: 3 }]];
  assert.deepEqual(await (await inviteById.DELETE(null, params(3))).json(), { ok: true });
});

test('API raporti i orës: 401/404/403 dhe ora jo e konfirmuar ose ende pa filluar → 409', async () => {
  assert.equal((await postReport('x', goodReport)).status, 400);
  state.queue = [[]];
  assert.equal((await postReport(5, goodReport)).status, 401);
  state.user = INSTRUKTOR;
  state.queue = [[]];
  assert.equal((await postReport(5, goodReport)).status, 404);
  state.queue = [[{ id: 5, status: 'konfirmuar', candidate_id: 10, instructor_id: 21, starts_at: past }]];
  assert.equal((await postReport(5, goodReport)).status, 403);
  state.queue = [[{ id: 5, status: 'ne_pritje', candidate_id: 10, instructor_id: 20, starts_at: past }]];
  assert.equal((await postReport(5, goodReport)).status, 409);
  state.queue = [[{ id: 5, status: 'konfirmuar', candidate_id: 10, instructor_id: 20, starts_at: future }]];
  assert.equal((await postReport(5, goodReport)).status, 409);
  assert.equal(state.queries.filter((q) => q.startsWith('INSERT')).length, 0);
});

test('API raporti i orës: të dhëna të pavlefshme 400, sukses 201, raport i dyfishtë 409', async () => {
  state.user = INSTRUKTOR;
  const booking = { id: 5, status: 'konfirmuar', candidate_id: 10, instructor_id: 20, starts_at: past };
  for (const bad of [{ ...goodReport, rating: 6 }, { ...goodReport, durationMin: 5 }, { ...goodReport, skills: [] }, { ...goodReport, skills: ['fluturimi'] }]) {
    state.queue = [[booking]];
    assert.equal((await postReport(5, bad)).status, 400);
  }
  state.queue = [[booking], [{ id: 77 }]];
  const ok = await postReport(5, goodReport);
  assert.equal(ok.status, 201);
  assert.deepEqual(await ok.json(), { id: 77 });
  state.queue = [[booking], dbError('23505')];
  assert.equal((await postReport(5, goodReport)).status, 409);
  state.queue = [[booking], dbError('P0002', 'Rregull i raportit')];
  assert.equal((await postReport(5, goodReport)).status, 409);
});

test('API eksporti CSV dhe njoftimet e adminit: 401, 403 për rolet e tjera; demo eksporton pa email', async () => {
  assert.equal((await exportCsv.GET()).status, 401);
  assert.equal((await alerts.GET()).status, 401);
  state.user = KANDIDAT;
  assert.equal((await exportCsv.GET()).status, 403);
  assert.equal((await alerts.GET()).status, 403);
  const exportRow = { id: 1, koha: '2026-12-20 10:00', duration_min: 45, category: 'B', meeting_point: 'Qendra',
    instruktori: 'Arben', kandidati: 'Blerta', email: 'blerta@shembull.com', status: 'konfirmuar', krijuar: '2026-12-14 09:00' };
  state.user = DEMO_ADMIN;
  state.queue = [[exportRow]];
  const demoCsv = await exportCsv.GET();
  assert.equal(demoCsv.status, 200);
  const demoText = await demoCsv.text();
  assert.ok(demoText.includes('•••@•••') && !demoText.includes('blerta@shembull.com'));

  state.user = ADMIN;
  state.queue = [[{ id: 1, koha: '2026-12-20 10:00', duration_min: 45, category: 'B', meeting_point: 'Qendra',
    instruktori: 'Arben', kandidati: '=HYPERLINK("x")', email: 'b@b.com', status: 'konfirmuar', krijuar: '2026-12-14 09:00' }]];
  const csv = await exportCsv.GET();
  assert.equal(csv.headers.get('Content-Type'), 'text/csv; charset=utf-8');
  const text = await csv.text();
  assert.ok(text.includes('Konfirmuar') || text.includes('konfirmuar'));
  assert.ok(text.includes(`"'=HYPERLINK(""x"")"`), 'formula në Excel duhet të neutralizohet');

  state.queue = [[{ id: 10, name: 'Blerta', role: 'kandidat', created_at: past, primary_instructor_id: null }]];
  const rows = await (await alerts.GET()).json();
  assert.equal(rows.length, 1);
  assert.ok(!('email' in rows[0]));
  assert.ok(!/email/i.test(state.queries.at(-1)));
});

test('API të preferuarit: 401 pa hyrje, 403 për instruktorin dhe adminin, 400/404, sukses vetëm për kandidatin', async () => {
  const fav = (body) => favorites.POST(json('/api/favorites', 'POST', body));
  assert.equal((await fav({ instructorId: 20, favorite: true })).status, 401);
  for (const u of [INSTRUKTOR, ADMIN]) {
    state.user = u;
    assert.equal((await fav({ instructorId: 20, favorite: true })).status, 403);
  }
  assert.equal(state.queries.length, 0);

  state.user = KANDIDAT;
  assert.equal((await fav({ instructorId: 'x', favorite: true })).status, 400);
  assert.equal((await fav({ instructorId: 20, favorite: 'po' })).status, 400);
  state.queue = [[]];
  assert.equal((await fav({ instructorId: 99, favorite: true })).status, 404);
  state.queue = [[{ '?column?': 1 }], []];
  assert.deepEqual(await (await fav({ instructorId: 20, favorite: true })).json(), { instructorId: 20, favorite: true });
  assert.ok(state.queries.at(-1).startsWith('INSERT INTO favorite_instructors'));
  state.queue = [[{ '?column?': 1 }], []];
  assert.equal((await fav({ instructorId: 20, favorite: false })).status, 200);
  assert.ok(state.queries.at(-1).startsWith('DELETE FROM favorite_instructors'));
});
