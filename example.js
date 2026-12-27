'use strict';
// Invented payments of an invented student, in the layout of an ING export. Never put real data here: it ends up in a public repository.
// The account numbers have check digits 00, which no real IBAN has.
globalThis.Example = (() => {
  let seed = 27;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const list = [], put = (date, amount, name, type, text = '', other = '') => { if (date >= '2026-01-01' && date <= '2026-12-20') list.push({ date, c: Math.round(amount * 100), name, type, text, other }); };
  const money = (c) => `${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, '0')}`;
  for (let m = 1; m <= 12; m++) {
    const d = (day) => `2026-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`, late = m % 3;
    put(d(1), -485, 'Studentenhuisvesting De Linde', 'Incasso', 'Huur kamer 12', 'NL00INGB0000000101');
    put(d(24), 520 + Math.round(rnd() * 260), 'Bakkerij Voorbeeld BV', 'Overschrijving', 'Salaris', 'NL00RABO0000000102');
    put(d(23), 335.4, 'Dienst Uitvoering Onderwijs', 'Overschrijving', 'Studiefinanciering', 'NL00INGB0000000103');
    put(d(20), 128, 'Belastingdienst', 'Overschrijving', 'Voorschot zorgtoeslag', 'NL00INGB0000000104');
    put(d(27), -148.75, 'Zilveren Kruis', 'Incasso', 'Zorgpremie', 'NL00ABNA0000000105');
    put(d(5 + late), m < 7 ? -11.99 : -13.99, 'Netflix International B.V.', 'Incasso', 'Abonnement', 'NL00ABNA0000000106');
    put(d(12), -6.99, 'Spotify AB', 'Incasso', 'Premium Student', 'NL00ABNA0000000107');
    if (m < 9) put(d(15), -24.99, 'Basic Fit Nederland B.V.', 'Incasso', 'Contributie', 'NL00INGB0000000108');
    put(d(18), -12.5, 'Simyo', 'Incasso', 'Factuur mobiel', 'NL00INGB0000000109');
    put(d(28), -(19 + Math.round(rnd() * 5200) / 100), 'NS GROEP IZ NS REIZIGERS', 'Incasso', 'NS Flex', 'NL00ABNA0000000110');
    put(d(25), -100, 'Oranje spaarrekening', 'Online bankieren', 'Naar Oranje spaarrekening');
    if (m % 3 === 1) put(d(3), -5.85, 'ING BANK N.V.', 'Diversen', 'Kosten OranjePakket');
    for (let w = 0; w < 9; w++) put(d(1 + Math.floor(rnd() * 28)), -(4 + Math.round(rnd() * 3100) / 100), ['ALBERT HEIJN 1521 BREDA NLD', 'JUMBO BREDA CENTRUM BREDA NLD', 'LIDL 412 BREDA NLD'][Math.floor(rnd() * 3)], 'Betaalautomaat', 'Pasvolgnr: 001 Term: AB12C3');
    for (let w = 0; w < 3; w++) put(d(2 + Math.floor(rnd() * 26)), -(3 + Math.round(rnd() * 1900) / 100), ['Thuisbezorgd.nl via Mollie', 'CCV*CAFE DE KROEG BREDA NLD', 'AVANS KANTINE BREDA NLD', 'Smullers Breda'][Math.floor(rnd() * 4)], 'Betaalautomaat');
    put(d(4 + Math.floor(rnd() * 20)), -(8 + Math.round(rnd() * 5500) / 100), ['bol.com b.v.', 'ACTION 1032 BREDA NLD', 'HEMA EV108 BREDA NLD', 'Zalando Payments GmbH'][Math.floor(rnd() * 4)], 'iDEAL');
    put(d(9), (rnd() > 0.5 ? 1 : -1) * (4 + Math.round(rnd() * 1500) / 100), 'AAB INZ TIKKIE', 'Online bankieren', 'Tikkie Pizza vrijdag');
    if (m % 4 === 2) put(d(11), -(7 + Math.round(rnd() * 900) / 100), 'Fietshuis Zuid', 'Betaalautomaat');
  }
  put('2026-05-14', -14.5, 'Pathé Breda', 'iDEAL'); put('2026-07-19', -214.8, 'Booking.com', 'iDEAL', 'Hostel Berlijn'); put('2026-07-21', -60, 'Geldmaat Station Breda', 'Geldautomaat');
  put('2026-09-02', -86.4, 'Studystore', 'iDEAL', 'Studieboeken'); put('2026-04-16', 23.99, 'Zalando Payments GmbH', 'Overschrijving', 'Terugbetaling retour'); put('2026-10-08', -31.2, 'Gemeente Breda', 'iDEAL', 'Paspoort');
  list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let balance = 84210;
  const rows = list.map((p) => { balance += p.c; return [p.date.replaceAll('-', ''), p.name, 'NL00INGB0001234567', p.other, 'XX', p.c < 0 ? 'Af' : 'Bij', money(p.c), p.type, p.text, `${balance < 0 ? '-' : ''}${money(balance)}`, '']; }).reverse();
  const head = ['Datum', 'Naam / Omschrijving', 'Rekening', 'Tegenrekening', 'Code', 'Af Bij', 'Bedrag (EUR)', 'Mutatiesoort', 'Mededelingen', 'Saldo na mutatie', 'Tag'];
  return { name: 'voorbeeld-ing.csv', text: [head, ...rows].map((r) => r.map((c) => `"${c}"`).join(';')).join('\n') };
})();
