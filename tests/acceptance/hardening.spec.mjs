// H1-H6: hardening. GPU release on unmount, no-float fallback, /call without the shared bundle, reduced-motion
// figure memory, canonical URL, no debug globals.
export default async function ({ base, check, open, assert }) {
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  const gl = 'WebGL2RenderingContext.prototype';

  await check('H1 GPU objects are freed and the context released on unmount', async () => {
    const { page, context } = await open(null);
    await page.addInitScript(`(() => {
      const live = new Set(); window.__made = 0; window.__lost = 0;
      for (const k of ['Texture', 'Framebuffer', 'Buffer', 'VertexArray', 'Program']) {
        const c = ${gl}['create' + k], d = ${gl}['delete' + k];
        ${gl}['create' + k] = function (...a) { const o = c.apply(this, a); if (o) { live.add(o); window.__made++; } return o; };
        ${gl}['delete' + k] = function (o, ...a) { live.delete(o); return d.call(this, o, ...a); };
      }
      const ge = ${gl}.getExtension;
      ${gl}.getExtension = function (n) {
        const e = ge.call(this, n);
        if (n === 'WEBGL_lose_context' && e && !e.__w) { const l = e.loseContext.bind(e); e.__w = 1; e.loseContext = () => { window.__lost++; return l(); }; }
        return e;
      };
      window.__live = () => live.size;
    })();`);
    await page.goto(base + '/', { waitUntil: 'load' });
    const made = await page.evaluate('window.__made');
    assert(made > 0, 'the field created no GPU objects (no canvas mounted)');
    await page.evaluate(() => document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
    await sl(300);
    const r = await page.evaluate(() => ({ live: window.__live(), lost: window.__lost, canvas: document.querySelectorAll('canvas').length }));
    await context.close();
    assert(r.canvas === 0, 'canvas still mounted after context loss');
    assert(r.live === 0, `${r.live} of ${made} GPU objects never deleted after unmount`);
    assert(r.lost > 0, 'loseContext was never called');
  });

  await check('H2 no renderable float target: nothing mounts and nothing animates', async () => {
    const { page, context } = await open(null);
    await page.addInitScript(`(() => {
      ${gl}.checkFramebufferStatus = () => 0;
      window.__raf = 0; window.__draws = 0;
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => { window.__raf++; return raf(cb); };
      for (const k of ['drawArrays', 'drawArraysInstanced']) { const f = ${gl}[k]; ${gl}[k] = function (...a) { window.__draws++; return f.apply(this, a); }; }
    })();`);
    await page.goto(base + '/', { waitUntil: 'load' });
    await sl(300);
    const canvases = await page.evaluate(() => document.querySelectorAll('canvas').length);
    await page.evaluate(() => { window.__raf = 0; window.__draws = 0; });
    for (let i = 0; i < 40; i++) await page.mouse.move(100 + i * 12, 300 + (i % 5) * 20);
    await page.mouse.wheel(0, 300);
    await sl(2000);
    const r = await page.evaluate(() => ({ raf: window.__raf, draws: window.__draws }));
    await context.close();
    assert(canvases === 0, `${canvases} canvas(es) mounted without a float target`);
    assert(r.raf === 0 && r.draws === 0, `${r.raf} rAF requests and ${r.draws} draw calls in 2 s without a float target`);
  });

  await check('H3 /call without the shared bundle: Send is off and the no-JS note shows', async () => {
    const { page, context } = await open(null);
    await page.route(/\/_astro\/.*\.js(\?.*)?$/, (r) => r.abort());
    await page.goto(base + '/call/', { waitUntil: 'load' });
    const r = await page.evaluate(() => {
      const send = document.querySelector('#req button[type=submit]'), note = document.querySelector('.nojs');
      const vis = (e) => !!e && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().height > 0;
      return { sendOff: !send || send.disabled || !vis(send), note: vis(note) };
    });
    await context.close();
    assert(r.sendOff, 'Send is enabled although the page script did not load');
    assert(r.note, 'the no-JS note is not visible although the page script did not load');
  });

  await check('H4 reduced motion 390x844: scrolling each figure into view marks all three seen', async () => {
    const { page, context } = await open('/', { viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const n = await page.locator('[data-fig]').count();
    assert(n === 3, `expected 3 figures, found ${n}`);
    for (let i = 0; i < n; i++) { await page.locator('[data-fig]').nth(i).scrollIntoViewIfNeeded(); await sl(300); }
    const keys = await page.evaluate(() => ['w1', 'w2', 'w3'].filter((k) => localStorage.getItem('tm.seen.' + k) === '1'));
    await context.close();
    assert(keys.length === 3, `seen keys present: ${JSON.stringify(keys)}, expected w1 w2 w3`);
  });

  await check('H5 /call canonical equals the final URL path after redirects', async () => {
    const { page, context } = await open('/call');
    const final = new URL(page.url()).pathname;
    const canon = await page.evaluate(() => document.querySelector('link[rel=canonical]')?.getAttribute('href'));
    await context.close();
    assert(canon, 'no canonical link');
    assert(new URL(canon, base).pathname === final, `canonical ${canon} but final path ${final}`);
  });

  await check('H6 no debug globals on /', async () => {
    const { page, context } = await open('/');
    for (let i = 0; i < 20; i++) await page.mouse.move(200 + i * 20, 300 + (i % 4) * 15);
    await sl(200);
    const t = await page.evaluate(() => [typeof window.tmField, typeof window.tmStroke]);
    await context.close();
    assert(t.every((x) => x === 'undefined'), `window.tmField is ${t[0]}, window.tmStroke is ${t[1]}`);
  });
}
