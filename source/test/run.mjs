import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const groot = execSync('npm root -g').toString().trim();
const { chromium } = require(groot + '/playwright');

const which = process.argv[2] || 'med';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1.5, hasTouch: true });
const page = await ctx.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
await page.goto('file:///home/user/work/tool/dist/index.html');
await page.screenshot({ path: 'test/out/home.png' });

async function open(mod, exam, injury) {
  await page.click(`.btns >> text="Mod ${mod}"`);
  await page.click(`.step:nth-of-type(2) .btns >> text="${exam}"`).catch(async () => { await page.click(`button.big:has-text("${exam}")`); });
  if (injury) await page.click(`button.big:has-text("${injury}")`);
  await page.evaluate(() => { window.EVAL_APP.st.noClock = true; });   // score without the clock
  await page.waitForSelector('#paper');
}
async function pdf(name) {
  const b64 = await page.evaluate(() => { const o = window.EVAL_APP.makePdf(); return [o.name, o.doc.output('datauristring').split(',')[1]]; });
  writeFileSync(`test/out/${name}.pdf`, Buffer.from(b64[1], 'base64'));
  return b64[0];
}

if (which === 'med') {
  await open(2, 'Medical');
  await page.fill('input[data-f="trainee"]', 'Sample Trainee');
  await page.fill('input[data-f="eid"]', '104523');
  // simple rows
  for (const id of ['r1', 'r2', 'r3', 'r5']) await page.click(`.row[data-id="${id}"] .tx`);
  // boxes
  const tick = async (k) => page.click(`input[data-k="${k}"]`);
  for (const k of ['r9.c0.i0', 'r9.c1.i2', 'r10.c0.i0', 'r10.c1.i1', 'r11.c0.i0', 'r11.c0.i1', 'r11.c0.i3', 'r11.c1.i0', 'r12.b0', 'r14.b1']) await tick(k);
  for (const k of ['r15.c0.i0', 'r15.c0.i1', 'r15.c0.i2', 'r15.c0.i4', 'r15.c1.i0', 'r15.c1.i2', 'r15.c1.i3']) await tick(k);
  await page.fill('input[data-v="r16.c0.i0"]', '142/88');
  await page.fill('input[data-v="r16.c0.i1"]', '96');
  await page.fill('input[data-v="r16.c0.i3"]', '94% RA');
  await tick('r18.c0.i3'); // aspirin
  await page.click('.row[data-id="r19"] .tx');
  for (const k of ['r20.c0.i0', 'r20.c0.i1', 'r20.c0.i3', 'r20.c0.i4']) await tick(k);
  await page.click('.row[data-id="r22"] .tx');
  await tick('r23.b0');
  // notes
  await page.click('[data-note="r4"]');
  await page.fill('textarea[data-n="r4"]', 'Did not call for ALS until prompted. Needed a reminder about the engine company on scene with them.');
  await page.click('[data-note="r15"]');
  await page.fill('textarea[data-n="r15"]', 'Skipped events leading up. “Why now?” never asked.');
  // crit
  await page.click('input[data-k="cf0_1L0.s1"]');
  await page.click('input[data-k="cf0_3L0"]');
  await page.click('[data-note="cf0_3L0"]');
  await page.fill('textarea[data-n="cf0_3L0"]', 'SpO2 94% with dyspnea, no O2 applied.');
  await page.fill('textarea[data-f="feedback"]', 'Good scene control and rapport with the patient. Assessment was out of order at times.\nNeeds work on OPQRST and on treating hypoxia early.');
  await page.click('[data-scn="2"]');
  await page.click('[data-pass="NO"]');
  await page.click('#retest');
  await page.fill('input[data-f="proctor"]', 'Sample Proctor');
  await page.fill('textarea[data-f="remediation"]', 'Retest scenario 4 after one practice session on oxygen therapy decisions.');
  await page.fill('input[data-f="time"]', '13:42');
  // signature
  const box = await page.locator('#sig').boundingBox();
  await page.mouse.move(box.x + 40, box.y + 70); await page.mouse.down();
  for (let i = 0; i < 60; i++) await page.mouse.move(box.x + 40 + i * 4, box.y + 60 + 30 * Math.sin(i / 3) * Math.cos(i / 11));
  await page.mouse.up();
  // override
  await page.click('[data-aw="r16"]'); await page.click('#pop button:nth-child(3)');
  await page.screenshot({ path: 'test/out/med-top.png' });
  await page.mouse.click(600, 30);
  await page.screenshot({ path: 'test/out/med-full.png', fullPage: true });
  console.log('score', await page.textContent('#score'), '| hint', await page.textContent('#hint'));
  console.log('file', await pdf('med'));
} else {
  const map = { cpr: [1, 'CPR'], m1med: [1, 'Medical'], m1tr: [1, 'Trauma'], m1vs: [1, 'Vital Signs'], evis: [2, 'Trauma', 'Evisceration'], imp: [2, 'Trauma', 'Impaled Object'], jlb: [2, 'Trauma', 'Joint and Long Bone'], femur: [3, 'Trauma', 'Femur Fracture'], hip: [3, 'Trauma', 'Hip Dislocation'], pelvis: [3, 'Trauma', 'Pelvis Injury'] };
  const m = map[which];
  await open(...m);
  if (process.argv[3] === 'all') {
    // tick everything
    await page.evaluate(() => {
      document.querySelectorAll('.row.simple .tx').forEach(e => e.click());
      document.querySelectorAll('#paper .tbl input[type=checkbox]').forEach(e => { if (!e.checked) e.click(); });
      document.querySelectorAll('#paper input.fv').forEach((e, i) => { e.value = 'v' + i; e.dispatchEvent(new Event('input', { bubbles: true })); });
    });
  }
  await page.fill('input[data-f="trainee"]', 'Test Trainee'); await page.fill('input[data-f="eid"]', '99999');
  await page.screenshot({ path: `test/out/${which}-full.png`, fullPage: true });
  console.log('score', await page.textContent('#score'));
  console.log('file', await pdf(which));
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
await browser.close();
