// End-to-end run of the whole app against the fake Gemini in tests/mock_gemini.py.
// Run with: python3 tests/run.py e2e   (it starts the fake AI and the app for you)
// Needs Node with Playwright. Accessibility checks run when axe-core is installed (AXE=path/to/axe.min.js).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.APP || 'http://127.0.0.1:8000';
const OUT = process.env.OUT || path.join(__dirname, 'out');
const AXE = process.env.AXE && fs.existsSync(process.env.AXE) ? fs.readFileSync(process.env.AXE, 'utf8') : null;
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function axe(page, label) {
  if (!AXE) return;
  await page.addScriptTag({ content: AXE }).catch(() => {});
  const r = await page.evaluate(async () => {
    const res = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
    return res.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  });
  ok(`axe: ${label}`, r.length === 0, r.join('\n        '));
}

async function shot(page, name) { await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false }); }

async function waitFor(page, fn, arg, timeout = 30000) { return page.waitForFunction(fn, arg, { timeout, polling: 200 }); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, bypassCSP: !!AXE });
  const page = await ctx.newPage();
  const errors = [];
  // a 400 from the key test is the expected answer to a bad key; anything else is a bug
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 4\d\d/.test(m.text())) errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !(r.url().endsWith('/api/test-key') && r.status() === 400)) errors.push(`${r.status()} ${r.url()}`); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const submit = () => page.locator('form button[type=submit]').click();

  try {
    await page.goto(BASE + '/');
    await page.waitForSelector('h1');
    ok('welcome loads', (await page.textContent('h1')).includes('internships'));
    await shot(page, '01-welcome');
    await axe(page, 'welcome');

    await page.getByRole('link', { name: /Start setting up/ }).click();
    await page.waitForSelector('#uni');
    // empty submit shows an inline error, not a dead end
    await submit();
    ok('study: empty university shows an error', (await page.textContent('#uni-err')).includes('Enter your university'));
    await page.fill('#uni', 'University of Glasgow');
    await page.fill('#degree', 'BEng Electronic and Software Engineering');
    await page.selectOption('#year', '3rd year');
    await axe(page, 'setup: studies');
    await submit();

    await page.waitForSelector('#other-kind');
    const firstChip = page.locator('[role=group][aria-label="Kinds of role"] button').first();
    ok('wants: degree suggests electronics first', (await firstChip.textContent()).includes('Electronic'));
    await page.getByRole('button', { name: 'Embedded systems' }).click();
    await page.getByRole('button', { name: 'Software engineering' }).click();
    await shot(page, '02-wants');
    await axe(page, 'setup: wants');
    await submit();

    await page.waitForSelector('#home');
    await page.fill('#home', 'Glasgow');
    await page.fill('#commute', 'Edinburgh'); await page.press('#commute', 'Enter');
    await page.fill('#move', 'Manchester'); await page.press('#move', 'Enter');
    await page.check('#ab');
    ok('places: map draws typed places', (await page.locator('svg.reach').first().textContent()).includes('Edinburgh'));
    await shot(page, '03-places');
    await axe(page, 'setup: places');
    await submit();

    await page.waitForSelector('#cit');
    await page.fill('#cit', 'United Kingdom'); await page.press('#cit', 'Enter');
    await page.fill('#wr', 'United Kingdom'); await page.press('#wr', 'Enter');
    await submit();

    await page.waitForSelector('#cvfile', { state: 'attached' });
    await page.setInputFiles('#cvfile', path.join(__dirname, 'fixtures', 'sample-cv.pdf'));
    await page.waitForSelector('#pname', { timeout: 20000 });
    await waitFor(page, () => document.querySelector('.redaction')?.textContent.includes('[email]'));
    ok('cv: name found in the PDF', (await page.inputValue('#pname')) === 'Alex Morgan', await page.inputValue('#pname'));
    const seen = await page.textContent('.redaction');
    ok('cv: AI preview has no email, phone or name', !/alex\.morgan@|07700|Alex Morgan/.test(seen) && seen.includes('[phone]') && seen.includes('[name]'));
    ok('cv: postcode removed', !seen.includes('G12 8QQ'));
    await shot(page, '04-cv-review');
    await axe(page, 'setup: cv');
    await submit();

    await page.waitForSelector('#key');
    await submit();
    ok('ai: saving without a key is stopped', (await page.textContent('#key-err')).includes('Test a key'));
    await page.fill('#key', 'AIzaBADKEYBADKEYBADKEYBADKEY');
    await page.getByRole('button', { name: 'Test the key' }).click();
    await page.waitForSelector('.note-bad');
    ok('ai: a bad key gives a plain error', (await page.textContent('.note-bad')).length > 20, await page.textContent('.note-bad'));
    await page.fill('#key', 'AIzaTESTKEYTESTKEYTESTKEY1234');
    await page.getByRole('button', { name: 'Test the key' }).click();
    await page.waitForSelector('.note-good');
    ok('ai: good key connects', (await page.textContent('.note-good')).includes('It works'));
    await shot(page, '05-ai');
    await axe(page, 'setup: ai');
    await submit();

    await page.getByRole('button', { name: 'Read my CV' }).click();
    await page.waitForSelector('.evidence-list li', { timeout: 30000 });
    const facts = await page.locator('.evidence-list li').count();
    ok('facts: quotes pulled from the CV', facts >= 5, `${facts} facts`);
    ok('facts: invented fact dropped', !(await page.textContent('.evidence-list')).includes('Nobel'));
    await page.fill('#q-Q1', 'In 41 seconds');
    await shot(page, '06-facts');
    await axe(page, 'setup: facts');
    await submit();

    await page.waitForURL(/#\/find/);
    ok('setup complete: Set up leaves the menu', !(await page.locator('#rail nav').textContent()).includes('Set up'));
    await page.getByRole('button', { name: /^Find roles$/ }).click();
    await waitFor(page, () => /See your \d+ roles/.test(document.body.textContent) && !document.querySelector('[role=progressbar]'), null, 60000);
    await shot(page, '07-find-done');
    await axe(page, 'find');

    const d = await page.evaluate(async () => (await fetch('/api/all', { headers: { 'X-Tracker': '1' } })).json());
    const vis = d.roles.roles.filter((r) => !r.hidden);
    ok('search: roles found for each kind', vis.length >= 6, `${vis.length} roles`);
    ok('search: dead links repaired', vis.filter((r) => r.company === 'Northern Grid').every((r) => r.link.includes('/fixed-') && r.check?.status === 'ok'));
    ok('search: abroad role kept (abroad ticked)', vis.some((r) => r.city === 'Munich'));
    ok('search: bands assigned', vis.some((r) => r.band === 'home') && vis.some((r) => r.band === 'abroad'), vis.map((r) => r.band).join(','));
    console.log('      links:', vis.map((r) => `${r.company}=${r.check?.status}:${r.link.split('/').pop()}`).join('  '));

    await page.goto(BASE + '/#/roles');
    await page.waitForSelector('table');
    const rows = await page.locator('tbody tr').count();
    ok('roles: table lists roles', rows === vis.length, `${rows} rows`);
    await shot(page, '08-roles');
    await axe(page, 'roles');
    // map filter
    const place = page.locator('svg.reach [role=button]').first();
    if (await place.count()) {
      await place.click();
      const filtered = await page.locator('tbody tr').count();
      ok('roles: choosing a place on the map filters the table', filtered > 0 && filtered < rows, `${filtered} of ${rows}`);
      await shot(page, '09-roles-filtered');
      await place.click();
    } else ok('roles: map has places to choose', false);
    // stage change with undo
    const sel = page.locator('tbody tr select').first();
    await sel.selectOption('Applied');
    await page.waitForTimeout(400);
    const st = await page.evaluate(async () => (await fetch('/api/all', { headers: { 'X-Tracker': '1' } })).json().then((x) => Object.values(x.stages).map((s) => s.stage)));
    ok('roles: stage change saved', st.includes('Applied'));

    // role page
    await page.locator('tbody tr a').first().click();
    await page.waitForSelector('h1');
    await shot(page, '10-role');
    await axe(page, 'role page');

    // CVs
    await page.goto(BASE + '/#/cvs');
    await page.waitForSelector('h1');
    const boxes = page.locator('input[type=checkbox][id^=pick-]');
    const nBoxes = await boxes.count();
    ok('cvs: roles offered to pick', nBoxes > 0, `${nBoxes}`);
    for (let i = 0; i < Math.min(2, nBoxes); i++) await boxes.nth(i).check();
    await page.getByRole('button', { name: /Make/ }).click();
    await waitFor(page, () => document.querySelectorAll('a[href^="#/cvs/"]').length >= 2 && !/in progress/i.test(document.querySelector('#rail .status')?.textContent || ''), null, 60000);
    await shot(page, '11-cvs');
    await axe(page, 'cvs');
    const d2 = await page.evaluate(async () => (await fetch('/api/all', { headers: { 'X-Tracker': '1' } })).json());
    const made = Object.values(d2.cvs).filter((c) => c.status === 'ready');
    ok('cvs: two CVs made', made.length === 2, `${made.length}`);
    ok('cvs: invented bullet sent back to the AI to fix', d2.tasks.some((t) => /^Fix \d+ CVs?:/.test(t.title) && t.status === 'done'));
    ok('cvs: nothing invented left', made.every((c) => !JSON.stringify(c).includes('Google')));
    ok('cvs: true lines kept', made.every((c) => !(c.removed || []).some((x) => x.includes('PID'))), JSON.stringify(made[0].removed));
    ok('cvs: one page each', made.every((c) => c.pages === 1));
    ok('cvs: letters and gaps written', made.every((c) => c.letter && (c.gaps || []).length), made.map((c) => !!c.letter).join(','));
    const pdf = await page.evaluate(async (u) => { const r = await fetch(u); return [r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength]; }, '/cvs/' + made[0].pdf);
    ok('cvs: PDF served', pdf[0] === 200 && pdf[1].includes('pdf') && pdf[2] > 1000, pdf.join(' '));
    await page.locator('a[href^="#/cvs/"]').first().click();
    await page.waitForSelector('h1:has-text("CV for")');
    ok('cv page: letter and checks shown', (await page.textContent('main')).includes('letter'));
    await page.waitForSelector('.cv-frame canvas', { timeout: 15000 }).catch(() => {});
    ok('cv page: PDF preview drawn', (await page.locator('.cv-frame canvas').count()) === 1);
    await shot(page, '12-cv');
    await axe(page, 'cv page');

    await page.goto(BASE + '/#/details'); await page.waitForSelector('h1'); await axe(page, 'details');
    await page.goto(BASE + '/#/ai'); await page.waitForSelector('h1'); await axe(page, 'ai page');

    // mobile
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [r, n] of [['#/roles', '13-m-roles'], ['#/cvs', '14-m-cvs'], ['#/find', '15-m-find']]) {
      await page.goto(BASE + '/' + r); await page.waitForSelector('h1'); await page.waitForTimeout(200);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(`mobile ${r}: no sideways scroll`, over <= 1, `${over}px`);
      if (r === '#/roles') ok('mobile roles: shown as cards', (await page.locator('.role-cards > li').count()) >= 6);
      await shot(page, n);
    }
    await axe(page, 'mobile find');
  } catch (e) {
    ok('run finished without a crash', false, e.stack || String(e));
    await shot(page, 'zz-crash').catch(() => {});
  }
  ok('no console errors', errors.length === 0, errors.slice(0, 5).join('\n        '));
  await browser.close();
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed.`);
  process.exit(failed.length ? 1 : 0);
})();
