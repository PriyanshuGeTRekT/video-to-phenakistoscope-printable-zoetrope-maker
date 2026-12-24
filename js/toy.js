/* WhirlClip toy: the spinning preview. Physics, the smear without slits and the standing pictures through the slits. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const EYE = 0.055; // seconds of movement that the eye melts together (used for the smear)

  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  function Toy(canvas, hooks) {
    const cx2d = canvas.getContext('2d');
    const T = {
      theta: 0, omega: 0, motor: true, pps: 12, view: 'slits', glass: { x: 0.5, y: -0.46 }, glassDrum: { x: 0.24, y: -0.3 }, g: null, holding: false,
      W: 0, H: 0, dpr: 1, tilt: 0.3, dirty: true
    };
    let tex = null, near = null, cache = new Map(), nearCache = new Map(), shadow = null, last = 0, paint = null, wasMoving = false;

    /* ---- sizes ---- */
    T.resize = () => {
      const r = canvas.getBoundingClientRect();
      T.W = r.width; T.H = r.height; T.dpr = Math.min(2.5, Math.max(1, root.devicePixelRatio || 1));
      canvas.width = Math.round(T.W * T.dpr); canvas.height = Math.round(T.H * T.dpr);
      T.R = Math.min(T.W / 2 - 10, (T.H - 44) / 2); T.cx = T.W / 2; T.cy = T.R + 8;
      if (T.g) build();
    };
    T.setScene = (g, painter) => { T.g = g; paint = painter; T.step = TAU / g.n; build(); };

    function build() {
      cache = new Map(); nearCache = new Map(); T.dirty = true;
      const g = T.g;
      if (g.kind === 'disc') {
        const R = Math.min(1100, T.R * T.dpr);
        tex = make(R * 2, R * 2);
        const c = tex.getContext('2d'); c.translate(R, R); c.scale(R / g.R, R / g.R); paint(c, 'disc');
        shadow = make(T.R * 2.4, T.R * 2.4);
        const s = shadow.getContext('2d'), q = s.createRadialGradient(T.R * 1.2, T.R * 1.2, T.R * 0.86, T.R * 1.2, T.R * 1.2, T.R * 1.16);
        q.addColorStop(0, 'rgba(8,2,12,.62)'); q.addColorStop(1, 'rgba(8,2,12,0)'); s.fillStyle = q; s.fillRect(0, 0, shadow.width, shadow.height);
      } else {
        const r = g.diameter / 2, tm = tiltBare();
        T.sc = Math.min((T.W - 24) / (2 * r), (T.H - 74) / (2 * r * Math.sin(tm) + g.H * Math.cos(tm)));
        const k = Math.min(T.sc * T.dpr * 1.1, 4200 / g.L);
        tex = make(g.L * k, g.H * k); near = make(tex.width, tex.height);
        let c = tex.getContext('2d'); c.scale(tex.width / g.L, tex.height / g.H); paint(c, 'strip');
        c = near.getContext('2d'); c.scale(near.width / g.L, near.height / g.H); paint(c, 'outside');
      }
    }
    const tiltBare = () => Math.min(0.85, Math.atan(T.g.H / T.g.diameter) + 0.06);
    const tiltSlit = () => Math.atan((T.g.picY - T.g.slitTop - T.g.slitLen / 2) / T.g.diameter);

    /* ---- smear: the average of many turned copies, built by doubling ---- */
    function smearDisc(arc) {
      const q = Math.round(arc / 0.03);
      if (q < 1) return tex;
      if (cache.has(q)) return cache.get(q);
      const S = Math.min(tex.width, 1000), total = q * 0.03, n = Math.max(3, Math.ceil(Math.log2(total / 0.006)));
      let a = make(S, S), b = make(S, S);
      a.getContext('2d').drawImage(tex, 0, 0, S, S);
      let d = total / Math.pow(2, n);
      for (let i = 0; i < n; i++, d *= 2) {
        const c = b.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5;
        for (const s of [-1, 1]) { c.setTransform(1, 0, 0, 1, S / 2, S / 2); c.rotate((s * d) / 2); c.drawImage(a, -S / 2, -S / 2); }
        [a, b] = [b, a];
      }
      if (cache.size > 24) cache.delete(cache.keys().next().value);
      cache.set(q, a);
      return a;
    }
    function smearStrip(src, store, arc) {
      const q = Math.round(arc / 0.03);
      if (q < 1) return src;
      if (store.has(q)) return store.get(q);
      const W = src.width, H = src.height, total = (q * 0.03 * W) / TAU, n = Math.max(3, Math.ceil(Math.log2(total)));
      let a = make(W, H), b = make(W, H);
      a.getContext('2d').drawImage(src, 0, 0);
      let d = total / Math.pow(2, n);
      for (let i = 0; i < n; i++, d *= 2) {
        const c = b.getContext('2d'); c.clearRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5;
        for (const s of [-1, 1]) { const x = (s * d) / 2; c.drawImage(a, x, 0); c.drawImage(a, x < 0 ? x + W : x - W, 0); }
        [a, b] = [b, a];
      }
      if (store.size > 16) store.delete(store.keys().next().value);
      store.set(q, a);
      return a;
    }

    /* ---- drawing ---- */
    const speed = () => Math.abs(T.omega) / T.step;
    const lockAngle = () => Math.round(T.theta / T.step) * T.step;
    const lockAmount = () => smooth(2.6, 5.6, speed());

    function disc(c, img, angle, alpha) {
      if (alpha <= 0) return;
      c.save(); c.globalAlpha = alpha; c.translate(T.cx, T.cy); c.rotate(angle); c.imageSmoothingQuality = 'high'; c.drawImage(img, -T.R, -T.R, T.R * 2, T.R * 2); c.restore();
    }
    function discScene(c, slits) {
      const s = slits ? lockAmount() : 0;
      if (s < 1) disc(c, smearDisc(Math.abs(T.omega) * EYE), T.theta, 1);
      if (s > 0) disc(c, tex, lockAngle(), s);
    }
    function wood(c, x, y0, y1, w) {
      const g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
      g.addColorStop(0, '#4b2415'); g.addColorStop(0.35, '#b06a35'); g.addColorStop(0.55, '#d08a4a'); g.addColorStop(1, '#4a2212');
      c.fillStyle = g; c.fillRect(x - w / 2, y0, w, y1 - y0);
    }
    function pin(c) {
      const r = Math.max(5, T.R * 0.022), g = c.createRadialGradient(T.cx - r * 0.4, T.cy - r * 0.5, 0, T.cx, T.cy, r);
      g.addColorStop(0, '#fff3c8'); g.addColorStop(0.45, '#d9a94a'); g.addColorStop(1, '#6d4413');
      c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 6; c.shadowOffsetY = 2; c.fillStyle = g; c.beginPath(); c.arc(T.cx, T.cy, r, 0, TAU); c.fill(); c.restore();
    }

    // One curved wall of the drum, drawn in narrow slices
    function wall(c, img, far, angle, tilt, alpha, y0, y1) {
      if (alpha <= 0) return;
      const g = T.g, r = (g.diameter / 2) * T.sc, sinT = Math.sin(tilt) * r, h = g.H * T.sc * Math.cos(tilt), W = img.width, H = img.height;
      const N = 72, off = (0.5 / g.n) * W;
      c.save(); c.globalAlpha = alpha; c.imageSmoothingQuality = 'high';
      const sy = y0 * H, sh = (y1 - y0) * H, dy = -h / 2 + y0 * h, dh = (y1 - y0) * h;
      for (let i = 0; i < N; i++) {
        const a0 = -Math.PI / 2 + (i / N) * Math.PI, a1 = a0 + Math.PI / N;
        const xa = Math.sin(a0) * r, xb = Math.sin(a1) * r, ya = (far ? -1 : 1) * Math.cos(a0) * sinT, yb = (far ? -1 : 1) * Math.cos(a1) * sinT;
        const w = xb - xa; if (w < 0.05) continue;
        const u0 = far ? a0 - angle : Math.PI - a0 - angle, u = far ? u0 : u0 - Math.PI / N;
        let sx = ((((u / TAU) * W + off) % W) + W) % W; const sw = W / (2 * N);
        c.save(); c.transform(1, (yb - ya) / w, 0, 1, T.cx + xa, T.cyD + ya);
        if (!far) { c.translate(w, 0); c.scale(-1, 1); }
        const p1 = Math.min(sw, W - sx), f = w / sw;
        c.drawImage(img, sx, sy, p1, sh, 0, dy, p1 * f + 0.6, dh);
        if (p1 < sw - 0.01) c.drawImage(img, 0, sy, sw - p1, sh, p1 * f, dy, (sw - p1) * f + 0.6, dh);
        c.restore();
      }
      c.restore();
    }
    function drumScene(c, slits) {
      const g = T.g, tilt = T.tilt, r = (g.diameter / 2) * T.sc, e = r * Math.sin(tilt), h = g.H * T.sc * Math.cos(tilt), top = T.cyD - h / 2, bot = T.cyD + h / 2;
      const s = slits ? lockAmount() : 0, arc = Math.abs(T.omega) * EYE;
      // floor
      c.save(); c.beginPath(); c.ellipse(T.cx, bot, r, e, 0, 0, TAU); c.fillStyle = '#5b3a26'; c.fill(); c.restore();
      if (s < 1) wall(c, smearStrip(tex, cache, arc), true, T.theta, tilt, 1, 0, 1);
      if (s > 0) wall(c, tex, true, lockAngle(), tilt, s, 0, 1);
      // light inside: darker at the sides
      c.save(); c.beginPath(); c.ellipse(T.cx, bot, r, e, 0, Math.PI, TAU); c.ellipse(T.cx, top, r, e, 0, TAU, Math.PI, true); c.closePath();
      const q = c.createLinearGradient(T.cx - r, 0, T.cx + r, 0); q.addColorStop(0, 'rgba(20,6,26,.62)'); q.addColorStop(0.22, 'rgba(20,6,26,.12)'); q.addColorStop(0.5, 'rgba(20,6,26,0)'); q.addColorStop(0.78, 'rgba(20,6,26,.12)'); q.addColorStop(1, 'rgba(20,6,26,.62)');
      c.fillStyle = q; c.fill(); c.restore();
      // outside wall. At speed the row of slits turns into a thin veil that you can look through.
      const img = smearStrip(near, nearCache, arc), cut = (g.slitTop + g.slitLen + 1) / g.H, a0 = (g.slitTop - 1) / g.H;
      wall(c, img, false, T.theta, tilt, 1, 0, a0); wall(c, img, false, T.theta, tilt, 1 - 0.8 * s, a0, cut); wall(c, img, false, T.theta, tilt, 1, cut, 1);
      c.save(); c.beginPath(); c.ellipse(T.cx, top, r, e, 0, Math.PI, 0, true); c.ellipse(T.cx, bot, r, e, 0, 0, Math.PI); c.closePath();
      const l = c.createLinearGradient(T.cx - r, 0, T.cx + r, 0); l.addColorStop(0, 'rgba(10,2,14,.6)'); l.addColorStop(0.3, 'rgba(255,240,210,.10)'); l.addColorStop(0.42, 'rgba(255,240,210,.14)'); l.addColorStop(0.7, 'rgba(10,2,14,.06)'); l.addColorStop(1, 'rgba(10,2,14,.62)');
      c.globalAlpha = 1 - 0.55 * s; c.fillStyle = l; c.fill(); c.restore();
      c.lineWidth = 2.4; c.strokeStyle = '#e9c375'; c.beginPath(); c.ellipse(T.cx, top, r, e, 0, 0, TAU); c.stroke();
    }

    function glass(c) {
      const p = glassPos(), r = p.r;
      c.save(); c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.clip();
      c.clearRect(p.x - r, p.y - r, r * 2, r * 2); c.fillStyle = '#1b0b23'; c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      T.g.kind === 'disc' ? discScene(c, true) : drumScene(c, true);
      const g = c.createRadialGradient(p.x - r * 0.3, p.y - r * 0.4, r * 0.1, p.x, p.y, r); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(0.7, 'rgba(255,255,255,0)'); g.addColorStop(0.93, 'rgba(30,8,40,.12)'); g.addColorStop(1, 'rgba(30,8,40,.5)');
      c.fillStyle = g; c.fillRect(p.x - r, p.y - r, r * 2, r * 2); c.restore();
      c.save(); c.translate(p.x, p.y); c.shadowColor = 'rgba(8,2,12,.55)'; c.shadowBlur = 16; c.shadowOffsetY = 7;
      const a = p.a, hw = r * 0.115;
      c.save(); c.rotate(a); const w = c.createLinearGradient(0, -hw, 0, hw); w.addColorStop(0, '#d08a4a'); w.addColorStop(0.45, '#a55e2e'); w.addColorStop(1, '#451f10');
      c.fillStyle = w; c.beginPath(); c.roundRect(r * 1.16, -hw, r * 0.72, hw * 2, hw); c.fill(); c.fillStyle = '#d9a94a'; c.fillRect(r * 1.03, -hw * 0.8, r * 0.18, hw * 1.6); c.restore();
      const b = c.createLinearGradient(-r, -r, r, r); b.addColorStop(0, '#fff0bd'); b.addColorStop(0.3, '#c8923a'); b.addColorStop(0.55, '#f3d68c'); b.addColorStop(1, '#7a4c15');
      c.lineWidth = r * 0.09; c.strokeStyle = b; c.beginPath(); c.arc(0, 0, r * 1.02, 0, TAU); c.stroke(); c.shadowColor = 'transparent';
      c.lineWidth = 1; c.strokeStyle = 'rgba(60,26,8,.8)'; c.beginPath(); c.arc(0, 0, r * 0.975, 0, TAU); c.stroke(); c.restore();
    }
    const span = () => (T.g.kind === 'disc' ? T.R : (T.g.diameter / 2) * T.sc);
    const lens = () => (T.g.kind === 'disc' ? T.glass : T.glassDrum);
    function glassPos() {
      const s = span(), cy = T.g.kind === 'disc' ? T.cy : T.cyD, r = T.g.kind === 'disc' ? T.R * 0.37 : Math.min(s * 0.42, T.H * 0.24);
      const g = lens(), x = clamp(T.cx + g.x * s, r * 0.8, T.W - r * 0.8), y = clamp(cy + g.y * s, r * 1.08, T.H - r * 1.08);
      // the handle swings down near the edge so that it never leaves the picture
      const room = (x > T.cx ? T.W - x : x) - 6, a = Math.max(0.55, Math.acos(clamp(room / (r * 1.9), 0, 1)) + 0.08), low = T.H - 6 - y < Math.sin(a) * r * 1.9 ? -a : a;
      return { x, y, r, a: x > T.cx ? low : Math.PI - low };
    }

    // the same sunburst as the page behind it, used where the toy floats over the settings
    function sunburst(c) {
      const r = T.W + T.H, a = T.theta * 0.22 - Math.PI / 2; c.fillStyle = '#371944'; c.fillRect(0, 0, T.W, T.H); c.fillStyle = '#2c1337'; c.beginPath();
      for (let i = 0; i < 24; i++) { const b = a + (i * TAU) / 24; c.moveTo(T.cx, T.cy); c.lineTo(T.cx + Math.cos(b) * r, T.cy + Math.sin(b) * r); c.lineTo(T.cx + Math.cos(b + TAU / 48) * r, T.cy + Math.sin(b + TAU / 48) * r); c.closePath(); }
      c.fill();
    }
    function render() {
      const c = cx2d, g = T.g;
      c.setTransform(T.dpr, 0, 0, T.dpr, 0, 0); c.clearRect(0, 0, T.W, T.H);
      if (T.floating) sunburst(c);
      if (g.kind === 'disc') {
        wood(c, T.cx, T.cy, T.H, Math.max(16, T.R * 0.075));
        c.drawImage(shadow, T.cx - T.R * 1.2, T.cy - T.R * 1.2 + 14, T.R * 2.4, T.R * 2.4);
        discScene(c, T.view === 'slits'); pin(c);
      } else {
        const r = (g.diameter / 2) * T.sc, e = r * Math.sin(T.tilt), h = g.H * T.sc * Math.cos(T.tilt);
        T.cyD = (T.H - 46) / 2 + 2;
        const bot = T.cyD + h / 2 + e;
        const q = c.createRadialGradient(T.cx, 0, r * 0.2, T.cx, 0, r * 1.12); q.addColorStop(0, 'rgba(8,2,12,.7)'); q.addColorStop(1, 'rgba(8,2,12,0)');
        c.save(); c.translate(0, bot + 6); c.scale(1, 0.22); c.fillStyle = q; c.fillRect(0, -r * 1.2, T.W, r * 2.4); c.restore();
        wood(c, T.cx, bot - 8, T.H, Math.max(22, r * 0.12));
        drumScene(c, T.view === 'slits');
      }
      if (T.view === 'glass') glass(c);
    }

    function tick(now) {
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      if (!T.g || !T.W) return;
      if (!T.holding) {
        if (T.motor) T.omega += (-T.pps * T.step - T.omega) * (1 - Math.exp(-dt * 3.2));
        else if (T.omega) { T.omega *= Math.exp(-dt * 0.13); const f = 0.12 * dt; T.omega = Math.abs(T.omega) < f ? 0 : T.omega - Math.sign(T.omega) * f; }
        T.theta += T.omega * dt;
      }
      let moving = T.omega !== 0 || T.holding || wasMoving;
      wasMoving = T.omega !== 0;
      if (T.g.kind === 'strip') {
        const want = T.view === 'slits' ? tiltSlit() : tiltBare(), d = want - T.tilt;
        if (Math.abs(d) > 0.001) { T.tilt += d * (1 - Math.exp(-dt * 5)); moving = true; }
      }
      if (moving || T.dirty) { T.dirty = false; render(); }
      hooks.frame(T, speed());
    }

    /* ---- hand ---- */
    let grab = null;
    const local = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const angleAt = (x, y) => (T.g.kind === 'disc' ? Math.atan2(y - T.cy, x - T.cx) : -x / Math.max(40, span()));
    const onToy = (x, y) => (T.g.kind === 'disc' ? Math.hypot(x - T.cx, y - T.cy) < T.R + 8 : Math.abs(x - T.cx) < span() + 8);
    const onGlass = (x, y) => {
      if (T.view !== 'glass') return false;
      const p = glassPos(), dx = x - p.x, dy = y - p.y, hx = Math.cos(p.a) * dx + Math.sin(p.a) * dy, hy = -Math.sin(p.a) * dx + Math.cos(p.a) * dy;
      return Math.hypot(dx, dy) < p.r * 1.08 || (hx > 0 && hx < p.r * 1.95 && Math.abs(hy) < p.r * 0.25);
    };
    canvas.addEventListener('pointerdown', e => {
      const [x, y] = local(e);
      if (e.button) return;
      if (onGlass(x, y)) { const p = glassPos(); grab = { glass: true, dx: x - p.x, dy: y - p.y }; }
      else if (onToy(x, y)) { grab = { a: angleAt(x, y), log: [[performance.now(), T.theta]] }; T.holding = true; T.omega = 0; }
      else return;
      canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); hooks.hold && hooks.hold();
    });
    canvas.addEventListener('pointermove', e => {
      const [x, y] = local(e);
      if (!grab) { canvas.style.cursor = onGlass(x, y) ? 'move' : onToy(x, y) ? 'grab' : 'default'; return; }
      if (grab.glass) { Object.assign(lens(), { x: (x - grab.dx - T.cx) / span(), y: (y - grab.dy - (T.g.kind === 'disc' ? T.cy : T.cyD)) / span() }); T.dirty = true; return; }
      const a = angleAt(x, y); let d = a - grab.a; if (T.g.kind === 'disc') { if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; }
      grab.a = a; T.theta += d;
      const now = performance.now(); grab.log.push([now, T.theta]); while (grab.log.length > 2 && now - grab.log[0][0] > 90) grab.log.shift();
      const q = grab.log[0]; T.omega = now > q[0] ? (T.theta - q[1]) / ((now - q[0]) / 1000) : 0;
    });
    const drop = () => {
      if (!grab) return;
      canvas.classList.remove('held');
      if (!grab.glass) {
        T.holding = false; T.motor = false;
        const end = grab.log[grab.log.length - 1]; if (performance.now() - end[0] > 90) T.omega = 0;
        T.omega = clamp(T.omega, -30 * T.step, 30 * T.step); hooks.release && hooks.release();
      }
      grab = null; T.dirty = true;
    };
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.addEventListener('keydown', e => {
      const k = e.key;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k === ' ') hooks.toggle();
      else if (/^Arrow/.test(k) && e.shiftKey && T.view === 'glass') { const g = lens(); g.x = clamp(g.x + (k === 'ArrowRight' ? 0.06 : k === 'ArrowLeft' ? -0.06 : 0), -1, 1); g.y = clamp(g.y + (k === 'ArrowDown' ? 0.06 : k === 'ArrowUp' ? -0.06 : 0), -1, 1); T.dirty = true; }
      else if (k === 'ArrowRight' || k === 'ArrowLeft') { T.motor = false; T.omega = 0; T.theta = (Math.round(T.theta / T.step) + (k === 'ArrowRight' ? -1 : 1)) * T.step; T.dirty = true; hooks.release && hooks.release(); }
      else return;
      e.preventDefault();
    });

    requestAnimationFrame(t => { last = t; tick(t); });
    T.speed = speed; T.glassPos = glassPos;
    return T;
  }
  root.WhirlToy = Toy;
})(window);
