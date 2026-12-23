// V1-V10: Home v8 (results without names, timeline, names-only services) and the page-wide copy decisions.
// Seams: rendered DOM, computed styles, layout boxes. Expected values come from the approved copy and the design spec.
import { PRIVATE } from './private.mjs';
export default async function ({ base, check, open, assert, norm }) {
  const RESULTS = [ // strongest first
    { id: 'w1', value: '1.5', unit: 'years', what: 'of engineering time, estimated, done in 6 weeks', src: 'Nearly 3,500 files that test the software.' },
    { id: 'w2', value: '180', what: 'software services upgraded by one engineer in a month', src: 'Earlier, three engineers had done about 50 in a quarter.' },
    { id: 'w3', value: '2,500', what: 'code changes shipped by one person in a month', src: 'By their own count.' },
  ];
  const NOTE = 'Public results that people reported about their own work.';
  const STOPS = [['Working day 1', 'I understand the problem.'], ['Working day 15', 'Your crew is up and running.'], ['Later', 'You can make small tweaks yourself.']];
  const NAMES = ['Sprint, 15 working days', 'Chief AI Officer', 'Due diligence', 'Security fixes and training'];
  const SERVICE_PAGES = ['/services/sprint/', '/services/chief-ai-officer/', '/services/due-diligence/'];
  const ALL = ['/', '/security/', '/about/', '/call/', '/privacy/', ...SERVICE_PAGES, '/404.html'];

  // V1
  await check('V1 results heading "What people did with AI." over three results, strongest first, with captions and the note', async () => {
    const { page, context } = await open('/'); await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const h = document.getElementById('results-h'); const sec = h && h.closest('section');
      const t = (e) => e.innerText.replace(/\s+/g, ' ').trim();
      return { h: h && t(h), tag: h && h.tagName, figs: sec ? [...sec.querySelectorAll('figure.stat')].map((f) => ({ id: f.dataset.fig, cap: t(f.querySelector('figcaption') || f), w: f.querySelector('.w') && t(f.querySelector('.w')), src: f.querySelector('.src') && t(f.querySelector('.src')) })) : [], note: sec && sec.querySelector('p.note') ? t(sec.querySelector('p.note')) : null };
    });
    await context.close();
    assert(r.h === 'What people did with AI.' && r.tag === 'H2', `heading ${JSON.stringify([r.tag, r.h])} (want h2#results-h)`);
    assert(JSON.stringify(r.figs.map((f) => f.id)) === JSON.stringify(RESULTS.map((f) => f.id)), `figure ids ${JSON.stringify(r.figs.map((f) => f.id))}`);
    RESULTS.forEach((e, i) => { const f = r.figs[i]; assert(f.w === e.what && f.src === e.src, `${e.id} caption: ${JSON.stringify([f.w, f.src])}`); });
    assert(r.note === NOTE, `note ${JSON.stringify(r.note)}`);
  });
  await check('V1 without script the values read 1.5 years, 180, 2,500 in that order', async () => {
    const { page, context } = await open('/', { javaScriptEnabled: false });
    const v = await page.evaluate(() => [...document.querySelectorAll('figure.stat .n')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
    await context.close();
    assert(JSON.stringify(v) === JSON.stringify(['1.5 years', '180', '2,500']), `values ${JSON.stringify(v)}`);
  });

  // V2: the figure values are the second-loudest type of the first screen (spec 3.1).
  for (const [w, h, want] of [[390, 844, 49], [1280, 800, 61], [1920, 1080, 76]]) await check(`V2 ${w}: figure value font-size between h2 and h1, above the day numbers, ${want} px`, async () => {
    const { page, context } = await open('/', { viewport: { width: w, height: h } }); await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const px = (e) => parseFloat(getComputedStyle(e).fontSize);
      return { h1: px(document.querySelector('h1')), n: [...document.querySelectorAll('figure.stat .n')].map(px), h2: [...document.querySelectorAll('h2')].map(px), day: [...document.querySelectorAll('.tl-n, .tl-d')].map(px) };
    });
    await context.close();
    assert(r.n.length === 3, `${r.n.length} figure values`); assert(r.day.length, 'no timeline day numbers (.tl-n)');
    for (const n of r.n) {
      assert(Math.abs(n - want) <= 1, `value ${n}px, spec ${want}px`);
      assert(n < r.h1, `value ${n}px not below h1 ${r.h1}px`);
      assert(n > Math.max(...r.h2), `value ${n}px not above the largest h2 ${Math.max(...r.h2)}px`);
      assert(n > Math.max(...r.day), `value ${n}px not above the day numbers ${Math.max(...r.day)}px`);
    }
  });

  // V3
  await check('V3 How: timeline Day 1 / Day 15 / Later with the accepted sentences, unit in the labels', async () => {
    const { page, context } = await open('/'); await page.waitForTimeout(300);
    const r = await page.evaluate(() => {
      const t = (e) => e.innerText.replace(/\s+/g, ' ').trim();
      const tl = document.querySelector('figure.tl');
      return tl ? { label: tl.getAttribute('aria-label'), stops: [...tl.querySelectorAll('ol li')].map(t), cap: tl.querySelector('figcaption') ? t(tl.querySelector('figcaption')) : null } : null;
    });
    await context.close();
    assert(r, 'no figure.tl timeline on Home');
    assert(r.stops.length === 3, `${r.stops.length} stops`);
    STOPS.forEach(([d, s], i) => assert(r.stops[i].replace(/\s*,\s*/g, ' ').startsWith(d) && r.stops[i].includes(s), `stop ${i + 1}: "${r.stops[i]}", want "${d}" then "${s}"`));
    assert(r.cap === null, `caption should be gone (labels carry the unit): ${JSON.stringify(r.cap)}`);
    assert(/working days/i.test(r.label || ''), `aria-label ${JSON.stringify(r.label)}`);
  });
  await check('V3 How: step 2 "The crew works fast and securely." with its body; no example month, no "Stopped"', async () => {
    const { page, context } = await open('/');
    const r = await page.evaluate(() => {
      const h = [...document.querySelectorAll('h3')].find((e) => /^The crew works fast and securely\.$/.test(e.innerText.trim()));
      const sec = document.getElementById('how') || (h && h.closest('section'));
      return { head: !!h, scope: h ? (h.closest('li, article, div') || h.parentElement).innerText.replace(/\s+/g, ' ') : '', all: document.body.innerText.replace(/\s+/g, ' '), tables: document.querySelectorAll('main table').length, sec: !!sec };
    });
    await context.close();
    assert(r.head, 'no h3 "The crew works fast and securely."');
    const body = 'The crew works in accounts you own, and only someone at your company can add to your code. When a check fails, the crew stops until someone has read what went wrong.';
    assert(r.scope.includes(body), `step 2 body missing; step reads "${r.scope}"`);
    assert(!/Stopped|example month|Example Co|security sheet/i.test(r.all), `old How content on Home: ${(r.all.match(/Stopped|example month|Example Co|security sheet/i) || [])[0]}`);
    assert(r.tables === 0, `${r.tables} table(s) on Home`);
  });

  // V4
  await check('V4 Home services: each card has one link, its name; no "Read about" line', async () => {
    const { page, context } = await open('/');
    const r = await page.evaluate(() => { const s = document.getElementById('services'); return s ? { links: [...s.querySelectorAll('a')].map((a) => a.innerText.replace(/\s+/g, ' ').trim()), text: s.innerText } : null; });
    await context.close();
    assert(r, 'no #services section'); assert(JSON.stringify(r.links) === JSON.stringify(NAMES), `links ${JSON.stringify(r.links)}`);
    assert(!/Read about/i.test(r.text), 'a "Read about" line remains in the services section');
  });
  for (const p of ['/', '/security/', '/about/']) await check(`V4 ${p} header Services panel lists four names and no values`, async () => {
    const { page, context } = await open(p);
    const r = await page.evaluate(() => { const pn = document.getElementById('svc-panel'); return pn ? { links: pn.querySelectorAll('a').length, vals: pn.querySelectorAll('.svc-v, [aria-describedby]').length, text: pn.textContent.replace(/\s+/g, ' ') } : null; });
    await context.close();
    assert(r, 'no #svc-panel'); assert(r.links === 4, `${r.links} links`); assert(r.vals === 0, `${r.vals} value elements in the panel`);
    assert(!/One process|two weeks|15 working days|two days a month|Know whether the AI|Every fix needs|Read about/i.test(r.text), `panel text carries values: ${r.text}`);
  });

  // V5
  const HERO = ['/', '/security/', ...SERVICE_PAGES];
  for (const p of [...HERO, '/privacy/', '/404.html']) await check(`V5 ${p} header action is an outline; at most one filled action in the first screen`, async () => {
    const { page, context } = await open(p); await page.waitForTimeout(600);
    const r = await page.evaluate(() => [...document.querySelectorAll('.btn')].map((e) => {
      const b = e.getBoundingClientRect(), s = getComputedStyle(e), c = s.backgroundColor;
      return { head: !!e.closest('header'), vis: b.width > 0 && b.top < innerHeight && b.bottom > 0, filled: !/^rgba\(0, 0, 0, 0\)$|transparent/.test(c), ring: parseFloat(s.borderTopWidth) >= 2 || parseFloat(s.outlineWidth) >= 2 || /\d+px/.test(s.boxShadow), t: e.innerText.trim() };
    }));
    await context.close();
    const head = r.find((x) => x.head); assert(head, 'no header action');
    assert(!head.filled && head.ring, `header action is not an outline: ${JSON.stringify(head)}`);
    const filled = r.filter((x) => x.vis && x.filled);
    if (HERO.includes(p)) assert(filled.length === 1, `filled actions in the first screen: ${JSON.stringify(filled)}`); else assert(filled.length <= 1, `filled actions: ${JSON.stringify(filled)}`);
  });

  // V6
  await check('V6 no "Distinction", no two/three-week wording, in the built HTML or the text of any page', async () => {
    const bad = [];
    for (const p of ALL) {
      const t = await (await fetch(base + p)).text();
      const m = t.match(/Distinction|\b(two|three|2|3)[- ]weeks?\b/i); if (m) bad.push(`${p}: "${m[0]}"`);
    }
    assert(!bad.length, bad.join('; '));
  });
  await check('V6 the degree sentence appears exactly once on the site, on /about/', async () => {
    const S = 'I hold an MSc in Artificial Intelligence from the University of Liverpool.'; const at = [];
    for (const p of ALL) { const { page, context } = await open(p); const t = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')); await context.close(); for (let i = t.indexOf(S); i >= 0; i = t.indexOf(S, i + 1)) at.push(p); }
    assert(JSON.stringify(at) === JSON.stringify(['/about/']), `degree sentence on: ${JSON.stringify(at)}`);
  });
  for (const [p, want] of [['/services/sprint/', '15 working days'], ['/security/', '20 working days']]) await check(`V6 ${p} says "${want}"`, async () => {
    const { page, context } = await open(p); const t = await page.evaluate(() => document.body.innerText); await context.close();
    assert(t.includes(want), `"${want}" missing`);
  });

  // V7: the "180" caption (what + context) takes at most two lines at 1280x800.
  await check('V7 the 180 caption fits on two lines at 1280x800', async () => {
    const { page, context } = await open('/', { viewport: { width: 1280, height: 800 } }); await page.waitForTimeout(300);
    const n = await page.evaluate(() => {
      const f = document.querySelector('figure.stat[data-fig="w2"] figcaption'); if (!f) return null;
      const r = document.createRange(); r.selectNodeContents(f);
      return new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top / 4))).size;
    });
    await context.close();
    assert(n !== null, 'no figure.stat[data-fig=w2] figcaption'); assert(n <= 2, `caption takes ${n} lines`);
  });

  // V8
  await check('V8 200% text at 320 px: nothing in the results block is clipped or leaves the viewport', async () => {
    const { page, context } = await open(null, { viewport: { width: 320, height: 640 } });
    await page.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'html{font-size:200% !important}'; document.head.append(s); }); });
    await page.goto(base + '/', { waitUntil: 'load' }); await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const h = document.getElementById('results-h'); const sec = h && h.closest('section'); if (!sec) return null;
      const bad = [];
      for (const e of sec.querySelectorAll('*')) {
        const b = e.getBoundingClientRect(); if (!b.width || e.closest('.r-col, .vh, [aria-hidden="true"]')) continue;
        const cs = getComputedStyle(e);
        if (b.right > innerWidth + 1 || b.left < -1) bad.push(`${e.tagName}.${e.className} box ${Math.round(b.left)}..${Math.round(b.right)}`);
        else if (cs.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) bad.push(`${e.tagName}.${e.className} clips ${e.scrollWidth - e.clientWidth}px`);
      }
      return { bad, fs: getComputedStyle(document.documentElement).fontSize, doc: document.documentElement.scrollWidth };
    });
    await context.close();
    assert(r, 'no results section (#results-h)'); assert(r.fs === '32px', `text not enlarged (${r.fs})`);
    assert(!r.bad.length, r.bad.slice(0, 4).join('; ')); assert(r.doc <= 320, `page scrollWidth ${r.doc} > 320`);
  });

  // V9: the timeline band is drawn at load when motion is reduced and when script is off; no text hidden.
  const DRAWN = () => {
    const tl = document.querySelector('figure.tl'); if (!tl) return null;
    const bad = []; const band = tl.querySelector('.tl-band');
    if (!band) return { bad: ['no .tl-band'] };
    const segs = band.querySelectorAll('i'); if (segs.length !== 3) bad.push(`${segs.length} band segments`);
    for (const e of [...segs, ...tl.querySelectorAll('ol li, .tl-cap')]) {
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (parseFloat(cs.opacity) < 0.99) bad.push(`${a.tagName}.${a.className} opacity ${cs.opacity}`);
        if (cs.visibility === 'hidden') bad.push(`${a.tagName}.${a.className} hidden`);
        if (cs.clipPath !== 'none' && (cs.clipPath.match(/[\d.]+/g) || []).some((n) => parseFloat(n) > 0)) bad.push(`${a.tagName}.${a.className} clip-path ${cs.clipPath}`);
      }
      const b = e.getBoundingClientRect(); if (!(b.width > 0 && b.height > 0)) bad.push(`${e.tagName}.${e.className} has no size`);
    }
    return { bad: [...new Set(bad)] };
  };
  for (const [label, o] of [['reduced motion', { reducedMotion: 'reduce' }], ['JavaScript disabled', { javaScriptEnabled: false }]]) await check(`V9 timeline is drawn at load with ${label}`, async () => {
    const { page, context } = await open('/', { viewport: { width: 1280, height: 800 }, ...o });
    await page.evaluate(() => document.querySelector('figure.tl')?.scrollIntoView()).catch(() => {});
    const r = await page.evaluate(DRAWN); await context.close();
    assert(r, 'no figure.tl timeline on Home'); assert(!r.bad.length, r.bad.slice(0, 4).join('; '));
  });

  // V10: visible words of the whole Home page. Counted by a deterministic walk over text nodes; hidden, aria-hidden and digit-roll text is skipped.
  await check('V10 Home visible word count is between 300 and 440', async () => {
    const { page, context } = await open('/'); await page.waitForTimeout(500);
    const n = await page.evaluate(() => {
      let words = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        const e = t.parentElement; if (!e || e.closest('script, style, noscript, template, [hidden], [aria-hidden="true"], .r-col')) continue;
        let on = true; for (let a = e; a && on; a = a.parentElement) { const cs = getComputedStyle(a); on = cs.display !== 'none' && cs.visibility !== 'hidden'; }
        if (!on) continue;
        words += t.data.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
      }
      return words;
    });
    await context.close(); console.log(`     V10 words counted: ${n}`);
    assert(n >= 300 && n <= 440, `${n} visible words (want 300 to 440)`);
  });
}
