// R1-R8: the dust field's behaviours that do not depend on how far it pushes (D1-D12 in dust.spec.mjs hold the motion
// floors). Pixels are read from real screenshots at 1280x800. R2 legibility: a dust dash changed if >= 8 px of its box
// differ by > 12 levels (the marks are pale); the zone is the push window, within 200 px of the path.
// Changed against the ripple version: R2 (was the ring band at 284 px/s), R3 (settle is 9 s, not 5 s),
// R5 (was the ripple's radius), R8 (the levelled dash is 22 px long, was 24 px: the ratio is read against the
// dust's short marks). R1, R4, R6, R7 are unchanged.
export default async function ({ base, browser, check, open, assert }) {
  const V = 284;
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  const COUNT_RAF = `(() => { const raf = window.requestAnimationFrame.bind(window); window.__raf = 0; window.requestAnimationFrame = (cb) => { window.__raf++; return raf(cb); }; })();`;
  const THROTTLE30 = `(() => { const raf = window.requestAnimationFrame.bind(window); let last = 0; window.requestAnimationFrame = (cb) => raf(function tick(t) { if (t - last < 32) { raf(tick); return; } last = t; cb(t); }); })();`;

  // Pixel analysis in a throwaway page (PNG decode, no dependencies).
  let lab; const labPage = async () => lab || (lab = await (await browser.newContext()).newPage());
  const ana = async (args) => (await labPage()).evaluate(async ({ rest, after, text, calm, rules, P, t, region, circle, V, th = 200, lv = 40, win }) => {
    const load = async (b) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, img.width, img.height).data; const L = new Uint8Array(img.width * img.height);
      for (let i = 0; i < L.length; i++) L[i] = Math.round(0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]);
      return { L, W: img.width, H: img.height };
    };
    const inside = (x, y, rs, pad) => rs.some((r) => r[0] - pad <= x && x < r[2] + pad && r[1] - pad <= y && y < r[3] + pad);
    const dashes = (A, excl) => {
      const { L, W, H } = A; const seen = new Uint8Array(W * H); const out = []; const st = new Int32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (seen[y * W + x] || L[y * W + x] >= th) continue;
        let sp = 0; st[sp++] = y * W + x; seen[y * W + x] = 1; let n = 0, sx = 0, sy = 0, x0 = x, y0 = y, x1 = x, y1 = y;
        while (sp) {
          const k = st[--sp], a = k % W, b = (k / W) | 0; n++; sx += a; sy += b; if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = a + dx, d = b + dy; if (c >= 0 && c < W && d >= 0 && d < H && !seen[d * W + c] && L[d * W + c] < th) { seen[d * W + c] = 1; st[sp++] = d * W + c; } }
        }
        const bx = [x0, y0, x1 + 1, y1 + 1];
        if (n < 6 || bx[2] - bx[0] > 60 || bx[3] - bx[1] > 40) continue;
        if (inside(sx / n, sy / n, excl, 6)) continue;
        out.push({ cx: sx / n, cy: sy / n, bx, h: bx[3] - bx[1], w: bx[2] - bx[0] });
      }
      return out;
    };
    const segdist = (x, y) => { let best = 1e9; for (let i = 0; i + 1 < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[i + 1]; const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const u = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0; best = Math.min(best, Math.hypot(x - ax - u * dx, y - ay - u * dy)); } return best; };
    const A = await load(rest); const out = {};
    if (region) { // dashes of one image inside a region (R8): their box heights
      const D = dashes(A, calm.concat(text)).filter((d) => d.cx >= region[0] && d.cx < region[2] && d.cy >= region[1] && d.cy < region[3]);
      return { heights: D.map((d) => d.h).sort((a, b) => a - b), widths: D.map((d) => d.w).sort((a, b) => a - b) };
    }
    const B = await load(after); const { W, H } = A;
    if (circle) { let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.hypot(x - circle[0], y - circle[1]) > circle[2] && Math.abs(B.L[y * W + x] - A.L[y * W + x]) > lv) n++; return { outside: n }; }
    const D = dashes(A, calm.concat(text)); const bands = {}; out.changed = [];
    for (const d of D) {
      let ch = 0;
      for (let y = Math.max(0, d.bx[1] - 3); y < Math.min(H, d.bx[3] + 3); y++) for (let x = Math.max(0, d.bx[0] - 3); x < Math.min(W, d.bx[2] + 3); x++) if (Math.abs(B.L[y * W + x] - A.L[y * W + x]) > lv) ch++;
      const k = Math.floor(segdist(d.cx, d.cy) / 100); const b = bands[k] || (bands[k] = [0, 0]); b[1]++; if (ch >= 8) b[0]++;
      out.changed.push({ cy: d.cy, c: ch >= 8 });
    }
    const lo = win ? win[0] : V * t - 100, hi = win ? win[1] : V * t + 100; let c = 0, n = 0;
    for (const [k, [cc, nn]] of Object.entries(bands)) { const mid = k * 100 + 50; if (lo <= mid && mid <= hi) { c += cc; n += nn; } }
    out.share = n ? c / n : null; out.nBand = n; out.dashes = D.length;
    const cnt = (rs, th) => { let s = 0; for (const r of rs) for (let y = Math.max(0, r[1] | 0); y < Math.min(H, r[3] | 0); y++) for (let x = Math.max(0, r[0] | 0); x < Math.min(W, r[2] | 0); x++) if (Math.abs(B.L[y * W + x] - A.L[y * W + x]) > th) s++; return s; };
    out.textPx = cnt(text, 24); out.rulePx = rules.map((r) => cnt([[r[0], r[1] - 10, r[2], r[3] + 10]], 40));
    return out;
  }, { ...args, V });
  const b64 = (b) => b.toString('base64');

  const geom = (page) => page.evaluate(() => {
    const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
    const text = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || el.closest('script,style,.skip,canvas')) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      // text clipped out of view by an overflow ancestor (odometer digit strips) is never painted
      const rc = el.getBoundingClientRect(); let clipped = false;
      for (let a = el.parentElement; a && a !== document.body && !clipped; a = a.parentElement) { if (getComputedStyle(a).overflow === 'visible') continue; const c = a.getBoundingClientRect(); clipped = rc.bottom <= c.top || rc.top >= c.bottom || rc.right <= c.left || rc.left >= c.right; }
      if (clipped) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) { const h = q.bottom - q.top, y0 = q.top + 0.2 * h, y1 = q.bottom - 0.15 * h; if (y1 > 0 && y0 < innerHeight && q.right > q.left) text.push([q.left, y0, q.right, y1].map(Math.round)); }
    }
    const wrap = document.querySelector('.wrap'); const wr = wrap ? wrap.getBoundingClientRect() : { left: 80, right: innerWidth - 80 };
    return { text, calm: [...document.querySelectorAll('.calm')].map(R), rules: [...document.querySelectorAll('[data-seam] .rule')].map(R).filter((r) => r[3] > 0 && r[1] < innerHeight),
      hero: document.querySelector('section.hero') ? R(document.querySelector('section.hero')) : null, colL: wr.left, colR: wr.right };
  });

  // One live stroke, then frames after the hand stops. Memoised per kind so the checks share a run.
  const runs = {};
  const stroke = (kind) => runs[kind] || (runs[kind] = (async () => {
    const { page, context } = await open(null, { viewport: { width: 1280, height: 800 } });
    await page.addInitScript(COUNT_RAF);
    await page.goto(base + '/', { waitUntil: 'load' }); await sl(1800);
    const w = 1280, h = 800; let g = await geom(page); const mL = Math.max(24, g.colL / 2), mR = g.colR + (w - g.colR) / 2;
    const hs = g.rules.find((r) => r[1] > 0 && r[1] < h - 40); const sy = hs ? hs[1] : h * 0.6;
    const P = kind === 'slow' ? [[mL, h * 0.15], [w * 0.5, h * 0.7]] : [[mL, h * 0.22], [w * 0.42, sy + 24], [mR, h * 0.3]]; const ms = kind === 'slow' ? 3000 : 1100;
    const segs = P.length - 1, n = Math.max(8, Math.round(ms / 25));
    await page.mouse.move(P[0][0] - 3, P[0][1]); await sl(40); const t0 = Date.now();
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * segs, k = Math.min(segs - 1, Math.floor(u)), f = u - k;
      await page.mouse.move(P[k][0] + (P[k + 1][0] - P[k][0]) * f, P[k][1] + (P[k + 1][1] - P[k][1]) * f);
      const due = t0 + ((i + 1) / n) * ms - Date.now(); if (due > 0) await sl(due);
    }
    const tEnd = Date.now(); const frames = [];
    for (const at of [600, 1200]) { const wait = at - (Date.now() - tEnd); if (wait > 0) await sl(wait); const real = Date.now() - tEnd; frames.push({ real, png: await page.screenshot() }); }
    await sl(Math.max(0, 10000 - (Date.now() - tEnd))); const r6 = await page.evaluate(() => window.__raf);
    await sl(1000); const r7 = await page.evaluate(() => window.__raf);
    await sl(1000); const rest = await page.screenshot(); // hover-matched rest: the pointer has not moved
    const errs = page.errors; await context.close();
    return { P, frames, rest, g, raf: r7 - r6, errs };
  })());
  const measure = async (kind, opts = {}) => {
    const s = await stroke(kind);
    return Promise.all(s.frames.map((f) => ana({ rest: b64(s.rest), after: b64(f.png), text: s.g.text, calm: s.g.calm, rules: s.g.rules, P: s.P, t: f.real / 1000, ...opts })));
  };

  await check('R1 field canvas uses WebGL2', async () => {
    const { page, context } = await open('/'); await page.waitForTimeout(1500);
    const r = await page.evaluate(() => { const c = document.querySelector('canvas'); return c ? !!c.getContext('webgl2') : null; });
    await context.close(); assert(r !== null, 'no canvas mounted'); assert(r === true, 'the canvas has no WebGL2 context');
  });
  await check('R1 lines move in the hero background and on section rules after a stroke; text boxes do not', async () => {
    const m = await measure('A'); const s = await stroke('A'); const hero = s.g.hero; assert(hero, 'no section.hero');
    const heroMoved = Math.max(...m.map((x) => x.changed.filter((d) => d.c && d.cy >= hero[1] && d.cy < Math.min(hero[3], 800)).length));
    assert(heroMoved >= 8, `hero background: ${heroMoved} dashes changed (need >= 8); dashes found ${m[0].dashes}`);
    const ruleMoved = Math.max(...m.flatMap((x) => x.rulePx)); assert(ruleMoved >= 30, `section rules: ${ruleMoved} px changed in the rule bands (need >= 30)`);
    assert(m.every((x) => x.textPx === 0), `text boxes changed: ${m.map((x) => x.textPx)} px`);
  });
  for (const [kind, label] of [['slow', 'slow (230 px/s)'], ['A', 'normal']]) await check(`R2 legibility >= 0.5 at +0.6 s and +1.2 s, ${label} stroke: the dust within 200 px of the path has moved`, async () => {
    const m = await measure(kind, { th: 232, lv: 12, win: [0, 200] }); const s = await stroke(kind);
    m.forEach((x, i) => assert(x.share !== null && x.share >= 0.5, `at +${(s.frames[i].real / 1000).toFixed(2)} s moved share ${x.share} (${x.nBand} dashes within 200 px of the path, ${x.dashes} found)`));
  });
  await check('R3 settle: no rAF frames requested after 10 s of no input (the dust sleeps at 9 s)', async () => {
    const s = await stroke('A'); assert(s.raf === 0, `${s.raf} animation frames requested between 10 s and 11 s`);
  });
  await check('R4 rAF throttled to 30 Hz keeps the canvas mounted 5 s', async () => {
    const { page, context } = await open(null); await page.addInitScript(THROTTLE30); await page.goto(base + '/', { waitUntil: 'load' }); await page.waitForTimeout(1500);
    const n = () => page.evaluate(() => document.querySelectorAll('canvas').length); assert(await n() >= 1, 'no canvas mounted at 30 Hz');
    for (let i = 0; i < 40; i++) { await page.mouse.move(100 + i * 20, 300 + (i % 5) * 8); await page.waitForTimeout(25); }
    await page.waitForTimeout(5000); const c = await n(); await context.close(); assert(c >= 1, 'canvas unmounted within 5 s at 30 Hz');
  });
  await check('R5 scroll 500 px with the pointer resting, then a 4 px move: pixels change only near the pointer (12 levels: the dust is pale)', async () => {
    const { page, context } = await open('/'); await page.mouse.move(640, 300); await page.waitForTimeout(6500);
    await page.mouse.wheel(0, 500); await page.waitForTimeout(6000); const a = await page.screenshot();
    await page.mouse.move(644, 300); await page.waitForTimeout(300); const b = await page.screenshot(); await context.close();
    // spec bound: a creeping hand's push window is 2.0 brush radii (130 px), plus the move and one cell; no ring travels on
    const rad = 130 + 4 + 26;
    const r = await ana({ rest: b64(a), after: b64(b), text: [], calm: [], rules: [], P: [], t: 0, circle: [644, 300, rad], lv: 12 });
    assert(r.outside === 0, `${r.outside} px changed more than ${rad} px from the pointer`);
  });
  await check('R6 a section rule wheeled into view draws without pointer movement within 3 s', async () => {
    const { page, context } = await open('/'); await page.waitForTimeout(1500);
    const y = await page.evaluate(() => { const r = [...document.querySelectorAll('[data-seam] .rule')].map((e) => e.getBoundingClientRect().top + scrollY).find((t) => t > innerHeight * 1.2); return r ?? null; });
    assert(y !== null, 'no section rule below the first screen');
    await page.mouse.wheel(0, Math.round(y - 480)); await page.waitForTimeout(3000);
    const r = await page.evaluate(() => { const e = [...document.querySelectorAll('[data-seam] .rule')].find((x) => { const b = x.getBoundingClientRect(); return b.top > 100 && b.top < innerHeight; }); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; });
    const png = await page.screenshot(); await context.close(); assert(r, 'no rule in view after the scroll');
    const cov = await (await labPage()).evaluate(async ([b, r]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b; await img.decode(); const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0); const x0 = Math.ceil(r[0]), x1 = Math.floor(r[2]); const d = g.getImageData(x0, Math.max(0, Math.floor(r[1]) - 3), x1 - x0, 8 + Math.ceil(r[3] - r[1])).data;
      const w = x1 - x0, hh = d.length / 4 / w; let ink = 0; for (let x = 0; x < w; x++) { for (let y = 0; y < hh; y++) { const i = 4 * (y * w + x); if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 160) { ink++; break; } } } return ink / w;
    }, [b64(png), r]);
    assert(cov >= 0.9, `rule drawn over ${(cov * 100).toFixed(0)}% of its width (need >= 90%)`);
  });
  for (const [label, o, vp] of [['reduced motion', { reducedMotion: 'reduce' }, { width: 1280, height: 800 }], ['touch', { hasTouch: true, isMobile: true }, { width: 390, height: 844 }]]) await check(`R7 ${label}: no canvas, CSS rest`, async () => {
    const { page, context } = await open('/', { viewport: vp, ...o }); await page.waitForTimeout(1800);
    const r = await page.evaluate(() => ({ canvas: document.querySelectorAll('canvas').length, gl: document.documentElement.classList.contains('field-gl'), pending: document.querySelectorAll('[data-seam="pending"]').length, rules: [...document.querySelectorAll('[data-seam] .rule')].filter((e) => getComputedStyle(e).visibility !== 'hidden').length }));
    const errs = page.errors; await context.close();
    assert(r.canvas === 0 && !r.gl, `${r.canvas} canvas, field-gl ${r.gl}`); assert(r.pending === 0 && r.rules > 0, `CSS rest: ${r.pending} pending seams, ${r.rules} visible rules`); assert(!errs.length, errs.join(' | '));
  });
  await check('R8 data-field-level rows on home level their hatch on hover', async () => {
    const { page, context } = await open('/'); await page.waitForTimeout(1200);
    const rows = page.locator('#services [data-field-level]'); assert(await rows.count() >= 4, `${await rows.count()} [data-field-level] rows in #services (need 4)`);
    await rows.first().scrollIntoViewIfNeeded(); await page.mouse.move(5, 5); await page.waitForTimeout(1500);
    const rect = await rows.first().evaluate((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; });
    const g = await geom(page); const rest = await page.screenshot();
    await page.mouse.move(rect[0] + 60, (rect[1] + rect[3]) / 2, { steps: 4 }); await page.waitForTimeout(1500);
    const lvl = await rows.first().getAttribute('data-field-level'); const hov = await page.screenshot();
    await page.mouse.move(5, 5); await page.waitForTimeout(400); const back = await rows.first().getAttribute('data-field-level'); await context.close();
    assert(lvl === '1', `data-field-level is "${lvl}" while hovered`); assert(back === '0', `data-field-level is "${back}" after leaving`);
    const med = (a) => a[Math.floor(a.length / 2)]; const args = { text: g.text, calm: g.calm, rules: [], P: [], t: 0, region: rect, th: 225 }; // the rest hatch is pale; 225 finds it
    const r0 = (await ana({ ...args, rest: b64(rest) })).widths, r1 = (await ana({ ...args, rest: b64(hov) })).widths;
    assert(r0.length >= 3 && r1.length >= 3, `dashes found in the row: ${r0.length} at rest, ${r1.length} hovered`);
    assert(med(r1) >= 16 && med(r1) >= 3 * med(r0), `hatch not level: median dash width ${med(r0)} px at rest, ${med(r1)} px hovered (need 22 px dashes: >= 16 px and 3x the dust)`);
  });
}
