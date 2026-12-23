/* Result figures. Rule: a figure that has ever been seen in this browser never shows a value below its true
   value again. State: localStorage "tm.seen.<id>" = "1", written the moment a figure starts its one roll
   (so a reload during the roll is already "seen").
   - seen, or storage blocked, or no motion: the HTML's true figure, never touched. Without motion the
     value is on screen from the start, so seen = any part of the value (.roll) on screen;
   - not seen, in view at load: zeros while its unit is still invisible, then one roll that starts with
     the unit's fade (its arrival under the stroke head);
   - not seen, below the fold: transparent until 40% of it is on screen, then fade and roll.
   The digits are aria-hidden; a visually hidden sibling carries the true value.
   Markup: <figure data-fig="w1"> ... <span class="roll" data-value="1.5">1.5</span> ... </figure> */
(function () {
  const root = document.documentElement;
  const motion = root.classList.contains('js-motion');
  const seen = (id) => { try { return localStorage.getItem('tm.seen.' + id) === '1'; } catch (e) { return true; } };
  ['f1', 'f2', 'f3'].forEach((id) => { try { localStorage.removeItem('tm.seen.' + id); } catch (e) { /* storage blocked */ } });   // keys of the retired figures
  const mark = (id) => { try { localStorage.setItem('tm.seen.' + id, '1'); } catch (e) { /* storage blocked: nothing rolls next time either */ } };

  function build(el) {
    const value = el.dataset.value;
    el.setAttribute('aria-hidden', 'true');   // screen readers read the sibling with the true figure
    const sr = document.createElement('span'); sr.className = 'vh'; sr.textContent = value; el.after(sr);
    el.textContent = '';
    for (const ch of value) {
      if (/\d/.test(ch)) {
        const col = document.createElement('span'); col.className = 'r-col';
        const strip = document.createElement('span'); strip.className = 'r-strip';
        for (let d = 0; d <= 9; d++) { const s = document.createElement('span'); s.dataset.d = d; strip.appendChild(s); }
        col.appendChild(strip); el.appendChild(col);
      } else { const s = document.createElement('span'); s.className = 'r-sym'; s.textContent = ch; el.appendChild(s); }
    }
  }
  function land(el, value, delay, instant) {
    const digits = [...value].filter((c) => /\d/.test(c));
    el.querySelectorAll('.r-strip').forEach((strip, i) => {
      strip.style.transitionDuration = instant ? '0ms' : 1100 + i * 140 + 'ms';
      strip.style.transitionDelay = instant ? '0ms' : delay + 'ms';
      strip.style.transform = `translateY(${-digits[i] * 10}%)`;
    });
  }
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  // delays[i]: ms after tmT0 when figure i appears (its unit's CSS fade uses the same --d)
  window.tmFigures = function (delays) {
    document.querySelectorAll('[data-fig]').forEach((fig, i) => {
      const id = fig.dataset.fig, n = fig.querySelector('.roll');
      if (!n) return;
      if (!motion) {
        if (inView(n)) { mark(id); return; }
        const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); mark(id); } });
        io.observe(n);
        return;
      }
      if (seen(id)) return;
      // Late script: the unit's CSS fade runs on the page clock, not on this script. If the fade has
      // already begun (or the visitor scrolled the figure into view before this script ran), the true value is
      // on screen: it is never zeroed and rolled again. It counts as seen.
      const lead = (delays[i] || 0) - (performance.now() - (window.tmT0 || 0));
      if (inView(fig) && lead < 34) { mark(id); return; }   // 34 ms: two frames to zero the digits before the fade
      build(n);
      land(n, n.dataset.value.replace(/\d/g, '0'), 0, true);
      void n.offsetHeight;
      if (inView(fig)) {
        land(n, n.dataset.value, lead, false);
        setTimeout(() => mark(id), lead);
        return;
      }
      fig.classList.add('wait');
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        fig.classList.remove('wait');
        fig.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        mark(id);
        land(n, n.dataset.value, 0, false);
      }), { threshold: 0.4 });
      io.observe(fig);
    });
  };
})();
