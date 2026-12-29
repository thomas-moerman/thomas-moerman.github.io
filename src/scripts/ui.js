/* daisy: the petal system (button bloom and release, phone menu), the way to the Sprint page and the hero bloom.
   Runs after field.js. Every effect has a still path: no script = the HTML as written,
   reduced motion = no movement, touch = no hover effects. */
(function () {
  const root = document.documentElement;
  const motion = root.classList.contains('js-motion');
  const F = window.daisyField;

  /* Phone menu: the panel blooms from the button; petals cross into a close mark. Escape and links close it. */
  const menu = document.querySelector('.menu'), nav = document.getElementById('main-nav');
  if (menu && nav) {
    const set = (open) => {
      const r = menu.getBoundingClientRect();
      nav.style.setProperty('--mx', r.left + r.width / 2 + 'px'); nav.style.setProperty('--my', r.top + r.height / 2 + 'px');
      menu.setAttribute('aria-expanded', String(open)); root.classList.toggle('menu-open', open);
      menu.querySelector('.ml').textContent = open ? 'Close' : 'Menu';
      document.querySelectorAll('.skip, main, .site-foot').forEach((el) => { el.inert = open; });   // the page behind takes no focus and no taps while the menu covers it
      if (open) nav.querySelector('a')?.focus({ preventScroll: true });
    };
    menu.addEventListener('click', () => set(menu.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { set(false); menu.focus(); } });
    matchMedia('(min-width: 56em)').addEventListener('change', (e) => { if (e.matches && root.classList.contains('menu-open')) set(false); });   // a phone turned on its side has no menu: the page must not stay inert
  }

  /* Phone header: "Book a call" stands beside Menu once the page's first one has scrolled away, and leaves when it is
     back. Not on the call page (no such link there), and not where doubled text leaves no room for it. */
  const cta = document.querySelector('.head-cta'), first = document.querySelector('.hero .btn, .phero .pitch .btn');
  if (cta && first) new IntersectionObserver((es) => {
    const e = es[es.length - 1], rem = parseFloat(getComputedStyle(root).fontSize);
    root.classList.toggle('cta-on', !e.isIntersecting && e.boundingClientRect.top < 100 && innerWidth >= 22.5 * rem);
  }, { rootMargin: '-72px 0px 0px 0px' }).observe(first);

  /* The close asks which team comes first. The answer goes along to the call page in this tab's own storage: never in
     the address, never to a server. Storage refused = the call page opens with an empty field, nothing else changes. */
  const NEXT = 'daisy-team', closing = document.querySelector('.close-form'), teamField = document.getElementById('f-team');
  closing?.addEventListener('submit', (e) => {
    e.preventDefault();
    try { sessionStorage.setItem(NEXT, document.getElementById('c-team').value.trim()); } catch { /* storage is off */ }
    location.assign(closing.action);
  });
  if (teamField && !teamField.value) try { teamField.value = sessionStorage.getItem(NEXT) || ''; } catch { /* storage is off */ }

  /* Book a call: the petal mark lets a few petals go into the field. With a mouse they leave on the press itself, by
     touch or keyboard on the click (a finger that starts a scroll on the button is not a press). The link never waits. */
  document.querySelectorAll('.btn[data-burst]').forEach((b) => {
    let pressed = false;
    const puff = () => { const m = b.querySelector('.bm').getBoundingClientRect(); F?.burst(m.left + m.width / 2, m.top + m.height / 2, 9); };
    b.addEventListener('pointerdown', (e) => { pressed = e.pointerType === 'mouse' && e.button === 0; if (pressed) puff(); });
    b.addEventListener('click', () => { if (!pressed) puff(); pressed = false; });
  });

  /* To the Sprint page: "15 working days" stands in both, so those words travel (base.css). Named on the click only, so any
     other link stays a plain crossfade. The class stays with the page, so Back brings the words home. */
  document.querySelector('.offer:first-child a')?.addEventListener('click', () => root.classList.add('glide'));

  /* Sprint steps: each petal marker fills as its step reaches the middle of the window. */
  document.querySelectorAll('.run li').forEach((li) => {
    const p = li.querySelector('.p'); if (!p) return;
    if (!motion) { p.classList.add('on'); return; }
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { p.classList.add('on'); io.disconnect(); } }, { rootMargin: '0px 0px -45% 0px' });
    io.observe(li);
  });

  /* The hero bloom: dust gathers into a daisy around its heart, petal by petal; scrolling away scatters it. */
  const bloom = document.querySelector('.bloom[data-flower]');
  if (bloom && F && !F.reduce) {
    const o = JSON.parse(bloom.dataset.flower || '{}');
    const h = F.flower('hero', bloom.querySelector('.poster') || bloom, Object.assign(o, { pace: 3.6 }));   // the drawing's box, not the caption's
    const P = o.petals || 13, tLoad = performance.now() + (o.delay || 500);
    let t0 = tLoad, rampMs = 500, stepMs = 100, returning = false;
    bloom.classList.add('live');
    // hand-over: each drawn petal fades as its own dust petal arrives (petal k starts at tLoad + k * 110 ms and
    // takes ~1.1 s to gather), so there is never an empty moment. Where the drawing stays (--poster-live 1), nothing fades.
    const keep = parseFloat(getComputedStyle(bloom).getPropertyValue('--poster-live')) || 0;
    const pts = [...bloom.querySelectorAll('.poster .pt')], dots = [...bloom.querySelectorAll('.poster .pd')];
    const base = pts[0] ? parseFloat(getComputedStyle(pts[0]).opacity) || 1 : 1;
    let handed = keep >= 1, inked = -1;
    // Stillness: movement in the hero (pointer travel over 24 px, a touch, any scroll) lets the daisy go. After 0.5 s
    // of stillness the petals around it turn to face the heart; after 1.6 s they are drawn back in, slowly.
    const hero = bloom.closest('.hero, .phero') || bloom.parentElement;
    const IDLE = 1600, TURN = 500;
    let lastMove = -1e9, mx = -1, my = -1, ax = -1e4, ay = -1e4, sy = scrollY, st = 0, sv = 0;
    const inHero = (x, y) => { const r = hero.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    const moved = (x, y, now) => { lastMove = now; mx = x; my = y; };
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !inHero(e.clientX, e.clientY)) return;
      if (Math.hypot(e.clientX - ax, e.clientY - ay) > 24) { ax = e.clientX; ay = e.clientY; moved(e.clientX, e.clientY, performance.now()); }
    }, { passive: true });
    addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t && inHero(t.clientX, t.clientY)) moved(t.clientX, t.clientY, performance.now()); }, { passive: true });
    addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t && inHero(t.clientX, t.clientY)) moved(t.clientX, t.clientY, performance.now()); }, { passive: true });
    addEventListener('scroll', () => { const n = performance.now(); sv = (scrollY - sy) / Math.max(16, Math.min(200, n - st)) * 1000; sy = scrollY; st = n; moved(-1, -1, n); }, { passive: true });
    (function tick(now) {
      if (!handed) {
        let all = true;
        pts.forEach((pt, i) => { const f = Math.max(0, Math.min(1, (now - tLoad - i * 110 * (P / pts.length) - 1100) / 900)); pt.style.opacity = String(base * (1 - f * (1 - keep))); if (f < 1) all = false; });
        const fh = Math.max(0, Math.min(1, (now - tLoad - 1400) / 1200)); dots.forEach((d) => { d.style.opacity = String(1 - fh * (1 - keep)); });
        handed = all && fh >= 1;
      }
      const r = (bloom.querySelector('.poster') || bloom).getBoundingClientRect();
      const vis = Math.max(0, Math.min(1, 1 + r.top / (r.height * 0.55)));     // 1 in place, 0 when 55% scrolled past
      const ramp = Math.max(0, Math.min(1, (now - t0) / rampMs));
      const shown = Math.max(0, Math.min(P, Math.floor((now - t0) / stepMs)));
      h.magnet(now - lastMove > TURN && vis > 0.6);
      if (!h.spent()) {
        // the first bloom always finishes; after that (and during any return) movement lets it go at once
        const mayLet = returning || h.whole() || now > tLoad + 3200;
        if (mayLet && now - lastMove < 60 && lastMove > t0) {
          if (mx >= 0) h.release(mx, my);                                                // from the hand, on its wind
          else h.release(r.left + r.width / 2, sv > 0 ? r.bottom : r.top, 0, -sv);        // a scroll: the page pulls it along
        } else h.set({ strength: ramp * vis, active: vis > 0.35 ? shown : 0 });
      } else if (now - lastMove > IDLE && vis > 0.6) {
        h.regather({ pace: 1.25 }); t0 = now; rampMs = 1600; stepMs = 135; returning = true;   // slow and calm: about 5 s
      }
      const share = h.spent() ? 0 : h.share();
      // where the drawing stays (the plate), its ink is strong only while the crew is there
      if (keep >= 1) { inked = inked < 0 ? 0 : inked + (share - inked) * 0.06; const v = (base * (0.85 + 0.4 * inked)).toFixed(3); if (pts[0].style.opacity !== v) pts.forEach((p) => { p.style.opacity = v; }); }
      requestAnimationFrame(tick);
    })(performance.now());
  }
  window.daisyUI = true;   // if this file never got here, the head script takes the motion class away: the still page
})();
