# PRD – Autoshkolla App

## 1. Problemi
Autoshkollat në Kosovë i caktojnë orët e vozitjes me telefon, Viber dhe fletore.
- Instruktori humb kohë duke u përgjigjur në thirrje.
- Ndodh që i njëjti orar t'u jepet dy kandidatëve.
- Kandidati nuk e di sa orë ka kryer dhe kur është ora e radhës.
- Testet teorike ushtrohen në letër ose në faqe të shpërndara.

## 2. Përdoruesit
| Roli | Përshkrimi |
|---|---|
| **Kandidati** | Person që po merr patentë shoferi (kategoria B), shpesh 18–25 vjeç, përdor telefonin gjatë gjithë kohës |
| **Instruktori** | Punon në autoshkollë, ka 10–30 kandidatë njëkohësisht, është shpesh në veturë |
| **Admini (pronari)** | Menaxhon instruktorët dhe rolet |

## 3. Zgjidhja (MVP)
PWA që hapet në telefon, instalohet si aplikacion dhe punon pjesërisht pa internet.

### Funksionet e MVP-së
1. **Hyrja me GitHub** – çdo përdorues ka një rol (kandidat / instruktor / admin).
2. **Oraret e lira** – lista e orëve të vozitjes nga të gjithë instruktorët, që përditësohet çdo 5 sekonda.
3. **Detajet e orës** – instruktori, koha, kohëzgjatja, pika e takimit dhe distanca nga kandidati (me leje për lokacionin).
4. **Rezervimi** – kandidati rezervon një orë; statusi fillon "Në pritje".
5. **Konfirmimi** – instruktori konfirmon ose refuzon; kandidati njoftohet.
6. **Rezervimet e mia** – lista me status; shihet edhe offline (nga cache).
7. **Anulimi** – vetëm kandidati që e ka bërë rezervimin mund ta anulojë.
8. **Instruktorët e preferuar** – ylli me UI optimiste dhe rikthim (rollback) kur ka gabim.
9. **Testet teorike** – pyetje me zgjedhje, punojnë plotësisht offline.
10. **Paneli i instruktorit** – krijon orare dhe menaxhon kërkesat.

### Jashtë MVP-së (më vonë)
- Pagesat online të kursit
- Push notifications nga serveri (Web Push me VAPID)
- Gjurmimi GPS i rrugës gjatë vozitjes
- Shumë autoshkolla në një platformë (multi-tenant)

## 4. Rregullat e biznesit dhe të sigurisë
| Rregulli | Ku zbatohet |
|---|---|
| Një orë mund të ketë vetëm **një rezervim aktiv** | `UNIQUE INDEX` në databazë + kontroll në server |
| Kandidati ka maksimum **3 rezervime aktive** në të ardhmen | API `/api/bookings` |
| Nuk mund të rezervohet orë që ka kaluar | API + validim |
| Vetëm **instruktori i asaj ore** konfirmon/refuzon | API `/api/bookings/[id]` |
| Vetëm **kandidati pronar** anulon rezervimin e vet | API `/api/bookings/[id]` |
| Instruktori nuk mund të krijojë dy orë në të njëjtën kohë | `UNIQUE (instructor_id, starts_at)` |
| Roli lexohet nga databaza në çdo kërkesë, jo nga klienti | `lib/user.js` |

## 5. Ekranet kryesore
1. **Ballina** – përshëndetje, ora e radhës, lidhje të shpejta.
2. **Oraret** – lista e orëve (e lirë / e zënë), filtri "vetëm të preferuarit".
3. **Detajet e orës** – të dhënat, distanca, butoni "Rezervo".
4. **Rezervimet e mia** – statuset, anulimi, aktivizimi i njoftimeve.
5. **Testet** – pyetje teorike, rezultati në fund.
6. **Paneli i instruktorit** – forma për orë të re + kërkesat për konfirmim.

## 6. Si testohet (kriteret e pranimit)
| # | Testi | Rezultati i pritur |
|---|---|---|
| 1 | Kandidati rezervon një orë të lirë | Statusi "Në pritje", ora shfaqet "E zënë" |
| 2 | Dy kandidatë rezervojnë të njëjtën orë njëkohësisht | Njëri ia del, tjetri merr gabimin 409 |
| 3 | Kandidati provon të rezervojë orë të kaluar | Gabim 400 |
| 4 | Kandidati provon të konfirmojë rezervimin e vet | Gabim 403 |
| 5 | Instruktori B provon të konfirmojë orën e instruktorit A | Gabim 403 |
| 6 | Instruktori konfirmon | Kandidati e sheh "Konfirmuar" brenda 5 sekondave + njoftim |
| 7 | Telefoni pa internet → hap "Rezervimet" | Shfaqet lista e fundit e ruajtur + mesazhi "offline" |
| 8 | Telefoni pa internet → hap "Testet" | Testi punon plotësisht |
| 9 | Kandidati refuzon lejen e lokacionit | Mesazh i qartë, aplikacioni vazhdon të punojë |
| 10 | Yll te instruktori kur serveri dështon | Ylli kthehet mbrapa + mesazh gabimi |

## 7. Teknologjitë
- **Next.js (App Router)** si PWA
- **PostgreSQL në Neon** (`@neondatabase/serverless`)
- **Auth.js (next-auth v5)** me GitHub
- **Vercel** për publikim
- **node:test** për testet e logjikës

## 8. Biznesi
- **Klienti:** autoshkollat lokale (fillimisht Fushë Kosovë dhe Prishtinë).
- **Modeli:** abonim mujor 15–30 € për autoshkollë.
- **Vlera:** më pak thirrje, pa rezervime të dyfishta, kandidatë më të kënaqur.
