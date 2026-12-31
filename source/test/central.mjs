// Checks the "file in the county folder" path with a stand-in for the relay at /api/save.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const srv = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1', '--directory', new URL('../dist', import.meta.url).pathname], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  let mode = 'ok', configured = true; const sent = [], checks = [];
  await page.route('**/api/save', async (route) => {
    const req = route.request();
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (req.method() === 'GET') return json(200, { configured });
    const b = JSON.parse(req.postData());
    if (b.code !== 'good-code') return json(401, { ok: false, error: 'bad_code' });
    if (b.check) { checks.push(b.code); return json(200, { ok: true }); }
    if (mode === 'fail') return json(502, { ok: false, error: 'flow_failed', status: 400 });
    if (mode === 'revoked') return json(401, { ok: false, error: 'bad_code' });
    sent.push(b); return json(200, { ok: true, fileName: b.fileName });
  });
  await page.goto('http://127.0.0.1:8765/index.html');
  await page.waitForFunction(() => window.EVAL_APP.central.on === true);
  assert.match(await page.textContent('#fine'), /county folder/);
  await page.click('text="Mod 2"'); await page.click('button.big:has-text("Medical")');
  await page.evaluate(() => { window.EVAL_APP.st.noClock = true; });
  await page.fill('input[data-f="trainee"]', 'Jane Doe'); await page.fill('input[data-f="eid"]', '12345');
  await page.click('.row[data-id="r1"] .tx');
  // first save asks for the evaluator code, rejects a wrong one, then files the PDF
  await page.click('#save'); await page.click('.dlg >> text="Save anyway"');
  assert.match(await page.textContent('.dlg h3'), /Evaluator code/);
  await page.fill('#codein', 'nope'); await page.click('.dlg >> text="Continue"');
  await page.waitForSelector('.dlg p:has-text("not accepted")');
  assert.equal(sent.length, 0);
  await page.fill('#codein', 'good-code'); await page.keyboard.press('Enter');
  await page.waitForSelector('.dlg h3:has-text("PDF filed in the county folder")');
  assert.equal(sent.length, 1);
  assert.match(sent[0].fileName, /^TC40 EMT Mod 2 Medical - Jane Doe 12345 - \d{4}-\d\d-\d\d\.pdf$/);
  assert.equal(sent[0].pdfBase64.startsWith('JVBERi0'), true);
  assert.equal(Buffer.from(sent[0].pdfBase64, 'base64').subarray(0, 5).toString(), '%PDF-');
  assert.deepEqual(Object.keys(sent[0]).sort(), ['code', 'fileName', 'pdfBase64']);
  console.log('filed:', sent[0].fileName, Math.round(sent[0].pdfBase64.length * 0.75 / 1024) + ' KB');
  await page.click('.dlg >> text="Stay on this sheet"');
  assert.equal(await page.textContent('#save'), 'Save again');
  // saving again does not ask for the code and gets a numbered name
  await page.click('#save'); await page.click('.dlg >> text="Save anyway"');
  await page.waitForSelector('.dlg h3:has-text("PDF filed in the county folder")');
  assert.equal(sent.length, 2); assert.match(sent[1].fileName, / \(2\)\.pdf$/);
  // a copy to the device is still on offer
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.dlg >> text="Also save a copy here"')]);
  assert.match(dl.suggestedFilename(), /Jane Doe 12345/);
  // a refused upload keeps the sheet unsaved and offers the device instead
  await page.waitForSelector('.toast');
  await page.click('#next');
  assert.equal(await page.inputValue('input[data-f="trainee"]'), '');
  await page.evaluate(() => { window.EVAL_APP.st.noClock = true; });
  await page.fill('input[data-f="trainee"]', 'Sam Roe'); await page.click('.row[data-id="r1"] .tx');
  mode = 'fail';
  await page.click('#save'); await page.click('.dlg >> text="Save anyway"');
  await page.waitForSelector('.dlg h3:has-text("The PDF was not filed")');
  assert.match(await page.textContent('.dlg'), /did not accept the file/);
  assert.equal(await page.textContent('#save'), 'Save PDF');
  assert.equal(await page.evaluate(() => window.EVAL_APP.dirty), true);
  mode = 'ok';
  await page.click('.dlg >> text="Try again"');
  await page.waitForSelector('.dlg h3:has-text("PDF filed in the county folder")');
  assert.equal(sent.length, 3); assert.match(sent[2].fileName, /Sam Roe/);
  await page.click('.dlg >> text="Stay on this sheet"');
  mode = 'fail';
  await page.fill('textarea[data-f="feedback"]', 'changed'); await page.click('#save'); await page.click('.dlg >> text="Save anyway"');
  await page.waitForSelector('.dlg h3:has-text("The PDF was not filed")');
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('.dlg >> text="Save to this device instead"')]);
  assert.match(dl2.suggestedFilename(), /Sam Roe/);
  await page.waitForSelector('.dlg h3:has-text("PDF handed off")');
  await page.click('.dlg >> text="Stay on this sheet"');
  // a code that stops working is asked for again
  mode = 'revoked';
  await page.fill('textarea[data-f="feedback"]', 'changed again'); await page.click('#save'); await page.click('.dlg >> text="Save anyway"');
  await page.waitForSelector('.dlg h3:has-text("Evaluator code")');
  assert.match(await page.textContent('.dlg'), /no longer accepted/);
  mode = 'ok';
  await page.fill('#codein', 'good-code'); await page.click('.dlg >> text="Continue"');
  await page.waitForSelector('.dlg h3:has-text("PDF filed in the county folder")');
  assert.equal(sent.length, 4); assert.match(sent[3].fileName, /Sam Roe.* \(2\)\.pdf$/);
  await page.click('.dlg >> text="Stay on this sheet"');
  // the code survives a reload of this tab, and only this tab
  await page.reload(); await page.waitForFunction(() => window.EVAL_APP.central.on === true);
  assert.equal(await page.evaluate(() => window.EVAL_APP.central.code), 'good-code');
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  // with the relay not set up, Save PDF behaves as before
  configured = false;
  const p2 = await ctx.newPage(); await p2.route('**/api/save', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"configured":false}' }));
  await p2.goto('http://127.0.0.1:8765/index.html'); await p2.waitForTimeout(400);
  assert.equal(await p2.evaluate(() => window.EVAL_APP.central.on), false);
  assert.match(await p2.textContent('#fine'), /Nothing is sent anywhere/);
  await p2.click('text="Mod 1"'); await p2.click('button.big:has-text("Vital Signs")');
  await p2.fill('input[data-f="trainee"]', 'Local Only'); await p2.click('#save');
  const [dl3] = await Promise.all([p2.waitForEvent('download'), p2.click('.dlg >> text="Save anyway"')]);
  assert.match(dl3.suggestedFilename(), /Local Only/);
  console.log(errs.length ? 'ERRORS ' + errs.join('\n') : 'county folder checks passed, no page errors');
} finally { await browser.close(); srv.kill(); }
