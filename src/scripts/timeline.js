// Timeline draw-in, once per page view. Without this script, or with reduced motion, the band is static.
// One draw at a time: if the section's seam is still drawing when the timeline comes into view (a jump to #how),
// the band starts once the seam's head has passed the timeline's left edge.
const tl = document.querySelector('.tl');
if (tl && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const r = tl.getBoundingClientRect();
  if (r.top > innerHeight * 0.85) {
    tl.dataset.tl = 'wait';
    // The seam strokes in (CSS or the GL field) when its rule enters the view; note when that happens, with the
    // same margin the field uses. A seam already in view at load is drawn and never delays the band.
    const seam = tl.closest('section')?.querySelector('[data-seam] .rule');
    let seenAt = -1;
    if (seam) {
      const so = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { seenAt = performance.now(); so.disconnect(); } },
        { rootMargin: '0px 0px -52px 0px' });
      if (seam.getBoundingClientRect().top < innerHeight - 52) seenAt = -Infinity; else so.observe(seam);
    }
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect(); // the figure, not the band, is observed: a fully clipped band never reports an intersection
      const since = seenAt === -1 ? (seam && seam.getBoundingClientRect().top < innerHeight ? 0 : Infinity) : performance.now() - seenAt;
      const lag = Math.round(Math.max(0, 420 - since)); // 420 ms: the stroke head is past 75% of the width
      tl.style.setProperty('--tl-lag', lag + 'ms');
      tl.dataset.tl = 'draw';
    }, { threshold: 0.35 });
    io.observe(tl);
  }
}
