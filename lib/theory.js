// @ts-check
// Përmbajtja e teorisë dhe testeve.
// Shënim: materiali është përmbledhje ushtrimore; para provimit kontrollo materialin zyrtar.

export const CHAPTERS = [
  {
    slug: 'shenjat-e-rrezikut',
    title: 'Shenjat e rrezikut',
    summary: 'Trekëndësha me kufi të kuq që paralajmërojnë për rrezik përpara.',
    sections: [
      { text: 'Shenjat e rrezikut kanë formë trekëndëshi me kulm lart, sfond të bardhë dhe kufi të kuq. Ato vendosen para vendit të rrezikshëm, që shoferi të ketë kohë të ngadalësojë dhe të jetë më i kujdesshëm.' },
      { heading: 'Shenjat më të shpeshta', signs: [
        ['rrezik', 'Rrezik tjetër', 'Rrezik që nuk ka shenjë të veçantë. Zakonisht ka tabelë shtesë me shpjegim.'],
        ['kthese', 'Kthesë e rrezikshme', 'Rruga kthehet ashpër. Ngadalëso para kthesës, jo brenda saj.'],
        ['kryqezim', 'Kryqëzim', 'Kryqëzim ku vlen rregulli i djathtës, nëse nuk ka shenja të tjera.'],
        ['semafor', 'Semafor', 'Para teje ka semafor që mund të mos shihet nga larg.'],
        ['kembesore', 'Këmbësorë', 'Vend ku këmbësorët shpesh kalojnë rrugën.'],
      ] },
    ],
  },
  {
    slug: 'shenjat-e-ndalimit',
    title: 'Shenjat e ndalimit dhe të urdhrit',
    summary: 'Rrathë që ndalojnë ose urdhërojnë një veprim të caktuar.',
    sections: [
      { text: 'Shenjat e ndalimit janë rrathë me kufi të kuq. Shenjat e urdhrit janë rrathë blu me simbol të bardhë dhe tregojnë çka duhet të bësh. Të dyja vlejnë nga vendi ku janë vendosur deri te kryqëzimi i radhës ose deri te shenja që e shfuqizon.' },
      { heading: 'Ndalimet', signs: [
        ['ndalim-hyrje', 'Ndalohet hyrja', 'Ndalohet hyrja për të gjitha automjetet nga ky drejtim.'],
        ['shpejtesi-50', 'Kufizim i shpejtësisë', 'Nuk lejohet vozitja mbi shpejtësinë e shënuar (këtu 50 km/h).'],
        ['ndalim-parkimi', 'Ndalohet parkimi', 'Mund të ndalesh shkurt, por nuk lejohet parkimi.'],
        ['ndalim-qendrimi', 'Ndalohet ndalja dhe parkimi', 'Nuk lejohet as ndalja, as parkimi.'],
        ['ndalim-majtas', 'Ndalohet kthimi majtas', 'Në kryqëzimin e radhës nuk lejohet kthimi majtas.'],
      ] },
      { heading: 'Urdhrat', signs: [
        ['drejt-djathtas', 'Drejtim i detyrueshëm', 'Duhet të vazhdosh vetëm në drejtimin e shigjetës.'],
        ['rrethrrotullim', 'Rrethrrotullim', 'Qarkullim në rreth në drejtimin e shigjetave.'],
      ] },
    ],
  },
  {
    slug: 'perparesia',
    title: 'Përparësia në kryqëzime',
    summary: 'Kush kalon i pari: shenjat, rregulli i djathtës dhe semafori.',
    sections: [
      { text: 'Rendi i rregullave: së pari vlejnë udhëzimet e policit, pastaj semafori, pastaj shenjat e përparësisë dhe në fund rregulli i djathtës.' },
      { heading: 'Shenjat e përparësisë', signs: [
        ['stop', 'STOP', 'Ndalo plotësisht te vija e ndalimit dhe jep përparësi të gjithëve, edhe kur rruga duket e lirë.'],
        ['jep-perparesi', 'Jep përparësi', 'Lëri të kalojnë automjetet në rrugën ku po hyn. Ndalo vetëm nëse është e nevojshme.'],
        ['rruge-perparesi', 'Rrugë me përparësi', 'Je në rrugën kryesore; të tjerët të japin përparësi.'],
      ] },
      { heading: 'Rregulli i djathtës', text: 'Në kryqëzim pa shenja dhe pa semafor, përparësi ka automjeti që vjen nga e djathta jote.' },
      { heading: 'Këmbësorët', signs: [
        ['vendkalim', 'Vendkalim për këmbësorë', 'Këmbësorët në vendkalim kanë përparësi. Ngadalëso dhe ndalo nëse dikush pret të kalojë.'],
      ] },
    ],
  },
  {
    slug: 'siguria',
    title: 'Siguria dhe sjellja në rrugë',
    summary: 'Distanca, vëmendja, rripi dhe automjetet e emergjencës.',
    sections: [
      { heading: 'Distanca e sigurisë', text: 'Mbaj aq distancë nga automjeti para teje sa të mund të ndalesh pa u përplasur nëse ai frenon papritur. Në shi, borë ose natë, distanca duhet të jetë më e madhe.' },
      { heading: 'Vëmendja', text: 'Telefoni në dorë gjatë vozitjes është i ndaluar. Lodhja dhe alkooli zgjasin kohën e reagimit dhe dobësojnë gjykimin.' },
      { heading: 'Rripi i sigurisë', text: 'Rripi vendoset nga shoferi dhe nga të gjithë udhëtarët, para se automjeti të niset.' },
      { heading: 'Automjetet e emergjencës', text: 'Kur afrohet ambulanca, policia ose zjarrfikësit me sirenë dhe drita, lëri rrugë duke u larguar anash në mënyrë të sigurt.' },
      { heading: 'Parkimi', signs: [['parking', 'Parking', 'Vend i caktuar për parkim.']] },
    ],
  },
];

/**
 * @typedef {{ sign?: string, question: string, options: string[], correct: number, explanation: string }} Question
 * @typedef {{ id: string, title: string, description: string, questions: Question[] }} Test
 */

/**
 * @param {string} sign @param {number} correct @param {string[]} options @param {string} explanation
 * @returns {Question}
 */
const signQ = (sign, correct, options, explanation) => ({ sign, question: 'Çka do të thotë kjo shenjë?', options, correct, explanation });

/** @type {Test[]} */
export const TESTS = [
  {
    id: 'shenjat',
    title: 'Shenjat e trafikut',
    description: 'Njih shenjat e rrezikut, ndalimit dhe urdhrit.',
    questions: [
      signQ('stop', 1, ['Ngadalëso', 'Ndalo plotësisht dhe jep përparësi', 'Ndalesë autobusi', 'Ndalohet parkimi'], 'Te shenja STOP ndalesh plotësisht, edhe kur rruga duket e lirë.'),
      signQ('jep-perparesi', 2, ['Rrugë me përparësi', 'Rrezik', 'Jep përparësi', 'Fund i autostradës'], 'Trekëndëshi me kulm poshtë do të thotë: jep përparësi.'),
      signQ('ndalim-hyrje', 0, ['Ndalohet hyrja', 'Rrugë njëkahëshe', 'Ndalohet parkimi', 'Fund i ndalimeve'], 'Rrethi i kuq me vijë të bardhë ndalon hyrjen nga ky drejtim.'),
      signQ('ndalim-parkimi', 3, ['Ndalohet ndalja dhe parkimi', 'Parking', 'Ndalohet hyrja', 'Ndalohet parkimi'], 'Një vijë e pjerrët = ndalohet parkimi. Dy vija në formë X = ndalohet edhe ndalja.'),
      signQ('ndalim-qendrimi', 0, ['Ndalohet ndalja dhe parkimi', 'Ndalohet parkimi', 'Kryqëzim', 'Ndalohet hyrja'], 'Kryqi X ndalon edhe ndaljen e shkurtër.'),
      signQ('rruge-perparesi', 1, ['Jep përparësi', 'Rrugë me përparësi', 'Rrezik tjetër', 'Kryqëzim'], 'Katrori i verdhë i kthyer tregon rrugën kryesore.'),
      signQ('rrethrrotullim', 2, ['Kthim i ndaluar', 'Rrugë me dy kahe', 'Rrethrrotullim', 'Kthesë e rrezikshme'], 'Rrethi blu me tri shigjeta tregon rrethrrotullim.'),
      signQ('kthese', 0, ['Kthesë e rrezikshme', 'Ndalohet kthimi', 'Drejtim i detyrueshëm', 'Rrugë e rrëshqitshme'], 'Trekëndëshi paralajmëron për kthesë përpara.'),
      signQ('shpejtesi-50', 1, ['Shpejtësi minimale 50 km/h', 'Shpejtësi maksimale 50 km/h', 'Distanca 50 m', 'Pesha 50 t'], 'Rrethi me kufi të kuq dhe numër është kufizim i shpejtësisë maksimale.'),
      signQ('vendkalim', 3, ['Kujdes fëmijët', 'Ndalohen këmbësorët', 'Rrugë për këmbësorë', 'Vendkalim për këmbësorë'], 'Shenja katrore blu tregon vendkalimin.'),
    ],
  },
  {
    id: 'perparesia',
    title: 'Përparësia',
    description: 'Kryqëzimet, semafori dhe këmbësorët.',
    questions: [
      { question: 'Në kryqëzim pa shenja dhe pa semafor, kush ka përparësi?', options: ['Kush vjen nga e majta', 'Kush vjen nga e djathta', 'Automjeti më i madh', 'Kush arrin i pari'], correct: 1, explanation: 'Pa shenja vlen rregulli i djathtës.' },
      { question: 'Policia jep udhëzim që ndryshon nga semafori. Çka respekton?', options: ['Semaforin', 'Shenjat', 'Udhëzimin e policit', 'Rregullin e djathtës'], correct: 2, explanation: 'Udhëzimet e policit kanë përparësi ndaj semaforit dhe shenjave.' },
      { question: 'Çka do të thotë drita e verdhë (pa të kuqe) në semafor?', options: ['Kalo shpejt', 'Përgatitu të ndalesh nëse mund ta bësh në mënyrë të sigurt', 'Rruga është e lirë', 'Semafori është i prishur'], correct: 1, explanation: 'E verdha paralajmëron se ndizet e kuqja.' },
      { question: 'Një këmbësor pret te vendkalimi. Çka bën?', options: ['I bie borisë', 'Vazhdon nëse ke ngut', 'Ndalon dhe e lë të kalojë', 'E anashkalon nga e majta'], correct: 2, explanation: 'Këmbësorët te vendkalimi kanë përparësi.' },
      { sign: 'stop', question: 'Te kjo shenjë, rruga duket plotësisht e lirë. Çka bën?', options: ['Kalon pa u ndalur', 'Ngadalëson dhe kalon', 'Ndalesh plotësisht, pastaj kalon', 'I bie borisë dhe kalon'], correct: 2, explanation: 'Te STOP ndalja është gjithmonë e detyrueshme.' },
      { question: 'Pas teje vjen ambulanca me sirenë dhe drita. Çka bën?', options: ['Vazhdon njësoj', 'I lë rrugë duke u larguar anash në mënyrë të sigurt', 'Ndalesh në mes të rrugës', 'Shton shpejtësinë para saj'], correct: 1, explanation: 'Automjetet e emergjencës kanë përparësi.' },
    ],
  },
  {
    id: 'siguria',
    title: 'Siguria',
    description: 'Distanca, vëmendja dhe sjellja e sigurt.',
    questions: [
      { question: 'Kush duhet ta vendosë rripin e sigurimit?', options: ['Vetëm shoferi', 'Vetëm udhëtari para', 'Shoferi dhe të gjithë udhëtarët', 'Askush në qytet'], correct: 2, explanation: 'Rripi zvogëlon rrezikun e lëndimeve për çdo udhëtar.' },
      { question: 'Përdorimi i telefonit në dorë gjatë vozitjes është:', options: ['I lejuar te semafori', 'I ndaluar', 'I lejuar në rrugë të zbrazët', 'I lejuar për mesazhe të shkurtra'], correct: 1, explanation: 'Telefoni në dorë e largon vëmendjen nga rruga.' },
      { question: 'Pse mban distancë nga automjeti para teje?', options: ['Për të kursyer karburant', 'Që të kesh kohë të ndalesh nëse ai frenon papritur', 'Nuk ka rëndësi', 'Vetëm kur bie shi'], correct: 1, explanation: 'Distanca të jep kohë për reagim dhe frenim.' },
      { question: 'Në shi, distanca e sigurisë duhet të jetë:', options: ['Më e vogël', 'E njëjtë', 'Më e madhe', 'Nuk ka rëndësi'], correct: 2, explanation: 'Në rrugë të lagur frenimi zgjat më shumë.' },
      { question: 'Si ndikon alkooli te shoferi?', options: ['E përmirëson përqendrimin', 'E zgjat kohën e reagimit dhe e dobëson gjykimin', 'Nuk ka ndikim në sasi të vogla', 'E përmirëson shikimin natën'], correct: 1, explanation: 'Edhe sasi të vogla e rrisin rrezikun e aksidentit.' },
    ],
  },
];

// Provimi i plotë: të gjitha pyetjet bashkë
TESTS.push({
  id: 'provim',
  title: 'Simulim i provimit',
  description: 'Pyetje të përziera nga të gjitha kapitujt. Kalon me 85%.',
  questions: TESTS.flatMap((t) => t.questions),
});

/** @param {string} slug */
export const getChapter = (slug) => CHAPTERS.find((c) => c.slug === slug);
/** @param {string} id */
export const getTest = (id) => TESTS.find((t) => t.id === id);
