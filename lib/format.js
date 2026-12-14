// @ts-check
// Formatimi i datave në shqip, sipas orës së Kosovës.
// (Intl në Node shpesh nuk ka 'sq-AL', prandaj emrat i mbajmë vetë.)
const TZ = 'Europe/Belgrade';
const DAYS = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë'];
const MONTHS = ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'korr', 'gush', 'sht', 'tet', 'nën', 'dhj'];
const MONTHS_LONG = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/**
 * @param {string | number | Date} value
 */
function parts(value) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(value)).map((x) => [x.type, x.value]));
  const y = Number(p.year), m = Number(p.month), d = Number(p.day);
  return { y, m, d, hh: p.hour, mm: p.minute, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/**
 * @param {string | number | Date} value
 * @returns {string}
 */
export function dayKey(value) {
  const { y, m, d } = parts(value);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/**
 * @param {string | number | Date} value
 * @returns {string}
 */
export function formatTime(value) {
  const { hh, mm } = parts(value);
  return `${hh}:${mm}`;
}

/**
 * @param {string | number | Date} value
 * @param {number} minutes
 * @returns {string}
 */
export function formatEndTime(value, minutes) {
  return formatTime(new Date(new Date(value).getTime() + minutes * 60000));
}

/**
 * @param {string | number | Date} value
 * @returns {string}
 */
export function formatDate(value) {
  const { d, m, weekday } = parts(value);
  return `${DAYS[weekday]}, ${d} ${MONTHS[m - 1]}`;
}

/**
 * @param {string | number | Date} value
 * @returns {string}
 */
export function formatLongDate(value) {
  const { d, m, weekday } = parts(value);
  return `${DAYS[weekday]}, ${d} ${MONTHS_LONG[m - 1]}`;
}

/**
 * "Sot", "Nesër" ose "E martë, 1 dhj"
 * @param {string | number | Date} value
 * @param {Date} [now]
 * @returns {string}
 */
export function formatDayLabel(value, now = new Date()) {
  const key = dayKey(value);
  if (key === dayKey(now)) return 'Sot';
  if (key === dayKey(now.getTime() + 86400000)) return 'Nesër';
  return formatDate(value);
}

/**
 * @param {string | number | Date} value
 * @returns {string}
 */
export function formatDateTime(value) {
  return `${formatDayLabel(value)}, ${formatTime(value)}`;
}

export function greeting(now = new Date()) {
  const h = Number(parts(now).hh);
  if (h < 12) return 'Mirëmëngjes';
  if (h < 18) return 'Mirëdita';
  return 'Mirëmbrëma';
}
