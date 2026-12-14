// Teste për API-të e rezervimeve: thirren funksionet e vërteta GET/POST/PATCH të Next.js,
// ndërsa databaza dhe sesioni zëvendësohen me versione testi (pa Neon, pa internet).
// Kontrollohet: pa hyrje (401), rol i gabuar (403), pronësia (403), payload i pavlefshëm (400),
// ora që nuk ekziston (404) dhe konfliktet nga databaza (409).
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
const dbError = (code, message = 'db') => Object.assign(new Error(message), { code });

mock.module(file('lib/db.js'), { namedExports: { sql: fakeSql, UNIQUE_VIOLATION: '23505' } });
mock.module(file('lib/user.js'), {
  namedExports: {
    getCurrentUser: async () => state.user,
    isInstructor: (u) => u?.role === 'instruktor' || u?.role === 'admin',
  },
});
mock.module(file('lib/queries.js'), {
  namedExports: { getCandidateBookings: async () => [{ id: 1 }], getInstructorBookings: async () => [{ id: 2 }] },
});
mock.module(file('lib/ratelimit.js'), {
  namedExports: {
    hit: async () => ({ ok: true, retryAfter: 0 }),
    tooManyResponse: (s) => Response.json({ error: 'Shumë kërkesa' }, { status: 429, headers: { 'Retry-After': String(s) } }),
  },
});

const bookings = await import(file('app/api/bookings/route.js'));
const bookingById = await import(file('app/api/bookings/[id]/route.js'));

const KANDIDAT = { id: 10, role: 'kandidat', name: 'Blerta' };
const TJETER = { id: 11, role: 'kandidat', name: 'Tjetër' };
const INSTRUKTOR = { id: 20, role: 'instruktor', name: 'Arben' };
const future = new Date(Date.now() + 3 * 864e5).toISOString();
const futureEnd = new Date(Date.now() + 3 * 864e5 + 45 * 6e4).toISOString();

const post = (body) => bookings.POST(new Request('http://t/api/bookings', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
const patch = (id, body) => bookingById.PATCH(new Request(`http://t/api/bookings/${id}`, { method: 'PATCH', body: JSON.stringify(body) }), { params: Promise.resolve({ id: String(id) }) });

beforeEach(() => { state.user = null; state.queue = []; state.queries = []; });

test('API GET /api/bookings: pa hyrje → 401; kandidati dhe instruktori marrin listën e vet', async () => {
  assert.equal((await bookings.GET()).status, 401);
  state.user = KANDIDAT;
  assert.deepEqual(await (await bookings.GET()).json(), [{ id: 1 }]);
  state.user = INSTRUKTOR;
  assert.deepEqual(await (await bookings.GET()).json(), [{ id: 2 }]);
});

test('API POST /api/bookings: pa hyrje → 401, instruktori → 403, pa prekur databazën', async () => {
  assert.equal((await post({ slotId: 1 })).status, 401);
  state.user = INSTRUKTOR;
  assert.equal((await post({ slotId: 1 })).status, 403);
  assert.equal(state.queries.length, 0);
});

test('API POST /api/bookings: payload i pavlefshëm → 400', async () => {
  state.user = KANDIDAT;
  for (const body of ['jo-json', {}, { slotId: 'abc' }, { slotId: -3 }, { slotId: 1.5 }]) {
    assert.equal((await post(body)).status, 400, JSON.stringify(body));
  }
  assert.equal(state.queries.length, 0);
});

test('API POST /api/bookings: ora që nuk ekziston → 404, ora e kaluar → 400', async () => {
  state.user = KANDIDAT;
  state.queue = [[]];
  assert.equal((await post({ slotId: 99 })).status, 404);
  state.queue = [[{ id: 5, starts_at: '2020-01-01T08:00:00Z', ends_at: '2020-01-01T08:45:00Z' }]];
  assert.equal((await post({ slotId: 5 })).status, 400);
});

test('API POST /api/bookings: rezervimi i suksesshëm → 201', async () => {
  state.user = KANDIDAT;
  state.queue = [[{ id: 5, starts_at: future, ends_at: futureEnd }], [{ count: 0 }], [], [], [{ id: 77, status: 'ne_pritje' }]];
  const res = await post({ slotId: 5 });
  assert.equal(res.status, 201);
  assert.deepEqual(await res.json(), { id: 77, status: 'ne_pritje' });
});

test('API POST /api/bookings: kufijtë e kandidatit → 409 me code "limit"', async () => {
  state.user = KANDIDAT;
  const slot = [{ id: 5, starts_at: future, ends_at: futureEnd }];
  state.queue = [slot, [{ count: 3 }]];
  let res = await post({ slotId: 5 });
  assert.equal(res.status, 409); assert.equal((await res.json()).code, 'limit');
  state.queue = [slot, [{ count: 0 }], [{ '?column?': 1 }]];
  res = await post({ slotId: 5 });
  assert.equal(res.status, 409); assert.match((await res.json()).error, /një orë në ditë/);
});

test('API POST /api/bookings: konfliktet paralele nga databaza kthehen 409, jo 500', async () => {
  state.user = KANDIDAT;
  const ok = () => [[{ id: 5, starts_at: future, ends_at: futureEnd }], [{ count: 0 }], [], []];
  for (const [code, pattern] of [['23505', /sapo u rezervua/], ['P0004', /maksimum 3/], ['P0006', /një orë në ditë/]]) {
    state.queue = [...ok(), dbError(code)];
    const res = await post({ slotId: 5 });
    assert.equal(res.status, 409, code);
    assert.match((await res.json()).error, pattern);
  }
  // gabim i panjohur i databazës nuk fshihet si 409
  state.queue = [...ok(), dbError('XX000')];
  await assert.rejects(post({ slotId: 5 }));
});

test('API PATCH /api/bookings/:id: ID e pavlefshme → 400, pa hyrje → 401, nuk ekziston → 404', async () => {
  assert.equal((await patch('abc', { action: 'anulo' })).status, 400);
  state.queue = [[{ id: 1, status: 'ne_pritje', candidate_id: 10, instructor_id: 20, starts_at: future }]];
  assert.equal((await patch(1, { action: 'anulo' })).status, 401);
  state.user = KANDIDAT;
  state.queue = [[]];
  assert.equal((await patch(1, { action: 'anulo' })).status, 404);
});

test('API PATCH /api/bookings/:id: pronësia – kandidati tjetër nuk anulon, kandidati nuk konfirmon', async () => {
  const row = { id: 1, status: 'ne_pritje', candidate_id: 10, instructor_id: 20, starts_at: future };
  state.user = TJETER;
  state.queue = [[row]];
  assert.equal((await patch(1, { action: 'anulo' })).status, 403);
  state.user = KANDIDAT;
  state.queue = [[row]];
  assert.equal((await patch(1, { action: 'konfirmo' })).status, 403);
  state.user = { id: 21, role: 'instruktor' };
  state.queue = [[row]];
  assert.equal((await patch(1, { action: 'konfirmo' })).status, 403, 'instruktor tjetër');
  state.queue = [[row]];
  assert.equal((await patch(1, { action: 'fshi' })).status, 400, 'veprim i panjohur');
});

test('API PATCH /api/bookings/:id: instruktori konfirmon; ndryshimi i njëkohshëm → 409', async () => {
  const row = { id: 1, status: 'ne_pritje', candidate_id: 10, instructor_id: 20, starts_at: future };
  state.user = INSTRUKTOR;
  state.queue = [[row], [{ id: 1, status: 'konfirmuar' }]];
  let res = await patch(1, { action: 'konfirmo' });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).status, 'konfirmuar');
  // UPDATE ... WHERE status = 'ne_pritje' nuk gjeti rresht: dikush tjetër e ndryshoi
  state.queue = [[row], []];
  res = await patch(1, { action: 'konfirmo' });
  assert.equal(res.status, 409);
  // trigger-i i statusit (P0003) → 409
  state.queue = [[row], dbError('P0003', 'Kalim i palejuar')];
  assert.equal((await patch(1, { action: 'konfirmo' })).status, 409);
});
