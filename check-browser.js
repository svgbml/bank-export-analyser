// node check-browser.js    (needs Playwright, which is not part of the tool)
// Uses the finished program in a real browser with invented files: opening, columns, choices, memory and the internet block.
const assert = require('node:assert');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
for (const f of ['kit', 'example']) require(`./${f}.js`);
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), context = await browser.newContext({ locale: 'nl-NL', acceptDownloads: true });
  let requests = 0;
  await context.route(/^https?:/, (r) => { requests++; return r.abort(); });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `file://${__dirname}/dist/${TOOL.file}`, text = (s) => page.textContent(s), file = (name, s, enc) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(s, enc) });
  const open = (...f) => page.setInputFiles('#files', f);
  await page.goto(url);

  // the example goes away when a real file is opened
  await page.click('#example');
  await open(file('a.csv', Example.text), file('b.csv', Example.text));
  await page.waitForSelector('#opened li:nth-child(3)');
  assert.match(await text('#opened'), /301 betalingen stonden in meer dan één bestand/);
  assert.equal(await text('#lTitle'), '301 betalingen');

  // no connection is possible once a file is open
  requests = 0;
  assert.equal(await page.evaluate(() => fetch('https://raw.githubusercontent.com/svgbml/bank-export-analyser/program/latest.json').then(() => 'open', () => 'blocked')), 'blocked');
  assert.equal(requests, 0);

  // a month, a category and a search
  await page.click('#bars button:nth-child(7)');
  assert.equal(await page.inputValue('#period'), '2026-07');
  assert.ok(await page.locator('#cats .mean').count() > 0);
  await page.click('#bars button:nth-child(7)');
  await page.fill('#search', 'fietshuis');
  assert.equal(await text('#lTitle'), '3 betalingen');

  // choose a category for a shop, then for one payment, then undo
  const pick = () => page.locator('#rows select').first();
  await pick().selectOption('transport');
  assert.match(await text('#changed'), /Fietshuis Zuid staat nu bij Vervoer \(3 betalingen\)/);
  const picked = () => page.locator('#rows select').evaluateAll((l) => l.map((s) => s.value));
  assert.deepEqual(await picked(), ['transport', 'transport', 'transport']);
  await page.click('#changed button:first-of-type');
  assert.deepEqual(await picked(), ['transport', 'none', 'none']);
  await page.click('#changed button');
  assert.deepEqual(await picked(), ['none', 'none', 'none']);
  await pick().selectOption('transport');

  // take a payment off the list of regular payments
  const n = await page.locator('#regular tr').count();
  await page.click('#regular tr:first-child button');
  assert.equal(await page.locator('#regular tr').count(), n - 1);

  // saving what is on screen
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
  const saved = fs.readFileSync(await d.path(), 'utf8');
  assert.equal(saved.trim().split('\r\n').length, 4);
  assert.match(saved, /Fietshuis Zuid;.*;Vervoer;-\d+,\d+;/);

  // choices survive, payments do not
  await page.click('#clear');
  await page.waitForSelector('#start:not([hidden])');
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(stored.includes('fietshuis zuid') && !stored.includes('Zilveren') && !stored.includes('NL00'));
  await open(file('a.csv', Example.text));
  await page.waitForSelector('#work:not([hidden])');
  await page.fill('#search', 'fietshuis');
  assert.deepEqual(await picked(), ['transport', 'transport', 'transport']);
  assert.equal(await page.locator('#regular tr').count(), n - 1);
  await page.click('#help');
  await page.uncheck('#keep');
  assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage))).includes('fietshuis'));
  await page.keyboard.press('Escape');

  // an unknown file, in the older Windows encoding: point out the columns
  await page.click('#clear');
  await page.waitForSelector('#start:not([hidden])');
  await open(file('raar.csv', 'Dag;Wat;Euro\n01-02-2026;Café Één;-12,50\n02-02-2026;Oma;20,00\n', 'latin1'), file('foto.csv', 'geen tabel'));
  await page.waitForSelector('#map:not([hidden])');
  await page.click('#mapUse');
  assert.match(await text('#status'), /precies één kolom/);
  for (const [i, v] of [[0, 'date'], [1, 'name'], [2, 'amount']]) await page.locator('#mapRoles select').nth(i).selectOption(v);
  await page.click('#mapUse');
  await page.waitForSelector('#work:not([hidden])');
  assert.match(await text('#verdict'), /12,50 uit en kreeg €\s20,00 binnen/);
  assert.match(await text('#rows'), /Café Één/);
  assert.match(await text('#status'), /foto\.csv is geen bankexport/);

  // a name in a file is shown as text, never run
  await page.click('#clear');
  await page.waitForSelector('#start:not([hidden])');
  await open(file('x.csv', '"Date","Interest Date","Amount","Account","Counterparty","Name","Description"\n"2026-02-01","2026-02-01","-1,00","NL00BUNQ0000000001","","<img src=x onerror=window.hacked=1>","x"\n'));
  await page.waitForSelector('#work:not([hidden])');
  assert.equal(await page.evaluate(() => window.hacked), undefined);

  // a large file stays usable: 20 years, 40,000 payments
  await page.click('#clear');
  await page.waitForSelector('#start:not([hidden])');
  const rows = Array.from({ length: 40000 }, (_, i) => `"${new Date(Date.UTC(2006, 0, 1) + Math.floor(i / 5.5) * 864e5).toISOString().slice(0, 10)}","","-${1 + (i % 90)},${10 + (i % 90)}","NL00BUNQ0000000001","","Winkel ${String.fromCharCode(65 + (i % 26))}${i % 700}","x"`);
  const begin = Date.now();
  await open(file('groot.csv', `"Date","Interest Date","Amount","Account","Counterparty","Name","Description"\n${rows.join('\n')}`));
  await page.waitForSelector('#work:not([hidden])');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(`40,000 payments: ${Date.now() - begin} ms`);

  assert.deepEqual(errors, []);
  await browser.close();
  console.log('Everything works in the browser.');
})().catch((e) => { console.error(e); process.exit(1); });
