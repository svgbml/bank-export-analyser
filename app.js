'use strict';
// The screen. kit.js supplies $, el, t, num, download, readText, onFiles, seal, recall and remember.
const PAGE = 100;
const state = { files: [], payments: [], doubles: 0, rules: {}, ignored: [], single: {}, period: 'all', cat: '', find: '', rows: PAGE, queue: [], ask: null, message: null, changed: null };
if (recall('keep', true)) { state.rules = recall('rules', {}); state.ignored = recall('ignored', []); }

const locale = () => (lang === 'nl' ? 'nl-NL' : 'en-GB');
const euro = (c, digits = 2) => (c < 0 ? '\u2212' : '') + (Math.abs(c) / 100).toLocaleString(locale(), { style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits });
const day = (iso) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthName = (m, style = 'long') => new Date(`${m}-01`).toLocaleDateString(locale(), { month: style, year: style === 'long' ? 'numeric' : undefined, timeZone: 'UTC' });
const catName = (c) => t(`c_${c}`);
const store = () => { if (recall('keep', true)) { remember('rules', state.rules); remember('ignored', state.ignored); } };

function inPeriod() {
  const p = state.period, all = state.payments;
  if (p === 'all') return all;
  if (p === 'last12') { const from = Dates.addMonths(all[0].date, -12); return all.filter((x) => x.date > from); }
  return all.filter((x) => x.date.startsWith(p));
}
function update() { Calc.categorise(state.payments, state.rules, state.single); render(); }

// ---------- opening files ----------
function take(name, res) {
  state.files.push({ name, ...res });
  Object.assign(state, Calc.merge(state.files));
  state.single = {};
  state.changed = null;
}
async function open(files) {
  if (state.files.some((f) => f.example)) state.files = [];
  state.message = null;
  for (const file of files) {
    try {
      if (/\.zip$/i.test(file.name)) {
        const parts = await Read.unzip(await file.arrayBuffer());
        if (!parts.length) throw new Error('empty');
        for (const p of parts) state.queue.push({ name: p.name.split('/').pop(), text: await readText(new Blob([p.bytes])) });
      } else state.queue.push({ name: file.name, text: await readText(file) });
    } catch { state.message = ['bad', { name: file.name }]; }
  }
  next();
}
function next() { // reads the queue, and stops at a file for which a person has to point out the columns
  state.ask = null;
  while (state.queue.length && !state.ask) {
    const { name, text } = state.queue.shift(), res = Read.file(text);
    if (res?.ask) state.ask = { name, rows: res.ask, roles: guess(res.ask) };
    else if (res) take(name, res);
    else state.message = ['bad', { name }];
  }
  update();
}
const ROLES = ['none', 'date', 'amount', 'sign', 'name', 'other', 'account', 'text', 'type', 'balance', 'currency'];
function guess(rows) {
  const map = Read.mapHeader(rows[0]), width = Math.max(...rows.slice(0, 20).map((r) => r.length));
  return Array.from({ length: width }, (_, i) => ROLES.find((r) => map[r] === i || (r === 'text' && map.text?.includes(i))) ?? 'none');
}
function renderMap() {
  $('map').hidden = !state.ask;
  if (!state.ask) return;
  const { name, rows, roles } = state.ask;
  $('mapTitle').textContent = t('mapTitle', { name });
  $('mapRoles').replaceChildren(...roles.map((role, i) => {
    const s = el('select', { ariaLabel: t('mapColumn', { n: i + 1 }) }, ...ROLES.map((r) => el('option', { value: r }, t(`r_${r}`))));
    s.value = role;
    s.onchange = () => { roles[i] = s.value; };
    return el('th', {}, s);
  }));
  $('mapRows').replaceChildren(...rows.slice(0, 6).map((r) => el('tr', {}, ...roles.map((_, i) => el('td', {}, r[i] ?? '')))));
}
$('mapUse').onclick = () => {
  const { name, rows, roles } = state.ask, map = {};
  if (['date', 'amount'].some((r) => roles.filter((x) => x === r).length !== 1)) { state.message = ['mapNeed']; return render(); }
  roles.forEach((r, i) => { if (r === 'text') (map.text ??= []).push(i); else if (r !== 'none') map[r] ??= i; });
  const res = Read.rows(Dates.parse(rows[0][map.date]) ? rows : rows.slice(1), map); // without the line with column names
  if (!res.payments.length) { state.message = ['mapFail']; return render(); }
  state.message = null;
  take(name, { bank: '', ...res, balance: Read.checkBalance(res.payments) });
  next();
};
$('mapSkip').onclick = () => { state.message = null; next(); };

// ---------- the parts of the page ----------
// The lines of a banknote. Their height follows the spending per month.
function renderLines(months) {
  const v = months.length > 1 ? months.map((m) => Math.max(0, m.spent)) : [4, 6, 5, 8, 6, 9, 7, 5, 8, 6], top = Math.max(...v, 1);
  const paths = [];
  for (let k = 0; k < 26; k++) {
    let d = '';
    for (let i = 0; i <= 150; i++) {
      const x = i / 150, at = x * (v.length - 1), a = Math.floor(at), f = (1 - Math.cos((at - a) * Math.PI)) / 2;
      const h = 25 + 95 * ((v[a] * (1 - f) + (v[a + 1] ?? v[a]) * f) / top);
      d += `${i ? 'L' : 'M'}${(x * 900).toFixed(0)} ${(130 + h * Math.sin(x * 11 + k * 0.121) * Math.cos(k * 0.121 - x * 3)).toFixed(1)}`;
    }
    paths.push(`<path d="${d}"/>`);
  }
  $('lines').innerHTML = paths.join('');
}
function renderPeriod(months) {
  const years = [...new Set(months.map((m) => m.month.slice(0, 4)))].reverse(), option = (v, s) => el('option', { value: v }, s);
  $('period').replaceChildren(option('all', t('all')), ...(months.length > 12 ? [option('last12', t('last12'))] : []), ...(years.length > 1 ? years.map((y) => option(y, y)) : []), ...months.map((m) => option(m.month, monthName(m.month))).reverse());
  $('period').value = state.period;
}
function renderSum(list, sum) {
  $('verdict').textContent = `${t('verdict', { spent: euro(sum.spent), income: euro(sum.income) })} ${t(sum.left >= 0 ? 'leftOver' : 'short', { left: euro(Math.abs(sum.left)) })}`;
  const { months } = list.length ? Calc.span(list) : { months: 0 };
  $('verdict2').textContent = [months > 1.5 && t('perMonth', { spent: euro(sum.spent / months) }), sum.own && t(sum.own > 0 ? 'toOwn' : 'fromOwn', { own: euro(Math.abs(sum.own)) })].filter(Boolean).join(' ');
}
function renderFiles() {
  const lines = state.files.map((f) => {
    const dates = f.payments.map((p) => p.date).sort(), s = f.skipped;
    return el('li', {}, t('file', { name: f.name, bank: f.bank ? `${f.bank}, ` : '', n: num(f.payments.length), from: day(dates[0]), to: day(dates.at(-1)) }), ' ',
      el('span', { className: f.balance?.ok ? 'good' : f.balance ? 'warn' : 'dim' }, f.balance ? t(f.balance.ok ? 'balanceOk' : 'balanceBad', { n: f.balance.wrong }) : t('balanceNone')),
      ...[['skippedUnread', s.unread], ['skippedCurrency', s.currency], ['skippedPending', s.pending]].filter((x) => x[1]).map(([k, n]) => el('span', { className: 'warn' }, ' ', t(k, { n }))));
  });
  if (state.doubles) lines.push(el('li', {}, t('doubles', { n: num(state.doubles) })));
  $('opened').replaceChildren(...lines);
}
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((k) => k * p >= v) * p; };
function renderMonths(months) {
  const top = nice(Math.max(...months.map((m) => Math.max(m.income, m.spent)), 100)), { from, to } = Calc.span(state.payments);
  const part = (m) => (m === from.slice(0, 7) && from.slice(8) > '03') || (m === to.slice(0, 7) && to < Dates.addDays(Dates.addMonths(`${m}-01`, 1), -3));
  $('axis').replaceChildren(...[1, 0.5, 0].map((f) => el('span', {}, euro(top * f, 0))));
  $('bars').replaceChildren(...months.map((m, i) => {
    const bar = (cls, v) => { const b = el('i', { className: cls }); b.style.height = `${Math.max(0, v / top) * 100}%`; return b; };
    const label = `${monthName(m.month)}${part(m.month) ? ` (${t('partMonth')})` : ''}\n${t('moneyIn')} ${euro(m.income)}\n${t('moneyOut')} ${euro(m.spent)}\n${t('left')} ${euro(m.left)}`;
    const b = el('button', { type: 'button', ariaLabel: label.replaceAll('\n', ', '), ariaPressed: String(state.period === m.month) }, el('span', { className: 'pair' }, bar('in', m.income), bar('out', m.spent)),
      el('span', { className: 'name' }, monthName(m.month, 'short'), el('small', {}, i === 0 || m.month.endsWith('-01') ? m.month.slice(0, 4) : '')));
    b.dataset.tip = label;
    b.onclick = () => { state.period = state.period === m.month ? 'all' : m.month; state.rows = PAGE; render(); [...$('bars').children][i].focus(); };
    return b;
  }));
  $('monthRows').replaceChildren(...months.map((m) => el('tr', {}, el('th', { scope: 'row' }, monthName(m.month), part(m.month) ? ` (${t('partMonth')})` : ''), ...[m.income, m.spent, m.left].map((v) => el('td', { className: 'n' }, euro(v))))));
}
function renderCats(sum) {
  const list = Object.entries(sum.cats).filter(([c, v]) => CATEGORIES[c] === 'out' && v < 0).map(([c, v]) => [c, -v]).sort((a, b) => b[1] - a[1]);
  const one = /^\d{4}-\d\d$/.test(state.period), span = Calc.span(state.payments), all = Calc.totals(state.payments).cats;
  const mean = (c) => (one && span.months >= 2 ? Math.max(0, -(all[c] ?? 0) / span.months) : 0);
  const back = Object.entries(sum.cats).filter(([c, v]) => CATEGORIES[c] === 'out' && v > 0).reduce((a, [, v]) => a + v, 0);
  const top = Math.max(...list.map(([c, v]) => Math.max(v, mean(c))), 1), total = list.reduce((a, [, v]) => a + v, 0);
  $('cTitle').textContent = t('catsTitle');
  $('cNote').textContent = list.length ? [t('catsNote'), one && span.months >= 2 && t('catsMark'), back && t('catsBack', { back: euro(back) })].filter(Boolean).join(' ') : t('noSpending');
  $('cats').replaceChildren(...list.map(([c, v]) => {
    const fill = el('i', { className: 'fill' }), track = el('span', { className: 'track' }, fill);
    fill.style.width = `${(v / top) * 100}%`;
    if (mean(c)) { const mark = el('i', { className: 'mean' }); mark.style.left = `${(mean(c) / top) * 100}%`; track.append(mark); }
    const b = el('button', { type: 'button', ariaPressed: String(state.cat === c) }, el('span', { className: 'cat' }, catName(c)), track, el('span', { className: 'n' }, euro(v)), el('span', { className: 'n dim' }, v / total < 0.01 ? '<1%' : `${num((v / total) * 100, 0)}%`));
    b.onclick = () => { state.cat = state.cat === c ? '' : c; state.find = ''; $('search').value = ''; state.rows = PAGE; render(); if (state.cat) $('list').scrollIntoView(); };
    return el('li', {}, b);
  }));
}
const narrow = (k) => el('small', { className: 'narrow' }, t(k)); // the column name, on a phone
function renderRegular() {
  const all = Calc.regular(state.payments, state.ignored), live = all.filter((r) => r.active), year = live.reduce((a, r) => a + r.year, 0);
  $('rSum').textContent = all.length ? t('regularSum', { n: live.length, year: euro(year), month: euro(year / 12) }) : t('regularNone');
  $('rTable').hidden = !all.length;
  $('regular').replaceChildren(...all.map((r) => {
    const x = el('button', { type: 'button', ariaLabel: t('removeWho', { who: r.label }) }, t('remove'));
    x.onclick = () => { state.ignored.push(r.key); store(); render(); $('restore').focus(); };
    const note = r.change && el('small', { className: r.change.to > r.change.from ? 'warn' : 'good' }, t(r.change.to > r.change.from ? 'dearer' : 'cheaper', { date: day(r.change.date), from: euro(r.change.from) }));
    return el('tr', { className: r.active ? '' : 'off' }, el('th', { scope: 'row' }, r.label, el('small', {}, catName(r.cat))),
      el('td', {}, t(`p_${r.period}`), el('small', {}, t('seen', { n: r.count }))), el('td', { className: 'n' }, euro(r.amount), ...(r.varies ? [el('small', {}, t('varies'))] : []), ...(note ? [note] : [])),
      el('td', { className: 'n' }, r.active ? euro(r.year) : '', ...(r.active ? [narrow('perYear')] : [])), el('td', {}, ...(r.active ? [narrow('nextPay')] : []), r.active ? day(r.next) : t('stopped', { date: day(r.last) })), el('td', {}, x));
  }));
  $('restore').hidden = !state.ignored.length;
  $('restore').textContent = t('restore', { n: state.ignored.length });
}
const chosen = () => {
  const find = state.find.trim().toLowerCase();
  return inPeriod().filter((p) => (!state.cat || p.cat === state.cat) && (!find || `${p.name} ${p.text} ${p.label} ${euro(p.cents)} ${(p.cents / 100).toFixed(2)}`.toLowerCase().includes(find)));
};
function catSelect(p) {
  const s = el('select', { ariaLabel: t('catFor', { who: p.label }) }, ...Object.keys(CATEGORIES).map((c) => el('option', { value: c }, catName(c))));
  s.value = p.cat;
  s.onchange = () => {
    const c = s.value;
    state.changed = { p, cat: c, before: p.cat, had: state.rules[Calc.ruleKey(p)], one: false };
    delete state.single[p.id];
    state.rules[Calc.ruleKey(p)] = c;
    store();
    update();
  };
  return s;
}
function renderList() {
  const list = chosen();
  $('lTitle').textContent = list.length === 1 ? t('listOne') : t('listTitle', { n: num(list.length) });
  $('catFilter').replaceChildren(el('option', { value: '' }, t('allCats')), ...Object.keys(CATEGORIES).map((c) => el('option', { value: c }, catName(c))));
  $('catFilter').value = state.cat;
  $('rows').replaceChildren(...list.slice(0, state.rows).map((p) => el('tr', {}, el('td', { className: 'date' }, day(p.date)), el('td', {}, p.name || '?', ...(p.text && p.text !== p.name ? [el('small', {}, p.text)] : [])),
    el('td', {}, catSelect(p)), el('td', { className: `n${p.cents > 0 ? ' plus' : ''}` }, (p.cents > 0 ? '+' : '') + euro(p.cents)))));
  if (!list.length) $('rows').append(el('tr', {}, el('td', { colSpan: 4 }, t('noRows'))));
  $('moreRows').hidden = list.length <= state.rows;
  $('moreRows').textContent = t('moreRows', { n: num(list.length - state.rows) });
  const ch = state.changed;
  $('changed').replaceChildren();
  if (!ch) return;
  const undoRule = () => { if (ch.had) state.rules[Calc.ruleKey(ch.p)] = ch.had; else delete state.rules[Calc.ruleKey(ch.p)]; store(); };
  const only = el('button', { type: 'button' }, t('onlyThis')), undo = el('button', { type: 'button' }, t('undo'));
  only.onclick = () => { undoRule(); state.single[ch.p.id] = ch.cat; ch.one = true; update(); };
  undo.onclick = () => { if (ch.one) delete state.single[ch.p.id]; else undoRule(); state.changed = null; update(); };
  const n = state.payments.filter((p) => Calc.ruleKey(p) === Calc.ruleKey(ch.p)).length;
  $('changed').append(el('p', {}, t(ch.one ? 'changedOne' : 'changed', { who: ch.p.label, cat: catName(ch.cat), n: num(n) })), ...(n > 1 && !ch.one ? [only] : []), undo);
}
function render() { // also called by kit.js at the start and after a change of language
  const full = state.payments.length > 0;
  $('start').hidden = full;
  $('how').hidden = full || !!state.ask;
  $('sum').hidden = $('work').hidden = $('more').hidden = !full;
  $('clear').disabled = !full && !state.ask;
  $('status').textContent = state.message ? t(...state.message) : '';
  $('howList').replaceChildren(...TEXT[lang].howList.map((x) => el('li', {}, x)));
  $('keep').checked = recall('keep', true);
  $('rulesInfo').textContent = t('rulesInfo', { n: Object.keys(recall('rules', {})).length + recall('ignored', []).length });
  document.body.classList.toggle('full', full);
  renderMap();
  const months = Calc.months(state.payments);
  renderLines(months);
  if (!full) return;
  const list = inPeriod(), sum = Calc.totals(list);
  renderPeriod(months); renderSum(list, sum); renderFiles(); renderMonths(months); renderCats(sum); renderRegular(); renderList();
}

// ---------- controls ----------
$('example').onclick = () => { take(Example.name, { ...Read.file(Example.text), example: true }); update(); scrollTo(0, 0); };
$('more').onclick = () => $('files').click();
$('period').onchange = () => { state.period = $('period').value; state.rows = PAGE; render(); };
$('search').oninput = () => { state.find = $('search').value; state.rows = PAGE; renderList(); };
$('catFilter').onchange = () => { state.cat = $('catFilter').value; state.rows = PAGE; render(); };
$('moreRows').onclick = () => { state.rows += PAGE; renderList(); };
$('restore').onclick = () => { state.ignored = []; store(); render(); };
$('keep').onchange = () => { const on = $('keep').checked; remember('keep', on); if (on) store(); else { remember('rules', {}); remember('ignored', []); } render(); };
$('save').onclick = () => download(t('outFile'), Kit.toCsv([['date', 'who', 'text', 'category', 'amount', 'account'].map((k) => t(k)), ...chosen().map((p) => [p.date, p.name, p.text, catName(p.cat), p.cents / 100, p.account])], lang));
const tip = $('tip');
const showTip = (e) => {
  const b = e.target.closest?.('[data-tip]');
  tip.hidden = !b;
  if (!b) return;
  tip.textContent = b.dataset.tip;
  const r = b.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
  tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 6)}px`;
};
for (const ev of ['mouseover', 'focusin']) document.addEventListener(ev, showTip);
addEventListener('scroll', () => { tip.hidden = true; }, true);
onFiles(open);
start();
