'use strict';
// Categories, regular payments and totals. No screen here, so that test.js can run it.

// kind: 'out' is spending, 'in' is income, 'own' is money that stays yours and counts as neither.
const CATEGORIES = {
  groceries: 'out', eating: 'out', shopping: 'out', transport: 'out', home: 'out', telecom: 'out', media: 'out', health: 'out', insurance: 'out',
  sport: 'out', leisure: 'out', travel: 'out', education: 'out', tax: 'out', people: 'out', cash: 'out', bank: 'out', none: 'out',
  salary: 'in', benefits: 'in', income: 'in', own: 'own',
};
// Names of shops and companies. The part that matches also groups the payments, so 'Jumbo Breda' and 'JUMBO 3312' are one shop.
const BRANDS = [
  ['groceries', /\b(albert heijn|ah to go|jumbo|lidl|aldi|plus supermarkt|plus (?=\d)|dirk vd broek|dirk van den broek|dekamarkt|vomar|hoogvliet|nettorama|coop supermarkt|spar|picnic|ekoplaza|odin|boni|poiesz|jan linders|boon'?s markt|hellofresh|crisp|flink|gall ?& ?gall|too good to go)\b/i],
  ['eating', /\b(thuisbezorgd|takeaway\.com|uber ?\*? ?eats|deliveroo|mcdonald'?s|burger king|kfc|subway|domino'?s|new york pizza|starbucks|febo|kwalitaria|la place|bagels ?& ?beans|vapiano|smullers|kiosk|eurest|sodexo|vermaat|anne ?& ?max)\b/i],
  ['transport', /\b(ns groep|ns reizigers|ns international|ov-?chipkaart|ov ?pay|translink|arriva|connexxion|breng|ret|htm|gvb|qbuzz|bravo|keolis|flixbus|swapfiets|greenwheels|mywheels|felyx|check technologies|donkey republic|q-?park|parkmobile|yellowbrick|easypark|shell|bp|esso|texaco|tango|tinq|totalenergies|fastned|anwb|uber|bolt)\b/i],
  ['shopping', /\b(bol\.com|bol|coolblue|mediamarkt|amazon|zalando|h ?& ?m|zara|primark|c ?& ?a|we fashion|wehkamp|hema|action|xenos|ikea|gamma|praxis|karwei|hornbach|blokker|kruidvat|etos|trekpleister|douglas|rituals|decathlon|aliexpress|temu|shein|vinted|marktplaats|bruna|ako|only|jack ?& ?jones|snipes|foot locker|megekko|alternate|azerty)\b/i],
  ['home', /\b(vattenfall|essent|eneco|greenchoice|budget energie|energiedirect|oxxio|vandebron|frank energie|tibber|engie|brabant water|vitens|evides|dunea|waternet|pwn|ssh|kamernet|vestide|alwel|wonenbreburg)\b/i],
  ['telecom', /\b(kpn|vodafone|ziggo|odido|t-mobile|tele2|simyo|simpel|lebara|ben nederland|hollandsnieuwe|youfone|budget mobiel|delta fiber|caiway|freedom internet)\b/i],
  ['media', /\b(netflix|spotify|disney|videoland|hbo ?max|prime video|amazon prime|viaplay|ziggo sport|youtube|apple\.com\/bill|itunes|icloud|google (?:one|play|storage)|audible|storytel|dropbox|microsoft|adobe|openai|chatgpt|anthropic|claude\.ai|notion|canva|patreon|twitch|nintendo|playstation|xbox|steam(?:games|powered)?|npo start|npo plus|dpg media|mediahuis|nrc|de volkskrant)\b/i],
  ['health', /\b(apotheek|infomedics|famed|netpoint|specsavers|pearle|hans anders|amphia|erasmus mc)\b/i],
  ['insurance', /\b(zilveren kruis|vgz|cz groep|cz|menzis|dsw|onvz|ohra|just|ditzo|unive|centraal beheer|interpolis|nationale[- ]nederlanden|aegon|asr|fbto|inshared|allianz|dela|monuta|unigarant|lemonade)\b/i],
  ['sport', /\b(basic[- ]?fit|sportcity|fit for free|trainmore|anytime fitness|big gym|strava|hevy|zwift|sportpas)\b/i],
  ['leisure', /\b(pathe|kinepolis|vue cinemas?|chasse|efteling|ticketmaster|ticketswap|eventim|paylogic|see tickets|museumkaart|nederlandse loterij|staatsloterij|toto)\b/i],
  ['travel', /\b(booking\.com|airbnb|hostelworld|ryanair|klm|transavia|easyjet|eurowings|expedia|tui|corendon|sunweb|center parcs|interrail|eurostar)\b/i],
  ['education', /\b(avans|studystore|noordhoff|coutinho|bol studieboeken|universiteit|hogeschool)\b/i],
  ['tax', /\b(belastingdienst|gemeente|waterschap|bsgw|belastingsamenwerking|cjib|rdw)\b/i, 'benefits'],
  ['education', /\b(dienst uitvoering onderwijs|duo hoofdrekening|duo)\b/i, 'benefits'],
  ['benefits', /\b(uwv|sociale verzekeringsbank|svb)\b/i],
  ['people', /\b(tikkie|betaalverzoek|wiebetaaltwat|splitwise)\b/i],
  ['own', /\b(degiro|flatex|meesman|brand new day|bitvavo|trade republic|peaks|bux|scalable capital|oranje spaarrekening)\b/i],
];
// Ordinary words, looked for in the name first and then in the text. They choose a category but do not group payments.
const WORDS = [
  ['own', /\b(spaarrekening|spaarrek|spaarpot|internetsparen|vrij opneembaar|automatisch sparen|beleggingsrekening|savings account)\b/i],
  ['cash', /\b(geldautomaat|geldmaat|gea|cash withdrawal|atm)\b/i],
  ['bank', /\b(oranjepakket|betaalpakket|rabo ?(?:direct|student|totaal)?pakket|kosten (?:betaal|rekening|pas|zakelijk)\w*|debetrente|bankkosten|plan fee|creditcardkosten)\b/i],
  ['salary', /\b(salaris|loon|salary|wages|payroll|stagevergoeding)\b/i, 'only-in'],
  ['benefits', /\b(toeslag|zorgtoeslag|huurtoeslag|studiefinanciering|kinderbijslag|uitkering)\b/i, 'only-in'],
  ['home', /\b(huur|hypotheek|servicekosten|woningstichting|woningcorporatie|woonstichting|vve|energie|studentenhuisvesting|verhuur|rent)\b/i],
  ['insurance', /\b(verzekering\w*|zorgverzekeraar|zorgpremie|insurance|\w+verzekering)\b/i],
  ['groceries', /\b(supermarkt|bakker\w*|slager\w*|groente\w*|kaasboer|supermarket|bakery|toko|slijterij)\b/i],
  ['eating', /\b(restaurant|cafe|cafetaria|snackbar|lunchroom|pizzeria|eetcafe|kantine|catering|bistro|brasserie|grand cafe|sushi|kebab|koffie\w*|coffee|bar|horeca)\b/i],
  ['health', /\b(tandarts\w*|huisarts\w*|fysio\w*|ziekenhuis|opticien|orthodont\w*|drogist\w*|psycholoog|dentist|pharmacy)\b/i],
  ['transport', /\b(parkeren|parking|parkeergarage|tankstation|taxi|fietsenmaker|rijwiel\w*|garage)\b/i],
  ['sport', /\b(sportschool|fitness|zwembad|sportvereniging|voetbalvereniging|klimhal|gym|s\.?v\.|v\.?v\.)(?!\w)/i],
  ['leisure', /\b(bioscoop|theater|museum|festival|cinema|concert|dierentuin)\b/i],
  ['travel', /\b(hotel|hostel|camping|airlines?|vakantie)\b/i],
  ['education', /\b(collegegeld|school|studieboek\w*|cursus|tuition|studievereniging)\b/i],
  ['media', /\b(abonnement|subscription)\b/i],
  ['shopping', /\b(kleding|webshop|boekhandel|kapper|kapsalon|barber\w*|tuincentrum|bloemen\w*|cadeau\w*)\b/i],
];
// Companies that only pass the money on: the real shop is in the text.
const PASS_ON = /\b(paypal|mollie|adyen|stripe|buckaroo|multisafepay|multisafe|klarna|riverty|afterpay|in3|worldline|pay\.nl|sisow|icepay|worldpay|checkout\.com|sumup|zettle)\b/i;
const PREFIX = /^(?:(?:ccv|bck|zettle_?|sumup|paypal|sq|stg|stichting|mollie|pay\.nl|cm\.com)\s*\*\s*|(?:bck|ccv)\s+)/i;

const bare = (s) => s.normalize('NFD').replace(/\p{M}/gu, ''); // Pathé becomes Pathe

const Calc = {
  CATEGORIES,
  // { key, label, brand }: key groups the payments of one shop or person.
  merchant(p) {
    let name = p.name.replace(PREFIX, '').replace(/\s+(?:via|by|inzake)\s+.*$/i, '').trim() || p.name;
    let hit = Calc.brand(name);
    if (!hit && PASS_ON.test(p.name)) hit = Calc.brand(p.text.replace(PASS_ON, ''));
    if (hit) return { key: hit.key, label: hit.label, brand: hit };
    const short = name.replace(/\s+\d{3,}.*$/, '').replace(/\s+(?:NLD|NL|BEL|DEU)$/, '').replace(/[\s,]+(?:b\.?v\.?|n\.?v\.?)$/i, '').trim();
    name = short.length > 1 ? short : name;
    return { key: name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || '?', label: name || '?', brand: null };
  },
  brand(s) {
    for (const [cat, re, plus] of BRANDS) {
      const m = re.exec(bare(s));
      if (!m) continue;
      const key = m[0].toLowerCase().trim().replace(/\.com$/, '');
      // Short names are easily part of something else: they only count at the start of the name.
      if (key.length <= 4 && m.index > 0) continue;
      return { cat, plus, key, label: key.length <= 4 ? key.toUpperCase() : key.replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()).replace(/\b(Ah|Ns|Cz|Hbo|Dpg|Uwv|Tui|Hm|Ov|Npo)\b/g, (c) => c.toUpperCase()) };
    }
    return null;
  },
  // A choice holds for one name in one direction: wages and groceries can both come from a supermarket.
  ruleKey: (p) => p.key + (p.cents > 0 ? ' +' : ''),
  category(p, rules, own) {
    if (rules[Calc.ruleKey(p)]) return rules[Calc.ruleKey(p)];
    if (p.other && own.has(Calc.accountId(p.other))) return 'own';
    const texts = [p.name, p.text].map(bare);
    // Wages from a supermarket are wages, not a refund.
    if (p.cents > 0) for (const [cat, re, only] of WORDS) if (only && texts.some((s) => re.test(s))) return cat;
    if (p.brand) return p.cents > 0 && p.brand.plus ? p.brand.plus : p.brand.cat;
    if (/^(GEA|GM|geldautomaat|geldopname)$/i.test(p.type)) return 'cash';
    for (const s of texts) for (const [cat, re, only] of WORDS) if (!only && re.test(s)) return cat;
    return p.cents > 0 ? 'income' : 'none';
  },
  // Old account numbers and IBANs of the same account get the same id.
  accountId: (s) => (/^NL\w\d[A-Z]{4}\d{10}$/.test(s) ? s.slice(-10) : s).replace(/^0+(?=\d)/, ''),
  // Joins files. Exports can overlap: a payment that is in two files counts once, two equal payments in one file count twice.
  merge(files) {
    const all = [], most = new Map();
    let doubles = 0;
    for (const f of files) {
      const seen = new Map();
      for (const p of f.payments) {
        const key = [Calc.accountId(p.account), p.date, p.cents, ...(p.account ? [] : [p.name, p.text])].join('|');
        seen.set(key, (seen.get(key) ?? 0) + 1);
        if (seen.get(key) <= (most.get(key) ?? 0)) { doubles++; continue; }
        all.push({ ...p });
      }
      for (const [k, n] of seen) most.set(k, Math.max(n, most.get(k) ?? 0));
    }
    for (const p of all) Object.assign(p, Calc.merchant(p));
    all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).forEach((p, i) => { p.id = i; });
    return { payments: all, doubles };
  },
  categorise(payments, rules = {}, single = {}) {
    const own = new Set(payments.filter((p) => p.account).map((p) => Calc.accountId(p.account)));
    for (const p of payments) p.cat = single[p.id] ?? Calc.category(p, rules, own);
    return payments;
  },
  totals(payments) {
    const cats = {};
    let income = 0, spent = 0, own = 0;
    for (const p of payments) {
      cats[p.cat] = (cats[p.cat] ?? 0) + p.cents;
      if (CATEGORIES[p.cat] === 'in') income += p.cents; else if (CATEGORIES[p.cat] === 'out') spent -= p.cents; else own -= p.cents;
    }
    return { income, spent, own, left: income - spent, cats };
  },
  months(payments) { // every month from the first to the last, also the empty ones
    if (!payments.length) return [];
    const by = Map.groupBy ? Map.groupBy(payments, (p) => p.date.slice(0, 7)) : payments.reduce((m, p) => m.set(p.date.slice(0, 7), [...(m.get(p.date.slice(0, 7)) ?? []), p]), new Map());
    const keys = [...by.keys()].sort(), out = [];
    for (let k = keys[0]; k <= keys.at(-1); k = Dates.addMonths(`${k}-01`, 1).slice(0, 7)) out.push({ month: k, ...Calc.totals(by.get(k) ?? []) });
    return out;
  },
  span(payments) { // first day, last day and the number of months between them
    const d = payments.map((p) => p.date).sort();
    return { from: d[0], to: d.at(-1), months: (Dates.days(d.at(-1)) - Dates.days(d[0]) + 1) / 30.44 };
  },

  // ---------- regular payments ----------
  PERIODS: [ // days between two payments; least = payments needed
    { id: 'week', days: 7, lo: 6, hi: 8, least: 6, year: 52, same: true },
    { id: 'weeks4', days: 28, lo: 26, hi: 30, least: 4, year: 13 },
    { id: 'month', months: 1, days: 30, lo: 25, hi: 37, least: 3, year: 12 },
    { id: 'quarter', months: 3, days: 91, lo: 82, hi: 101, least: 3, year: 4 },
    { id: 'half', months: 6, days: 182, lo: 170, hi: 195, least: 3, year: 2 },
    { id: 'year', months: 12, days: 365, lo: 350, hi: 381, least: 2, year: 1 },
  ],
  period(list, extra = 0) { // list: payments, oldest first
    const gaps = list.slice(1).map((p, i) => Dates.days(p.date) - Dates.days(list[i].date));
    const amounts = list.map((p) => -p.cents).sort((a, b) => a - b), mid = amounts[amounts.length >> 1];
    const spread = Math.max(amounts.at(-1) / mid, mid / amounts[0]);
    // At shops the amount has to stay about the same; an energy bill may vary more.
    const loose = ['groceries', 'eating', 'shopping', 'people', 'none', 'leisure', 'travel'].includes(list[0].cat) ? 1.35 : 2.5;
    return Calc.PERIODS.find((q) => {
      if (list.length < q.least + extra || spread > (q.same ? 1.1 : q.id === 'year' ? 1.35 : loose)) return false;
      const normal = gaps.filter((g) => g >= q.lo && g <= q.hi), skipped = gaps.filter((g) => g >= 2 * q.lo && g <= 2 * q.hi);
      if (normal.length + skipped.length < gaps.length || skipped.length > gaps.length / 4) return false;
      return q.id !== 'weeks4' || normal.reduce((a, b) => a + b, 0) / normal.length < 29; // monthly is 30.4 on average
    }) ?? null;
  },
  regular(payments, ignored = []) {
    if (!payments.length) return [];
    const end = {}, groups = new Map(), out = [];
    for (const p of payments) {
      if (!end[p.account] || p.date > end[p.account]) end[p.account] = p.date;
      if (p.cents >= 0 || p.cat === 'own' || p.cat === 'cash') continue;
      if (!groups.has(p.key)) groups.set(p.key, []);
      groups.get(p.key).push(p);
    }
    const add = (list, q) => {
      const last = list.at(-1), first = list[0], amounts = list.map((p) => -p.cents), now = amounts.at(-1);
      const kinds = new Set(amounts).size, varies = kinds > 2 && kinds > list.length / 2;
      const recent = list.filter((p) => Dates.days(last.date) - Dates.days(p.date) < 365).map((p) => -p.cents);
      const amount = varies ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length) : now;
      const from = varies ? -1 : amounts.findLastIndex((a) => a !== now); // the last payment at the old price
      const next = q.months ? Dates.addMonths(last.date, q.months) : Dates.addDays(last.date, q.days);
      const id = `${last.key}|${q.id}|${out.filter((r) => r.key === last.key).length}`;
      out.push({ id, key: last.key, label: last.label, cat: last.cat, period: q.id, count: list.length, amount, varies, year: amount * q.year, first: first.date, last: last.date, next,
        change: from >= 0 ? { from: amounts[from], to: now, date: list[from + 1].date } : null,
        active: Dates.days(end[last.account]) <= Dates.days(next) + Math.max(5, q.days * 0.3) });
    };
    for (const [key, list] of groups) {
      if (ignored.includes(key)) continue;
      list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
      const whole = Calc.period(list);
      if (whole) { add(list, whole); continue; }
      // Several subscriptions at one company, or a subscription between other purchases: look per amount, and ask for one payment more.
      const same = new Map();
      for (const p of list) same.set(p.cents, [...(same.get(p.cents) ?? []), p]);
      for (const l of same.values()) { const q = Calc.period(l, 1); if (q) add(l, q); }
    }
    return out.sort((a, b) => b.active - a.active || b.year - a.year);
  },
};
Object.assign(globalThis, { Calc, CATEGORIES });
