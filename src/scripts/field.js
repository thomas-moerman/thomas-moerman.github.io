/*
  t/m dust field. Plain WebGL2, no library, no network.

  The surface: still air on a half-float ping-pong texture (one cell = 8 CSS px), in page space. Each texel holds the
  air's velocity (px per step) and the displacement it has given the dust there (px).
  The hand moves through floating dust: under it the air goes with the hand, faster the faster it moves; around it the
  air flows aside and back, as around a moving body, so the dust in front is pushed aside and the dust behind is drawn
  into the wake. The air carries itself on (self-advection, momentum), spreads to its neighbours (diffusion), keeps
  its eddies (vorticity confinement) and slows over about a second and a half; the dust goes with the air and eases
  home over a few seconds. Nothing oscillates, so nothing rings.
  Every line of the field is drawn here and read from that surface:
    - dust marks (short slashes and specks) and the pull's dashes move with the displacement (tens of px near the hand)
      and turn toward the way the air went: a mark is never stretched, darkened or recoloured;
    - section rules and their band lines move with the air's vertical displacement, sampled as a cubic B-spline and
      smoothed along the line, so a rule bends in one soft curve, never in a kink.
  Text never moves: the canvas sits under every calm zone.

  Rest state: the same geometry as the CSS (hatch.svg, pull-N.svg, seam bands and rules), so the swap at mount
  is invisible. Touch, reduced motion, no WebGL2 or no renderable float target: nothing mounts, CSS stays.

  The canvas lives in page space (inside .page, viewport plus overscan, moved by whole cells when the visitor
  scrolls near its edge), so it scrolls with the text on the compositor and never trails it by a frame.

  Clock: fixed 60 Hz simulation step with an accumulator; the drawing interpolates between the last two steps, so the
  dust moves on every display frame at 90, 120 or 144 Hz, and an uneven frame never shows as a hitch. The loop sleeps
  when the surface is flat and nothing draws; it never reads pixels back to decide that.

  Budget, relative to the display: a frame is slow when the GPU has not finished the previous frame by the next
  animation frame (a fence), or when this script's own work takes over half the measured frame interval. A
  display or browser at 30 Hz is never slow by itself. Slow for over 30% of a 2 s window: one tier down
  (pixel ratio 2, 1.5, 1, then 1 drawn every other frame; the air keeps its 60 Hz step). Never below pixel ratio 1.
  Still slow at the last tier for two windows, or context lost: unmount, CSS (the same look, at rest).
*/
(function () {
  const S = 26, G = 8, STEP = 1000 / 60, N = 12;
  const P = {
    r: 8,            // brush core radius, cells (64 px)
    reach: 4,    // the brush moves air out to reach x r x reachOf(speed): the hand parts the dust around it
    reachLo: 0.35, // share of the reach a creeping hand gets
    reachV: 30, // px per step (1800 px/s) at which the reach has grown 76% of the way
    reachHi: 1.35, // the reach at full speed, times reach
    dip: 0.8,      // strength of the flow aside and back around the hand (a moving disc's dipole)
    grip: 1.5,    // brush path, in core radii, for the air to take 63% of the hand's push
    airK: 0.35,    // air speed per unit of hand speed (px per step), before the cap
    airPow: 1,  // air speed grows linearly with hand speed: a slow hand parts, a sweep throws
    airMax: 16,  // px per step: the air's soft speed cap (960 px/s): a sweep carries more air, so it throws further
    adv: 1,        // the air carries itself on (1: at its own speed)
    nu: 0.25,       // air diffusion per step: the push spreads to the neighbours
    nud: 0.12,     // displacement diffusion per step: neighbouring dust moves together
    vort: 0.25,   // vorticity confinement per step: the wake curls instead of smearing out
    tauU: 1400,   // ms: the air keeps moving after the hand (momentum), slowing with this constant
    tauD: 2000,   // ms: the dust eases home with this constant
    kd: 1,          // the dust goes with the air (px of drift per px the air travels)
    dmax: 60,     // px: soft cap of a mark's drift
    rot: 10,       // degrees: most a mark turns toward the way the air went (small: dust has no grain)
    rotK: 8,      // px of drift at which a mark has turned 76% of that
    kr: 0.25,          // a rule's offset per px of vertical drift (kept under the cap, so a bend never flattens into a corner)
    rmax: 12,     // px: soft cap of a rule's bend
    sg: 0.03,       // the seam stroke head pushes the air along its rule, this share of a hand (about 5 px of dust, under 0.2 px by 4.5 s)
    settle: 9000,  // hard stop: flat and asleep this long after the hand's last push
    seamSettle: 5000,   // after a seam stroke's push alone (about 5 px of dust), as shipped
    fade: 3000,   // the last part of the settle window, in which the surface is drained to flat
    sponge: 8, maxSub: 4,
  };
  const DECAY = Math.exp(-STEP / P.tauU), RELAX = Math.exp(-STEP / P.tauD);

  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const stroke = {
    headAt(t, dur, w) { return -4 * S + (w + 8 * S) * easeOut(Math.min(1, Math.max(0, t / dur))); },
  };

  // The rest geometry of one tile cell: the same hash and formula as dust-tile.mjs, which wrote hatch.svg and pulls.
  const f = Math.fround, fract = (x) => f(x - Math.floor(x));
  function h21(x, y) {
    let px = fract(f(x * f(123.34))), py = fract(f(y * f(456.21)));
    const d = f(f(px * f(px + f(45.32))) + f(py * f(py + f(45.32))));
    px = f(px + d); py = f(py + d);
    return fract(f(px * py));
  }
  // per mark: [th, hl, oy, alpha, ox, hw, speck]
  const TILE = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r0 = h21(i, j), r1 = h21(i + 17.31, j + 17.31), r2 = h21(i + 3.7, j + 3.7), r3 = h21(i + 9.1, j + 9.1);
    const r4 = h21(i + 5.3, j + 5.3), r5 = h21(i + 11.9, j + 11.9), r6 = h21(i + 7.7, j + 2.9), r7 = h21(i + 2.3, j + 8.1), r8 = h21(i + 6.1, j + 1.7);
    const m = [-0.93 + (r0 - 0.5) * 0.28, 0.8 + 2.3 * Math.pow(r1, 1.3), (r2 - 0.5) * 0.36 * S, 0.24 + 0.14 * r3, (r5 - 0.5) * 0.22 * S, 0.45, 0];
    const c = [m];
    if (r4 < 0.55) {
      const a = r6 * 2 * Math.PI, d = 6.5 + 3 * r7, lim = S / 2 - 1.5;
      c.push([0, 0, Math.max(-lim, Math.min(lim, m[2] + Math.sin(a) * d)), 0.18 + 0.12 * r8, Math.max(-lim, Math.min(lim, m[4] + Math.cos(a) * d)), 0.6 + 0.15 * r7, 1]);
    }
    TILE.push(c);
  }
  const tile = (i, j) => TILE[(((i % N) + N) % N) + (((j % N) + N) % N) * N];

  const MAXSEAM = 16;
  const COMMON = `#version 300 es
precision highp float;
uniform highp sampler2D u_f, u_fp; uniform vec2 u_dom, u_domp, u_n; uniform float u_lerp;
uniform vec2 u_win; uniform float u_W, u_scale;
uniform vec4 u_sz[${MAXSEAM}];
// The surface between the last two steps, so the dust moves on every display frame.
vec4 F(vec2 pg){ return mix(texture(u_fp, ((pg - u_domp) / ${G}.) / u_n), texture(u_f, ((pg - u_dom) / ${G}.) / u_n), u_lerp); }
vec4 clip(vec2 pg){ return vec4(pg.x / u_W * 2. - 1., 1. - (pg.y - u_win.x) / u_win.y * 2., 0., 1.); }
`;

  const SIM_VS = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID & 1) << 2) - 1., float((gl_VertexID & 2) << 1) - 1.); gl_Position = vec4(p, 0., 1.); }`;
  const SIM_FS = `#version 300 es
precision highp float;
uniform highp sampler2D u_s; uniform ivec2 u_ni, u_shift;
uniform float u_adv, u_nu, u_nud, u_decay, u_relax, u_kd, u_r, u_reach, u_dip, u_sponge, u_fade, u_vort;
uniform int u_ns; uniform vec4 u_seg[4]; uniform vec4 u_air[4];
out vec4 o;
vec4 at(ivec2 c){ c += u_shift; if (c.x < 0 || c.y < 0 || c.x >= u_ni.x || c.y >= u_ni.y) return vec4(0.); return texelFetch(u_s, c, 0); }
float curl(ivec2 c){ return .5 * ((at(c + ivec2(1, 0)).y - at(c - ivec2(1, 0)).y) - (at(c + ivec2(0, 1)).x - at(c - ivec2(0, 1)).x)); }
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 s = at(c);
  vec4 nb = .25 * (at(c + ivec2(1, 0)) + at(c - ivec2(1, 0)) + at(c + ivec2(0, 1)) + at(c - ivec2(0, 1)));
  // The air carries itself, and the drift it made, on: one linear fetch upstream (semi-Lagrangian).
  vec2 q = vec2(c + u_shift) + .5 - u_adv * s.xy / ${G}.;
  vec4 a = (q.x < 0. || q.y < 0. || q.x > float(u_ni.x) || q.y > float(u_ni.y)) ? vec4(0.) : texture(u_s, q / vec2(u_ni));
  float e = float(min(min(c.x, u_ni.x - 1 - c.x), min(c.y, u_ni.y - 1 - c.y)));
  float keep = mix(.82, 1., smoothstep(0., u_sponge, e)) * u_fade;
  vec2 u = mix(a.xy, nb.xy, u_nu) * u_decay * keep;
  if (u_vort > 0.) {
    // Vorticity confinement: the small eddies the coarse grid would smear out are fed back, so the wake curls.
    float w0 = curl(c), wr = curl(c + ivec2(1, 0)), wl = curl(c - ivec2(1, 0)), wu = curl(c + ivec2(0, 1)), wd = curl(c - ivec2(0, 1));
    vec2 gw = .5 * vec2(abs(wr) - abs(wl), abs(wu) - abs(wd));
    float gl = length(gw);
    if (gl > 1e-5) u += u_vort * (gw / gl).yx * vec2(1., -1.) * w0 * keep;
  }
  vec2 d = (mix(a.zw, nb.zw, u_nud) + u * u_kd) * u_relax * keep;
  vec2 p = vec2(c) + .5;
  for (int i = 0; i < 4; i++) {
    if (i >= u_ns) break;
    vec2 A = u_seg[i].xy, B = u_seg[i].zw, ba = B - A;
    float t = clamp(dot(p - A, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
    vec2 rv = p - A - ba * t;
    float rr = dot(rv, rv) / (u_r * u_r);
    vec2 T = u_air[i].xy, rh = rv / max(length(rv), 1e-3);
    // Under the hand the air goes with it; around it, it flows aside and back (a moving disc's dipole, soft core).
    vec2 tgt = mix(u_dip * (2. * dot(T, rh) * rh - T) / (1. + rr), T, exp(-rr));
    float re = u_reach * u_air[i].w;   // the reach grows with the hand's speed: a sweep parts a wider band
    u = mix(u, tgt, u_air[i].z * exp(-rr / (re * re)));
  }
  o = vec4(u, d);
}`;

  const DASH_VS = COMMON + `
layout(location = 0) in vec4 a_c;
layout(location = 1) in vec4 a_r;
layout(location = 2) in vec4 a_s;
uniform vec4 u_k; uniform vec3 u_mute, u_ink2;
// Level zones: up to 4 page rects whose dust falls into line on hover or focus. Per zone:
// u_zr (x0, y0, x1, y1), u_zp the current change (x, t, target, instant), u_zq the change before it (x, t, target, valid).
uniform vec4 u_zr[4], u_zp[4], u_zq[4]; uniform int u_nzl; uniform float u_now;
float lvEase(vec4 z, float x, float t){ float e = clamp((t - z.y - abs(x - z.x) / 1.4) / 280., 0., 1.); return 1. - pow(1. - e, 4.); }
float zoneLevel(vec2 c){
  float w = 0.;
  for (int i = 0; i < 4; i++) {
    if (i >= u_nzl) break;
    vec4 r = u_zr[i];
    if (c.x < r.x || c.x >= r.z || c.y < r.y || c.y >= r.w) continue;
    vec4 z = u_zp[i], q = u_zq[i];
    float from = q.w > .5 ? mix(1. - q.z, q.z, lvEase(q, c.x, z.y)) : 1. - z.z;   // where this mark was when it changed
    w = max(w, z.w > .5 ? z.z : mix(from, z.z, lvEase(z, c.x, u_now)));
  }
  return w;
}
out vec2 v_l, v_pg; out float v_hl, v_hw; out vec4 v_col; flat out int v_seam;
void main(){
  const int CORNER[6] = int[6](0, 1, 2, 2, 1, 3);   // two triangles a mark, no instancing (SwiftShader runs each instance as a draw)
  int cn = CORNER[gl_VertexID % 6];
  vec2 cs = vec2(float(cn & 1), float(cn >> 1)) * 2. - 1.;
  float speck = a_s.z;
  // Levelling, the pull's transform: a pull row's own level, or a level zone's weight (page dust only), by max().
  float wz = a_c.w < .5 ? zoneLevel(vec2(a_c.x, a_c.y)) : 0.;
  float a = a_c.z, ea = smoothstep(.1, .9, a), lv = max(ea, wz);
  vec2 home = vec2(a_c.x + a_s.x * (1. - max(a, wz)), a_c.y + a_r.z * (1. - max(a, wz)));
  // The air: the drift it gave the dust here (soft-capped), and a small turn toward the way it went.
  vec4 f = F(home);
  vec2 dv = f.zw; float dl = length(dv);
  vec2 D = dl > 1e-4 ? dv * (u_k.x * tanh(dl / u_k.x) / dl) : vec2(0.);
  float rot = dl > 1e-4 ? u_k.y * sin(2. * (atan(dv.y, dv.x) - a_r.x)) * tanh(dl / u_k.z) : 0.;
  float hw0 = a_s.y, hw = mix(hw0, .5, (1. - speck) * max(a, wz));
  float th = mix(a_r.x, 0., lv) + rot * (1. - .75 * lv);
  float hl = speck > .5 ? 0. : max(mix(a_r.y, 11. - hw, pow(ea, 1.4)), mix(a_r.y, 11. - hw, wz));   // levelled: a 22 px dash
  vec3 col = mix(u_mute, u_ink2, max(smoothstep(.35, .95, a), wz));
  float al = speck > .5 ? a_r.w * (1. - lv) : max(mix(a_r.w, .55, a), mix(a_r.w, .5, wz));
  vec2 dir = vec2(cos(th), sin(th)), nrm = vec2(-dir.y, dir.x);
  float m = 1. / u_scale;
  vec2 l = cs * vec2(hl + hw + m, hw + m);
  vec2 pg = home + D + dir * l.x + nrm * l.y;
  v_l = l; v_hl = hl; v_hw = hw; v_col = vec4(col, al); v_pg = pg; v_seam = int(a_c.w + .5) - 1;
  gl_Position = clip(pg);
}`;
  const DASH_FS = COMMON + `
uniform int u_nz;
in vec2 v_l, v_pg; in float v_hl, v_hw; in vec4 v_col; flat in int v_seam;
out vec4 o;
void main(){
  float d = length(vec2(max(abs(v_l.x) - v_hl, 0.), v_l.y)) - v_hw;
  float cov = clamp(.5 - d * u_scale, 0., 1.);
  if (cov <= 0. || v_col.a <= 0.) discard;
  if (v_seam < 0) {
    for (int i = 0; i < ${MAXSEAM}; i++) { if (i >= u_nz) break; vec4 z = u_sz[i]; if (v_pg.y >= z.x && v_pg.y < z.y && v_pg.x < z.z) discard; }
  } else {
    vec4 z = u_sz[v_seam]; if (v_pg.y < z.x || v_pg.y >= z.w || v_pg.x >= z.z) discard;
  }
  float a = cov * v_col.a; o = vec4(v_col.rgb * a, a);
}`;

  const LX = 4;   // a rule is sampled every 4 px
  const LINE_VS = COMMON + `
layout(location = 0) in vec4 a_ln;
layout(location = 1) in float a_kind;
uniform vec2 u_kr;
// The vertical drift at (x, y), cubic B-spline along x (two linear fetches): bilinear sampling alone has a corner at
// every texel, and those corners added up are what kinked a rule.
float Fw(float x, float y){
  float t = (x - u_dom.x) / ${G}. - .5, i = floor(t), f = t - i, f2 = f * f, f3 = f2 * f;
  float w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w2 = (1. + 3. * f + 3. * f2 - 3. * f3) / 6., w3 = f3 / 6.;
  float g0 = w0 + w1, g1 = w2 + w3;
  return g0 * F(vec2((i - .5 + w1 / g0) * ${G}. + u_dom.x, y)).w + g1 * F(vec2((i + 1.5 + w3 / g1) * ${G}. + u_dom.x, y)).w;
}
out float v_x, v_a, v_hw, v_head, v_acc, v_alpha;
void main(){
  float x = min(float(gl_VertexID >> 1) * ${LX}., u_W), side = float(gl_VertexID & 1) * 2. - 1.;
  vec4 z = u_sz[int(a_ln.w + .5)];
  // the air's vertical drift along the line, smoothed over 192 px (binomial 1-6-15-20-15-6-1 at 32 px): one soft curve, no kink
  float y = a_ln.x;
  float dy = (Fw(x - 96., y) + Fw(x + 96., y) + 6. * (Fw(x - 64., y) + Fw(x + 64., y)) + 15. * (Fw(x - 32., y) + Fw(x + 32., y)) + 20. * Fw(x, y)) / 64.;
  float off = u_kr.y * tanh(u_kr.x * dy / u_kr.y);
  float drawing = step(-1e5, z.z) * step(z.z, 1e5);
  float acc = a_kind * drawing * step(z.z - 40., x);   // the head: the last 40 px of the rule, accent, 4 px tall (as the run head)
  float hw = a_ln.y + acc;
  float m = 1. / u_scale;
  float yc = floor((a_ln.x - a_ln.y) * u_scale + .5) / u_scale + a_ln.y;   // the CSS snaps a line's top edge to the pixel grid
  v_x = x; v_a = side * (hw + m); v_hw = hw; v_head = z.z; v_acc = acc; v_alpha = a_ln.z;
  gl_Position = clip(vec2(x, yc + off + side * (hw + m)));
}`;
  const LINE_FS = COMMON + `
uniform vec3 u_ink, u_acc;
in float v_x, v_a, v_hw, v_head, v_acc, v_alpha;
out vec4 o;
void main(){
  float h = .5 / u_scale;   // exact pixel-area coverage, as the browser fills a CSS box
  float cov = clamp((min(v_hw, v_a + h) - max(-v_hw, v_a - h)) * u_scale, 0., 1.) * clamp((v_head - v_x) * u_scale + .5, 0., 1.);
  if (cov <= 0.) discard;
  float a = cov * mix(v_alpha, 1., v_acc); o = vec4(mix(u_ink, u_acc, v_acc) * a, a);
}`;

  window.mountField = function (o) {
    const root = document.documentElement, host = o.host;
    const mqR = matchMedia('(prefers-reduced-motion: reduce)');
    const mqF = matchMedia('(hover: hover) and (pointer: fine)');
    if (!host || mqR.matches || !mqF.matches) return null;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;

    function program(vs, fs) {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(x)); return null; } return x; };
      const a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
      if (!a || !b) return null;
      const p = gl.createProgram(); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
      return { p, u, sh: [a, b] };
    }
    const sim = program(SIM_VS, SIM_FS), dash = program(DASH_VS, DASH_FS), line = program(LINE_VS, LINE_FS);
    if (!sim || !dash || !line) return null;

    const cs = getComputedStyle(root);
    const hex = (v) => { const h = cs.getPropertyValue(v).trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
    const C = { ground: hex('--c-ground'), ink: hex('--c-ink'), ink2: hex('--c-ink-2'), mute: hex('--c-mute'), acc: hex('--c-accent') };

    let W = 1, VH = 1, winTop = -1, winH = 1, over = 0, scale = 1, tier = 0, dead = false, raf = 0;
    let surf = null, nx = 0, ny = 0, domX0 = 0, domY0 = 0, texY0 = 0, prevY0 = 0, pendingShift = 0;
    let skip = 0, acc = 0, last = 0, simSteps = 0, lastPress = -1e9, lastPressAt = 0, lastHand = -1e9, lastHandAt = -1e9, active = false, needDraw = true, manual = false;
    let seams = [], nDash = 0, nLine = 0, lineVerts = 0, dashData = null, lineData = null;
    const ac = new AbortController(), on = { signal: ac.signal }, pon = { passive: true, signal: ac.signal };

    const dashVAO = gl.createVertexArray(), lineVAO = gl.createVertexArray(), simVAO = gl.createVertexArray();
    const dashBuf = gl.createBuffer(), lineBuf = gl.createBuffer();
    gl.bindVertexArray(dashVAO); gl.bindBuffer(gl.ARRAY_BUFFER, dashBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 48, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 48, 16);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 48, 32);
    gl.bindVertexArray(lineVAO); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(0, 1);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null);

    // The surface: two RGBA16F textures (air velocity xy, dust drift zw), ping-pong.
    function newSurface() {
      if (surf) { surf.t.forEach((t) => gl.deleteTexture(t)); surf.f.forEach((b) => gl.deleteFramebuffer(b)); }
      nx = Math.ceil(W / G) + 2 * P.sponge; ny = Math.ceil(winH / G) + 2 * P.sponge;
      const t = [0, 1].map(() => {
        const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, nx, ny, 0, gl.RGBA, gl.HALF_FLOAT, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return x;
      });
      let ok = true;
      const fb = t.map((x) => { const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); ok = ok && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; return b; });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      surf = { t, f: fb, i: 0 };
      if (ok) flatten();
      return ok;
    }
    function flatten() {
      for (const b of surf.f) { gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      pendingShift = 0; active = false; texY0 = domY0; prevY0 = domY0; needDraw = true;
    }

    // Layout: the canvas window (viewport plus overscan, page space) and the seams.
    const docH = () => Math.max(host.parentElement.offsetHeight, 1);
    function placeWindow(force) {
      const y = window.scrollY, dh = docH(), m = over * 0.4;
      const topOK = y - winTop >= m || winTop <= 0, botOK = winTop + winH - (y + VH) >= m || winTop + winH >= dh;
      if (!force && topOK && botOK) return false;
      let top = Math.floor((y - over) / G) * G;
      top = Math.max(0, Math.min(top, Math.ceil(Math.max(0, dh - winH) / G) * G));   // .field clips the few px past the page end
      if (top === winTop && !force) return false;
      if (active && winTop >= 0) pendingShift += (top - winTop) / G;   // the air stays where it is on the page
      winTop = top; domY0 = winTop - P.sponge * G;
      if (!active) { texY0 = domY0; prevY0 = domY0; }
      canvas.style.transform = `translateY(${winTop}px)`;
      build();
      return true;
    }
    // Level zones: [data-field-level] elements (at most 4). The page script sets data-field-level="1" or "0",
    // --level-x (the pointer's client x where it entered or left) and data-field-level-instant (keyboard); the
    // field reads them, never listens to the element itself.
    const T0 = performance.now();
    let zones = [];
    function measureZones() {
      const y = window.scrollY;
      zones = [...document.querySelectorAll('[data-field-level]')].slice(0, 4).map((el) => {
        const r = el.getBoundingClientRect(), old = zones.find((z) => z.el === el);
        return { el, rect: [r.left, r.top + y, r.right, r.bottom + y], cur: old ? old.cur : [r.left + r.width / 2, -1e6, el.dataset.fieldLevel === '1' ? 1 : 0, 1], prev: old ? old.prev : [0, 0, 0, 0] };
      });
    }
    function zoneChanged(el) {
      const z = zones.find((q) => q.el === el); if (!z) return;
      const target = el.dataset.fieldLevel === '1' ? 1 : 0; if (target === z.cur[2]) return;
      const lx = parseFloat(el.style.getPropertyValue('--level-x'));
      z.prev = [z.cur[0], z.cur[1], z.cur[2], 1];
      z.cur = [Number.isFinite(lx) ? lx : (z.rect[0] + z.rect[2]) / 2, NaN, target, el.hasAttribute('data-field-level-instant') ? 1 : 0];   // stamped by the next frame, on the frame clock
      needDraw = true; wake();
    }
    const zoneBusy = (now) => zones.some((z) => Number.isNaN(z.cur[1]) || !z.cur[3] && now - T0 - z.cur[1] < 280 + Math.max(z.cur[0] - z.rect[0], z.rect[2] - z.cur[0]) / 1.4);
    function measureSeams() {
      measureZones();
      const y = window.scrollY;
      seams = [...document.querySelectorAll('[data-seam]')].slice(0, MAXSEAM).map((el, k) => {
        const r = el.getBoundingClientRect();
        const old = seams[k] && seams[k].el === el ? seams[k] : null;
        const lines = +(el.dataset.lines ?? 1), pull = Math.round(parseFloat(getComputedStyle(el).getPropertyValue('--pull')) || 0);
        const ruleC = r.top + y + 1;
        const stripBottom = ruleC - 13 - S * lines, stripTop = stripBottom - S * pull;
        return { el, hidden: !r.width, ruleC, lines, pull, stripTop, stripBottom, zoneBottom: lines > 0 ? ruleC : stripBottom,
          state: old ? old.state : 'drawn', start: old ? old.start : 0, dur: old ? old.dur : +(el.dataset.dur || 1200), prevHead: old ? old.prevHead : null, head: old ? old.head : 1e6 };
      });
    }
    function build() {
      const cols = Math.ceil(W / S), j0 = Math.floor(winTop / S) - 1, j1 = Math.ceil((winTop + winH) / S) + 1;
      const d = [];
      const push = (x, y, a, k, m) => { for (let q = 0; q < 6; q++) d.push(x, y, a, k, m[0], m[1], m[2], m[3], m[4], m[5], m[6], 0); };
      for (let j = j0; j <= j1; j++) for (let i = 0; i < cols; i++) for (const m of tile(i, j)) push((i + 0.5) * S, (j + 0.5) * S, 0, 0, m);
      const ln = [];
      seams.forEach((s, k) => {
        if (s.hidden) return;
        if (s.pull && s.stripBottom > winTop - S && s.stripTop < winTop + winH + S) {
          for (let row = 0; row < s.pull; row++) {
            const a = 0.9 * (1 - (s.pull - 1 - row + 0.5) / (s.pull + 0.5));
            for (let i = 0; i < cols; i++) for (const m of tile(i, row)) push((i + 0.5) * S, s.stripTop + (row + 0.5) * S, a, k + 1, m);
          }
        }
        if (s.ruleC > winTop - 2 * S && s.ruleC - S * (s.lines + 1) < winTop + winH + 2 * S) {
          ln.push(s.ruleC, 1, 1, k, 1);
          for (let b = 1; b <= s.lines; b++) ln.push(s.ruleC - S * b, 0.75, [0.85, 0.7, 0.55][b - 1], k, 0);
        }
      });
      dashData = d; lineData = ln;
      gl.bindBuffer(gl.ARRAY_BUFFER, dashBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ln), gl.STATIC_DRAW);
      nDash = d.length / 72; nLine = ln.length / 5; lineVerts = 2 * (Math.ceil(W / LX) + 1);
      needDraw = true;
    }
    const wantH = () => Math.min(Math.ceil((VH + 2 * over) / G) * G, Math.ceil(docH() / G) * G);
    const TIERS = [{ cap: 2, every: 1 }, { cap: 1.5, every: 1 }, { cap: 1, every: 1 }, { cap: 1, every: 2 }];
    function setScale() {   // the pixel budget: 6.2 million device pixels for the whole window, never under 1x
      const dpr = window.devicePixelRatio || 1;
      scale = Math.max(Math.min(1, dpr), Math.min(dpr, TIERS[tier].cap, Math.sqrt(6.2e6 / (W * winH))));
      canvas.width = Math.round(W * scale); canvas.height = Math.round(winH * scale);
      needDraw = true;
    }
    function resize() {
      if (dead) return false;
      W = host.clientWidth || document.documentElement.clientWidth; VH = innerHeight;
      over = Math.max(256, Math.ceil((VH * 0.3) / G) * G);   // more than one fast wheel step
      winH = wantH();
      setScale();
      canvas.style.height = winH + 'px';
      domX0 = -P.sponge * G;
      winTop = -1;
      measureSeams();
      if (!newSurface()) return false;
      placeWindow(true);
      flatten();
      return true;
    }

    // Seam states: 'drawn' (the CSS look), 'pending' (not yet seen: the dust runs through), 'drawing' (stroke).
    // A pending seam starts drawing the first time its rule is 2 cells above the bottom edge or higher. Checked
    // every frame and in every scroll event, so a seam scrolled into view while the field rests still draws.
    function startSeen(now) {
      let started = false;
      for (const s of seams) {
        if (s.hidden || s.state !== 'pending') continue;
        const vy = s.ruleC - window.scrollY;
        if (vy < VH - 2 * S && vy > -40) { s.state = 'drawing'; s.start = now; started = true; }
      }
      if (started) needDraw = true;
      return started;
    }
    function seamHeads(now) {
      let busy = false;
      const arr = new Float32Array(MAXSEAM * 4);
      seams.forEach((s, k) => {
        if (s.hidden) { arr.set([0, 0, -1e6, 0], k * 4); return; }
        let head = s.state === 'pending' ? -1e6 : 1e6;
        if (s.state === 'drawing') {
          const t = now - s.start;
          head = t < 0 ? -1e6 : stroke.headAt(t, s.dur, W);
          if (t >= s.dur) { s.state = 'drawn'; head = 1e6; s.prevHead = null; } else busy = true;
        }
        s.head = head;
        arr.set([s.stripTop, s.zoneBottom, head, s.stripBottom], k * 4);
      });
      return { arr, busy };
    }

    // Input: the pointer, in page space. Only a real pointer counts (browsers send a synthetic move at the
    // last known position after load or scroll; with no cursor in the page that is 0, 0).
    let present = false, ptr = null, pin = null, client = null;
    addEventListener('pointermove', (e) => {
      if (manual || e.pointerType === 'touch' || !mqF.matches) return;
      if (!present) { if (!e.movementX && !e.movementY) return; present = true; pin = null; }
      client = { x: e.clientX, y: e.clientY };
      ptr = { x: e.clientX, y: e.clientY + window.scrollY };
      wake();
    }, pon);
    document.documentElement.addEventListener('pointerleave', () => { present = false; ptr = null; pin = null; client = null; }, pon);
    // Scrolling moves the page under a resting hand: that is not a stroke. The pointer is re-based to its new
    // page position, so the next small move pushes only where the hand is (no streak).
    addEventListener('scroll', () => {
      if (client) { ptr = { x: client.x, y: client.y + window.scrollY }; pin = ptr; }
      // Place the canvas in the scroll event too, not only in the next frame, so a fast wheel never shows past its edge.
      if (!dead && placeWindow(false)) draw(performance.now());
      if (!dead) startSeen(performance.now());
      wake();
    }, pon);

    // The air a moving hand gives: along its way, faster the faster it moves, softly capped.
    // len: px moved in this step. Returns [vx, vy] in px per step.
    const left = () => Math.max((lastHand - simSteps) * STEP + P.settle, (lastPress - simSteps) * STEP + P.seamSettle);   // ms left in the settle window
    const airOf = (dx, dy, len, k = 1) => { const s = k * P.airMax * Math.tanh((P.airK * Math.pow(len, P.airPow)) / P.airMax) / Math.max(len, 1e-6); return [dx * s, dy * s]; };
    // The brush takes hold of the air by the path it covers, not by the time it stays: a slow hand and a fast one give
    // the same share of their own speed, so a drift is quiet and a sweep is full.
    const gripOf = (len) => 1 - Math.exp(-len / (G * P.r * P.grip));
    // Speed widens the push: reach x (reachLo + (1 - reachLo) tanh(len / reachV)) x reachHi; a creep stays local, a sweep parts the room.
    const reachOf = (len) => P.reachHi * (P.reachLo + (1 - P.reachLo) * Math.tanh(len / P.reachV));

    // One simulation step with up to four pushes (pointer segment, stroke heads), in page px.
    const seg = new Float32Array(16), air = new Float32Array(16);
    function simStep(segs) {
      gl.useProgram(sim.p); gl.bindVertexArray(simVAO);
      const src = surf.i, dst = 1 - src;
      gl.bindFramebuffer(gl.FRAMEBUFFER, surf.f[dst]); gl.viewport(0, 0, nx, ny);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, surf.t[src]);
      gl.uniform1i(sim.u.u_s, 0);
      gl.uniform2i(sim.u.u_ni, nx, ny); gl.uniform2i(sim.u.u_shift, 0, pendingShift);
      gl.uniform1f(sim.u.u_adv, P.adv); gl.uniform1f(sim.u.u_nu, P.nu); gl.uniform1f(sim.u.u_nud, P.nud);
      gl.uniform1f(sim.u.u_decay, DECAY); gl.uniform1f(sim.u.u_relax, RELAX); gl.uniform1f(sim.u.u_kd, P.kd); gl.uniform1f(sim.u.u_vort, P.vort);
      gl.uniform1f(sim.u.u_r, P.r); gl.uniform1f(sim.u.u_reach, P.reach); gl.uniform1f(sim.u.u_dip, P.dip); gl.uniform1f(sim.u.u_sponge, P.sponge);
      // The end fade: in the last part of the settle window the whole surface drains to flat (about 1% left),
      // so the drift ends on time; a new push simply adds new air, nothing pops back.
      const x = Math.min(1, Math.max(0, (P.fade - left()) / (P.fade - 500)));
      gl.uniform1f(sim.u.u_fade, 1 - 0.1 * x * x * (3 - 2 * x));
      seg.fill(0); air.fill(0);
      const cx = (x) => (x - domX0) / G, cy = (y) => (y - domY0) / G;
      segs.slice(0, 4).forEach((s, i) => { seg.set([cx(s[0]), cy(s[1]), cx(s[2]), cy(s[3])], i * 4); air.set([s[4], s[5], s[6], s[7] ?? 1], i * 4); });
      gl.uniform1i(sim.u.u_ns, Math.min(4, segs.length)); gl.uniform4fv(sim.u.u_seg, seg); gl.uniform4fv(sim.u.u_air, air);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      surf.i = dst; pendingShift = 0; prevY0 = texY0; texY0 = domY0; simSteps++;
    }

    function common(p, heads) {
      gl.useProgram(p.p);
      gl.uniform1i(p.u.u_f, 0); gl.uniform1i(p.u.u_fp, 1);
      gl.uniform2f(p.u.u_dom, domX0, texY0); gl.uniform2f(p.u.u_domp, domX0, prevY0); gl.uniform2f(p.u.u_n, nx, ny);
      gl.uniform1f(p.u.u_lerp, active ? Math.min(1, acc / STEP) : 1);
      gl.uniform2f(p.u.u_win, winTop, winH); gl.uniform1f(p.u.u_W, W); gl.uniform1f(p.u.u_scale, scale);
      gl.uniform4fv(p.u.u_sz, heads.arr);
    }
    function draw(now) {
      const heads = seamHeads(now);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(C.ground[0], C.ground[1], C.ground[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, surf.t[1 - surf.i]);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, surf.t[surf.i]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      common(dash, heads);
      gl.uniform4f(dash.u.u_k, P.dmax, (P.rot * Math.PI) / 180, P.rotK, 0);
      gl.uniform3fv(dash.u.u_mute, C.mute); gl.uniform3fv(dash.u.u_ink2, C.ink2);
      gl.uniform1i(dash.u.u_nz, seams.length);
      const zr = new Float32Array(16), zp = new Float32Array(16), zq = new Float32Array(16);
      zones.forEach((z, i) => { if (Number.isNaN(z.cur[1])) z.cur[1] = now - T0; zr.set(z.rect, i * 4); zp.set(z.cur, i * 4); zq.set(z.prev, i * 4); });
      gl.uniform1i(dash.u.u_nzl, zones.length); gl.uniform1f(dash.u.u_now, now - T0);
      gl.uniform4fv(dash.u.u_zr, zr); gl.uniform4fv(dash.u.u_zp, zp); gl.uniform4fv(dash.u.u_zq, zq);
      gl.bindVertexArray(dashVAO); gl.drawArrays(gl.TRIANGLES, 0, nDash * 6);
      common(line, heads);
      gl.uniform2f(line.u.u_kr, P.kr, P.rmax); gl.uniform3fv(line.u.u_ink, C.ink); gl.uniform3fv(line.u.u_acc, C.acc);
      gl.bindVertexArray(lineVAO); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, lineVerts, nLine);
      gl.disable(gl.BLEND); gl.bindVertexArray(null);
      needDraw = false;
      return heads.busy || zoneBusy(now);
    }

    // Budget, relative to the display's own cadence, and tiers.
    let fence = null, slowN = 0, frameN = 0, winStart = 0, badWindows = 0;
    const gaps = [];
    // Too slow even at the last tier: take no more input, let the dust drift home through the end fade at whatever step
    // rate the device manages, and hand over to the CSS rest only when flat, so the switch is never seen.
    let draining = false;
    function drain() {
      if (draining) return;
      draining = true; ptr = null; pin = null;
      if (!active) { unmount(); return; }
      lastHand = -1e9; lastPress = simSteps - Math.round((P.seamSettle - P.fade) / STEP);   // the end fade starts now
    }
    function budget(now, cpu) {
      if (draining) return true;
      let slow = false;
      if (fence) { slow = gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED; gl.deleteSync(fence); fence = null; }
      if (last) { gaps.push(now - last); if (gaps.length > 31) gaps.shift(); }
      const cadence = gaps.length ? [...gaps].sort((a, b) => a - b)[gaps.length >> 1] : STEP;
      if (cpu > 0.5 * cadence) slow = true;
      frameN++; if (slow) slowN++;
      if (!winStart) winStart = now;
      if (now - winStart > 2000) {
        if (frameN >= 10 && slowN / frameN > 0.3) {
          if (tier < TIERS.length - 1) { tier++; badWindows = 0; setScale(); } else if (++badWindows >= 2) { drain(); }
        } else badWindows = 0;
        frameN = 0; slowN = 0; winStart = now;
      }
      return true;
    }

    function frame(now) {
      raf = 0;
      if (dead) return;
      const t0 = performance.now();
      const dt = last ? Math.min(100, now - last) : STEP;
      // Last tier: draw every other frame; the clock keeps counting, so the air keeps its speed.
      if (TIERS[tier].every > 1 && ++skip % TIERS[tier].every && !manual && !placeWindow(false)) { acc = Math.min(acc + dt, P.maxSub * STEP); last = now; schedule(); return; }
      placeWindow(false);
      acc = Math.min(acc + dt, P.maxSub * STEP);
      const n = Math.floor(acc / STEP + 1e-6);
      acc -= n * STEP;
      startSeen(now);
      const strokes = seams.filter((s) => s.state === 'drawing' && !s.hidden);
      if (n > 0) {
        // The path since the last step is shared out between the steps this frame owes, so a stroke lays the
        // same air at 30, 60 or 144 Hz.
        const from = pin || ptr, to = ptr;
        const heads = strokes.map((s) => { const h = stroke.headAt(now - s.start, s.dur, W); const p = s.prevHead ?? h; s.prevHead = h; return [p, h, s.ruleC]; });
        const steps = [];
        let pressed = false;
        for (let k = 0; k < n; k++) {
          const segs = [];
          let hand = false;
          if (from && to && !draining) {
            const a = k / n, b = (k + 1) / n;
            const ax = from.x + (to.x - from.x) * a, ay = from.y + (to.y - from.y) * a, bx = from.x + (to.x - from.x) * b, by = from.y + (to.y - from.y) * b;
            const len = Math.hypot(bx - ax, by - ay);
            if (len > 0.05) { segs.push([ax, ay, bx, by, ...airOf(bx - ax, by - ay, len), gripOf(len), reachOf(len)]); hand = true; }
          }
          heads.forEach(([p, h, y]) => {
            const a = p + (h - p) * (k / n), b = p + (h - p) * ((k + 1) / n);
            if (!draining && P.sg > 0 && b > -S && a < W + S && b - a > 0.05) segs.push([a, y, b, y, ...airOf(b - a, 0, b - a, P.sg), gripOf(b - a)]);
          });
          if (segs.length) pressed = true;
          steps.push([segs, hand]);
        }
        if (pressed || active) {
          steps.forEach(([segs, hand]) => { simStep(segs); if (segs.length) { lastPress = simSteps; lastPressAt = now; } if (hand) { lastHand = simSteps; lastHandAt = now; } });
          active = true; needDraw = true;
        }
        pin = ptr;
      }
      let busy = false;
      if (needDraw || active || strokes.length || zoneBusy(now)) busy = draw(now);
      // Flat again: settle time after the last push, no stroke running. The remaining drift is under a tenth of a
      // pixel by then, so the return to rest cannot be seen. (A device too slow to keep 60 steps a second runs the
      // air slower; the wall clock still ends it.)
      if (active && !busy && (left() < 0 || (!draining && !manual && now > Math.max(lastHandAt + P.settle, lastPressAt + P.seamSettle) + 500))) { flatten(); draw(now); if (draining) { unmount(); return; } }
      const cpu = performance.now() - t0;
      if (!manual && !budget(now, cpu)) return;
      if (needDraw) draw(now);   // a tier change resized the canvas, which clears it
      if (active || busy || seams.some((s) => s.state === 'drawing')) { if (!manual) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); last = now; host.dataset.rest = '0'; schedule(); }
      else { last = 0; acc = 0; host.dataset.rest = '1'; }
    }
    function schedule() { if (!dead && !manual && !document.hidden && !raf) raf = requestAnimationFrame(frame); }
    function wake() { schedule(); }

    // Frees everything the mount holds on the GPU and in the page, then drops the context itself.
    function release() {
      dead = true; ac.abort(); cancelAnimationFrame(raf); raf = 0;
      if (fence) gl.deleteSync(fence);
      fence = null;
      if (surf) { surf.t.forEach((t) => gl.deleteTexture(t)); surf.f.forEach((b) => gl.deleteFramebuffer(b)); }
      gl.deleteBuffer(dashBuf); gl.deleteBuffer(lineBuf);
      [dashVAO, lineVAO, simVAO].forEach((v) => gl.deleteVertexArray(v));
      [sim, dash, line].forEach((q) => { gl.deleteProgram(q.p); q.sh.forEach((x) => gl.deleteShader(x)); });
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }

    // Mount: the first frame is drawn before the canvas enters the page, then CSS hands the lines over in the
    // same task (no blank frame, no doubled line). The hero seam continues the CSS stroke at the same head.
    if (!resize()) { release(); return null; }
    const now0 = performance.now();
    seams.forEach((s) => {
      if (s.hidden) return;
      if (s.el.dataset.hero !== undefined) {
        s.start = (window.tmT0 || 0) + (+s.el.dataset.delay || 0); s.dur = +(s.el.dataset.dur || 1600);
        s.state = now0 - s.start >= s.dur ? 'drawn' : 'drawing';
        return;
      }
      const vy = s.ruleC - window.scrollY;
      s.state = vy < VH && vy > -S * (s.lines + s.pull + 1) ? 'drawn' : 'pending';
    });
    draw(now0);
    host.appendChild(canvas);
    root.classList.add('field-gl');
    host.dataset.rest = '0';

    function unmount() {
      if (dead) return;
      release();
      canvas.remove(); root.classList.remove('field-gl'); delete host.dataset.rest;
      // Seams not yet seen stay waiting and stroke in CSS on first sight (ripple.css), so nothing pops in at once.
      const wait = seams.filter((s) => !s.hidden && s.state !== 'drawn' && s.el.dataset.hero === undefined).map((s) => s.el);
      if (!wait.length || !('IntersectionObserver' in window)) return;
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.closest('[data-seam]').dataset.seam = 'draw'; io.unobserve(e.target); } }), { rootMargin: '0px 0px -52px 0px' });
      wait.forEach((el) => { el.dataset.seam = 'wait'; io.observe(el.querySelector('.rule') || el); });
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); unmount(); }, on);
    addEventListener('resize', () => { resize(); wake(); }, on);
    const mo = new MutationObserver((ms) => ms.forEach((m) => zoneChanged(m.target)));
    mo.observe(document.body, { attributes: true, attributeFilter: ['data-field-level'], subtree: true });
    ac.signal.addEventListener('abort', () => mo.disconnect());
    const ro = new ResizeObserver(() => { if (dead) return; measureSeams(); if (wantH() !== winH) resize(); else build(); wake(); });
    ro.observe(host.parentElement);
    ac.signal.addEventListener('abort', () => ro.disconnect());
    document.addEventListener('visibilitychange', () => { last = 0; acc = 0; if (!document.hidden) wake(); }, on);
    mqR.addEventListener('change', () => { if (mqR.matches) unmount(); }, on);
    document.fonts?.ready.then(() => { if (!dead) { measureSeams(); build(); wake(); } });
    wake();

    return { unmount };
  };
})();
