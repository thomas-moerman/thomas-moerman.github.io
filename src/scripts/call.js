/* /call form: client validation on submit. The form is not connected to a server yet, so a valid send shows the
   honest not-connected message and keeps the visitor's text.
   - The offer is the whitelisted value the head script set ("caio", "dd" or none); it goes into the hidden field and
     picks the empty-field message. The raw query value is never printed, stored or sent.
   - Send never moves between press and release: leaving a field only clears its message when the field is now
     valid; new messages come on Send. While Send or a summary link is being pressed, nothing above it changes.
   - Send starts disabled in the HTML (no script, no post to a missing endpoint) and is enabled here. */
(function () {
  if (!document.documentElement.classList.contains('js')) return;   // the head script drops 'js' when the page script fails to load
  const f = document.getElementById('req');
  if (!f) return;
  const $ = (s) => f.querySelector(s);
  const offer = document.documentElement.getAttribute('data-offer') || '';   // '' | 'caio' | 'dd', whitelisted in the head
  $('#offer').value = offer;
  const PROCESS_EMPTY = {
    '': 'Describe the work in a sentence or two, for example matching supplier invoices to orders.',
    caio: 'Name the decision in a sentence or two, for example whether to build or buy an AI tool.',
    dd: 'Write a sentence or two on what the company says its AI does, for example: Example Co. says its software uses AI to price insurance.',
  };
  const MSG = {
    'process.empty': PROCESS_EMPTY[offer],
    'name.empty': 'Enter your name so I know who I’m replying to.',
    'email.empty': 'Enter your work email, like name@example.com.',
    'email.invalid': 'This email address looks incomplete. Check for a missing @ or domain, like name@example.com.',
  };
  const COUNT = ['', 'One thing to fix', 'Two things to fix', 'Three things to fix'];
  const fields = ['process', 'name', 'email'];
  const send = $('button[type=submit]');
  send.disabled = false;
  $('.nojs')?.remove();   // the note stands in for Send only while Send cannot work

  const el = (id) => document.getElementById(id);
  const err = (id, key) => {
    const out = el(id + '-err');
    if (key) { el(id).setAttribute('aria-invalid', 'true'); out.textContent = MSG[key]; } else { el(id).removeAttribute('aria-invalid'); out.textContent = ''; }
  };
  const check = () => {
    const bad = [], v = (id) => el(id).value.trim();
    if (!v('process')) bad.push(['process', 'process.empty']);
    if (!v('name')) bad.push(['name', 'name.empty']);
    if (!v('email')) bad.push(['email', 'email.empty']);
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) bad.push(['email', 'email.invalid']);
    return bad;
  };
  const show = (bad) => {   // on Send only: every field gets its current message
    fields.forEach((id) => err(id, (bad.find((b) => b[0] === id) || [])[1]));
    const box = $('.slot-summary');
    box.innerHTML = '';
    if (bad.length > 1) {
      box.innerHTML = `<div class="summary" role="alert" tabindex="-1"><b>${COUNT[bad.length]}</b><ul>${bad.map((b) => `<li data-for="${b[0]}"><a href="#${b[0]}">${MSG[b[1]]}</a></li>`).join('')}</ul></div>`;
      box.firstChild.focus();
    } else if (bad.length === 1) el(bad[0][0]).focus();
  };
  const clearFixed = () => {   // on leaving a field: only clear what is now right; the summary follows
    const stillBad = check().map((b) => b[0]);
    fields.forEach((id) => { if (el(id).hasAttribute('aria-invalid') && !stillBad.includes(id)) err(id, null); });
    const sum = $('.summary');
    if (!sum) return;
    sum.querySelectorAll('li[data-for]').forEach((li) => { if (!el(li.dataset.for).hasAttribute('aria-invalid')) li.remove(); });
    const n = sum.querySelectorAll('li').length;
    if (!n) sum.remove(); else sum.querySelector('b').textContent = COUNT[n];
  };

  // The press guard: from pointer down anywhere in the form (Send, a summary link, a field) until just
  // after the click, nothing in the form changes height, so the press lands where it started. Focus moving to
  // Send or into the summary also waits: Send redraws everything itself, and a summary item never vanishes under
  // the focus. The deferred clearing runs once the press or the summary visit is over.
  let pressing = false;
  const inSum = (n) => !!(n && n.closest && n.closest('.summary'));
  f.addEventListener('pointerdown', () => { pressing = true; });
  const release = () => { if (!pressing) return; setTimeout(() => { pressing = false; if (!inSum(document.activeElement)) clearFixed(); }, 0); };   // after the click
  addEventListener('pointerup', release, true);
  addEventListener('pointercancel', release, true);
  f.addEventListener('focusout', (e) => {
    if (pressing || e.relatedTarget === send || inSum(e.relatedTarget)) return;
    if (fields.includes(e.target.id) || inSum(e.target)) clearFixed();
  });
  // A summary link moves focus to its field (scrolled so its label shows), as GOV.UK's error summary does.
  f.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('.summary a');
    if (!a) return;
    e.preventDefault();
    const field = el(a.getAttribute('href').slice(1));
    field.focus({ preventScroll: true });
    (f.querySelector(`label[for="${field.id}"]`) || field).scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  const row = $('.submit-row');
  const settle = (html) => { row.innerHTML = html; row.firstChild.focus(); };   // the Send button it replaces had focus (WCAG 2.4.3)
  const notConnected = () => settle('<div class="status warn" role="alert" tabindex="-1"><b>The form can’t send yet</b><p>Nothing was sent, and your text is still here.</p></div>');
  const sent = () => settle('<div class="status" role="alert" tabindex="-1"><b>Request sent.</b><p>Your request is in. I’ll reply to arrange the call.</p></div>');

  // Send morphs into "Sending…": the width animates to the new label, a small mark shows. Only motion-allowed visitors see the width move.
  const sending = () => {
    const w0 = send.offsetWidth, motion = document.documentElement.classList.contains('js-motion');
    send.setAttribute('aria-disabled', 'true');
    send.innerHTML = '<span class="prog" aria-hidden="true"></span>Sending…';
    el('status-live').textContent = 'Sending your request.';
    if (!motion) return;
    send.style.width = 'auto';
    const w1 = send.offsetWidth;
    send.style.width = w0 + 'px';
    if (w1 === w0) { send.style.width = ''; return; }   // already full width (phone)
    void send.offsetWidth;
    send.style.width = w1 + 'px';
  };
  // A real 2xx (JSON) from the form's action is the only way to "Request sent."; the form has no server yet, so today
  // every send ends in notConnected. Never show success otherwise.
  const post = () => fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) })
    .then((r) => r.ok && /json/.test(r.headers.get('content-type') || ''), () => false);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (send.getAttribute('aria-disabled') === 'true') return;   // Sending: a second press does nothing
    const bad = check();
    show(bad);
    if (bad.length) return;
    sending();
    const [ok] = await Promise.all([post(), new Promise((r) => setTimeout(r, 700))]);   // hold the state long enough to read
    el('status-live').textContent = '';
    (ok ? sent : notConnected)();
  });
})();
