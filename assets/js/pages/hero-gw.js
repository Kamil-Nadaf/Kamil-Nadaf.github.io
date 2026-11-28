/*
 * hero-gw.js — the home-page hero, drawn live on one canvas behind the text.
 *
 * Story (one 16 s loop, after Kamil's storyboard sketches 1–6):
 *   1–3  two neutron stars spiral together inside a gear clock; the gears are driven by the orbit
 *        and speed up with it; the GW waveform is traced at the bottom of the dial
 *   4    they touch and merge; the merger sends a ripple across the whole hero background
 *   5    a short bow-tie of jets appears at the remnant
 *   6    the jets break out of the clock and run to the edges of the hero
 *   then everything fades and two stars fade back in.
 *
 * PHYSICS COMES FROM THE ASTRO-VIDEO PIPELINE, NOT FROM THIS FILE
 *   assets/data/gw170817.json  ←  Astro-Video assets/waveforms/wf_bns.npz
 *     IMRPhenomD_NRTidalv2, 1.46 + 1.27 Msun, GW170817-like (Astro-Video docs/waveform_validation.md)
 *     last 148 ms before the peak + 7 ms after; h+ normalised to its peak.
 *   Coupling copied from animations_gx/c12s19p03_source_and_waveform.py:
 *     orbital phase = GW phase / 2; separation a = (R1 + R2)(f_peak / f)^(2/3) (Kepler);
 *     contact drawn at the peak; tidal bulge from the same metaball field (power 6);
 *     playback clock S (dS ~ f^0.5 dt, peak at 8 s); remnant relaxes to round (schematic).
 * SCHEMATIC, FOR THE EYE ONLY: sizes, colours, the gears, the background ripple, the jets.
 *
 * Star colours: --ns-a / --ns-b on .hero (assets/css/pages/home.css).
 */
(function () {
  'use strict';
  var hero = document.querySelector('.hero');
  var slot = document.querySelector('.hero-art');
  var wslot = document.querySelector('.wave-slot');   // where the waveform is traced (above the buttons)
  if (!hero || !slot || !window.fetch || !window.requestAnimationFrame) return;
  // data-scrub on .hero: scroll drives the time (proto-time.html) instead of the 16 s loop.
  // window.GW.set(u, p) sets the target time u (s into the story) and progress p (0..1) for the arc on the bezel.
  var SCRUB = hero.hasAttribute('data-scrub');
  var scrub = { u: 0, target: 0, p: 0, marks: [] };
  var GW = window.GW = { set: function (u, p) { scrub.target = u; scrub.p = p; }, marks: function (m) { scrub.marks = m; }, data: null };

  // ── timeline, seconds into the loop ───────────────────────────────
  var LOOP = 16;
  var JET0 = 8.5, JET2 = 10.7;               // the jets grow without stopping, from a bow-tie to the edges
  var FADE0 = 14.2, FADE1 = 15.2;            // fade out, then the two stars fade back in
  var STILL_AT = 12;                         // the frame shown when motion is off (sketch 6)
  var JET_ANGLE = 58 * Math.PI / 180;        // jet axis, measured up from horizontal
  var P_META = 6;

  // ── ink-sketch palette (style reference: sepia ink on paper) ───────
  var INK = '#2B241C';
  var PAPER = 'rgba(239,235,225,';
  var BIRCH = 'rgba(214,193,152,';
  var WALNUT = 'rgba(92,64,42,';
  var RING = 'rgba(160,101,63,';
  var TAU = Math.PI * 2;

  var cv = document.createElement('canvas');
  cv.className = 'gw-canvas';
  cv.setAttribute('aria-hidden', 'true');
  hero.insertBefore(cv, hero.firstChild);
  var ctx = cv.getContext('2d');

  var D = null, L = null, dpr = 1;

  // ── small helpers ─────────────────────────────────────────────────
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function easeOut(x) { x = clamp01(x); return 1 - Math.pow(1 - x, 3); }
  function rng(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function interp(x, xs, ys) {
    var n = xs.length;
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
    return ys[lo] + (x - xs[lo]) / (xs[hi] - xs[lo]) * (ys[hi] - ys[lo]);
  }
  function rgb(c) {
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((c || '').trim());
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mix(a, b, f) {
    var x = rgb(a), y = rgb(b);
    if (!x || !y) return f < 0.5 ? a : b;
    return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * f); }).join(',') + ')';
  }
  function cssVar(name, fb) { return (getComputedStyle(hero).getPropertyValue(name) || '').trim() || fb; }
  function off(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
    var x = c.getContext('2d');
    x.scale(dpr, dpr); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = INK;
    return { c: c, x: x };
  }

  // ── pencil strokes: every line drawn twice, a little off, ends overshooting ──
  function pCircle(c, x, y, r, o) {
    var R = rng(o.seed || 1), passes = o.passes || 2, amp = o.amp == null ? 0.006 : o.amp;
    for (var k = 0; k < passes; k++) {
      var a0 = R() * TAU, span = TAU + 0.12 + R() * 0.3, p1 = R() * TAU, p2 = R() * TAU;
      var rr = r * (1 + (R() - 0.5) * 0.008), ox = (R() - 0.5) * 1.2, oy = (R() - 0.5) * 1.2;
      var n = Math.max(40, Math.round(r * 0.9));
      c.beginPath();
      for (var i = 0; i <= n; i++) {
        var th = a0 + span * i / n;
        var q = rr * (1 + amp * (0.6 * Math.sin(3 * th + p1) + 0.4 * Math.sin(7 * th + p2)));
        var px = x + ox + q * Math.cos(th), py = y + oy + q * Math.sin(th);
        if (i) c.lineTo(px, py); else c.moveTo(px, py);
      }
      c.lineWidth = (o.width || 1.4) * (k ? 0.6 : 1);
      c.globalAlpha = (o.alpha || 0.9) * (k ? 0.55 : 1);
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  function pLine(c, x1, y1, x2, y2, o) {
    var R = rng(o.seed || 2), passes = o.passes || 2;
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    for (var k = 0; k < passes; k++) {
      var e1 = (R() - 0.3) * 3, e2 = (R() - 0.3) * 3, j = (R() - 0.5) * 1.2, bow = (R() - 0.5) * len * 0.012;
      var ax = x1 - ux * e1 - uy * j, ay = y1 - uy * e1 + ux * j;
      var bx = x2 + ux * e2 - uy * j, by = y2 + uy * e2 + ux * j;
      c.beginPath(); c.moveTo(ax, ay);
      c.quadraticCurveTo((ax + bx) / 2 - uy * bow, (ay + by) / 2 + ux * bow, bx, by);
      c.lineWidth = (o.width || 1.2) * (k ? 0.6 : 1);
      c.globalAlpha = (o.alpha || 0.85) * (k ? 0.5 : 1);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // ── gears: drawn once to an image, then rotated each frame ─────────
  function makeGear(r, N, spokes, seed) {
    var th = Math.max(3, r * 0.1), rTip = r + th * 0.55, rRoot = r - th * 0.45;
    var rIn = r * 0.72, rHub = r * 0.2, P = TAU / N;
    var S = Math.ceil(2 * rTip + 10), h = S / 2, R = rng(seed);
    var pts = [];
    for (var i = 0; i < N; i++) {
      [[-0.5, rRoot], [-0.26, rRoot], [-0.15, rTip], [0.15, rTip], [0.26, rRoot]].forEach(function (q) {
        var an = i * P + q[0] * P;
        pts.push([h + q[1] * Math.cos(an), h + q[1] * Math.sin(an)]);
      });
    }
    function outline(c, jit) {
      c.beginPath();
      pts.forEach(function (p, k) {
        var x = p[0] + (jit ? (R() - 0.5) * jit : 0), y = p[1] + (jit ? (R() - 0.5) * jit : 0);
        if (k) c.lineTo(x, y); else c.moveTo(x, y);
      });
      c.closePath();
    }
    function ring(c) { outline(c, 0); c.moveTo(h + rIn, h); c.arc(h, h, rIn, 0, TAU); }

    // the side of the gear (its thickness), drawn a few px down-right of the face
    var s = off(S, S);
    ring(s.x); s.x.fillStyle = WALNUT + '0.55)'; s.x.fill('evenodd');
    s.x.beginPath(); s.x.arc(h, h, rHub, 0, TAU); s.x.fill();

    var g = off(S, S), c = g.x;
    ring(c); c.fillStyle = BIRCH + '0.7)'; c.fill('evenodd');
    // hatching across the rim
    c.lineWidth = 0.7; c.globalAlpha = 0.3;
    var nh = Math.round(TAU * rIn / 4.5);
    for (var k = 0; k < nh; k++) {
      var an = k * TAU / nh;
      c.beginPath();
      c.moveTo(h + (rIn + 2) * Math.cos(an), h + (rIn + 2) * Math.sin(an));
      c.lineTo(h + (rRoot - 2) * Math.cos(an + 0.06), h + (rRoot - 2) * Math.sin(an + 0.06));
      c.stroke();
    }
    c.globalAlpha = 1;
    // spokes, slightly curved, as on a wooden skeleton clock
    c.fillStyle = BIRCH + '0.8)';
    for (var sp = 0; sp < spokes; sp++) {
      var a = sp * TAU / spokes + 0.3, ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca;
      var w = r * 0.065, bend = r * 0.07, rm = (rHub + rIn) / 2;
      c.beginPath();
      c.moveTo(h + ca * rHub * 0.9 + nx * w, h + sa * rHub * 0.9 + ny * w);
      c.quadraticCurveTo(h + ca * rm + nx * (w + bend), h + sa * rm + ny * (w + bend), h + ca * rIn * 1.02 + nx * w * 1.5, h + sa * rIn * 1.02 + ny * w * 1.5);
      c.lineTo(h + ca * rIn * 1.02 - nx * w * 1.5, h + sa * rIn * 1.02 - ny * w * 1.5);
      c.quadraticCurveTo(h + ca * rm - nx * (w - bend), h + sa * rm - ny * (w - bend), h + ca * rHub * 0.9 - nx * w, h + sa * rHub * 0.9 - ny * w);
      c.closePath(); c.fill();
      c.lineWidth = 1; c.globalAlpha = 0.8; c.stroke(); c.globalAlpha = 1;
    }
    c.beginPath(); c.arc(h, h, rHub, 0, TAU); c.fillStyle = BIRCH + '0.95)'; c.fill();
    // ink
    c.lineWidth = 1.3; c.globalAlpha = 0.9; outline(c, 0.8); c.stroke();
    c.lineWidth = 0.7; c.globalAlpha = 0.45; outline(c, 1.4); c.stroke();
    c.globalAlpha = 1;
    pCircle(c, h, h, rIn, { width: 1.2, seed: seed + 1 });
    pCircle(c, h, h, rHub, { width: 1.2, seed: seed + 2 });
    c.beginPath(); c.arc(h, h, Math.max(2, r * 0.07), 0, TAU); c.fillStyle = INK; c.globalAlpha = 0.8; c.fill(); c.globalAlpha = 1;
    return { body: g.c, side: s.c, S: S, r: r, N: N };
  }

  function drawGear(G, x, y, ang) {
    var s = G.S, o = Math.max(2, G.r * 0.04);
    ctx.save(); ctx.translate(x + o, y + o * 1.3); ctx.rotate(ang); ctx.drawImage(G.side, -s / 2, -s / 2, s, s); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.drawImage(G.body, -s / 2, -s / 2, s, s); ctx.restore();
  }

  // ── the dial: bezel with numerals, see-through face, window for the waveform ──
  function makeDial() {
    var R = L.R, Ri = L.Ri, S = 2 * R + 30, h = S / 2, g = off(S, S), c = g.x, rnd = rng(77);
    c.beginPath(); c.arc(h, h, R, 0, TAU); c.arc(h, h, Ri, 0, TAU, true);
    c.fillStyle = PAPER + '0.92)'; c.fill(); c.fillStyle = WALNUT + '0.10)'; c.fill();
    c.beginPath(); c.arc(h, h, Ri, 0, TAU); c.fillStyle = PAPER + '0.74)'; c.fill();

    // shading on the lower-left of the bezel, like a pencil study
    c.lineWidth = 0.8;
    for (var i = 0; i < 220; i++) {
      var an = i * TAU / 220, lit = 0.5 + 0.5 * Math.cos(an - 2.4);
      if (rnd() > Math.pow(lit, 1.5)) continue;
      var r0 = R * (0.975 - rnd() * 0.01), r1 = R * (0.995 + rnd() * 0.005);
      c.globalAlpha = 0.25 + 0.3 * lit;
      c.beginPath(); c.moveTo(h + r0 * Math.cos(an), h + r0 * Math.sin(an));
      c.lineTo(h + r1 * Math.cos(an + 0.03), h + r1 * Math.sin(an + 0.03)); c.stroke();
    }
    c.globalAlpha = 1;
    pCircle(c, h, h, R, { passes: 3, width: 2.6, alpha: 0.92, seed: 11 });
    pCircle(c, h, h, R * 0.965, { width: 1.0, alpha: 0.6, seed: 12 });
    pCircle(c, h, h, Ri, { width: 1.8, alpha: 0.9, seed: 13 });
    pCircle(c, h, h, Ri * 1.03, { passes: 1, width: 0.8, alpha: 0.45, seed: 14 });

    // fluted outer edge, like a turned bezel
    for (var fl = 0; fl < 180; fl++) {
      var af = fl * TAU / 180, r0f = R * 1.0, r1f = R * 1.028;
      c.globalAlpha = 0.35 + 0.35 * (0.5 + 0.5 * Math.cos(af - 2.4)); c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(h + r0f * Math.cos(af), h + r0f * Math.sin(af)); c.lineTo(h + r1f * Math.cos(af + 0.004), h + r1f * Math.sin(af + 0.004)); c.stroke();
    }
    c.globalAlpha = 1;
    pCircle(c, h, h, R * 1.03, { passes: 1, width: 1.2, alpha: 0.7, seed: 15 });
    // minute track: two rings, fine quarter ticks, dots at every five minutes
    pCircle(c, h, h, R * 0.955, { passes: 1, width: 0.9, alpha: 0.6, seed: 16 });
    pCircle(c, h, h, R * 0.905, { passes: 2, width: 0.9, alpha: 0.6, seed: 17 });
    c.lineWidth = 0.55; c.globalAlpha = 0.4;
    for (var qt = 0; qt < 240; qt++) {
      if (qt % 4 === 0) continue;
      var aq = qt * TAU / 240;
      c.beginPath(); c.moveTo(h + R * 0.943 * Math.cos(aq), h + R * 0.943 * Math.sin(aq)); c.lineTo(h + R * 0.955 * Math.cos(aq), h + R * 0.955 * Math.sin(aq)); c.stroke();
    }
    c.globalAlpha = 1;
    // chapter ring inside the numerals, with a row of beads
    pCircle(c, h, h, R * 0.765, { passes: 2, width: 0.9, alpha: 0.65, seed: 18 });
    c.fillStyle = INK; c.globalAlpha = 0.55;
    for (var bd = 0; bd < 120; bd++) {
      var ab = bd * TAU / 120; c.beginPath(); c.arc(h + R * 0.743 * Math.cos(ab), h + R * 0.743 * Math.sin(ab), bd % 10 === 0 ? 1.6 : 0.8, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    // small screws between the numerals, slots at random angles
    for (var sc = 0; sc < 12; sc++) {
      var as = -Math.PI / 2 + (sc + 0.5) * TAU / 12, sx = h + R * 0.86 * Math.cos(as), sy = h + R * 0.86 * Math.sin(as), sr = R * 0.017;
      c.beginPath(); c.arc(sx, sy, sr, 0, TAU); c.fillStyle = BIRCH + '0.9)'; c.fill();
      c.lineWidth = 0.9; c.globalAlpha = 0.85; c.stroke();
      var sa2 = rnd() * Math.PI; c.beginPath(); c.moveTo(sx - Math.cos(sa2) * sr * 0.75, sy - Math.sin(sa2) * sr * 0.75); c.lineTo(sx + Math.cos(sa2) * sr * 0.75, sy + Math.sin(sa2) * sr * 0.75); c.stroke();
      c.globalAlpha = 1;
    }
    // faint engraved rings on the face, like a guilloché dial
    c.lineWidth = 0.5; c.globalAlpha = 0.18;
    for (var gr = 0.12; gr < 0.98; gr += 0.055) { c.beginPath(); c.arc(h, h, Ri * gr, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
    // minute ticks
    for (var m = 0; m < 60; m++) {
      var a = m * TAU / 60, big = m % 5 === 0, ra = R * (big ? 0.905 : 0.925), rb = R * 0.955;
      pLine(c, h + ra * Math.cos(a), h + ra * Math.sin(a), h + rb * Math.cos(a), h + rb * Math.sin(a),
        { passes: 1, width: big ? 2 : 0.9, alpha: big ? 0.85 : 0.6, seed: 100 + m });
    }
    // numerals, each a touch off-level, with a faint pencil ghost
    var names = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    c.font = Math.round(R * 0.088) + 'px Gloock, Georgia, serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK;
    names.forEach(function (t, k) {
      var a = -Math.PI / 2 + k * TAU / 12, x = h + R * 0.835 * Math.cos(a), y = h + R * 0.835 * Math.sin(a);
      c.save(); c.translate(x, y); c.rotate((rnd() - 0.5) * 0.08);
      c.globalAlpha = 0.18; c.fillText(t, 0.9, -0.7);
      c.globalAlpha = 0.88; c.fillText(t, 0, 0);
      c.restore();
    });
    return { img: g.c, S: S };
  }

  // ── background dots that ripple when the stars merge ──────────────
  function makeDots() {
    var sp = L.W < 700 ? 7 : 8, xs = [], ys = [], g = off(L.W, L.H), c = g.x;
    c.fillStyle = 'rgba(0,0,0,0.085)';
    for (var y = sp / 2; y < L.H; y += sp) for (var x = sp / 2; x < L.W; x += sp) { xs.push(x); ys.push(y); c.fillRect(x - 0.65, y - 0.65, 1.3, 1.3); }
    L.dx = new Float32Array(xs); L.dy = new Float32Array(ys); L.dots = g.c;
  }

  function drawDots(u) {
    var W = L.W, H = L.H, since = u - D.sPeak, lam = L.lam, front = since * L.rv, A = L.rA * Math.exp(-since / 5);
    if (since <= 0 || front - 11 * lam > L.maxR) { ctx.drawImage(L.dots, 0, 0, W, H); return; }
    var inner = Math.max(0, front - 11 * lam);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
    ctx.moveTo(L.cx + front, L.cy); ctx.arc(L.cx, L.cy, front, 0, TAU);
    if (inner > 0) { ctx.moveTo(L.cx + inner, L.cy); ctx.arc(L.cx, L.cy, inner, 0, TAU); }
    ctx.clip('evenodd'); ctx.drawImage(L.dots, 0, 0, W, H); ctx.restore();

    var pHi = new Path2D(), pMid = new Path2D(), pLo = new Path2D(), n = L.dx.length;
    for (var i = 0; i < n; i++) {
      var X = L.dx[i], Y = L.dy[i], ex = X - L.cx, ey = Y - L.cy, r = Math.sqrt(ex * ex + ey * ey), x = front - r;
      if (x < 0 || x > 11 * lam) continue;
      var lead = x < lam * 0.25 ? x / (lam * 0.25) : 1;
      var d = A * lead * Math.exp(-x / (5 * lam)) * Math.sin(TAU * x / lam);   // a long train of crests
      var ux = r ? ex / r : 0, uy = r ? ey / r : 0, px = X + ux * d, py = Y + uy * d - d * 0.55;
      if (d > A * 0.35) pHi.rect(px - 1.3, py - 1.3, 2.6, 2.6);
      else if (d < -A * 0.35) pLo.rect(px - 0.45, py - 0.45, 0.9, 0.9);
      else pMid.rect(px - 0.65, py - 0.65, 1.3, 1.3);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fill(pHi);
    ctx.fillStyle = 'rgba(0,0,0,0.085)'; ctx.fill(pMid);
    ctx.fillStyle = 'rgba(0,0,0,0.03)'; ctx.fill(pLo);
  }

  // ── the two stars: plain filled circles with the tidal bulge near contact ──
  function field(x, y, cs, Rs) {
    var s = 0;
    for (var k = 0; k < cs.length; k++) {
      var dx = x - cs[k][0], dy = y - cs[k][1], q = Rs[k] * Rs[k] / (dx * dx + dy * dy + 1e-9);
      s += q * q * q;   // (R / d)^6
    }
    return s;
  }
  function polar(ox, oy, cs, Rs, rmax, rfn) {
    var pts = [], n = 90, step = rmax / 48;
    for (var i = 0; i < n; i++) {
      var th = i / n * TAU, c = Math.cos(th), s = Math.sin(th), r = 0;
      while (r < rmax && field(ox + c * r, oy + s * r, cs, Rs) >= 1) r += step;
      var lo = Math.max(0, r - step), hi = r;
      for (var j = 0; j < 7; j++) { var m = (lo + hi) / 2; if (field(ox + c * m, oy + s * m, cs, Rs) >= 1) lo = m; else hi = m; }
      if (rfn) lo = rfn(th, lo);
      pts.push([ox + c * lo, oy + s * lo]);
    }
    return pts;
  }
  function joined(cs, Rs) {
    for (var i = 0; i <= 24; i++) {
      var f = i / 24, x = cs[0][0] + (cs[1][0] - cs[0][0]) * f, y = cs[0][1] + (cs[1][1] - cs[0][1]) * f;
      if (field(x, y, cs, Rs) < 1) return false;
    }
    return true;
  }
  function blob(pts, fill, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.beginPath(); pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.lineWidth = 0.7; ctx.globalAlpha = alpha * 0.4; ctx.translate(0.8, -0.6); ctx.stroke();
    ctx.restore();
  }
  function pose(S) {
    var p = 0.5 * interp(S, D.S, D.phase), f = interp(S, D.S, D.f);
    return { p: p, ux: Math.cos(p), uy: Math.sin(p), a: L.AC * Math.pow(D.f_peak / f, 2 / 3) };
  }
  function centres(q, a) {
    var M = D.m1 + D.m2;
    return [[L.cx + q.ux * a * D.m2 / M, L.cy + q.uy * a * D.m2 / M], [L.cx - q.ux * a * D.m1 / M, L.cy - q.uy * a * D.m1 / M]];
  }

  function drawBodies(S, alpha) {
    var Rs = [L.R1, L.R2], q = pose(S), cA = L.nsA, cB = L.nsB, cM = L.nsM;
    if (S < D.sPeak) {
      var cs = centres(q, q.a);
      if (!joined(cs, Rs)) {
        blob(polar(cs[0][0], cs[0][1], cs, Rs, L.R1 * 2.2), cA, alpha);
        blob(polar(cs[1][0], cs[1][1], cs, Rs, L.R2 * 2.2), cB, alpha);
        return;
      }
      var fc = smooth((L.aJoin - q.a) / Math.max(L.aJoin - L.AC, 1e-6));
      blob(polar(L.cx, L.cy, cs, Rs, q.a + 2 * L.R1), mix(cA, cM, fc), alpha);
      if (fc < 0.999) {
        ctx.save(); ctx.globalAlpha = alpha * (1 - fc); ctx.fillStyle = cB;
        ctx.beginPath(); ctx.arc(cs[1][0], cs[1][1], L.R2 * 0.92, 0, TAU); ctx.fill(); ctx.restore();
      }
      return;
    }
    // merged: peanut -> rotating, distorted remnant whose distortion follows the waveform's envelope,
    // relaxing to round by the end of the data (schematic, as in the Astro-Video scene)
    var Se = Math.min(S, D.sEnd), wgt = smooth((Se - D.sPeak) / 0.6), a = L.AC * (1 - 0.55 * wgt);
    var e = interp(Se, D.S, D.env), span = D.sEnd - D.sPeak;
    var eps = 0.45 * (0.5 + 0.5 * e) * (1 - smooth((Se - (D.sPeak + 0.35 * span)) / (0.6 * span)));
    var cs2 = centres(q, a), RM = L.RM;
    var pts = polar(L.cx, L.cy, cs2, Rs, a + 2 * L.R1, function (th, rm) {
      return (1 - wgt) * rm + wgt * RM * (1 + eps * Math.cos(2 * (th - q.p)));
    });
    blob(pts, cM, alpha);
  }

  // gravitational-wave rings inside the face, one per GW cycle (as in the Astro-Video clip)
  function drawRings(S, alpha) {
    if (alpha <= 0) return;
    ctx.save(); ctx.beginPath(); ctx.arc(L.cx, L.cy, L.Ri - 1, 0, TAU); ctx.clip();
    ctx.lineWidth = 1.2;
    for (var i = 0; i < D.em.length && D.em[i] <= S; i++) {
      var r = L.R1 * 0.6 + (S - D.em[i]) * L.ringV;
      if (r > L.Ri) continue;
      ctx.strokeStyle = RING + (0.75 * (1 - r / L.Ri) * alpha).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(L.cx, L.cy, r, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  // the waveform, traced at the bottom of the dial as the stars move
  function drawWave(S, alpha) {
    if (alpha <= 0.01) return;
    var t = D.t, h = D.h, n = t.length, T0 = t[0], T1 = t[n - 1];
    if (!L.wW) return;
    var x0 = L.wx0, k = L.wW / (T1 - T0), y = L.wy, A = L.wAmp;
    var tn = interp(Math.min(S, D.sEnd), D.S, t);
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = L.accent; ctx.lineWidth = 1.3; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var i = 0; i < n && t[i] <= tn; i++) { var x = x0 + (t[i] - T0) * k, yy = y - h[i] * A; if (i) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); }
    var hx = x0 + (tn - T0) * k, hy = y - interp(tn, t, h) * A;
    ctx.lineTo(hx, hy); ctx.stroke();
    if (S < D.sEnd) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx, hy, 2.2, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  function drawFlash(u) {
    var g = Math.exp(-Math.pow((u - D.sPeak - 0.05) / 0.28, 2));
    if (g < 0.01) return;
    var r = L.Ri * 0.6, gr = ctx.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, r);
    gr.addColorStop(0, 'rgba(255,252,242,' + (0.95 * g).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(255,252,242,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(L.cx, L.cy, r, 0, TAU); ctx.fill();
  }

  // the jets: a bow-tie first (sketch 5), then they break out to the edges (sketch 6)
  function wob(s, seed) { return 0.9 * Math.sin(s * 11 + seed) + 0.5 * Math.sin(s * 23 + seed * 2.3); }
  function drawJets(u, alpha) {
    if (u < JET0 || alpha <= 0) return;
    var x = clamp01((u - JET0) / (JET2 - JET0));
    var g = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2;   // one smooth push, no pause
    var len = L.jetMax * g, e2 = smooth(len / (L.Ri * 1.3));           // wide while short, narrow as it grows
    var half = (20 - 15.5 * e2) * Math.PI / 180;
    if (len < 2) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    [1, -1].forEach(function (sg, j) {
      var dx = Math.cos(JET_ANGLE) * sg, dy = -Math.sin(JET_ANGLE) * sg, nx = -dy, ny = dx;
      var w = Math.tan(half) * len, fx = L.cx + dx * len, fy = L.cy + dy * len;
      ctx.beginPath(); ctx.moveTo(L.cx, L.cy); ctx.lineTo(fx + nx * w, fy + ny * w); ctx.lineTo(fx - nx * w, fy - ny * w); ctx.closePath();
      ctx.fillStyle = 'rgba(251,248,240,0.9)'; ctx.fill();
      ctx.fillStyle = BIRCH + (0.5 - 0.3 * e2).toFixed(3) + ')'; ctx.fill();   // warmer while it is a bow-tie on the face
      // pencil edges
      [1, -1].forEach(function (side, m) {
        for (var pass = 0; pass < 2; pass++) {
          ctx.globalAlpha = alpha * (pass ? 0.45 : 0.9); ctx.lineWidth = pass ? 0.8 : 1.7;
          ctx.beginPath();
          for (var i = 0; i <= 18; i++) {
            var s2 = i / 18, o = wob(s2 * 3, 7 + m * 3 + j * 5 + pass) * (pass ? 1.6 : 0.8);
            var x = L.cx + dx * len * s2 + nx * (side * w * s2 + o), y = L.cy + dy * len * s2 + ny * (side * w * s2 + o);
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          ctx.stroke();
        }
      });
      ctx.globalAlpha = alpha;
    });
    ctx.restore();
  }

  // ── one frame ─────────────────────────────────────────────────────
  var gearAng = 0, scrollY0 = window.scrollY;
  // scrolling winds the clock
  if (!SCRUB) window.addEventListener('scroll', function () { gearAng += (window.scrollY - scrollY0) * 0.014; scrollY0 = window.scrollY; }, { passive: true });
  function frame(u, dt) {
    var S = Math.min(u, D.sEnd);
    var fade = 1 - smooth((u - FADE0) / (FADE1 - FADE0));
    var reborn = u >= FADE1 ? smooth((u - FADE1) / (LOOP - FADE1)) : 0;

    // gears are driven by the orbit (for the eye only): faster as the stars speed up, back to idle after
    var orb = u < D.sEnd ? interp(S, D.S, D.rate) : 0;
    gearAng += dt * (0.32 + orb / 40 * (1 - smooth((u - D.sPeak) / 1.5)));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, L.W, L.H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    drawDots(u);

    L.gears.forEach(function (g) { ctx.globalAlpha = g === L.gears[0] ? 0.8 : 1; drawGear(g.G, g.x, g.y, g.angle(gearAng)); });
    ctx.globalAlpha = 1;
    ctx.drawImage(L.dial.img, L.cx - L.dial.S / 2, L.cy - L.dial.S / 2, L.dial.S, L.dial.S);

    if (u < FADE1) {
      drawRings(u, fade * (1 - smooth((u - D.sEnd - 1.4) / 0.8)));
      drawFlash(u);
      drawJets(u, fade);
      drawWave(S, fade);       // the waveform stays in front of the jets
      drawBodies(S, fade);
    } else {
      drawBodies(0, reborn);
    }
    if (SCRUB) drawArc();
  }

  // scrub mode: a green arc on the bezel shows how far through the story the page is
  function drawArc() {
    var r = L.R * 1.075, a0 = -Math.PI / 2;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(43,36,28,.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(L.cx, L.cy, r, 0, TAU); ctx.stroke();
    scrub.marks.forEach(function (m) {
      var a = a0 + m * TAU, c = Math.cos(a), s = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(L.cx + c * (r - 6), L.cy + s * (r - 6)); ctx.lineTo(L.cx + c * (r + 6), L.cy + s * (r + 6)); ctx.stroke();
    });
    if (scrub.p > 0.001) {
      ctx.strokeStyle = L.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(L.cx, L.cy, r, a0, a0 + scrub.p * TAU); ctx.stroke();
      var ae = a0 + scrub.p * TAU;
      ctx.fillStyle = L.accent; ctx.beginPath(); ctx.arc(L.cx + Math.cos(ae) * r, L.cy + Math.sin(ae) * r, 5, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  // ── layout and data ───────────────────────────────────────────────
  function build() {
    var hr = hero.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    if (!sr.width) return false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = hero.clientWidth, H = hero.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var cx = sr.left - hr.left + sr.width / 2, cy = sr.top - hr.top + sr.height / 2;
    var R = Math.min(sr.width, sr.height) / 2 * 0.86, Ri = R * 0.72;
    L = { W: W, H: H, cx: cx, cy: cy, R: R, Ri: Ri };
    L.accent = cssVar('--accent', '#1E5E3F');
    L.nsA = cssVar('--ns-a', '#F2EDE2'); L.nsB = cssVar('--ns-b', L.accent); L.nsM = mix(L.nsA, L.nsB, 0.5);

    // stars: radii in the ratio of the Astro-Video scene (0.17 : 0.16), contact (a = R1 + R2) at the peak,
    // widest orbit uses half the face
    var M = D.m1 + D.m2, k = D.f_peak / D.f[0];
    var unit = 0.5 * Ri / (Math.pow(k, 2 / 3) * 0.33 * D.m1 / M + 0.17);
    L.R1 = 0.17 * unit; L.R2 = 0.16 * unit; L.AC = L.R1 + L.R2;
    L.RM = Math.cbrt(Math.pow(L.R1, 3) + Math.pow(L.R2, 3));
    L.aJoin = L.AC;
    for (var a = 3 * L.AC; a >= L.AC; a -= L.AC / 60) {
      var cs = [[a * D.m2 / M, 0], [-a * D.m1 / M, 0]];
      if (joined(cs, [L.R1, L.R2])) { L.aJoin = a; break; }
    }
    L.ringV = Ri / 1.1;
    L.wW = 0;
    if (wslot) {
      var wr = wslot.getBoundingClientRect();
      if (wr.width) { L.wx0 = wr.left - hr.left; L.wW = wr.width; L.wy = wr.top - hr.top + wr.height / 2; L.wAmp = wr.height * 0.44; }
    }

    // ripple: wavelength, speed and size scale with the hero
    L.lam = Math.max(36, R * 0.22); L.rv = Math.max(W, H) * 0.36; L.rA = Math.max(6, R * 0.05);
    L.maxR = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
    // how far the jets must reach to leave the hero
    var jx = Math.cos(JET_ANGLE), jy = Math.sin(JET_ANGLE);
    L.jetMax = Math.max(Math.min((W - cx) / jx, cy / jy), Math.min(cx / jx, (H - cy) / jy)) + 60;

    // gears: one tooth size for all so they mesh; G0 sits behind the face, the rest around the bezel
    var mod = R * 0.5 / 36;
    function gear(N, spokes, seed, par, deg) {
      var r = mod * N, g = { N: N, r: r, G: makeGear(r, N, spokes, seed) };
      if (!par) { g.x = cx; g.y = cy; g.angle = function (t) { return t; }; return g; }
      var phi = deg * Math.PI / 180, d = par.r + r, Pp = TAU / par.N, Pc = TAU / N;
      g.x = par.x + d * Math.cos(phi); g.y = par.y + d * Math.sin(phi);
      // turn the other way, at the tooth ratio, with a tooth of one meeting a gap of the other
      g.angle = function (t) { var tp = par.angle(t); return phi + Math.PI - Pc * (0.5 - (phi - tp) / Pp); };
      return g;
    }
    var g0 = gear(48, 6, 201), g1 = gear(29, 5, 202, g0, -35), g2 = gear(18, 3, 203, g1, 80), g3 = gear(22, 4, 204, g0, 135);
    L.gears = [g0, g3, g1, g2];
    L.dial = makeDial();
    makeDots();
    return true;
  }

  function prep(d) {
    var n = d.t.length, em = [], k = 1, i;
    for (i = 1; i < n; i++) {
      while (d.phase[i] >= k * TAU) {
        var f = (k * TAU - d.phase[i - 1]) / (d.phase[i] - d.phase[i - 1]);
        em.push(d.S[i - 1] + f * (d.S[i] - d.S[i - 1])); k++;
      }
    }
    d.rate = d.t.map(function (_, j) {
      var a = Math.max(0, j - 1), b = Math.min(n - 1, j + 1);
      return 0.5 * (d.phase[b] - d.phase[a]) / (d.S[b] - d.S[a]);
    });
    d.sEnd = d.S[n - 1]; d.sPeak = d.s_peak;
    var gap = em.length > 1 ? em[em.length - 1] - em[em.length - 2] : 0.1;   // keep the last spacing, a few more rings
    for (var j = 1; j <= 10; j++) em.push(d.sEnd + j * Math.max(gap, 0.12));
    d.em = em;
    return d;
  }

  // ── run ───────────────────────────────────────────────────────────
  function still() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('no-motion');
  }
  var raf = 0, t0 = null, prev = null, onScreen = true, pausedAt = null;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (t0 === null) t0 = now;
    var dt = prev === null ? 0 : Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (SCRUB) {
      var before = scrub.u;
      scrub.u = still() ? scrub.target : scrub.u + (scrub.target - scrub.u) * Math.min(1, dt * 7);
      if (Math.abs(scrub.target - scrub.u) < 1e-4) scrub.u = scrub.target;
      frame(scrub.u, scrub.u - before);     // scrolling back runs the gears backwards
      return;
    }
    frame(((now - t0) / 1000) % LOOP, dt);
  }
  function start() {
    if (raf || !L) return;
    if (still() && !SCRUB) { gearAng = 0.6; frame(STILL_AT, 0); return; }
    if (pausedAt !== null && t0 !== null) t0 += performance.now() - pausedAt;
    pausedAt = null; prev = null; raf = requestAnimationFrame(tick);
  }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; pausedAt = performance.now(); } }

  var timer = 0;
  function rebuild() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!D || !build()) return;
      if (!raf) { if (still() && !SCRUB) frame(STILL_AT, 0); else if (onScreen && !document.hidden) start(); }
    }, 120);
  }

  var fontsReady = document.fonts && document.fonts.load ? document.fonts.load('40px Gloock').catch(function () {}) : Promise.resolve();
  Promise.all([fetch('assets/data/gw170817.json').then(function (r) { return r.json(); }), fontsReady]).then(function (res) {
    D = prep(res[0]); GW.data = D; window.dispatchEvent(new Event('gw-ready'));
    if (!build()) return;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        onScreen = es[0].isIntersecting;
        if (onScreen && !document.hidden) start(); else stop();
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (onScreen) start(); });
    if ('ResizeObserver' in window) { var ro = new ResizeObserver(rebuild); ro.observe(hero); ro.observe(slot); if (wslot) ro.observe(wslot); }
    else window.addEventListener('resize', rebuild);
    if (window.Site && Site.ready) Site.ready.then(rebuild);
    start();
  }).catch(function (e) { console.warn('hero animation off:', e); });
})();
