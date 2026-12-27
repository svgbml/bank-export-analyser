'use strict';
// Reads bank exports into payments. Works without a screen, so that test.js can run it.
// A payment: { account, date: '2026-01-31', cents: -1250, name, other: IBAN of the other side, text, type, balance: cents or null }
const DAY = 864e5;
const Dates = {
  parse(s) { // 20260131, 2026-01-31 (with or without a time), 31-01-2026, 31/01/2026
    s = String(s ?? '').trim();
    let m, y, mo, d;
    if ((m = /^(\d{4})-?(\d{2})-?(\d{2})(?:$|[ T])/.exec(s))) [, y, mo, d] = m;
    else if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:$|[ T,])/.exec(s))) [, d, mo, y] = m;
    else return null;
    const t = new Date(Date.UTC(+y, mo - 1, +d));
    return +y >= 1980 && +y < 2100 && t.getUTCMonth() === mo - 1 && t.getUTCDate() === +d ? t.toISOString().slice(0, 10) : null;
  },
  days: (iso) => Date.parse(iso) / DAY,
  addDays: (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10),
  addMonths(iso, n) { // 31 January plus a month is 28 or 29 February
    const [y, m, d] = iso.split('-').map(Number), last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
  },
};
const cents = (s) => { const n = Kit.number(String(s ?? '').replace(/€|EUR/g, '').replace('\u2212', '-')); return n === null ? null : Math.round(n * 100); };
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const iban = (s) => String(s ?? '').replace(/\s/g, '').toUpperCase();

// Column names that banks use. The first name in a list that is in the file wins.
const COLUMNS = {
  date: ['datum', 'date', 'transactiedatum', 'transaction date', 'boekdatum', 'boekingsdatum', 'booking date', 'completed date'],
  amount: ['bedrag (eur)', 'amount (eur)', 'bedrag', 'amount', 'transactiebedrag', 'bedrag bij/af'],
  sign: ['af bij', 'af/bij', 'bij/af', 'debit/credit', 'creditdebet', 'credit/debet', 'credit/debit'],
  name: ['naam / omschrijving', 'name / description', 'naam tegenpartij', 'tegenrekeninghouder', 'naam', 'name', 'payee', 'partner name'],
  other: ['tegenrekening', 'counterparty', 'tegenrekening iban/bban', 'tegenrekeningnummer', 'van / naar', 'partner iban'],
  account: ['rekening', 'iban/bban', 'account', 'rekeningnummer', 'je rekening', 'product'],
  text: ['mededelingen', 'notifications', 'omschrijving', 'omschrijving-1', 'description', 'payment reference'],
  type: ['mutatiesoort', 'transaction type', 'betaalwijze', 'code', 'type'],
  balance: ['saldo na mutatie', 'resulting balance', 'saldo na trn', 'balance', 'saldo'],
  currency: ['munt', 'valutacode', 'currency', 'valuta'],
  fee: ['fee'], state: ['state'],
};
const minus = (s) => /^(af|d|debit|debet|dbit|-)$/i.test(s.trim());
const plus = (s) => /^(bij|c|credit|crdt|\+)$/i.test(s.trim());

const Read = {
  // ABN AMRO puts everything in one text, in one of three shapes.
  abnText(raw) {
    const s = String(raw ?? '');
    if (/^\s*\/(TRTP|RTYP)\//.test(s)) {
      const part = {}, bits = s.split(/\/(TRTP|RTYP|IBAN|BIC|NAME|REMI|EREF|MARF|CSID|ORDP|BENM|ID|PREF|SVCL)\//);
      for (let i = 1; i < bits.length; i += 2) part[bits[i]] ??= clean(bits[i + 1]);
      return { type: part.TRTP ?? part.RTYP ?? '', name: part.NAME ?? '', other: iban(part.IBAN), text: part.REMI || part.EREF || '' };
    }
    if (/^\s*SEPA /i.test(s)) {
      const get = (k) => clean(new RegExp(`\\b${k}:\\s*(.+?)(?=\\s+(?:IBAN|BIC|Naam|Omschrijving|Kenmerk|Machtiging|Incassant|Voor):|$)`, 'is').exec(s)?.[1]);
      return { type: clean(/^\s*(SEPA .+?)(?=\s{2,}|\s+(?:IBAN|Incassant):|$)/is.exec(s)?.[1]), name: get('Naam'), other: iban(get('IBAN')), text: get('Omschrijving') || get('Kenmerk') };
    }
    const m = /^\s*(BEA|GEA|eCom)[, ]\s*(?:(?:Betaalpas|Apple Pay|Google Pay|Creditcard)\s+)?(?:NR:\S+\s+\d\d\.\d\d\.\d\d\/\d\d[.:]\d\d\s+)?(.+?)(?:,\s*PAS\s?\d+|\s+NR:|$)/is.exec(s);
    if (m) return { type: m[1].toUpperCase(), name: clean(m[2]), other: '', text: clean(s) };
    return { type: '', name: clean(s.split(/\s{2,}/)[0]).slice(0, 70), other: '', text: clean(s) };
  },
  // Which column holds what: { date: 0, amount: 6, ... }; text can be several columns.
  mapHeader(row) {
    const names = row.map((c) => clean(c).toLowerCase()), map = {};
    for (const [k, options] of Object.entries(COLUMNS)) {
      const hit = options.find((o) => names.includes(o));
      if (hit) map[k] = names.indexOf(hit);
    }
    if (map.text !== undefined) {
      map.text = [map.text];
      if (names[map.text[0]] === 'omschrijving-1') for (const n of ['omschrijving-2', 'omschrijving-3']) if (names.includes(n)) map.text.push(names.indexOf(n));
    }
    return map;
  },
  bankName(row) {
    const has = (...n) => n.every((x) => row.some((c) => clean(c).toLowerCase() === x));
    if (has('af bij', 'mededelingen') || has('debit/credit', 'notifications')) return 'ING';
    if (has('iban/bban', 'volgnr')) return 'Rabobank';
    if (has('interest date', 'counterparty')) return 'bunq';
    if (has('started date', 'completed date', 'state')) return 'Revolut';
    if (has('creditdebet', 'tegenrekeninghouder')) return 'Knab';
    return '';
  },
  // Rows to payments, with a column map. Also counts what was left out, so that nothing disappears silently.
  rows(rows, map, opts = {}) {
    const out = [], skipped = { unread: 0, currency: 0, pending: 0 };
    const at = (r, k) => (map[k] === undefined || map[k] < 0 ? '' : clean(r[map[k]]));
    for (const r of rows) {
      if (map.state !== undefined && at(r, 'state') && !/^(completed|voltooid)$/i.test(at(r, 'state'))) { skipped.pending++; continue; }
      const date = Dates.parse(at(r, 'date'));
      let amount = cents(at(r, 'amount'));
      if (!date || amount === null) { skipped.unread++; continue; }
      if (at(r, 'currency') && !/^(eur|euro|€)$/i.test(at(r, 'currency'))) { skipped.currency++; continue; }
      const sign = at(r, 'sign');
      if (sign) {
        if (!minus(sign) && !plus(sign)) { skipped.unread++; continue; }
        amount = minus(sign) ? -Math.abs(amount) : Math.abs(amount);
      }
      amount -= Math.abs(cents(at(r, 'fee')) ?? 0);
      const text = clean((map.text ?? []).map((i) => r[i] ?? '').join(' '));
      let balance = cents(at(r, 'balance'));
      if (opts.balanceBefore && balance !== null) balance += amount;
      out.push({ account: iban(at(r, 'account')), date, cents: amount, name: at(r, 'name') || text, other: iban(at(r, 'other')), text, type: at(r, 'type'), balance });
    }
    return { payments: out, skipped };
  },
  // Text of a CSV or tab file. Returns { bank, payments, skipped }, or { ask: rows } if a person has to point out the columns.
  table(text) {
    const rows = Kit.parseCsv(text);
    if (!rows.length) return null;
    const [f] = rows;
    // ABN AMRO: tabs, no column names: account, currency, date, balance before, balance after, interest date, amount, text
    if (f.length >= 8 && /^\d{6,10}$|^[A-Z]{2}\d\d/.test(f[0]) && /^[A-Z]{3}$/.test(f[1]) && Dates.parse(f[2]) && cents(f[6]) !== null) {
      const res = Read.rows(rows, { account: 0, currency: 1, date: 2, balance: 4, amount: 6 });
      const texts = rows.filter((r) => Dates.parse(r[2]) && cents(r[6]) !== null && /^EUR$/.test(clean(r[1]))).map((r) => Read.abnText(r[7]));
      res.payments.forEach((p, i) => Object.assign(p, texts[i]));
      return { bank: 'ABN AMRO', ...res };
    }
    // ASN, SNS, RegioBank: no column names. Some files have three address columns after the name, so the currency marks the place.
    if (Dates.parse(f[0]) && /^[A-Z]{2}\d\d[A-Z0-9 ]+$/.test(clean(f[1]))) {
      const i = f.findIndex((c, k) => k >= 3 && /^[A-Z]{3}$/.test(clean(c)) && cents(f[k + 1]) !== null && /^[A-Z]{3}$/.test(clean(f[k + 2])) && cents(f[k + 3]) !== null);
      if (i > 0) return { bank: 'ASN / SNS', ...Read.rows(rows, { date: 0, account: 1, other: 2, name: 3, balance: i + 1, currency: i + 2, amount: i + 3, type: i + 7, text: [i + 10] }, { balanceBefore: true }) };
    }
    for (let h = 0; h < Math.min(rows.length, 15); h++) { // some banks put a few lines above the column names
      const map = Read.mapHeader(rows[h]);
      if (map.date === undefined || map.amount === undefined) continue;
      const bank = Read.bankName(rows[h]), res = Read.rows(rows.slice(h + 1), map);
      // Without a minus sign and without an in/out column, money in and money out cannot be told apart.
      if (!res.payments.length || (!bank && map.sign === undefined && res.payments.every((p) => p.cents >= 0))) break;
      return { bank, ...res };
    }
    return rows.length > 1 && Math.max(...rows.slice(0, 20).map((r) => r.length)) > 2 ? { ask: rows } : null;
  },
  // A very small XML reader: enough for bank statements, and it never loads anything.
  xml(text) {
    const root = { n: '', kids: [], t: '' }, stack = [root];
    const plain = (s) => s.replace(/&(#x[\da-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, e) => (e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[e.toLowerCase()]));
    for (const m of text.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)(?:[\w.-]+:)?([\w.-]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g)) {
      const top = stack.at(-1);
      if (m[1] !== undefined) top.t += m[1];
      else if (m[6] !== undefined) top.t += plain(m[6]);
      else if (m[3]) {
        if (m[2]) { if (stack.length > 1) stack.pop(); } else {
          const node = { n: m[3], kids: [], t: '', attrs: m[4] };
          top.kids.push(node);
          if (!m[5]) stack.push(node);
        }
      }
    }
    return root;
  },
  // CAMT.053, the statement format that all Dutch banks share (ISO 20022).
  camt(text) {
    const all = (node, ...path) => path.reduce((nodes, n) => nodes.flatMap((x) => x.kids.filter((k) => k.n === n)), [node]);
    const get = (node, ...path) => clean(all(node, ...path)[0]?.t);
    const doc = all(Read.xml(text), 'Document')[0];
    const statements = doc ? [...all(doc, 'BkToCstmrStmt', 'Stmt'), ...all(doc, 'BkToCstmrAcctRpt', 'Rpt')] : [];
    if (!statements.length) return null;
    const payments = [], skipped = { unread: 0, currency: 0, pending: 0 };
    let checked = 0, wrong = 0;
    for (const st of statements) {
      const account = iban(get(st, 'Acct', 'Id', 'IBAN') || get(st, 'Acct', 'Id', 'Othr', 'Id'));
      let sum = 0;
      for (const e of all(st, 'Ntry')) {
        const amt = all(e, 'Amt')[0], value = cents(amt?.t), out = get(e, 'CdtDbtInd') === 'DBIT';
        const date = Dates.parse(get(e, 'BookgDt', 'Dt') || get(e, 'BookgDt', 'DtTm') || get(e, 'ValDt', 'Dt') || get(e, 'ValDt', 'DtTm'));
        if ((get(e, 'Sts', 'Cd') || get(e, 'Sts')) === 'PDNG') { skipped.pending++; continue; }
        if (!date || value === null) { skipped.unread++; continue; }
        if (!/Ccy\s*=\s*["']EUR["']/.test(amt.attrs)) { skipped.currency++; continue; }
        const c = out ? -value : value;
        sum += c;
        const tx = all(e, 'NtryDtls', 'TxDtls'), side = out ? 'Cdtr' : 'Dbtr', first = tx[0] ?? e;
        const extra = clean(get(e, 'AddtlNtryInf') || get(first, 'AddtlTxInf'));
        let name = get(first, 'RltdPties', side, 'Nm') || get(first, 'RltdPties', side, 'Pty', 'Nm');
        let info = clean(all(first, 'RmtInf', 'Ustrd').map((x) => x.t).join(' ')) || extra;
        let other = iban(get(first, 'RltdPties', `${side}Acct`, 'Id', 'IBAN')), type = get(e, 'BkTxCd', 'Prtry', 'Cd');
        if (tx.length > 1) { name = ''; other = ''; info = extra || info; } // a batch: one booking for many payments
        if (!name) { const a = Read.abnText(extra || info); name = a.name; other ||= a.other; info = a.text || info; type = a.type || type; }
        payments.push({ account, date, cents: c, name: name || info, other, text: info, type, balance: null });
      }
      const bal = (...codes) => { const b = all(st, 'Bal').find((x) => codes.includes(get(x, 'Tp', 'CdOrPrtry', 'Cd'))); return b ? cents(get(b, 'Amt')) * (get(b, 'CdtDbtInd') === 'DBIT' ? -1 : 1) : null; };
      const open = bal('OPBD', 'PRCD'), close = bal('CLBD');
      if (open !== null && close !== null) { checked++; if (open + sum !== close) wrong++; }
    }
    return { bank: 'CAMT.053', payments, skipped, balance: checked ? { ok: wrong === 0, wrong } : null };
  },
  // Does every balance follow from the one before it? Then no payment is missing and every amount was read correctly.
  checkBalance(payments) {
    let wrong = 0, steps = 0;
    for (const account of new Set(payments.map((p) => p.account))) {
      const list = payments.filter((p) => p.account === account && p.balance !== null);
      if (list.length < 2) continue;
      const count = (l) => l.slice(1).filter((p, i) => l[i].balance + p.cents !== p.balance).length;
      wrong += Math.min(count(list), count([...list].reverse())); // some banks start with the newest payment
      steps += list.length - 1;
    }
    return steps ? { ok: wrong === 0, wrong } : null;
  },
  file(text) {
    const res = /^\uFEFF?\s*</.test(text) ? Read.camt(text) : Read.table(text);
    if (res?.payments) res.balance ??= Read.checkBalance(res.payments);
    return res?.payments && !res.payments.length ? null : res;
  },
  // A zip with statements, as some banks deliver CAMT.053. Returns [{ name, bytes }].
  async unzip(buffer) {
    const v = new DataView(buffer), files = [];
    let end = buffer.byteLength - 22, total = 0;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('zip');
    let p = v.getUint32(end + 16, true);
    for (let i = v.getUint16(end + 10, true); i > 0; i--) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
      const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buffer, p + 46, n));
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!/\.(xml|csv|tab|txt)$/i.test(name) || /^__MACOSX/.test(name)) continue;
      if (flags & 1 || (method !== 0 && method !== 8) || (total += full) > 3e8) throw new Error('zip');
      const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = new Blob([new Uint8Array(buffer, start, size)]);
      files.push({ name, bytes: await new Response(method ? data.stream().pipeThrough(new DecompressionStream('deflate-raw')) : data).arrayBuffer() });
    }
    return files;
  },
};
Object.assign(globalThis, { Read, Dates });
