// Test integrimi për zinxhirin e migrimeve (002–012).
// Krijon dy databaza të përkohshme në të njëjtin Postgres të testit:
//   A) schema.sql            – instalimi i ri
//   B) base_v1.sql + migrations/002…012 me radhë – rruga e databazave ekzistuese (si Neon)
// dhe kontrollon që të dyja dalin me të njëjtën strukturë: kolona, kufizime, indekse,
// trigger-a dhe funksione. Ekzekutohet vetëm me TEST_DATABASE_URL (CI). MOS e drejto kurrë te Neon.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readdirSync } from 'node:fs';

const run = promisify(execFile);
const DB = process.env.TEST_DATABASE_URL;
const skip = DB ? false : 'TEST_DATABASE_URL mungon (testet e databazës ekzekutohen në CI)';
const root = new URL('../', import.meta.url);
const path = (p) => new URL(p, root).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const suffix = `${process.pid}_${Date.now()}`;
const FRESH = `mig_skema_${suffix}`;
const CHAIN = `mig_zinxhir_${suffix}`;
/** URL e së njëjtës lidhje, por për databazën `name`. */
function urlFor(name) {
  const u = new URL(DB);
  u.pathname = `/${name}`;
  return u.toString();
}
const psql = (url, ...args) => run('psql', [url, '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', ...args]);

// Struktura e databazës si rreshta teksti të renditur (pa varur nga radha e krijimit).
const SNAPSHOT = `
  SELECT 'kolonë ' || table_name || '.' || column_name || ' ' || data_type || ' null=' || is_nullable
         || ' default=' || coalesce(column_default, '-')
    FROM information_schema.columns WHERE table_schema = 'public'
  UNION ALL
  SELECT 'kufizim ' || c.conrelid::regclass || ' ' || pg_get_constraintdef(c.oid)
    FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public'
  UNION ALL
  SELECT 'indeks ' || indexdef FROM pg_indexes WHERE schemaname = 'public'
  UNION ALL
  SELECT 'trigger ' || pg_get_triggerdef(t.oid) FROM pg_trigger t
    JOIN pg_class r ON r.oid = t.tgrelid JOIN pg_namespace n ON n.oid = r.relnamespace
    WHERE n.nspname = 'public' AND NOT t.tgisinternal
  UNION ALL
  SELECT 'funksion ' || p.proname || ' md5=' || md5(regexp_replace(p.prosrc, '\\s+', ' ', 'g'))
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
  UNION ALL
  SELECT 'zgjerim ' || extname FROM pg_extension WHERE extname <> 'plpgsql'
  ORDER BY 1`;

const snapshot = async (url) => (await psql(url, '-c', SNAPSHOT)).stdout.trim().split('\n');

// Dallimi i vetëm i njohur, që e gjeti ky test: migrimi 002 e riemërtoi kolonën github_id në auth_id,
// por indeksi unik mbajti emrin e vjetër. Sjellja është e njëjtë (unik mbi auth_id); ndryshon vetëm emri.
// Mund të njëtrajtësohet me një migrim të ri (RENAME CONSTRAINT) pas Demo Day.
const KNOWN_DRIFT = [['users_github_id_key', 'users_auth_id_key']];
const normalize = (lines) => lines.map((l) => KNOWN_DRIFT.reduce((acc, [from, to]) => acc.replaceAll(from, to), l));

after(async () => {
  if (!DB) return;
  for (const name of [FRESH, CHAIN]) await psql(DB, '-c', `DROP DATABASE IF EXISTS ${name}`).catch(() => {});
});

test('migrimet: zinxhiri 002–012 mbi bazën e vjetër jep të njëjtën strukturë si schema.sql', { skip }, async () => {
  await psql(DB, '-c', `CREATE DATABASE ${FRESH}`);
  await psql(DB, '-c', `CREATE DATABASE ${CHAIN}`);

  await psql(urlFor(FRESH), '-f', path('schema.sql'));

  await psql(urlFor(CHAIN), '-f', path('tests/migrations/base_v1.sql'));
  const files = readdirSync(path('migrations')).filter((f) => /^\d{3}_.*\.sql$/.test(f)).sort();
  assert.deepEqual(files.map((f) => f.slice(0, 3)), ['002', '003', '004', '005', '006', '007', '008', '009', '010', '011', '012']);
  for (const f of files) {
    await psql(urlFor(CHAIN), '-f', path(`migrations/${f}`)).catch((err) => {
      assert.fail(`Migrimi ${f} dështoi:\n${err.stderr}`);
    });
  }

  const [fresh, chain] = await Promise.all([snapshot(urlFor(FRESH)), snapshot(urlFor(CHAIN)).then(normalize)]);
  assert.ok(fresh.length > 50, `struktura duket bosh (${fresh.length} rreshta)`);
  const onlyFresh = fresh.filter((l) => !chain.includes(l));
  const onlyChain = chain.filter((l) => !fresh.includes(l));
  assert.deepEqual({ vetemNeSchema: onlyFresh, vetemPasMigrimeve: onlyChain }, { vetemNeSchema: [], vetemPasMigrimeve: [] });
});

test('migrimet: të dhënat ekzistuese ruhen dhe përshtaten (demo-, ends_at, orët e kërkuara)', { skip }, async () => {
  const q = async (sql) => (await psql(urlFor(CHAIN), '-c', sql)).stdout.trim();
  // 002: formati i vjetër "demo-" kthehet në "demo:"
  assert.equal(await q(`SELECT string_agg(auth_id, ',' ORDER BY id) FROM users`), 'demo:instruktor-1,demo:kandidat-1');
  // 003: ora ekzistuese merr ora e mbarimit nga kohëzgjatja
  assert.equal(await q(`SELECT ends_at - starts_at = interval '45 minutes' FROM lesson_slots WHERE id = 1`), 't');
  // 005: kandidati ekzistues merr 20 orë si vlerë fillestare
  assert.equal(await q(`SELECT required_lessons FROM users WHERE id = 2`), '20');
  // Rezervimi ekzistues mbetet aktiv dhe rregullat e reja zbatohen mbi të (011: 1 orë në ditë)
  assert.equal(await q(`SELECT status FROM bookings WHERE id = 1`), 'konfirmuar');
});
