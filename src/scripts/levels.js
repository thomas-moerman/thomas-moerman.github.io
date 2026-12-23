/* Home, "Four ways to begin.": under the line the pointer enters, the hatch falls into line. This script only says
   which line is levelled, and from where: it sets data-field-level ("1" or "0"), --level-x (the pointer's x where it
   entered or left) and data-field-level-instant (keyboard focus, or reduced motion) on each .offer. The field reads
   them and draws the change. Fine pointers only; touch has no field. */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const set = (li, on, x, instant) => {
    if (x == null) li.style.removeProperty('--level-x'); else li.style.setProperty('--level-x', x + 'px');
    li.toggleAttribute('data-field-level-instant', instant);
    li.dataset.fieldLevel = on ? '1' : '0';
  };
  document.querySelectorAll('.offer[data-field-level]').forEach((li) => {
    li.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && fine.matches) set(li, true, e.clientX, reduce.matches); });
    li.addEventListener('pointerleave', (e) => { if (!li.querySelector(':focus-visible')) set(li, false, e.clientX, reduce.matches); });
    li.addEventListener('focusin', () => { if (li.querySelector(':focus-visible')) set(li, true, null, true); });
    li.addEventListener('focusout', () => { if (!li.matches(':hover')) set(li, false, null, true); });
  });
})();
