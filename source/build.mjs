// Builds the single-file tool: node build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(here, p), 'utf8');
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');

const logo = 'data:image/png;base64,' + readFileSync(join(here, 'vendor/logo.png')).toString('base64');
const parts = {
  CSS: read('src/style.css'),
  JSPDF: safe(read('vendor/package/dist/jspdf.umd.min.js')),
  FORMS: safe(read('src/forms.js')),
  CORE: safe(read('src/core.js')),
  PDF: safe(read('src/pdf.js')),
  APP: safe(read('src/app.js')),
};
let html = read('src/index.template.html');
for (const [k, v] of Object.entries(parts)) html = html.replace('%%' + k + '%%', () => v);
html = html.split('%%LOGO%%').join(logo);
mkdirSync(join(here, 'dist'), { recursive: true });
writeFileSync(join(here, 'dist/index.html'), html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
