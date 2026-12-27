// node --test    (only invented data)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit-text', 'kit', 'read', 'calc', 'example', 'text']) require(`./${f}.js`);
const read = (f) => fs.readFileSync(`${__dirname}/${f}`, 'utf8');

// ---------- reading the files of each bank (invented, in the layout of that bank) ----------

const one = (text, i = 0) => { const p = Read.file(text).payments[i]; return [p.date, p.cents, p.name, p.other]; };

test('ING: old layout with commas and new layout with semicolons and a balance', () => {
  const old = '"Datum","Naam / Omschrijving","Rekening","Tegenrekening","Code","Af Bij","Bedrag (EUR)","MutatieSoort","Mededelingen"\n"20260506","J. Voorbeeld","NL00INGB0000000001","NL00RABO0000000002","GT","Bij","1.140,00","Online bankieren","Naam: J. Voorbeeld Omschrijving: test"\n';
  assert.deepEqual(one(old), ['2026-05-06', 114000, 'J. Voorbeeld', 'NL00RABO0000000002']);
  assert.equal(Read.file(old).balance, null);
  const res = Read.file(Example.text);
  assert.equal(res.bank, 'ING');
  assert.deepEqual(res.balance, { ok: true, wrong: 0 });
  const lines = Example.text.split('\n');
  lines.splice(20, 1);
  assert.deepEqual(Read.file(lines.join('\n')).balance, { ok: false, wrong: 1 }, 'a missing payment is noticed');
});

test('Rabobank', () => {
  const text = '"IBAN/BBAN","Munt","BIC","Volgnr","Datum","Rentedatum","Bedrag","Saldo na trn","Tegenrekening IBAN/BBAN","Naam tegenpartij","Naam uiteindelijke partij","Naam initiërende partij","BIC tegenpartij","Code","Batch ID","Transactiereferentie","Machtigingskenmerk","Incassant ID","Betalingskenmerk","Omschrijving-1","Omschrijving-2","Omschrijving-3","Reden retour","Oorspr bedrag","Oorspr munt","Koers"\n'
    + '"NL00RABO0000000001","EUR","RABONL2U","000000000000000001","2026-01-02","2026-01-02","-12,50","+987,50","NL00INGB0000000002","Winkel Voorbeeld","","","","bc","","","","","","deel een","deel twee"," ","","","",""\n'
    + '"NL00RABO0000000001","EUR","RABONL2U","000000000000000002","2026-01-03","2026-01-03","+1000,00","+1987,50","","Werk Voorbeeld","","","","cb","","","","","","loon","","","","","",""\n';
  const res = Read.file(text);
  assert.deepEqual(one(text), ['2026-01-02', -1250, 'Winkel Voorbeeld', 'NL00INGB0000000002']);
  assert.equal(res.payments[0].text, 'deel een deel twee');
  assert.deepEqual([res.bank, res.balance.ok, res.payments[1].cents], ['Rabobank', true, 100000]);
});

test('ABN AMRO: tabs, no column names, three shapes of text', () => {
  const row = (before, after, amount, text) => ['123456789', 'EUR', '20260301', before, after, '20260301', amount, text].join('\t');
  const text = [row('100,00', '87,50', '-12,50', '/TRTP/SEPA Incasso algemeen doorlopend/CSID/NL00ZZZ000/NAME/Sport Voorbeeld/MARF/123/REMI/Contributie maart/IBAN/NL00INGB0000000002/BIC/INGBNL2A/EREF/9'),
    row('87,50', '80,00', '-7,50', 'BEA, Betaalpas                   Albert Heijn 1234,PAS123         NR:AB12C3, 01.03.26/12:34       BREDA'),
    row('80,00', '180,00', '100,00', 'SEPA Overboeking                 IBAN: NL00RABO0000000003         BIC: RABONL2U                    Naam: J. Voorbeeld               Omschrijving: terug')].join('\n');
  const res = Read.file(text);
  assert.deepEqual([res.bank, res.balance.ok], ['ABN AMRO', true]);
  assert.deepEqual(res.payments.map((p) => [p.cents, p.name, p.other]), [[-1250, 'Sport Voorbeeld', 'NL00INGB0000000002'], [-750, 'Albert Heijn 1234', ''], [10000, 'J. Voorbeeld', 'NL00RABO0000000003']]);
  assert.equal(res.payments[2].text, 'terug');
});

test('ASN and SNS: with and without address columns, balance before the payment', () => {
  const sns = '25-3-2026;NL00SNSB0000000001;NL00INGB0000000002;Winkel Voorbeeld;EUR;100.00;EUR;-43.90;25-3-2026;25-3-2026;8810;BEA;00000001;;schoenen;001;Kleding\n26-3-2026;NL00SNSB0000000001;;Geldautomaat;EUR;56.10;EUR;-20.00;26-3-2026;26-3-2026;9820;GEA;00000002;;;001;\n';
  const asn = '25-03-2026,NL00ASNB0000000001,NL00INGB0000000002,Winkel Voorbeeld,,,,EUR,100.00,EUR,-43.90,25-03-2026,25-03-2026,8810,BEA,1,,\'schoenen\',1\n';
  for (const text of [sns, asn]) assert.deepEqual(one(text), ['2026-03-25', -4390, 'Winkel Voorbeeld', 'NL00INGB0000000002']);
  assert.equal(Read.file(asn).payments[0].type, 'BEA');
  assert.deepEqual([Read.file(sns).balance.ok, Read.file(sns).payments[1].type], [true, 'GEA']);
});

test('bunq, Revolut and Knab', () => {
  assert.deepEqual(one('"Date","Interest Date","Amount","Account","Counterparty","Name","Description"\n"2026-02-01","2026-02-01","-1.234,56","NL00BUNQ0000000001","NL00INGB0000000002","Verhuur, Voorbeeld","huur"\n'), ['2026-02-01', -123456, 'Verhuur, Voorbeeld', 'NL00INGB0000000002']);
  const rev = Read.file('Type,Product,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,Current,2026-02-01 10:00:00,2026-02-02 11:00:00,Winkel,-10.00,0.50,EUR,COMPLETED,89.50\nCARD_PAYMENT,Current,2026-02-03 10:00:00,,Winkel,-5.00,0.00,EUR,PENDING,\nCARD_PAYMENT,Current,2026-02-03 10:00:00,2026-02-04 10:00:00,Shop,-5.00,0.00,USD,COMPLETED,10.00\n');
  assert.deepEqual([rev.payments.length, rev.payments[0].cents, rev.payments[0].date, rev.skipped], [1, -1050, '2026-02-02', { unread: 0, currency: 1, pending: 1 }]);
  assert.deepEqual(one('KNAB EXPORT;;;;;;;;;\nRekeningnummer;Transactiedatum;Valutacode;CreditDebet;Bedrag;Tegenrekeningnummer;Tegenrekeninghouder;Valutadatum;Betaalwijze;Omschrijving\nNL00KNAB0000000001;01-02-2026;EUR;D;12,50;NL00INGB0000000002;Winkel;01-02-2026;iDEAL;boek\n'), ['2026-02-01', -1250, 'Winkel', 'NL00INGB0000000002']);
});

const camt = (entries, open, close) => `<?xml version="1.0"?><Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02"><BkToCstmrStmt><Stmt><Acct><Id><IBAN>NL00TRIO0000000001</IBAN></Id></Acct>
<Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="EUR">${open}</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal><Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="EUR">${close}</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal>${entries}</Stmt></BkToCstmrStmt></Document>`;
const entry = (amount, ind, name, text) => `<Ntry><Amt Ccy="EUR">${amount}</Amt><CdtDbtInd>${ind}</CdtDbtInd><Sts>BOOK</Sts><BookgDt><Dt>2026-04-01</Dt></BookgDt><NtryDtls><TxDtls><RltdPties><${ind === 'DBIT' ? 'Cdtr' : 'Dbtr'}><Nm>${name}</Nm></${ind === 'DBIT' ? 'Cdtr' : 'Dbtr'}></RltdPties><RmtInf><Ustrd>${text}</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>`;

test('CAMT.053: direction, names, and opening + payments = closing', () => {
  const body = entry('12.50', 'DBIT', 'Bloem &amp; Zo', 'tulpen') + entry('100.00', 'CRDT', 'Werk', 'loon');
  const res = Read.file(camt(body, '50.00', '137.50'));
  assert.deepEqual(res.payments.map((p) => [p.date, p.cents, p.name, p.text]), [['2026-04-01', -1250, 'Bloem & Zo', 'tulpen'], ['2026-04-01', 10000, 'Werk', 'loon']]);
  assert.deepEqual(res.balance, { ok: true, wrong: 0 });
  assert.equal(Read.file(camt(body, '50.00', '100.00')).balance.ok, false);
});

test('unknown files: ask for the columns, or refuse', () => {
  assert.ok(Read.file('Dag;Wat;Euro\n01-02-2026;boek;-12,50\n').ask);
  assert.ok(Read.file('Datum;Omschrijving;Bedrag\n01-02-2026;boek;12,50\n').ask, 'no sign: in and out cannot be told apart');
  assert.equal(Read.file('zomaar tekst\nnog een regel'), null);
  assert.equal(Read.file('<html><body>x</body></html>'), null);
});

test('dates', () => {
  assert.deepEqual(['20260131', '2026-01-31 10:00:00', '31-01-2026', '1/2/2026', '2026-02-30', '12,50', ''].map(Dates.parse), ['2026-01-31', '2026-01-31', '2026-01-31', '2026-02-01', null, null, null]);
  assert.equal(Dates.addMonths('2026-01-31', 1), '2026-02-28');
});

test('zip with a statement in it', async () => {
  const zlib = require('node:zlib'), name = Buffer.from('a.xml'), raw = Buffer.from(camt(entry('1.00', 'DBIT', 'A', 'b'), '2.00', '1.00')), data = zlib.deflateRawSync(raw);
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50); local.writeUInt16LE(name.length, 26);
  central.writeUInt32LE(0x02014b50); central.writeUInt16LE(8, 10); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(name.length, 28);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + data.length, 16);
  const zip = Buffer.concat([local, name, data, central, name, end]);
  const [f] = await Read.unzip(new Uint8Array(zip).buffer);
  assert.equal(Read.file(new TextDecoder().decode(f.bytes)).payments[0].cents, -100);
});

// ---------- categories, totals and regular payments ----------

const pay = (date, amount, name, more = {}) => ({ account: 'NL00INGB0000000001', date, cents: Math.round(amount * 100), name, other: '', text: '', type: '', balance: null, ...more });
const sorted = (list, rules) => Calc.categorise(Calc.merge([{ payments: list }]).payments, rules);
const cat = (name, amount = -10, more = {}, rules) => sorted([pay('2026-01-01', amount, name, more)], rules)[0].cat;

test('categories', () => {
  const cases = { 'ALBERT HEIJN 1521 BREDA NLD': 'groceries', 'bol.com b.v. via Mollie': 'shopping', 'Pathé Breda': 'leisure', 'SHELL STATION': 'transport', 'BP De Hoogte': 'transport', 'Huis Shellebel': 'none', 'CCV*CAFE DE KROEG': 'eating', 'Netflix International B.V.': 'media', 'Studentenhuisvesting De Linde': 'home', 'Oranje spaarrekening': 'own', 'AAB INZ TIKKIE': 'people', 'Jan Jansen': 'none', 'Café Noir': 'eating' };
  for (const [name, c] of Object.entries(cases)) assert.equal(cat(name), c, name);
  assert.equal(cat('Belastingdienst', 128), 'benefits');
  assert.equal(cat('Belastingdienst', -128), 'tax');
  assert.equal(cat('Bakkerij X', 400, { text: 'Salaris mei' }), 'salary');
  assert.equal(cat('Albert Heijn BV', 400, { text: 'Salaris mei' }), 'salary');
  assert.equal(cat('Albert Heijn 1521', 4, {}, { 'albert heijn': 'home' }), 'groceries', 'a choice for paying does not change money coming in');
  assert.equal(cat('PayPal Europe', -11.99, { text: 'Spotify 123' }), 'media');
  assert.equal(cat('Station Breda', -20, { type: 'GEA' }), 'cash');
  assert.equal(cat('Jan Jansen', -10, {}, { 'jan jansen': 'home' }), 'home', 'own choice wins');
});

test('money between own accounts counts as neither income nor spending; a refund lowers spending', () => {
  const list = sorted([pay('2026-01-01', -100, 'Mijn andere rekening', { other: 'NL00RABO0000000009' }), pay('2026-01-02', 100, 'Mijn ING', { account: 'NL00RABO0000000009', other: 'NL00INGB0000000001' }), pay('2026-01-03', -30, 'Zalando'), pay('2026-01-04', 10, 'Zalando'), pay('2026-01-05', 50, 'Oma')]);
  const sum = Calc.totals(list);
  assert.deepEqual([sum.income, sum.spent, sum.left, sum.own], [5000, 2000, 3000, 0]);
});

test('overlapping files: a payment in two files counts once, two equal payments in one file count twice', () => {
  const a = pay('2026-01-01', -2.5, 'Koffie'), b = pay('2026-01-02', -9, 'Boek');
  const res = Calc.merge([{ payments: [a, a] }, { payments: [a, a, b] }]);
  assert.deepEqual([res.payments.length, res.doubles], [3, 2]);
});

test('regular payments: monthly, 4 weeks, yearly, price change, stopped, and no false alarms', () => {
  const each = (from, n, step, amount, name) => Array.from({ length: n }, (_, i) => pay(step(from, i), typeof amount === 'function' ? amount(i) : amount, name));
  const month = (d, i) => Dates.addMonths(d, i), days = (n) => (d, i) => Dates.addDays(d, i * n);
  const list = sorted([...each('2025-01-31', 24, month, (i) => (i < 12 ? -9.99 : -11.99), 'Netflix'), ...each('2025-01-03', 26, days(28), -30, 'Sportschool X'), pay('2025-06-01', -60, 'Domeinnaam BV'), pay('2026-06-02', -62, 'Domeinnaam BV'),
    ...each('2025-01-10', 5, month, -5, 'Krant Y'), ...each('2025-01-05', 24, month, -2.99, 'bol.com'), pay('2025-02-11', -20, 'bol.com'), pay('2025-02-19', -45, 'bol.com'),
    ...[1, 4, 9, 11, 20, 26, 33, 34, 47].map((n) => pay(Dates.addDays('2025-03-01', n), -2.5, 'Koffie Z')), ...each('2025-01-25', 24, month, 1500, 'Werk BV')]);
  const got = Object.fromEntries(Calc.regular(list).map((r) => [r.key, r]));
  assert.deepEqual(Object.keys(got).sort(), ['bol', 'domeinnaam', 'krant y', 'netflix', 'sportschool x']);
  assert.deepEqual([got.netflix.period, got.netflix.amount, got.netflix.year, got.netflix.active, got.netflix.change], ['month', 1199, 14388, true, { from: 999, to: 1199, date: '2026-01-31' }]);
  assert.deepEqual([got['sportschool x'].period, got['sportschool x'].year], ['weeks4', 39000]);
  assert.deepEqual([got.domeinnaam.period, got.domeinnaam.next], ['year', '2027-06-02']);
  assert.equal(got['krant y'].active, false);
  assert.equal(got.bol.amount, 299);
  assert.deepEqual(Calc.regular(list, ['netflix']).some((r) => r.key === 'netflix'), false);
});

test('months without payments are kept, and months add up to the whole', () => {
  const list = sorted([pay('2025-11-05', -10, 'A'), pay('2026-02-05', -20, 'B')]);
  assert.deepEqual(Calc.months(list).map((m) => [m.month, m.spent]), [['2025-11', 1000], ['2025-12', 0], ['2026-01', 0], ['2026-02', 2000]]);
  const all = Calc.categorise(Calc.merge([Read.file(Example.text)]).payments);
  assert.equal(Calc.months(all).reduce((a, m) => a + m.income - m.spent - m.own, 0), all.reduce((a, p) => a + p.cents, 0));
  assert.ok(Object.values(CATEGORIES).length === Object.keys(TEXT.nl).filter((k) => k.startsWith('c_')).length);
});

// ---------- the same in every tool: keep these ----------

test('tables: separators, quotes and numbers', () => {
  assert.deepEqual(Kit.parseCsv('\uFEFFa;b\r\n"x;1";"say ""hi"""\r\n\r\n'), [['a', 'b'], ['x;1', 'say "hi"']]);
  assert.deepEqual(Kit.parseCsv('a,b\n1,\n'), [['a', 'b'], ['1', '']]);
  assert.deepEqual(['12,4', '1.234,5', '1,234.5', '1.234.567', '-0.5', '1e-3', 'A1', '', '1,2,3'].map(Kit.number), [12.4, 1234.5, 1234.5, 1234567, -0.5, 0.001, null, null, null]);
  assert.equal(Kit.toCsv([['a;b', 1.5, '=1+1', '-3', null]], 'nl'), `\uFEFF"a;b";1,5;'=1+1;-3;\r\n`);
  assert.ok(Kit.isNewer('1.10.0', '1.9.3') && !Kit.isNewer('1.0.0', '1.0.0') && !Kit.isNewer('0.9.9', '1.0.0'));
});

test('Dutch and English have the same texts, and every text that is used exists', () => {
  const gaps = (s) => [...JSON.stringify(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const T of [TEXT, KIT_TEXT]) {
    assert.deepEqual(Object.keys(T.nl).sort(), Object.keys(T.en).sort());
    for (const k of Object.keys(T.nl)) {
      assert.deepEqual(gaps(T.nl[k]), gaps(T.en[k]), k);
      assert.equal(Array.isArray(T.nl[k]) && T.nl[k].length, Array.isArray(T.en[k]) && T.en[k].length, k);
    }
  }
  const source = read('index.html') + read('app.js') + read('kit.js');
  for (const [, k] of source.matchAll(/(?:data-t="|\bt\(')(\w+)["']/g)) if (!k.endsWith('_')) assert.ok(k in TEXT.nl || k in KIT_TEXT.nl, k);
});

test('every element that the code asks for is on the page', () => {
  const html = read('index.html');
  for (const [, id] of (read('app.js') + read('kit.js')).matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test('the build is one file that loads nothing from elsewhere', () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const html = read(`dist/${TOOL.file}`);
  assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href="(?!data:)|@import/);
});
