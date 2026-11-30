// Shenjat e trafikut të vizatuara në SVG (forma standarde evropiane).
const RED = '#c8102e', BLUE = '#1f4fa3', YELLOW = '#f6c400';

const warn = (inner) => (
  <>
    <path d="M50 8 94 86H6z" fill="#fff" stroke={RED} strokeWidth="8" strokeLinejoin="round" />
    {inner}
  </>
);
const ban = (inner, fill = '#fff') => (
  <>
    <circle cx="50" cy="50" r="42" fill={fill} stroke={RED} strokeWidth="9" />
    {inner}
  </>
);
const order = (inner) => (
  <>
    <circle cx="50" cy="50" r="46" fill={BLUE} />
    {inner}
  </>
);
const info = (inner) => (
  <>
    <rect x="6" y="6" width="88" height="88" rx="8" fill={BLUE} />
    {inner}
  </>
);
const person = 'M50 38a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm-6 4h12l4 14-4 1-3-8v9l5 14h-5l-5-12-5 12h-5l5-14v-9l-3 8-4-1z';

const SIGNS = {
  rrezik: warn(<><rect x="46" y="36" width="8" height="28" rx="2" /><circle cx="50" cy="73" r="4.5" /></>),
  kthese: warn(<path d="M42 76V58c0-8 12-8 12-16V36m-7 6 7-8 7 8" fill="none" stroke="#000" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />),
  semafor: warn(<><rect x="41" y="34" width="18" height="44" rx="4" /><circle cx="50" cy="42" r="4.5" fill={RED} /><circle cx="50" cy="56" r="4.5" fill={YELLOW} /><circle cx="50" cy="70" r="4.5" fill="#1a9b4b" /></>),
  kryqezim: warn(<path d="M50 36v42M34 60h32" stroke="#000" strokeWidth="7" strokeLinecap="round" />),
  kembesore: warn(<path d={person} transform="translate(0 6)" />),
  'jep-perparesi': <path d="M50 92 6 14h88z" fill="#fff" stroke={RED} strokeWidth="8" strokeLinejoin="round" />,
  stop: (
    <>
      <path d="M31 4h38l27 27v38L69 96H31L4 69V31z" fill={RED} />
      <path d="M33 9h34l24 24v34L67 91H33L9 67V33z" fill="none" stroke="#fff" strokeWidth="2.5" />
      <text x="50" y="59" textAnchor="middle" fontSize="25" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">STOP</text>
    </>
  ),
  'ndalim-hyrje': <><circle cx="50" cy="50" r="46" fill={RED} /><rect x="18" y="42" width="64" height="16" rx="2" fill="#fff" /></>,
  'shpejtesi-50': ban(<text x="50" y="62" textAnchor="middle" fontSize="34" fontWeight="800" fontFamily="Arial, sans-serif">50</text>),
  'ndalim-parkimi': ban(<path d="M22 22 78 78" stroke={RED} strokeWidth="9" />, BLUE),
  'ndalim-qendrimi': ban(<path d="M22 22 78 78M78 22 22 78" stroke={RED} strokeWidth="9" />, BLUE),
  'ndalim-majtas': ban(<><path d="M60 76V44H34m10-10-10 10 10 10" fill="none" stroke="#000" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><path d="M22 22 78 78" stroke={RED} strokeWidth="8" /></>),
  'drejt-djathtas': order(<path d="M28 50h40m-14-15 15 15-15 15" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />),
  rrethrrotullim: order(<g fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"><path d="M50 26a24 24 0 0 1 21 12m0 0 1-10m-1 10-10-1" /><path d="M71 62a24 24 0 0 1-21 12m0 0 9 5m-9-5 5-9" /><path d="M29 62a24 24 0 0 1 0-24m0 0-8 6m8-6 5 9" /></g>),
  'rruge-perparesi': <><rect x="17" y="17" width="66" height="66" fill="#fff" stroke="#333" strokeWidth="1.5" transform="rotate(45 50 50)" /><rect x="27" y="27" width="46" height="46" fill={YELLOW} transform="rotate(45 50 50)" /></>,
  parking: info(<text x="50" y="72" textAnchor="middle" fontSize="60" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">P</text>),
  'vendkalim': info(<><path d="M50 16 86 80H14z" fill="#fff" /><path d={person} transform="translate(0 10) scale(1)" /><path d="M30 78h40" stroke="#000" strokeWidth="3" strokeDasharray="5 3" /></>),
};

export const SIGN_NAMES = Object.keys(SIGNS);

export default function Sign({ code, size = 72, title }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={title || code}>
      {SIGNS[code]}
    </svg>
  );
}
