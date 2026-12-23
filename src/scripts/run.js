/* The three steps of the Security Crew Run sit on one rule. The first time 60% of the run is on screen, the
   rule draws once along the steps, on the field's stroke curve (1200 ms, the same head as every seam), and
   each step's marker fills as the head reaches it. It never reverses. Without JS or with reduced motion the
   final state is the HTML. Markup: <div class="run" data-run> with .run-rule, .run-head and a list of .mk steps. */
(function () {
  const run = document.querySelector('[data-run]');
  if (!run || !document.documentElement.classList.contains('js-motion')) return;
  const DUR = 1200;
  run.classList.add('pre');
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const ruleEl = run.querySelector('.run-rule'), box = ruleEl.getBoundingClientRect();
    // the rule waits at scale 0, so its box has no length: take the length from layout (offset sizes ignore transforms)
    const rule = { left: box.left, top: box.top, width: ruleEl.offsetWidth, height: ruleEl.offsetHeight };
    const vertical = rule.height > rule.width;
    run.style.setProperty('--run-len', (vertical ? rule.height : rule.width) + 'px');   // the head stops at the end of the rule
    run.querySelectorAll('.mk').forEach((mk) => {
      const m = mk.getBoundingClientRect();
      const f = vertical ? (m.top + m.height / 2 - rule.top) / rule.height : (m.left + m.width / 2 - rule.left) / rule.width;
      mk.style.setProperty('--at', Math.round(DUR * (1 - Math.cbrt(1 - Math.min(1, Math.max(0, f))))) + 'ms');
    });
    void run.offsetHeight;
    run.classList.add('go');
  }, { threshold: Math.min(0.6, 0.6 * innerHeight / run.getBoundingClientRect().height) });   // a run taller than the screen can never be 60% visible
  io.observe(run);
})();
