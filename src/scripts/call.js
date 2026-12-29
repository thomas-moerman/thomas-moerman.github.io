/* /call/: field checks on leaving a field and on submit, then the answers go into an email in the visitor's own mail
   app. The page sends nothing and clears nothing. Until this file runs, the page shows the address instead. */
(function () {
  const form = document.querySelector('.callp form');
  if (!form) return;
  const fallback = form.querySelector('.nojs'), to = 'mailto:' + form.dataset.to;
  const sum = form.querySelector('.form-sum'), state = form.querySelector('.form-state'), fields = [...form.querySelectorAll('[required]')];
  const EMPTY = {
    team: 'Enter which team it is and what it does, for example: finance, matching supplier invoices to orders.',
    name: 'Enter your name.',
  };
  const COUNT = ['', 'One thing to fix', 'Two things to fix'];
  let summed = false;
  const answer = (name) => form.elements[name].value.trim();
  const mark = (el) => {
    const m = answer(el.name) ? '' : EMPTY[el.name], p = document.getElementById('e-' + el.name);
    p.textContent = m; p.hidden = !m;
    if (m) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  };
  const bad = () => fields.filter((el) => el.getAttribute('aria-invalid') === 'true');
  const summary = () => {   // two or more on one press get a count above the form; it counts down and leaves by itself
    const n = bad().length, t = summed ? COUNT[n] : '';
    if (!n) summed = false;
    if (sum.textContent !== t) sum.textContent = t;   // a live region: spoken only when the count changes
  };
  fields.forEach((el) => {
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid')) { mark(el); summary(); } });
    el.addEventListener('blur', () => { if (el.value.trim()) { mark(el); summary(); } });   // never scold an empty field on the way past
  });
  // Written as the visitor. Mail apps need CRLF line breaks and read "+" literally (RFC 6068), hence encodeURIComponent.
  const email = () => {
    const heard = answer('heard');
    const body = ['Hello,', '', 'I’d like to book a 1-hour call.', '',
      form.querySelector('label[for="f-team"]').textContent, answer('team'), '',
      ...(heard ? [`How I heard about daisy: ${heard}`, ''] : []),
      'Thank you,', answer('name'), answer('company')].filter((line, i, all) => line || i < all.length - 1).join('\n');
    return `${to}?subject=${encodeURIComponent('Book a call')}&body=${encodeURIComponent(body.replace(/\r?\n/g, '\r\n'))}`;
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    state.textContent = ''; fields.forEach(mark);
    const wrong = bad(); summed = wrong.length > 1; summary();
    if (wrong.length) { wrong[0].focus(); return; }
    location.href = email();
    state.replaceChildren(document.getElementById('tpl-after').content.cloneNode(true));
  });
  fallback.remove();
  form.querySelector('.mail').hidden = false;
  form.querySelector('[type="submit"]').disabled = false;   // disabled until here, so Enter can't submit without this file
})();
