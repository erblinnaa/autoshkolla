// Teste për API-të e orëve dhe të instruktorit: thirren funksionet e vërteta të Next.js,
// ndërsa databaza dhe sesioni zëvendësohen me versione testi (pa Neon, pa internet).
// Kontrollohet autorizimi për çdo rol: pa hyrje (401), kandidati (403), instruktori tjetër (403),
// pronari (200/201/204), si dhe payload-i i pavlefshëm (400) dhe konfliktet (409).
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const file = (p) => new URL(`../${p}`, import.meta.url).href;

// --- versionet e testit ---
const state = { user: null, queue: [], queries: [], upcomingFor: undefined };
function fakeSql(strings, ...values) {
  state.queries.push(strings.join('?').replace(/\s+/g, ' ').trim());
  const next = state.queue.shift();
  if (next === undefined) return Promise.reject(new Error(`Query e papritur: ${state.queries.at(-1)}`));
  if (next instanceof Error) return Promise.reject(next);
  return Promise.resolve(typeof next === 'function' ? next(values) : next);
}
const dbError = (code) => Object.assign(new Error('db'), { code });

mock.module(file('lib/db.js'), { namedExports: { sql: fakeSql, UNIQUE_VIOLATION: '23505' } });
mock.module(file('lib/user.js'), {
  namedExports: {
    getCurrentUser: async () => state.user,
    isInstructor: (u) => u?.role === 'instruktor' || u?.role === 'admin',
  },
});
mock.module(file('lib/queries.js'), {
  namedExports: { getUpcomingSlots: async (userId) => { state.upcomingFor = userId; return [{ id: 1 }]; } },
});

const slots = await import(file('app/api/slots/route.js'));
const slotById = await import(file('app/api/slots/[id]/route.js'));
const lessons = await import(file('app/api/instructor/lessons/route.js'));

const ADMIN = { id: 1, role: 'admin' };
const KANDIDAT = { id: 10, role: 'kandidat' };
const INSTRUKTOR = { id: 20, role: 'instruktor' };
const TJETER = { id: 21, role: 'instruktor' };
const inDays = (d) => new Date(Date.now() + d * 864e5).toISOString();
const newSlot = { startsAt: inDays(2), durationMin: 45, category: 'B', meetingPoint: 'Fushë Kosovë' };

const params = (id) => ({ params: Promise.resolve({ id: String(id) }) });
const json = (url, method, body) => new Request(`http://t${url}`, { method, body: JSON.stringify(body) });
const create = (body) => slots.POST(json('/api/slots', 'POST', body));
const edit = (id, body) => slotById.PATCH(json(`/api/slots/${id}`, 'PATCH', body), params(id));
const remove = (id) => slotById.DELETE(null, params(id));
const owned = (extra = {}) => [{ id: 5, instructor_id: INSTRUKTOR.id, starts_at: inDays(2), has_active: false, ...extra }];

beforeEach(() => { state.user = null; state.queue = []; state.queries = []; state.upcomingFor = undefined; });

test('API GET /api/slots: orari është publik; përdoruesi i kyçur merr të preferuarit e vet', async () => {
  const res = await slots.GET();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.equal(state.upcomingFor, null);
  state.user = KANDIDAT;
  await slots.GET();
  assert.equal(state.upcomingFor, KANDIDAT.id);
});

test('API POST /api/slots: pa hyrje 401, kandidati 403, të dhëna të pavlefshme 400 – pa prekur databazën', async () => {
  assert.equal((await create(newSlot)).status, 401);
  state.user = KANDIDAT;
  assert.equal((await create(newSlot)).status, 403);
  state.user = INSTRUKTOR;
  for (const bad of [{ ...newSlot, startsAt: inDays(-1) }, { ...newSlot, durationMin: 10 }, { ...newSlot, category: 'Z' }, { ...newSlot, meetingPoint: '' }]) {
    assert.equal((await create(bad)).status, 400);
  }
  assert.equal(state.queries.length, 0);
});

test('API POST /api/slots: instruktori dhe admini krijojnë 201; mbivendosja (23P01/23505) → 409', async () => {
  for (const u of [INSTRUKTOR, ADMIN]) {
    state.user = u;
    state.queue = [[{ id: 7 }]];
    const res = await create(newSlot);
    assert.equal(res.status, 201);
    assert.deepEqual(await res.json(), { id: 7 });
  }
  state.user = INSTRUKTOR;
  for (const code of ['23P01', '23505']) {
    state.queue = [dbError(code)];
    assert.equal((await create(newSlot)).status, 409);
  }
  state.queue = [dbError('XX000')];
  await assert.rejects(create(newSlot));
});

test('API PATCH/DELETE /api/slots/:id: ID 400, pa hyrje 401, nuk ekziston 404, jo pronari 403', async () => {
  assert.equal((await edit('x', newSlot)).status, 400);
  assert.equal((await remove('x')).status, 400);
  state.queue = [owned(), owned()];
  assert.equal((await edit(5, newSlot)).status, 401);
  assert.equal((await remove(5)).status, 401);
  state.user = INSTRUKTOR;
  state.queue = [[], []];
  assert.equal((await edit(99, newSlot)).status, 404);
  assert.equal((await remove(99)).status, 404);
  // Instruktori tjetër, kandidati dhe admini nuk ndryshojnë orën e dikujt tjetër
  for (const u of [TJETER, KANDIDAT, ADMIN]) {
    state.user = u;
    state.queue = [owned(), owned()];
    assert.equal((await edit(5, newSlot)).status, 403);
    assert.equal((await remove(5)).status, 403);
  }
  assert.equal(state.queries.filter((q) => q.startsWith('UPDATE') || q.startsWith('DELETE')).length, 0);
});

test('API PATCH/DELETE /api/slots/:id: ora me rezervim aktiv ose që ka filluar → 409', async () => {
  state.user = INSTRUKTOR;
  state.queue = [owned({ has_active: true }), owned({ has_active: true })];
  assert.equal((await edit(5, newSlot)).status, 409);
  assert.equal((await remove(5)).status, 409);
  state.queue = [owned({ starts_at: inDays(-0.01) }), owned({ starts_at: inDays(-0.01) })];
  assert.equal((await edit(5, newSlot)).status, 409);
  assert.equal((await remove(5)).status, 409);
  assert.equal(state.queries.filter((q) => q.startsWith('UPDATE') || q.startsWith('DELETE')).length, 0);
});

test('API PATCH/DELETE /api/slots/:id: pronari ndryshon (200) dhe fshin (204); rezervim i njëkohshëm → 409', async () => {
  state.user = INSTRUKTOR;
  state.queue = [owned()];
  assert.equal((await edit(5, { ...newSlot, durationMin: 10 })).status, 400);
  state.queue = [owned(), [{ id: 5 }]];
  assert.equal((await edit(5, newSlot)).status, 200);
  state.queue = [owned(), []];
  assert.equal((await edit(5, newSlot)).status, 409);
  state.queue = [owned(), dbError('23P01')];
  assert.equal((await edit(5, newSlot)).status, 409);
  state.queue = [owned(), [{ id: 5 }]];
  assert.equal((await remove(5)).status, 204);
  state.queue = [owned(), []];
  assert.equal((await remove(5)).status, 409);
});

test('API GET /api/instructor/lessons: pa hyrje 401, kandidati 403, instruktori sheh vetëm orët e veta', async () => {
  assert.equal((await lessons.GET()).status, 401);
  state.user = KANDIDAT;
  assert.equal((await lessons.GET()).status, 403);
  assert.equal(state.queries.length, 0);
  state.user = INSTRUKTOR;
  state.queue = [(values) => { assert.deepEqual(values, [INSTRUKTOR.id]); return [{ id: 5 }]; }];
  const res = await lessons.GET();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await res.json(), [{ id: 5 }]);
});
