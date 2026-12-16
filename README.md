# Autoshkolla – PWA për rezervimin e orëve të vozitjes

Projekti individual për lëndën **Programimi për Pajisje Mobile (2026/2027)**, AAB.
Autorja: **Erëblina Trnava**

Kandidatët rezervojnë orë vozitjeje pa thirrje telefonike, instruktori i konfirmon nga telefoni, autoshkolla e ndjek gjithçka nga një panel, dhe teoria ushtrohet edhe pa internet.

| | Linku | Databaza |
|---|---|---|
| **Aplikacioni** | https://autoshkolla-tau.vercel.app | Neon, dega `production` (të dhëna reale, pa demo) |
| **Demo për prezantim** | https://autoshkolla-demo.vercel.app | Neon, dega `demo` (të dhëna fiktive, butona demo) |

**Teknologjitë:** Next.js 15 (App Router, JavaScript) · PostgreSQL në Neon · Auth.js v5 (email + fjalëkalim, GitHub, Google) · PWA me service worker · Vercel · node:test · GitHub Actions

---

## Rolet dhe funksionet

| Roli | Çka bën |
|---|---|
| **Kandidati** | Sheh oraret e lira, rezervon (max 3 aktive, 1 orë në ditë), anulon, ndjek progresin (p.sh. 12/20 orë), sheh raportet e instruktorit, mëson teorinë dhe bën teste |
| **Instruktori** | Krijon/ndryshon orë, konfirmon ose refuzon kërkesat, shkruan raport pas orës (aftësitë 1–5), merr njoftim kur vjen kërkesë e re |
| **Admini (autoshkolla)** | Sheh statistikat, cakton paketën e orëve për kandidatin (10–30), ndryshon rolet, fton instruktorë me link, eksporton CSV |

Instruktori nuk regjistrohet vetë: admini i dërgon **ftesë** (link personal, 7 ditë, përdoret një herë), dhe instruktori krijon llogarinë me të.

---

## Çka përmban, sipas javëve të lëndës

| Java | Tema | Ku është në kod |
|---|---|---|
| 2 | PRD dhe MVP | `prd.md` |
| 3 | Komponentët dhe App Router | `app/` (faqe server), `components/` (klient), `lib/nav.js` |
| 4 | Neon dhe leximet në server | `schema.sql`, `migrations/`, `lib/db.js`, `lib/queries.js` |
| 5 | Autentifikimi dhe autorizimi | `auth.js`, `lib/user.js` (roli nga DB në çdo kërkesë), kontrollet e pronësisë në `app/api/` |
| 6 | PWA dhe offline | `public/sw.js`, `public/manifest.webmanifest`, `app/offline/` |
| 8 | Device APIs | `components/Distance.js`, `lib/geo.js` (Geolocation me leje) |
| 9 | UI optimiste + rollback | `SlotList.js` (yjet), `AdminUsers.js` (rolet, paketat), `AdminInvites.js` |
| 10 | Kohë reale (polling 5 s) | `SlotList.js`, `MyBookings.js`, `InstructorPanel.js` |
| 11 | Njoftimet | `lib/notify.js`, `NotificationToggle.js` (kandidati: konfirmimi; instruktori: kërkesë e re) |
| 12 | Validimi dhe siguria | `lib/validation.js`, trigger-at në `migrations/006–007`, `lib/ratelimit.js`, headerët në `next.config.js` |
| 13 | Performanca | Lighthouse (mobile): Performance 100 · Best Practices 100 · SEO 100 · Accessibility 95 → rregulluar kontrasti |
| 14 | Testimi dhe CI/CD | `tests/` (98 teste: 57 njësi, 28 për API-të (autorizimi i çdo roli në çdo API), 13 integrimi me Postgres në CI, përfshirë zinxhirin e migrimeve 002–012), kontroll tipesh me JSDoc (`npm run typecheck`), `.github/workflows/ci.yml`, deploy automatik në Vercel |

---

## Siguria dhe integriteti i të dhënave

Rregullat kryesore zbatohen **në databazë**, që të mbahen edhe kur dy kërkesa vijnë njëkohësisht:

- **Pa rezervim të dyfishtë:** indeks unik i pjesshëm, një rezervim aktiv për orë.
- **Pa orë të mbivendosura për instruktorin:** `EXCLUDE USING gist` mbi intervalin kohor.
- **Kalimet e statusit:** trigger (migrimi 006). `ne_pritje → konfirmuar/refuzuar/anuluar` vetëm para fillimit të orës; raporti e kalon orën në `perfunduar` në të njëjtin transaksion; statuset përfundimtare nuk ndryshojnë më.
- **Maksimum 3 rezervime aktive:** trigger me `FOR UPDATE` (migrimi 007). U testua me 5 kërkesa paralele: pa trigger kaluan 5, me trigger 3.
- **Instruktori kryesor:** kolona `primary_instructor_id` dhe historiku i caktimeve, me trigger (migrimi 010).
- **1 orë në ditë:** kandidati nuk mund të ketë më shumë se një orë (në pritje, të konfirmuar ose të mbajtur) në të njëjtën datë, sipas orës së Kosovës. Trigger me `FOR UPDATE` (migrimi 011); orët e anuluara/refuzuara nuk numërohen.
- **Rolet:** roli lexohet nga DB në çdo kërkesë. Admini nuk mund ta heqë adminin e fundit, as ta bëjë kandidat instruktorin me orë të planifikuara. Ndryshimet serializohen me bllokim transaksioni (testuar me dy adminë njëkohësisht).
- **Ftesat:** në DB ruhet vetëm hash-i SHA-256 i token-it; pranimi është atomik (testuar me dy pranime paralele).
- **Kufizimi i kërkesave:** login, regjistrimi, rezervimet, raportet dhe ftesat (tabela `rate_limits`, UPSERT atomik).
- **Fjalëkalimet:** scrypt me salt; krahasim në kohë konstante.
- **Verifikimi i email-it dhe "Harrova fjalëkalimin":** linke të njëpërdorimshme (24 orë / 1 orë), në databazë ruhet vetëm SHA-256 i token-it; përgjigje e njëjtë për çdo email (pa zbuluar llogaritë); 5 email në orë; linket ndërtohen nga domeni i aplikacionit, jo nga kërkesa (migrimi 012). Email-et dërgohen me Gmail (App Password).
- **Demo i izoluar:** llogaritë demo punojnë vetëm kur `DEMO_MODE=true` dhe `DATABASE_IS_DEMO=true`, dhe vetëm në databazën demo. Admini demo punon njësoj si admini real (rolet, orët, instruktori kryesor, ftesat, eksporti), por email-et fshihen, sepse demo është publik.
- **Headerët:** `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS dhe CSP **bllokuese** (`Content-Security-Policy`).
- Të gjitha vlerat SQL dërgohen si parametra (pa SQL injection).

---

## Nisja lokale

```bash
npm install
cp .env.example .env.local     # plotëso vlerat (shih më poshtë)
npm run dev                    # http://localhost:3000
npm test                       # 85 teste (13 testet e databazës kërkojnë TEST_DATABASE_URL)
npm run lint                   # ESLint (rregullat e Next.js)
npm run typecheck              # TypeScript (strict) kontrollon tipet me JSDoc te i gjithë lib/ dhe auth.js
```

**Databaza:** për databazë ekzistuese ekzekuto migrimet `migrations/002–012` me radhë.

> ⚠️ **`schema.sql` është VETËM për databazë bosh.** Fillon me `DROP TABLE` dhe fshin të gjitha të dhënat. Mos e ekzekuto kurrë mbi databazë që përdoret.

Instalim i ri: `schema.sql` në një databazë bosh. Çdo migrim ka rollback-un në fund. Për të dhëna demo: `seeds/demo.sql`, **vetëm në degën demo**.

**Variablat** (`.env.example`):

| Variabla | Përshkrimi |
|---|---|
| `DATABASE_URL` | Connection string i Neon (vetëm `postgresql://…`, pa thonjëza) |
| `AUTH_SECRET` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | OAuth App në GitHub, callback `…/api/auth/callback/github` (opsionale) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | OAuth në Google (opsionale) |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Email-et e konfirmimit dhe të rikthimit të fjalëkalimit (opsionale; pa to llogaritë aktivizohen menjëherë) |
| `DEMO_MODE`, `DATABASE_IS_DEMO` | `true` vetëm për databazën demo |
| `ALLOW_DEMO_IN_PRODUCTION` | `true` vetëm në projektin demo në Vercel |

**Admini i parë:** regjistrohu me email, pastaj në Neon:
```sql
UPDATE users SET role = 'admin' WHERE email = 'emaili@yt.com' RETURNING id, role;
```
Instruktorët i fton më pas nga paneli i adminit.

> Service worker aktivizohet vetëm në production (Vercel ose `npm run build && npm start`).

---

## Publikimi (Vercel)

Dy projekte nga i njëjti repo; çdo `git push` në `main` i ndërton të dyja.

| Projekti | Variablat kryesore |
|---|---|
| `autoshkolla` | `DATABASE_URL` (production), `AUTH_SECRET`, `AUTH_GITHUB_*`, `DEMO_MODE=false`, `DATABASE_IS_DEMO=false` |
| `autoshkolla-demo` | `DATABASE_URL` (demo), `AUTH_SECRET` (tjetër), `DEMO_MODE=true`, `DATABASE_IS_DEMO=true`, `ALLOW_DEMO_IN_PRODUCTION=true` |

---

## Struktura

```
app/
  page.js                    Ballina sipas rolit (kandidat / instruktor / admin)
  oraret/, oraret/[id]/      Oraret dhe detajet (distanca, rezervimi)
  rezervimet/                Rezervimet e kandidatit + raportet
  instruktori/               Paneli i instruktorit, raport/[bookingId]
  admin/                     Statistikat, përdoruesit, paketat, ftesat
  teoria/                    Mësimet, shenjat, testet (offline)
  hyr/, regjistrohu/, ftesa/[token]/   Hyrja, regjistrimi, pranimi i ftesës
  profili/, offline/
  api/                       slots, bookings, bookings/[id]/report, favorites,
                             instructor/lessons, admin/users, admin/invites, admin/export
components/                  Komponentët e klientit
lib/                         db, user, validation, ratelimit, password, invites, notify, geo, format
migrations/                  002–012, secili me rollback
seeds/demo.sql               Të dhënat demo (vetëm për degën demo)
tests/                       node:test
```

---

## Kufizime të njohura

- Njoftimet punojnë kur aplikacioni është i hapur (polling). Për njoftime me aplikacion të mbyllur duhet Web Push (VAPID).
- CSP-ja është bllokuese, por lejon ende `'unsafe-inline'` për skriptet (kërkesë e Next.js pa nonce); hapi i radhës është CSP me nonce.
- Përmbajtja e teorisë: faktet e verifikuara janë nga ligjet zyrtare (Ligji 05/L-064). Pjesa tjetër mbetet *draft* derisa të lexohen udhëzimet administrative zyrtare. Pyetjet dhe fotot e Ministrisë nuk janë kopjuar.

---

## Burimet

- Materialet e lëndës: https://arbenl.github.io/lendet/2026-2027/mobile/
- Next.js App Router: https://nextjs.org/docs/app
- Auth.js: https://authjs.dev
- Neon serverless driver: https://neon.tech/docs/serverless/serverless-driver
- MDN: Service Worker, Geolocation API, Notifications API, Content Security Policy

## Kontributi personal dhe përdorimi i AI-së

- **Kontributi im:**
  - **Ideja dhe produkti:** zgjodha problemin (rezervimet e orëve të vozitjes me telefon dhe fletore), përcaktova tri rolet (kandidati, instruktori, administratori), PRD-në dhe fushën e MVP-së.
  - **Rregullat e biznesit:** vendosa kufijtë e rezervimeve (maksimum 3 aktive dhe vetëm 1 orë në ditë), që kandidati ta zgjedhë instruktorin gjatë regjistrimit dhe që admini ta ndryshojë, si dhe rrjedhën rezervim → konfirmim → raport → progres.
  - **Dizajni dhe përvoja:** zgjodha drejtimin vizual, kërkova ndryshime pas provave në iPhone (skedat e instruktorit, lokacioni, butonat e ftesës me Gmail dhe "Ndaj") dhe miratova çdo ndryshim të ndërfaqes.
  - **Verifikimi i rregullave:** kontrollova cilat rregulla ligjore janë të verifikuara (20 orë praktike, ligji 05/L-064) dhe vendosa që rregullat e paverifikuara të mos futen në aplikacion.
  - **Testimi:** e provova aplikacionin vetë në telefon dhe në shfletues me të tria rolet, dhe kontrollova rezultatet e migrimeve në Neon para se të miratoja kalimin në production.
  - **Siguria dhe publikimi:** vendosa ndarjen e plotë të demos nga production (dy projekte në Vercel, dy degë në Neon), konfigurova çelësat sekretë vetë dhe bëra çdo commit dhe push vetë pas rishikimit.
- **AI:** Pjesë të kodit, migrimet dhe testet u shkruan me ndihmën e Claude (Anthropic). Çdo fazë u rishikua, u testua (teste automatike, prova në databazë, prova në shfletues dhe në telefon) dhe u miratua prej meje para se të ruhej në GitHub.
