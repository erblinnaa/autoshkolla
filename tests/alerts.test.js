import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffAlerts, pendingCount, unassignedCount } from '../lib/notify.js';

const b = (id, status) => ({ id, status, starts_at: '2030-01-10T08:00:00Z' });

test('njoftimet live: ngarkimi i parë vetëm ruan gjendjen, pa njoftime', () => {
  const r = diffAlerts('instruktor', null, [b(1, 'ne_pritje')]);
  assert.equal(r.alerts.length, 0);
  assert.deepEqual(r.known, { 1: 'ne_pritje|0|0|0' });
});

test('njoftimet live: instruktori njoftohet vetëm një herë për kërkesë të re', () => {
  const first = diffAlerts('instruktor', { 1: 'konfirmuar' }, [b(1, 'konfirmuar'), b(2, 'ne_pritje')]);
  assert.deepEqual(first.alerts.map((a) => [a.kind, a.booking.id]), [['request', 2]]);
  const again = diffAlerts('instruktor', first.known, [b(1, 'konfirmuar'), b(2, 'ne_pritje')]);
  assert.equal(again.alerts.length, 0);
});

test('njoftimet live: kandidati njoftohet kur ora konfirmohet ose refuzohet, jo kur anulon vetë', () => {
  const known = { 1: 'ne_pritje', 2: 'ne_pritje', 3: 'ne_pritje' };
  const r = diffAlerts('kandidat', known, [b(1, 'konfirmuar'), b(2, 'refuzuar'), b(3, 'anuluar')]);
  assert.deepEqual(r.alerts.map((a) => a.kind), ['konfirmuar', 'refuzuar']);
});

test('njoftimet live: instruktori njoftohet kur kandidati anulon një orë në pritje ose të konfirmuar', () => {
  const known = { 1: 'ne_pritje', 2: 'konfirmuar', 3: 'refuzuar' };
  const r = diffAlerts('instruktor', known, [b(1, 'anuluar'), b(2, 'anuluar'), b(3, 'refuzuar')]);
  assert.deepEqual(r.alerts.map((a) => [a.kind, a.booking.id]), [['cancelled', 1], ['cancelled', 2]]);
});

test('pika e kuqe: numëron vetëm kërkesat në pritje', () => {
  assert.equal(pendingCount([b(1, 'ne_pritje'), b(2, 'konfirmuar'), b(3, 'ne_pritje')]), 2);
  assert.equal(pendingCount(null), 0);
});

const at = (id, status, startsAt, extra = {}) => ({ id, status, starts_at: startsAt, duration_min: 45, ...extra });
const NOW = Date.parse('2030-01-10T08:00:00Z');

test('njoftimet live: kandidati njoftohet kur instruktori shkruan raportin', () => {
  const known = { 1: 'perfunduar|0|0|0' };
  const r = diffAlerts('kandidat', known, [at(1, 'perfunduar', '2030-01-09T08:00:00Z', { rating: 4 })], NOW);
  assert.deepEqual(r.alerts.map((a) => a.kind), ['report']);
});

test('njoftimet live: kujtesa 60 min para orës del vetëm një herë', () => {
  const list = [at(1, 'konfirmuar', '2030-01-10T08:45:00Z', { candidate_name: 'B', has_report: false })];
  const first = diffAlerts('instruktor', { 1: 'konfirmuar' }, list, NOW);
  assert.deepEqual(first.alerts.map((a) => a.kind), ['reminder']);
  assert.equal(diffAlerts('instruktor', first.known, list, NOW).alerts.length, 0);
  // ora që fillon pas 2 orësh nuk njofton ende
  assert.equal(diffAlerts('kandidat', { 2: 'konfirmuar' }, [at(2, 'konfirmuar', '2030-01-10T10:00:00Z')], NOW).alerts.length, 0);
});

test('njoftimet live: instruktori kujtohet ta shkruajë raportin pasi ora mbaron', () => {
  const list = [at(1, 'konfirmuar', '2030-01-10T07:00:00Z', { candidate_name: 'B', has_report: false })];
  const r = diffAlerts('instruktor', { 1: 'konfirmuar' }, list, NOW);
  assert.deepEqual(r.alerts.map((a) => a.kind), ['reportDue']);
  assert.equal(diffAlerts('instruktor', r.known, list, NOW).alerts.length, 0);
  assert.equal(pendingCount(list, NOW), 1);
  assert.equal(pendingCount([{ ...list[0], has_report: true }], NOW), 0);
});

const u = (id, role, primary = null) => ({ id, name: `P${id}`, role, primary_instructor_id: primary });

test('njoftimet e adminit: kandidat i ri dhe instruktor i ri, secili vetëm një herë', () => {
  const first = diffAlerts('admin', null, [u(1, 'kandidat', 9)]);
  assert.equal(first.alerts.length, 0);
  const list = [u(1, 'instruktor'), u(2, 'kandidat'), u(3, 'instruktor')];
  const r = diffAlerts('admin', first.known, list);
  assert.deepEqual(r.alerts.map((a) => [a.kind, a.user.id]), [['newInstructor', 1], ['newCandidate', 2], ['newInstructor', 3]]);
  assert.equal(diffAlerts('admin', r.known, list).alerts.length, 0);
});

test('pika e kuqe e adminit: kandidatët pa instruktor kryesor', () => {
  assert.equal(unassignedCount([u(1, 'kandidat'), u(2, 'kandidat', 5), u(3, 'instruktor')]), 1);
  assert.equal(unassignedCount(null), 0);
});

