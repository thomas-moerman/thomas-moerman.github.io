// S1-S8: the four services, the Services disclosure, /call offer variants, error recovery, 404, no review flags.
// Seams: HTTP routes, rendered DOM, real mouse presses. Copy is the approved copy of the services page set.
import { PRIVATE } from './private.mjs';
export default async function ({ base, check, open, assert, norm }) {
  const SERVICES = [
    ['/services/sprint/', 'A crew in 15 working days.'],
    ['/services/chief-ai-officer/', 'I am your Chief AI Officer.'],
    ['/services/due-diligence/', 'Know whether the AI is real.'],
  ];
  const path = (h) => new URL(h, base + '/').pathname.replace(/\/$/, '');
  const FOUR = ['/services/sprint', '/services/chief-ai-officer', '/services/due-diligence', '/security'];

  // S1
  for (const [p, h1] of SERVICES) await check(`S1 ${p} returns 200 with h1 "${h1}"`, async () => {
    const r = await fetch(base + p); assert(r.status === 200, `status ${r.status}`);
    const t = await r.text(); const hit = PRIVATE.filter((x) => x.test(t)).map(String); assert(!hit.length, `private term in built HTML: ${hit.join(' ')}`);
    const { page, context } = await open(p);
    const got = await page.evaluate(() => [...document.querySelectorAll('h1')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    await context.close(); assert(got.length === 1 && got[0] === h1, `h1: ${JSON.stringify(got)}`);
  });

  // S2
  await check('S2 home "Four ways to begin." after the results, before trust, four entries named by their links', async () => {
    const { page, context } = await open('/');
    const r = await page.evaluate(() => {
      const hd = [...document.querySelectorAll('h2')].find((e) => /^Four ways to begin\.$/.test(e.innerText.trim()));
      if (!hd) return null;
      const sec = hd.closest('section'); const studies = document.getElementById('results-h'); const trust = document.getElementById('trust-h');
      const f = Node.DOCUMENT_POSITION_FOLLOWING;
      return { sec: !!sec, id: sec && sec.id, afterResults: !!(studies && (studies.compareDocumentPosition(hd) & f)), beforeTrust: !!(trust && (hd.compareDocumentPosition(trust) & f)),
        links: sec ? [...sec.querySelectorAll('a')].map((a) => a.getAttribute('href')) : [], names: sec ? [...sec.querySelectorAll('a')].map((a) => a.innerText.replace(/\s+/g, ' ').trim()) : [], text: sec ? sec.innerText.replace(/\s+/g, ' ') : '' };
    });
    await context.close();
    assert(r, 'no h2 "Four ways to begin."'); assert(r.afterResults, 'not after the results section (#results-h)'); assert(r.beforeTrust, 'not before the trust section');
    assert(JSON.stringify(r.links.map(path)) === JSON.stringify(FOUR), `links ${JSON.stringify(r.links)}`);
    // The card name is the one link of its card (services copy v5); there is no "Read about X" line.
    const NAMES = ['Sprint, 15 working days', 'Chief AI Officer', 'Due diligence', 'Security fixes and training'];
    assert(JSON.stringify(r.names) === JSON.stringify(NAMES), `link texts ${JSON.stringify(r.names)}`);
    assert(!/Read about/i.test(r.text), 'a "Read about" line is still in the services section');
  });

  // S3
  await check('S3 header Services disclosure: click, Enter, hover-only, Escape; four links; no top-level Security', async () => {
    const { page, context } = await open('/');
    const btn = page.locator('header').getByRole('button', { name: 'Services', exact: true });
    assert(await btn.count() === 1, 'no Services button in the header');
    const exp = () => btn.getAttribute('aria-expanded');
    assert(await exp() === 'false', 'not closed at load');
    await btn.hover(); await page.waitForTimeout(400); assert(await exp() === 'false', 'hover alone opened the panel');
    await btn.click(); assert(await exp() === 'true', 'click did not open'); 
    const hrefs = await page.evaluate(() => [...document.querySelectorAll('header a')].map((a) => a.getAttribute('href')));
    for (const f of FOUR) assert(hrefs.map(path).includes(f), `panel has no link to ${f}`);
    await btn.click(); assert(await exp() === 'false', 'second click did not close');
    await btn.focus(); await page.keyboard.press('Enter'); assert(await exp() === 'true', 'Enter did not open');
    await page.keyboard.press('Escape'); assert(await exp() === 'false', 'Escape did not close');
    assert(await btn.evaluate((e) => document.activeElement === e), 'focus not back on Services after Escape');
    const top = await btn.evaluate((b) => { const li = b.closest('li'); return [...document.querySelectorAll('header nav a')].filter((a) => !(li && li.contains(a))).map((a) => a.getAttribute('href')); });
    await context.close(); assert(!top.some((h) => /^\/security/.test(h)), `top-level Security link: ${JSON.stringify(top)}`);
  });

  // S4
  const VARIANTS = [['caio', 'Pick one decision', 'Which decision about AI do you need to make?'], ['dd', 'Pick one company', 'What does the company say its AI does?']];
  const first = (page) => page.evaluate(() => {
    const f = document.querySelector('form input:not([type=hidden]), form textarea');
    return { h1: [...document.querySelectorAll('h1')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), label: f && f.labels && f.labels[0] ? f.labels[0].innerText.replace(/\s+/g, ' ').trim() : null };
  });
  for (const [o, h1, label] of VARIANTS) await check(`S4 /call?offer=${o} shows "${h1}" and its first-field label`, async () => {
    const { page, context } = await open(`/call/?offer=${o}`); await page.waitForTimeout(300);
    const r = await first(page);
    const canon = await page.evaluate(() => document.querySelector('link[rel=canonical]')?.href || null);
    await context.close();
    assert(r.h1.length === 1 && r.h1[0] === h1, `h1 ${JSON.stringify(r.h1)}`); assert(r.label && r.label.includes(label), `first label "${r.label}"`);
    assert(canon && new URL(canon).pathname.replace(/\/$/, '') === '/call' && !new URL(canon).search, `canonical ${canon}`);
  });
  await check('S4 hostile ?offer value shows the default and is absent from the DOM', async () => {
    const q = '%3Cscript%3Ewindow.__x%3D1%3C%2Fscript%3Ezzmark';
    const raw = await (await fetch(`${base}/call/?offer=${q}`)).text(); assert(!raw.includes('zzmark'), 'value echoed in the served HTML');
    const { page, context } = await open(`/call/?offer=${q}`); await page.waitForTimeout(300);
    const r = await page.evaluate(() => ({ html: document.documentElement.outerHTML.includes('zzmark'), x: window.__x, h1: document.querySelector('h1')?.innerText.trim() }));
    await context.close();
    assert(!r.html, 'value present in the DOM'); assert(r.x === undefined, 'script ran'); assert(r.h1 === 'Book a call', `h1 "${r.h1}"`);
  });
  await check('S4 /call has canonical /call', async () => {
    const { page, context } = await open('/call/'); const c = await page.evaluate(() => document.querySelector('link[rel=canonical]')?.href || null); await context.close();
    assert(c && new URL(c).pathname.replace(/\/$/, '') === '/call' && !new URL(c).search, `canonical ${c}`);
  });

  // S5
  for (const [p] of SERVICES.slice(1)) await check(`S5 ${p} one filled CTA in the first screen, header button outline`, async () => {
    const r0 = await fetch(base + p); assert(r0.status === 200, `status ${r0.status}`);
    const { page, context } = await open(p); await page.waitForTimeout(600);
    const r = await page.evaluate(() => [...document.querySelectorAll('.btn, a.btn, button.btn')].map((e) => {
      const b = e.getBoundingClientRect(), s = getComputedStyle(e), c = s.backgroundColor;
      return { head: !!e.closest('header'), vis: b.width > 0 && b.top < innerHeight && b.bottom > 0, filled: !/^rgba\(0, 0, 0, 0\)$|transparent/.test(c), ring: parseFloat(s.borderTopWidth) >= 2 || parseFloat(s.outlineWidth) >= 2 || /\d+px/.test(s.boxShadow), t: e.innerText.trim() };
    }));
    await context.close();
    const head = r.find((x) => x.head); assert(head && !head.filled && head.ring, `header button not outline: ${JSON.stringify(head)}`);
    const filled = r.filter((x) => x.vis && x.filled); assert(filled.length === 1, `filled buttons in first screen: ${JSON.stringify(filled)}`);
  });

  // S6: real pointer presses; the press point is read at pointer-down and used for pointer-up.
  const press = async (page, loc) => {
    await loc.scrollIntoViewIfNeeded();
    const c = await loc.evaluate((e) => { const r = e.getClientRects()[0]; return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.move(...c); await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(250);
  };
  const form = async () => {
    const { page, context } = await open('/call/');
    const send = page.getByRole('button', { name: /send|submit|request|book|pick/i }).last();
    await press(page, send); await page.getByRole('alert').first().waitFor({ timeout: 3000 }).catch(() => {});
    return { page, context, send };
  };
  await check('S6 after an error and fixing one field, one real press on Send submits', async () => {
    const { page, context, send } = await form();
    await page.getByLabel(/which team/i).fill('Matching supplier invoices to orders, weekly, done by one clerk.');
    await page.getByLabel(/^(your )?name/i).fill('Test Person');
    await page.getByLabel(/work email/i).fill('sam@example');
    await press(page, send);
    const r = await page.evaluate(() => ({ inv: [...document.querySelectorAll('[aria-invalid="true"]')].map((e) => e.type || e.tagName), focus: document.activeElement?.type }));
    await context.close();
    assert(r.inv.length === 1 && r.inv[0] === 'email', `invalid fields after one press: ${JSON.stringify(r.inv)}`); assert(r.focus === 'email', `focus on "${r.focus}", not the email field`);
  });
  await check('S6 one real press on an error-summary link focuses its field', async () => {
    const { page, context } = await form();
    await page.getByLabel(/which team/i).fill('Matching supplier invoices to orders, weekly, done by one clerk.');
    const nameId = await page.getByLabel(/^(your )?name/i).evaluate((e) => e.id);
    const link = page.getByRole('alert').first().locator(`a[href$="#${nameId}"]`);
    assert(await link.count() === 1, 'no summary link to the name field');
    await press(page, link);
    const f = await page.evaluate(() => document.activeElement?.id); await context.close();
    assert(f === nameId, `focus on "${f}", expected "${nameId}"`);
  });

  // S7
  await check('S7 404 links Home, Services, About', async () => {
    const { page, context } = await open('/404.html'); // the built 404 page; the preview server does not serve it for unknown paths
    const l = await page.evaluate(() => [...document.querySelectorAll('main a:not(.btn)')].map((a) => [a.innerText.trim(), a.getAttribute('href')]));
    await context.close();
    assert(JSON.stringify(l.map((x) => x[0])) === JSON.stringify(['Home', 'Services', 'About']), `links ${JSON.stringify(l)}`);
    assert(l[0][1] === '/' && /^\/#services$/.test(l[1][1]) && path(l[2][1]) === '/about', `targets ${JSON.stringify(l)}`);
  });

  // S8: the review flags change nothing in what ships.
  await check('S8 ?lvl=, ?still, ?nogl change nothing', async () => {
    const sig = async (q) => {
      const { page, context } = await open('/' + q); await page.waitForTimeout(1500);
      const s = await page.evaluate(() => JSON.stringify({ canvas: document.querySelectorAll('canvas').length, lvlCanvas: document.querySelectorAll('canvas.lvl').length, gl: document.documentElement.classList.contains('field-gl'),
        dbg: typeof window.tmField, lvl: document.querySelectorAll('[data-field-level="1"]').length, pending: document.querySelectorAll('[data-seam="pending"]').length }));
      await context.close(); return s;
    };
    const want = await sig('');
    for (const q of ['?lvl=1', '?lvl=2', '?still', '?nogl']) { const got = await sig(q); assert(got === want, `${q}: ${got} != ${want}`); }
  });
}
