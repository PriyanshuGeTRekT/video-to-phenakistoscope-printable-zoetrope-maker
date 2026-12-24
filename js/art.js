/* WhirlClip art: draws the disc, the zoetrope strip and the printed sheets. All drawing is in millimetres. */
(function (root) {
  'use strict';
  const E = root.WhirlEngine, TAU = Math.PI * 2;

  const THEMES = {
    toybox: { name: 'Toy box', paper: '#f5e6c4', alt: '#edd5a4', ink: '#3a1745', accent: '#c8402f', gold: '#bd8a34', plate: '#fff6de' },
    midnight: { name: 'Midnight', paper: '#2b1439', alt: '#3a1d4c', ink: '#f1dca6', accent: '#dc5a41', gold: '#d6a94e', plate: '#3a1d4c' },
    bigtop: { name: 'Big top', paper: '#c43c2c', alt: '#f5e6c4', ink: '#35123f', accent: '#35123f', gold: '#e6b84f', plate: '#fff6de' },
    seaside: { name: 'Seaside', paper: '#e6efdf', alt: '#a8d0c8', ink: '#14424c', accent: '#df6a3c', gold: '#c99b3f', plate: '#fbfff4' },
    garden: { name: 'Garden', paper: '#f4ead2', alt: '#c9d6a0', ink: '#2c4426', accent: '#c2496a', gold: '#c0932f', plate: '#fffaf0' },
    saver: { name: 'Ink saver', paper: '#ffffff', alt: '#ffffff', ink: '#2a2a2e', accent: '#2a2a2e', gold: '#8b8b92', plate: '#ffffff' }
  };
  const BORDERS = { bunting: 'Bunting', rope: 'Rope', stars: 'Stars', scallop: 'Scallops', plain: 'Plain' };

  function starPath(c, x, y, r, rot) {
    c.moveTo(x + Math.sin(rot) * r, y - Math.cos(rot) * r);
    for (let i = 1; i < 10; i++) { const a = rot + (i * TAU) / 10, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); }
    c.closePath();
  }
  // border pattern along a line of length L (x to the right, band from y = 0 outside to y = b inside)
  function borderTile(c, kind, T, x, w, b, i) {
    if (kind === 'bunting') {
      c.beginPath(); c.moveTo(x + w * 0.06, b * 0.2); c.lineTo(x + w * 0.94, b * 0.2); c.lineTo(x + w / 2, b * 0.88); c.closePath();
      c.fillStyle = i % 2 ? T.ink : T.accent; c.fill();
    } else if (kind === 'rope') {
      c.beginPath(); c.moveTo(x, b * 0.78); c.bezierCurveTo(x + w * 0.45, b * 0.78, x + w * 0.55, b * 0.22, x + w, b * 0.22); c.lineTo(x + w * 1.5, b * 0.22);
      c.bezierCurveTo(x + w * 1.05, b * 0.22, x + w * 0.95, b * 0.78, x + w * 0.5, b * 0.78); c.closePath(); c.fillStyle = i % 2 ? T.gold : T.accent; c.fill();
    } else if (kind === 'stars') {
      c.beginPath(); starPath(c, x + w / 2, b * 0.52, b * 0.36, 0); c.fillStyle = i % 2 ? T.gold : T.accent; c.fill();
    } else if (kind === 'scallop') {
      c.beginPath(); c.arc(x + w / 2, b * 0.16, w * 0.46, 0, Math.PI); c.closePath(); c.fillStyle = i % 2 ? T.gold : T.accent; c.fill();
      c.beginPath(); c.arc(x + w / 2, b * 0.3, w * 0.12, 0, TAU); c.fillStyle = T.paper; c.fill();
    }
  }

  // Clip shape of a picture, centred on 0,0
  function plate(c, shape, w, h) {
    c.beginPath();
    if (shape === 'round') c.arc(0, 0, w / 2, 0, TAU);
    else { const r = Math.min(w, h) * 0.09; c.roundRect(-w / 2, -h / 2, w, h, r); }
  }
  function drawPicture(c, g, T, pic, keyed) {
    if (!pic) return;
    if (!keyed) { plate(c, g.shape, g.w, g.h); c.fillStyle = T.plate; c.fill(); }
    c.save();
    if (!keyed) { plate(c, g.shape, g.w - 0.5, g.h - 0.5); c.clip(); }
    c.imageSmoothingQuality = 'high'; c.drawImage(pic, -g.w / 2, -g.h / 2, g.w, g.h);
    c.restore();
    if (!keyed) {
      const lw = Math.min(0.9, g.w * 0.022);
      plate(c, g.shape, g.w - lw, g.h - lw); c.lineWidth = lw; c.strokeStyle = T.ink; c.stroke();
      plate(c, g.shape, g.w - lw * 4.2, g.h - lw * 4.2); c.lineWidth = lw * 0.42; c.strokeStyle = T.gold; c.stroke();
    }
  }

  /* o: {theme, border, keyed, cut} cut = 'holes' (slits are really open, for the preview) or 'lines' (cut lines, for paper) */
  function drawDisc(c, g, pics, o) {
    const T = THEMES[o.theme], R = g.R, n = g.n, b = g.band;
    c.save();
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = T.paper; c.fill();
    c.save(); c.clip();
    if (T.alt !== T.paper) { // rays, one light and one dark per picture
      c.fillStyle = T.alt;
      for (let i = 0; i < n; i++) { const a = (i - 0.25) * g.step - Math.PI / 2; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R + 1, a, a + g.step / 2); c.closePath(); c.fill(); }
    }
    // border ring: a clean band in the paper colour, two engraved lines, then the pattern
    c.beginPath(); c.arc(0, 0, R + 0.5, 0, TAU); c.arc(0, 0, R - b, 0, TAU, true); c.fillStyle = o.theme === 'bigtop' ? T.alt : T.paper; c.fill();
    c.strokeStyle = T.ink; c.lineWidth = 0.35; c.beginPath(); c.arc(0, 0, R - b, 0, TAU); c.stroke(); c.lineWidth = 0.18; c.beginPath(); c.arc(0, 0, R - b - 0.7, 0, TAU); c.stroke();
    c.lineWidth = 0.5; c.beginPath(); c.arc(0, 0, R - 0.9, 0, TAU); c.stroke();
    if (o.border !== 'plain') {
      const per = Math.max(2, Math.round((TAU * R) / (o.border === 'rope' ? 4.2 : 6.2) / n / 2) * 2), tiles = per * n, tw = (TAU * (R - b / 2)) / tiles;
      for (let i = 0; i < tiles; i++) { c.save(); c.rotate((i * TAU) / tiles); c.translate(0, -R + 0.5); borderTile(c, o.border, T, -tw / 2, tw, b - 0.5, i); c.restore(); }
    } else { c.lineWidth = 0.9; c.strokeStyle = T.accent; c.beginPath(); c.arc(0, 0, R - b / 2, 0, TAU); c.stroke(); }
    // The ornaments move too, as on the old discs: stars that bounce, and a ring of dots that creeps round because there is one dot too many
    const free = g.rc - g.h / 2 - g.hub, mid = g.hub + free * 0.6;
    if (free > 9) {
      const amp = free * 0.17, sr = Math.min(2.9, (TAU * mid) / n * 0.17, free * 0.12);
      for (let i = 0; i < n; i++) { const y = mid + Math.cos(i * g.step) * amp; c.save(); c.rotate(i * g.step); c.beginPath(); starPath(c, 0, -y, sr, 0); c.fillStyle = T.accent; c.fill(); c.restore(); }
      for (let i = 0; i <= n; i++) { const a = (i * TAU) / (n + 1), q = g.hub + free * 0.17; c.beginPath(); c.arc(Math.sin(a) * q, -Math.cos(a) * q, Math.min(1.1, free * 0.05), 0, TAU); c.fillStyle = T.gold; c.fill(); }
      c.strokeStyle = T.gold; c.lineWidth = 0.2; for (const q of [0.31, 0.89]) { c.beginPath(); c.arc(0, 0, g.hub + free * q, 0, TAU); c.stroke(); }
    }
    c.restore();
    // hub: a rosette with a clear centre mark and the turning direction
    const h = g.hub;
    c.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n; c.arc(Math.cos(a) * h * 0.86, Math.sin(a) * h * 0.86, h * 0.2, a - 1.5, a + 1.5); }
    c.closePath(); c.fillStyle = T.ink; c.fill();
    c.beginPath(); c.arc(0, 0, h * 0.82, 0, TAU); c.fillStyle = o.theme === 'bigtop' ? T.alt : T.paper; c.fill();
    c.lineWidth = 0.25; c.strokeStyle = T.gold; c.beginPath(); c.arc(0, 0, h * 0.74, 0, TAU); c.stroke();
    const ar = h * 0.55; c.strokeStyle = c.fillStyle = T.accent; c.lineWidth = Math.max(0.6, h * 0.07); // anticlockwise arrow
    c.beginPath(); c.arc(0, 0, ar, -0.35, Math.PI + 0.35, true); c.stroke();
    c.save(); c.rotate(Math.PI + 0.28); c.translate(ar, 0); c.beginPath(); c.moveTo(-h * 0.17, h * 0.02); c.lineTo(h * 0.17, h * 0.02); c.lineTo(0, -h * 0.26); c.closePath(); c.fill(); c.restore();
    c.strokeStyle = T.ink; c.lineWidth = 0.22; c.beginPath(); c.moveTo(-h * 0.3, 0); c.lineTo(h * 0.3, 0); c.moveTo(0, -h * 0.3); c.lineTo(0, h * 0.3); c.stroke();
    c.beginPath(); c.arc(0, 0, h * 0.14, 0, TAU); c.stroke();
    // pictures
    g.pictures.forEach(p => { c.save(); c.rotate(p.angle); c.translate(0, -g.rc); drawPicture(c, g, T, pics[p.index], o.keyed); c.restore(); });
    // slits
    g.slits.forEach(s => {
      c.save(); c.rotate(s.angle);
      if (o.cut === 'holes') { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath(); c.moveTo(-s.w / 2, -s.r1 - 1); c.lineTo(s.w / 2, -s.r1 - 1); c.lineTo(s.w / 2, -s.r0); c.arc(0, -s.r0, s.w / 2, 0, Math.PI); c.closePath(); c.fill(); }
      else {
        c.beginPath(); c.rect(-s.w / 2, -s.r1 - 0.6, s.w, s.r1 - s.r0 + 0.6); c.fillStyle = '#fff'; c.fill(); c.save(); c.clip();
        c.strokeStyle = '#b9b4bd'; c.lineWidth = 0.18; c.beginPath(); for (let y = -s.r1 - 4; y < -s.r0 + 4; y += 1.6) { c.moveTo(-s.w / 2, y + s.w); c.lineTo(s.w / 2, y); } c.stroke(); c.restore();
        c.strokeStyle = '#111'; c.lineWidth = 0.3; c.beginPath(); c.moveTo(-s.w / 2, -s.r1); c.lineTo(-s.w / 2, -s.r0); c.lineTo(s.w / 2, -s.r0); c.lineTo(s.w / 2, -s.r1); c.stroke();
      }
      c.restore();
    });
    if (o.cut === 'lines') { c.strokeStyle = '#111'; c.lineWidth = 0.3; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); }
    c.restore();
  }

  /* The whole strip from x = 0 to L, y = 0 to H, picture side */
  function drawStrip(c, g, pics, o) {
    const T = THEMES[o.theme], { L, H, cell, n } = g, b = 4.2;
    c.save(); c.beginPath(); c.rect(0, 0, L, H); c.clip();
    c.fillStyle = T.paper; c.fillRect(0, 0, L, H);
    if (T.alt !== T.paper) { c.fillStyle = T.alt; for (let i = 0; i < n; i++) c.fillRect((i + 0.25) * cell, 0, cell / 2, H); }
    const base = o.theme === 'bigtop' ? T.alt : T.paper;
    c.fillStyle = base; c.fillRect(0, H - b, L, b); c.fillRect(0, 0, L, b - 0.6);
    const tw = cell / Math.max(2, Math.round(cell / 5.5 / 2) * 2), tiles = Math.round(L / tw);
    if (o.border !== 'plain') for (let i = -1; i <= tiles; i++) { c.save(); c.translate(0, H); c.scale(1, -1); borderTile(c, o.border, T, i * tw, tw, b, i + 2); c.restore(); }
    else { c.fillStyle = T.accent; c.fillRect(0, H - b * 0.62, L, 0.9); }
    c.fillStyle = T.ink; c.fillRect(0, H - b - 0.35, L, 0.35); c.fillRect(0, b - 0.7, L, 0.35);
    const mid = g.slitTop + g.slitLen + 1.4;
    c.fillStyle = T.gold; c.fillRect(0, mid, L, 0.3);
    for (let i = 0; i < n; i++) { // ornaments between the slits
      const y = g.slitTop + g.slitLen * (0.5 + 0.27 * Math.cos(i * g.step)), r = Math.min(3.4, cell * 0.1); // these stars bounce when the drum turns
      c.beginPath(); starPath(c, i * cell, y, r, 0); if (!i) starPath(c, L, y, r, 0); c.fillStyle = T.accent; c.fill();
    }
    g.pictures.forEach(p => { c.save(); c.translate(p.x, g.picY); drawPicture(c, g, T, pics[p.index], o.keyed); c.restore(); });
    g.slits.forEach(s => {
      if (o.cut === 'holes') { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(s.x - g.slitW / 2, g.slitTop, g.slitW, g.slitLen, g.slitW / 2); c.fillStyle = '#000'; c.fill(); c.globalCompositeOperation = 'source-over'; }
      else {
        c.save(); c.beginPath(); c.rect(s.x - g.slitW / 2, g.slitTop, g.slitW, g.slitLen); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 0.3; c.strokeStyle = '#111'; c.stroke(); c.clip();
        c.strokeStyle = '#b9b4bd'; c.lineWidth = 0.18; c.beginPath(); for (let y = g.slitTop - 4; y < g.slitTop + g.slitLen + 4; y += 1.6) { c.moveTo(s.x - g.slitW / 2, y + g.slitW); c.lineTo(s.x + g.slitW / 2, y); } c.stroke(); c.restore();
      }
    });
    c.restore();
  }
  // The outside of the drum (screen preview only)
  function drawOutside(c, g, o) {
    const T = THEMES[o.theme], { L, H, cell, n } = g;
    const dark = o.theme === 'midnight' ? '#c43c2c' : o.theme === 'saver' ? '#4a4a52' : '#4a1f5e';
    c.fillStyle = dark; c.fillRect(0, 0, L, H);
    c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < n; i++) c.fillRect(i * cell, 0, cell / 2, H);
    c.fillStyle = '#e0b355'; c.fillRect(0, 1.2, L, 1); c.fillRect(0, H - 5, L, 1); c.fillRect(0, H - 2.4, L, 0.5); c.fillRect(0, g.slitTop + g.slitLen + 3, L, 0.8);
    for (let i = 0; i < n; i++) { c.beginPath(); starPath(c, (i + 0.5) * cell, (g.slitTop + g.slitLen + H) / 2, Math.min(9, cell * 0.24), 0); c.fillStyle = i % 2 ? '#e0b355' : '#f5e6c4'; c.fill(); }
    c.globalCompositeOperation = 'destination-out'; g.slits.forEach(s => { c.beginPath(); c.roundRect(s.x - g.slitW / 2, g.slitTop, g.slitW, g.slitLen, g.slitW / 2); c.fill(); }); c.globalCompositeOperation = 'source-over';
  }

  /* ---------- sheets of paper ---------- */
  const F = (px, w) => `${w || 400} ${px}px Gupter, Georgia, serif`;
  const HEAD = px => `${px}px Chonburi, Georgia, serif`;

  function ruler(c, x, y) {
    c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = '#111'; c.lineWidth = 0.25;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(50, 0);
    for (let i = 0; i <= 50; i++) { c.moveTo(i, 0); c.lineTo(i, i % 10 === 0 ? -4 : i % 5 === 0 ? -2.8 : -1.7); }
    c.stroke(); c.font = F(3, 500); c.textAlign = 'center'; for (let i = 0; i <= 5; i++) c.fillText(String(i), i * 10, 3.4);
    c.textAlign = 'left'; c.font = F(3.3, 700); c.fillText('5 cm check ruler', 0, 7.6); c.font = F(3.1); c.fillText('Print at 100 %. If this is not 5 cm, turn off "fit to page".', 0, 11.4);
    c.restore();
  }
  function steps(c, x, y, title, lines, lh = 4.3) {
    c.fillStyle = '#111'; c.textAlign = 'left'; c.font = HEAD(4.4); c.fillText(title, x, y);
    lines.forEach((l, i) => { c.font = F(3.4, 700); c.fillText(i + 1 + '.', x, y + 6 + i * lh); c.font = F(3.4); c.fillText(l, x + 4.4, y + 6 + i * lh); });
  }
  function scissors(c, x, y, rot, s = 1) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.strokeStyle = c.fillStyle = '#111'; c.lineWidth = 0.5; c.lineCap = 'round';
    c.beginPath(); c.arc(-3.2, -1.5, 1.1, 0, TAU); c.stroke(); c.beginPath(); c.arc(-3.2, 1.5, 1.1, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(-2.3, -0.9); c.lineTo(3, 1.3); c.moveTo(-2.3, 0.9); c.lineTo(3, -1.3); c.stroke(); c.restore();
  }

  /* Returns the pages for the current toy: [{name, w, h, draw(ctx)}] (mm) */
  function sheets(g, pics, o, paper) {
    const P = E.PAPERS[paper];
    const line = { ...o, cut: 'lines' };
    if (g.kind === 'disc') {
      return [{
        name: 'Disc', w: P.w, h: P.h, draw(c) {
          c.fillStyle = '#fff'; c.fillRect(0, 0, P.w, P.h);
          const cy = 9 + g.R;
          c.save(); c.translate(P.w / 2, cy); drawDisc(c, g, pics, line); c.restore();
          scissors(c, P.w / 2 - g.R * 0.7071 - 4.6, cy + g.R * 0.7071 + 4.6, Math.PI / 4 - Math.PI / 2, 1);
          const y = Math.max(cy + g.R + 13, P.h - 56);
          const s = g.slits.length
            ? ['Glue this sheet to thin card. Let it dry flat.', 'Cut out the disc, then the ' + g.n + ' striped slits.', 'Push a pin through the cross into a pencil eraser.', 'Face a mirror, pictures towards the glass.', 'Look through the slits from behind and spin.']
            : ['Glue this sheet to thin card. Let it dry flat.', 'Cut out the disc.', 'Push a pin through the cross into a pencil eraser.', 'Spin it the way the arrow points.', 'Film it: ' + Math.round(E.rpmForCamera(g.n, 30)) + ' turns a minute at 30 pictures a second.'];
          steps(c, 14, y, g.slits.length ? 'Phenakistoscope, ' + g.n + ' pictures' : 'Spinning disc, ' + g.n + ' pictures', s);
          ruler(c, P.w - 14 - 78, y + 1.5);
          // two rings to strengthen the middle
          const rx = P.w - 14 - 9, ry = y + 27;
          [rx, rx - 21].forEach(x => { c.strokeStyle = '#111'; c.lineWidth = 0.3; c.beginPath(); c.arc(x, ry, 9, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(x - 2, ry); c.lineTo(x + 2, ry); c.moveTo(x, ry - 2); c.lineTo(x, ry + 2); c.stroke(); });
          c.fillStyle = '#111'; c.font = F(3.1); c.textAlign = 'right'; c.fillText('Glue these two behind the', rx - 33, ry - 0.6); c.fillText('centre to make it stronger.', rx - 33, ry + 3.4);
        }
      }];
    }
    const pw = g.pageW, ph = g.pageH, r = g.diameter / 2;
    const x0 = (pw - (g.per * g.cell + g.tab)) / 2;
    return [{
      name: 'Strip', w: pw, h: ph, draw(c) {
        c.fillStyle = '#fff'; c.fillRect(0, 0, pw, ph);
        for (let k = 0; k < g.pieces; k++) {
          const y = g.margin + k * (g.H + 4), wide = g.per * g.cell;
          c.save(); c.translate(x0, y);
          c.save(); c.beginPath(); c.rect(0, 0, wide, g.H); c.clip(); c.translate(-k * wide, 0); drawStrip(c, g, pics, line); c.restore();
          c.strokeStyle = '#111'; c.lineWidth = 0.3; c.strokeRect(0, 0, wide, g.H);
          c.beginPath(); c.moveTo(wide, 0); c.lineTo(wide + g.tab, 4); c.lineTo(wide + g.tab, g.H - 4); c.lineTo(wide, g.H); c.fillStyle = '#f0eef1'; c.fill(); c.stroke();
          c.save(); c.translate(wide + g.tab / 2 + 1.2, g.H / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillStyle = '#111'; c.font = F(3.4, 700);
          c.fillText(g.pieces === 1 ? 'glue under the start' : k === 0 ? 'glue under strip 2' : 'glue under strip 1', 0, 0); c.restore();
          c.restore();
        }
        scissors(c, x0 - 4.4, g.margin + 8, Math.PI / 2, 0.9);
        const y = g.margin + g.pieces * (g.H + 4) + 5;
        steps(c, x0, y, 'Zoetrope, ' + g.n + ' pictures', ['Glue to thin card. Cut out the strip' + (g.pieces > 1 ? 's' : '') + ' and the striped slits.', 'Join into a ring, pictures inside. Add the base from page 2.', 'Spin it anticlockwise (seen from above) and look through the slits.'], 4.2);
        ruler(c, pw - g.margin - 82, y + 1);
      }
    }, {
      name: 'Base', w: P.w, h: P.h, draw(c) {
        c.fillStyle = '#fff'; c.fillRect(0, 0, P.w, P.h);
        const cx = P.w / 2, tab = 8, cy = 14 + r + tab, T = THEMES[o.theme], teeth = g.n * 2;
        c.strokeStyle = '#111'; c.lineWidth = 0.3;
        for (let i = 0; i < teeth; i++) {
          c.save(); c.translate(cx, cy); c.rotate((i * TAU) / teeth); const a = Math.PI / teeth;
          c.beginPath(); c.moveTo(Math.sin(-a * 0.92) * r, -Math.cos(a * 0.92) * r); c.lineTo(Math.sin(-a * 0.66) * (r + tab), -Math.cos(a * 0.66) * (r + tab)); c.lineTo(Math.sin(a * 0.66) * (r + tab), -Math.cos(a * 0.66) * (r + tab)); c.lineTo(Math.sin(a * 0.92) * r, -Math.cos(a * 0.92) * r);
          c.fillStyle = '#f0eef1'; c.fill(); c.stroke(); c.restore();
        }
        c.save(); c.translate(cx, cy); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = T.paper; c.fill(); c.save(); c.clip(); c.fillStyle = T.alt;
        for (let i = 0; i < g.n; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, i * g.step, (i + 0.5) * g.step); c.closePath(); c.fill(); } c.restore();
        c.strokeStyle = '#111'; c.setLineDash([2, 1.4]); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.setLineDash([]);
        c.beginPath(); starPath(c, 0, 0, r * 0.42, 0); c.fillStyle = T.accent; c.fill();
        c.strokeStyle = c.fillStyle = T.ink; c.lineWidth = r * 0.03; c.beginPath(); c.arc(0, 0, r * 0.62, -0.5, -2.5, true); c.stroke(); c.save(); c.rotate(-2.5); c.translate(r * 0.62, 0); c.beginPath(); c.moveTo(-r * 0.07, 0); c.lineTo(r * 0.07, 0); c.lineTo(0, -r * 0.12); c.closePath(); c.fill(); c.restore(); c.strokeStyle = '#111'; c.beginPath(); c.arc(0, 0, r * 0.1, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 0.3; c.strokeStyle = '#111'; c.stroke();
        c.beginPath(); c.moveTo(-r * 0.07, 0); c.lineTo(r * 0.07, 0); c.moveTo(0, -r * 0.07); c.lineTo(0, r * 0.07); c.stroke(); c.restore();
        const y = Math.max(cy + r + tab + 14, P.h - 48);
        steps(c, 14, y, 'Drum base, ' + (r / 5).toFixed(1) + ' cm wide', ['Cut along the outer edge and between the tabs.', 'Fold the tabs up along the dashed circle.', 'Glue them to the outside of the ring.', 'Pin through the cross into a pencil eraser.']);
        ruler(c, P.w - 14 - 78, y + 1.5);
      }
    }];
  }

  root.WhirlArt = { THEMES, BORDERS, drawDisc, drawStrip, drawOutside, sheets, starPath, borderTile };
})(window);
