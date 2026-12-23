// A1-A4, A7, A8, A10. Seams: HTTP routes, rendered text, built HTML, the call form.
import { PRIVATE } from './private.mjs';
export default async function ({ base, check, open, assert, norm }) {
  const PAGES = ['/', '/security/', '/about/', '/call/', '/privacy/'];
  const html = async (p) => (await fetch(base + p)).text();

  // A1
  for (const p of PAGES) await check(`A1 ${p} returns 200`, async () => {
    const r = await fetch(base + p); assert(r.status === 200, `status ${r.status}`);
  });
  for (const p of ['/how-it-works/', '/services/', '/monthly-report/']) await check(`A1 ${p} returns 404`, async () => {
    const r = await fetch(base + p); assert(r.status === 404, `status ${r.status}`);
  });
  await check('A1 /nope shows the 404 page', async () => {
    const r = await fetch(base + '/nope'); const t = await r.text();
    assert(r.status === 404, `status ${r.status}`);
    assert(/<h1[^>]*>[\s\S]*?<\/h1>/.test(t) && /t\/m/.test(t), 'no 404 page markup (h1, site name)');
  });

  // A2
  for (const p of [...PAGES, '/nope']) await check(`A2 no placeholder text on ${p}`, async () => {
    const { page, context } = await open(p);
    const t = await page.evaluate(() => document.body.innerText);
    await context.close();
    const m = t.match(/\[COPY|\[CONFIRM|\[UNVERIFIED|\[REVIEW|Slot:|lorem/i);
    assert(!m, `found "${m && m[0]}"`);
  });

  // A3
  const text = async (p, sel) => {
    const { page, context } = await open(p);
    const out = await page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), sel);
    await context.close(); return out;
  };
  await check('A3 home h1 is "Skip the pilot."', async () => {
    const h = await text('/', 'h1'); assert(h.length === 1 && h[0] === 'Skip the pilot.', JSON.stringify(h));
  });
  await check('A3 home lede is the approved line', async () => {
    const p = await text('/', 'p'); const want = 'Within weeks, AI agents are doing real work for one of your teams.';
    assert(p.includes(want), `no <p> equals "${want}"; first p: "${p[0]}"`);
  });
  await check('A3 security h1 is "Every fix needs your yes."', async () => {
    const h = await text('/security/', 'h1'); assert(h.length === 1 && h[0] === 'Every fix needs your yes.', JSON.stringify(h));
  });
  await check('A3 security sub is the approved line', async () => {
    const p = await text('/security/', 'p'); const want = 'Security fixes from my crew of AI agents inside your systems, added to your code only by your team.';
    assert(p.includes(want), `no <p> equals "${want}"; first p: "${p[0]}"`);
  });
  for (const p of ['/', '/security/', '/about/']) await check(`A3 every primary CTA on ${p} reads "Book a call"`, async () => {
    const b = await text(p, 'a.btn, .btn'); assert(b.length > 0, 'no CTA found');
    const bad = b.filter((x) => x !== 'Book a call'); assert(!bad.length, `CTA text: ${JSON.stringify(bad)}`);
  });

  // A4
  const BAN = [/safe from day one/i, /It works\. Already\./i, /compliant/i, /certified/i, /NIS2-ready/i, /pentest/i, /24\/7/, ...PRIVATE];
  for (const p of [...PAGES, '/nope']) await check(`A4 no banned words in built HTML of ${p}`, async () => {
    const t = await html(p); const hit = BAN.filter((r) => r.test(t)).map(String);
    assert(!hit.length, `found ${hit.join(' ')}`);
  });

  // A7: the three results carry numbers only; no researcher, company or person is named in the results block.
  await check('A7 results block names no researcher, company, person or paper', async () => {
    const { page, context } = await open('/');
    const t = await page.evaluate(() => { const h = document.getElementById('results-h'); const s = h && h.closest('section'); return s ? s.innerText : null; });
    await context.close();
    assert(t, 'no results section (#results-h)');
    // a name shows up as a capitalised word: only the accepted sentence starts and 'AI' may be capitalised
    const OK = new Set(['Skip', 'Within', 'AI', 'Book', 'What', 'Nearly', 'Earlier', 'By', 'Public']);
    const caps = (t.match(/\b[A-Z][A-Za-z]*\b/g) || []).filter((w) => !OK.has(w));
    assert(!caps.length, `results block has capitalised words that may be names: ${JSON.stringify(caps)}`);
  });

  // A8
  const SIZES = [[390, 844], [1280, 800], [1920, 1080], [2560, 1284]];
  for (const p of [...PAGES, '/nope']) for (const [w, h] of SIZES) await check(`A8 ${p} ${w}x${h} no overflow, no errors`, async () => {
    const { page, context } = await open(p, { viewport: { width: w, height: h } });
    await page.waitForTimeout(600);
    const o = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    const errs = page.errors; await context.close();
    assert(o[0] <= o[1], `scrollWidth ${o[0]} > ${o[1]}`);
    // The 404 route itself is a deliberate HTTP 404; the browser logs that resource error.
    const real = errs.filter((e) => !(p === '/nope' && /404/.test(e)));
    assert(!real.length, `page errors: ${real.join(' | ')}`);
  });

  // A10
  await check('A10 empty submit shows field errors', async () => {
    const { page, context } = await open('/call/');
    await page.getByRole('button', { name: /send|submit|request|book|pick/i }).last().click();
    await page.getByRole('alert').first().waitFor({ timeout: 3000 }).catch(() => {});
    const t = await page.evaluate(() => document.body.innerText);
    const inv = await page.locator('[aria-invalid="true"]').count();
    await context.close();
    assert(inv >= 1, 'no field marked aria-invalid'); assert(/fix|required|enter|describe the work/i.test(t), 'no error text');
  });
  await check('A10 valid submit never claims sent/booked and says not connected', async () => {
    const { page, context } = await open('/call/');
    await page.getByLabel(/which team/i).fill('Matching supplier invoices to orders, weekly, done by one clerk.');
    await page.getByLabel(/^(your )?name/i).fill('Test Person');
    await page.getByLabel(/work email/i).fill('test.person@example.eu');
    await page.getByRole('button', { name: /send|submit|request|book|pick/i }).last().click();
    await page.waitForTimeout(800);
    const t = await page.evaluate(() => document.body.innerText); await context.close();
    const sentences = t.split(/(?<=[.!?])\s+|\n+/);
    const claims = sentences.filter((s) => /\b(sent|booked)\b/i.test(s) && !/\b(not|nothing|no|never|n't|yet)\b/i.test(s));
    assert(!claims.length, `affirmative claim: ${JSON.stringify(claims)}`);
    assert(/not (yet )?(connected|booked|sent)|nothing (was |is |has been )?(sent|booked)|isn't connected|aren't connected/i.test(norm(t)), 'no "not connected" message');
  });
}
