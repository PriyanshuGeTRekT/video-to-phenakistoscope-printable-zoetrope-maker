/* node test/engine.test.js */
const assert = require('assert'), E = require('../js/engine.js');
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) <= e, a + ' is not ' + b);

test('picture times are evenly spaced and leave the end out', () => {
  for (const c of E.COUNTS) {
    const t = E.frameTimes(2, 1.5, c);
    assert.strictEqual(t.length, c); near(t[0], 2);
    for (let i = 1; i < c; i++) near(t[i] - t[i - 1], 1.5 / c);
    near(t[c - 1] + 1.5 / c, 3.5);
  }
});
test('blend: weights add up to 1, every moment lies inside the clip', () => {
  for (const c of E.COUNTS) for (const [start, len, duration] of [[1, 1, 6], [4, 2, 6], [0, 2, 2], [0, 1, 1.1]]) {
    const p = E.loopPlan({ start, len, n: c, mode: 'blend', duration });
    assert.strictEqual(p.length, c);
    p.forEach(parts => { near(parts.reduce((s, x) => s + x.w, 0), 1); parts.forEach(x => assert(x.t >= -1e-6 && x.t <= duration + 1e-6, 'time ' + x.t)); });
    assert(p.some(x => x.length === 2));
  }
});
test('blend really makes the seam smaller on footage that drifts', () => {
  const value = t => t * 100; // brightness rises steadily, so a straight cut jumps back
  const jump = mode => { const v = E.loopPlan({ start: 1, len: 1, n: 12, mode, duration: 5 }).map(p => p.reduce((s, x) => s + x.w * value(x.t), 0)); return Math.max(...v.map((x, i) => Math.abs(x - v[(i + 1) % 12]))); };
  assert(jump('blend') < jump('cut') * 0.55); assert(jump('there') < jump('cut') * 0.25);
});
test('there and back is a mirror', () => {
  const p = E.loopPlan({ start: 0, len: 1, n: 12, mode: 'there' });
  near(p[0][0].t, 0); near(p[6][0].t, 1); for (let i = 1; i < 6; i++) near(p[i][0].t, p[12 - i][0].t);
});
test('disc: chosen number of pictures, equal angles, in order, nothing overlaps', () => {
  for (const c of E.COUNTS) for (const d of [190, 160, 120]) for (const shape of ['round', 'square', 'tall']) for (const slits of [true, false]) {
    const g = E.discGeometry({ n: c, diameter: d, shape, slits });
    assert.strictEqual(g.pictures.length, c); assert.strictEqual(g.slits.length, slits ? c : 0);
    g.pictures.forEach((p, i) => { assert.strictEqual(p.index, i); near(p.angle, (i * 2 * Math.PI) / c); });
    g.slits.forEach((s, i) => near(s.angle, ((i + 0.5) * 2 * Math.PI) / c));
    assert(g.w > 9, 'picture too small: ' + g.w);
    // sample the outline of a picture: it must stay in its slice, clear of slits, border and hub
    const half = Math.PI / c, slit = slits ? g.slits[0].w / 2 : 0;
    for (let k = 0; k < 360; k++) {
      const a = (k * Math.PI) / 180; let x, y;
      if (shape === 'round') { x = (Math.cos(a) * g.w) / 2; y = g.rc + (Math.sin(a) * g.h) / 2; }
      else { const m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); x = ((Math.cos(a) / m) * g.w) / 2; y = g.rc + ((Math.sin(a) / m) * g.h) / 2; }
      const r = Math.hypot(x, y); assert(r <= g.R - g.band + 1e-3); assert(r >= g.hub);
      const toLine = y * Math.sin(half) - Math.abs(x) * Math.cos(half); assert(toLine >= slit - 1e-3, `slit cuts picture: ${c} ${d} ${shape} ${toLine}`);
    }
  }
});
test('discs fit on both papers with a printer margin', () => { for (const p of Object.values(E.PAPERS)) assert(p.w - 190 >= 20); });
test('zoetrope strips fit on the page and close into a ring', () => {
  for (const c of E.COUNTS) for (const pieces of [1, 2]) for (const paper of ['a4', 'letter']) for (const shape of ['round', 'square', 'tall']) {
    const g = E.stripGeometry({ n: c, pieces, paper, shape });
    assert.strictEqual(g.pictures.length, c); near(g.L, g.cell * c); near(g.diameter * Math.PI, g.L);
    g.pictures.forEach((p, i) => { near(p.x, (i + 0.5) * g.cell); near(g.slits[i].x, p.x); });
    assert(g.per * g.cell + g.tab <= g.pageW - 2 * g.margin + 1e-6, 'too wide');
    assert(pieces * g.H + (pieces - 1) * 4 + 24 + 2 * g.margin <= g.pageH + 1e-6, 'too high');
    assert(g.w <= g.cell - 2 && g.slitTop + g.slitLen < g.picY - g.h / 2);
    assert(g.diameter + 16 <= E.PAPERS[paper].w - 10, 'base does not fit: ' + g.diameter);
  }
});
test('camera speed: 12 pictures at 30 a second is 150 turns a minute', () => { near(E.rpmForCamera(12, 30), 150); near(E.rpmForCamera(16, 24), 90); });
test('background removal keeps the subject and inner areas of the same colour', () => {
  const w = 40, px = new Uint8ClampedArray(w * w * 4);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - 20, y - 20), c = r < 4 ? [90, 200, 190] : r < 12 ? [180, 60, 40] : [90, 200, 190], i = (y * w + x) * 4;
    px.set([...c, 255], i);
  }
  const colour = E.edgeColour(px, w, w); assert.deepStrictEqual(colour, [90, 200, 190]);
  const a = px.slice(), b = px.slice(); E.keyOut(a, w, w, colour, 20, true); E.keyOut(b, w, w, colour, 20, false);
  const alpha = (p, x, y) => p[(y * w + x) * 4 + 3];
  assert.strictEqual(alpha(a, 1, 1), 0); assert.strictEqual(alpha(a, 20, 10), 255); assert.strictEqual(alpha(a, 20, 20), 255); assert.strictEqual(alpha(b, 20, 20), 0);
});
test('loop search finds the period of a repeating movement', () => {
  const dt = 1 / 12, s = Array.from({ length: 60 }, (_, i) => Float32Array.from({ length: 64 }, (_, k) => 128 + 90 * Math.sin((i * dt * 2 * Math.PI) / 1.25 + k * 0.4) + (i < 9 ? k : 0)));
  const b = E.bestLoop(s, dt, 0.5, 3); near(b.len, 1.25, 0.05); assert(b.start >= 8 * dt);
  assert.strictEqual(E.bestLoop(Array.from({ length: 40 }, () => new Float32Array(64)), dt, 0.5, 3), null);
});
test('seam ratio: about 1 for a closed loop, large for an open one', () => {
  const f = (i, k) => Float32Array.from({ length: 32 }, (_, x) => 100 * Math.sin((i * k * 2 * Math.PI) / 12 + x));
  assert(E.seamRatio(Array.from({ length: 12 }, (_, i) => f(i, 1))) < 1.2); assert(E.seamRatio(Array.from({ length: 12 }, (_, i) => f(i, 0.5))) > 3);
});
test('PDF: exact page size, no scaling hint, correct cross reference table', () => {
  const pdf = Buffer.from(E.buildPdf([{ jpeg: new Uint8Array([255, 216, 255, 217]), pxW: 2480, pxH: 3508, mmW: 210, mmH: 297 }, { jpeg: new Uint8Array([255, 216, 255, 217]), pxW: 1, pxH: 1, mmW: 279.4, mmH: 215.9 }], 'T(e)st')).toString('latin1');
  assert(pdf.includes('/MediaBox [0 0 595.276 841.890]') && pdf.includes('/MediaBox [0 0 792.000 612.000]') && pdf.includes('/PrintScaling /None') && pdf.includes('/Count 2'));
  const x = +pdf.match(/startxref\n(\d+)/)[1]; assert.strictEqual(pdf.slice(x, x + 4), 'xref');
  pdf.slice(x).split('\n').slice(3).filter(l => / n $/.test(l)).forEach((l, i) => assert(pdf.slice(+l.slice(0, 10)).startsWith(i + 1 + ' 0 obj')));
});
test('PNG gets its real size', () => {
  assert.strictEqual(E.crc32(Buffer.from('123456789')), 0xcbf43926);
  const fake = new Uint8Array(60).fill(7), out = Buffer.from(E.pngWithDpi(fake, 300));
  assert.strictEqual(out.length, 81); assert.strictEqual(out.slice(37, 41).toString(), 'pHYs'); assert.strictEqual(out.readUInt32BE(41), 11811); assert.strictEqual(out[49], 1);
  assert.strictEqual(out.readUInt32BE(50), E.crc32(out.slice(37, 50)));
});
console.log(n + ' tests passed');
