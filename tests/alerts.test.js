import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffAlerts, pendingCount } from '../lib/notify.js';

const b = (id, status) => ({ id, status, starts_at: '2030-01-10T08:00:00Z' });

test('njoftimet live: ngarkimi i parë vetëm ruan gjendjen, pa njoftime', () => {
  const r = diffAlerts('instruktor', null, [b(1, 'ne_pritje')]);
  assert.equal(r.alerts.length, 0);
  assert.deepEqual(r.known, { 1: 'ne_pritje' });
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

test('pika e kuqe: numëron vetëm kërkesat në pritje', () => {
  assert.equal(pendingCount([b(1, 'ne_pritje'), b(2, 'konfirmuar'), b(3, 'ne_pritje')]), 2);
  assert.equal(pendingCount(null), 0);
});
