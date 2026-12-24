/* WhirlClip engine: timing, geometry, colour key, loop search, PDF and PNG writing. No DOM, no dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WhirlEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const COUNTS = [8, 10, 12, 16];
  const PAPERS = { a4: { name: 'A4', w: 210, h: 297 }, letter: { name: 'Letter', w: 215.9, h: 279.4 } };
  const MAX_LOOP = 3, MIN_LOOP = 0.4;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- which moments of the clip become pictures ---------- */

  // n evenly spaced moments. The end itself is left out, because the loop starts again there.
  function frameTimes(start, len, n) {
    return Array.from({ length: n }, (_, i) => start + (i * len) / n);
  }

  // Every picture is a mix of one or two moments: [{t, w}], weights add up to 1.
  function loopPlan({ start, len, n, mode, duration }) {
    if (mode === 'there') {
      const half = n / 2; // forwards to the end, then backwards through the same moments
      return Array.from({ length: n }, (_, i) => [{ t: start + (len * (i <= half ? i : n - i)) / half, w: 1 }]);
    }
    const times = frameTimes(start, len, n);
    if (mode !== 'blend') return times.map(t => [{ t, w: 1 }]);
    const k = Math.max(2, Math.round(n / 4)), step = len / n, last = duration == null ? Infinity : duration;
    // Preferred: the first pictures fade in from what happens right after the end.
    if (start + len + (k - 1) * step <= last + 1e-6) {
      return times.map((t, i) => (i < k ? [{ t, w: (i + 0.5) / k }, { t: t + len, w: 1 - (i + 0.5) / k }] : [{ t, w: 1 }]));
    }
    // The clip ends there: let the last pictures fade into what happens right before the start.
    if (start - k * step >= -1e-6) {
      return times.map((t, i) => {
        const j = i - (n - k);
        if (j < 0) return [{ t, w: 1 }];
        const w = (j + 0.5) / k;
        return [{ t, w: 1 - w }, { t: Math.max(0, t - len), w }];
      });
    }
    // No spare film on either side: soften the seam by mixing the last pictures with the first one.
    return times.map((t, i) => {
      const j = i - (n - k);
      if (j < 0) return [{ t, w: 1 }];
      const w = ((j + 1) / (k + 1)) * 0.6;
      return [{ t, w: 1 - w }, { t: start, w }];
    });
  }

  const meanDiff = (a, b) => {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
    return s / a.length;
  };

  // How big is the jump from the last picture to the first, compared with a normal step? 1 = like any other step.
  function seamRatio(grays) {
    const n = grays.length;
    if (n < 3) return 1;
    let sum = 0;
    for (let i = 1; i < n; i++) sum += meanDiff(grays[i - 1], grays[i]);
    const step = sum / (n - 1);
    const seam = meanDiff(grays[n - 1], grays[0]);
    return step < 0.25 ? (seam < 0.5 ? 1 : 9) : seam / step;
  }

  // Look through small grey samples (dt seconds apart) for the stretch that ends most like it begins, with real movement in between.
  function bestLoop(samples, dt, minLen, maxLen) {
    const a = Math.max(2, Math.round(minLen / dt)), b = Math.round(maxLen / dt);
    let best = null;
    for (let i = 0; i + a < samples.length; i++) {
      let far = 0;
      const last = Math.min(samples.length - 1, i + b);
      for (let j = i + 1; j <= last; j++) {
        const d = meanDiff(samples[i], samples[j]);
        if (j - i < a) { far = Math.max(far, d); continue; }
        const e = j + 1 < samples.length ? meanDiff(samples[i + 1], samples[j + 1]) : i > 0 ? meanDiff(samples[i - 1], samples[j - 1]) : d;
        const score = (d + e) / 2 / (far + 1.5) + 0.03 * (j - i) * dt;
        if (far > 1 && (!best || score < best.score - 1e-9)) best = { start: i * dt, len: (j - i) * dt, score };
        far = Math.max(far, d);
      }
    }
    return best;
  }

  /* ---------- the disc (all sizes in millimetres, angles in radians, clockwise from the top) ---------- */

  function discGeometry({ n, diameter, shape = 'round', slits = true, band = 6.5 }) {
    const R = diameter / 2, step = TAU / n, half = step / 2;
    const slitW = Math.max(2.4, R * 0.036), slitLen = R * 0.27;
    const gap = slits ? slitW / 2 + 1.2 : 1.1;
    const rOut = R - band - 1, hub = Math.max(9, R * 0.15), rIn = hub + 2.5;
    let w, h, rc;
    if (shape === 'round') {
      const s = Math.sin(half);
      let rad = (rOut * s - gap) / (1 + s);
      rad = Math.min(rad, (rOut - rIn) / 2);
      w = h = rad * 2; rc = rOut - rad;
    } else {
      const aspect = shape === 'tall' ? 0.75 : 1;
      const top = hh => Math.sqrt(rOut * rOut - (hh * aspect * hh * aspect) / 4); // height where the outer corners touch the ring
      const fits = hh => {
        const y = top(hh) - hh;
        return y >= rIn && (hh * aspect) / 2 <= y * Math.tan(half) - gap / Math.cos(half);
      };
      let lo = 1, hi = rOut;
      for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (fits(m)) lo = m; else hi = m; }
      h = lo; w = lo * aspect; rc = top(lo) - lo / 2;
    }
    return {
      kind: 'disc', n, R, diameter, step, band, hub, shape, w, h, rc,
      pictures: Array.from({ length: n }, (_, i) => ({ index: i, angle: i * step })),
      slits: slits ? Array.from({ length: n }, (_, i) => ({ angle: (i + 0.5) * step, w: slitW, r0: R - slitLen, r1: R })) : []
    };
  }

  /* ---------- the zoetrope strip ---------- */

  function stripGeometry({ n, pieces = 2, paper = 'a4', shape = 'round' }) {
    const P = PAPERS[paper], margin = 10, notes = 24, tab = 10;
    const pageW = P.h, pageH = P.w; // landscape
    const per = n / pieces, aspect = shape === 'tall' ? 0.75 : 1;
    const maxH = (pageH - margin * 2 - notes - (pieces - 1) * 4) / pieces;
    const fixed = 14; // borders and gaps between slit row and picture row
    const picMax = Math.min(46, (maxH - fixed) / 1.85);
    let cell = Math.min((pageW - margin * 2 - tab) / per, picMax * aspect * 1.18 + 2);
    cell = Math.floor(cell * 2) / 2;
    let w = cell - 3, h = w / aspect;
    if (h > picMax) { h = picMax; w = h * aspect; }
    const slitLen = clamp(h * 0.85, 16, 40), slitW = clamp(cell * 0.085, 2.4, 3.6);
    const H = h + slitLen + fixed, L = cell * n;
    return {
      kind: 'strip', n, pieces, per, cell, w, h, H, L, tab, shape, margin, pageW, pageH,
      diameter: L / Math.PI, step: TAU / n,
      slitTop: 5, slitLen, slitW, picY: H - 5 - h / 2,
      pictures: Array.from({ length: n }, (_, i) => ({ index: i, x: (i + 0.5) * cell })),
      slits: Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * cell }))
    };
  }

  /* ---------- spinning ---------- */

  // Turns per minute at which a camera with this frame rate sees exactly one new picture per film frame.
  const rpmForCamera = (n, fps) => (fps / n) * 60;

  /* ---------- simple background removal ---------- */

  // The most common colour along the edge of a picture.
  function edgeColour(px, w, h) {
    const bins = new Map();
    const add = (x, y) => {
      const i = (y * w + x) * 4, k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
      const b = bins.get(k) || [0, 0, 0, 0];
      b[0] += px[i]; b[1] += px[i + 1]; b[2] += px[i + 2]; b[3]++; bins.set(k, b);
    };
    for (let x = 0; x < w; x++) { add(x, 0); add(x, 1); add(x, h - 1); }
    for (let y = 0; y < h; y++) { add(0, y); add(w - 1, y); }
    let best = null;
    bins.forEach(b => { if (!best || b[3] > best[3]) best = b; });
    return [Math.round(best[0] / best[3]), Math.round(best[1] / best[3]), Math.round(best[2] / best[3])];
  }

  // 0 = same colour. Brightness counts less than hue, so soft shadows go too.
  function colourDistance(r, g, b, c) {
    const dr = r - c[0], dg = g - c[1], db = b - c[2];
    const y = 0.299 * dr + 0.587 * dg + 0.114 * db;
    const u = db - y, v = dr - y;
    return Math.sqrt(0.35 * y * y + 0.6 * u * u + 0.9 * v * v);
  }

  // Makes the background transparent in place. edges = true only removes what is connected to the edge of the picture.
  function keyOut(px, w, h, colour, tol, edges) {
    const soft = 6 + tol * 0.35, n = w * h, d = new Float32Array(n);
    for (let i = 0; i < n; i++) d[i] = colourDistance(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], colour);
    let hit = null;
    if (edges) {
      hit = new Uint8Array(n);
      const stack = [], push = i => { if (!hit[i] && d[i] < tol + soft) { hit[i] = 1; if (d[i] < tol + soft * 0.6) stack.push(i); } };
      for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
      for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
      while (stack.length) {
        const i = stack.pop(), x = i % w;
        if (x > 0) push(i - 1);
        if (x < w - 1) push(i + 1);
        if (i >= w) push(i - w);
        if (i < n - w) push(i + w);
      }
    }
    let gone = 0;
    for (let i = 0; i < n; i++) {
      if (hit && !hit[i]) continue;
      const a = clamp((d[i] - tol) / soft, 0, 1);
      if (a < 1) {
        if (a > 0.05) for (let c = 0; c < 3; c++) px[i * 4 + c] = clamp((px[i * 4 + c] - colour[c] * (1 - a)) / a, 0, 255); // take the old background out of soft edges
        px[i * 4 + 3] = Math.round(px[i * 4 + 3] * a);
        gone += 1 - a;
      }
    }
    return gone / n;
  }

  /* ---------- files ---------- */

  let table = null;
  function crc32(bytes) {
    if (!table) table = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  // Writes the real size into a PNG, so programs open it at the right number of millimetres.
  function pngWithDpi(png, dpi) {
    const ppm = Math.round(dpi / 0.0254), chunk = new Uint8Array(21), v = new DataView(chunk.buffer);
    v.setUint32(0, 9); chunk.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); chunk[16] = 1;
    v.setUint32(17, crc32(chunk.subarray(4, 17)));
    const out = new Uint8Array(png.length + 21);
    out.set(png.subarray(0, 33)); out.set(chunk, 33); out.set(png.subarray(33), 54); // right after the IHDR block
    return out;
  }

  // pages: [{jpeg: Uint8Array, pxW, pxH, mmW, mmH}] -> a PDF whose pages have exactly that size.
  function buildPdf(pages, title) {
    const parts = [], offsets = [];
    let size = 0;
    const enc = s => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 255; return a; };
    const put = d => { const a = typeof d === 'string' ? enc(d) : d; parts.push(a); size += a.length; };
    const obj = (id, body) => { offsets[id] = size; put(id + ' 0 obj\n'); body(); put('\nendobj\n'); };
    const pt = mm => ((mm * 72) / 25.4).toFixed(3);
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'));
    obj(2, () => put('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((_, i) => 4 + i * 3 + ' 0 R').join(' ') + '] >>'));
    obj(3, () => put('<< /Title (' + String(title || 'WhirlClip').replace(/[()\\]/g, '') + ') /Creator (WhirlClip) >>'));
    pages.forEach((p, i) => {
      const id = 4 + i * 3, draw = `q ${pt(p.mmW)} 0 0 ${pt(p.mmH)} 0 0 cm /Im Do Q`;
      obj(id, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(p.mmW)} ${pt(p.mmH)}] /Resources << /XObject << /Im ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`));
      obj(id + 1, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
      obj(id + 2, () => {
        put(`<< /Type /XObject /Subtype /Image /Width ${p.pxW} /Height ${p.pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
        put(p.jpeg); put('\nendstream');
      });
    });
    const start = size, count = 4 + pages.length * 3;
    put(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) put(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF`);
    const out = new Uint8Array(size);
    let o = 0;
    parts.forEach(a => { out.set(a, o); o += a.length; });
    return out;
  }

  return { TAU, COUNTS, PAPERS, MAX_LOOP, MIN_LOOP, clamp, frameTimes, loopPlan, meanDiff, seamRatio, bestLoop, discGeometry, stripGeometry, rpmForCamera, edgeColour, colourDistance, keyOut, crc32, pngWithDpi, buildPdf };
});
