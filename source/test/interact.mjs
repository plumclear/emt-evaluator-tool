import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, acceptDownloads: true });
const page = await ctx.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
page.on('pageerror', e => errs.push(e.message));
await page.goto('file:///home/user/work/tool/dist/index.html');
const st = () => page.evaluate(() => JSON.parse(JSON.stringify(window.EVAL_APP.st)));
const score = () => page.evaluate(() => document.querySelector('#score b').textContent);

// storage stays empty
await page.click('text="Mod 3"'); await page.click('button.big:has-text("Trauma")');
assert.equal(await page.locator('.step:nth-of-type(3) button, .step >> nth=2 >> button').count() >= 4, true);
await page.click('button.big:has-text("Pelvis Injury")');
assert.match(await page.textContent('.top .ttl b'), /Mod 3 · Trauma - Pelvis Injury/);

// exclusive boxes
await page.click('input[data-k="r12.b0"]'); await page.click('input[data-k="r12.b1"]');
let s = await st(); assert.equal(s.chk['r12.b0'], undefined); assert.equal(s.chk['r12.b1'], true);
assert.equal(await score(), '1 / 49');
// simple toggle on and off, via row and via awarded cell
await page.click('.row[data-id="r1"] .tx'); assert.equal(await score(), '2 / 49');
await page.click('[data-aw="r1"]'); assert.equal(await score(), '1 / 49');
// half points and 0.2 points
const samp = await page.evaluate(() => window.EVAL_APP.form.rows.find(r => r.k === 'grp' && r.pts === 9).id);
await page.click(`input[data-k="${samp}.c1.i0"]`); assert.equal(await score(), '1.5 / 49');
const vit = await page.evaluate(() => window.EVAL_APP.form.rows.find(r => r.k === 'grp' && r.cols[0].items[0].field).id);
await page.fill(`input[data-v="${vit}.c0.i0"]`, '120/80'); assert.equal(await score(), '1.7 / 49');
await page.fill(`input[data-v="${vit}.c0.i1"]`, '88'); assert.equal(await score(), '1.9 / 49');
// stepper override up, then back to boxes
await page.click(`[data-aw="${vit}"]`);
await page.click('#pop button:nth-child(3)'); assert.equal(await score(), '2.1 / 49');
await page.click('#pop button:nth-child(4)'); assert.equal(await score(), '1.9 / 49');
await page.mouse.click(700, 400);
assert.equal(await page.locator('#pop').isHidden(), true);
// auto critical fail follows the score
assert.equal(await page.locator('input[data-auto]').isChecked(), true);
await page.evaluate(() => { document.querySelectorAll('.row.simple .tx').forEach(e => e.click()); document.querySelectorAll('#paper .tbl input[type=checkbox]').forEach(e => { if (!e.checked) e.click(); }); });
assert.equal(await page.locator('input[data-auto]').isChecked(), false);
assert.match(await page.textContent('#hint'), /No critical fails marked/);
// clock
await page.click('#tgo'); await page.waitForTimeout(2300); await page.click('#tgo');
s = await st(); assert.match(s.time, /^00:0[23]$/); assert.equal(await page.inputValue('input[data-f="time"]'), s.time);
// notes toggle
await page.click('[data-note="r2"]'); assert.equal(await page.locator('[data-notebox="r2"]').isVisible(), true);
await page.click('[data-note="r2"]'); assert.equal(await page.locator('[data-notebox="r2"]').isVisible(), false);
// save: warnings dialog, then download path (no share on this browser)
await page.fill('input[data-f="trainee"]', 'A/B: Test?'); await page.fill('input[data-f="proctor"]', 'Proctor One');
await page.click('#save');
assert.match(await page.textContent('.dlg'), /EID is blank/);
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.dlg >> text="Save anyway"')]);
console.log('download name:', dl.suggestedFilename());
assert.match(dl.suggestedFilename(), /^TC40 EMT Mod 3 Trauma - Pelvis Injury - A B Test - \d{4}-\d\d-\d\d\.pdf$/);
assert.match(await page.textContent('.dlg h3'), /PDF handed off/);
// next trainee keeps proctor, clears the rest
await page.click('.dlg >> text="Next trainee"');
s = await st(); assert.equal(s.trainee, ''); assert.equal(s.proctor, 'Proctor One'); assert.equal(Object.keys(s.chk).length, 0);
assert.equal(await page.inputValue('input[data-f="proctor"]'), 'Proctor One'); assert.equal(await score(), '0 / 49');
// share path with a mocked share sheet
await page.evaluate(() => {
  window.__shared = null;
  Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
  navigator.canShare = (d) => !!(d && d.files && d.files.length);
  navigator.share = (d) => { window.__shared = { name: d.files[0].name, type: d.files[0].type, size: d.files[0].size }; return Promise.resolve(); };
});
await page.click('#save'); await page.click('.dlg >> text="Save anyway"');
await page.waitForSelector('.dlg h3:has-text("PDF handed off")');
console.log('shared:', await page.evaluate(() => window.__shared));
await page.click('.dlg >> text="Stay on this sheet"');
// leaving a saved sheet drops it: no list on the start screen
await page.click('#back');
assert.equal(await page.locator('.home').isVisible(), true);
assert.equal(await page.locator('.drafts').count(), 0);

// an unsaved sheet is kept when leaving, and comes back as it was
await page.click('text="Mod 2"'); await page.click('button.big:has-text("Medical")');
await page.fill('input[data-f="trainee"]', 'Jane Doe'); await page.fill('input[data-f="eid"]', '12345');
await page.click('.row[data-id="r1"] .tx');
await page.click('input[data-k="r12.b1"]');
const vit2 = await page.evaluate(() => window.EVAL_APP.form.rows.find(r => r.k === 'grp' && r.cols[0].items[0].field).id);
await page.fill(`input[data-v="${vit2}.c0.i0"]`, '118/76');
await page.click('[data-note="r2"]'); await page.fill('textarea[data-n="r2"]', 'Slow to glove up');
await page.fill('textarea[data-f="feedback"]', 'Good scene control.');
const critKey = await page.evaluate(() => document.querySelector('.crits input[data-c]:not([data-auto])').getAttribute('data-k'));
await page.click(`.crits input[data-k="${critKey}"]`);
await page.click('[data-scn="3"]'); await page.click('[data-pass="NO"]');
const box = await page.locator('#sig').boundingBox();
await page.mouse.move(box.x + 30, box.y + 30); await page.mouse.down(); await page.mouse.move(box.x + 140, box.y + 60, { steps: 5 }); await page.mouse.up();
await page.click('#tgo'); await page.waitForTimeout(1200);
const before = await st(); const scoreBefore = await score();
await page.click('#back');
assert.equal(await page.locator('.dlg').count(), 0);
assert.match(await page.textContent('.draft .dgo'), /Jane Doe/);
assert.match(await page.textContent('.draft .dgo'), /Mod 2 · Medical/);
assert.match(await page.textContent('.draft .dgo'), /clock running/);
// start a second sheet in another mod while the first waits
await page.click('text="Mod 1"'); await page.click('button.big:has-text("Vital Signs")');
assert.match(await page.textContent('#back'), /Forms \(1\)/);
assert.equal(await score(), '0 / 13'); assert.equal(await page.inputValue('input[data-f="trainee"]'), '');
assert.equal(await page.textContent('#tclock'), '00:00');
await page.fill('input[data-f="trainee"]', 'Sam Roe');
await page.click('#next');   // unsaved: kept, new blank sheet opens
assert.equal(await page.inputValue('input[data-f="trainee"]'), '');
assert.match(await page.textContent('#back'), /Forms \(2\)/);
await page.click('#back');   // untouched blank sheet is dropped
assert.equal(await page.locator('.draft').count(), 2);
// back to the first one
await page.click('.draft .dgo:has-text("Jane Doe")');
assert.match(await page.textContent('.top .ttl b'), /Mod 2 · Medical/);
const after = await st();
for (const k of ['trainee', 'eid', 'chk', 'val', 'notes', 'crit', 'over', 'feedback', 'scenario', 'pass', 'proctor', 'date']) assert.deepEqual(after[k], before[k], k);
assert.equal(await score(), scoreBefore);
assert.equal(await page.inputValue('input[data-f="trainee"]'), 'Jane Doe');
assert.equal(await page.textContent('#who'), 'Jane Doe');
assert.equal(await page.locator('input[data-k="r12.b1"]').isChecked(), true);
assert.equal(await page.locator(`.crits input[data-k="${critKey}"]`).isChecked(), true);
assert.equal(await page.inputValue(`input[data-v="${vit2}.c0.i0"]`), '118/76');
assert.equal(await page.inputValue('textarea[data-n="r2"]'), 'Slow to glove up');
assert.equal(await page.locator('[data-notebox="r2"]').isVisible(), true);
assert.equal(await page.inputValue('textarea[data-f="feedback"]'), 'Good scene control.');
assert.equal(await page.locator('[data-scn="3"].sel').count(), 1);
assert.equal(await page.locator('[data-pass="NO"].sel').count(), 1);
assert.equal(await page.evaluate(() => window.EVAL_APP.sig.empty()), false);
assert.equal(await page.evaluate(() => window.EVAL_APP.timer.running), true);
const clk = await page.textContent('#tclock'); assert.notEqual(clk, '00:00');
await page.click('#tgo');
// its PDF still builds with the kept signature, then leaving clears it
const pdfInfo = await page.evaluate(() => { const o = window.EVAL_APP.makePdf(); return { name: o.name, pages: o.doc.getNumberOfPages(), sig: !!window.EVAL_APP.st.sig }; });
console.log('resumed pdf:', pdfInfo, 'clock', clk);
assert.equal(pdfInfo.sig, true);
await page.click('#save'); await page.waitForSelector('.dlg'); 
if (await page.locator('.dlg >> text="Save anyway"').count()) await page.click('.dlg >> text="Save anyway"');
await page.waitForSelector('.dlg h3:has-text("PDF handed off")');
await page.click('.dlg >> text="Stay on this sheet"');
await page.click('#back');
assert.equal(await page.locator('.draft').count(), 1);
assert.match(await page.textContent('.draft .dgo'), /Sam Roe/);
// discard asks first
await page.click('.draft >> text="Discard"');
assert.match(await page.textContent('.dlg h3'), /Discard this sheet/);
await page.click('.dlg >> text="Keep"'); assert.equal(await page.locator('.draft').count(), 1);
await page.click('.draft >> text="Discard"'); await page.click('.dlg .danger');
assert.equal(await page.locator('.drafts').count(), 0);
// nothing stored by the page
const stored = await page.evaluate(async () => ({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie, idb: (indexedDB.databases ? (await indexedDB.databases()).length : 0) }));
console.log('storage:', stored);
assert.deepEqual(stored, { ls: 0, ss: 0, ck: '', idb: 0 });
console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'all interaction checks passed, no page errors');
await browser.close();
