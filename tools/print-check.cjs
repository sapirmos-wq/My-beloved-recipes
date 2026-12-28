// מדפיס כל מתכון ל-PDF ומוודא שהוא נכנס לדף אחד בגודל קריא. הרצה: node tools/print-check.cjs [id] [תיקיית פלט]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), [only, out] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((q, s) => {
  const f = path.join(root, q.url === '/' ? 'index.html' : path.normalize(decodeURIComponent(q.url.split('?')[0])));
  fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); s.end(e ? '' : d); });
}).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(); let fail = 0;
  try {
    for (const r of JSON.parse(fs.readFileSync(path.join(root, 'recipes.json')))) {
      if (only && r.id !== only) continue;
      const p = await b.newPage();
      await p.goto(`http://127.0.0.1:${server.address().port}/#${r.id}`);
      await p.waitForSelector('#sheet h1', { state: 'attached' });
      const m = await p.$eval('#sheet', s => ({ pt: +s.dataset.pt, over: s.scrollHeight > s.clientHeight + 1 }));
      const pdf = await p.pdf({ preferCSSPageSize: true, ...(out && { path: path.join(out, r.id + '.pdf') }) });
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
      const ok = pages === 1 && !m.over && m.pt >= 8.5; fail ||= !ok;
      console.log(`${ok ? 'תקין' : 'בעיה'}  ${r.id}: ${pages} דפים, גודל כתב ${m.pt}pt${m.pt < 8.5 ? ' (קטן מדי, לקצר ניסוחים)' : ''}`);
      await p.close();
    }
  } finally { await b.close(); server.close(); }
  process.exit(fail ? 1 : 0);
});
