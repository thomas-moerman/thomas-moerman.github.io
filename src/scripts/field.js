/* daisy field. Very small petals and pollen with no home positions: every particle drifts on a slow flow that
   turns in all directions, tumbles gently on its own, keeps its distance from its neighbours (no overlap, momentum
   passes on), and is blown by the pointer like wind: a stroke pushes, parts and leaves small eddies behind it.
   A flower gathers petals: far away they are drawn in on a curve, faster the closer they get, and the last few
   pixels are a spring. Once whole, one beat goes out from the heart through the petals.
   A flower with `breath` (the hero) lets go entirely when something moves. While nothing moves its magnet is on:
   the free petals around it turn to face the heart, and then the flower comes back.
   Look: cfg below. drift is the speed of the flow, flutter (0..1) how much petals tumble, twinkle (0..1) pollen that
   glows and dims.
   API: window.daisyField.flower(id, el, opts) -> handle, .burst(x, y, n). */
(function () {
  const cfg = { ink: '#F4F1E6', petal: '#F4F1E6', pollen: '#F6C026', petalAlpha: 0.5, dustAlpha: 0.42, petalWidth: 0.62, flowerAlpha: 0.85, density: 1.05, alpha: 0.85, drift: 0.8, flutter: 0.8, twinkle: 0.55 };
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'field';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  document.body.prepend(canvas);
  root.classList.add('has-field');

  const MAX = 3200, F32 = () => new Float32Array(MAX);
  const X = F32(), Y = F32(), VX = F32(), VY = F32();
  const K = new Uint8Array(MAX);          // 0 small petal, 1 petal, 2 pollen
  const R = F32();        // separation radius
  const S = F32();        // drawn size (petal length in px, pollen radius)
  const SPN = F32();      // own slow turn, rad/s
  const FREED = F32();    // time a flower last called this petal (in a slot) or let it go (free); 0 = never in a flower
  const A = F32();        // angle
  const RO = F32();       // tumble: a petal seen edge-on is narrower
  const LK = F32();       // 0 free .. 1 settled in its place; size, strength and tumble all follow it, so nothing pops
  const AL = F32();       // alpha (drawn, eased)
  const PH = F32();       // personal phase
  const SLOT = new Int32Array(MAX).fill(-1);
  const LIFE = F32();
  const FADE = F32();     // >0: a surplus petal a flower let go, thinning back to the field's count (s left)
  const LOOSE = F32();    // how hard the last gust hit a petal that is still in a flower (0..1)
  const ALL = [X, Y, VX, VY, K, R, S, SPN, FREED, A, RO, LK, AL, PH, SLOT, LIFE, FADE, LOOSE];
  let FK = 0.005, FL = 0.007, FN = 0.005;   // flow wave numbers (set in size())
  let nSlot = 0, nFade = 0;   // marks held in a flower; marks on their way out (recounted every step)
  let N = 0, baseN = 0, W = 0, H = 0, DPR = 1, t = 0, last = 0, lastScroll = scrollY, scrollV = 0;
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function add(kind, x, y) {
    if (N >= MAX) return -1;
    const i = N++;
    for (const arr of ALL) arr[i] = 0;
    X[i] = x; Y[i] = y; K[i] = kind; PH[i] = Math.random() * 1000; SLOT[i] = -1;
    const a = Math.random() * Math.PI * 2, s = 6 + Math.random() * 10;
    VX[i] = Math.cos(a) * s; VY[i] = Math.sin(a) * s;
    if (kind === 0) { S[i] = 4 + Math.random() * 1.5; R[i] = 4; }                     // tiny petal, 4-5.5 px long
    else if (kind === 1) { S[i] = 5.5 + Math.random() * 1.5; R[i] = S[i] * 0.55 + 2; } // small petal, 5.5-7 px
    else { S[i] = 0.85 + Math.random() * 0.55; R[i] = 3; }                             // pollen, round
    SPN[i] = (0.25 + Math.random() * 0.6) * (Math.random() < 0.5 ? -1 : 1);
    A[i] = Math.random() * Math.PI * 2; RO[i] = Math.random() * Math.PI * 2;
    return i;
  }
  function remove(i) {      // swap with the last particle
    const j = --N;
    if (SLOT[i] >= 0) { slotOwner[SLOT[i]] = -1; nSlot--; }
    if (i === j) return;
    for (const arr of ALL) arr[i] = arr[j];
    if (SLOT[i] >= 0) slotOwner[SLOT[i]] = i;
  }

  function size() {
    DPR = Math.min(devicePixelRatio || 1, 1.5);   // house budget (premium-interaction); 4 px petals still keep their shape at 6 device px
    W = innerWidth; H = innerHeight;
    FK = 2 * Math.PI / (W + 40); FL = 2 * Math.PI / (H + 40); FN = 0.8 * (FK + FL) / 2;   // flow wave numbers: one swirl period per wrap domain
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const want = Math.min(900, Math.round((W * H) / 2100 * cfg.density));
    baseN = want;
    while (N < want) { const r = Math.random(); add(r < 0.62 ? 0 : r < 0.93 ? 1 : 2, Math.random() * W, Math.random() * H); }
    while (N > want + 40 + nSlot) { let i = N - 1; while (i >= 0 && SLOT[i] >= 0) i--; if (i < 0) break; remove(i); }   // a resize never pulls petals out of a flower
    textMask();
  }

  /* Text calm: a coarse grid of the cells covered by text in view. Particles over text fade to a quarter. */
  const MC = 12; let mask = new Uint8Array(1), mw = 1, mh = 1, maskDirty = true;
  function textMask() {
    mw = Math.ceil(W / MC); mh = Math.ceil(H / MC); mask = new Uint8Array(mw * mh);
    document.querySelectorAll('h1,h2,h3,p,figcaption,label,.next li,.btn,button,.calm-zone,nav a,.n,blockquote,li > b').forEach((el) => {
      const rs = el.getClientRects();
      for (const r of rs) {
        if (r.bottom < 0 || r.top > H || r.width === 0) continue;
        const x0 = Math.max(0, Math.floor((r.left - 6) / MC)), x1 = Math.min(mw - 1, Math.floor((r.right + 6) / MC));
        const y0 = Math.max(0, Math.floor((r.top - 4) / MC)), y1 = Math.min(mh - 1, Math.floor((r.bottom + 4) / MC));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) mask[y * mw + x] = 1;
      }
    });
    maskDirty = false;
  }
  const masked = (x, y) => { const cx = (x / MC) | 0, cy = (y / MC) | 0; return cx >= 0 && cy >= 0 && cx < mw && cy < mh && mask[cy * mw + cx] === 1; };

  /* Pointer wind: velocity smoothed over ~60 ms, reach and push grow with speed. A fast stroke also sheds eddies,
     left and right in turn, the way air rolls up behind a moving hand; petals caught in one circle it for a second. */
  let px = -1e4, py = -1e4, pvx = 0, pvy = 0, pt = 0, pActive = false;
  const EDDY = 8, eddies = []; let shed = 0, side = 1;
  function move(x, y, now) {
    if (pt && now - pt < 250) {
      const dt = Math.max(8, now - pt) / 1000, k = 0.35;
      pvx += ((x - px) / dt - pvx) * k; pvy += ((y - py) / dt - pvy) * k;
      const v = Math.hypot(pvx, pvy);
      shed += Math.hypot(x - px, y - py);
      if (v > 450 && shed > 96) {
        shed = 0; side = -side;
        if (eddies.length >= EDDY) eddies.shift();
        eddies.push({ x: x - (pvy / v) * side * 52, y: y + (pvx / v) * side * 52, s: side * Math.min(v, 2600) * 0.085, at: t, r: 92 + Math.min(v, 2600) * 0.018 });
      }
    }
    px = x; py = y; pt = now; pActive = true;
  }
  if (!reduce) {
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') move(e.clientX, e.clientY, e.timeStamp); }, { passive: true });
    addEventListener('touchmove', (e) => { const p = e.touches[0]; if (p) move(p.clientX, p.clientY, e.timeStamp); }, { passive: true });
    addEventListener('touchend', () => { pt = 0; }, { passive: true });
    document.addEventListener('pointerleave', () => { pActive = false; pt = 0; });
  }

  /* Flowers. A flower has P petals and a heart of Hn pollen slots. A petal is up to three loops inside each other, the
     outline (M slots) and two smaller ones, so it reads as a filled petal and not as a dotted line. */
  const flowers = [], LOOPS = [1, 0.65, 0.35];      // the same three the drawn SVG petals have
  let slotOwner = new Int32Array(0);
  let lean = false;   // this device can't keep up: the inner loops go, the outlines stay
  const slots = [];   // { f, k (petal index or -1 for heart), l (loop), c (its size), u, n }
  const CAP = 44;     // px: closer than this a petal is held by a spring, further away it is drawn in
  function flower(id, el, o) {
    // pace: how fast petals are drawn in (1 = the calm return); open: per petal 0..1, how far it has opened from the heart
    const f = Object.assign({ id, el, petals: 13, perPetal: 0, spacing: 12, heart: 70, strength: 0, active: 0, rot: 0, spin: 0.018, pace: 2.6, cx: 0, cy: 0, R: 100, r0: 22, inner: 0.21, outer: 0.96, width: 0.46, breath: false, formedAt: 0, spentAt: 0, beatAt: 0, share: 0, mag: 0, magWant: 0, tune: -1, tuned: 0 }, o || {});
    f.open = new Float32Array(f.petals).fill(1);
    measure(f);
    if (f.heart) f.heart = Math.max(24, Math.min(f.heart, Math.floor((Math.PI * f.r0 * f.r0 * 0.88) / 32)));   // dense, but pollen never overpacks a small heart
    f.spacing = Math.max(8, Math.min(f.spacing, f.R / 24));             // small flowers: a little closer, never crowded
    outline(f);
    if (!f.perPetal) f.perPetal = Math.max(10, Math.min(60, Math.round(f.arc * f.R / f.spacing)));
    f.base = slots.length;
    const loops = f.R < 140 ? LOOPS.slice(0, 2) : LOOPS;                // under 140 px the innermost loop would close up into a line
    for (let k = 0; k < f.petals; k++) loops.forEach((c, l) => {
      const M = Math.max(4, Math.round(f.perPetal * c));
      for (let m = 0; m < M; m++) slots.push({ f, k, l, c, u: m / M + Math.random() * 0.02, n: 0, used: false });
    });
    f.nPetal = slots.length - f.base;
    for (let n = 0; n < f.heart; n++) slots.push({ f, k: -1, l: 0, c: 1, u: 0, n, used: false });
    const reopen = () => { for (let si = f.base; si < f.base + f.nPetal + f.heart; si++) slots[si].used = false; f.stolen = 0; f.stealCap = Math.round((f.nPetal + f.heart) * (f.breath ? 0.08 : 0.17)); };   // the hero borrows at most 8% of its petals from the field, so the field around it stays even
    reopen();
    const owners = new Int32Array(slots.length).fill(-1); owners.set(slotOwner); slotOwner = owners;
    flowers.push(f);
    return {
      f, spent: () => f.spentAt > 0,
      share: () => f.share,             // 0..1: how much of the flower is in its place
      whole: () => f.beatAt > 0,
      set(v) { if (!f.spentAt) Object.assign(f, v); },
      release(x, y, vx, vy) { if (!f.spentAt) spend(f, x, y, vx, vy); },
      magnet(on) { f.magWant = on ? 1 : 0; },
      beat() { f.beatAt = t; },
      // the return (hero, only while nothing moves): every place may fill once more, its own petals first
      regather(o2) { if (!f.spentAt) return; reopen(); Object.assign(f, { spentAt: 0, formedAt: 0, beatAt: 0, share: 0, strength: 0, active: 0, claimRate: Math.ceil((f.nPetal + f.heart) / 50) }, o2 || {}); },   // calm, and as long for a big flower as for a small one
    };
  }
  function measure(f) {
    const r = f.el.getBoundingClientRect(), cy = r.top + r.height / 2;
    f.dy = cy - f.cy;     // how far the flower itself moved: 0 while its section is pinned, whatever the page does
    f.cx = r.left + r.width / 2; f.cy = cy; f.R = Math.min(r.width, r.height) / 2; f.r0 = f.R * (f.heartRatio || 0.2); f.ps = Math.max(0.7, Math.min(1, f.R / 184));   // petal scale in a small flower; from 184 px on they are as large as the free ones
    f.onScreen = r.bottom > -f.R && r.top < H + f.R;
  }
  // The outline of one drawn petal (the same two curves as in the SVGs), resampled at equal arc length, so the
  // tiny petals sit evenly along it. Walking it by angle instead piled them up in a knot at every tip.
  // It starts and ends a little off the inner tip: 13 tips meeting at the heart would crowd into a dark ring.
  const OUT = 128;
  function outline(f) {
    const L = f.outer - f.inner, half = 4 * (Math.PI * (f.inner + f.outer) / 2 / f.petals) * f.width;   // units of R
    const pt = (q) => { const t = q <= 1 ? 0.12 + 0.88 * q : 1 - 0.88 * (q - 1), i = 1 - t; return [3 * i * i * t * 0.18 + 3 * i * t * t * 0.82 + t * t * t, (q <= 1 ? 1 : -1) * t * i]; };
    const n = 400, cum = [0], ps = [pt(0)];
    for (let k = 1; k <= n; k++) { const p = pt(2 * k / n), o = ps[k - 1]; ps.push(p); cum.push(cum[k - 1] + Math.hypot((p[0] - o[0]) * L, (p[1] - o[1]) * half)); }
    f.arc = cum[n]; f.sa = new Float32Array(OUT + 1); f.sc = new Float32Array(OUT + 1);
    for (let j = 0, k = 1; j <= OUT; j++) {
      const at = f.arc * j / OUT; while (k < n && cum[k] < at) k++;
      const m = (at - cum[k - 1]) / (cum[k] - cum[k - 1]);
      f.sa[j] = ps[k - 1][0] + (ps[k][0] - ps[k - 1][0]) * m; f.sc[j] = ps[k - 1][1] + (ps[k][1] - ps[k - 1][1]) * m;
    }
  }
  const openScale = (g) => 0.35 + 0.65 * g;                       // the same scale the drawn petals use (story.js)
  const bump = (x) => (x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0);   // one soft beat
  function target(s, out) {
    const f = s.f, bt = f.beatAt ? t - f.beatAt : -1;
    if (s.k < 0) {                      // phyllotaxis heart
      const n = s.n, rr = f.r0 * 0.94 * Math.sqrt((n + 0.5) / f.heart) * (1 + 0.12 * bump(bt / 0.6)), a = n * 2.39996 + f.rot * 0.6;
      out[0] = f.cx + Math.cos(a) * rr; out[1] = f.cy + Math.sin(a) * rr; out[2] = a; return;
    }
    const th = f.rot + (s.k / f.petals) * Math.PI * 2, mid = (f.inner + f.outer) / 2;
    const half = 4 * (Math.PI * f.R * mid / f.petals) * f.width;
    const u = (((s.u + t * 0.02 * ((s.k + s.l) % 2 ? 1 : -1)) % 1 + 1) % 1) * OUT, j = Math.min(OUT - 1, u | 0), m = u - j;
    const sa = 0.5 + (f.sa[j] + (f.sa[j + 1] - f.sa[j]) * m - 0.5) * s.c, sc = (f.sc[j] + (f.sc[j + 1] - f.sc[j]) * m) * s.c;   // an inner loop shrinks towards the middle of its petal
    const g = openScale(f.open[s.k]) * (1 + 0.045 * bump((bt - 0.1 - 0.35 * sa) / 0.7)) * (s.k === f.tune ? 1 + 0.06 * f.tuned : 1);
    const al = (f.R * f.inner + f.R * (f.outer - f.inner) * sa) * g, ac = half * sc * g;
    const c = Math.cos(th), sn = Math.sin(th);
    out[0] = f.cx + al * c - ac * sn; out[1] = f.cy + al * sn + ac * c;
    out[2] = th - Math.PI + sc * 1.4;  // long axis along its big petal, fanning a little at the sides
  }
  function recruit(f) {
    if (f.spentAt) return;                      // spent: its petals unravel in step(), nothing is recruited again
    let claims = 0;
    const near = (f.R * 1.1) ** 2;              // a place calls only petals within reach of itself: one from across the page came home seconds after the rest
    // hearts first when the hero returns: the crew gathers around the person, not the other way round
    for (let q = 0, n = f.nPetal + f.heart; q < n && claims < (f.claimRate || 40); q++) {
      const si = f.base + (q + f.nPetal) % n, s = slots[si];
      const want = f.strength > 0.04 && f.onScreen && (s.k < 0 ? f.active > 0 : s.k < f.active);
      const own = slotOwner[si];
      if (!want) {
        if (own >= 0) { if (f.breath) { spend(f, f.cx, f.cy, 0, 0); return; } f.wx = f.wy = 0; release(own, f); }   // hero scrolled away = letting go
        if (!f.breath) s.used = false;           // a story petal that closed (scrolling back) opens again with new dust
        continue;
      }
      if (own >= 0 || s.used || (lean && s.c < 1)) continue;          // a place is filled once: what the wind takes is not replaced
      const kind = s.k < 0 ? 2 : 0;   // petals are drawn by dust: a dotted hairline that flows
      target(s, tmp);
      let best = -1, bd = 1e12;
      for (let i = 0; i < N; i++) {
        if (SLOT[i] >= 0 || LIFE[i] > 0 || K[i] !== kind || (FADE[i] > 0 && !f.breath)) continue;
        if (FADE[i] <= 0 && f.stolen >= f.stealCap) continue;     // enough borrowed: only its own petals, still on their way out, come back
        const dx = X[i] - tmp[0], dy = Y[i] - tmp[1], d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) { if (bd > near) best = -1; else if (FADE[best] <= 0) f.stolen++; }
      if (best < 0) {   // nothing free nearby: a new petal drifts in from outside the flower, on its own side
        const a = Math.atan2(tmp[1] - f.cy, tmp[0] - f.cx) + (Math.random() - 0.5) * 1.5, rr = f.R * (s.k < 0 ? 0.4 + Math.random() * 0.6 : 1.15 + Math.random() * 0.6);
        best = add(kind, f.cx + Math.cos(a) * rr, f.cy + Math.sin(a) * rr);
      }
      if (best < 0) break;
      FADE[best] = 0; FREED[best] = t; SLOT[best] = si; slotOwner[si] = best; s.used = true; nSlot++; claims++;
    }
  }
  const outside = (i) => X[i] < -20 || X[i] > W + 20 || Y[i] < -20 || Y[i] > H + 20;
  // a released petal joins the field for good (no home); it leaves outward, some slowly and some far, so the flower
  // opens into the field instead of hanging there as a cloud
  function release(i, f) {
    const away = !f.breath && f.strength <= 0.04;   // the story's flower, scrolled out of its section: gone twice as fast, before the next heading is read
    // More marks than the field started with: the surplus thins out over 1.6-5 s. Each petal's odds are surplus / petals
    // still held, so the few that stay come from all over the flower; keeping the first ones to leave left a clump.
    if (Math.random() < (N - nFade - baseN) / Math.max(1, nSlot)) { FADE[i] = (1.6 + Math.random() * 3.4) * (away ? 0.5 : 1); nFade++; }
    const si = SLOT[i]; if (si >= 0) { slotOwner[si] = -1; nSlot--; } SLOT[i] = -1; LOOSE[i] = 0; FREED[i] = t;
    // A flower that lets go outside the window (scrolled past) is never seen leaving. Through the wrap its petals all came
    // in at the other edge at once, as a cloud in the shape of the flower. The surplus is dropped there (step), the few
    // the field keeps come up anywhere in the window, from nothing.
    if (outside(i)) { if (FADE[i] <= 0) { X[i] = Math.random() * W; Y[i] = Math.random() * H; VX[i] = VY[i] = AL[i] = LK[i] = FREED[i] = 0; } return; }
    // the whole flower opens into the field; one story petal that closes only falls away
    const dx = X[i] - f.cx, dy = Y[i] - f.cy, d = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.4;
    const out = f.breath || away ? (50 + Math.random() ** 1.2 * 270) * (away ? 2 : 1) : 30 + Math.random() ** 1.6 * 60;
    const carry = d / f.R * 0.5 + Math.random();   // the light ones go with the wind, the others mostly fall open
    VX[i] = VX[i] * 0.4 + Math.cos(a) * out + (f.wx || 0) * carry; VY[i] = VY[i] * 0.4 + Math.sin(a) * out + (f.wy || 0) * carry;
  }
  // the flower lets go: it unravels from the point that moved, and what moved carries its petals along
  function spend(f, x, y, vx, vy) {
    const wx = vx === undefined ? pvx : vx, wy = vy === undefined ? pvy : vy, w = Math.hypot(wx, wy), k = w ? Math.min(w * 0.16, 190) / w : 0;
    Object.assign(f, { spentAt: t, gx: x, gy: y, wx: wx * k, wy: wy * k, strength: 0, share: 0, beatAt: 0, gd: Math.max(0, Math.hypot(x - f.cx, y - f.cy) - f.R) });   // gd: a hand far away still lets the nearest petals go at once
  }
  const tmp = new Float32Array(3);

  /* Spatial hash for separation. */
  const CELL = 36; let gw = 1, gh = 1, head = new Int32Array(1), next = new Int32Array(MAX);   // cells cover the spreading reach
  const SPREAD = 36, SPREAD2 = SPREAD * SPREAD, SPREADK = 20;   // px, px/s^2 at contact
  function grid() {
    gw = Math.ceil((W + 40) / CELL) + 1; gh = Math.ceil((H + 40) / CELL) + 1;
    if (head.length !== gw * gh) head = new Int32Array(gw * gh);
    head.fill(-1);
    for (let i = 0; i < N; i++) {
      const cx = Math.min(gw - 1, Math.max(0, ((X[i] + 20) / CELL) | 0)), cy = Math.min(gh - 1, Math.max(0, ((Y[i] + 20) / CELL) | 0));
      const c = cy * gw + cx; next[i] = head[c]; head[c] = i;
    }
  }

  let ticks = 0;
  function step(dt) {
    t += dt;
    if (++ticks % 60 === 0) maskDirty = true;      // words that changed by themselves (the demo, a font that arrived)
    // scroll: the field is page space in part (near particles move with the page), and scrolling is wind
    const sy = scrollY, dy = sy - lastScroll; lastScroll = sy;
    scrollV += ((dy / dt) - scrollV) * 0.2;
    if (dy !== 0) maskDirty = true;
    nFade = 0; for (let i = 0; i < N; i++) if (FADE[i] > 0 || LIFE[i] > 0) nFade++;
    for (const f of flowers) {
      measure(f); f.rot += f.spin * dt;
      f.mag += (f.magWant - f.mag) * Math.min(1, dt * (f.magWant ? 0.9 : 7));     // the pull builds slowly and is gone at once
      f.tuned += ((f.tune >= 0 ? 1 : 0) - f.tuned) * Math.min(1, dt * 6);
      if (!f.formedAt && f.active >= f.petals && f.strength > 0.95) f.formedAt = t;
      recruit(f);
      if (!f.spentAt) {
        let home = 0, all = 0;
        for (let si = f.base; si < f.base + f.nPetal + f.heart; si++) { const o = slotOwner[si]; if (o >= 0 && LK[o] > 0.7) home++; if (o >= 0 || !lean || slots[si].c === 1) all++; }
        f.share = home / all;
        if (f.breath && !f.beatAt && f.formedAt && f.share > 0.96) f.beatAt = t;     // whole: the heart says yes, once
      }
    }

    const speed = Math.hypot(pvx, pvy);
    const reach = 70 + Math.min(speed, 3200) * 0.075;          // 70 px still, ~310 px at a fast sweep
    const gain = Math.min(1, speed / 900);
    pvx *= Math.pow(0.02, dt); pvy *= Math.pow(0.02, dt);      // the gust dies when the hand stops
    while (eddies.length && t - eddies[0].at > 2.6) eddies.shift();
    const lk = Math.min(1, dt * 5), kd = 0.75;                 // return to drift: e-fold ~1.3 s, so it keeps flowing
    for (let i = 0; i < N; i++) {
      const ph = PH[i];
      if (LIFE[i] > 0) { LIFE[i] -= dt; if (LIFE[i] <= 0) { remove(i); i--; continue; } }
      if (FADE[i] > 0) { FADE[i] -= dt; if (FADE[i] <= 0) { remove(i); i--; continue; } }
      if (SLOT[i] < 0) {
        // drift: the curl of a slowly moving stream function, periodic over exactly the wrap domain (W+40 x H+40).
        // A curl field has no sinks, and periodic means no seam at the edges, so marks swirl in every direction
        // without collecting anywhere (the old angle field, and a non-periodic curl with wrap, both clumped in 30 s).
        const kx = FK * X[i], ly = FL * Y[i];
        const s1x = Math.sin(kx + t * 0.11), c1x = Math.cos(kx + t * 0.11), s1y = Math.sin(ly - t * 0.09), c1y = Math.cos(ly - t * 0.09);
        const s2 = Math.sin(kx + ly + t * 0.05), c3 = Math.cos(2 * kx - ly + t * 0.07);
        const ux = FL * (s1x * c1y - 0.6 * s2 - 0.5 * c3);                    //  d(psi)/dy
        const uy = -FK * (c1x * s1y - 0.6 * s2 + 1.0 * c3);                   // -d(psi)/dx
        const sp = cfg.drift * (K[i] === 0 ? 9 : K[i] === 1 ? 13 : 7) / FN;
        const tx = ux * sp + Math.cos(ph + t * 0.3) * 2, ty = uy * sp + Math.sin(ph + t * 0.3) * 2;
        // air: a fast petal is slowed first, a slow one floats on for a while before the flow takes it over
        const v = Math.hypot(VX[i], VY[i]), kdi = FREED[i] > 0 ? Math.min(kd, 0.16 + (t - FREED[i]) / 10) + clamp((v - 90) / 260) * 0.55 : kd;
        VX[i] += (tx - VX[i]) * kdi * dt; VY[i] += (ty - VY[i]) * kdi * dt;
        for (const e of eddies) {
          const dx = X[i] - e.x, dy2 = Y[i] - e.y, q2 = (dx * dx + dy2 * dy2) / (e.r * e.r);
          if (q2 >= 1 || q2 === 0) continue;
          const q = Math.sqrt(q2), prof = 4 * q * (1 - q), vt = e.s * Math.exp((e.at - t) / 0.8) * prof, d = q * e.r, b = Math.min(1, dt * 6) * prof;
          VX[i] += (-dy2 / d * vt - VX[i]) * b * Math.min(1, Math.abs(vt) / 30); VY[i] += (dx / d * vt - VY[i]) * b * Math.min(1, Math.abs(vt) / 30);
        }
      }
      // scroll: a free petal moves partly with the page (near ones most) and feels its wind; a settled one moves with
      // its flower, which stands still while it is pinned
      const hold = SLOT[i] >= 0 ? LK[i] : 0;
      Y[i] -= dy * (K[i] === 1 ? 0.55 : K[i] === 2 ? 0.4 : 0.28) * (1 - hold);
      if (hold) Y[i] += slots[SLOT[i]].f.dy * hold;
      if (Math.abs(scrollV) > 30) VY[i] += -scrollV * 0.018 * dt * (0.5 + Math.sin(ph) * 0.5) * (1 - hold);
      // wind
      if (pActive && speed > 20) {
        const dx = X[i] - px, dy2 = Y[i] - py, d2 = dx * dx + dy2 * dy2;
        if (d2 < reach * reach) {
          const d = Math.sqrt(d2) || 1, fall = (1 - d / reach) * (1 - d / reach);
          const m = K[i] === 1 ? 1 : K[i] === 0 ? 0.85 : 0.6;
          const blend = Math.min(1, dt * 9) * fall * m;
          if (SLOT[i] >= 0) {
            const sf = slots[SLOT[i]].f, hit = Math.min(1, fall * 2.2 * gain) * (slots[SLOT[i]].k < 0 ? 0.6 : 1);
            LOOSE[i] = Math.max(LOOSE[i], hit);
            if (sf.breath && !sf.spentAt && sf.formedAt && t - sf.formedAt > 0.6 && hit > 0.45) spend(sf, px, py);
          }
          VX[i] += (pvx * 0.85 - VX[i]) * blend + (dx / d) * speed * 0.22 * fall * dt * 6 * gain;
          VY[i] += (pvy * 0.85 - VY[i]) * blend + (dy2 / d) * speed * 0.22 * fall * dt * 6 * gain;
        }
      }
      const si = SLOT[i];
      let free = si < 0;
      if (!free) {
        const s = slots[si], f = s.f;
        if (f.spentAt) {                 // unravel: each petal lets go when the wave from the gust point reaches it
          const d = Math.hypot(X[i] - f.gx, Y[i] - f.gy) - f.gd;
          if (t - f.spentAt > d / 520 + (ph % 1) * 0.22) { release(i, f); free = true; }
        } else if (!f.breath && LOOSE[i] > 0.45) { f.wx = f.wy = 0; release(i, f); free = true; }   // a story petal blown off stays off
      }
      if (!free) {
        const s = slots[si], f = s.f;
        target(s, tmp);
        LOOSE[i] = Math.max(0, LOOSE[i] - dt * 1.5);
        const dx = tmp[0] - X[i], dy2 = tmp[1] - Y[i], d = Math.hypot(dx, dy2);
        if (d > CAP && !f.spentAt) {     // drawn in: slow far out, quicker as it nears, on a curve around the heart; after 2 s the pull grows, so no place stays empty
          const v = (34 + 5600 / (d + 34)) * f.pace * clamp(f.strength) * (0.8 + (ph % 1) * 0.4) * (1 + 1.5 * clamp((t - FREED[i] - 2) / 2)), sw = 0.5 * Math.min(1, d / f.R), nn = Math.hypot(1, sw) * d, b = Math.min(1, dt * (1.4 + f.pace));
          VX[i] += ((dx - dy2 * sw) / nn * v - VX[i]) * b; VY[i] += ((dy2 + dx * sw) / nn * v - VY[i]) * b;
        } else {                         // home: a soft spring to a moving point; wind beats it, then it pulls back
          const k = (s.k < 0 ? 40 : 32) * (f.spentAt ? 1 : clamp(f.strength)) * (1 - LOOSE[i] * 0.8), c = 2 * Math.sqrt(k) * 0.72;
          VX[i] += (dx * k - VX[i] * c) * dt; VY[i] += (dy2 * k - VY[i] * c) * dt;
        }
        LK[i] += ((d > CAP ? 0.15 : 1 - 0.6 * clamp((d - 8) / (CAP - 8))) - LK[i]) * lk;
        turn(i, tmp[2], Math.min(1, dt * (d > CAP ? 2.2 : 6)));
        RO[i] += Math.sin(-2 * RO[i]) * Math.min(0.5, dt * 2.5);      // lies flat (the nearest half turn) as it settles
      } else {
        LK[i] += (0 - LK[i]) * lk;
        if (K[i] !== 2) {
          // a free petal turns and tumbles slowly on its own; the wind spins it faster, then it calms
          const v = Math.hypot(VX[i], VY[i]), sgn = Math.sign(SPN[i]);
          let held = 0;                  // a magnet that is on: the petals around it turn to face the heart
          for (const f of flowers) {
            if (f.mag < 0.02) continue;
            const dx = f.cx - X[i], dy2 = f.cy - Y[i], m = f.mag * clamp(1.7 - Math.hypot(dx, dy2) / (f.R * 1.9));
            if (m > held) { held = m; turn(i, Math.atan2(dy2, dx) - Math.PI, Math.min(1, dt * 2 * m)); }
          }
          A[i] += (1 - held) * (SPN[i] + sgn * Math.min(6, Math.max(0, v - 20) * 0.03) + Math.sin(t * 1.3 + ph) * 0.25) * dt;
          RO[i] += (1 - held * 0.6) * sgn * (0.5 + Math.abs(SPN[i]) * 0.6 + Math.min(7, Math.max(0, v - 15) * 0.045)) * dt;
        }
      }
      X[i] += VX[i] * dt; Y[i] += VY[i] * dt;
      // wrap: free particles leave one edge and come back on the other; one that is already on its way out stays out
      if (free) {
        if ((FADE[i] > 0 || LIFE[i] > 0) && outside(i)) { remove(i); i--; continue; }
        if (X[i] < -20) X[i] += W + 40; else if (X[i] > W + 20) X[i] -= W + 40;
        if (Y[i] < -20) Y[i] += H + 40; else if (Y[i] > H + 20) Y[i] -= H + 40;
      }
    }
    // separation: no two free marks overlap; overlap pushes positions apart and passes momentum along
    grid();
    for (let i = 0; i < N; i++) {
      const cx = Math.min(gw - 1, Math.max(0, ((X[i] + 20) / CELL) | 0)), cy = Math.min(gh - 1, Math.max(0, ((Y[i] + 20) / CELL) | 0));
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const gx = cx + ox, gy = cy + oy; if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) continue;
        for (let j = head[gy * gw + gx]; j >= 0; j = next[j]) {
          if (j <= i) continue;
          const dx = X[j] - X[i], dy3 = Y[j] - Y[i], rs = R[i] + R[j], d2 = dx * dx + dy3 * dy3;
          if (d2 === 0 || d2 >= SPREAD2) continue;
          if (SLOT[i] < 0 && SLOT[j] < 0) {   // spreading: a weak push between free marks within 36 px, so a clump relaxes to an even field
            const d = Math.sqrt(d2), f = SPREADK * (1 - d / SPREAD) * dt / d;
            VX[i] -= dx * f; VY[i] -= dy3 * f; VX[j] += dx * f; VY[j] += dy3 * f;
          }
          if (d2 >= rs * rs || (SLOT[i] >= 0 && SLOT[j] >= 0)) continue;   // places in a flower are spaced already; pushing there jammed the heart into a ring
          const d = Math.sqrt(d2), nx = dx / d, ny = dy3 / d, ov = (rs - d) * 0.5;
          X[i] -= nx * ov; Y[i] -= ny * ov; X[j] += nx * ov; Y[j] += ny * ov;
          const rv = (VX[j] - VX[i]) * nx + (VY[j] - VY[i]) * ny;
          if (rv < 0) { const im = rv * 0.5; VX[i] += nx * im; VY[i] += ny * im; VX[j] -= nx * im; VY[j] -= ny * im; }
        }
      }
    }
  }
  // turn a petal towards an axis by the shorter way (a petal has no front or back at this size: half a turn is the same)
  function turn(i, to, k) { const da = Math.sin(2 * (to - A[i])) / 2; A[i] += (Math.cos(2 * (to - A[i])) < 0 ? Math.sign(da || 1) * 0.5 : da) * k * 1.5; }

  const PET = new Path2D('M0 -0.5 C0.5 -0.36 0.5 0.3 0 0.5 C-0.5 0.3 -0.5 -0.36 0 -0.5 Z');   // the one petal, plump enough to read as a petal at 4 px; long axis = y
  function draw(dt) {
    if (maskDirty) textMask();
    ctx.clearRect(0, 0, W, H);
    const al = cfg.alpha, ka = dt ? Math.min(1, dt * 4.5) : 1;      // no dt: a still frame, at full strength
    // petals, tiny (kind 0) and small (kind 1): the one petal shape, filled, soft. In a flower they lie along its loop.
    ctx.fillStyle = cfg.petal;
    for (let i = 0; i < N; i++) {
      if (K[i] === 2) continue;
      const lk = LK[i];
      let want = (K[i] === 0 ? cfg.dustAlpha : cfg.petalAlpha) * (1 - lk) * (masked(X[i], Y[i]) ? 0.25 : 1) + cfg.flowerAlpha * lk;
      if (LIFE[i] > 0) want = Math.min(1, LIFE[i] / 0.8) * 0.9;
      if (FADE[i] > 0) want *= Math.min(1, FADE[i] / 1.8);
      AL[i] += (want - AL[i]) * ka;
      if (AL[i] < 0.01) continue;
      ctx.globalAlpha = AL[i] * al;
      const s = SLOT[i] >= 0 ? S[i] * (1 + (slots[SLOT[i]].f.ps - 1) * lk) : S[i];
      const w = s * cfg.petalWidth * (1 - 0.5 * cfg.flutter * (1 - Math.abs(Math.cos(RO[i])))), c = Math.cos(A[i] + 1.5708), n = Math.sin(A[i] + 1.5708);
      ctx.setTransform(DPR * c * w, DPR * n * w, -DPR * n * s, DPR * c * s, X[i] * DPR, Y[i] * DPR);
      ctx.fill(PET);
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // pollen
    ctx.fillStyle = cfg.pollen;
    for (let i = 0; i < N; i++) {
      if (K[i] !== 2) continue;
      const lk = LK[i];
      let want = 0.75 * (1 - lk) * (masked(X[i], Y[i]) ? 0.3 : 1) * (1 - cfg.twinkle * (0.5 + 0.5 * Math.sin(t * 0.8 + PH[i]))) + lk;
      if (LIFE[i] > 0) want *= Math.min(1, LIFE[i] / 2);
      if (FADE[i] > 0) want *= Math.min(1, FADE[i] / 1.8);
      AL[i] += (want - AL[i]) * ka;
      ctx.globalAlpha = AL[i] * al;
      ctx.beginPath(); ctx.arc(X[i], Y[i], S[i] * (1 + 0.75 * lk), 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let budget = 0, slow = 0;
  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - (last || now)) / 1000 || 1 / 60));
    last = now;
    step(dt); draw(dt);
    // frame budget: thin the field before dropping frames; slow for 2 s on end, and the flowers' inner loops go too, for good
    budget = budget * 0.95 + dt * 0.05;
    slow = budget > 1 / 40 ? slow + dt : 0; if (slow > 2) lean = true;
    if (budget > 1 / 40 && N > 260) { for (let n = 0; n < 6; n++) { const i = (Math.random() * N) | 0; if (SLOT[i] < 0 || (lean && slots[SLOT[i]].c < 1)) remove(i); } }
    raf = requestAnimationFrame(frame);
  }
  let raf = 0;

  size();
  addEventListener('resize', () => { size(); if (reduce) draw(0); });
  if (reduce) {   // one still frame; marks keep to the page: they move only as far as the page itself is scrolled
    let ly = scrollY;
    addEventListener('scroll', () => { const d = scrollY - ly; ly = scrollY; for (let i = 0; i < N; i++) { Y[i] -= d; if (Y[i] < -20) Y[i] += H + 40; else if (Y[i] > H + 20) Y[i] -= H + 40; } maskDirty = true; draw(0); }, { passive: true });
    requestAnimationFrame(() => draw(0));
  } else {
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) { last = 0; raf = requestAnimationFrame(frame); } });
  }

  window.daisyField = {
    flower: (id, el, o) => flower(id, el, o),
    burst(x, y, n) {
      if (reduce) return;
      for (let k = 0; k < (n || 8); k++) {
        const i = add(1, x, y); if (i < 0) return;
        const a = (k / (n || 8)) * Math.PI * 2 + Math.random() * 0.3, s = 160 + Math.random() * 120;
        VX[i] = Math.cos(a) * s; VY[i] = Math.sin(a) * s; A[i] = a - Math.PI; AL[i] = 0.9; LIFE[i] = 2.6 + Math.random();
      }
    },
    reduce,
    count: () => N,
    points: () => { const o = []; for (let i = 0; i < N; i++) if (SLOT[i] < 0 && LIFE[i] <= 0) o.push([X[i], Y[i], AL[i], FADE[i]]); return o; },   // every free mark with its drawn alpha, fading ones included (for measuring evenness)
  };
})();
