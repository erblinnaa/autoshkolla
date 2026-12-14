// @ts-check
// Kur lejohen llogaritë demo?
// Të tri kushtet duhet të plotësohen, që demo të mos aktivizohet gabimisht mbi të dhëna reale:
//   1) DEMO_MODE=true
//   2) DATABASE_IS_DEMO=true  (DATABASE_URL tregon degën "demo" në Neon, jo databazën reale)
//   3) jo në produksionin e Vercel, përveç me ALLOW_DEMO_IN_PRODUCTION=true (p.sh. ditën e prezantimit)
export function demoAllowed(env = process.env) {
  if (env.DEMO_MODE !== 'true') return false;
  if (env.DATABASE_IS_DEMO !== 'true') return false;
  if (env.VERCEL_ENV === 'production' && env.ALLOW_DEMO_IN_PRODUCTION !== 'true') return false;
  return true;
}

/** Arsyeja pse demo nuk u aktivizua (për log, pa vlera sekrete). */
export function demoBlockedReason(env = process.env) {
  if (env.DEMO_MODE !== 'true') return null;
  if (env.DATABASE_IS_DEMO !== 'true') return 'DEMO_MODE=true por DATABASE_IS_DEMO nuk është true – demo u çaktivizua.';
  if (env.VERCEL_ENV === 'production' && env.ALLOW_DEMO_IN_PRODUCTION !== 'true') return 'Demo në produksion kërkon ALLOW_DEMO_IN_PRODUCTION=true – demo u çaktivizua.';
  return null;
}
