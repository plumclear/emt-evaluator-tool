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
const unlock = () => page.evaluate(() => { window.EVAL_APP.st.noClock = true; });   // score without the clock
const leave = async () => { await page.click('#back'); if (await page.locator('.dlg').count()) await page.click('.dlg >> text="Keep it and go to Forms"'); };

// storage stays empty
await page.click('text="Mod 3"'); await page.click('button.big:has-text("Trauma")');
assert.equal(await page.locator('.step:nth-of-type(3) button, .step >> nth=2 >> button').count() >= 4, true);
await page.click('button.big:has-text("Pelvis Injury")');
assert.match(await page.textContent('.top .ttl b'), /Mod 3 · Trauma - Pelvis Injury/);

// scoring is locked until the clock starts; typed fields and notes stay open
assert.equal(await page.locator('#clockbar').isVisible(), true);
await page.click('.row[data-id="r1"] .tx');
assert.match(await page.textContent('.dlg h3'), /Start the clock first/);
await page.click('.dlg >> text="Not yet"'); assert.equal(await score(), '0 / 49');
await page.click('input[data-k="r12.b0"]', { force: true });
assert.match(await page.textContent('.dlg h3'), /Start the clock first/);
await page.click('.dlg >> text="Not yet"');
assert.equal(await page.locator('input[data-k="r12.b0"]').isChecked(), false);
await page.click('[data-aw="r1"]'); await page.click('.dlg >> text="Not yet"'); assert.equal(await score(), '0 / 49');
const critK = await page.evaluate(() => document.querySelector('.crits input[data-c]:not([data-auto])').getAttribute('data-k'));
await page.click(`.crits input[data-k="${critK}"]`, { force: true }); await page.click('.dlg >> text="Not yet"');
assert.equal(await page.locator(`.crits input[data-k="${critK}"]`).isChecked(), false);
await page.fill('input[data-f="trainee"]', 'Lock Test'); assert.equal(await page.locator('.dlg').count(), 0);
await page.click('[data-note="r2"]'); await page.fill('textarea[data-n="r2"]', 'typed before the clock');
assert.equal(await page.locator('.dlg').count(), 0);
await page.fill('textarea[data-n="r2"]', ''); await page.click('[data-note="r2"]'); await page.fill('input[data-f="trainee"]', '');
// "Start clock" in the question starts it and unlocks
await page.click('.row[data-id="r1"] .tx'); await page.click('.dlg >> text="Start clock"');
assert.equal(await page.evaluate(() => window.EVAL_APP.timer.running), true);
assert.equal(await page.locator('#clockbar').isVisible(), false);
await page.click('.row[data-id="r1"] .tx'); assert.equal(await score(), '1 / 49');
await page.click('.row[data-id="r1"] .tx'); assert.equal(await score(), '0 / 49');
// resetting the clock locks again; the big bar starts it
await page.click('#tgo'); await page.click('#treset'); await page.click('.dlg >> text="Reset"');
assert.equal(await page.locator('#clockbar').isVisible(), true);
await page.click('#clockbar');
assert.equal(await page.evaluate(() => window.EVAL_APP.timer.running), true);
await page.click('#tgo'); await page.click('#treset'); await page.click('.dlg >> text="Reset"');
// "Score without the clock" lifts the lock for this sheet
await page.click('.row[data-id="r1"] .tx'); await page.click('.dlg >> text="Score without the clock"');
assert.equal(await page.locator('#clockbar').isVisible(), false);
assert.equal(await score(), '0 / 49');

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
// leaving a saved sheet keeps it under Saved sheets
assert.equal(await page.textContent('#save'), 'Save again');
await leave();
assert.equal(await page.locator('.home').isVisible(), true);
assert.equal(await page.locator('.drafts.unsaved').count(), 0);
assert.equal(await page.locator('.saved .draft').count(), 2);
assert.match(await page.textContent('.saved .draft .dgo >> nth=0'), /A\/B: Test\?.*Mod 3 · Trauma - Pelvis Injury.*PDF saved \d{4}/);

// an unsaved sheet is kept when leaving, and comes back as it was
await page.click('text="Mod 2"'); await page.click('button.big:has-text("Medical")'); await unlock();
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
await page.click('#back');   // unsaved: asks first
assert.match(await page.textContent('.dlg h3'), /not saved yet/);
await page.click('.dlg >> text="Stay"');
assert.match(await page.textContent('.top .ttl b'), /Mod 2 · Medical/);
await page.click('#back'); await page.click('.dlg >> text="Save PDF"');
assert.match(await page.textContent('.dlg h3'), /Before you save/);
await page.click('.dlg >> text="Go back"');
await page.click('#back'); await page.click('.dlg >> text="Keep it and go to Forms"');
assert.equal(await page.locator('.home').isVisible(), true);
assert.match(await page.textContent('.unsaved .draft .dgo'), /Jane Doe/);
assert.match(await page.textContent('.unsaved .draft .dgo'), /Mod 2 · Medical/);
assert.match(await page.textContent('.unsaved .draft .dgo'), /clock running/);
// start a second sheet in another mod while the first waits
await page.click('text="Mod 1"'); await page.click('button.big:has-text("Vital Signs")');
assert.match(await page.textContent('#back'), /1 unsaved/);
assert.equal(await score(), '0 / 13'); assert.equal(await page.inputValue('input[data-f="trainee"]'), '');
assert.equal(await page.textContent('#tclock'), '00:00');
await page.fill('input[data-f="trainee"]', 'Sam Roe');
await page.click('#next');   // unsaved: asks first
assert.match(await page.textContent('.dlg h3'), /not saved yet/);
await page.click('.dlg >> text="Stay"');
assert.equal(await page.inputValue('input[data-f="trainee"]'), 'Sam Roe');
await page.click('#next'); await page.click('.dlg >> text="Save PDF"');   // main choice goes to the save step
assert.match(await page.textContent('.dlg h3'), /Before you save/);
await page.click('.dlg >> text="Go back"');
await page.click('#next'); await page.click('.dlg >> text="Keep it and start next"');
assert.equal(await page.inputValue('input[data-f="trainee"]'), '');
assert.match(await page.textContent('#back'), /2 unsaved/);
await leave();   // untouched blank sheet is dropped
assert.equal(await page.locator('.unsaved .draft').count(), 2);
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
await leave();
assert.equal(await page.locator('.unsaved .draft').count(), 1);
assert.match(await page.textContent('.unsaved .draft .dgo'), /Sam Roe/);
// discard asks first
await page.click('.draft >> text="Discard"');
assert.match(await page.textContent('.dlg h3'), /Discard this sheet/);
await page.click('.dlg >> text="Keep"'); assert.equal(await page.locator('.unsaved .draft').count(), 1);
await page.click('.draft >> text="Discard"'); await page.click('.dlg .danger');
assert.equal(await page.locator('.drafts.unsaved').count(), 0);
// a saved sheet can be reopened as it was, and saved again
assert.equal(await page.locator('.saved .draft').count(), 3);
await page.click('.saved .dgo:has-text("Jane Doe")');
assert.match(await page.textContent('.top .ttl b'), /Mod 2 · Medical/);
const again = await st();
for (const k of ['trainee', 'eid', 'chk', 'val', 'notes', 'crit', 'feedback', 'scenario', 'pass']) assert.deepEqual(again[k], before[k], 'saved ' + k);
assert.equal(await page.evaluate(() => window.EVAL_APP.sig.empty()), false);
assert.equal(await page.textContent('#save'), 'Save again');
assert.equal(await page.locator('#back .badge').count(), 0);
await page.click('#next');   // unchanged saved sheet: no question asked
assert.equal(await page.locator('.dlg').count(), 0);
await leave();
assert.equal(await page.locator('.saved .draft').count(), 3);
// changing a saved sheet moves it back to Sheets in progress until it is saved again
await page.click('.saved .dgo:has-text("Jane Doe")');
await page.fill('textarea[data-f="feedback"]', 'Good scene control. Reviewed with trainee.');
assert.equal(await page.textContent('#save'), 'Save PDF');
await leave();
assert.match(await page.textContent('.unsaved .draft .dgo'), /Jane Doe.*changed since its PDF/);
assert.equal(await page.locator('.saved .draft').count(), 2);
await page.click('.unsaved .dgo:has-text("Jane Doe")');
await page.click('#save'); await page.waitForSelector('.dlg');
if (await page.locator('.dlg >> text="Save anyway"').count()) await page.click('.dlg >> text="Save anyway"');
await page.waitForSelector('.dlg h3:has-text("PDF handed off")');
await page.click('.dlg >> text="Next trainee"');
await leave();
assert.equal(await page.locator('.drafts.unsaved').count(), 0);
assert.equal(await page.locator('.saved .draft').count(), 3);
// clearing saved sheets: one, then all
await page.click('.saved .draft >> nth=0 >> text="Clear"');
assert.match(await page.textContent('.dlg h3'), /Clear this saved sheet/);
await page.click('.dlg .primary');
assert.equal(await page.locator('.saved .draft').count(), 2);
await page.click('.clearall'); await page.click('.dlg .primary');
assert.equal(await page.locator('.drafts').count(), 0);
// a reload keeps unsaved sheets, in this tab only
const kept = () => page.evaluate(() => { const r = sessionStorage.getItem('emt-eval-unsaved-v1'); return r ? JSON.parse(r) : null; });
assert.equal(await kept(), null);
await page.click('text="Mod 2"'); await page.click('button.big:has-text("Medical")'); await unlock();
await page.fill('input[data-f="trainee"]', 'Rita Lo'); await page.click('.row[data-id="r1"] .tx');
await page.locator('#sig').scrollIntoViewIfNeeded();
const b2 = await page.locator('#sig').boundingBox();

await page.mouse.move(b2.x + 30, b2.y + 30); await page.mouse.down(); await page.mouse.move(b2.x + 160, b2.y + 50, { steps: 5 }); await page.mouse.up();
assert.equal(await page.evaluate(() => window.EVAL_APP.sig.empty()), false);
await page.click('#tgo');
await leave();
await page.click('text="Mod 1"'); await page.click('button.big:has-text("Vital Signs")'); await unlock();
await page.fill('input[data-f="trainee"]', 'Al Vu'); await page.click('.row[data-id="r1"] .tx');
await page.click('[data-note="r1"]'); await page.fill('textarea[data-n="r1"]', 'Cuff too loose');
await page.click('[data-pass="YES"]');
const sBefore = await st(); const scBefore = await score();
await page.waitForTimeout(700);
let k = await kept(); assert.equal(k.sheets.length, 2); assert.equal(k.onScreen, 1); assert.equal(k.sheets[1].st.trainee, 'Al Vu');
assert.equal(k.sheets[0].st.sig, undefined);
await page.reload();
assert.match(await page.textContent('.top .ttl b'), /Mod 1 · Vital Signs/);
assert.match(await page.textContent('.toast'), /back after the page reloaded/);
assert.equal(await page.inputValue('input[data-f="trainee"]'), 'Al Vu');
assert.equal(await score(), scBefore);
const sAfter = await st();
for (const key of ['trainee', 'chk', 'notes', 'pass', 'proctor', 'date']) assert.deepEqual(sAfter[key], sBefore[key], key);
assert.equal(await page.inputValue('textarea[data-n="r1"]'), 'Cuff too loose');
assert.match(await page.textContent('#back'), /1 unsaved/);
await leave();
assert.equal(await page.locator('.unsaved .draft').count(), 2);
assert.match(await page.textContent('.draft .dgo:has-text("Rita Lo")'), /clock running/);
await page.click('.draft .dgo:has-text("Rita Lo")');
assert.equal(await page.evaluate(() => window.EVAL_APP.sig.empty()), false);
assert.equal(await page.evaluate(() => window.EVAL_APP.timer.running), true);
assert.notEqual(await page.textContent('#tclock'), '00:00');
await page.click('#tgo');
// a second reload with a sheet on screen and one waiting
await page.reload();
assert.match(await page.textContent('.top .ttl b'), /Mod 2 · Medical/);
assert.equal(await page.inputValue('input[data-f="trainee"]'), 'Rita Lo');
assert.equal(await page.evaluate(() => window.EVAL_APP.sig.empty()), false);
// another tab sees none of it
const p2 = await ctx.newPage(); await p2.goto('file:///home/user/work/tool/dist/index.html');
assert.equal(await p2.locator('.drafts').count(), 0);
assert.equal(await p2.evaluate(() => sessionStorage.length), 0);
await p2.close();
// saving the PDF takes the sheet out of the tab's store
await page.click('#save'); await page.waitForSelector('.dlg');
const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('.dlg >> text="Save anyway"')]);
await page.waitForSelector('.dlg h3:has-text("PDF handed off")');
k = await kept(); assert.equal(k.sheets.length, 2); assert.equal(k.sheets[0].st.trainee, 'Al Vu'); assert.equal(k.sheets[0].saved, false);
assert.equal(k.onScreen, 1); assert.equal(k.sheets[1].saved, true);
await page.click('.dlg >> text="Stay on this sheet"');
await page.reload();   // the saved sheet comes back too, still marked saved
assert.match(await page.textContent('.top .ttl b'), /Mod 2 · Medical/);
assert.equal(await page.textContent('#save'), 'Save again');
await leave();
assert.equal(await page.locator('.unsaved .draft').count(), 1);
assert.equal(await page.locator('.saved .draft').count(), 1);
await page.click('.draft >> text="Discard"'); await page.click('.dlg .danger');
await page.click('.saved .draft >> text="Clear"'); await page.click('.dlg .primary');
assert.equal(await page.locator('.drafts').count(), 0);
assert.equal(await kept(), null);
console.log('reload checks passed');

// nothing left behind once every sheet is discarded or cleared

const stored = await page.evaluate(async () => ({ ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie, idb: (indexedDB.databases ? (await indexedDB.databases()).length : 0) }));
console.log('storage:', stored);
assert.deepEqual(stored, { ls: 0, ss: 0, ck: '', idb: 0 });
console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'all interaction checks passed, no page errors');
await browser.close();
