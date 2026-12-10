import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseId, validateNewSlot, checkBookingAction } from '../lib/validation.js';
import { distanceKm } from '../lib/geo.js';
import { findStatusChanges } from '../lib/notify.js';

const NOW = new Date('2026-12-01T10:00:00Z');
const kandidat = { id: 10, role: 'kandidat' };
const tjeterKandidat = { id: 11, role: 'kandidat' };
const instruktorA = { id: 1, role: 'instruktor' };
const instruktorB = { id: 2, role: 'instruktor' };
const admin = { id: 99, role: 'admin' };
const booking = { status: 'ne_pritje', candidate_id: 10, instructor_id: 1, starts_at: '2026-12-05T09:00:00Z' };

test('parseId pranon vetëm numra pozitivë të plotë', () => {
  assert.equal(parseId('5'), 5);
  assert.equal(parseId(0), null);
  assert.equal(parseId('-3'), null);
  assert.equal(parseId('2.5'), null);
  assert.equal(parseId("1; DROP TABLE users"), null);
});

test('ora e re në të ardhmen është e vlefshme', () => {
  const r = validateNewSlot({ startsAt: '2026-12-02T09:00:00Z', durationMin: 45, category: 'b', meetingPoint: 'Fushë Kosovë' }, NOW);
  assert.equal(r.ok, true);
  assert.equal(r.value.category, 'B');
});

test('ora në të kaluarën refuzohet', () => {
  const r = validateNewSlot({ startsAt: '2026-11-30T09:00:00Z', meetingPoint: 'AAB' }, NOW);
  assert.equal(r.ok, false);
});

test('kohëzgjatja jashtë 30–120 refuzohet', () => {
  assert.equal(validateNewSlot({ startsAt: '2026-12-02T09:00:00Z', durationMin: 10, meetingPoint: 'AAB' }, NOW).ok, false);
  assert.equal(validateNewSlot({ startsAt: '2026-12-02T09:00:00Z', durationMin: 500, meetingPoint: 'AAB' }, NOW).ok, false);
});

test('pika e takimit bosh refuzohet', () => {
  assert.equal(validateNewSlot({ startsAt: '2026-12-02T09:00:00Z', meetingPoint: '  ' }, NOW).ok, false);
});

test('instruktori i orës mund ta konfirmojë', () => {
  const r = checkBookingAction(booking, 'konfirmo', instruktorA, NOW);
  assert.deepEqual(r, { ok: true, newStatus: 'konfirmuar' });
});

test('instruktori tjetër NUK mund ta konfirmojë (403)', () => {
  assert.equal(checkBookingAction(booking, 'konfirmo', instruktorB).httpStatus, 403);
});

test('kandidati NUK mund ta konfirmojë rezervimin e vet (403)', () => {
  assert.equal(checkBookingAction(booking, 'konfirmo', kandidat).httpStatus, 403);
});

test('admini mund ta refuzojë', () => {
  assert.equal(checkBookingAction(booking, 'refuzo', admin, NOW).newStatus, 'refuzuar');
});

test('vetëm pronari e anulon rezervimin', () => {
  assert.equal(checkBookingAction(booking, 'anulo', kandidat, NOW).newStatus, 'anuluar');
  assert.equal(checkBookingAction(booking, 'anulo', tjeterKandidat, NOW).httpStatus, 403);
});

test('rezervimi i refuzuar nuk mund të konfirmohet më (409)', () => {
  const refused = { ...booking, status: 'refuzuar' };
  assert.equal(checkBookingAction(refused, 'konfirmo', instruktorA).httpStatus, 409);
  assert.equal(checkBookingAction(refused, 'anulo', kandidat).httpStatus, 409);
});

test('pa login → 401, veprim i panjohur → 400', () => {
  assert.equal(checkBookingAction(booking, 'konfirmo', null).httpStatus, 401);
  assert.equal(checkBookingAction(booking, 'fshij', kandidat).httpStatus, 400);
});

test('distanca Fushë Kosovë – Prishtinë është rreth 6–8 km', () => {
  const km = distanceKm(42.637, 21.093, 42.66, 21.162);
  assert.ok(km > 5 && km < 9, `u mor ${km}`);
});

test('gjen ndryshimet e statusit për njoftime', () => {
  const old = [{ id: 1, status: 'ne_pritje' }, { id: 2, status: 'ne_pritje' }];
  const next = [{ id: 1, status: 'konfirmuar' }, { id: 2, status: 'ne_pritje' }, { id: 3, status: 'ne_pritje' }];
  const changes = findStatusChanges(old, next);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].to, 'konfirmuar');
  assert.equal(findStatusChanges(null, next).length, 0);
});

import { formatTime, formatDate, formatDayLabel } from '../lib/format.js';
test('datat formatohen në shqip sipas orës së Kosovës', () => {
  assert.equal(formatTime('2026-12-01T08:00:00Z'), '09:00');
  assert.equal(formatDate('2026-12-01T08:00:00Z'), 'E martë, 1 dhj');
  assert.equal(formatDayLabel('2026-12-01T08:00:00Z', new Date('2026-12-01T06:00:00Z')), 'Sot');
  assert.equal(formatDayLabel('2026-12-02T08:00:00Z', new Date('2026-12-01T06:00:00Z')), 'Nesër');
});

import { checkRoleChange, csvCell } from '../lib/validation.js';
test('vetëm admini ndryshon rolet, jo rolin e vet', () => {
  assert.equal(checkRoleChange({ id: 1, role: 'instruktor' }, 2, 'admin').httpStatus, 403);
  assert.equal(checkRoleChange({ id: 1, role: 'admin' }, 1, 'kandidat').httpStatus, 409);
  assert.equal(checkRoleChange({ id: 1, role: 'admin' }, 2, 'shef').httpStatus, 400);
  assert.equal(checkRoleChange({ id: 1, role: 'admin' }, 2, 'instruktor').ok, true);
});
test('CSV mbron nga formula dhe thonjëza', () => {
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell('Ana, "B"'), '"Ana, ""B"""');
  assert.equal(csvCell(null), '');
});

test('admini demo nuk mund të ndryshojë rolet', () => {
  assert.equal(checkRoleChange({ id: 1, role: 'admin', is_demo: true }, 2, 'instruktor').httpStatus, 403);
});

import { checkSlotChange, validateReport } from '../lib/validation.js';
const future = { instructor_id: 1, starts_at: '2026-12-05T09:00:00Z' };
test('vetëm pronari ndryshon orën e vet, pa rezervim aktiv (Java 5)', () => {
  assert.equal(checkSlotChange(future, instruktorA, false, NOW).ok, true);
  assert.equal(checkSlotChange(future, instruktorB, false, NOW).httpStatus, 403);
  assert.equal(checkSlotChange(future, instruktorA, true, NOW).httpStatus, 409);
  assert.equal(checkSlotChange({ ...future, starts_at: '2026-11-30T09:00:00Z' }, instruktorA, false, NOW).httpStatus, 409);
  assert.equal(checkSlotChange(future, null, false, NOW).httpStatus, 401);
});
test('raporti: vetëm instruktori i orës, ora e konfirmuar dhe e filluar', () => {
  const b = { status: 'konfirmuar', instructor_id: 1, starts_at: '2026-12-01T08:00:00Z' };
  const body = { durationMin: 45, rating: 4, skills: ['parkimi', 'qyteti'] };
  assert.equal(validateReport(body, b, instruktorA, NOW).ok, true);
  assert.equal(validateReport(body, b, instruktorB, NOW).httpStatus, 403);
  assert.equal(validateReport(body, { ...b, status: 'ne_pritje' }, instruktorA, NOW).httpStatus, 409);
  assert.equal(validateReport(body, { ...b, starts_at: '2026-12-09T08:00:00Z' }, instruktorA, NOW).httpStatus, 409);
  assert.equal(validateReport({ ...body, rating: 9 }, b, instruktorA, NOW).httpStatus, 400);
  assert.equal(validateReport({ ...body, skills: ['fluturim'] }, b, instruktorA, NOW).httpStatus, 400);
  assert.equal(validateReport({ ...body, skills: [] }, b, instruktorA, NOW).httpStatus, 400);
});

import { validateRegistration } from '../lib/validation.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
test('regjistrimi: emri, email-i dhe fjalëkalimi validohen', () => {
  assert.equal(validateRegistration({ name: 'Ana Krasniqi', email: ' ANA@Mail.com ', password: 'sekret123' }).value.email, 'ana@mail.com');
  assert.equal(validateRegistration({ name: 'A', email: 'ana@mail.com', password: 'sekret123' }).ok, false);
  assert.equal(validateRegistration({ name: 'Ana K', email: 'ana@', password: 'sekret123' }).ok, false);
  assert.equal(validateRegistration({ name: 'Ana K', email: 'ana@mail.com', password: 'shkurt1' }).ok, false);
  assert.equal(validateRegistration({ name: 'Ana K', email: 'ana@mail.com', password: 'paNumer!!' }).ok, false);
});
test('fjalëkalimi ruhet i enkriptuar dhe verifikohet saktë', async () => {
  const h = await hashPassword('sekret123');
  assert.ok(h.startsWith('scrypt$') && !h.includes('sekret123'));
  assert.equal(await verifyPassword('sekret123', h), true);
  assert.equal(await verifyPassword('gabim123', h), false);
  assert.equal(await verifyPassword('sekret123', null), false);
});

import { checkRequiredLessons } from '../lib/validation.js';
test('vetëm admini (jo demo) cakton orët 1–60 të kandidatit', () => {
  assert.equal(checkRequiredLessons({ id: 1, role: 'admin' }, 15).value, 15);
  assert.equal(checkRequiredLessons({ id: 1, role: 'instruktor' }, 15).httpStatus, 403);
  assert.equal(checkRequiredLessons({ id: 1, role: 'admin', is_demo: true }, 15).httpStatus, 403);
  assert.equal(checkRequiredLessons({ id: 1, role: 'admin' }, 0).httpStatus, 400);
  assert.equal(checkRequiredLessons({ id: 1, role: 'admin' }, 99).httpStatus, 400);
});

import { demoAllowed, demoBlockedReason } from '../lib/demo.js';
test('demo lejohet vetëm me DEMO_MODE + databazë demo, jo në produksion pa leje', () => {
  const ok = { DEMO_MODE: 'true', DATABASE_IS_DEMO: 'true' };
  assert.equal(demoAllowed(ok), true);
  assert.equal(demoAllowed({ DEMO_MODE: 'true' }), false, 'pa flamurin e databazës demo');
  assert.equal(demoAllowed({ DATABASE_IS_DEMO: 'true' }), false, 'pa DEMO_MODE');
  assert.equal(demoAllowed({ ...ok, VERCEL_ENV: 'production' }), false, 'produksioni pa leje');
  assert.equal(demoAllowed({ ...ok, VERCEL_ENV: 'production', ALLOW_DEMO_IN_PRODUCTION: 'true' }), true);
  assert.equal(demoAllowed({ ...ok, VERCEL_ENV: 'preview' }), true);
  assert.equal(demoAllowed({}), false);
  assert.equal(demoBlockedReason({}), null);
  assert.match(demoBlockedReason({ DEMO_MODE: 'true' }), /DATABASE_IS_DEMO/);
});

// ---------- 5B-2: rregullat e statusit ----------
const fut = (status) => ({ status, candidate_id: 10, instructor_id: 1, starts_at: '2026-12-05T09:00:00Z' });
const started = (status) => ({ ...fut(status), starts_at: '2026-12-01T09:30:00Z' });
test('K2: kalimet e lejuara para fillimit', () => {
  assert.equal(checkBookingAction(fut('ne_pritje'), 'konfirmo', instruktorA, NOW).newStatus, 'konfirmuar');
  assert.equal(checkBookingAction(fut('ne_pritje'), 'refuzo', instruktorA, NOW).newStatus, 'refuzuar');
  assert.equal(checkBookingAction(fut('ne_pritje'), 'anulo', kandidat, NOW).newStatus, 'anuluar');
  assert.equal(checkBookingAction(fut('konfirmuar'), 'anulo', kandidat, NOW).newStatus, 'anuluar');
});
test('K2: asgjë nuk ndryshon pasi ora ka filluar', () => {
  assert.equal(checkBookingAction(started('konfirmuar'), 'anulo', kandidat, new Date('2026-12-01T10:00:00Z')).httpStatus, 409);
  assert.equal(checkBookingAction(started('ne_pritje'), 'konfirmo', instruktorA, new Date('2026-12-01T10:00:00Z')).httpStatus, 409);
  assert.equal(checkBookingAction(started('ne_pritje'), 'refuzo', instruktorA, new Date('2026-12-01T10:00:00Z')).httpStatus, 409);
});
test('K2: statuset përfundimtare nuk ndryshojnë', () => {
  for (const st of ['perfunduar', 'anuluar', 'refuzuar']) {
    assert.equal(checkBookingAction(fut(st), 'anulo', kandidat, NOW).httpStatus, 409, st);
    assert.equal(checkBookingAction(fut(st), 'konfirmo', instruktorA, NOW).httpStatus, 409, st);
  }
  assert.match(checkBookingAction(fut('perfunduar'), 'anulo', kandidat, NOW).error, /raport/);
});
test('K2: konfirmimi i një ore të konfirmuar refuzohet; pronësia kontrollohet para statusit', () => {
  assert.equal(checkBookingAction(fut('konfirmuar'), 'konfirmo', instruktorA, NOW).httpStatus, 409);
  assert.equal(checkBookingAction(fut('perfunduar'), 'anulo', tjeterKandidat, NOW).httpStatus, 403);
});

// ---------- 5B-4: rate limiting ----------
import { windowStart, isAllowed, retryAfterSeconds, clientIpFrom, LIMITS } from '../lib/ratelimitCore.js';
test('K1: dritarja kohore dhe vendimi', () => {
  const t = new Date('2026-12-01T10:07:30Z');
  assert.equal(windowStart(t, 900).toISOString(), '2026-12-01T10:00:00.000Z');
  assert.equal(retryAfterSeconds(t, 900), 450);
  assert.equal(isAllowed(5, LIMITS['login-email'].max), true);
  assert.equal(isAllowed(6, LIMITS['login-email'].max), false);
});
test('K1: IP-ja besohet vetëm në Vercel; jashtë saj header-i injorohet', () => {
  const h = new Map([['x-forwarded-for', '203.0.113.7, 10.0.0.1']]);
  assert.equal(clientIpFrom(h, { VERCEL: '1' }), '203.0.113.7');
  assert.equal(clientIpFrom(h, {}), 'local', 'header i falsifikuar lokalisht nuk përdoret');
  assert.equal(clientIpFrom(new Map(), { VERCEL: '1' }), 'unknown');
});

// ---------- 5B-5: mbrojtja e roleve ----------
test('L3: instruktori me orë të planifikuara nuk bëhet kandidat; admini i fundit mbetet', () => {
  const admin = { id: 1, role: 'admin' };
  assert.equal(checkRoleChange(admin, 2, 'kandidat', { targetRole: 'instruktor', hasFutureSlots: true }).httpStatus, 409);
  assert.equal(checkRoleChange(admin, 2, 'kandidat', { targetRole: 'instruktor', hasFutureSlots: false }).ok, true);
  assert.equal(checkRoleChange(admin, 2, 'admin', { targetRole: 'instruktor', hasFutureSlots: true }).ok, true, 'ngritja në admin lejohet');
  assert.equal(checkRoleChange(admin, 2, 'instruktor', { targetRole: 'admin', adminCount: 1 }).httpStatus, 409);
  assert.equal(checkRoleChange(admin, 2, 'instruktor', { targetRole: 'admin', adminCount: 2 }).ok, true);
  assert.equal(checkRoleChange(admin, 2, 'instruktor', { targetRole: 'instruktor' }).httpStatus, 409, 'roli i njëjtë');
});

// ---------- Ftesat për instruktorët ----------
import { checkInviteCreate, inviteStatus } from '../lib/validation.js';
import { newInviteToken, hashInviteToken } from '../lib/invites.js';

test('Ftesa: vetëm admini jo-demo krijon, email-i normalizohet', () => {
  assert.equal(checkInviteCreate({ role: 'instruktor' }, 'a@b.com').httpStatus, 403);
  assert.equal(checkInviteCreate({ role: 'admin', is_demo: true }, 'a@b.com').httpStatus, 403);
  assert.equal(checkInviteCreate({ role: 'admin' }, 'jo-email').httpStatus, 400);
  assert.deepEqual(checkInviteCreate({ role: 'admin' }, '  Arben@Mail.COM ').value, 'arben@mail.com');
});

test('Ftesa: gjendjet aktive / përdorur / anuluar / skaduar', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const future = '2026-12-08T10:00:00Z';
  assert.equal(inviteStatus(undefined, now), 'e_panjohur');
  assert.equal(inviteStatus({ expires_at: future }, now), 'aktive');
  assert.equal(inviteStatus({ expires_at: future, used_at: now }, now), 'perdorur');
  assert.equal(inviteStatus({ expires_at: future, revoked_at: now }, now), 'anuluar');
  assert.equal(inviteStatus({ expires_at: '2026-12-01T09:59:59Z' }, now), 'skaduar');
});

test('Ftesa: token-i është i rastësishëm dhe ruhet vetëm si hash', () => {
  const a = newInviteToken(), b = newInviteToken();
  assert.notEqual(a, b);
  assert.ok(a.length >= 43);
  assert.match(hashInviteToken(a), /^[0-9a-f]{64}$/);
  assert.notEqual(hashInviteToken(a), a);
});

// ---------- Njoftimet e instruktorit ----------
import { findNewRequests } from '../lib/notify.js';

test('Instruktori njoftohet vetëm për kërkesat e reja në pritje', () => {
  const old = [{ id: 1, status: 'ne_pritje' }];
  const next = [{ id: 1, status: 'ne_pritje' }, { id: 2, status: 'ne_pritje' }, { id: 3, status: 'anuluar' }];
  assert.deepEqual(findNewRequests(old, next).map((b) => b.id), [2]);
  assert.deepEqual(findNewRequests(null, next), [], 'ngarkimi i parë nuk njofton');
});

// ---------- Instruktori kryesor (migrimi 010) ----------
import { parseInstructorChoice, checkPrimaryInstructor } from '../lib/validation.js';

test('Instruktori kryesor: zgjedhja në regjistrim (bosh = pa instruktor)', () => {
  assert.deepEqual(parseInstructorChoice(''), { ok: true, value: null });
  assert.deepEqual(parseInstructorChoice(null), { ok: true, value: null });
  assert.deepEqual(parseInstructorChoice('7'), { ok: true, value: 7 });
  assert.equal(parseInstructorChoice('-1').ok, false);
  assert.equal(parseInstructorChoice('abc').ok, false);
});

test('Instruktori kryesor: vetëm admini jo-demo e ndryshon', () => {
  assert.equal(checkPrimaryInstructor({ role: 'instruktor' }, 3).httpStatus, 403);
  assert.equal(checkPrimaryInstructor({ role: 'kandidat' }, 3).httpStatus, 403);
  assert.equal(checkPrimaryInstructor({ role: 'admin', is_demo: true }, 3).httpStatus, 403);
  assert.equal(checkPrimaryInstructor({ role: 'admin' }, 'x').httpStatus, 400);
  assert.deepEqual(checkPrimaryInstructor({ role: 'admin' }, 3), { ok: true, value: 3 });
  assert.deepEqual(checkPrimaryInstructor({ role: 'admin' }, null), { ok: true, value: null });
});

import { lessonDay } from '../lib/validation.js';

test('1 orë në ditë: data llogaritet sipas orës së Kosovës', () => {
  // 23:30 në Kosovë (dimër, UTC+1) = 22:30 UTC, ende e njëjta ditë
  assert.equal(lessonDay('2026-12-11T22:30:00Z'), '2026-12-11');
  // 00:30 në Kosovë = 23:30 UTC e ditës para, por llogaritet dita e re
  assert.equal(lessonDay('2026-12-11T23:30:00Z'), '2026-12-12');
  // Verë (UTC+2)
  assert.equal(lessonDay('2026-07-01T22:30:00Z'), '2026-07-02');
  assert.equal(lessonDay('jo-datë'), null);
});
