// Builds the static demo for GitHub Pages into _site/: node pages/build.js
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const BASE = '/rule3d-shop', read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), out = new URL('../_site/', import.meta.url);
const pick = re => { const m = read('server.js').match(re); if (!m) throw new Error('server.js changed: ' + re); return m[1]; };
rmSync(out, { recursive: true, force: true }); cpSync(new URL('../public/', import.meta.url), out, { recursive: true });
const html = read('public/index.html').replace(/(href|src|action)="\//g, `$1="${BASE}/`)
  .replace('</title>', '</title>\n<meta name="robots" content="noindex">')
  .replace(/<script[^>]*src="[^"]*app\.js"/, m => `<script src="${BASE}/demo.js"></script>\n${m}`)
  .replace(/<body[^>]*>/, m => `${m}\n<p class="demo">Сургуулийн төслийн демо. Бодит худалдаа хийхгүй, захиалга илгээгдэхгүй.</p>`);
if (!html.includes('demo.js') || !html.includes('class="demo"')) throw new Error('index.html changed');
// 404.html is what Pages serves for /shop, /product/... so links and refresh keep working.
for (const f of ['index.html', '404.html']) writeFileSync(new URL(f, out), html);
writeFileSync(new URL('demo.js', out), read('pages/demo.js').replace('__SHIPPING__', pick(/SHIPPING = (\d+)/)).replace('__STATUS__', pick(/STATUSES = \['([^']+)'/)));
writeFileSync(new URL('.nojekyll', out), '');
