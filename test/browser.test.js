/* Browser test. Needs Google Chrome and playwright-core:  node test/browser.test.js
   Set PLAYWRIGHT to the folder of playwright-core if it is not installed here. Pictures of every state go to test/shots/ */
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const root = path.join(__dirname, '..'), shots = path.join(__dirname, 'shots');
fs.mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURI(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const duck = path.join(__dirname, 'fixtures', 'duck.mp4');
let count = 0;

(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port, browser = await chromium.launch({ channel: 'chrome' });
  const sizes = [['wide', 1440, 900, {}], ['phone', 390, 844, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]];
  for (const [label, width, height, more] of sizes) {
    const ctx = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, ...more }), p = await ctx.newPage(); ctx.setDefaultTimeout(90000);
    const errors = [], outside = [];
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    p.on('request', r => { if (!/^(blob:|data:)/.test(r.url()) && !r.url().startsWith(`http://localhost:${port}/`)) outside.push(r.url()); });
    const test = async (name, fn) => { try { await fn(); count++; console.log(`ok  ${label}: ${name}`); } catch (e) { await p.screenshot({ path: path.join(shots, label + '-FAILED.png') }); throw new Error(`${label}: ${name}: ${e.stack}`); } };
    const shot = n => p.screenshot({ path: path.join(shots, `${label}-${n}.png`) });
    const pick = (g, v) => p.click(`#${g} label:has(input[value="${v}"])`);
    const tab = t => (label === 'wide' && t === 'film' ? null : p.click(`[data-tab=${t}]`));
    const settled = () => p.waitForFunction(() => document.getElementById('busy').hidden && WhirlClip.pictures.length === WhirlClip.state.n);
    const download = async id => { const [d] = await Promise.all([p.waitForEvent('download'), p.click('#' + id)]); const f = path.join(shots, label + '-' + d.suggestedFilename()); await d.saveAs(f); await p.waitForFunction(i => !document.getElementById(i).disabled, id); return f; };
    await p.goto(`http://localhost:${port}/`); await p.waitForSelector('html[data-ready=yes]'); await p.waitForTimeout(1200);

    await test('opens with a labelled, spinning example and no sideways scrolling', async () => {
      assert.strictEqual(await p.textContent('#srctag'), 'Example');
      assert(/zoetrope/i.test(await p.title()) && /zoetrope/i.test(await p.textContent('h1')));
      await p.waitForFunction(() => Math.abs(WhirlClip.toy.speed() - 12) < 1);
      assert.deepStrictEqual(await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth]), [true]);
      await shot('01-start');
    });
    await test('the drawn disc has exactly the chosen pictures, at equal angles and in order', async () => {
      for (const n of [8, 10, 12, 16]) {
        const seen = await p.evaluate(n => {
          const g = WhirlEngine.discGeometry({ n, diameter: 190 }), R = 500, c = document.createElement('canvas'); c.width = c.height = 1000; const x = c.getContext('2d');
          const pics = Array.from({ length: n }, (_, i) => { const q = document.createElement('canvas'); q.width = q.height = 8; const y = q.getContext('2d'); y.fillStyle = `rgb(${i * 12 + 10},255,0)`; y.fillRect(0, 0, 8, 8); return q; });
          x.translate(R, R); x.scale(R / g.R, R / g.R); WhirlArt.drawDisc(x, g, pics, { theme: 'toybox', border: 'bunting', cut: 'holes' });
          const at = a => [...x.getImageData(Math.round(R + Math.sin(a) * g.rc * R / g.R), Math.round(R - Math.cos(a) * g.rc * R / g.R), 1, 1).data];
          return Array.from({ length: n }, (_, i) => Math.round((at((i * 2 * Math.PI) / n)[0] - 10) / 12));
        }, n);
        assert.deepStrictEqual(seen, Array.from({ length: n }, (_, i) => i));
      }
    });
    await test('through the slits the pictures stand still and step on one by one', async () => {
      const s = await p.evaluate(async () => { const t = WhirlClip.toy, out = [], t0 = performance.now(); while (performance.now() - t0 < 1500) { await new Promise(requestAnimationFrame); out.push([Math.round(-t.theta / t.step), performance.now() - t0]); } return out; });
      // never backwards, and never more than one picture further unless the test computer itself dropped frames
      s.forEach(([v, t], i) => { if (i) { const d = v - s[i - 1][0], gap = t - s[i - 1][1]; assert(d >= 0 && d <= 1 + Math.floor(gap / 83), `jumped ${d} pictures in ${gap} ms`); } });
      const total = s[s.length - 1][0] - s[0][0]; assert(total >= 8 && total <= 21, 'steps ' + total);
    });
    await test('a flick spins the disc and it slows down by itself', async () => {
      const b = await p.locator('#wheel').boundingBox(), cx = b.x + b.width / 2, y = b.y + b.height * 0.2;
      await p.mouse.move(cx + 60, y); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(cx + 60 - i * 15, y); await p.waitForTimeout(12); } await p.mouse.up();
      const a = await p.evaluate(() => WhirlClip.toy.omega); assert(a < -0.05, 'no speed: ' + a); await p.waitForTimeout(700); const c = await p.evaluate(() => WhirlClip.toy.omega); assert(Math.abs(c) < Math.abs(a)); assert.strictEqual(await p.textContent('#spintext'), 'Spin'); await p.click('#spin');
    });
    await test('views: bare eye, looking glass, drum', async () => {
      for (const t of ['disc', 'drum']) for (const v of ['bare', 'glass', 'slits']) { await pick('s-toy', t); await pick('s-view', v); await p.waitForTimeout(1300); await shot(`02-${t}-${v}`); }
      await tab('print'); await p.waitForTimeout(400); await p.locator('#pdf').scrollIntoViewIfNeeded(); await shot('03-print-drum'); await pick('s-toy', 'disc');
    });
    await test('every count, shape, look, theme, border and size draws', async () => {
      await tab('pics'); for (const [g, l] of [['s-n', [8, 10, 16, 12]], ['s-shape', ['square', 'tall', 'round']], ['s-look', ['print', 'engraved']]]) for (const v of l) { await pick(g, v); await settled(); }
      await p.waitForTimeout(300); await shot('04-engraved'); await pick('s-look', 'film');
      await tab('dress'); for (const v of ['midnight', 'bigtop', 'seaside', 'garden', 'saver']) { await pick('s-theme', v); await p.waitForTimeout(120); await shot('05-' + v); } for (const v of ['rope', 'stars', 'scallop', 'plain', 'bunting']) await pick('s-border', v);
      await pick('s-theme', 'toybox'); await tab('print'); for (const v of [160, 120, 190]) await pick('s-size', v); await pick('s-paper', 'letter'); await p.waitForTimeout(300); await pick('s-paper', 'a4');
    });
    await test('background removal clears the wall and keeps the dog', async () => {
      await tab('pics'); await p.click('label:has(#key)'); await p.waitForTimeout(700);
      const r = await p.evaluate(() => { const c = WhirlClip.pictures[0], d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let clear = 0, solid = 0; for (let i = 3; i < d.length; i += 4) d[i] < 8 ? clear++ : d[i] > 247 && solid++; const n = d.length / 4; return [clear / n, solid / n]; });
      assert(r[0] > 0.55 && r[1] > 0.18, r.join()); await shot('06-background'); await p.click('label:has(#key)');
    });
    await test('undo takes back the last change', async () => { await pick('s-n', 8); await settled(); await p.click('#undo'); await settled(); assert.strictEqual(await p.evaluate(() => WhirlClip.state.n), 12); });
    await test('wrong and broken files give a clear message', async () => {
      await tab('film'); await p.setInputFiles('#file', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); assert(/not a video/.test(await p.textContent('#err')));
      await p.setInputFiles('#file', { name: 'broken.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(5000, 3) }); await p.waitForFunction(() => /cannot read/.test(document.getElementById('err').textContent)); await shot('07-error'); assert.strictEqual(await p.textContent('#srctag'), 'Example');
    });
    await test('an MP4 goes all the way to a PDF', async () => {
      await p.setInputFiles('#file', duck); await p.waitForFunction(() => WhirlClip.state.src.kind === 'video'); await settled(); assert.strictEqual(await p.textContent('#srctag'), 'Your clip');
      await p.click('#find'); await p.waitForFunction(() => !document.getElementById('find').disabled, null, { timeout: 180000 }); await settled(); await p.waitForTimeout(300); await shot('08-video');
      const len = await p.evaluate(() => WhirlClip.state.len), cycles = len / 1.2; assert(Math.abs(cycles - Math.round(cycles)) < 0.05, 'loop length ' + len); // the duck bobs every 1.2 s
      assert.strictEqual(await p.getAttribute('#seam', 'data-good'), 'yes');
      const unique = await p.evaluate(() => new Set(WhirlClip.pictures.map(c => c.toDataURL('image/jpeg', 0.5))).size); assert.strictEqual(unique, 12);
      await tab('print'); await p.waitForTimeout(300); const f = await download('pdf'), pdf = fs.readFileSync(f).toString('latin1'); assert(pdf.startsWith('%PDF-1.4') && pdf.includes('/MediaBox [0 0 595.276 841.890]') && pdf.includes('/Width 2480')); await p.locator('#ok').scrollIntoViewIfNeeded(); await shot('09-print');
      const png = fs.readFileSync(await download('png')); assert.strictEqual(png.readUInt32BE(16), 2480); assert(png.includes('pHYs'));
    });
    await test('the check ruler is 5 cm on every sheet at 300 dots per inch', async () => {
      const mm = await p.evaluate(() => {
        const out = [];
        for (const paper of ['a4', 'letter']) for (const g of [WhirlEngine.discGeometry({ n: 12, diameter: 190 }), WhirlEngine.stripGeometry({ n: 12, paper })]) for (const s of WhirlArt.sheets(g, [], { theme: 'saver', border: 'plain' }, paper)) {
          const k = 300 / 25.4, c = document.createElement('canvas'); c.width = Math.round(s.w * k); c.height = Math.round(s.h * k); const x = c.getContext('2d'); x.scale(k, k); s.draw(x);
          const d = x.getImageData(0, 0, c.width, c.height).data; let hit = 0; // the ruler is the one straight run of about 590 dark dots
          for (let y = c.height - 1; y > c.height * 0.6 && !hit; y--) { let run = 0; for (let i = 0; i <= c.width; i++) { const dark = i < c.width && d[(y * c.width + i) * 4] < 160; if (dark) run++; else { if (run > 560 && run < 620) hit = run; run = 0; } } }
          out.push(hit / k);
        }
        return out;
      });
      assert(mm.length === 6 && mm.every(v => Math.abs(v - 50) < 0.3), mm.join());
    });
    await test('printing uses one image per page in true size', async () => {
      await p.evaluate(() => WhirlClip.preparePrint()); await p.emulateMedia({ media: 'print' });
      const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true }).catch(() => null); fs.writeFileSync(path.join(shots, label + '-print.pdf'), pdf);
      const box = await p.evaluate(() => { const r = document.querySelector('#printer img').getBoundingClientRect(); return [r.width, r.height, document.querySelectorAll('#printer img').length]; }); assert(Math.abs(box[0] - 793.7) < 1 && Math.abs(box[1] - 1122.5) < 1 && box[2] === 1, box.join());
      assert.strictEqual((pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length, 1); await p.emulateMedia({ media: null });
    });
    await test('work is remembered after a reload', async () => {
      await p.waitForTimeout(700); await p.reload(); await p.waitForSelector('html[data-ready=yes]'); await p.waitForTimeout(800);
      assert.strictEqual(await p.evaluate(() => WhirlClip.state.src.kind), 'saved'); assert.strictEqual(await p.evaluate(() => WhirlClip.pictures.length), 12); await tab('film'); assert(await p.isVisible('#savednote')); await shot('10-reload');
    });
    await test('works with the keyboard', async () => {
      await p.click('#demos button[data-id=dog]'); await settled(); await p.focus('#wheel'); await p.keyboard.press('ArrowRight'); const a = await p.evaluate(() => WhirlClip.toy.theta); await p.keyboard.press('ArrowRight'); const b = await p.evaluate(() => WhirlClip.toy.theta); assert(Math.abs(a - b - Math.PI / 6) < 1e-6); await p.keyboard.press(' '); assert(await p.evaluate(() => WhirlClip.toy.motor));
      await tab('film'); await p.focus('#ha'); const s = await p.evaluate(() => WhirlClip.state.start); await p.keyboard.press('ArrowRight'); assert((await p.evaluate(() => WhirlClip.state.start)) > s); await p.focus('#crop'); await p.keyboard.press('-'); assert((await p.evaluate(() => WhirlClip.state.crop.s)) < 0.94);
    });
    await test('guide', async () => { for (const g of ['phone', 'drum', 'mirror']) { await pick('s-guide', g); await p.locator('#build').scrollIntoViewIfNeeded(); await p.waitForTimeout(150); await p.locator('#build').screenshot({ path: path.join(shots, `${label}-11-guide-${g}.png`) }); } });
    await test('no errors and nothing asked from another server', async () => { assert.deepStrictEqual(errors.filter(e => !/404/.test(e)), []); assert.deepStrictEqual(outside, []); });
    await ctx.close();
  }
  await browser.close(); server.close(); console.log(count + ' browser tests passed');
})().catch(e => { console.error('FAILED ' + e.message); process.exit(1); });
