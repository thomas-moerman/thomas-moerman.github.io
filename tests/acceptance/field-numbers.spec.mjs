// A5 side field, A6 numbers, A9 reduced motion / no JS.
const FINAL = ['1.5', '180', '2,500']; // the three results, strongest first; the "years" unit never rolls

// Displayed value of every result figure, as a visitor reads it. Digit-roll columns (.r-col) are decoded
// from the strip position; otherwise the text is read. Runs inside the page.
const READ = `(() => {
  const figs = [...document.querySelectorAll('figure.stat, [data-figure]')];
  return figs.map((f) => {
    const cols = [...f.querySelectorAll('.r-col')];
    if (cols.length) {
      const roll = cols[0].parentElement; let s = '';
      for (const n of roll.children) {
        if (n.classList.contains('vh')) continue;
        if (n.classList.contains('r-col')) { const st = n.firstElementChild; s += Math.max(0, Math.min(9, Math.round((n.getBoundingClientRect().top - st.getBoundingClientRect().top) / n.getBoundingClientRect().height))); }
        else s += n.textContent;
      }
      return s;
    }
    const n = f.querySelector('.n'); const m = n && n.textContent.match(/\\d[\\d.,]*\\d|\\d/); return m ? m[0] : null;
  });
})()`;
const SAMPLER = `(() => { window.__s = []; const tick = () => { try { window.__s.push(${READ}); } catch (e) {} requestAnimationFrame(tick); };
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(tick)); })();`;

const num = (v) => (v == null ? null : parseInt(v.replace(/\D/g, ''), 10));
const monotone = (samples) => {
  const n = samples.reduce((m, s) => Math.max(m, s.length), 0); const bad = [];
  for (let i = 0; i < n; i++) {
    let hi = -1;
    for (const s of samples) { const v = num(s[i]); if (v == null) continue; if (v < hi) { bad.push(`figure ${i}: ${v} after ${hi}`); break; } hi = Math.max(hi, v); }
  }
  return bad;
};

export default async function ({ browser, check, open, assert, base }) {
  // A5 ---------------------------------------------------------------
  // Luminance std-dev of each full-height gutter strip, computed in a throwaway page (no dependencies).
  const gutterStd = async (buf, strips) => {
    const c = await browser.newContext(); const p = await c.newPage();
    const r = await p.evaluate(async ([b64, strips]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
      const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
      return strips.map(([x0, x1]) => {
        const d = g.getImageData(x0, 0, x1 - x0, img.height).data; const v = [];
        for (let i = 0; i < d.length; i += 4) v.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]);
        const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length);
      });
    }, [buf.toString('base64'), strips]);
    await c.close(); return r;
  };
  for (const p of ['/', '/security/']) for (const [w, h] of [[1920, 1080], [2560, 1284]]) await check(`A5 field covers both gutters ${p} ${w}x${h} at top, middle, bottom`, async () => {
    const { page, context } = await open(p, { viewport: { width: w, height: h } });
    await page.waitForTimeout(800);
    const info = await page.evaluate(() => {
      const els = [...document.querySelectorAll('canvas, [data-field], .field')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, pos: getComputedStyle(e).position, h: r.height }; });
      return { els, doc: document.documentElement.scrollHeight, vw: innerWidth };
    });
    assert(info.els.length, 'no field element (canvas, [data-field], .field)');
    const full = info.els.some((e) => e.l <= 0 && e.r >= info.vw && (e.pos === 'fixed' || e.h >= info.doc - 2));
    assert(full, `no field spans the full width and either is fixed or covers the document: ${JSON.stringify(info.els)}`);
    const maxY = info.doc - h;
    for (const [label, y] of [['top', 0], ['middle', Math.round(maxY / 2)], ['bottom', maxY]]) {
      await page.evaluate((yy) => scrollTo(0, yy), y); await page.waitForTimeout(500);
      const [l, r] = await gutterStd(await page.screenshot(), [[20, 100], [w - 100, w - 20]]);
      assert(l > 1, `${label} left gutter is flat (luminance std ${l.toFixed(2)} <= 1; the dust marks are pale)`);
      assert(r > 1, `${label} right gutter is flat (luminance std ${r.toFixed(2)} <= 1; the dust marks are pale)`);
    }
    await context.close();
  });

  await check('A5 self-probe: with the field removed the gutter measure reads flat', async () => {
    const { page, context } = await open('/', { viewport: { width: 1920, height: 1080 } });
    await page.addStyleTag({ content: 'canvas,[data-field],.field{display:none!important} html,body{background:#fff!important} body *{visibility:hidden!important} *::before,*::after{display:none!important}' }); await page.waitForTimeout(300);
    const [l] = await gutterStd(await page.screenshot(), [[20, 100]]); await context.close();
    assert(l <= 2, `measure did not detect a flat gutter (std ${l.toFixed(2)})`);
  });

  // A6 ---------------------------------------------------------------
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    await check(`A6 figures never decrease, end at 1.5, 180, 2,500 (${w}x${h})`, async () => {
      const { page, context } = await open(null, { viewport: { width: w, height: h } });
      await page.addInitScript(SAMPLER);
      await page.goto(base + '/', { waitUntil: 'load' });
      await page.waitForTimeout(4000);
      let s = await page.evaluate('window.__s'); assert(s.length > 20, `only ${s.length} frames sampled`);
      assert(s[0].length === 3 || s.some((x) => x.length === 3), 'fewer than 3 result figures found (figure.stat or [data-figure])');
      let bad = monotone(s); assert(!bad.length, `on load: ${bad.join('; ')}`);
      await page.evaluate(() => { window.__s.length = 0; document.querySelector('figure.stat, [data-figure]')?.scrollIntoView({ block: 'center' }); });
      await page.waitForTimeout(3000);
      s = await page.evaluate('window.__s'); bad = monotone(s); assert(!bad.length, `after scroll: ${bad.join('; ')}`);
      const last = s[s.length - 1]; assert(JSON.stringify(last) === JSON.stringify(FINAL), `final ${JSON.stringify(last)} != ${JSON.stringify(FINAL)}`);
      await context.close();
    });
  }

  // A9 ---------------------------------------------------------------
  await check('A9 reduced motion: figures final at once, gutter field static, page readable', async () => {
    const { page, context } = await open(null, { viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce' });
    await page.addInitScript(SAMPLER);
    await page.goto(base + '/', { waitUntil: 'load' });
    await page.waitForTimeout(300);
    const s = await page.evaluate('window.__s'); assert(s.length, 'no frames');
    const first = s[0]; assert(JSON.stringify(first) === JSON.stringify(FINAL), `first frame ${JSON.stringify(first)}`);
    await page.mouse.move(40, 500); await page.waitForTimeout(500);
    const a = await page.screenshot({ clip: { x: 0, y: 0, width: 200, height: 1080 } });
    await page.mouse.move(60, 520); await page.waitForTimeout(700);
    const b = await page.screenshot({ clip: { x: 0, y: 0, width: 200, height: 1080 } });
    const live = await page.evaluate(() => [...document.querySelectorAll('canvas')].filter((c) => getComputedStyle(c).opacity !== '0' && c.getAttribute('data-rest') !== '1').length);
    const text = await page.evaluate(() => document.body.innerText.length);
    await context.close();
    assert(a.equals(b), 'gutter pixels changed with the pointer under reduced motion');
    assert(live === 0, `${live} animating canvas element(s)`); assert(text > 300, 'page text missing');
  });
  await check('A9 JS disabled: figures show final values, no canvas, page readable', async () => {
    const { page, context } = await open('/', { javaScriptEnabled: false, viewport: { width: 1920, height: 1080 } });
    const t = await page.content();
    const body = await page.locator('body').innerText();
    const canvases = await page.locator('canvas').count();
    await context.close();
    for (const f of FINAL) assert(body.includes(f), `${f} not in page text without JS`);
    assert(canvases === 0, `${canvases} canvas without JS`); assert(body.length > 300 && t.length > 0, 'page not readable');
  });
}
