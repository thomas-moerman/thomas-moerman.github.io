/* Runs in the head, before first paint. Sets the clock every entrance shares (tmT0) and whether motion runs
   (.js-motion). The hero stroke always starts in CSS on that clock, and the field takes it over at the same head
   position when it mounts, so a late or failed script never shows a drawn band that then disappears. */
(function () {
  var d = document.documentElement;
  window.tmT0 = performance.now();
  d.classList.add('js');
  // if the page script fails to load, behave as without scripts: the nav stays visible, the form stays disabled
  addEventListener('error', function (e) {
    if (e.target && e.target.tagName === 'SCRIPT' && !d.classList.contains('menu-ready')) d.classList.remove('js');
  }, true);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  d.classList.add('js-motion');
  // arriving through a view transition: the headline is already carried over, so its words do not rise again
  addEventListener('pagereveal', function (e) { if (e.viewTransition) d.classList.add('vt'); });
})();
