// The built site equals the approved daisy design. Strings are transcribed from the approved copy deck, never read from the code.
// Run against a production build (`npm run build`, then `npm run preview`).
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { PRIVATE } from './private.mjs';

const SPRINT = '/services/sprint/';
const ROUTES = ['/', SPRINT, '/call/', '/nope'];   // /nope is the 404 page
const GONE = ['/about/', '/security/', '/privacy/', '/services/chief-ai-officer/', '/services/due-diligence/'];
const PHONE = { width: 390, height: 664 };

const H = {
  '/': { h1: 'Skip the pilot.', h2: ['Many agents do the work. One person says yes.', 'Four ways to begin.', 'From one call to a crew.', 'What other people did with AI.', 'Who builds your crew.', 'Which team comes first?'],
    title: 'daisy · AI agents doing your team’s work, in weeks', description: 'Skip the pilot. Within weeks, AI agents are doing real work for one of your teams.' },
  [SPRINT]: { h1: 'A crew in 15 working days.', h2: ['What your team gets.', 'From one call to real work.', 'Is the Sprint for you?', 'Which team needs it first?'],
    title: 'AI Sprint, 15 working days · daisy', description: 'One team gets a crew of AI agents in 15 working days, in cloud accounts you own.' },
  '/call/': { h1: 'Book a call.', h2: ['What happens next.'],
    title: 'Book a call · daisy', description: 'Book a 1-hour call about a crew of AI agents for one of your teams.' },
};

const CHAPTERS = ['We understand the problem.', 'The crew works fast and securely.', 'Your crew is up and running.', 'You can make small tweaks yourself.'];
const COPY = {
  '/': ['Within weeks, AI agents are doing real work for one of your teams.', 'Book a call',
    'In every crew we build, a person approves before anything is sent, published, deleted or added to your code.',
    'Demonstration', 'A made-up task.', 'Nothing is sent.', 'A customer asks to move a delivery to Friday.',
    'Delivery wanted on Friday.', 'Delivery set for Wednesday.', 'Warehouse closed on Friday. Proposes Monday.', 'Reply ready for you.',
    'Hello. Our warehouse is closed on Friday, so we will deliver on Monday. If that does not suit you, please reply.',
    'Checker: the reply matches the calendar. The customer asked for Friday.', 'Send this reply and move the delivery to Monday?',
    'Needs your yes', 'Waiting for you', 'Runs in your own cloud.', 'See security fixes and training',
    'Sprint, 15 working days', 'Give one team more capacity with a crew of AI agents.', 'Chief AI Officer', 'We work with you 2 days a month.',
    'Due diligence', 'Know whether the AI is real before you invest.', 'Security fixes and training', 'Every fix needs your yes.',
    ...CHAPTERS, 'It works in accounts you own, and only someone at your company can add to your code. When a check fails, the crew stops until someone has read what went wrong.',
    'It works alongside your team, on real tasks.',
    'Public results that people reported about their own work.', '1.5 years',
    'of engineering time, estimated, to update nearly 3,500 files of software tests by hand. With AI, the update took 6 weeks.', 'Reported April 2025.',
    '180', 'software services upgraded by one engineer in a month', 'Earlier, in mid-2025, three engineers had done about 50 in a quarter.',
    '2,500', 'code changes made live by one person in a month', 'By their own count, reported September 2026.',
    'Our founder, Thomas Moerman, holds an MSc in Artificial Intelligence and spent years in a sector where nothing counts until it’s checked.',
    'The first step is a 1-hour call.', 'Which team, and what does it do?', 'pickdaisy.ai'],
  [SPRINT]: ['You pick one team. A crew of AI agents takes on its work, in cloud accounts you own.',
    'A working crew of AI agents.', 'A one-page security sheet for that crew.',
    'You pick one team, then describe its work to us on a 1-hour call.', 'We understand the problem.',
    'The crew works on your team’s real tasks, in cloud accounts you own, such as your Azure, AWS or Google account. If you have none, we set one up in your name.',
    'Your crew is up and running.',
    'Each crew checks its own work. When a check fails, the crew stops until someone has read what went wrong. In every crew we build, a person approves before anything is sent, published, deleted or added to your code.',
    'Yes, if one of your teams has more work than time.', 'The first step is a 1-hour call.', 'Which team, and what does it do?', 'pickdaisy.ai'],
  '/call/': ['Tell us about one team’s work.', 'Which team, and what does it do?',
    'One or two sentences. Add how often the work happens and how many people do it. Leave out other people’s names and anything confidential.',
    'Your name', 'Company (optional)', 'How did you hear about daisy? (optional)', 'It tells us which posts and introductions work.',
    'You send the email.', 'We reply to arrange a 1-hour call.', 'On the call, we talk about your team’s work.', 'pickdaisy.ai'],
};
// No form server: the button opens the visitor's mail app. Without script, one line with the address replaces the note and button.
const MAIL = 'thomas@pickdaisy.ai';
const CALL_NOTE = 'Your email app opens with your answers filled in. Nothing is sent until you send the email.';
const CALL_NOJS = `Email us at ${MAIL}. Tell us your name, which team, and what it does.`;

const NEVER = [/compliant/i, /certified/i, /\baudit/i, /NIS2/i, /pentest/i, /24\/7/, /safe from day one/i, /It works\. Already\./i,
  /\[(CONFIRM|REVIEW|UNVERIFIED|COPY)/, /lorem ipsum/i, /Alex Example|alex@example\.com|mockup/i, /\/home\/[a-z]/, ...PRIVATE];
const GENERATOR = /<meta[^>]+name=["']generator["']/i;

export default async function ({ base, check, open, assert, norm }) {
  const same = (got, want, what) => assert(JSON.stringify(got) === JSON.stringify(want), `${what}\n got  ${JSON.stringify(got)}\n want ${JSON.stringify(want)}`);
  const withPage = async (path, opts, fn) => {
    const o = await open(path, opts);
    o.context.setDefaultTimeout(15000);
    try { return await fn(o.page, o); } finally { await o.context.close(); }
  };
  const settled = (page) => page.evaluate(async () => { await document.fonts.ready; });
  const headings = (page, tag) => page.locator(tag).filter({ visible: true }).allTextContents().then((a) => a.map(norm));
  // Which of `texts` no visible element carries. `inView` also asks for it to be wholly inside the window.
  const unseen = (page, texts, inView = false) => page.evaluate(([texts, inView]) => {
    const n = (s) => s.replace(/\s+/g, ' ').trim();
    const visible = (el) => {
      for (let e = el, o = 1; e; e = e.parentElement) {
        const s = getComputedStyle(e); o *= Number(s.opacity);
        if (s.display === 'none' || s.visibility === 'hidden' || o < 0.9) return false;
      }
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1 && (!inView || (r.top >= 0 && r.bottom <= innerHeight));
    };
    const all = [...document.querySelectorAll('body, body *:not(script, style, template)')];
    return texts.filter((t) => !all.some((el) => n(el.textContent).includes(t)
      && ![...el.children].some((c) => n(c.textContent).includes(t)) && visible(el)));
  }, [texts, inView]);
  const demoReady = async (page) => {
    await settled(page);
    await page.getByRole('list', { name: 'The crew’s steps' }).evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  };
  const asks = (page) => page.getByRole('heading', { name: 'Needs your yes' }).waitFor({ timeout: 20000 });

  // Routes
  for (const p of Object.keys(H)) await check(`D1 ${p} is 200 with the approved h1, sections in order, and head`, () => withPage(p, {}, async (page, { res }) => {
    assert(res.status() === 200, `status ${res.status()}`);
    same(await headings(page, 'h1'), [H[p].h1], 'h1');
    same(await headings(page, 'h2'), H[p].h2, 'h2 order');
    const head = await page.evaluate(() => [document.title, document.querySelector('meta[name=description]')?.content,
      document.querySelector('link[rel=canonical]')?.href, document.querySelector('meta[property="og:url"]')?.content, document.documentElement.lang]);
    const url = `https://pickdaisy.ai${p}`;
    same(head, [H[p].title, H[p].description, url, url, 'en-GB'], 'title, description, canonical, og:url, lang');
  }));
  for (const p of GONE) await check(`D2 old page ${p} is gone`, async () => {
    const r = await fetch(base + p); assert(r.status === 404, `status ${r.status}`);
  });
  await check('D3 an unknown address is a daisy 404 with a way home', () => withPage('/nope', {}, async (page, { res }) => {
    assert(res.status() === 404, `status ${res.status()}`);
    assert((await headings(page, 'h1')).length === 1, 'no h1');
    assert(await page.getByRole('link', { name: 'daisy, home' }).first().isVisible(), 'no daisy home link');
  }));

  // Every page complete without script, and with reduced motion
  for (const p of Object.keys(H)) for (const [mode, opts] of [['no script', { javaScriptEnabled: false }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
    await check(`D4 ${p} is complete with ${mode}`, () => withPage(p, opts, async (page) => {
      await settled(page);
      const call = p !== '/call/' ? [] : mode === 'no script' ? [CALL_NOJS] : [CALL_NOTE, 'Open email app'];
      same(await unseen(page, [...COPY[p], ...call]), [], 'approved strings not visible');
      if (p === '/call/') assert(await page.getByLabel('Work email').count() === 0, 'there is still a work email field');
      if (p === '/call/' && mode === 'no script') {
        same(await unseen(page, [CALL_NOTE]), [CALL_NOTE], 'the note promises a button that needs script');
        assert(await page.getByRole('button', { name: 'Open email app' }).count() === 0, 'a button that cannot work is shown');
        assert(await page.locator(`a[href^="mailto:${MAIL}"]`).filter({ visible: true }).count() > 0, 'the address is not a mail link');
      }
      // No software-rendered motion floor: only "nothing is still animating".
      if (mode === 'reduced motion') await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running'), null, { timeout: 5000 });
    }));
  }
  await check('D5 reduced motion: a chosen task stands finished and its approval works', () => withPage('/', { reducedMotion: 'reduce' }, async (page) => {
    await page.getByRole('button', { name: 'Finance', exact: true }).click();
    await page.getByRole('button', { name: 'Approve reply and hold payment' }).click();
    await page.getByText('Approved. A real crew would send the reply and hold the payment.').waitFor();
  }));

  // Banned words, old brand, first person, generator tag
  for (const p of ROUTES.concat('/call/?offer=caio')) await check(`D6 ${p} has no t/m, "I", never-list words or generator tag`, async () => {
    const html = await (await fetch(base + p)).text();
    let shipped = html;
    for (const [, u] of html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|svg))(?:\?[^"]*)?"/g)) {
      const r = await fetch(new URL(u, base + p));
      assert(r.ok, `asset ${u} is ${r.status}`);
      shipped += '\n' + await r.text();
    }
    const hit = [...NEVER, GENERATOR].filter((r) => r.test(shipped)).map((r) => (PRIVATE.includes(r) ? 'a private term' : String(r)));
    same(hit, [], 'found in shipped HTML, CSS or JS');
    // Visitor text, hidden variants included. Quoted demo messages (blockquote) are the sender's words, so "I" is allowed there.
    const words = await withPage(p, { javaScriptEnabled: false }, (page) => page.evaluate(() => {
      const d = document.documentElement.cloneNode(true);
      d.querySelectorAll('blockquote, style, script:not([type="application/ld+json"])').forEach((e) => e.remove());
      const walk = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), out = [];
      while (walk.nextNode()) out.push(walk.currentNode.data);
      d.querySelectorAll('[content], [aria-label], [alt], [title], [placeholder]').forEach((e) => ['content', 'aria-label', 'alt', 'title', 'placeholder'].forEach((a) => out.push(e.getAttribute(a) || '')));
      // The email template is written as the visitor, so its two first-person lines are theirs.
      return out.join('\n').replace(/I’d like to book a 1-hour call\.|How I heard about daisy:/g, '');
    }));
    const old = words.match(/(?<![\w/])t\/m(?![\w/])/i), me = words.match(/.{0,30}\b(I|I[’'](m|ll|ve|d)|[Mm]e|[Mm]y)\b.{0,30}/);
    assert(!old, 'the old name t/m is still there');
    assert(!me, `first-person singular: "${me?.[0]}"`);
  });

  // Links
  await check('D7 every link leads somewhere; offers go to Sprint and Call; no privacy link yet', async () => {
    const links = [];
    for (const p of ROUTES) await withPage(p, {}, async (page) => {
      links.push(...await page.locator('a[href]').evaluateAll((a, from) => a.map((e) => ({ from, raw: e.getAttribute('href'), url: e.href, name: e.textContent.replace(/\s+/g, ' ').trim() })), p));
    });
    const bad = links.filter((l) => l.raw === '#' || l.raw === '' || /privacy/i.test(l.name + l.raw)).map((l) => `${l.from}: "${l.name}" -> "${l.raw}"`);
    const ids = new Map();
    const idsOn = async (path) => {
      if (!ids.has(path)) ids.set(path, await withPage(path, {}, async (page, { res }) => ({ ok: res.ok(), list: await page.locator('[id]').evaluateAll((e) => e.map((x) => x.id)) })));
      return ids.get(path);
    };
    for (const l of links) {
      const u = new URL(l.url);
      if (u.protocol === 'mailto:' && u.pathname === MAIL) continue;
      // A same-page anchor (the skip link, on the 404 page too) only needs its target on that page.
      if (l.raw.startsWith('#')) { if (l.raw !== '#' && !(await idsOn(l.from)).list.includes(l.raw.slice(1))) bad.push(`${l.from}: "${l.name}" -> no ${l.raw} on the page`); continue; }
      if (u.origin !== new URL(base).origin) { bad.push(`${l.from}: leaves the site: ${l.raw}`); continue; }
      const key = u.pathname, target = await idsOn(key);
      if (!target.ok) bad.push(`${l.from}: "${l.name}" -> ${key} is not 200`);
      else if (u.hash && !target.list.includes(u.hash.slice(1))) bad.push(`${l.from}: "${l.name}" -> no ${u.hash} on ${key}`);
    }
    for (const [name, to] of [['Sprint, 15 working days', SPRINT], ['Chief AI Officer', '/call/'], ['Due diligence', '/call/'], ['Security fixes and training', '/call/']]) {
      if (!links.some((l) => l.from === '/' && l.name === name && new URL(l.url).pathname === to)) bad.push(`/: offer "${name}" does not link to ${to}`);
    }
    same([...new Set(bad)], [], 'bad links');
  });

  // Layout and console, scrolled end to end with motion on
  for (const p of ROUTES) await check(`D8 ${p} no sideways scroll at 320/390/1280 and no console errors`, async () => {
    for (const [width, height] of [[320, 568], [390, 664], [1280, 800]]) await withPage(p, { viewport: { width, height } }, async (page) => {
      await settled(page);
      await page.evaluate(async () => {
        const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo({ top: y, behavior: 'instant' }); await frame(); await frame(); }
      });
      const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      assert(sw <= cw, `${width}px: scrollWidth ${sw} > ${cw}`);
      // A page that clips sideways never scrolls there, so also ask whether any text or control is cut off.
      same(await page.locator('h1, h2, h3, p, li, a, button, label, input, textarea').filter({ visible: true }).evaluateAll((els) => els
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.right > document.documentElement.clientWidth + 1 || r.left < -1); })
        .map((e) => e.textContent.trim().slice(0, 40))), [], `${width}px: cut off sideways`);
      // The 404 document itself is logged as a failed load; that one is expected.
      const errors = page.errors.filter((e) => !(p === '/nope' && /404/.test(e) && e.endsWith('/nope')));
      same(errors, [], `${width}px console`);
    });
  });

  // Phone menu
  await check('D15 phone menu opens, closes on Escape and leaves the page usable', () => withPage('/', { viewport: PHONE }, async (page) => {
    const button = page.getByRole('banner').getByRole('button', { name: /^(Menu|Close)$/ });
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Services' });
    const focused = (el) => el.evaluate((e) => e === document.activeElement);
    await button.click();
    await link.waitFor();
    same(await button.getAttribute('aria-expanded'), 'true', 'aria-expanded when open');
    await page.waitForFunction(() => document.activeElement?.closest('nav'));
    assert(await focused(link), 'focus is not on the first menu link');
    await page.keyboard.press('Escape');
    await link.waitFor({ state: 'hidden' });
    same(await button.getAttribute('aria-expanded'), 'false', 'aria-expanded after Escape');
    assert(await focused(button), 'focus did not return to the menu button');
    await page.mouse.wheel(0, 500);
    await page.waitForFunction(() => scrollY > 0);
    await page.getByRole('main').getByRole('link', { name: 'Book a call' }).first().click();
    await page.waitForURL((u) => u.pathname === '/call/');
  }));

  // Demo
  for (const viewport of [{ width: 1280, height: 800 }, PHONE]) await check(`D9 demo at ${viewport.width}px: asks, approve, undo, nothing below moves`, () => withPage('/', { viewport }, async (page) => {
    await demoReady(page);
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('h3')].find((h) => h.textContent.trim() === 'Runs in your own cloud.');
      if (!el) throw new Error('no "Runs in your own cloud." heading');
      const y = () => el.getBoundingClientRect().top + scrollY, start = y();
      window.__moved = 0;
      (function tick() { window.__moved = Math.max(window.__moved, Math.abs(y() - start)); requestAnimationFrame(tick); })();
    });
    await asks(page);
    await page.getByRole('button', { name: 'Approve reply and delivery' }).click();
    await page.getByText('Approved. A real crew would send the reply and move the delivery.').waitFor();
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByText('Undone. Nothing was sent. The delivery stays on Wednesday.').waitFor();
    await page.getByRole('button', { name: 'Software', exact: true }).click();
    await asks(page);
    const moved = await page.evaluate(() => window.__moved);
    assert(moved <= 1, `content under the demo moved ${moved.toFixed(1)}px`);
  }));
  await check('D10 the demo never fills the team field; what the visitor types reaches the call page', () => withPage('/', {}, async (page) => {
    await demoReady(page);
    await asks(page);
    await page.getByRole('button', { name: 'Approve reply and delivery' }).click();
    await page.getByRole('button', { name: 'Finance', exact: true }).click();
    await asks(page);
    const field = page.getByLabel('Which team, and what does it do?');
    assert(await field.inputValue() === '', `demo wrote "${await field.inputValue()}" in the team field`);
    const typed = 'Example team, matching invoices.';
    await field.fill(typed);
    await page.getByRole('main').getByRole('button', { name: 'Book a call' }).click();
    await page.waitForURL((u) => u.pathname === '/call/');
    assert(!new URL(page.url()).search, `typed text is in the address: ${page.url()}`);
    await page.waitForFunction((t) => [...document.querySelectorAll('textarea')].some((e) => e.value === t), typed);
  }));

  // Story
  await check('D11 story pins at 390x664 and walks its chapters', () => withPage('/', { viewport: PHONE }, async (page) => {
    await settled(page);
    const h2 = page.getByRole('heading', { name: 'From one call to a crew.' });
    const tops = [];
    for (const [at, chapter] of [[0.05, CHAPTERS[0]], [0.4, CHAPTERS[1]], [0.75, CHAPTERS[2]], [0.97, CHAPTERS[3]]]) {
      await h2.evaluate((h, at) => { const s = h.closest('section'); scrollTo({ top: s.getBoundingClientRect().top + scrollY + at * (s.offsetHeight - innerHeight), behavior: 'instant' }); }, at);
      let missing;
      for (const end = Date.now() + 5000; (missing = await unseen(page, ['From one call to a crew.', chapter], true)).length && Date.now() < end;) await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
      same(missing, [], `at ${at} of the section, not in view`);
      tops.push(Math.round((await h2.boundingBox()).y));
    }
    assert(Math.abs(tops[1] - tops[2]) <= 2, `stage does not pin: heading top ${tops.join(', ')}`);
  }));

  // Call form. A mailto: navigation shows up as a page request that the browser never sends anywhere; headless Chromium
  // has no handler for it, so no mail app opens. The page has to navigate (location or a link): window.open is not seen.
  const TEAM = 'Which team, and what does it do?';
  const send = (page) => page.getByRole('button', { name: 'Open email app' }).click();
  await check('D12 call: empty send marks the two required fields, focuses the first wrong one and opens nothing', () => withPage('/call/', {}, async (page) => {
    const mails = [];
    page.on('request', (r) => { if (r.url().startsWith('mailto:')) mails.push(r.url()); });
    await send(page);
    await page.getByText('Two things to fix').waitFor();
    const focusOn = async (label) => assert(await page.getByLabel(label).evaluate((e) => e === document.activeElement), `focus is not on the first wrong field, "${label}"`);
    await focusOn(TEAM);
    for (const [label, msg] of [[TEAM, 'Enter which team it is and what it does, for example: finance, matching supplier invoices to orders.'], ['Your name', 'Enter your name.']]) {
      assert(await page.getByLabel(label).getAttribute('aria-invalid') === 'true', `${label} not marked`);
      assert(await page.getByText(msg).first().isVisible(), `missing message: ${msg}`);
    }
    same(await page.locator('[aria-invalid="true"]').count(), 2, 'fields marked');
    await page.getByLabel(TEAM).fill('Example team.');
    await page.getByLabel('Your name').focus();
    await page.getByText('One thing to fix').waitFor();
    await send(page);
    await focusOn('Your name');
    same(mails, [], 'opened the mail app with a required field empty');
  }));
  const long = `R&D: 50% of invoices + orders, #3 = "late"?\nSecond line. ${'Example work. '.repeat(400)}end`;
  for (const [name, a, tail] of [
    ['every answer, a long one included', { team: long, name: 'Zoë Example', company: 'Example & Co.', heard: 'A friend + a post' }, (a) => `How I heard about daisy: ${a.heard}\n\nThank you,\n${a.name}\n${a.company}`],
    ['only the required answers', { team: 'Example team, matching invoices.', name: 'Test Person', company: '', heard: '' }, (a) => `Thank you,\n${a.name}`],
  ]) await check(`D13 call: ${name} go into an email to ${MAIL}; no server, fields kept`, () => withPage('/call/', {}, async (page) => {
    const fields = [[TEAM, a.team], ['Your name', a.name], ['Company (optional)', a.company], ['How did you hear about daisy? (optional)', a.heard]];
    for (const [label, v] of fields) await page.getByLabel(label).fill(v);
    await settled(page);
    const mails = [], sent = [];
    page.on('request', (r) => {
      if (r.url().startsWith('mailto:')) mails.push(r.url());
      else if (!(r.url().startsWith(base) && ['font', 'image', 'stylesheet'].includes(r.resourceType()))) sent.push(`${r.method()} ${r.url().slice(0, 80)}`);
    });
    await send(page);
    await page.getByRole('status').filter({ hasText: 'Did you send the email?' }).waitFor();
    same(await unseen(page, ['Did you send the email?', `If not, send it from your email app. If no email opened, send your answers to ${MAIL}. They’re still on this page.`]), [], 'after the button');
    same(mails.length, 1, 'mail links opened');
    const [to, query = ''] = mails[0].slice('mailto:'.length).split('?');
    same(decodeURIComponent(to), MAIL, 'recipient');
    // Mail apps read "+" literally and need CRLF (RFC 6068), so the values must be percent-encoded.
    assert(!/(?<!%0D)%0A/i.test(query), 'a line break is not sent as %0D%0A');
    const q = Object.fromEntries(query.split('&').map((kv) => kv.split('=').map(decodeURIComponent)));
    same(Object.keys(q).sort(), ['body', 'subject'], 'mail fields');
    same(q.subject, 'Book a call', 'subject');
    const lines = (t) => t.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    same(lines(q.body), lines(`Hello,\n\nI’d like to book a 1-hour call.\n\n${TEAM}\n${a.team}\n\n${tail(a)}`), 'body');
    same(sent, [], 'requests to a server');
    for (const [label, v] of fields) same(await page.getByLabel(label).inputValue(), v, `${label} after the button`);
    assert(await page.getByText(/Request sent|We’ll reply to arrange the call/).filter({ visible: true }).count() === 0, 'claims the request was sent');
  }));

  // Cloudflare
  await check('D14 build output and config are deployable to pickdaisy.ai', async () => {
    const root = new URL('../../', import.meta.url);
    const file = ['wrangler.jsonc', 'wrangler.json', 'wrangler.toml'].find((f) => existsSync(new URL(f, root)));
    assert(file, 'no wrangler config at the repo root');
    const cfg = readFileSync(new URL(file, root), 'utf8').replace(/^\s*(\/\/|#).*$/gm, '');
    assert(/["']pickdaisy\.ai["']/.test(cfg) && /custom_domain["']?\s*[:=]\s*true/.test(cfg), `${file}: no custom_domain route for pickdaisy.ai`);
    assert(/not_found_handling["']?\s*[:=]\s*["']404-page["']|["']?\bmain["']?\s*[:=]/.test(cfg), `${file}: nothing serves the 404 page`);
    assert(existsSync(new URL('dist/', root)), 'no dist/: not built');
    const built = readdirSync(new URL('dist/', root), { recursive: true }).map(String);
    for (const f of ['404.html', 'index.html', 'call/index.html', 'services/sprint/index.html']) {
      assert(built.some((b) => b === f || b === `client/${f}`), `dist has no ${f}`);
    }
  });
}
