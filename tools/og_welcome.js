const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = '/home/user/sher-parsi';
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.json':'application/json'};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'localhost') return r.abort();
    let p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (p.endsWith('/')) p += 'index.html';
    if (!fs.existsSync(p)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ body: fs.readFileSync(p), contentType: types[path.extname(p)] || 'application/octet-stream' });
  });
  const pg = await ctx.newPage();
  await pg.goto('http://localhost/welcome/', { waitUntil: 'networkidle' });
  await pg.addStyleTag({content:'nav.pill,.cue{display:none!important}'}); await pg.evaluate(() => {
  const h = document.querySelector('.intro h1');
  const p = document.createElement('p');
  p.textContent = 'شعر پارسی، ساده و آرام؛ ۲۴۶ سخنور، بی‌ثبت‌نام، بی‌تبلیغ';
  p.style.cssText = 'position:relative;z-index:3;margin:26px 0 0;font-size:27px;font-weight:400;color:#f5f2e8;text-align:center;text-shadow:0 2px 24px rgba(29,32,21,.7);';
  const u = document.createElement('p');
  u.textContent = 'sorayesh.com';
  u.style.cssText = 'position:absolute;z-index:3;left:0;right:0;bottom:30px;margin:0;font-size:24px;font-weight:600;letter-spacing:.04em;color:#f5f2e8;text-align:center;text-shadow:0 2px 20px rgba(29,32,21,.8);';
  const w = document.createElement('div'); w.style.cssText='position:relative;z-index:3;display:flex;flex-direction:column;align-items:center';
  h.replaceWith(w); w.append(h, p); document.querySelector('.intro').append(u);
});
await pg.waitForTimeout(3500);
  await pg.screenshot({ path: process.argv[2] || 'hero.png' });
  await b.close();
})();
