# 🚗 Autoshkolla – PWA për rezervimin e orëve të vozitjes

Projekti individual për lëndën **Programimi për Pajisje Mobile (2026/2027)**, AAB.
Autorja: **Erëblina Trnava**

Kandidatët rezervojnë orë vozitjeje pa thirrje telefonike, instruktori i konfirmon nga telefoni, dhe testet teorike ushtrohen edhe pa internet.

**Teknologjitë:** Next.js (App Router) · PostgreSQL në Neon · Auth.js me GitHub · PWA · Vercel

---

## Nisja (hap pas hapi)

### 1. Instalo paketat
```bash
npm install
```

### 2. Databaza në Neon
1. Krijo projekt në [neon.tech](https://neon.tech) (ose përmes Vercel → Storage → Neon).
2. Hap **SQL Editor**, ngjite të gjithë `schema.sql` dhe ekzekutoje.
3. Kopjo **Connection string**.

### 3. GitHub OAuth App
GitHub → Settings → Developer settings → OAuth Apps → **New OAuth App**
- Homepage URL: `http://localhost:3000`
- Callback URL: `http://localhost:3000/api/auth/callback/github`

### 4. Variablat e mjedisit
Kopjo `.env.example` si `.env.local` dhe plotësoje:
```bash
npx auth secret    # gjeneron AUTH_SECRET
```

### 5. Nise
```bash
npm run dev
```
Hape http://localhost:3000 dhe hyr me GitHub.

### 6. Bëhu instruktor (për testim)
Pas hyrjes së parë, në Neon SQL Editor:
```sql
SELECT id, github_id, name, role FROM users;
UPDATE users SET role = 'instruktor' WHERE github_id = 'ID-JOTE';
```
Për testin me dy ekrane: hyr me një llogari tjetër GitHub (p.sh. në dritare incognito), e cila mbetet `kandidat`.

### 7. Testet
```bash
npm test
```

### 8. Publikimi në Vercel
1. Ngarko projektin në GitHub.
2. Në Vercel → **Import Project** → shto variablat `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`.
3. Krijo një **OAuth App të dytë** në GitHub me callback-un `https://EMRI-YT.vercel.app/api/auth/callback/github`.

> Service worker aktivizohet vetëm në production (`npm run build && npm start` ose Vercel), jo në `npm run dev`.

---

## Çka përmban, sipas javëve të lëndës

| Java | Tema | Ku është në kod |
|---|---|---|
| 2 | PRD dhe MVP | `prd.md` |
| 3 | Komponentët dhe App Router | `app/oraret/page.js`, `app/oraret/[id]/page.js`, `components/` |
| 4 | Neon dhe leximet në server | `schema.sql`, `lib/db.js`, `lib/queries.js` |
| 5 | Autentifikimi dhe autorizimi | `auth.js`, `lib/user.js`, `lib/validation.js → checkBookingAction` |
| 6 | PWA dhe offline | `public/sw.js`, `public/manifest.webmanifest`, cache në `MyBookings.js` |
| 8 | Device APIs | `components/Distance.js` (Geolocation me leje) |
| 9 | UI optimiste + rollback | `components/SlotList.js → toggleFavorite` |
| 10 | Kohë reale (polling 5 s) | `SlotList.js`, `MyBookings.js`, `InstructorPanel.js` |
| 11 | Njoftimet | `lib/notify.js`, `components/NotificationToggle.js` |
| 12 | Validimi dhe siguria, pa rezervim të dyfishtë | `lib/validation.js`, `UNIQUE INDEX` në `schema.sql`, `app/api/` |
| 14 | Testimi dhe CI/CD | `tests/`, `.github/workflows/ci.yml` |

## Rregullat e sigurisë
- **Rezervim i dyfishtë i pamundur:** `UNIQUE INDEX one_active_booking_per_slot` në databazë. Edhe nëse dy kërkesa vijnë njëkohësisht, e dyta merr `409`.
- **Roli lexohet nga databaza**, kurrë nga klienti.
- Vetëm **instruktori i orës** konfirmon/refuzon; vetëm **kandidati pronar** anulon.
- Çdo `UPDATE` ka `AND status = <statusi i vjetër>`, që dy veprime njëkohësisht të mos e prishin gjendjen.
- Të gjitha vlerat në SQL dërgohen si parametra → pa SQL injection.
- Maksimum 3 rezervime aktive për kandidat; nuk lejohen orë në të kaluarën.

## Struktura
```
app/
  page.js                  Ballina
  oraret/page.js           Lista e orëve
  oraret/[id]/page.js      Detajet + rezervimi + distanca
  rezervimet/page.js       Rezervimet e mia
  instruktori/page.js      Paneli i instruktorit (i mbrojtur)
  teste/page.js            Testi teorik (offline)
  offline/page.js          Faqja kur s'ka internet
  api/slots/               GET lista, POST orë e re
  api/bookings/            GET të miat, POST rezervo
  api/bookings/[id]/       PATCH konfirmo | refuzo | anulo
  api/favorites/           POST yll
components/                Komponentët e klientit
lib/                       Databaza, validimi, gjeolokacioni, njoftimet
public/                    sw.js, manifest, ikona, pyetjet
tests/                     Testet me node:test
```

## Kufizime të njohura dhe hapat e ardhshëm
- Njoftimet shfaqen kur aplikacioni është i hapur (polling). Për njoftime me aplikacion të mbyllur duhet **Web Push me VAPID** (plan për Java 11).
- Ikona është SVG; për instalim më të mirë në të gjithë telefonat shto `icon-192.png` dhe `icon-512.png`.
- Pyetjet e testit janë shembuj; duhen zëvendësuar me pyetjet zyrtare të provimit.

## Burimet
- Materialet e lëndës: https://arbenl.github.io/lendet/2026-2027/mobile/
- Next.js App Router: https://nextjs.org/docs/app
- Auth.js: https://authjs.dev
- Neon serverless driver: https://neon.tech/docs/serverless/serverless-driver
- MDN: Service Worker, Geolocation API, Notifications API

## Kontributi personal dhe përdorimi i AI-së
- **Kontributi im:** *(plotësoje: çka ke shkruar/ndryshuar vetë, çka ke testuar, vendimet e dizajnit)*
- **AI:** Skeleti fillestar i projektit, PRD-ja dhe skema u gjeneruan me ndihmën e Claude (Anthropic). Kodin e kam lexuar, testuar dhe përshtatur vetë. *(përditësoje sipas punës tënde)*
