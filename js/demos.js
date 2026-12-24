/* WhirlClip built-in example clips, drawn in code. Each one behaves like a short video: draw(ctx, w, h, seconds). */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, INK = '#33123f';

  // Smooth loop through key values. keys: [[phase, value], ...] with phase 0..1
  function key(p, keys) {
    const n = keys.length;
    p -= Math.floor(p);
    let i = n - 1;
    for (let k = 0; k < n; k++) if (p >= keys[k][0]) i = k;
    if (p < keys[0][0]) i = n - 1;
    const at = k => [keys[((k % n) + n) % n][0] + Math.floor(k / n), keys[((k % n) + n) % n][1]];
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    let x = p; if (x < b[0]) x += 1;
    const u = (x - b[0]) / (c[0] - b[0]), u2 = u * u, u3 = u2 * u;
    const m1 = ((c[1] - a[1]) / (c[0] - a[0])) * (c[0] - b[0]), m2 = ((d[1] - b[1]) / (d[0] - b[0])) * (c[0] - b[0]);
    return (2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c[1] + (u3 - u2) * m2;
  }
  const mix = (a, b, u) => a + (b - a) * u;

  function fit(ctx, w, h, wall) {
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
    const s = Math.min(w / 1280, h / 720);
    ctx.translate(w / 2, h / 2); ctx.scale(s, s); ctx.translate(-640, -360);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  function star(ctx, x, y, r, rot, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = rot + (i * TAU) / 10 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  /* ---- sausage dog jumping through a hoop ---- */
  function dog(ctx, w, h, t) {
    ctx.save(); fit(ctx, w, h, '#8ec9c0');
    const p = t - Math.floor(t);
    const up = key(p, [[0, 4], [0.12, -16], [0.24, 40], [0.42, 150], [0.6, 60], [0.72, -18], [0.86, 8]]);
    const pitch = key(p, [[0, 0], [0.12, 0.1], [0.24, -0.42], [0.42, -0.05], [0.58, 0.36], [0.72, 0.12], [0.86, -0.02]]);
    const front = key(p, [[0, 0.2], [0.12, -0.35], [0.24, 0.9], [0.42, 1.25], [0.6, 0.55], [0.72, 0], [0.86, -0.5]]);
    const back = key(p, [[0, -0.1], [0.12, 0.55], [0.24, -0.75], [0.42, -1.25], [0.6, -0.7], [0.72, 0.35], [0.86, 0.5]]);
    const ear = key(p, [[0, 0.1], [0.14, 0.35], [0.28, 0.75], [0.44, -0.2], [0.6, -1.35], [0.74, -0.5], [0.88, 0.3]]);
    const tail = key(p, [[0, 0.2], [0.2, -0.5], [0.42, 0.35], [0.62, 0.9], [0.8, -0.3]]);
    const arch = key(p, [[0, 0], [0.12, 26], [0.26, -18], [0.42, -26], [0.6, 16], [0.74, 20], [0.88, 0]]);
    // shadow on the floor
    const sh = 1 - up / 260;
    ctx.fillStyle = 'rgba(26,70,72,.26)'; ctx.beginPath(); ctx.ellipse(640, 592, 210 * sh, 17 * sh, 0, 0, TAU); ctx.fill();
    // the hoop flies past from right to left
    const hx = 640 + (0.42 - p) * 1500, hy = 330;
    const hoop = side => {
      ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? hx - 90 : hx, 0, 90, 720); ctx.clip();
      const el = (r, col, lw, dash) => { ctx.beginPath(); ctx.setLineDash(dash || []); ctx.ellipse(hx, hy, 56 * r, 205 * r, 0, 0, TAU); ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]); };
      el(1, INK, 40); el(1, '#f6e6c0', 27); ctx.lineCap = 'butt'; el(1, '#d2452f', 27, [44, 44]); ctx.lineCap = 'round';
      ctx.restore();
    };
    const stand = () => { ctx.strokeStyle = INK; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(hx, 548); ctx.lineTo(hx, 590); ctx.moveTo(hx - 52, 592); ctx.lineTo(hx + 52, 592); ctx.stroke(); ctx.strokeStyle = '#e4b04a'; ctx.lineWidth = 13; ctx.stroke(); };
    stand(); hoop(-1);

    ctx.save(); ctx.translate(628, 470 - up); ctx.rotate(pitch);
    const leg = (x, y, ang, bend, col, pass) => {
      const a = Math.PI / 2 - ang, kx = x + Math.cos(a) * 44, ky = y + Math.sin(a) * 44, b = a + bend, fx = kx + Math.cos(b) * 40, fy = ky + Math.sin(b) * 40;
      ctx.strokeStyle = pass ? col : INK; ctx.lineWidth = pass ? 38 : 54;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.lineWidth = pass ? 32 : 48; if (pass) ctx.strokeStyle = '#f0c07c';
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(b - 1.35) * 15, fy + Math.sin(b - 1.35) * 15); ctx.stroke();
    };
    const body = pass => {
      ctx.strokeStyle = pass ? '#b5632f' : INK; ctx.lineWidth = pass ? 104 : 120;
      ctx.beginPath(); ctx.moveTo(-150, 0); ctx.quadraticCurveTo(0, -arch * 1.6, 130, -4); ctx.stroke();
      ctx.lineWidth = pass ? 74 : 90; ctx.beginPath(); ctx.moveTo(130, -14); ctx.lineTo(186, -74); ctx.stroke();
      if (pass) { ctx.strokeStyle = '#f0c07c'; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(-96, 34); ctx.quadraticCurveTo(0, 36 - arch * 1.4, 118, 32); ctx.stroke(); }
    };
    const tailD = pass => { ctx.strokeStyle = pass ? '#b5632f' : INK; ctx.lineWidth = pass ? 20 : 36; ctx.beginPath(); ctx.moveTo(-188, -18); ctx.quadraticCurveTo(-240, -40 - tail * 20, -262 + tail * 20, -92 - tail * 34); ctx.stroke(); };
    // far legs, tail, body, near legs: first the outline, then the colour
    for (const pass of [0, 1]) { leg(-128, 26, back - 0.28, 0.35, '#8c4623', pass); leg(150, 24, front + 0.24, -0.25, '#8c4623', pass); }
    for (const pass of [0, 1]) { tailD(pass); body(pass); }
    for (const pass of [0, 1]) { leg(-160, 28, back, 0.35, '#b5632f', pass); leg(116, 28, front, -0.25, '#b5632f', pass); }
    ctx.strokeStyle = '#b5632f'; ctx.lineWidth = 60; ctx.beginPath(); ctx.moveTo(-158, 6); ctx.lineTo(-158, 14); ctx.moveTo(118, 6); ctx.lineTo(118, 12); ctx.stroke();
    // head
    ctx.save(); ctx.translate(196, -92); ctx.rotate(-pitch * 0.75 + 0.04);
    const head = pass => {
      ctx.strokeStyle = pass ? '#b5632f' : INK; ctx.lineWidth = pass ? 88 : 104; ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(14, 0); ctx.stroke();
      ctx.lineWidth = pass ? 44 : 60; ctx.beginPath(); ctx.moveTo(30, 10); ctx.lineTo(108, 20); ctx.stroke();
      if (pass) { ctx.strokeStyle = '#f0c07c'; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(46, 24); ctx.lineTo(108, 29); ctx.stroke(); }
    };
    // tongue
    ctx.strokeStyle = INK; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(72, 40); ctx.lineTo(62 - ear * 8, 62); ctx.stroke();
    ctx.strokeStyle = '#ee7f86'; ctx.lineWidth = 13; ctx.stroke();
    head(0); head(1);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(130, 6, 17, 14, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(38, -14, 13, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(42, -13, 8.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(45, -17, 3, 0, TAU); ctx.fill();
    // little hat
    ctx.save(); ctx.translate(2, -44); ctx.rotate(-0.2);
    ctx.beginPath(); ctx.moveTo(-30, 6); ctx.lineTo(0, -78); ctx.lineTo(30, 6); ctx.quadraticCurveTo(0, 16, -30, 6); ctx.closePath();
    ctx.lineWidth = 15; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#d2452f'; ctx.fill();
    ctx.save(); ctx.clip(); ctx.strokeStyle = '#f6e6c0'; ctx.lineWidth = 10; for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-40, -i * 28 + 10); ctx.lineTo(40, -i * 28 - 16); ctx.stroke(); } ctx.restore();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, -82, 19, 0, TAU); ctx.fill(); ctx.fillStyle = '#e4b04a'; ctx.beginPath(); ctx.arc(0, -82, 12, 0, TAU); ctx.fill();
    ctx.restore();
    // ear
    ctx.save(); ctx.translate(-14, -22); ctx.rotate(ear + 0.12);
    ctx.beginPath(); ctx.moveTo(-14, 0); ctx.bezierCurveTo(-44, 40, -38, 96, -4, 98); ctx.bezierCurveTo(30, 96, 32, 40, 14, 0); ctx.closePath();
    ctx.lineWidth = 15; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#7b3b1f'; ctx.fill(); ctx.restore();
    ctx.restore();
    // ruff
    ctx.save(); ctx.translate(156, -42); ctx.rotate(0.78 - 0.1);
    for (const pass of [0, 1]) for (let i = -3; i <= 3; i++) { ctx.fillStyle = pass ? (i % 2 ? '#e4b04a' : '#f6e6c0') : INK; ctx.beginPath(); ctx.ellipse(i * 15, 0, pass ? 12 : 19, pass ? 18 : 25, 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.restore();
    hoop(1);
    ctx.restore();
  }

  /* ---- frog in a box ---- */
  function frog(ctx, w, h, t) {
    ctx.save(); fit(ctx, w, h, '#efc065');
    const p = (t / 1.5) % 1;
    const y = key(p, [[0, 0], [0.1, 14], [0.22, 250], [0.32, 330], [0.44, 268], [0.56, 300], [0.7, 282], [0.84, 120], [0.93, 14]]);
    const sway = key(p, [[0, 0], [0.22, 0], [0.34, 0.16], [0.48, -0.2], [0.62, 0.14], [0.76, -0.04], [0.9, 0]]);
    const lid = key(p, [[0, 0], [0.1, 0.06], [0.2, 2.15], [0.3, 1.9], [0.5, 2.05], [0.74, 2], [0.88, 0.7], [0.95, 0]]);
    const squash = key(p, [[0, 1], [0.1, 0.92], [0.22, 1.18], [0.33, 0.94], [0.45, 1.06], [0.58, 0.98], [0.84, 1.06]]);
    const bx = 640, top = 440;
    ctx.fillStyle = 'rgba(110,60,10,.28)'; ctx.beginPath(); ctx.ellipse(bx, 652, 190, 18, 0, 0, TAU); ctx.fill();
    // lid, hinged at the back left
    ctx.save(); ctx.translate(bx - 142, top); ctx.rotate(-lid);
    ctx.fillStyle = INK; ctx.fillRect(-10, -30, 304, 38); ctx.fillStyle = '#d2452f'; ctx.fillRect(-1, -21, 286, 20); ctx.fillStyle = '#e4b04a'; ctx.fillRect(-1, -8, 286, 7); ctx.restore();
    if (y > 24) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, -200, 1280, top + 204); ctx.clip();
      ctx.translate(bx, top + 60);
      const L = y - 24, n = 7, tip = [Math.sin(sway) * L, -Math.cos(sway) * L];
      for (const pass of [0, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= n * 16; i++) { const u = i / (n * 16), a = u * n * TAU, cx = Math.sin(sway * u * 1.2) * L * u, cy = -L * u; const X = cx + Math.cos(a) * 40, Y = cy + Math.sin(a) * 13; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }
        ctx.strokeStyle = pass ? '#cfd6da' : INK; ctx.lineWidth = pass ? 9 : 21; ctx.stroke();
      }
      ctx.translate(tip[0], tip[1] - 40); ctx.rotate(sway * 1.3); ctx.scale(2 - squash, squash);
      const blob = (x, y0, rx, ry, col) => { ctx.beginPath(); ctx.ellipse(x, y0, rx, ry, 0, 0, TAU); ctx.fillStyle = col; ctx.fill(); };
      // arms
      const wave = key(p, [[0, 0], [0.3, 0.7], [0.42, -0.3], [0.54, 0.7], [0.66, -0.2], [0.85, 0]]);
      for (const pass of [0, 1]) for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 62, 34); ctx.quadraticCurveTo(s * 128, 40, s * 142, -28 - wave * 34 * s - 20); ctx.strokeStyle = pass ? '#5f9e45' : INK; ctx.lineWidth = pass ? 21 : 36; ctx.stroke(); blob(s * 142, -40 - wave * 34 * s - 20, pass ? 17 : 25, pass ? 17 : 25, pass ? '#7cbb58' : INK); }
      for (const pass of [0, 1]) {
        const o = pass ? 0 : 9, g = pass ? '#6fb04e' : INK;
        blob(0, 0, 106 + o, 72 + o, g); blob(-54, -58, 36 + o, 36 + o, g); blob(54, -58, 36 + o, 36 + o, g);
      }
      blob(0, 28, 78, 36, '#cfe39a');
      for (const s of [-1, 1]) { blob(s * 54, -60, 25, 25, '#fffbe9'); blob(s * 54 + sway * 34, -58, 12, 14, INK); blob(s * 54 + sway * 34 + 4, -64, 4, 4, '#fff'); blob(s * 76, 8, 13, 9, '#ee8f86'); }
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-50, 8); ctx.quadraticCurveTo(0, 48, 50, 8); ctx.stroke();
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 78); ctx.lineTo(s * 50, 56); ctx.lineTo(s * 50, 104); ctx.closePath(); ctx.lineWidth = 14; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#d2452f'; ctx.fill(); }
      blob(0, 79, 15, 15, INK); blob(0, 79, 8, 8, '#e4b04a');
      ctx.restore();
    }
    // box
    ctx.fillStyle = INK; ctx.fillRect(bx - 152, top - 8, 304, 224); ctx.fillStyle = '#5a2a78'; ctx.fillRect(bx - 142, top + 2, 284, 204);
    ctx.save(); ctx.beginPath(); ctx.rect(bx - 142, top + 2, 284, 204); ctx.clip();
    for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(bx, top + 104); ctx.arc(bx, top + 104, 260, (i * TAU) / 12, ((i + 0.5) * TAU) / 12); ctx.fillStyle = '#6d3691'; ctx.fill(); }
    star(ctx, bx, top + 106, 82, 0, INK); star(ctx, bx, top + 106, 66, 0, '#e4b04a'); ctx.restore();
    ctx.strokeStyle = '#e4b04a'; ctx.lineWidth = 7; ctx.strokeRect(bx - 130, top + 14, 260, 180);
    ctx.restore();
  }

  /* ---- a bird in flight ---- */
  function bird(ctx, w, h, t) {
    ctx.save(); fit(ctx, w, h, '#f1d9cf');
    const p = t % 1, f = Math.cos(p * TAU), lag = Math.cos(p * TAU - 0.9);
    const bob = Math.sin(p * TAU) * 34;
    ctx.translate(630, 370 + bob); ctx.rotate(-0.1 + Math.sin(p * TAU + 0.6) * 0.05);
    const wing = (far) => {
      const s = far ? 0.86 : 1;
      ctx.save(); ctx.translate(far ? 36 : 4, -16); ctx.scale(s, s);
      const lift = f, tip = lag;
      const ex = -46, ey = -128 * lift, tx = -150 - 40 * Math.abs(tip), ty = -250 * tip - 30 * lift;
      const cols = far ? ['#2a6f86', '#235c70', '#1d4c5e'] : ['#3b93ad', '#2f7d96', '#e4b04a'];
      const shape = () => {
        ctx.beginPath(); ctx.moveTo(52, 8); ctx.quadraticCurveTo(24, ey * 0.75 - 24, ex + 26, ey - 14 * lift);
        ctx.quadraticCurveTo(tx * 0.6, ty * 0.92 - 16, tx, ty);
        for (let i = 1; i <= 5; i++) { const u = i / 5, qx = mix(tx, -78, u), qy = mix(ty, 26, u), bx = mix(tx, -78, u - 0.1) - 34, by = mix(ty, 26, u - 0.1) + 10 * lift; ctx.quadraticCurveTo(bx, by, qx, qy); }
        ctx.closePath();
      };
      shape(); ctx.lineWidth = 17; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = cols[0]; ctx.fill();
      ctx.save(); shape(); ctx.clip(); ctx.lineWidth = 9; ctx.strokeStyle = cols[1];
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(mix(tx, -78, i / 4), mix(ty, 26, i / 4)); ctx.quadraticCurveTo(-30, ey * 0.6, 30, ey * 0.25); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(52, 8); ctx.quadraticCurveTo(24, ey * 0.75 - 24, ex + 26, ey - 14 * lift); ctx.lineWidth = 46; ctx.strokeStyle = cols[2]; ctx.stroke();
      ctx.restore(); ctx.restore();
    };
    wing(true);
    // tail
    for (const pass of [0, 1]) for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-96, 14); ctx.lineTo(-248, 28 + i * 34 + f * 16); ctx.lineWidth = pass ? 26 : 42; ctx.strokeStyle = pass ? (i ? '#2f7d96' : '#e4b04a') : INK; ctx.stroke(); }
    // body and head
    const shape = () => { ctx.beginPath(); ctx.moveTo(-122, 16); ctx.bezierCurveTo(-70, -66, 60, -74, 112, -60); ctx.bezierCurveTo(176, -112, 246, -58, 222, -2); ctx.bezierCurveTo(196, 66, 92, 96, 10, 84); ctx.bezierCurveTo(-50, 76, -92, 48, -122, 16); ctx.closePath(); };
    ctx.beginPath(); ctx.moveTo(214, -44); ctx.lineTo(284, -16); ctx.lineTo(212, 6); ctx.closePath(); ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#e58a2f'; ctx.fill();
    shape(); ctx.lineWidth = 17; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#d2452f'; ctx.fill();
    ctx.save(); shape(); ctx.clip(); ctx.fillStyle = '#f6e6c0'; ctx.beginPath(); ctx.ellipse(40, 92, 170, 62, -0.12, 0, TAU); ctx.fill(); ctx.fillStyle = '#3b93ad'; ctx.beginPath(); ctx.ellipse(160, -104, 96, 62, 0.2, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(182, -38, 18, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(187, -37, 11, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(191, -42, 4, 0, TAU); ctx.fill();
    wing(false);
    ctx.restore();
  }

  root.WhirlDemos = {
    dog: { name: 'Hoop dog', draw: dog, w: 1280, h: 720, duration: 4, start: 0, len: 1, crop: { x: 0.505, y: 0.52, s: 0.95 } },
    frog: { name: 'Frog in a box', draw: frog, w: 1280, h: 720, duration: 4.5, start: 0, len: 1.5, crop: { x: 0.5, y: 0.52, s: 0.96 } },
    bird: { name: 'Bird', draw: bird, w: 1280, h: 720, duration: 4, start: 0, len: 1, crop: { x: 0.5, y: 0.5, s: 0.96 } }
  };
})(window);
