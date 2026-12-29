/* The crew demonstration. A sample crew works a made-up task step by step and stops for a person's yes.
   Three tasks (data/tasks.js) share one panel; one shows at a time. The HTML holds the first
   one in its finished state (every step done, the approval waiting), so the panel reads complete without script. With
   script it resets and plays once when it comes into view; Stop is there while it runs.
   States: idle, run, ask (needs your yes), sent (approved, undo for 10 s), held (not now), stopped.
   The card always shows the work: the incoming message, then the reply growing in its place, then what the checker found,
   the question and the buttons. The draft you approve stays where it is and becomes the result.
   Motion: petals fill as agents work, stay half closed while the crew waits, and open when you say yes, a light from you
   running through them. */
import { TASKS } from '../data/tasks.js';

(function () {
  const demo = document.querySelector('[data-demo]');
  if (!demo) return;
  const root = document.documentElement;
  const reduce = !root.classList.contains('js-motion');
  const steps = [...demo.querySelectorAll('.step')];
  const petals = [...demo.querySelectorAll('.crewmap .p')];
  const map = demo.querySelector('.crewmap'), state = demo.querySelector('.crew-state');
  const live = demo.querySelector('.demo-live');
  const ask = demo.querySelector('.ask'), approve = demo.querySelector('[data-act="approve"]'), hold = demo.querySelector('[data-act="hold"]');
  const msgIn = ask.querySelector('.msg-in'), msgOut = ask.querySelector('.msg-out'), paras = [...msgOut.querySelectorAll('blockquote p')];
  const only = [ask.querySelector('h3'), ask.querySelector('.find'), ask.querySelector('.q'), ask.querySelector('.acts')];   // there only while the crew asks
  const outcome = demo.querySelector('.outcome');
  const stopBtn = demo.querySelector('[data-act="stop"]'), againBtn = demo.querySelector('[data-act="again"]');
  const list = demo.querySelector('.steps'), pick = [...demo.querySelectorAll('.tasks button')];
  let task = TASKS[0], words = [], timers = [], userStarted = false, undoT = 0, io = null;
  const ICON = { wait: 'tpl-p-wait', run: 'tpl-p-run', done: 'tpl-p-done' };

  const say = (t) => { live.textContent = t; };
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; clearInterval(undoT); };
  function setStep(i, s) {
    const st = steps[i]; st.dataset.s = s;
    st.querySelector('.ico').innerHTML = document.getElementById(ICON[s]).innerHTML;
    st.querySelector('.st').textContent = s === 'run' ? 'Working' : s === 'done' ? 'Done' : 'Waiting';
    if (petals[i]) petals[i].dataset.s = s;
  }
  function phase(s, text) { demo.dataset.s = s; map.dataset.s = s; state.textContent = text; }

  // One task's words into the panel (r is the panel, or the copy that reserve() measures).
  function fill(r, t) {
    const set = (sel, text) => { r.querySelector(sel).textContent = text; };
    set('.demo-task b', t.title);
    r.querySelectorAll('.step').forEach((el, i) => {
      const [who, what, res, flag] = t.steps[i];
      el.querySelector('.who').textContent = who; el.querySelector('.what').textContent = what;
      el.querySelector('.res').innerHTML = (flag ? `<span class="flag">${flag}</span> ` : '') + res;
    });
    set('.msg-in .lbl', t.inLabel); set('.msg-out .lbl', t.outLabel);
    r.querySelectorAll('.msg-in blockquote p').forEach((p, i) => { p.textContent = t.message[i]; });
    r.querySelectorAll('.msg-out blockquote p').forEach((p, i) => { p.textContent = t.draft[i]; });
    set('.find', t.finding); set('.q', t.question); set('[data-act="approve"]', t.approve);
  }
  function load(i) {
    task = TASKS[i]; fill(demo, task);
    words = task.draft.map((d) => d.split(/(\s+)/));
    pick.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  }

  // The card is one of four things. 'in': the message that came in. 'out': the reply being written in its place.
  // 'ask': the reply, what the checker found, the question, two buttons. 'sent': the reply alone, the outcome under it.
  function card(k) {
    const on = k === 'ask';
    only.forEach((el) => { el.hidden = !on; }); approve.disabled = hold.disabled = !on;
    msgIn.hidden = k !== 'in'; msgOut.hidden = k === 'in';
    ask.setAttribute('aria-labelledby', k === 'sent' ? 'ask-out' : on ? 'ask-h' : 'ask-in');
  }
  // How much of the reply is written: 0 is none, 1 is all of it. The rest already takes its room, unseen, so no word
  // changes line and the card keeps one height while Writer works.
  function write(share) {
    let n = Math.round(share * words.reduce((t, w) => t + w.length, 0));
    paras.forEach((p, i) => {
      const w = words[i], k = Math.max(0, n), rest = w.slice(k).join(''); n -= w.length;
      p.textContent = w.slice(0, k).join('');
      if (rest) { const s = document.createElement('span'); s.className = 'rest'; s.textContent = rest; p.append(s); }
    });
  }

  // Layout changes at once; what was already there glides from its old place to its new one (transform only). It starts
  // from where things are on screen now, so a second change halfway turns them around without a jump.
  const top = (el) => (el.offsetParent ? el.getBoundingClientRect().top : null);
  function flip(els, change, pick = (d) => d) {
    if (reduce) { change(); return; }
    const was = els.map(top);
    change();
    els.forEach((el) => el.getAnimations().forEach((a) => { if (a.id === 'flip') a.cancel(); }));
    pick(els.map((el, i) => { const now = top(el); return was[i] === null || now === null ? null : was[i] - now; })).forEach((d, i) => {
      if (Math.abs(d) <= 1) return;
      const from = { transform: `translateY(${d}px)` }, to = { transform: 'none' };
      if (els[i] === side) { from.clipPath = `inset(-24px -8px ${d}px)`; to.clipPath = 'inset(-24px -8px 0px)'; }      // its lower edge stands still: the sheet never shows below it
      els[i].animate([from, to], { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', id: 'flip' });
    });
  }
  // The card changes. On a phone it stands on the panel's foot or on the window's lower edge, and grows by rising from
  // there as one sheet; when it gets shorter it does not slide, that would open a gap under it. The reply and the outcome
  // glide inside it, by no more than the heading that came or went.
  const side = demo.querySelector('.crew-side');
  const change = (fn) => flip([side, msgOut, outcome], fn, ([s, ...inner]) => {
    const up = Math.max(0, s);
    return [up, ...inner.map((d) => (d === null || Math.abs(d - up) > 48 ? 0 : d - up))];
  });
  const out = (t, k) => (k === 'sent'
    ? `<span id="ask-out">${t.sent}</span><button type="button" data-act="undo">Undo</button><span class="fine">${t.fine} <span class="left">You can undo for 10 seconds.</span></span>`
    : `<span>${t[k]}</span>`);

  // At every width the panel holds the room that any task and any answer to it need, so the page below never moves.
  // It measures on a copy that is never painted, so it can run at any moment without touching the run or your focus.
  function reserve() {
    const c = demo.cloneNode(true), q = (s) => c.querySelector(s), asks = ['.ask h3', '.find', '.q', '.acts'].map(q);
    c.style.cssText = `position: absolute; visibility: hidden; width: ${demo.offsetWidth}px`; c.dataset.s = 'ask';
    c.querySelectorAll('.step').forEach((s) => { s.dataset.s = 'done'; });
    q('.ask').hidden = q('.msg-out').hidden = q('.outcome').hidden = false; q('.msg-in').hidden = true;
    demo.after(c);
    let h = 0;
    for (const t of TASKS) {
      fill(c, t);
      for (const k of ['sent', 'undone', 'held']) { asks.forEach((el) => { el.hidden = k === 'sent'; }); q('.outcome').innerHTML = out(t, k); h = Math.max(h, Math.ceil(c.getBoundingClientRect().height)); }      // offsetHeight rounds down too: the tallest state then grew by part of a pixel
    }
    c.remove();
    demo.style.minHeight = h + 'px';
  }
  // Only a new width breaks lines differently. A phone's address bar changes the height all the time: that moves nothing.
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; reserve(); });

  function reset() {
    clear();
    steps.forEach((_, i) => setStep(i, 'wait'));
    write(0); outcome.hidden = true; outcome.innerHTML = '';
    card('in');
    stopBtn.hidden = againBtn.hidden = true;      // nothing runs yet, so there is nothing to stop; it starts by itself
    phase('idle', 'Ready');
    list.setAttribute('aria-busy', 'false');
  }
  // step durations (ms): read, find, check (changes the plan), write (streams), check the writing. About 6 s in all.
  const DUR = [700, 800, 1100, 1400, 800];
  function run() {
    io?.disconnect();      // a visitor who starts it does not get it a second time by scrolling
    const first = demo.dataset.s === 'idle', was = top(side);
    reset();
    phase('run', 'Working'); stopBtn.hidden = false;
    if (first && Math.abs(top(side) - was) > 1) side.animate({ opacity: [0, 1] }, { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });      // from now on it rides the window's lower edge (phone): it comes up there, it does not fly in
    list.setAttribute('aria-busy', 'true');
    say('The demonstration started.');
    let at = 300;
    steps.forEach((_, i) => {
      later(() => { setStep(i, 'run'); if (i === 3) change(() => card('out')); }, at);
      if (i === 3) {   // the writer streams its reply, smoothed: a few words at a time
        for (let k = 1; k <= 24; k++) later(() => write(k / 24), at + (k / 24) * (DUR[i] - 200));
      }
      at += DUR[i];
      later(() => flip(steps.slice(i + 1), () => setStep(i, 'done')), at);
      at += 160;
    });
    later(() => {
      list.setAttribute('aria-busy', 'false');
      change(() => { phase('ask', 'Waiting for you'); card('ask'); });
      const had = document.activeElement === stopBtn;
      stopBtn.hidden = true; againBtn.hidden = false;      // nothing runs any more, so there is nothing to stop
      say(task.say.ask);
      if (had) (userStarted ? approve : againBtn).focus({ preventScroll: true });      // a visitor who is anywhere else, on a task button too, keeps their place
    }, at + 120);
  }
  // The yes: a light runs from "You" out through the petals, then the opened petal is left. 500 ms in all, the delays are
  // the opening's own (base.css). Undo while it runs takes the light back to you from where it is.
  const lights = [...map.querySelectorAll('.lt')];
  let glow = [];
  function light() {
    glow.forEach((a) => a.cancel());
    glow = reduce ? [] : lights.map((el, i) => el.animate(
      [{ opacity: 0, scale: 0.35, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }, { opacity: 1, scale: 1, offset: 0.55, easing: 'ease' }, { opacity: 0, scale: 1 }],
      { duration: 320, delay: [0, 60, 110, 150, 180][i] }));
  }
  function finish(kind) {
    clear();
    if (kind === 'undone') glow.forEach((a) => { if (a.playState === 'running') a.reverse(); });
    change(() => {
      stopBtn.hidden = true; againBtn.hidden = false; outcome.hidden = false;
      card(kind === 'sent' ? 'sent' : kind === 'stopped' ? 'in' : 'ask');      // stopped: the message is back where it was, unanswered
      outcome.innerHTML = out(task, kind);
    });
    if (kind === 'sent') {
      phase('sent', 'Approved by you'); light();
      let left = 10;
      const leftEl = outcome.querySelector('.left');
      undoT = setInterval(() => {
        left--;
        if (left > 0) { leftEl.textContent = left === 1 ? 'You can undo for 1 second.' : 'You can undo for ' + left + ' seconds.'; return; }
        clearInterval(undoT);
        const u = outcome.querySelector('[data-act="undo"]'), had = u && u === document.activeElement;
        u?.remove(); leftEl.textContent = 'You can no longer undo.';
        if (had) againBtn.focus({ preventScroll: true });     // focus never falls back to the top of the page
      }, 1000);
      outcome.querySelector('[data-act="undo"]').addEventListener('click', () => finish('undone'));
    } else if (kind === 'stopped') {
      phase('stopped', 'Stopped by you');
      steps.forEach((s, i) => { if (s.dataset.s === 'run') setStep(i, 'wait'); });
      list.setAttribute('aria-busy', 'false');
    } else phase('ask', 'Waiting for you');
    say(task.say[kind]);
    (kind === 'undone' || kind === 'held' ? approve : outcome.querySelector('button') || againBtn).focus({ preventScroll: true });
  }
  approve.addEventListener('click', () => finish('sent'));
  hold.addEventListener('click', () => finish('held'));
  ask.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !approve.disabled) finish('held'); });
  stopBtn.addEventListener('click', () => finish('stopped'));
  againBtn.addEventListener('click', () => { userStarted = true; run(); stopBtn.focus({ preventScroll: true }); });

  // Reduced motion: no run, the chosen task stands finished with its approval live and working.
  function still() {
    clear(); steps.forEach((_, i) => setStep(i, 'done')); write(1);
    outcome.hidden = true; outcome.innerHTML = ''; card('ask');
    stopBtn.hidden = true; againBtn.hidden = false; phase('ask', 'Waiting for you');
  }
  // Choosing a task starts it.
  pick.forEach((b, i) => b.addEventListener('click', () => {
    load(i); userStarted = true;
    if (reduce) { still(); say(task.say.ask); } else run();
  }));

  load(0); reserve(); document.fonts?.ready.then(reserve);      // again once the real letters are there: they break lines elsewhere
  if (reduce) { still(); return; }
  reset();
  // it starts when the steps reach the middle of the window: a share of the panel can be more than a small phone ever shows
  io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) run(); }, { rootMargin: '0px 0px -50% 0px' });
  io.observe(list);
})();
