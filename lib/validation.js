// @ts-check
// Logjika e pastër e validimit dhe autorizimit (pa databazë),
// që të mund të testohet me `npm test`.

/**
 * Tipet kryesore (JSDoc), që `npm run typecheck` t'i kontrollojë pa e ndryshuar kodin.
 * @typedef {{ id: number, role: string, is_demo?: boolean }} User
 * @typedef {{ ok: false, httpStatus: number, error: string }} Denied
 * @typedef {{ ok: false, httpStatus: number, errors: string[] }} DeniedList
 * @typedef {{ status: string, candidate_id?: number, instructor_id: number, starts_at: string | Date }} BookingRef
 * @typedef {{ instructor_id: number, starts_at: string | Date }} SlotRef
 * @typedef {{ used_at?: string | Date | null, revoked_at?: string | Date | null, expires_at: string | Date }} InviteRef
 */
export const ACTIVE_STATUSES = ['ne_pritje', 'konfirmuar'];
export const MAX_ACTIVE_BOOKINGS = 3;
export const CATEGORIES = ['A', 'B', 'C', 'D'];

export const STATUS_LABELS = {
  ne_pritje: 'Në pritje',
  konfirmuar: 'Konfirmuar',
  refuzuar: 'Refuzuar',
  anuluar: 'Anuluar',
  perfunduar: 'Përfunduar',
};

export const FINAL_STATUSES = ['refuzuar', 'anuluar', 'perfunduar'];
// Gabimet e trigger-ave të databazës (migrimi 006)
export const STATUS_RULE_VIOLATION = 'P0003';
export const REPORT_RULE_VIOLATION = 'P0002';
export const MAX_BOOKINGS_VIOLATION = 'P0004'; // migrimi 007
export const ONE_PER_DAY_VIOLATION = 'P0006'; // migrimi 011
export const ONE_PER_DAY_MESSAGE = 'Ke tashmë një orë për këtë ditë. Mund të rezervosh vetëm një orë në ditë.';
export const LESSON_TIME_ZONE = 'Europe/Belgrade';

/**
 * Data e orës (YYYY-MM-DD) sipas orës së Kosovës, si në trigger-in e migrimit 011.
 * @param {string | number | Date} value
 * @returns {string | null}
 */
export function lessonDay(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: LESSON_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/**
 * Kthen numër të plotë pozitiv ose null.
 * @param {unknown} value
 * @returns {number | null}
 */
export function parseId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Validon të dhënat për një orë të re.
 * @param {Record<string, any> | null | undefined} input
 * @param {Date} [now]
 * @returns {{ ok: false, errors: string[] } | { ok: true, value: { startsAt: string, durationMin: number, category: string, meetingPoint: string, lat: number | null, lng: number | null } }}
 */
export function validateNewSlot(input, now = new Date()) {
  const errors = [];
  const data = input ?? {};

  const startsAt = new Date(data.startsAt);
  if (!data.startsAt || Number.isNaN(startsAt.getTime())) {
    errors.push('Data dhe ora nuk janë të vlefshme.');
  } else if (startsAt <= now) {
    errors.push('Ora duhet të jetë në të ardhmen.');
  } else if (startsAt.getTime() - now.getTime() > 1000 * 60 * 60 * 24 * 90) {
    errors.push('Mund të krijosh orë vetëm deri në 90 ditë përpara.');
  }

  const durationMin = Number(data.durationMin ?? 45);
  if (!Number.isInteger(durationMin) || durationMin < 30 || durationMin > 120) {
    errors.push('Kohëzgjatja duhet të jetë 30–120 minuta.');
  }

  const category = String(data.category ?? 'B').toUpperCase();
  if (!CATEGORIES.includes(category)) {
    errors.push('Kategoria duhet të jetë A, B, C ose D.');
  }

  const meetingPoint = String(data.meetingPoint ?? '').trim();
  if (meetingPoint.length < 3 || meetingPoint.length > 120) {
    errors.push('Pika e takimit duhet të ketë 3–120 shkronja.');
  }

  const lat = data.lat === '' || data.lat == null ? null : Number(data.lat);
  const lng = data.lng === '' || data.lng == null ? null : Number(data.lng);
  if ((lat !== null && (Number.isNaN(lat) || lat < -90 || lat > 90)) ||
      (lng !== null && (Number.isNaN(lng) || lng < -180 || lng > 180))) {
    errors.push('Koordinatat nuk janë të vlefshme.');
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: { startsAt: startsAt.toISOString(), durationMin, category, meetingPoint, lat, lng },
  };
}

/**
 * A mund ta bëjë ky përdorues këtë veprim mbi këtë rezervim?
 * booking: { status, candidate_id, instructor_id, starts_at }
 * user:    { id, role }
 * Rregullat (të njëjta me trigger-in në databazë, migrimi 006):
 *   konfirmo / refuzo: instruktori i orës (ose admini), vetëm "ne_pritje", vetëm para fillimit
 *   anulo:             kandidati pronar, vetëm "ne_pritje"/"konfirmuar", vetëm para fillimit
 *   refuzuar / anuluar / perfunduar janë përfundimtare.
 * Kthen { ok: true, newStatus } ose { ok: false, httpStatus, error }.
 * @param {BookingRef | null | undefined} booking
 * @param {string} action
 * @param {User | null | undefined} user
 * @param {Date} [now]
 * @returns {Denied | { ok: true, newStatus: 'konfirmuar' | 'refuzuar' | 'anuluar' }}
 */
export function checkBookingAction(booking, action, user, now = new Date()) {
  if (!user) return { ok: false, httpStatus: 401, error: 'Duhet të hysh në llogari.' };
  if (!booking) return { ok: false, httpStatus: 404, error: 'Rezervimi nuk u gjet.' };
  if (!['konfirmo', 'refuzo', 'anulo'].includes(action)) return { ok: false, httpStatus: 400, error: 'Veprim i panjohur.' };

  const isStaff = user.id === booking.instructor_id || user.role === 'admin';
  if ((action === 'konfirmo' || action === 'refuzo') && !isStaff) {
    return { ok: false, httpStatus: 403, error: 'Vetëm instruktori i kësaj ore mund ta bëjë këtë.' };
  }
  if (action === 'anulo' && user.id !== booking.candidate_id) {
    return { ok: false, httpStatus: 403, error: 'Mund të anulosh vetëm rezervimin tënd.' };
  }

  if (FINAL_STATUSES.includes(booking.status)) {
    return { ok: false, httpStatus: 409, error: booking.status === 'perfunduar' ? 'Ora është përfunduar dhe ka raport.' : 'Ky rezervim nuk është më aktiv.' };
  }
  if (booking.starts_at && new Date(booking.starts_at) <= now) {
    return { ok: false, httpStatus: 409, error: 'Ora ka filluar; rezervimi nuk mund të ndryshohet më.' };
  }
  if ((action === 'konfirmo' || action === 'refuzo') && booking.status !== 'ne_pritje') {
    return { ok: false, httpStatus: 409, error: 'Ky rezervim nuk është më në pritje.' };
  }

  const newStatus = /** @type {const} */ ({ konfirmo: 'konfirmuar', refuzo: 'refuzuar', anulo: 'anuluar' })[/** @type {'konfirmo' | 'refuzo' | 'anulo'} */ (action)];
  return { ok: true, newStatus };
}

export const ROLES = ['kandidat', 'instruktor', 'admin'];

/**
 * Admini ndryshon rolin e një përdoruesi.
 * ctx: { targetRole, hasFutureSlots, adminCount } – gjendja aktuale nga databaza.
 * Garancia përfundimtare (edhe me dy adminë njëkohësisht) është UPDATE-i i kushtëzuar
 * në API, i serializuar me një bllokim transaksioni.
 * @param {User | null | undefined} actor
 * @param {number} targetId
 * @param {string} role
 * @param {{ targetRole?: string, hasFutureSlots?: boolean, adminCount?: number }} [ctx]
 * @returns {Denied | { ok: true }}
 */
export function checkRoleChange(actor, targetId, role, ctx = {}) {
  if (!actor || actor.role !== 'admin') return { ok: false, httpStatus: 403, error: 'Vetëm administratori ndryshon rolet.' };
  if (actor.is_demo) return { ok: false, httpStatus: 403, error: 'Llogaria demo nuk mund të ndryshojë rolet.' };
  if (!ROLES.includes(role)) return { ok: false, httpStatus: 400, error: 'Rol i panjohur.' };
  if (actor.id === targetId) return { ok: false, httpStatus: 409, error: 'Nuk mund ta ndryshosh rolin tënd.' };
  if (ctx.targetRole === role) return { ok: false, httpStatus: 409, error: 'Përdoruesi e ka tashmë këtë rol.' };
  if (role === 'kandidat' && ctx.hasFutureSlots) {
    return { ok: false, httpStatus: 409, error: 'Ky përdorues ka orë të planifikuara. Fshiji ose prit të kalojnë para se ta bësh kandidat.' };
  }
  if (ctx.targetRole === 'admin' && role !== 'admin' && (ctx.adminCount ?? 0) <= 1) {
    return { ok: false, httpStatus: 409, error: 'Duhet të mbetet të paktën një administrator.' };
  }
  return { ok: true };
}

/**
 * Vlerë e sigurt për CSV (mbron edhe nga formula injection në Excel).
 * @param {unknown} value
 * @returns {string}
 */
export function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ---------- Orët e instruktorit dhe raportet (faza 3) ----------
export const OVERLAP_VIOLATION = '23P01';

export const SKILLS = {
  nisja: 'Nisja dhe ndalimi',
  marshet: 'Ndërrimi i marsheve',
  kryqezimet: 'Kryqëzimet dhe përparësia',
  rrethrrotullimi: 'Rrethrrotullimi',
  parkimi: 'Parkimi',
  'parkimi-paralel': 'Parkimi paralel',
  kthimi: 'Kthimi në vend',
  qyteti: 'Vozitja në qytet',
  'rruga-magjistrale': 'Rruga magjistrale',
  pasqyrat: 'Përdorimi i pasqyrave',
};

/**
 * Instruktori mund ta ndryshojë/fshijë vetëm orën e vet, të ardhshme dhe pa rezervim aktiv.
 * @param {SlotRef | null | undefined} slot
 * @param {User | null | undefined} user
 * @param {boolean} hasActiveBooking
 * @param {Date} [now]
 * @returns {Denied | { ok: true }}
 */
export function checkSlotChange(slot, user, hasActiveBooking, now = new Date()) {
  if (!user) return { ok: false, httpStatus: 401, error: 'Duhet të hysh në llogari.' };
  if (!slot) return { ok: false, httpStatus: 404, error: 'Ora nuk ekziston.' };
  if (slot.instructor_id !== user.id) return { ok: false, httpStatus: 403, error: 'Mund të ndryshosh vetëm orët e tua.' };
  if (new Date(slot.starts_at) <= now) return { ok: false, httpStatus: 409, error: 'Ora ka filluar ose ka kaluar.' };
  if (hasActiveBooking) return { ok: false, httpStatus: 409, error: 'Ora ka rezervim aktiv. Refuzo ose prit anulimin para ndryshimit.' };
  return { ok: true };
}

/**
 * Validon raportin e orës. booking: { status, instructor_id, starts_at }
 * @param {Record<string, any> | null | undefined} input
 * @param {BookingRef | null | undefined} booking
 * @param {User | null | undefined} user
 * @param {Date} [now]
 * @returns {DeniedList | { ok: true, value: { duration: number, rating: number, skills: string[], notes: string | null, toImprove: string | null } }}
 */
export function validateReport(input, booking, user, now = new Date()) {
  if (!user) return { ok: false, httpStatus: 401, errors: ['Duhet të hysh në llogari.'] };
  if (!booking) return { ok: false, httpStatus: 404, errors: ['Rezervimi nuk u gjet.'] };
  if (booking.instructor_id !== user.id) return { ok: false, httpStatus: 403, errors: ['Vetëm instruktori i kësaj ore e plotëson raportin.'] };
  if (booking.status !== 'konfirmuar') return { ok: false, httpStatus: 409, errors: ['Vetëm orët e konfirmuara mund të përfundohen.'] };
  if (new Date(booking.starts_at) > now) return { ok: false, httpStatus: 409, errors: ['Ora nuk ka filluar ende.'] };

  const d = input ?? {};
  const errors = [];
  const duration = Number(d.durationMin);
  if (!Number.isInteger(duration) || duration < 10 || duration > 180) errors.push('Kohëzgjatja duhet të jetë 10–180 minuta.');
  const rating = Number(d.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.push('Vlerësimi duhet të jetë 1–5.');
  const skills = Array.isArray(d.skills) ? [...new Set(d.skills)] : [];
  if (skills.some((s) => !(s in SKILLS))) errors.push('Aftësi e panjohur.');
  if (skills.length === 0) errors.push('Zgjidh të paktën një aftësi të praktikuar.');
  const notes = String(d.notes ?? '').trim();
  const toImprove = String(d.toImprove ?? '').trim();
  if (notes.length > 1000) errors.push('Shënimet: maksimum 1000 shkronja.');
  if (toImprove.length > 500) errors.push('Për përmirësim: maksimum 500 shkronja.');

  if (errors.length) return { ok: false, httpStatus: 400, errors };
  return { ok: true, value: { duration, rating, skills, notes: notes || null, toImprove: toImprove || null } };
}

// ---------- Regjistrimi me email ----------
/**
 * @param {unknown} email
 * @returns {string}
 */
export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

/**
 * @param {Record<string, any> | null | undefined} input
 * @returns {{ ok: false, errors: string[] } | { ok: true, value: { name: string, email: string, password: string } }}
 */
export function validateRegistration(input) {
  const d = input ?? {};
  const errors = [];
  const name = String(d.name ?? '').trim().replace(/\s+/g, ' ');
  const email = normalizeEmail(d.email);
  const password = String(d.password ?? '');
  if (name.length < 3 || name.length > 80) errors.push('Shkruaj emrin dhe mbiemrin.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) errors.push('Email-i nuk është i vlefshëm.');
  errors.push(...checkNewPassword(password));
  return errors.length ? { ok: false, errors } : { ok: true, value: { name, email, password } };
}

/**
 * Rregullat e fjalëkalimit (regjistrimi dhe rikthimi i fjalëkalimit).
 * @param {unknown} raw
 * @returns {string[]}
 */
export function checkNewPassword(raw) {
  const password = String(raw ?? '');
  const errors = [];
  if (password.length < 8) errors.push('Fjalëkalimi duhet të ketë të paktën 8 shenja.');
  if (password.length > 200) errors.push('Fjalëkalimi është shumë i gjatë.');
  if (password && !/[0-9]/.test(password)) errors.push('Fjalëkalimi duhet të ketë të paktën një numër.');
  return errors;
}

/**
 * Admini krijon ftesë për instruktor.
 * @param {User | null | undefined} actor
 * @param {unknown} rawEmail
 * @returns {Denied | { ok: true, value: string }}
 */
export function checkInviteCreate(actor, rawEmail) {
  if (!actor || actor.role !== 'admin') return { ok: false, httpStatus: 403, error: 'Vetëm administratori fton instruktorë.' };
  if (actor.is_demo) return { ok: false, httpStatus: 403, error: 'Llogaria demo nuk mund të dërgojë ftesa.' };
  const email = normalizeEmail(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return { ok: false, httpStatus: 400, error: 'Email-i nuk është i vlefshëm.' };
  return { ok: true, value: email };
}

/**
 * Gjendja e një ftese: aktive | perdorur | anuluar | skaduar | e_panjohur.
 * @param {InviteRef | null | undefined} invite
 * @param {Date} [now]
 * @returns {'aktive' | 'perdorur' | 'anuluar' | 'skaduar' | 'e_panjohur'}
 */
export function inviteStatus(invite, now = new Date()) {
  if (!invite) return 'e_panjohur';
  if (invite.used_at) return 'perdorur';
  if (invite.revoked_at) return 'anuluar';
  if (new Date(invite.expires_at) <= now) return 'skaduar';
  return 'aktive';
}

/** Admini cakton numrin e orëve praktike të kandidatit. */
/**
 * Instruktori kryesor nga formulari: bosh = "nuk e di ende" (null), përndryshe ID pozitive.
 * @param {unknown} raw
 * @returns {{ ok: true, value: number | null } | { ok: false, error: string }}
 */
export function parseInstructorChoice(raw) {
  if (raw === null || raw === undefined || raw === '' || raw === 'none') return { ok: true, value: null };
  const id = parseId(raw);
  return id ? { ok: true, value: id } : { ok: false, error: 'Instruktori i zgjedhur nuk është i vlefshëm.' };
}

/**
 * Admini cakton ose heq instruktorin kryesor të kandidatit.
 * @param {User | null | undefined} actor
 * @param {unknown} value
 * @returns {Denied | { ok: true, value: number | null }}
 */
export function checkPrimaryInstructor(actor, value) {
  if (!actor || actor.role !== 'admin') return { ok: false, httpStatus: 403, error: 'Vetëm administratori e cakton instruktorin.' };
  if (actor.is_demo) return { ok: false, httpStatus: 403, error: 'Llogaria demo nuk mund të bëjë ndryshime.' };
  const c = parseInstructorChoice(value);
  return c.ok ? { ok: true, value: c.value } : { ok: false, httpStatus: 400, error: c.error };
}

export const INSTRUCTOR_RULE_VIOLATION = 'P0005';

/**
 * @param {User | null | undefined} actor
 * @param {unknown} value
 * @returns {Denied | { ok: true, value: number }}
 */
export function checkRequiredLessons(actor, value) {
  if (!actor || actor.role !== 'admin') return { ok: false, httpStatus: 403, error: 'Vetëm administratori e cakton numrin e orëve.' };
  if (actor.is_demo) return { ok: false, httpStatus: 403, error: 'Llogaria demo nuk mund të bëjë ndryshime.' };
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 60) return { ok: false, httpStatus: 400, error: 'Numri i orëve duhet të jetë 1–60.' };
  return { ok: true, value: n };
}
