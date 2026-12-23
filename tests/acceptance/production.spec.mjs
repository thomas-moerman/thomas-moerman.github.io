import { PRIVATE } from './private.mjs';
// Production hardening: no review flag changes what a visitor sees; nothing private ships; the page never reloads itself.
export default async function ({ base, check, open, assert }) {
  await check('A11 /call/?state=received shows the form, not a received message', async () => {
    const { page, context } = await open('/call/?state=received');
    await page.waitForTimeout(500);
    const t = await page.evaluate(() => document.body.innerText);
    await context.close();
    assert(!/request received|already have this request|example\.com/i.test(t), 'a URL flag made the page claim a request');
    assert(/your name/i.test(t), 'form not shown');
  });
  await check('A12 review flags inert: ?still, ?nogl and utm=distilled keep the live field', async () => {
    for (const q of ['?still', '?nogl', '?utm_campaign=distilled']) {
      const { page, context } = await open('/' + q, { viewport: { width: 1920, height: 1080 } });
      await page.waitForTimeout(800);
      const n = await page.evaluate(() => document.querySelectorAll('canvas').length);
      await context.close();
      assert(n > 0, `${q} removed the live field`);
    }
  });
  await check('A13 built HTML and scripts carry no private notes, mockup data or local paths', async () => {
    const urls = new Set();
    for (const p of ['/', '/security/', '/about/', '/call/', '/privacy/']) {
      const html = await (await fetch(base + p)).text();
      assert(![/mockup|Alex Example|alex@example\.com/i, ...PRIVATE].some((r) => r.test(html)), `${p} HTML leaks a private note or mockup data`);
      for (const m of html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/g)) urls.add(m[1]);
    }
    for (const u of urls) {
      const body = await (await fetch(base + u)).text();
      assert(![/mockup|Alex Example|alex@example\.com/i, ...PRIVATE].some((r) => r.test(body)), `${u} leaks a private note or mockup data`);
    }
  });
  await check('A14 WebGL context loss and restore never reloads the page or loses typed text', async () => {
    const { page, context } = await open('/call/', { viewport: { width: 1920, height: 1080 } });
    await page.waitForTimeout(800);
    await page.fill('#name', 'Kept Text');
    let navs = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; });
    await page.evaluate(async () => {
      const c = document.querySelector('canvas'); const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
      const x = gl && gl.getExtension('WEBGL_lose_context'); if (!x) return;
      x.loseContext(); await new Promise((r) => setTimeout(r, 300)); x.restoreContext(); await new Promise((r) => setTimeout(r, 800));
    });
    await page.waitForTimeout(500);
    const v = await page.inputValue('#name').catch(() => '');
    await context.close();
    assert(navs === 0 && v === 'Kept Text', `page reloaded (${navs} navigations), name field "${v}"`);
  });
  await check('A15 phone menu never locks the page after rotation', async () => {
    const { page, context } = await open('/security/', { viewport: { width: 390, height: 844 } });
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /menu/i }).click();
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400);
    const ov = await page.evaluate(() => getComputedStyle(document.documentElement).overflowY + '/' + getComputedStyle(document.body).overflowY);
    await page.mouse.wheel(0, 600); await page.waitForTimeout(300);
    const y = await page.evaluate(() => scrollY);
    await context.close();
    assert(y > 0, `page locked after rotation (overflow ${ov}, scrollY ${y})`);
  });
  await check('A16 unseen figures stay in the accessibility tree', async () => {
    const { page, context } = await open('/', { viewport: { width: 390, height: 844 } });
    await page.waitForTimeout(800);
    const snap = await page.locator('body').ariaSnapshot();
    await context.close();
    assert(/2,500/.test(snap) && /code changes shipped by one person in a month/.test(snap), 'third figure missing from the accessibility tree');
  });
}
