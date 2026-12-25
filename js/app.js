/* WhirlClip page: film, crop, pictures, colours, paper. */
(function () {
  'use strict';
  const E = WhirlEngine, A = WhirlArt, D = WhirlDemos, $ = id => document.getElementById(id);
  const KEY = 'whirlclip.v1', PICS = 'whirlclip.pictures.v1', PIC = 540, clamp = E.clamp;
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fresh = id => ({ src: { kind: 'demo', id }, start: D[id].start, len: D[id].len, crop: { ...D[id].crop } });
  const DEFAULT = {
    ...fresh('dog'), n: 12, loop: 'cut', shape: 'round', look: 'film', key: { on: false, colour: null, tol: 22, edges: true }, mirror: false,
    theme: 'toybox', border: 'bunting', toy: 'disc', paper: 'a4', size: 190, slits: true, pieces: 2, view: 'slits', pps: 12
  };
  let S = JSON.parse(JSON.stringify(DEFAULT));
  const COPY = JSON.stringify(DEFAULT), sources = {}; // opened videos of this visit, by id
  let work = null, failed = false, source = null, raws = new Map(), base = [], pics = [], geom = null, tab = 'pics', toy, busyCount = 0, savedPics = null;

  /* ---------- sources: an example or a video ---------- */
  function demoSource(id) {
    const d = D[id];
    return { id: 'demo:' + id, kind: 'demo', name: d.name, w: d.w, h: d.h, duration: d.duration, sync: true,
      grab(t, side) { const k = side / Math.max(d.w, d.h), c = make(d.w * k, d.h * k); d.draw(c.getContext('2d'), c.width, c.height, Math.min(t, d.duration + 5)); return c; } };
  }
  const once = (el, ev, ms) => new Promise((ok, no) => {
    const t = setTimeout(() => { off(); no(new Error('timeout')); }, ms);
    const good = () => { off(); ok(); }, bad = () => { off(); no(new Error('decode')); };
    const off = () => { clearTimeout(t); el.removeEventListener(ev, good); el.removeEventListener('error', bad); };
    el.addEventListener(ev, good); el.addEventListener('error', bad);
  });
  async function videoSource(file) {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
    v.load();
    await once(v, 'loadeddata', 20000);
    if (!v.videoWidth) throw new Error('nopicture');
    if (!isFinite(v.duration)) { v.currentTime = 1e7; await once(v, 'seeked', 20000).catch(() => {}); if (!isFinite(v.duration)) throw new Error('decode'); }
    if (v.duration < 0.3) throw new Error('short');
    let queue = Promise.resolve();
    const src = { id: 'video:' + Date.now(), kind: 'video', name: file.name, w: v.videoWidth, h: v.videoHeight, duration: v.duration, sync: false,
      grab(t, side) {
        const job = async () => {
          const to = clamp(t + 0.002, 0, Math.max(0, v.duration - 0.03)); // 2 ms in, so that rounding never lands on the film picture before
          if (v.error) throw new Error('decode');
          if (Math.abs(v.currentTime - to) > 0.0005 || v.readyState < 2) {
            // "seeked" can come a moment before the new film picture is really there, so wait for the picture as well
            const shown = v.requestVideoFrameCallback ? new Promise(r => v.requestVideoFrameCallback(r)) : null, p = once(v, 'seeked', 12000);
            v.currentTime = to; await p;
            if (shown) await Promise.race([shown, new Promise(r => setTimeout(r, 300))]);
          }
          const k = Math.min(1, side / Math.max(v.videoWidth, v.videoHeight)), c = make(v.videoWidth * k, v.videoHeight * k), x = c.getContext('2d');
          x.imageSmoothingQuality = 'high'; x.drawImage(v, 0, 0, c.width, c.height); return c;
        };
        return (queue = queue.then(job, job));
      } };
    sources[src.id] = src;
    return src;
  }

  /* ---------- state, undo, storage ---------- */
  const past = [];
  let lastKey = '', lastAt = 0, saveT = 0;
  function remember(key) {
    const now = Date.now();
    if (key !== lastKey || now - lastAt > 900) { past.push(JSON.stringify(S)); if (past.length > 80) past.shift(); }
    lastKey = key; lastAt = now; $('undo').disabled = false;
  }
  const LEVEL = { src: 4, start: 4, len: 4, n: 4, loop: 4, shape: 3, crop: 3, look: 2, key: 2, mirror: 2, theme: 1, border: 1, toy: 1, paper: 1, size: 1, slits: 1, pieces: 1, view: 0, pps: 0 };
  function change(patch, key, silent) {
    if (!silent) remember(key || Object.keys(patch).join());
    Object.assign(S, patch);
    let lv = Math.max(...Object.keys(patch).map(k => LEVEL[k] || 0));
    if ((patch.theme && S.look !== 'film') || (patch.toy && S.mirror)) lv = 2;
    update(lv);
  }
  function undo() {
    if (!past.length) return;
    S = JSON.parse(past.pop()); lastKey = '';
    $('undo').disabled = !past.length;
    pickSource(); update(4);
  }
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(store, 500);
  }
  // Pictures and settings always go together: never new settings with pictures that do not belong to them.
  function store() {
    clearTimeout(saveT); saveT = 0;
    if (source.kind !== 'demo' && base.length !== S.n) return;
    try {
      const st = JSON.parse(JSON.stringify(S));
      if (source.kind === 'demo') localStorage.removeItem(PICS);
      else { st.src = { kind: 'saved', name: st.src.name }; if (store.last !== base) localStorage.setItem(PICS, JSON.stringify(base.map(c => c.toDataURL('image/jpeg', 0.86)))); }
      store.last = source.kind === 'demo' ? null : base;
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) { store.last = null; /* storage full or blocked: the page still works */ }
  }
  function pickSource() {
    const s = S.src;
    if (s.kind === 'video' && sources[s.id]) source = sources[s.id];
    else if (s.kind === 'saved' && savedPics) source = { id: 'saved', kind: 'saved', name: s.name, w: 1, h: 1, duration: 0 };
    else { if (s.kind !== 'demo') Object.assign(S, fresh('dog')); source = demoSource(S.src.id); }
    if (source.id !== pickSource.last) { raws = new Map(); pickSource.last = source.id; thumbKey = ''; view0 = null; }
  }

  /* ---------- from clip to pictures ---------- */
  let run = 0;
  function busy(text) { $('busy').hidden = !text; if (text) $('busy').textContent = text; }
  function update(lv) {
    syncUI();
    if (lv >= 4) return (work = frames());
    if (lv >= 3) compose();
    if (lv >= 2) style();
    if (lv >= 1) scene();
    save();
  }
  const side = () => (Math.min(innerWidth, innerHeight) < 700 ? 960 : 1280);
  async function frames() {
    const id = ++run; failed = false;
    if (source.kind === 'saved') { busy(''); base = savedPics; style(); scene(); save(); return; }
    const plan = E.loopPlan({ start: S.start, len: S.len, n: S.n, mode: S.loop, duration: source.duration });
    const need = [...new Set(plan.flat().map(p => p.t.toFixed(3)))];
    const missing = need.filter(k => !raws.has(k));
    let done = 0;
    try {
      for (const k of missing) {
        if (!source.sync) busy('Cutting picture ' + (done + 1) + ' of ' + missing.length);
        const c = source.sync ? source.grab(+k, side()) : await source.grab(+k, side());
        if (id !== run) return;
        raws.set(k, c); done++;
      }
    } catch (e) { if (id !== run) return; busy(''); failed = true; fail('Reading the video stopped half way. Try a shorter piece, or save the clip as MP4 (H.264).'); return; }
    busy('');
    if (raws.size > 90) for (const k of [...raws.keys()]) if (!need.includes(k)) raws.delete(k);
    frames.plan = plan;
    compose(); style(); scene(); save(); syncUI();
  }
  const aspect = () => (S.shape === 'tall' ? 0.75 : 1);
  // the crop frame in video pixels
  function cropBox(c = S.crop, sw = source.w, sh = source.h) {
    const a = aspect(), max = Math.min(sh, sw / a), h = clamp(c.s, 0.12, 1) * max, w = h * a;
    return { w, h, x: clamp(c.x * sw - w / 2, 0, sw - w), y: clamp(c.y * sh - h / 2, 0, sh - h) };
  }
  function compose() {
    if (source.kind === 'saved' || !frames.plan) return;
    const b = cropBox();
    base = frames.plan.map(parts => {
      const c = make(PIC, PIC / aspect()), x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      parts.forEach((p, i) => { const r = raws.get(p.t.toFixed(3)); if (!r) return; const k = r.width / source.w; x.globalAlpha = i ? p.w : 1; x.drawImage(r, b.x * k, b.y * k, b.w * k, b.h * k, 0, 0, c.width, c.height); });
      return c;
    });
    seam();
  }
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function autoColour() { const c = base[0]; if (!c) return [255, 255, 255]; return E.edgeColour(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, c.width, c.height); }
  function style() {
    if (S.key.on && !S.key.colour) S.key.colour = autoColour();
    const flip = S.mirror && S.toy === 'disc';
    pics = base.map(src => {
      if (S.look === 'film' && !S.key.on && !flip) return src;
      const c = make(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true });
      if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
      x.drawImage(src, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
      if (S.look === 'film' && !S.key.on) return c;
      const im = x.getImageData(0, 0, c.width, c.height), p = im.data;
      if (S.key.on) E.keyOut(p, c.width, c.height, S.key.colour, S.key.tol, S.key.edges);
      if (S.look !== 'film') {
        const T = A.THEMES[S.theme], night = S.theme === 'midnight', dark = rgb(night ? '#1c0b26' : T.ink), pale = rgb(night ? '#f1dca6' : '#fff6de'), W = c.width;
        const L = tones(p, W), at = (k, o) => L[k + o] || 0;
        for (let i = 0, k = 0; i < p.length; i += 4, k++) {
          let l = L[k];
          const edge = k > W * 2 && k < L.length - W * 2 ? Math.hypot(at(k, 2) - at(k, -2), at(k, 2 * W) - at(k, -2 * W)) : 0;
          if (S.look === 'engraved') { // lines that get thicker where the picture is darker
            const X = k % W, Y = (k / W) | 0, a = 0.5 + 0.5 * Math.sin((X * 0.42 + Y) * 0.78), b2 = 0.5 + 0.5 * Math.sin((X - Y * 0.42) * 0.78);
            const ink = Math.max(clamp((0.94 - l * 1.25 - a) * 4 + 0.5, 0, 1), clamp((0.34 - l - b2) * 4 + 0.5, 0, 1));
            l = 1 - Math.max(ink, clamp((edge - 0.16) * 5, 0, 1)); // outlines, as an engraver would draw them
          } else l = l * l * (3 - 2 * l);
          for (let q = 0; q < 3; q++) p[i + q] = dark[q] + (pale[q] - dark[q]) * l;
        }
      }
      x.putImageData(im, 0, 0);
      return c;
    });
    contact();
  }
  // Brightness of every pixel, stretched so that each clip uses the full range. Blue counts extra, so yellow is not lost on cream paper.
  function tones(p, W) {
    const n = p.length / 4, L = new Float32Array(n), hist = new Uint32Array(256);
    let seen = 0;
    for (let k = 0; k < n; k++) { const i = k * 4, l = (0.24 * p[i] + 0.44 * p[i + 1] + 0.32 * p[i + 2]) / 255; L[k] = l; if (p[i + 3] > 128) { hist[(l * 255) | 0]++; seen++; } }
    let lo = 0, hi = 255, s = 0; while (lo < 255 && (s += hist[lo]) < seen * 0.02) lo++; s = 0; while (hi > 0 && (s += hist[hi]) < seen * 0.04) hi--;
    const a = lo / 255, r = Math.max(0.2, hi / 255 - a);
    for (let k = 0; k < n; k++) L[k] = clamp((L[k] - a) / r, 0, 1);
    return L;
  }
  const gray = c => { const m = make(36, 36), x = m.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 36, 36); const p = x.getImageData(0, 0, 36, 36).data, g = new Float32Array(1296); for (let i = 0; i < 1296; i++) g[i] = 0.3 * p[i * 4] + 0.59 * p[i * 4 + 1] + 0.11 * p[i * 4 + 2]; return g; };
  function seam() {
    const g = base.map(gray), r = E.seamRatio(g), el = $('seam');
    if (g.every(a => E.meanDiff(a, g[0]) < 0.25)) { el.dataset.good = 'no'; el.textContent = 'Nothing moves in this stretch. Try another part of the clip.'; return; }
    el.dataset.good = r <= 1.35 ? 'yes' : r <= 2.2 ? 'mid' : 'no';
    el.textContent = r <= 1.35 ? 'The end meets the start nicely.' : r <= 2.2 ? 'There is a small jump back to the start.' : 'You will see a jump back to the start. Try Blend or There and back.';
  }

  /* ---------- the toy ---------- */
  const artOpts = () => ({ theme: S.theme, border: S.border, keyed: S.key.on });
  function scene() {
    geom = S.toy === 'disc' ? E.discGeometry({ n: S.n, diameter: S.size, shape: S.shape, slits: S.slits }) : E.stripGeometry({ n: S.n, pieces: S.pieces, paper: S.paper, shape: S.shape });
    paperReady = false;
    if (pics.length !== S.n) return;
    toy.setScene(geom, (c, what) => {
      const o = { ...artOpts(), cut: 'holes' };
      if (what === 'disc') A.drawDisc(c, geom, pics, o); else if (what === 'strip') A.drawStrip(c, geom, pics, o); else A.drawOutside(c, geom, o);
    });
    sheetsPreview();
  }
  let capKey = '', idleSpin = null;
  function onFrame(t, sp) {
    $('rays').style.transform = `translate(-50%,-50%) rotate(${(t.theta * 0.22).toFixed(4)}rad)`;
    const back = t.omega > 0.05, drum = S.toy === 'drum';
    const k = sp < 0.15 ? 'still' : back && sp > 3 ? 'back' : sp < 3.8 && !t.motor ? 'slow' : sp < 3.8 && t.pps < 4 ? 'slow' : S.view;
    if (k !== capKey) {
      capKey = k;
      $('caption').textContent = { still: drum ? 'Drag or flick the drum to spin it.' : 'Drag or flick the disc to spin it.', back: 'Spinning backwards: the film runs in reverse.', slow: 'Too slow for your eye. Give it more speed.',
        bare: drum ? 'Over the rim: the pictures smear together.' : 'Without slits: the pictures smear together.', slits: drum ? 'Through the slits the far side comes alive.' : 'Through the slits the pictures come alive.', glass: 'Drag the glass. Inside it you look through the slits.' }[k];
    }
    if (t.motor !== idleSpin) { idleSpin = t.motor; $('spinicon').setAttribute('d', t.motor ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4l13 8-13 8z'); $('spintext').textContent = t.motor ? 'Stop' : 'Spin'; }
  }
  function toggleSpin() { toy.motor = !toy.motor; if (!toy.motor) toy.omega *= 0.6; }

  /* ---------- controls ---------- */
  function seg(id, items, get, set) {
    const box = $(id); box.setAttribute('role', 'radiogroup');
    items.forEach(([v, label, extra]) => {
      const l = document.createElement('label'); l.className = 'opt';
      const i = document.createElement('input'); i.type = 'radio'; i.name = id; i.value = v; i.addEventListener('change', () => { if (i.checked) set(v); });
      const s = document.createElement('span'); if (extra) s.append(extra); s.append(label); l.append(i, s); box.append(l);
    });
    const name = box.previousElementSibling; if (name && name.classList.contains('lab')) box.setAttribute('aria-label', name.textContent);
    syncs.push(() => box.querySelectorAll('input').forEach(i => { i.checked = String(get()) === i.value; }));
  }
  const syncs = [];
  function syncUI() {
    syncs.forEach(f => f());
    const video = source.kind !== 'saved';
    $('cutting').hidden = !video; $('savednote').hidden = video; $('crophint').hidden = !video; $('screen').hidden = !video;
    $('srctag').textContent = source.kind === 'demo' ? 'Example' : 'Your clip'; $('srctag').classList.toggle('mine', source.kind !== 'demo');
    document.querySelectorAll('#demos button').forEach(b => b.setAttribute('aria-pressed', S.src.kind === 'demo' && S.src.id === b.dataset.id));
    ['s-n', 's-shape'].forEach(id => $(id).querySelectorAll('input').forEach(i => { i.disabled = !video && !i.checked; }));
    $('key').checked = S.key.on; $('keybox').hidden = !S.key.on; $('tol').value = S.key.tol; $('edges').checked = S.key.edges;
    $('slits').checked = S.slits; $('mirror').checked = S.mirror; $('speed').value = S.pps; $('speedtext').textContent = S.pps + ' pictures a second';
    document.querySelectorAll('[data-toy]').forEach(e => { e.hidden = e.dataset.toy !== S.toy; });
    toy.view = S.view; toy.pps = S.pps; toy.dirty = true; capKey = '';
    $('calcn').textContent = S.n; $('rpm').textContent = fmt(E.rpmForCamera(S.n, +$('fps').value));
    cropView(); timeline();
  }
  const fmt = v => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));

  /* ---- crop view ---- */
  let cropDrag = null, viewT = null, viewImg = null, viewKey = '';
  function cropView() {
    if (source.kind === 'saved') return;
    const c = $('crop'), box = $('screen').clientWidth || 280, maxH = innerWidth < 1080 ? 300 : innerHeight < 960 ? 190 : 260;
    const k = Math.min(box / source.w, maxH / source.h), w = source.w * k, h = source.h * k, d = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px'; }
    const t = viewT == null ? S.start : viewT, key = source.id + t.toFixed(3);
    if (key !== viewKey) {
      const want = key, got = im => { if (want === key) { viewImg = im; viewKey = key; paintCrop(); } };
      const known = raws.get(t.toFixed(3));
      if (known) got(known); else { const g = source.grab(t, side()); g.then ? g.then(got, () => {}) : got(g); }
    }
    paintCrop();
  }
  function paintCrop() {
    const c = $('crop'), x = c.getContext('2d'), k = c.width / source.w, b = cropBox();
    if (viewImg) { x.imageSmoothingQuality = 'high'; x.drawImage(viewImg, 0, 0, c.width, c.height); }
    const X = b.x * k, Y = b.y * k, W = b.w * k, H = b.h * k, d = c.width / (parseFloat(c.style.width) || c.width);
    x.save(); x.beginPath(); x.rect(0, 0, c.width, c.height);
    if (S.shape === 'round') x.ellipse(X + W / 2, Y + H / 2, W / 2, H / 2, 0, 0, Math.PI * 2, true); else { x.moveTo(X, Y); x.lineTo(X, Y + H); x.lineTo(X + W, Y + H); x.lineTo(X + W, Y); x.closePath(); }
    x.fillStyle = 'rgba(31,13,41,.62)'; x.fill('evenodd'); x.restore();
    x.lineWidth = 2 * d; x.strokeStyle = '#f7dc95'; x.strokeRect(X + d, Y + d, W - 2 * d, H - 2 * d);
    if (S.shape === 'round') { x.lineWidth = 1.5 * d; x.beginPath(); x.ellipse(X + W / 2, Y + H / 2, W / 2 - d, H / 2 - d, 0, 0, Math.PI * 2); x.stroke(); }
    x.fillStyle = '#cf4530'; x.strokeStyle = '#fff6de'; x.lineWidth = 2 * d; x.beginPath(); x.arc(X + W - 9 * d, Y + H - 9 * d, 7.5 * d, 0, Math.PI * 2); x.fill(); x.stroke();
  }
  function cropEvents() {
    const c = $('crop');
    const at = e => { const r = c.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * source.w, ((e.clientY - r.top) / r.height) * source.h, source.w / r.width]; };
    c.addEventListener('pointerdown', e => {
      const [x, y, px] = at(e), b = cropBox();
      const corner = Math.hypot(x - (b.x + b.w), y - (b.y + b.h)) < 34 * px;
      if (!corner && (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h)) { S.crop.x === x || change({ crop: { x: x / source.w, y: y / source.h, s: S.crop.s } }, 'crop'); }
      const q = cropBox();
      cropDrag = corner ? { corner, x0: q.x, y0: q.y } : { dx: x - (q.x + q.w / 2), dy: y - (q.y + q.h / 2) };
      remember('cropdrag' + Date.now()); c.setPointerCapture(e.pointerId); e.preventDefault(); c.focus({ preventScroll: true });
    });
    c.addEventListener('pointermove', e => {
      const [x, y, px] = at(e), b = cropBox();
      if (!cropDrag) { c.style.cursor = Math.hypot(x - (b.x + b.w), y - (b.y + b.h)) < 34 * px ? 'nwse-resize' : x > b.x && y > b.y && x < b.x + b.w && y < b.y + b.h ? 'move' : 'crosshair'; return; }
      if (cropDrag.corner) {
        const a = aspect(), max = Math.min(source.h, source.w / a), room = Math.min(source.h - cropDrag.y0, (source.w - cropDrag.x0) / a);
        const h = clamp(Math.max(y - cropDrag.y0, (x - cropDrag.x0) / a), 0.12 * max, room);
        S.crop = { s: h / max, x: (cropDrag.x0 + (h * a) / 2) / source.w, y: (cropDrag.y0 + h / 2) / source.h };
      } else { S.crop = { s: S.crop.s, x: (x - cropDrag.dx) / source.w, y: (y - cropDrag.dy) / source.h }; const q = cropBox(); S.crop.x = (q.x + q.w / 2) / source.w; S.crop.y = (q.y + q.h / 2) / source.h; }
      paintCrop(); soon(3);
    });
    const end = () => { if (!cropDrag) return; cropDrag = null; update(3); };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    c.addEventListener('keydown', e => {
      const q = cropBox(), cr = { s: S.crop.s, x: (q.x + q.w / 2) / source.w, y: (q.y + q.h / 2) / source.h }, st = e.shiftKey ? 0.05 : 0.015;
      if (e.key === 'ArrowLeft') cr.x -= st; else if (e.key === 'ArrowRight') cr.x += st; else if (e.key === 'ArrowUp') cr.y -= st; else if (e.key === 'ArrowDown') cr.y += st;
      else if (e.key === '+' || e.key === '=') cr.s = clamp(cr.s + 0.04, 0.12, 1); else if (e.key === '-') cr.s = clamp(cr.s - 0.04, 0.12, 1); else return;
      e.preventDefault(); change({ crop: cr }, 'cropkeys');
    });
  }
  let soonT = 0, soonL = 0;
  function soon(lv) { soonL = Math.max(soonL, lv); if (!soonT) soonT = setTimeout(() => { const l = soonL; soonT = 0; soonL = 0; update(l); }, 60); }

  /* ---- timeline ---- */
  let view0 = null, thumbKey = '', thumbRun = 0;
  const SPAN = 8;
  const span = () => Math.min(SPAN, source.duration);
  function timeline() {
    if (source.kind === 'saved') return;
    const L = span(), max = source.duration - L;
    if (view0 == null) view0 = clamp(S.start - L * 0.2, 0, max);
    if (!drag && (S.start < view0 || S.start + S.len > view0 + L)) view0 = clamp(S.start - L * 0.2, 0, max);
    $('scrollwrap').hidden = max < 0.05; $('scroll').max = Math.max(0.01, max); $('scroll').value = view0;
    const a = ((S.start - view0) / L) * 100, w = (S.len / L) * 100, sel = $('sel');
    sel.style.left = a + '%'; sel.style.width = w + '%';
    const lim = maxLen();
    const set = (el, v, lo, hi, txt) => { el.setAttribute('aria-valuenow', v.toFixed(2)); el.setAttribute('aria-valuemin', lo.toFixed(2)); el.setAttribute('aria-valuemax', hi.toFixed(2)); el.setAttribute('aria-valuetext', txt); };
    set($('ha'), S.start, 0, source.duration - S.len, S.start.toFixed(2) + ' seconds'); set($('hb'), S.start + S.len, S.start + E.MIN_LOOP, S.start + lim, S.len.toFixed(2) + ' seconds long');
    $('tstart').textContent = 'Starts at ' + S.start.toFixed(2) + ' s'; $('tlen').textContent = S.len.toFixed(2) + ' s long';
    const plan = E.loopPlan({ start: S.start, len: S.len, n: S.n, mode: S.loop, duration: source.duration });
    $('ticks').innerHTML = [...new Set(plan.map(p => p[0].t.toFixed(3)))].map(t => `<i style="left:${(((+t - view0) / L) * 100).toFixed(2)}%"></i>`).join('');
    thumbs();
  }
  const maxLen = () => Math.min(E.MAX_LOOP, source.duration - S.start);
  async function thumbs() {
    const c = $('thumbs'), W = $('strip').clientWidth, H = $('strip').clientHeight;
    if (!W) return;
    const d = Math.min(2, devicePixelRatio || 1), key = [source.id, view0.toFixed(2), W].join();
    if (key === thumbKey) return;
    thumbKey = key; const id = ++thumbRun;
    if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const x = c.getContext('2d'), n = Math.max(4, Math.min(9, Math.round(W / Math.max(26, H * Math.min(1.4, source.w / source.h))))), w = c.width / n, src = source;
    for (let i = 0; i < n; i++) {
      let im; try { im = src.sync ? src.grab(view0 + ((i + 0.5) / n) * span(), 220) : await src.grab(view0 + ((i + 0.5) / n) * span(), 220); } catch (e) { return; }
      if (id !== thumbRun) return;
      const k = Math.max(w / im.width, c.height / im.height), sw = w / k, sh = c.height / k;
      x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, i * w, 0, w + 1, c.height);
      x.fillStyle = 'rgba(31,13,41,.5)'; x.fillRect(i * w, 0, 1, c.height);
    }
  }
  let drag = null;
  function timelineEvents() {
    const strip = $('strip'), tAt = e => { const r = strip.getBoundingClientRect(); return view0 + ((e.clientX - r.left) / r.width) * span(); };
    strip.addEventListener('pointerdown', e => {
      const t = tAt(e), r = strip.getBoundingClientRect(), px = span() / r.width;
      let kind = e.target.id === 'ha' ? 'a' : e.target.id === 'hb' ? 'b' : null;
      if (!kind) kind = t < S.start - 4 * px || t > S.start + S.len + 4 * px ? 'jump' : 'move';
      remember('cut' + Date.now());
      if (kind === 'jump') { S.start = clamp(t - S.len / 2, 0, source.duration - S.len); kind = 'move'; }
      drag = { kind, off: t - (kind === 'b' ? S.start + S.len : S.start), end: S.start + S.len }; strip.setPointerCapture(e.pointerId); move(t); e.preventDefault();
      if (kind !== 'move') $(kind === 'a' ? 'ha' : 'hb').focus({ preventScroll: true });
    });
    const move = t => {
      t -= drag.off;
      if (drag.kind === 'move') { S.start = clamp(t, 0, source.duration - S.len); viewT = S.start; }
      else if (drag.kind === 'a') { S.start = clamp(t, Math.max(0, drag.end - E.MAX_LOOP), drag.end - E.MIN_LOOP); S.len = drag.end - S.start; viewT = S.start; }
      else { S.len = clamp(t - S.start, E.MIN_LOOP, maxLen()); viewT = Math.min(source.duration - 0.03, S.start + S.len); }
      if (source.sync) { timeline(); cropView(); soon(4); } else { timeline(); peek(); }
    };
    strip.addEventListener('pointermove', e => { if (drag) move(tAt(e)); });
    const end = () => { if (!drag) return; drag = null; viewT = null; update(4); };
    strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end);
    const keys = which => e => {
      const st = e.shiftKey ? 0.2 : 0.04, d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? st : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -st : 0;
      if (!d) return; e.preventDefault();
      if (which === 'a') change({ start: clamp(S.start + d, 0, source.duration - S.len) }, 'startkey'); else change({ len: clamp(S.len + d, E.MIN_LOOP, maxLen()) }, 'lenkey');
    };
    $('ha').addEventListener('keydown', keys('a')); $('hb').addEventListener('keydown', keys('b'));
    let st = 0;
    $('scroll').addEventListener('input', () => {
      const v = +$('scroll').value, rel = clamp(S.start - view0, 0, span() - S.len); remember('scroll'); view0 = v; S.start = clamp(v + rel, 0, source.duration - S.len);
      timeline(); peek(); clearTimeout(st); st = setTimeout(() => { viewT = null; update(4); }, 350);
    });
  }
  let peekBusy = false, peekAgain = false;
  async function peek() { // show the frame under the finger while dragging, one seek at a time
    if (peekBusy) { peekAgain = true; return; }
    peekBusy = true;
    do { peekAgain = false; const t = viewT == null ? S.start : viewT; try { const im = await source.grab(t, 640); viewImg = im; viewKey = ''; paintCrop(); } catch (e) { break; } } while (peekAgain);
    peekBusy = false;
  }

  async function findLoop() {
    const L = span(), dt = 1 / 12, n = Math.floor(L / dt), list = [], src = source, v0 = view0; $('find').disabled = true;
    try {
      for (let i = 0; i <= n; i++) {
        const t = v0 + i * dt; if (t > src.duration) break;
        if (i % 6 === 0) { $('find').textContent = 'Looking… ' + Math.round((i / n) * 100) + ' %'; if (src.sync) await new Promise(r => setTimeout(r, 0)); }
        const im = src.sync ? src.grab(t, 320) : await src.grab(t, 320), b = cropBox(S.crop, im.width, im.height), m = make(48, 48);
        m.getContext('2d').drawImage(im, b.x, b.y, b.w, b.h, 0, 0, 48, 48); list.push(gray(m));
      }
      if (src !== source) return;
      const best = E.bestLoop(list, dt, 0.5, Math.min(E.MAX_LOOP, L));
      if (!best) { $('seam').textContent = 'Nothing moves in this part of the clip. Try another part.'; $('seam').dataset.good = 'no'; return; }
      const start = clamp(v0 + best.start, 0, src.duration - E.MIN_LOOP);
      // second look, more exact: which moment near the found end matches the start best?
      const small = async t => { const im = src.sync ? src.grab(t, 320) : await src.grab(t, 320), b = cropBox(S.crop, im.width, im.height), m = make(48, 48); m.getContext('2d').drawImage(im, b.x, b.y, b.w, b.h, 0, 0, 48, 48); return gray(m); };
      const g0 = await small(start), g1 = await small(start + dt), rough = best.len; let low = Infinity;
      for (let q = -5; q <= 5; q++) { const l = rough + q / 60; if (start + l + dt > src.duration) break; const v = E.meanDiff(g0, await small(start + l)) + E.meanDiff(g1, await small(start + l + dt)); if (v < low - 0.001) { low = v; best.len = l; } }
      if (src !== source) return;
      change({ start, len: clamp(best.len, E.MIN_LOOP, src.duration - start), loop: 'cut' }, 'find' + Date.now());
    } catch (e) { fail('This clip could not be searched. You can still set the start and end by hand.'); }
    finally { $('find').disabled = false; $('find').textContent = 'Find a stretch that loops well'; }
  }

  /* ---- opening a file ---- */
  const REASON = {
    nopicture: 'This file has no picture track that your browser can show. Try an MP4 (H.264) video.', short: 'This clip is too short. It needs at least a third of a second.',
    empty: 'This file is empty. Choose another clip, or copy it from the phone again.', type: 'That is not a video file. Choose an MP4, MOV or WebM clip.', decode: 'Your browser cannot read this video. Phones often save HEVC: choose “Most Compatible” in the camera settings, or convert the clip to MP4 (H.264).', timeout: 'The video took too long to open. Try a shorter clip or an MP4 (H.264).'
  };
  function fail(t) { $('err').textContent = t; $('err').hidden = !t; }
  let openRun = 0;
  async function openFile(file) {
    if (!file) return;
    fail('');
    if (!/^video\//.test(file.type) && !/\.(mp4|mov|m4v|webm|mkv|avi|ogv)$/i.test(file.name)) { fail(REASON.type); return showTab('film'); }
    if (!file.size) { fail(REASON.empty); return showTab('film'); }
    const id = ++openRun;
    busy('Opening your video');
    try {
      const v = await videoSource(file);
      const len = Math.min(1.5, v.duration), start = clamp((v.duration - len) / 3, 0, v.duration - len);
      await v.grab(start, 64); // some files open but cannot be decoded: find out before the old pictures go away
      if (id !== openRun) return;
      remember('open' + v.id);
      Object.assign(S, { src: { kind: 'video', id: v.id, name: 'your clip' }, start, len, crop: { x: 0.5, y: 0.5, s: 0.9 }, key: { ...S.key, on: false, colour: null } });
      pickSource(); update(4);
    } catch (e) { if (id !== openRun) return; busy(''); fail(REASON[e.message] || REASON.decode); showTab('film'); }
  }

  /* ---- small pictures ---- */
  function contact() {
    const ol = $('sheet'); ol.innerHTML = '';
    pics.forEach((p, i) => { const li = document.createElement('li'), c = make(96, 96 / aspect()), x = c.getContext('2d'); if (S.key.on) { x.fillStyle = A.THEMES[S.theme].paper; x.fillRect(0, 0, c.width, c.height); } x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, c.width, c.height); c.className = S.shape; li.append(c); li.setAttribute('aria-label', 'Picture ' + (i + 1)); ol.append(li); });
    if (S.key.on && base[0]) {
      const c = $('plate'), x = c.getContext('2d'); c.width = 240; c.height = 240 / aspect();
      for (let y = 0; y < c.height; y += 12) for (let i = 0; i < 20; i++) { x.fillStyle = (i + y / 12) % 2 ? '#fff' : '#ddd5cb'; x.fillRect(i * 12, y, 12, 12); }
      x.drawImage(pics[0], 0, 0, c.width, c.height); $('chip').style.background = `rgb(${S.key.colour})`;
    }
  }

  /* ---- paper ---- */
  let pagesNow = [], prevT = 0;
  function sheetsPreview() {
    clearTimeout(prevT);
    prevT = setTimeout(() => {
      pagesNow = A.sheets(geom, pics, artOpts(), S.paper);
      const box = $('pages'); box.innerHTML = '';
      pagesNow.forEach((p, i) => {
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'Look at the page: ' + p.name);
        const px = p.w > p.h ? 210 : pagesNow.length > 1 ? 104 : 150, d = Math.min(2, devicePixelRatio || 1) * 1.3, c = make(px * d, (px * d * p.h) / p.w), x = c.getContext('2d');
        c.style.width = px + 'px'; x.scale(c.width / p.w, c.height / p.h); p.draw(x); b.append(c); const s = document.createElement('span'); s.textContent = p.name; b.append(s);
        b.addEventListener('click', () => enlarge(i)); box.append(b);
      });
    }, 90);
  }
  function enlarge(i) {
    const p = pagesNow[i], c = $('bigc'), k = 2000 / Math.max(p.w, p.h); c.width = p.w * k; c.height = p.h * k; const x = c.getContext('2d'); x.scale(k, k); p.draw(x);
    $('bigname').textContent = p.name + ', ' + E.PAPERS[S.paper].name + (p.w > p.h ? ' landscape' : ' portrait'); $('big').showModal();
  }
  const DPI = 300;
  function raster(p) { const k = DPI / 25.4, c = make(p.w * k, p.h * k), x = c.getContext('2d'); x.scale(c.width / p.w, c.height / p.h); p.draw(x); return c; }
  const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('canvas'))), type, q));
  const fileName = ext => `whirlclip-${S.toy === 'disc' ? 'disc' : 'zoetrope'}-${S.n}-pictures-${S.paper}.${ext}`;
  function download(b, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
  function say(t) { $('ok').textContent = t; $('ok').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { $('ok').hidden = true; }, 7000); }
  // If pictures are still being cut, wait for the last change, so that the paper shows what was chosen
  async function settled() {
    let w; do { w = work; await w; if (soonT) await new Promise(r => setTimeout(r, 80)); } while (w !== work || soonT);
    if (failed || pics.length !== S.n) throw new Error('pictures');
  }
  async function working(btn, fn) {
    const t = btn.textContent; btn.disabled = true; btn.textContent = 'Working…'; await new Promise(r => setTimeout(r, 30));
    try { await settled(); await fn(); } catch (e) { say('That did not work. Close other tabs and try again.'); } finally { btn.disabled = false; btn.textContent = t; }
  }
  async function pdfBytes() {
    const out = [];
    for (const p of A.sheets(geom, pics, artOpts(), S.paper)) { const c = raster(p), b = await blob(c, 'image/jpeg', 0.94); out.push({ jpeg: new Uint8Array(await b.arrayBuffer()), pxW: c.width, pxH: c.height, mmW: p.w, mmH: p.h }); c.width = c.height = 1; }
    return E.buildPdf(out, 'WhirlClip ' + (S.toy === 'disc' ? 'phenakistoscope disc' : 'zoetrope strip'));
  }
  const savePdf = () => working($('pdf'), async () => { download(new Blob([await pdfBytes()], { type: 'application/pdf' }), fileName('pdf')); say('PDF saved. Print it at 100 %.'); });
  const savePng = () => working($('png'), async () => {
    const list = A.sheets(geom, pics, artOpts(), S.paper);
    for (let i = 0; i < list.length; i++) { const b = await blob(raster(list[i]), 'image/png'), u = E.pngWithDpi(new Uint8Array(await b.arrayBuffer()), DPI); download(new Blob([u], { type: 'image/png' }), fileName('png').replace('.png', list.length > 1 ? '-page-' + (i + 1) + '.png' : '.png')); if (i + 1 < list.length) await new Promise(r => setTimeout(r, 400)); }
    say((list.length > 1 ? list.length + ' pictures' : 'Picture') + ' saved at 300 dots per inch.');
  });
  let paperReady = false;
  const sheetCss = p => `width:${p.w}mm;height:${p.h}mm;page:${p.w > p.h ? 'wide' : 'tall'}`;
  function pageSize() {
    let st = $('pagecss'); if (!st) { st = document.createElement('style'); st.id = 'pagecss'; document.head.append(st); }
    st.textContent = `@page tall{size:${E.PAPERS[S.paper].w}mm ${E.PAPERS[S.paper].h}mm;margin:0}@page wide{size:${E.PAPERS[S.paper].h}mm ${E.PAPERS[S.paper].w}mm;margin:0}`;
  }
  async function preparePrint() {
    const box = $('printer'), list = A.sheets(geom, pics, artOpts(), S.paper); box.innerHTML = ''; pageSize();
    for (const p of list) { const im = new Image(); im.alt = ''; im.style.cssText = sheetCss(p); im.src = URL.createObjectURL(await blob(raster(p), 'image/png')); await im.decode(); box.append(im); }
    paperReady = true;
  }
  // Ctrl+P or the browser menu: there is no time to wait there, so draw the sheets at once
  function printNow() {
    if (paperReady || pics.length !== geom.n) return;
    const box = $('printer'); box.innerHTML = ''; pageSize();
    A.sheets(geom, pics, artOpts(), S.paper).forEach(p => { const c = raster(p); c.style.cssText = sheetCss(p); box.append(c); });
    paperReady = true;
  }
  const print = () => working($('print'), async () => { await preparePrint(); window.print(); });

  /* ---- tabs and guide ---- */
  const narrow = matchMedia('(max-width: 1079px)');
  function showTab(t) {
    const was = tab;
    tab = t === 'film' && !narrow.matches ? (tab === 'film' ? 'pics' : tab) : t;
    document.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== tab && !(p.dataset.panel === 'film' && !narrow.matches); });
    if (tab === 'film' || !narrow.matches) { cropView(); timeline(); }
    // on a phone, bring the chosen settings up to the toy, so that both are in view
    if (narrow.matches && was !== tab && showTab.ready) { const y = $('tabs').getBoundingClientRect().top - $('wheelbox').offsetHeight - 6; if (Math.abs(y) > 4) scrollBy({ top: y, behavior: calm ? 'auto' : 'smooth' }); }
  }
  let guide = 'mirror';
  function showGuide(g) {
    guide = g; $('steps').innerHTML = WhirlGuide[g].map(([s, h, t]) => `<li>${s}<h3>${h}</h3><p>${t}</p></li>`).join(''); $('calc').hidden = g !== 'phone';
    document.querySelectorAll('#s-guide input').forEach(i => { i.checked = i.value === g; });
  }

  /* ---------- start ---------- */
  function init() {
    toy = WhirlToy($('wheel'), { frame: onFrame, toggle: toggleSpin });
    if (calm) toy.motor = false;
    Object.keys(D).forEach(id => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; const c = make(120, 120), s = D[id]; const g = demoSource(id).grab(id === 'dog' ? 0.42 : id === 'frog' ? 0.5 : 0.1, 260), k = g.height * 0.96; c.getContext('2d').drawImage(g, g.width / 2 - k / 2, g.height * 0.02, k, k, 0, 0, 120, 120); b.append(c, s.name); b.addEventListener('click', () => { fail(''); remember('demo' + id); Object.assign(S, fresh(id), { loop: 'cut', key: { ...S.key, on: false, colour: null } }); pickSource(); update(4); }); $('demos').append(b); });
    const S1 = (id, key, items) => seg(id, items, () => S[key], v => change({ [key]: v }, key));
    S1('s-loop', 'loop', [['cut', 'Straight cut'], ['blend', 'Blend'], ['there', 'There and back']]);
    S1('s-n', 'n', E.COUNTS.map(n => [n, String(n)])); S1('s-shape', 'shape', [['round', 'Round'], ['square', 'Square'], ['tall', 'Tall']]);
    S1('s-look', 'look', [['film', 'As filmed'], ['print', 'Old print'], ['engraved', 'Engraved']]);
    S1('s-paper', 'paper', [['a4', 'A4'], ['letter', 'Letter']]); S1('s-size', 'size', [[190, '19 cm'], [160, '16 cm'], [120, '12 cm']]); S1('s-pieces', 'pieces', [[1, 'Small'], [2, 'Large']]);
    S1('s-view', 'view', [['bare', 'Bare eye'], ['slits', 'Through slits'], ['glass', 'Looking glass']]);
    seg('s-toy', [['disc', 'Disc'], ['drum', 'Zoetrope drum']], () => S.toy, v => { change({ toy: v }, 'toy'); showGuide(v === 'drum' ? 'drum' : guide === 'drum' ? 'mirror' : guide); });
    seg('s-theme', Object.entries(A.THEMES).map(([k, t]) => { const i = document.createElement('i'); i.style.background = `radial-gradient(circle,${t.accent} 0 17%,${t.ink} 18% 24%,transparent 25%),repeating-conic-gradient(${t.paper} 0 15deg,${t.alt} 15deg 30deg)`; i.style.borderColor = t.ink; return [k, t.name, i]; }), () => S.theme, v => change({ theme: v }, 'theme'));
    seg('s-border', Object.entries(A.BORDERS).map(([k, name]) => { const c = make(220, 40), x = c.getContext('2d'), T = A.THEMES.toybox; x.scale(5, 5); x.fillStyle = T.paper; x.fillRect(0, 0, 44, 8); if (k === 'plain') { x.fillStyle = T.accent; x.fillRect(0, 3.4, 44, 1.2); } else for (let i = -1; i < 8; i++) A.borderTile(x, k, T, i * 6.28, 6.28, 7.4, i + 2); return [k, name, c]; }), () => S.border, v => change({ border: v }, 'border'));
    seg('s-guide', Object.entries(WhirlGuide.names), () => guide, showGuide);

    $('open').addEventListener('click', () => $('file').click()); $('file').addEventListener('change', e => { openFile(e.target.files[0]); e.target.value = ''; });
    $('undo').addEventListener('click', undo); $('spin').addEventListener('click', toggleSpin); $('find').addEventListener('click', findLoop);
    $('speed').addEventListener('input', () => { toy.motor = true; change({ pps: +$('speed').value }, 'pps', true); });
    $('key').addEventListener('change', () => change({ key: { ...S.key, on: $('key').checked, colour: $('key').checked ? autoColour() : S.key.colour } }, 'key'));
    $('tol').addEventListener('input', () => { remember('tol'); S.key = { ...S.key, tol: +$('tol').value }; soon(2); }); $('edges').addEventListener('change', () => change({ key: { ...S.key, edges: $('edges').checked } }, 'edges'));
    $('plate').addEventListener('click', e => { const c = base[0], r = $('plate').getBoundingClientRect(); let u = (e.clientX - r.left) / r.width; if (S.mirror && S.toy === 'disc') u = 1 - u; const p = c.getContext('2d', { willReadFrequently: true }).getImageData(clamp(Math.floor(u * c.width) - 2, 0, c.width - 5), clamp(Math.floor(((e.clientY - r.top) / r.height) * c.height) - 2, 0, c.height - 5), 5, 5).data; const m = [0, 0, 0]; for (let i = 0; i < 100; i++) if (i % 4 < 3) m[i % 4] += p[i] / 25; change({ key: { ...S.key, colour: m.map(Math.round) } }, 'pick' + Date.now()); });
    $('slits').addEventListener('change', () => change({ slits: $('slits').checked }, 'slits')); $('mirror').addEventListener('change', () => change({ mirror: $('mirror').checked }, 'mirror'));
    $('pdf').addEventListener('click', savePdf); $('png').addEventListener('click', savePng); $('print').addEventListener('click', print); $('bigclose').addEventListener('click', () => $('big').close()); $('big').addEventListener('click', e => { if (e.target === $('big')) $('big').close(); });
    $('fps').addEventListener('change', syncUI);
    document.querySelectorAll('[data-tab]').forEach(b => { b.addEventListener('click', () => showTab(b.dataset.tab)); b.addEventListener('keydown', e => { const l = [...document.querySelectorAll('[data-tab]')].filter(x => x.offsetParent), i = l.indexOf(b), j = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -9; if (j > -9) { const n = l[(j + l.length) % l.length]; showTab(n.dataset.tab); n.focus(); } }); });
    addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } });
    let over = 0; const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    addEventListener('dragenter', e => { if (files(e)) { over++; document.body.classList.add('dropping'); } }); addEventListener('dragleave', e => { if (files(e) && --over <= 0) { over = 0; document.body.classList.remove('dropping'); } });
    addEventListener('dragover', e => { if (files(e)) e.preventDefault(); }); addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); over = 0; document.body.classList.remove('dropping'); openFile(e.dataTransfer.files[0]); });
    addEventListener('beforeprint', printNow); addEventListener('pagehide', () => { if (saveT) store(); });
    cropEvents(); timelineEvents();

    const layout = () => { showTab(narrow.matches ? tab : tab === 'film' ? 'pics' : tab); toy.floating = narrow.matches; toy.resize(); const r = $('wheel').getBoundingClientRect(), y = (narrow.matches ? $('s-toy').getBoundingClientRect().bottom + 8 : r.top) + scrollY + toy.cy, el = $('rays'); el.style.left = r.left + toy.cx + 'px'; el.style.top = y + 'px'; };
    addEventListener('resize', () => { clearTimeout(layout.t); layout.t = setTimeout(layout, 60); }); layout.go = layout;
    pickSource(); syncUI(); showGuide(S.toy === 'drum' ? 'drum' : 'mirror');
    if (narrow.matches) tab = source.kind === 'demo' ? 'film' : 'pics';
    layout(); update(4);
    document.fonts.ready.then(layout); showTab.ready = true;
    window.WhirlClip = { get state() { return S; }, get geometry() { return geom; }, get pictures() { return pics; }, toy, pdfBytes, preparePrint, openFile, sheets: () => A.sheets(geom, pics, artOpts(), S.paper) };
    document.documentElement.dataset.ready = 'yes';
  }
  // Old or damaged settings must never stop the page: everything unknown goes back to the default
  function clean(st) {
    const def = JSON.parse(COPY), demo = st.src.kind === 'demo', own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
    const d = demo ? fresh(st.src.id) : def, k = st.key || {}, c = st.crop || {}, o = { ...def, src: demo ? { kind: 'demo', id: st.src.id } : { kind: 'saved', name: 'your clip' } };
    const allowed = { n: E.COUNTS, loop: ['cut', 'blend', 'there'], shape: ['round', 'square', 'tall'], look: ['film', 'print', 'engraved'], toy: ['disc', 'drum'], view: ['bare', 'slits', 'glass'], size: [190, 160, 120], pieces: [1, 2], paper: Object.keys(E.PAPERS), theme: Object.keys(A.THEMES), border: Object.keys(A.BORDERS), slits: [true, false], mirror: [true, false] };
    for (const q in allowed) if (own(st, q) && allowed[q].includes(st[q])) o[q] = st[q];
    const long = demo ? D[st.src.id].duration : 1e6;
    o.len = num(st.len, Math.min(E.MIN_LOOP, long), Math.min(E.MAX_LOOP, long), d.len); o.start = num(st.start, 0, long - o.len, Math.min(d.start, long - o.len)); o.pps = num(st.pps, 2, 24, def.pps);
    o.crop = { x: num(c.x, 0, 1, d.crop.x), y: num(c.y, 0, 1, d.crop.y), s: num(c.s, 0.12, 1, d.crop.s) };
    o.key = { on: k.on === true, colour: Array.isArray(k.colour) && k.colour.length === 3 && k.colour.every(Number.isFinite) ? k.colour : null, tol: num(k.tol, 2, 90, def.key.tol), edges: k.edges !== false };
    return o;
  }
  async function restore() {
    try {
      const st = JSON.parse(localStorage.getItem(KEY) || 'null'); if (!st) return;
      if (st.src.kind === 'saved') {
        const list = JSON.parse(localStorage.getItem(PICS) || '[]'); if (list.length !== st.n || !list.every(u => /^data:image\//.test(u))) return;
        savedPics = await Promise.all(list.map(async u => { const im = new Image(); im.src = u; await im.decode(); const c = make(im.naturalWidth, im.naturalHeight); c.getContext('2d').drawImage(im, 0, 0); return c; }));
      } else if (!Object.keys(D).includes(st.src.id)) return;
      else st.src.kind = 'demo';
      S = clean(st);
    } catch (e) { savedPics = null; }
  }
  Promise.all([restore(), ...['400 10px Gupter', '500 10px Gupter', '700 10px Gupter', '10px Chonburi'].map(f => document.fonts.load(f).catch(() => {}))]).then(init);
})();
