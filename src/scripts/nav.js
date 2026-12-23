/* Header navigation.
   1. Phone sheet (below 47.5em): "Menu" opens a full-height sheet under the header; the page behind is inert and
      does not scroll; focus goes to the first entry; Escape or "Menu" closes it and focus returns to "Menu"; a link
      closes it by itself. Opens instantly (used often).
   2. Services disclosure (47.5em and up): WAI-ARIA disclosure navigation, not role=menu. The button toggles the
      panel on click, tap, Enter or Space; Arrow down / Arrow up open it and focus the first / last entry; inside,
      Arrow keys, Home and End move between the four entries; Tab moves on through the page. It closes by itself
      when focus or a press leaves it, on Escape (focus back to the button), or when the window becomes a phone.
      Never opened by hover. Without JS the "Services" link to /#services shows instead (CSS). */
(() => {
  const nav = document.querySelector('.site-head .nav');
  if (!nav) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 47.5em)');
  const shown = (el) => el.offsetParent !== null;

  // ---- phone sheet
  const menuBtn = nav.querySelector('.menu');
  const outside = () => [document.querySelector('.skip'), document.querySelector('main'), document.querySelector('.site-foot')].filter(Boolean);
  const setSheet = (open) => {
    nav.classList.toggle('nav-open', open);
    root.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    outside().forEach((el) => { el.inert = open; });
    if (open) [...nav.querySelectorAll('[data-menu] a')].find(shown)?.focus();
  };
  menuBtn?.addEventListener('click', () => setSheet(menuBtn.getAttribute('aria-expanded') !== 'true'));
  nav.querySelectorAll('[data-menu] a').forEach((a) => a.addEventListener('click', () => { if (phone.matches) setSheet(false); }));

  // ---- Services disclosure
  const li = nav.querySelector('.svc');
  const btn = nav.querySelector('.svc-btn');
  const panel = document.getElementById('svc-panel');
  const links = () => [...panel.querySelectorAll('a')];
  const isOpen = () => btn.getAttribute('aria-expanded') === 'true';
  let closing = 0;
  const byKey = (k) => li.toggleAttribute('data-key', !!k);   // keyboard actions never animate 
  const open = (focus, key) => {
    byKey(key);
    clearTimeout(closing);
    panel.removeAttribute('data-closing');
    panel.setAttribute('data-open', '');
    btn.setAttribute('aria-expanded', 'true');
    if (focus === 'first') links()[0].focus();
    if (focus === 'last') links().at(-1).focus();
  };
  const shut = (refocus, key) => {
    if (!isOpen()) return;
    byKey(key);
    btn.setAttribute('aria-expanded', 'false');
    if (refocus) btn.focus();
    if (reduce.matches || key) { panel.removeAttribute('data-open'); return; }
    panel.setAttribute('data-closing', '');     // 100 ms fade out, then gone (and its links leave the tab order)
    closing = setTimeout(() => { panel.removeAttribute('data-open'); panel.removeAttribute('data-closing'); }, 100);
  };
  btn.addEventListener('click', (e) => (isOpen() ? shut(false, !e.detail) : open(null, !e.detail)));   // detail 0: Enter or Space
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); open('first', true); }
    if (e.key === 'ArrowUp') { e.preventDefault(); open('last', true); }
  });
  panel.addEventListener('keydown', (e) => {
    if (phone.matches) return;
    const l = links(), i = l.indexOf(document.activeElement);
    const go = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
    if (go === undefined || i < 0) return;
    e.preventDefault();
    l[(go + l.length) % l.length].focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (menuBtn?.getAttribute('aria-expanded') === 'true') { setSheet(false); menuBtn.focus(); return; }
    if (isOpen()) shut(li.contains(document.activeElement), true);
  });
  document.addEventListener('pointerdown', (e) => { if (isOpen() && !li.contains(e.target)) shut(false); });
  li.addEventListener('focusout', (e) => { if (isOpen() && e.relatedTarget && !li.contains(e.relatedTarget)) shut(false, true); });   // Tab out
  phone.addEventListener('change', () => { shut(false, true); if (!phone.matches) setSheet(false); });
  addEventListener('pageshow', (e) => { if (e.persisted && isOpen()) { btn.setAttribute('aria-expanded', 'false'); panel.removeAttribute('data-open'); } });   // back/forward cache
  // Keyboard in use: slashes change at once, both ways ; the next real pointer move gives motion back.
  addEventListener('keydown', () => root.classList.add('kbd'), true);
  ['pointermove', 'pointerdown'].forEach((t) => addEventListener(t, (e) => { if (e.pointerType !== 'touch' || t === 'pointerdown') root.classList.remove('kbd'); }, { passive: true, capture: true }));
  root.classList.add('menu-ready');

})();
