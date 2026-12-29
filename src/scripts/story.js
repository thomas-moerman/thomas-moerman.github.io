/* The pinned 15-working-day story. The section grows tall and its stage pins; scroll position walks
   Working day 1 -> 15 -> Later. One petal opens on each of the days 2 to 14, out of the heart, exactly as far as the
   scroll has come: the visitor's hand opens and closes the flower. The position is smoothed, so a mouse wheel's steps
   become one movement, and day, words, rail and petals all read the same number. The field's dust is recruited onto
   the petals. Without script or under reduced motion the section is a plain list beside the full daisy. */
(function () {
  const root = document.documentElement;
  const story = document.querySelector('.story');
  if (!story || !root.classList.contains('js-motion')) return;
  const stage = story.querySelector('.story-stage');
  const chapters = [...story.querySelectorAll('.chapter')];
  const petals = [...story.querySelectorAll('.story-art .sp')], heart = [...story.querySelectorAll('.story-art .sh')];
  const rail = story.querySelector('.story-rail i');
  const num = story.querySelector('.counter .num'), lbl = story.querySelector('.counter .lbl');
  const F = window.daisyField, P = petals.length, EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
  story.classList.add('pinned');      // the flower counts its places from the size it has while pinned; fit() decides if it stays so
  const handle = F && !F.reduce ? F.flower('story', story.querySelector('.story-art svg'), { petals: P, spacing: 10, heart: 0, spin: 0, rot: -Math.PI / 2, inner: 0.22, outer: 0.94, width: 0.46, pace: 3 }) : null;   // traces the drawn petals exactly

  // the whole number slides (the old one up and out, the new one in from below): set as text, so no digit-column
  // gaps in any face. When days pass faster than one can land, it ticks in place instead: a slide that restarts on
  // every day only flickers. The last stop is a word, "Later", in the number's place, so nothing below it moves.
  num.textContent = '';
  let cur = document.createElement('span'); cur.className = 'nv'; cur.textContent = '1'; num.appendChild(cur);
  let lastDay = 1, changed = -1e9;
  function setDay(d) {
    if (d === lastDay) return;
    const up = d > lastDay, now = performance.now(), quick = now - changed < 250, word = d > 15 ? 'Later' : String(d);
    lastDay = d; changed = now;
    const x0 = num.getBoundingClientRect().left;
    lbl.classList.toggle('off', d > 15);
    if (quick) { cur.textContent = word; return; }        // a number still on its way in keeps moving and lands as the newest day
    const dx = x0 - num.getBoundingClientRect().left;     // on short phones the label gives up its room: the old number leaves from where it stood
    num.querySelectorAll('.nv').forEach((n) => { if (n !== cur) n.remove(); });   // never more than two at once
    const old = cur; cur = document.createElement('span'); cur.className = 'nv'; cur.textContent = word; num.appendChild(cur);
    const o = { duration: 380, easing: EASE, fill: 'both' };
    cur.animate([{ transform: `translateY(${up ? 60 : -60}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], o);
    old.animate([{ transform: `translate(${dx}px, 0)`, opacity: 1 }, { transform: `translate(${dx}px, ${up ? -60 : 60}%)`, opacity: 0 }], o).onfinish = () => old.remove();
  }

  // Day 15, going forward: the crew is running. One beat from the heart out through the petals, the hero's own.
  function beat() {
    handle?.beat();
    const a = (el, s, ms, delay) => el.animate([{ scale: 1 }, { scale: s }, { scale: 1 }], { duration: ms, delay, easing: 'ease-in-out' });
    heart.forEach((h) => a(h, 1.12, 600, 0)); petals.forEach((p) => a(p, 1.045, 700, 230));
  }

  // The panel only pins when all of it fits under the header. A phone on its side or doubled text gets the plain list
  // with the full daisy, the same page as without motion; otherwise the pinned panel would cut off its own words.
  let pinned = true;
  function fit() {
    story.classList.add('pinned');
    pinned = stage.firstElementChild.offsetHeight <= stage.clientHeight;
    story.classList.toggle('pinned', pinned);
    if (!pinned) {
      petals.forEach((pt) => { pt.style.opacity = ''; pt.style.transform = `rotate(${pt.dataset.a}deg)`; pt.classList.remove('tuned'); });
      if (handle) handle.set({ strength: 0, active: 0, tune: -1 });
      return;
    }
    place = at(); show(place);
  }
  const at = () => { const r = story.getBoundingClientRect(); return Math.max(0, Math.min(1, -(r.top - 72) / Math.max(1, r.height - stage.offsetHeight))); };
  const FROM = 0.16, TO = 0.66, LATER = 0.84;         // days 2 to 14 take half of the scroll (about 5vh a petal), then day 15, then Later
  let place = 0, raf = 0, last = 0, ch = -1;
  function show(p) {
    const x = Math.max(0, Math.min(P, (p - FROM) / (TO - FROM) * P));     // petals opened so far: one per day
    const c = p < FROM ? 0 : p < TO ? 1 : p < LATER ? 2 : 3;
    setDay(c === 0 ? 1 : c === 1 ? 2 + Math.min(12, Math.floor(x)) : c === 2 ? 15 : 16);
    if (c !== ch) {
      chapters.forEach((el, i) => { el.classList.toggle('on', i === c); el.classList.toggle('past', i < c); });
      petals[2]?.classList.toggle('tuned', c === 3);
      if (ch === 1 && c === 2) beat();
      ch = c;
    }
    petals.forEach((pt, k) => {
      const v = Math.max(0, Math.min(1, x - k)), g = 1 - (1 - v) ** 2;     // opens quickly, then eases to its full length
      pt.style.opacity = g >= 1 ? '' : String(Math.min(1, g * 2) * 0.5); pt.style.transform = `rotate(${pt.dataset.a}deg) scale(${0.35 + 0.65 * g})`;
      if (handle) handle.f.open[k] = g;
    });
    if (rail) { rail.style.transform = `scaleX(${p.toFixed(4)})`; rail.parentElement.classList.toggle('done', p > 0.995); }
    if (handle) {
      const r = story.getBoundingClientRect(), inView = r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4;
      handle.set({ strength: inView ? 1 : 0, active: inView ? Math.ceil(x) : 0, tune: c === 3 ? 2 : -1 });
    }
  }
  function follow(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 1 / 60); last = now;
    const to = at(), d = to - place;
    place = Math.abs(d) < 0.0004 ? to : place + d * (1 - Math.exp(-11 * dt));
    show(place);
    raf = place === to ? 0 : requestAnimationFrame(follow);
  }
  const wake = () => { if (pinned && !raf) { last = 0; raf = requestAnimationFrame(follow); } };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', fit);
  document.fonts?.ready.then(fit);
  fit();
})();
