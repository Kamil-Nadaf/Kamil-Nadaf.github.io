/* Interactive widgets for the GRB Data Analysis course.
   Usage in index.html:  <div class="widget" data-widget="poisson"></div>
   Widgets: events, poisson, clt, netcounts, binning, variance, pmf, pdf, zoo, ruler, snr.  Vanilla JS + canvas, no dependencies.
   Colours match theme.css / Astro-Video palette. */
(function () {
  "use strict";
  var C = {ground:"#F5F2ED", surface:"#EDE9E2", ink:"#2C2A26", muted:"#8A8478", rule:"#C8C2B8",
           sage:"#97B3AE", sageT:"#3F6F67", terra:"#C4947A", hi:"#9C4A28", lav:"#A89BB0"};
  var FONT = "Spectral, 'Liberation Serif', Georgia, serif";
  var W = 1600, H = 500;

  /* ---------- random numbers ---------- */
  function seeded(seed) { var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  var rnd = seeded(20261201);
  function expo(rate) { return -Math.log(1 - rnd()) / rate; }
  function gauss() { var u = 1 - rnd(), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function poisKnuth(l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= rnd(); } while (p > L); return k - 1; }
  // exact for any lambda: a sum of independent Poissons is Poisson (Lecture 1, "rebinning is exact")
  function pois(l) { var n = 0; if (l <= 0) return 0; while (l > 20) { n += poisKnuth(20); l -= 20; } return n + (l > 0 ? poisKnuth(l) : 0); }
  function poisPmf(l, kmax) { var p = [Math.exp(-l)]; for (var k = 1; k <= kmax; k++) p.push(p[k - 1] * l / k); return p; }
  function normPdf(x, m, s) { return Math.exp(-0.5 * Math.pow((x - m) / s, 2)) / (Math.sqrt(2 * Math.PI) * s); }

  /* ---------- tiny UI helpers ---------- */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function slider(bar, label, min, max, step, val, fmt, cb) {
    var wrap = el("label", "wg-ctl"), name = el("span", "wg-name", label), out = el("span", "wg-val");
    var inp = el("input"); inp.type = "range"; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
    function upd() { out.textContent = fmt(+inp.value); }
    inp.addEventListener("input", function () { upd(); cb(+inp.value); }); upd();
    wrap.appendChild(name); wrap.appendChild(inp); wrap.appendChild(out); bar.appendChild(wrap); return inp;
  }
  function button(bar, text, cb) { var b = el("button", "wg-btn", text); b.type = "button"; b.addEventListener("click", cb); bar.appendChild(b); return b; }
  function checkbox(bar, text, val, cb) {
    var l = el("label", "wg-ctl wg-chk"), i = el("input"); i.type = "checkbox"; i.checked = val;
    i.addEventListener("change", function () { cb(i.checked); }); l.appendChild(i); l.appendChild(el("span", "wg-name", text)); bar.appendChild(l); return i;
  }
  function select(bar, label, opts, cb) {
    var l = el("label", "wg-ctl"), s = el("select"); l.appendChild(el("span", "wg-name", label));
    opts.forEach(function (o) { var op = el("option", null, o[1]); op.value = o[0]; s.appendChild(op); });
    s.addEventListener("change", function () { cb(s.value); }); l.appendChild(s); bar.appendChild(l); return s;
  }
  function build(host) {
    host.setAttribute("data-prevent-swipe", "");
    var bar = el("div", "wg-bar"), cv = el("canvas"), read = el("div", "wg-read");
    cv.width = W; cv.height = H; host.appendChild(bar); host.appendChild(cv); host.appendChild(read);
    return {bar: bar, ctx: cv.getContext("2d"), read: read};
  }

  /* ---------- plotting helpers ---------- */
  var M = {l: 90, r: 30, t: 24, b: 70};
  function frame(ctx, xr, yr, xlabel, ylabel, o) {
    o = o || {};
    var x0 = M.l, x1 = W - M.r, y0 = H - M.b, y1 = M.t;
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.ground; ctx.fillRect(0, 0, W, H);
    var P = {x0: x0, x1: x1, y0: y0, y1: y1,
      X: function (v) { return x0 + (v - xr[0]) / (xr[1] - xr[0]) * (x1 - x0); },
      Y: function (v) { return y0 - (v - yr[0]) / (yr[1] - yr[0]) * (y0 - y1); }};
    ctx.font = "22px " + FONT; ctx.textBaseline = "middle";
    var xt = niceTicks(xr[0], xr[1], 8), yt = o.noY ? [] : niceTicks(yr[0], yr[1], 5);
    ctx.lineWidth = 1; ctx.strokeStyle = C.rule; ctx.fillStyle = C.muted;
    xt.forEach(function (v) { var x = P.X(v); ctx.globalAlpha = .45; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y0); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.textAlign = "center"; ctx.fillText(fmtT(v), x, y0 + 22); });
    yt.forEach(function (v) { var y = P.Y(v); ctx.globalAlpha = .45; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.textAlign = "right"; ctx.fillText(fmtT(v), x0 - 10, y); });
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.font = "24px " + FONT; ctx.textAlign = "center"; ctx.fillText(xlabel, (x0 + x1) / 2, H - 16);
    if (ylabel) { ctx.save(); ctx.translate(26, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(ylabel, 0, 0); ctx.restore(); }
    return P;
  }
  function niceTicks(a, b, n) { var span = b - a, raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    var s = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p, t = [], v = Math.ceil(a / s - 1e-9) * s;
    for (; v <= b + 1e-9; v += s) t.push(+v.toFixed(10)); return t; }
  function fmtT(v) { return Math.abs(v) >= 1000 ? String(v) : String(+v.toPrecision(4)); }
  function text(ctx, s, x, y, color, size, align) {
    size = size || 24; ctx.font = size + "px " + FONT; ctx.textAlign = align || "left"; ctx.textBaseline = "middle";
    ctx.lineJoin = "round"; ctx.lineWidth = Math.max(4, size / 4); ctx.strokeStyle = C.ground; ctx.strokeText(s, x, y);   /* light halo so text stays readable over lines and images */
    ctx.fillStyle = (!color || color === C.muted) ? (color ? "#6B655A" : C.ink) : color; ctx.fillText(s, x, y);
  }
  /* label on a solid pill: always readable, even over a dark image */
  function tag(ctx, s, x, y, align, size, accent) {
    size = size || 20; ctx.font = size + "px " + FONT; var w = ctx.measureText(s).width + 16, h = size + 10, x0 = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    ctx.fillStyle = "#F5F2ED"; ctx.globalAlpha = .96; ctx.fillRect(x0, y - h / 2, w, h); ctx.globalAlpha = 1;
    ctx.fillStyle = accent || C.hi; ctx.fillRect(x0, y - h / 2, 4, h);
    ctx.fillStyle = C.ink; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(s, x0 + 11, y);
  }
  /* image colour ramp from our theme: deep green (low) -> sage -> cream (high) */
  var RAMP = [[0, [20, 42, 39]], [.5, [79, 128, 119]], [1, [245, 242, 237]]];
  function ramp(t, o) { t = Math.max(0, Math.min(1, t)); var k = t < .5 ? 0 : 1, a = RAMP[k], b = RAMP[k + 1], f = (t - a[0]) / (b[0] - a[0]); o[0] = a[1][0] + f * (b[1][0] - a[1][0]); o[1] = a[1][1] + f * (b[1][1] - a[1][1]); o[2] = a[1][2] + f * (b[1][2] - a[1][2]); }
  function f1(v) { return v.toFixed(1); } function f2(v) { return v.toFixed(2); }
  function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }
  function variance(a) { var m = mean(a), s = 0; for (var i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m); return s / (a.length - 1); }
  function line(ctx, pts, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w || 3; ctx.beginPath(); pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }

  /* ================= 1. events and bins ================= */
  function wEvents(host) {
    var u = build(host), s = {rate: 20, dt: 1}, T = 10, ev = [];
    function gen() { ev = []; var t = 0; for (;;) { t += expo(s.rate); if (t >= T) break; ev.push(t); } }
    function draw() {
      var ctx = u.ctx, nb = Math.round(T / s.dt), cnt = new Array(nb).fill(0);
      ev.forEach(function (t) { cnt[Math.min(nb - 1, Math.floor(t / s.dt))]++; });
      var lam = s.rate * s.dt, ymax = Math.max(lam + 4 * Math.sqrt(lam) + 2, Math.max.apply(null, cnt) + 2);
      var P = frame(ctx, [0, T], [0, ymax], "time (s)", "counts per bin");
      // event rug along the top
      ctx.strokeStyle = C.sage; ctx.lineWidth = 1.5; ctx.globalAlpha = .9;
      ev.forEach(function (t) { var x = P.X(t); ctx.beginPath(); ctx.moveTo(x, P.y1); ctx.lineTo(x, P.y1 + 30); ctx.stroke(); }); ctx.globalAlpha = 1;
      for (var i = 0; i < nb; i++) { var xa = P.X(i * s.dt), xb = P.X((i + 1) * s.dt), y = P.Y(cnt[i]);
        ctx.fillStyle = C.sage; ctx.fillRect(xa + 1, y, xb - xa - 2, P.y0 - y);
        if (nb <= 20) text(ctx, cnt[i], (xa + xb) / 2, y - 14, C.sageT, 22, "center"); }
      ctx.setLineDash([10, 8]); line(ctx, [[P.x0, P.Y(lam)], [P.x1, P.Y(lam)]], C.hi, 2.5); ctx.setLineDash([]);
      text(ctx, "dashed line: expected  λ = rate × bin width = " + f1(lam), P.x1 - 8, P.y1 + 52, C.hi, 22, "right");
      var m = mean(cnt), sd = Math.sqrt(variance(cnt));
      u.read.innerHTML = "<b>" + ev.length + "</b> events in " + T + " s &nbsp;·&nbsp; " + nb + " bins &nbsp;·&nbsp; observed mean count <b>" + f1(m) + "</b>, std <b>" + f2(sd) +
        "</b> &nbsp;·&nbsp; Poisson predicts std = √λ = <b>" + f2(Math.sqrt(lam)) + "</b>. Press <i>New random burst</i>: the counts change, the expected value does not.";
    }
    slider(u.bar, "rate (events/s)", 2, 60, 1, s.rate, function (v) { return v; }, function (v) { s.rate = v; gen(); draw(); });
    slider(u.bar, "bin width (s)", 0.25, 2, 0.25, s.dt, function (v) { return v.toFixed(2); }, function (v) { s.dt = v; draw(); });
    button(u.bar, "New random burst", function () { gen(); draw(); });
    gen(); draw();
  }

  /* ================= 2. Poisson explorer ================= */
  function wPoisson(host) {
    var u = build(host), s = {lam: 5, gau: true, draws: false};
    function draw() {
      var ctx = u.ctx, l = s.lam, kmax = Math.max(14, Math.ceil(l + 5 * Math.sqrt(l) + 4)), pm = poisPmf(l, kmax), pmax = Math.max.apply(null, pm);
      var emp = null;
      if (s.draws) { emp = new Array(kmax + 1).fill(0); var n = 2000, d = []; for (var i = 0; i < n; i++) { var k = pois(l); d.push(k); if (k <= kmax) emp[k]++; }
        for (var j = 0; j <= kmax; j++) emp[j] /= n; s.dm = mean(d); s.dv = variance(d); pmax = Math.max(pmax, Math.max.apply(null, emp)); }
      var P = frame(ctx, [-0.5, kmax + 0.5], [0, pmax * 1.18], "observed counts  N", "probability  P(N | λ)");
      for (var k = 0; k <= kmax; k++) { var xa = P.X(k - 0.4), xb = P.X(k + 0.4), y = P.Y(pm[k]); ctx.fillStyle = C.sage; ctx.fillRect(xa, y, xb - xa, P.y0 - y); }
      if (s.gau) { var pts = [], sd = Math.sqrt(l); for (var x = -0.5; x <= kmax + 0.5; x += 0.1) pts.push([P.X(x), P.Y(normPdf(x, l, sd))]); line(ctx, pts, C.hi, 3.5); }
      if (emp) for (var q = 0; q <= kmax; q++) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(P.X(q), P.Y(emp[q]), 6, 0, 7); ctx.fill(); }
      var lx = P.x1 - 360, ly = P.y1 + 14;
      ctx.fillStyle = C.sage; ctx.fillRect(lx, ly - 8, 22, 16); text(ctx, "Poisson formula", lx + 32, ly, C.ink, 22);
      if (s.gau) { line(ctx, [[lx, ly + 30], [lx + 22, ly + 30]], C.hi, 3.5); text(ctx, "Gaussian, same mean and variance", lx + 32, ly + 30, C.ink, 22); }
      if (emp) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(lx + 11, ly + 60, 6, 0, 7); ctx.fill(); text(ctx, "2000 random draws", lx + 32, ly + 60, C.ink, 22); }
      u.read.innerHTML = "mean = variance = λ = <b>" + f1(l) + "</b> &nbsp;·&nbsp; σ = √λ = <b>" + f2(Math.sqrt(l)) + "</b> &nbsp;·&nbsp; relative error 1/√λ = <b>" + (100 / Math.sqrt(l)).toFixed(1) + "%</b>" +
        (emp ? " &nbsp;·&nbsp; draws: mean <b>" + f2(s.dm) + "</b>, variance <b>" + f2(s.dv) + "</b>" : "") +
        (l < 10 ? " &nbsp;·&nbsp; <span class=\"hl\">small λ: Gaussian is a poor fit</span>" : l >= 30 ? " &nbsp;·&nbsp; large λ: Gaussian fits well" : "");
    }
    slider(u.bar, "expected counts λ", 0.5, 100, 0.5, s.lam, f1, function (v) { s.lam = v; draw(); });
    checkbox(u.bar, "Gaussian overlay", true, function (c) { s.gau = c; draw(); });
    checkbox(u.bar, "show 2000 random draws", false, function (c) { s.draws = c; draw(); });
    draw();
  }

  /* ================= 3. Central limit theorem ================= */
  function wCLT(host) {
    var u = build(host), s = {n: 1, d: "uniform"};
    var D = {uniform: {mu: .5, v: 1 / 12, name: "flat numbers between 0 and 1", draw: function () { return rnd(); }, disc: false},
             expo:    {mu: 1, v: 1, name: "waiting times (exponential)", draw: function () { return expo(1); }, disc: false},
             coin:    {mu: .5, v: .25, name: "coin flips (0 or 1)", draw: function () { return rnd() < .5 ? 1 : 0; }, disc: true}};
    function draw() {
      var d = D[s.d], N = 20000, sums = new Array(N);
      for (var i = 0; i < N; i++) { var t = 0; for (var j = 0; j < s.n; j++) t += d.draw(); sums[i] = t; }
      var mu = s.n * d.mu, sd = Math.sqrt(s.n * d.v), lo = d.disc ? 0 : mu - 4.5 * sd, hi = d.disc ? s.n : mu + 4.5 * sd;
      if (s.d === "expo") lo = Math.max(0, lo); if (d.disc) { lo -= .5; hi += .5; }
      var nb = d.disc ? s.n + 1 : 60, w = (hi - lo) / nb, h = new Array(nb).fill(0);
      sums.forEach(function (v) { var b = Math.floor((v - lo) / w); if (b >= 0 && b < nb) h[b]++; });
      var dens = h.map(function (c) { return c / N / w; }), ymax = Math.max(Math.max.apply(null, dens), normPdf(mu, mu, sd)) * 1.15;
      var P = frame(ctx0(), [lo, hi], [0, ymax], "sum of n numbers", "", {noY: true});
      for (var b = 0; b < nb; b++) { var xa = P.X(lo + b * w), xb = P.X(lo + (b + 1) * w), y = P.Y(dens[b]); ctx0().fillStyle = C.sage; ctx0().fillRect(xa + .5, y, Math.max(1, xb - xa - 1), P.y0 - y); }
      var pts = [], x; for (var k = 0; k <= 240; k++) { x = lo + (hi - lo) * k / 240; pts.push([P.X(x), P.Y(normPdf(x, mu, sd))]); } line(ctx0(), pts, C.hi, 3.5);
      text(ctx0(), "Gaussian with mean n·μ and variance n·σ²", P.x1 - 8, P.y1 + 16, C.hi, 22, "right");
      u.read.innerHTML = "adding <b>" + s.n + "</b> " + d.name + ": mean <b>" + f2(mean(sums)) + "</b> (n·μ = " + f2(mu) + "), variance <b>" + f2(variance(sums)) + "</b> (n·σ² = " + f2(s.n * d.v) + "). " +
        (s.n <= 2 ? "<span class=\"hl\">Still the shape of one number.</span>" : s.n >= 20 ? "Already a bell, whatever you started with." : "");
    }
    function ctx0() { return u.ctx; }
    select(u.bar, "start from", [["uniform", "flat numbers"], ["expo", "waiting times"], ["coin", "coin flips"]], function (v) { s.d = v; draw(); });
    slider(u.bar, "numbers added, n", 1, 50, 1, s.n, function (v) { return v; }, function (v) { s.n = v; draw(); });
    button(u.bar, "Resample", draw);
    draw();
  }

  /* ================= 4. source minus background ================= */
  function wNet(host) {
    var u = build(host), s = {S: 30, B: 100}, pending = false;
    function schedule() { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; draw(); }); } }
    function draw() {
      var ctx = u.ctx, N = 5000, v = new Array(N);
      for (var i = 0; i < N; i++) v[i] = pois(s.S + s.B) - pois(s.B);
      var sp = Math.sqrt(s.S + 2 * s.B), lo = Math.floor(s.S - 4.5 * sp), hi = Math.ceil(s.S + 4.5 * sp), nb = hi - lo + 1, h = new Array(nb).fill(0);
      v.forEach(function (x) { var b = x - lo; if (b >= 0 && b < nb) h[b]++; });
      var dens = h.map(function (c) { return c / N; }), ymax = Math.max(Math.max.apply(null, dens), normPdf(s.S, s.S, sp)) * 1.2;
      var P = frame(ctx, [lo - .5, hi + .5], [0, ymax], "measured net counts  Ŝ = N_on − N_off", "", {noY: true});
      for (var b = 0; b < nb; b++) { var xa = P.X(lo + b - .5), xb = P.X(lo + b + .5), y = P.Y(dens[b]); ctx.fillStyle = C.sage; ctx.fillRect(xa, y, Math.max(1, xb - xa - 1), P.y0 - y); }
      var pts = []; for (var x = lo; x <= hi; x += .25) pts.push([P.X(x), P.Y(normPdf(x, s.S, sp))]); line(ctx, pts, C.hi, 3.5);
      ctx.setLineDash([10, 8]); line(ctx, [[P.X(s.S), P.y0], [P.X(s.S), P.y1]], C.ink, 2); ctx.setLineDash([]); text(ctx, "true S", P.X(s.S) + 10, P.y1 + 12, C.ink, 22);
      if (lo < 0 && hi > 0) { line(ctx, [[P.X(0), P.y0], [P.X(0), P.y1]], C.muted, 1.5); text(ctx, "0 = no source", P.X(0) - 8, P.y1 + 40, C.muted, 20, "right"); }
      /* 1σ and 2σ bands around the true value */
      [[3, .06], [2, .10], [1, .16]].forEach(function (k) { ctx.fillStyle = C.sageT; ctx.globalAlpha = k[1]; ctx.fillRect(P.X(s.S - k[0] * sp), P.y1, P.X(s.S + k[0] * sp) - P.X(s.S - k[0] * sp), P.y0 - P.y1); ctx.globalAlpha = 1; });
      [-3, -2, -1, 1, 2, 3].forEach(function (k) { var xx = P.X(s.S + k * sp); ctx.setLineDash([6, 6]); line(ctx, [[xx, P.y0], [xx, P.y1 + 70]], C.sageT, 1.8); ctx.setLineDash([]); text(ctx, (k > 0 ? "+" : "−") + Math.abs(k) + "σ", xx, P.y1 + 84, "#2F5A53", 22, "center"); });
      var sig = s.S / sp, within = 0; v.forEach(function (x) { if (Math.abs(x - s.S) <= sp) within++; });
      u.read.innerHTML = "<ul class='rd'><li>Each of the 5000 trials gives one Ŝ = N_on − N_off. Bars: how often each value came out. Red curve: the prediction. Shaded bands: within 1σ, 2σ and 3σ of the true S.</li>" +
        "<li><b>Spread (1σ)</b>: measured <b>" + f1(Math.sqrt(variance(v))) + "</b>, predicted √(S + 2B) = <b>" + f1(sp) + "</b>. Within ±1σ: <b>" + (100 * within / N).toFixed(0) + "%</b> of trials (theory 68%).</li>" +
        "<li><b>S/N = S / σ = " + f1(sig) + "</b>: the true source sits " + f1(sig) + "σ above zero. " + (sig < 1 ? "Lost in the noise: a measurement of 0 is perfectly normal." : sig < 3 ? "Below 3σ: not yet a detection." : "Above 3σ: a detection.") + "</li></ul>";
    }
    slider(u.bar, "true source S (counts)", 0, 100, 1, s.S, function (v) { return v; }, function (v) { s.S = v; schedule(); });
    slider(u.bar, "background B (counts)", 0, 300, 5, s.B, function (v) { return v; }, function (v) { s.B = v; schedule(); });
    button(u.bar, "Run 5000 new trials", draw);
    draw();
  }

  /* ================= 5. choose a bin width ================= */
  function wBinning(host) {
    var u = build(host), base = 0.05, T = 100, nb0 = T / base, c0 = [], s = {m: 20, bars: true, edges: true};
    function rate(t) { return 50 + 300 * Math.exp(-0.5 * Math.pow((t - 40) / 5, 2)); }
    function gen() { c0 = []; for (var i = 0; i < nb0; i++) c0.push(pois(rate((i + .5) * base) * base)); }
    function draw() {
      var ctx = u.ctx, dt = s.m * base, nb = Math.floor(nb0 / s.m), c = [], expv = [], i, j, t;
      for (i = 0; i < nb; i++) { t = 0; var ex = 0; for (j = 0; j < s.m; j++) { t += c0[i * s.m + j]; ex += rate((i * s.m + j + .5) * base) * base; } c.push(t); expv.push(ex / dt); }
      var P = frame(ctx, [0, T], [0, 520], "time (s)", "counts / s");
      ctx.save(); ctx.beginPath(); ctx.rect(P.x0, P.y1, P.x1 - P.x0, P.y0 - P.y1); ctx.clip();
      var bw = P.X(dt) - P.X(0);
      if (s.bars) { ctx.fillStyle = C.sage; ctx.globalAlpha = .5; for (var hb = 0; hb < nb; hb++) { var ry = P.Y(c[hb] / dt); ctx.fillRect(P.X(hb * dt) + (bw > 4 ? 1 : 0), ry, Math.max(1, bw - (bw > 4 ? 2 : 0)), P.y0 - ry); } ctx.globalAlpha = 1; }
      if (s.edges && bw >= 7) { ctx.strokeStyle = C.sageT; ctx.lineWidth = 1; ctx.globalAlpha = .45; for (var ed = 0; ed <= nb; ed++) { ctx.beginPath(); ctx.moveTo(P.X(ed * dt), P.y0); ctx.lineTo(P.X(ed * dt), P.y1); ctx.stroke(); } ctx.globalAlpha = 1; }
      ctx.strokeStyle = C.sage; ctx.lineWidth = 1.2; ctx.globalAlpha = .65;
      for (var k = 0; k < nb; k++) { var x = P.X((k + .5) * dt), e = Math.sqrt(c[k]) / dt, r = c[k] / dt;
        ctx.beginPath(); ctx.moveTo(x, P.Y(r - e)); ctx.lineTo(x, P.Y(r + e)); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.fillStyle = C.sageT;
      for (var q = 0; q < nb; q++) { var xx = P.X((q + .5) * dt), rr = c[q] / dt; ctx.beginPath(); ctx.arc(xx, P.Y(rr), dt < .3 ? 2 : 4, 0, 7); ctx.fill(); }
      var pts = []; for (var t2 = 0; t2 <= T; t2 += .25) pts.push([P.X(t2), P.Y(rate(t2))]); line(ctx, pts, C.hi, 3.5);
      ctx.restore();
      /* what to compare: bin width versus pulse width */
      var FW = 2.355 * 5, yb = P.y1 + 26;
      line(ctx, [[P.X(40 - FW / 2), yb], [P.X(40 + FW / 2), yb]], "#2F5A53", 3); line(ctx, [[P.X(40 - FW / 2), yb - 7], [P.X(40 - FW / 2), yb + 7]], "#2F5A53", 3); line(ctx, [[P.X(40 + FW / 2), yb - 7], [P.X(40 + FW / 2), yb + 7]], "#2F5A53", 3);
      text(ctx, "pulse width ≈ " + FW.toFixed(0) + " s (FWHM)", P.X(40 + FW / 2) + 12, yb, "#2F5A53", 22, "left");
      var yw = yb + 38; ctx.fillStyle = C.hi; ctx.fillRect(P.X(40 - FW / 2), yw - 8, Math.max(3, P.X(dt) - P.X(0)), 16);
      text(ctx, "one bin = " + f2(dt) + " s", P.X(40 - FW / 2) - 12, yw, C.hi, 22, "right");
      text(ctx, "true rate", P.X(55), P.Y(rate(40)) + 4, C.hi, 22);
      tag(ctx, "bars: rate in each bin (N / Δt)", P.x1 - 8, P.y1 + 24, "right", 19, C.sageT); tag(ctx, "dots + lines: same rate with √N error bar", P.x1 - 8, P.y1 + 56, "right", 19, "#2F5A53");
      var sorted = c.slice().sort(function (a, b) { return a - b; }), med = sorted[Math.floor(sorted.length / 2)], pk = Math.max.apply(null, expv), perPulse = FW / dt;
      var relErr = med > 0 ? 100 / Math.sqrt(med) : Infinity, blur = pk / 350;
      var verdict = relErr > 25 ? "<span class='hl'>Too noisy: few counts per bin.</span>" : (perPulse < 3 || blur < .9) ? "<span class='hl'>Too blurred: fewer than about 3 bins across the pulse, so it is smeared and its peak is cut down.</span>" : "A good compromise: enough counts per bin and the pulse is still resolved.";
      u.read.innerHTML = "<ul class='rd'><li><b>Noise</b>: median bin = <b>" + med + "</b> counts, so relative error ≈ <b>" + (isFinite(relErr) ? relErr.toFixed(0) + "%" : "undefined") + "</b> (1/√counts). Wider bins: less noise.</li>" +
        "<li><b>Blur</b>: <b>" + perPulse.toFixed(1) + "</b> bins across the pulse; a noise-free bin this wide shows <b>" + (100 * blur).toFixed(0) + "%</b> of the true peak. Wider bins: more blur.</li>" +
        "<li>" + verdict + "</li></ul>";
    }
        slider(u.bar, "bin width (s)", 1, 200, 1, s.m, function (v) { return (v * base).toFixed(2); }, function (v) { s.m = v; draw(); });
    checkbox(u.bar, "bin edges", true, function (v) { s.edges = v; draw(); });
    checkbox(u.bar, "histogram bars", true, function (v) { s.bars = v; draw(); });
    button(u.bar, "New random burst", function () { gen(); draw(); });
    gen(); draw();
  }

  /* ================= 6. true values versus values from data ================= */
  function wVariance(host) {
    var u = build(host), MU = 10, SIG = 2, s = {n: 30}, xs = [];
    function sample() { xs = []; for (var i = 0; i < s.n; i++) xs.push(MU + SIG * gauss()); }
    function draw() {
      var ctx = u.ctx; ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.ground; ctx.fillRect(0, 0, W, H);
      var L0 = 70, L1 = W - 70, xr = [MU - 4.5 * SIG, MU + 4.5 * SIG], b1 = 215, b2 = 395, K = 125 / normPdf(MU, MU, SIG);
      function X(v) { return L0 + (v - xr[0]) / (xr[1] - xr[0]) * (L1 - L0); }
      var m = mean(xs), sd = s.n > 1 ? Math.sqrt(variance(xs)) : 0;
      /* TRUE panel */
      ctx.fillStyle = C.terra; ctx.globalAlpha = .22; ctx.fillRect(X(MU - SIG), 58, X(MU + SIG) - X(MU - SIG), b1 - 58); ctx.globalAlpha = 1;
      var curve = []; for (var v = xr[0]; v <= xr[1] + 1e-9; v += .1) curve.push([X(v), b1 - K * normPdf(v, MU, SIG)]);
      line(ctx, curve, C.hi, 3.5); line(ctx, [[L0, b1], [L1, b1]], C.rule, 1.5);
      ctx.setLineDash([10, 8]); line(ctx, [[X(MU), 58], [X(MU), b1]], C.hi, 3); ctx.setLineDash([]);
      text(ctx, "TRUE (what you never see)", L0, 22, C.hi, 24);
      text(ctx, "mean μ = " + MU, X(MU), 44, C.hi, 22, "center");
      line(ctx, [[X(MU), b1 - K * normPdf(MU, MU, SIG)], [X(MU + SIG), b1 - K * normPdf(MU, MU, SIG)]], C.hi, 3);
      text(ctx, "spread σ = " + SIG, X(MU + SIG) + 12, b1 - K * normPdf(MU, MU, SIG) - 14, C.hi, 22);
      text(ctx, "variance σ² = " + (SIG * SIG), X(MU + SIG) + 12, b1 - K * normPdf(MU, MU, SIG) + 14, C.hi, 22);
      /* DATA panel: histogram (same height scale as the true curve) with the points underneath */
      text(ctx, "YOUR DATA (all you have): " + s.n + " measurements", L0, 252, C.sageT, 24);
      if (s.n > 1) { ctx.fillStyle = C.sage; ctx.globalAlpha = .22; ctx.fillRect(X(m - sd), 268, X(m + sd) - X(m - sd), H - 268 - 8); ctx.globalAlpha = 1; }
      var bw = 1, nb = Math.round((xr[1] - xr[0]) / bw), cnt = []; for (var q = 0; q < nb; q++) cnt.push(0);
      xs.forEach(function (x) { var k = Math.floor((x - xr[0]) / bw); if (k >= 0 && k < nb) cnt[k]++; });
      for (var k2 = 0; k2 < nb; k2++) { var hh = K * cnt[k2] / (s.n * bw), xa = X(xr[0] + k2 * bw), xb = X(xr[0] + (k2 + 1) * bw);
        if (cnt[k2]) { ctx.fillStyle = C.sage; ctx.fillRect(xa + 1, b2 - hh, xb - xa - 2, hh); ctx.strokeStyle = C.sageT; ctx.lineWidth = 1.5; ctx.strokeRect(xa + 1, b2 - hh, xb - xa - 2, hh); } }
      line(ctx, [[L0, b2], [L1, b2]], C.rule, 1.5);
      ctx.setLineDash([10, 8]); var tp = []; for (var v2 = xr[0]; v2 <= xr[1] + 1e-9; v2 += .1) tp.push([X(v2), b2 - K * normPdf(v2, MU, SIG)]);
      ctx.globalAlpha = .45; line(ctx, tp, C.hi, 2); ctx.globalAlpha = 1; ctx.setLineDash([]);
      line(ctx, [[X(m), 268], [X(m), H - 8]], C.sageT, 3);
      var stack = {}, mx = 1, cc = {}; xs.forEach(function (x) { var k = Math.floor((x - xr[0]) / (bw / 4)); cc[k] = (cc[k] || 0) + 1; mx = Math.max(mx, cc[k]); });
      var r = s.n > 80 ? 3 : s.n > 30 ? 4 : 5.5, sp = Math.min(2 * r + 1.5, 62 / mx); r = Math.min(r, sp / 2);
      xs.forEach(function (x) { var k = Math.floor((x - xr[0]) / (bw / 4)); stack[k] = (stack[k] || 0) + 1;
        ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(X(x), b2 + 16 + (stack[k] - 1) * sp, r, 0, 7); ctx.fill(); });
      text(ctx, "sample mean x̄ = " + f2(m) + "  (green line)", L1, 292, C.sageT, 22, "right");
      if (s.n > 1) text(ctx, "sample spread s = " + f2(sd) + "  (green band = x̄ ± s)", L1, 320, C.sageT, 22, "right");
      text(ctx, "dashed red = true curve, for comparison", L1, 252, C.hi, 20, "right");
      u.read.innerHTML = "<b>Mean</b> = the centre. <b>Spread</b> (standard deviation) = how far a typical point sits from the centre. <b>Variance</b> = spread squared. " +
        "True values: μ = <b>" + MU + "</b>, σ = <b>" + SIG + "</b>, σ² = <b>" + (SIG * SIG) + "</b>. From these data: x̄ = <b>" + f2(m) + "</b>, s = <b>" + (s.n > 1 ? f2(sd) : "–") + "</b>, s² = <b>" + (s.n > 1 ? f2(sd * sd) : "–") +
        "</b>. Press <i>New sample</i>: the data change every time, the true values never do. More data: the histogram grows into the true curve.";
    }
    slider(u.bar, "n (number of measurements)", 2, 400, 1, s.n, function (v) { return v; }, function (v) { s.n = v; sample(); draw(); });
    button(u.bar, "New sample", function () { sample(); draw(); });
    sample(); draw();
  }


  /* ================= 7. pmf: probability of each value k ================= */
  function logFact(n) { var r = 0; for (var i = 2; i <= n; i++) r += Math.log(i); return r; }
  function choose(n, k) { return Math.round(Math.exp(logFact(n) - logFact(k) - logFact(n - k))); }
  function wPmf(host) {
    var u = build(host), s = {d: "die", lam: 4, k: 3}, cv = u.ctx.canvas, lamCtl;
    function model() {
      if (s.d === "die") { var p = []; for (var k = 1; k <= 6; k++) p.push([k, 1 / 6]); return {pts: p, name: "one roll of a fair die, N = the number shown"}; }
      if (s.d === "coin") { var q = []; for (var j = 0; j <= 10; j++) q.push([j, choose(10, j) / 1024]); return {pts: q, name: "10 coin flips, N = the number of heads"}; }
      var l = s.lam, kmax = Math.ceil(l + 5 * Math.sqrt(l) + 3), pp = poisPmf(l, kmax), o = []; for (var i = 0; i <= kmax; i++) o.push([i, pp[i]]);
      return {pts: o, name: "photon counts in a bin, N ~ Poisson with mean λ = " + l};
    }
    function how(k, p) {
      if (s.d === "die") return "P(N=" + k + ") = 1/6 = " + p.toFixed(3) + "  (six equally likely faces)";
      if (s.d === "coin") return "P(N=" + k + ") = C(10," + k + ") × (1/2)^10 = " + choose(10, k) + "/1024 = " + p.toFixed(3);
      var l = s.lam; return "P(N=" + k + ") = λ^k e^(−λ) / k! = " + Math.pow(l, k).toPrecision(4) + " × " + Math.exp(-l).toFixed(4) + " / " + Math.exp(logFact(k)).toPrecision(4) + " = " + p.toFixed(4);
    }
    function draw() {
      var ctx = u.ctx, m = model(), pts = m.pts, n = pts.length; ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.ground; ctx.fillRect(0, 0, W, H);
      var x0 = 110, x1 = W - 50, y0 = 400, y1 = 70, pm = 0; pts.forEach(function (p) { pm = Math.max(pm, p[1]); });
      var ymax = pm * 1.18, step = (x1 - x0) / n, bw = Math.min(step * .78, 110);
      function Y(v) { return y0 - v / ymax * (y0 - y1); }
      var ticks = niceTicks(0, ymax, 5); ticks.forEach(function (t) { if (t <= ymax) { line(ctx, [[x0, Y(t)], [x1, Y(t)]], C.rule, 1); text(ctx, +t.toFixed(3), x0 - 12, Y(t), C.muted, 22, "right"); } });
      line(ctx, [[x0, y0], [x1, y0]], C.rule, 2);
      var cum = 0, tot = 0; pts.forEach(function (p) { tot += p[1]; if (p[0] <= s.k) cum += p[1]; });
      pts.forEach(function (p, i) { var cx = x0 + step * (i + .5), sel = p[0] === s.k;
        ctx.fillStyle = sel ? C.terra : C.sage; ctx.fillRect(cx - bw / 2, Y(p[1]), bw, y0 - Y(p[1]));
        if (p[0] <= s.k && !sel) { ctx.fillStyle = C.terra; ctx.globalAlpha = .35; ctx.fillRect(cx - bw / 2, Y(p[1]), bw, y0 - Y(p[1])); ctx.globalAlpha = 1; }
        text(ctx, p[0], cx, y0 + 26, sel ? C.hi : C.ink, 24, "center");
        if (n <= 11 || sel) text(ctx, p[1].toFixed(n <= 11 ? 3 : 3), cx, Y(p[1]) - 16, sel ? C.hi : C.ink, 21, "center"); });
      text(ctx, "k  (a value of N you ask about; click a bar)", (x0 + x1) / 2, y0 + 62, C.muted, 22, "center");
      text(ctx, "P(N = k)", x0 - 80, 40, C.muted, 22, "left"); text(ctx, m.name, x0, 28, C.ink, 23, "left");
      var pk = 0; pts.forEach(function (p) { if (p[0] === s.k) pk = p[1]; });
      u.read.innerHTML = "<b>How to calculate:</b> " + how(s.k, pk) + ". &nbsp; <b>All bars add to</b> " + tot.toFixed(3) + ". &nbsp; <b>P(N ≤ " + s.k + ")</b> = the shaded bars added up = " + cum.toFixed(3) + ". " +
        "<br><b>N</b> is the number you will get (not known until you measure). <b>k</b> is one particular value you ask about, like P(N=" + s.k + ").";
    }
    function pick(ev) { var r = cv.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width, m = model(), n = m.pts.length, x0 = 110, x1 = W - 50,
        i = Math.floor((px - x0) / ((x1 - x0) / n)); if (i >= 0 && i < n) { s.k = m.pts[i][0]; draw(); } }
    cv.addEventListener("click", pick); cv.style.cursor = "pointer";
    var sel = select(u.bar, "distribution", [["die", "a fair die"], ["coin", "10 coin flips"], ["pois", "photon counts (Poisson)"]], function (v) {
      s.d = v; lamCtl.parentNode.style.display = v === "pois" ? "" : "none"; s.k = v === "die" ? 3 : v === "coin" ? 5 : Math.round(s.lam); draw(); });
    lamCtl = slider(u.bar, "mean λ", 0.5, 12, 0.5, s.lam, function (v) { return v.toFixed(1); }, function (v) { s.lam = v; s.k = Math.min(s.k, Math.ceil(v + 5 * Math.sqrt(v) + 3)); draw(); });
    lamCtl.parentNode.style.display = "none"; draw();
  }

  /* ================= 8. pdf: probability is an area ================= */
  function erf(x) { var t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
  function wPdf(host) {
    var u = build(host), s = {d: "bus", a: 4, b: 5}, ctl = {};
    var D = {bus: {xr: [0, 10], f: function (x) { return x >= 0 && x <= 10 ? 0.1 : 0; }, cdf: function (x) { return Math.max(0, Math.min(10, x)) / 10; }, name: "bus arrival time, equally likely anywhere in 0 to 10 minutes", unit: "minutes"},
             gauss: {xr: [0, 10], f: function (x) { return normPdf(x, 5, 1.5); }, cdf: function (x) { return .5 * (1 + erf((x - 5) / (1.5 * Math.SQRT2))); }, name: "a measurement: Gaussian, mean 5, spread 1.5", unit: ""},
             narrow: {xr: [4, 6], f: function (x) { return normPdf(x, 5, 0.2); }, cdf: function (x) { return .5 * (1 + erf((x - 5) / (0.2 * Math.SQRT2))); }, name: "a very precise measurement: Gaussian, mean 5, spread 0.2", unit: ""}};
    function draw() {
      var d = D[s.d], xr = d.xr, ctx = u.ctx, ymax = 0, v; for (v = xr[0]; v <= xr[1]; v += (xr[1] - xr[0]) / 200) ymax = Math.max(ymax, d.f(v)); ymax *= 1.25;
      var P = frame(ctx, xr, [0, ymax], "x", "density p(x)"), pts = [], sh = [[P.X(s.a), P.Y(0)]];
      for (v = xr[0]; v <= xr[1] + 1e-9; v += (xr[1] - xr[0]) / 300) pts.push([P.X(v), P.Y(d.f(v))]);
      for (v = s.a; v <= s.b + 1e-9; v += Math.max((s.b - s.a) / 120, 1e-4)) sh.push([P.X(v), P.Y(d.f(v))]); sh.push([P.X(s.b), P.Y(d.f(s.b))]); sh.push([P.X(s.b), P.Y(0)]);
      ctx.fillStyle = C.terra; ctx.globalAlpha = .45; ctx.beginPath(); sh.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      line(ctx, pts, C.sageT, 4);
      line(ctx, [[P.X(s.a), P.Y(0)], [P.X(s.a), P.y1]], C.hi, 2); line(ctx, [[P.X(s.b), P.Y(0)], [P.X(s.b), P.y1]], C.hi, 2);
      text(ctx, "a", P.X(s.a), P.y1 - 2, C.hi, 24, "center"); text(ctx, "b", P.X(s.b), P.y1 - 2, C.hi, 24, "center");
      text(ctx, d.name, P.x0 + 10, P.y1 + 14, C.ink, 22, "left");
      var area = d.cdf(s.b) - d.cdf(s.a), how;
      if (s.d === "bus") how = "area = width × height = (" + f2(s.b - s.a) + ") × 0.1 = <b>" + area.toFixed(3) + "</b>";
      else how = "area under the curve between a and b = ∫ p(x) dx = <b>" + area.toFixed(3) + "</b> (found by integrating)";
      u.read.innerHTML = "<b>P(a &lt; x &lt; b)</b>, a = " + f2(s.a) + ", b = " + f2(s.b) + ": " + how + ". &nbsp; Total area under the whole curve = 1. " +
        "<br><b>P(x exactly " + f2(s.a) + ") = 0</b>: a single point has no width, so no area. Only a <i>range</i> has a probability." +
        (s.d === "narrow" ? "<br>Peak density here is <b>" + f2(ymax / 1.25) + "</b>, bigger than 1. That is fine: a density is not a probability, only area is." : "");
    }
    function setRange() { var xr = D[s.d].xr; ["a", "b"].forEach(function (k) { ctl[k].min = xr[0]; ctl[k].max = xr[1]; ctl[k].step = (xr[1] - xr[0]) / 200; });
      s.a = xr[0] + (xr[1] - xr[0]) * .4; s.b = xr[0] + (xr[1] - xr[0]) * .5; ctl.a.value = s.a; ctl.b.value = s.b; ctl.a.dispatchEvent(new Event("input")); ctl.b.dispatchEvent(new Event("input")); }
    select(u.bar, "variable", [["bus", "bus wait (flat)"], ["gauss", "Gaussian"], ["narrow", "narrow Gaussian"]], function (v) { s.d = v; setRange(); });
    ctl.a = slider(u.bar, "a", 0, 10, 0.05, s.a, f2, function (v) { s.a = Math.min(v, s.b - 0.01); draw(); });
    ctl.b = slider(u.bar, "b", 0, 10, 0.05, s.b, f2, function (v) { s.b = Math.max(v, s.a + 0.01); draw(); });
    draw();
  }

  /* ================= 9. a zoo of common distributions ================= */
  function lgamma(z) { var g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * z))) - lgamma(1 - z);
    z -= 1; var x = c[0]; for (var i = 1; i < g + 2; i++) x += c[i] / (z + i); var t = z + g + .5; return .5 * Math.log(2 * Math.PI) + (z + .5) * Math.log(t) - t + Math.log(x); }
  function wZoo(host) {
    var u = build(host), cur = "binom", P1, P2, S = {};
    var Z = {
      binom: {label: "Binomial", disc: true, tex: "P(k)=\\binom{n}{k}\\,p^{k}(1-p)^{n-k}", use: "how many of n independent trials succeed (e.g. how many of n photons land in an energy band)",
        p1: ["n", 1, 50, 1, 10, 0], p2: ["p", 0.02, 0.98, 0.02, 0.5, 2],
        pm: function (k, a, b) { if (k > a) return 0; return Math.exp(logFact(a) - logFact(k) - logFact(a - k) + k * Math.log(b) + (a - k) * Math.log(1 - b)); },
        mean: function (a, b) { return a * b; }, v: function (a, b) { return a * b * (1 - b); }, xr: function (a) { return [-0.5, a + 0.5]; }},
      pois: {label: "Poisson", disc: true, tex: "P(k)=\\dfrac{\\lambda^{k}\\,e^{-\\lambda}}{k!}", use: "counts of photons in a time bin (Lecture 1)",
        p1: ["λ", 0.5, 30, 0.5, 4, 1], pm: function (k, a) { return Math.exp(k * Math.log(a) - a - logFact(k)); },
        mean: function (a) { return a; }, v: function (a) { return a; }, xr: function (a) { return [-0.5, Math.ceil(a + 5 * Math.sqrt(a) + 3) + .5]; }},
      gauss: {label: "Gaussian", tex: "p(x)=\\dfrac{1}{\\sqrt{2\\pi}\\,\\sigma}\\exp\\!\\left[-\\dfrac{(x-\\mu)^{2}}{2\\sigma^{2}}\\right]", use: "measurement errors; any sum of many small effects (central limit theorem)",
        p1: ["μ", 0, 10, 0.1, 5, 1], p2: ["σ", 0.5, 3, 0.1, 1.5, 1], f: function (x, a, b) { return normPdf(x, a, b); },
        mean: function (a) { return a; }, v: function (a, b) { return b * b; }, xr: function () { return [-4, 14]; }},
      expo: {label: "Exponential", tex: "p(x)=\\dfrac{1}{\\tau}\\,e^{-x/\\tau},\\quad x\\ge 0", use: "waiting time between random events, e.g. gaps between photon arrivals",
        p1: ["τ (mean wait)", 0.5, 5, 0.1, 2, 1], f: function (x, a) { return x < 0 ? 0 : Math.exp(-x / a) / a; },
        mean: function (a) { return a; }, v: function (a) { return a * a; }, xr: function (a) { return [0, Math.max(8, 6 * a)]; }},
      unif: {label: "Uniform", tex: "p(x)=\\dfrac{1}{b-a},\\quad a\\le x\\le b", use: "complete ignorance within a range (flat prior); the bus wait",
        p1: ["a", 0, 5, 0.1, 2, 1], p2: ["b", 1, 10, 0.1, 8, 1], f: function (x, a, b) { return x >= a && x <= b ? 1 / (b - a) : 0; },
        mean: function (a, b) { return (a + b) / 2; }, v: function (a, b) { return (b - a) * (b - a) / 12; }, xr: function () { return [-1, 11]; }},
      chi2: {label: "Chi-square", tex: "p(x)=\\dfrac{x^{\\nu/2-1}\\,e^{-x/2}}{2^{\\nu/2}\\,\\Gamma(\\nu/2)},\\quad x>0", use: "the fit statistic χ² (sum of ν squared standard Gaussians); goodness of fit (Lecture 3)",
        p1: ["ν (degrees of freedom)", 1, 20, 1, 4, 0], f: function (x, a) { return x <= 0 ? 0 : Math.exp((a / 2 - 1) * Math.log(x) - x / 2 - (a / 2) * Math.LN2 - lgamma(a / 2)); },
        mean: function (a) { return a; }, v: function (a) { return 2 * a; }, xr: function (a) { return [0, Math.max(10, a + 5 * Math.sqrt(2 * a))]; }},
      gamma: {label: "Gamma", tex: "p(x)=\\dfrac{x^{k-1}\\,e^{-x/\\theta}}{\\Gamma(k)\\,\\theta^{k}},\\quad x>0", use: "waiting time until the k-th photon; the posterior of a Poisson rate (Lecture 2)",
        p1: ["k (shape)", 1, 20, 0.5, 3, 1], p2: ["θ (scale)", 0.2, 3, 0.1, 1, 1], f: function (x, a, b) { return x <= 0 ? 0 : Math.exp((a - 1) * Math.log(x) - x / b - lgamma(a) - a * Math.log(b)); },
        mean: function (a, b) { return a * b; }, v: function (a, b) { return a * b * b; }, xr: function (a, b) { return [0, Math.max(6, a * b + 5 * Math.sqrt(a) * b)]; }},
      pareto: {label: "Power law", tex: "p(x)=(\\alpha-1)\\,x^{-\\alpha},\\quad x\\ge 1", use: "photon spectra, luminosity and flux distributions: a straight line on log-log axes",
        p1: ["α", 1.2, 4, 0.1, 2.5, 1], f: function (x, a) { return x < 1 ? 0 : (a - 1) * Math.pow(x, -a); },
        mean: function (a) { return a > 2 ? (a - 1) / (a - 2) : Infinity; }, v: function (a) { return a > 3 ? (a - 1) / ((a - 2) * (a - 2) * (a - 3)) : Infinity; }, xr: function () { return [0.8, 10]; }}};
    function par() { return [+P1.value, P2 && P2.parentNode.style.display !== "none" ? +P2.value : undefined]; }
    function show(z) { return isFinite(z) ? z.toFixed(2) : "infinite"; }
    function draw() {
      var d = Z[cur], pr = par(), a = pr[0], b = pr[1], ctx = u.ctx, xr = d.xr(a, b), pts = [], ymax = 0, i, k, v, m = d.mean(a, b), vr = d.v(a, b), sd = Math.sqrt(vr);
      if (d.disc) { for (k = 0; k <= Math.round(xr[1] - .5); k++) { var pk = d.pm(k, a, b); pts.push([k, pk]); ymax = Math.max(ymax, pk); } }
      else { var st = (xr[1] - xr[0]) / 400; for (v = xr[0] + st * 4; v <= xr[1]; v += st) { var fv = d.f(v, a, b); pts.push([v, fv]); ymax = Math.max(ymax, fv); } }
      ymax = Math.min(ymax * 1.2, cur === "chi2" && a < 3 ? 0.6 : 1e9);
      var Pf = frame(ctx, xr, [0, ymax], d.disc ? "k" : "x", d.disc ? "P(k)" : "p(x)");
      if (isFinite(sd) && sd > 0) { var lo = Math.max(m - sd, xr[0]), hi = Math.min(m + sd, xr[1]); ctx.fillStyle = C.terra; ctx.globalAlpha = .18; ctx.fillRect(Pf.X(lo), Pf.y1, Pf.X(hi) - Pf.X(lo), Pf.y0 - Pf.y1); ctx.globalAlpha = 1; }
      if (d.disc) { var w = Math.max(3, (Pf.x1 - Pf.x0) / (xr[1] - xr[0]) * .7); pts.forEach(function (p) { ctx.fillStyle = C.sage; ctx.fillRect(Pf.X(p[0]) - w / 2, Pf.Y(p[1]), w, Pf.y0 - Pf.Y(p[1])); }); }
      else { var cp = pts.map(function (p) { return [Pf.X(p[0]), Pf.Y(Math.min(p[1], ymax))]; }); line(ctx, cp, C.sageT, 4); }
      if (isFinite(m) && m >= xr[0] && m <= xr[1]) { ctx.setLineDash([10, 8]); line(ctx, [[Pf.X(m), Pf.y0], [Pf.X(m), Pf.y1]], C.hi, 3); ctx.setLineDash([]); }
      text(ctx, d.label, Pf.x1 - 12, Pf.y1 + 14, C.ink, 26, "right");
      u.read.innerHTML = '<div class="zf"></div><b>mean</b> = ' + show(m) + ' &nbsp; <b>variance</b> = ' + show(vr) + ' &nbsp; <b>std. dev.</b> = ' + show(sd) + '<br><span class="muted">dashed line = mean, shaded band = mean ± std. dev.</span><br><b>Used for:</b> ' + d.use;
      if (window.katex) window.katex.render(d.tex, u.read.querySelector(".zf"), {displayMode: true, throwOnError: false});
    }
    function configure() {
      var d = Z[cur], sets = [[P1, d.p1], [P2, d.p2]];
      sets.forEach(function (x) { var inp = x[0], c = x[1], wrap = inp.parentNode;
        if (!c) { wrap.style.display = "none"; return; } wrap.style.display = "";
        wrap.querySelector(".wg-name").textContent = c[0]; inp.min = c[1]; inp.max = c[2]; inp.step = c[3]; inp.value = c[4]; inp.__dec = c[5]; inp.dispatchEvent(new Event("input")); });
    }
    select(u.bar, "distribution", Object.keys(Z).map(function (k) { return [k, Z[k].label]; }), function (v) { cur = v; configure(); draw(); });
    function fm(v) { return v.toFixed(this && 0); }
    P1 = slider(u.bar, "n", 0, 1, 1, 0, function (v) { return v.toFixed(P1 && P1.__dec != null ? P1.__dec : 1); }, function () { draw(); });
    P2 = slider(u.bar, "p", 0, 1, 1, 0, function (v) { return v.toFixed(P2 && P2.__dec != null ? P2.__dec : 1); }, function (v) { if (cur === "unif" && +P1.value >= v - 0.2) { P2.value = +P1.value + 0.5; } draw(); });
    configure(); draw();
  }

  /* ================= 10. measuring a table with a ruler (Gaussian, 1/2/3 sigma) ================= */
  function wRuler(host) {
    var u = build(host), TRUE = 120, s = {sd: 0.5, xs: [], show: true};
    function add(n) { for (var i = 0; i < n; i++) s.xs.push(TRUE + s.sd * gauss()); draw(); }
    function pct(z) { return erf(z / Math.SQRT2); }
    function draw() {
      var ctx = u.ctx, sd = s.sd, xr = [TRUE - 4.2 * sd, TRUE + 4.2 * sd], n = s.xs.length, bw = sd / 3, nb = Math.round((xr[1] - xr[0]) / bw), cnt = [], i, mx = 0;
      for (i = 0; i < nb; i++) cnt.push(0);
      s.xs.forEach(function (x) { var k = Math.floor((x - xr[0]) / bw); if (k >= 0 && k < nb) cnt[k]++; });
      var peak = normPdf(TRUE, TRUE, sd); for (i = 0; i < nb; i++) mx = Math.max(mx, n ? cnt[i] / (n * bw) : 0);
      var P = frame(ctx, xr, [0, Math.max(peak * 1.25, mx * 1.12)], "reading (cm)", "density");
      [[3, .10], [2, .16], [1, .24]].forEach(function (z) { ctx.fillStyle = C.sage; ctx.globalAlpha = z[1]; ctx.fillRect(P.X(TRUE - z[0] * sd), P.y1, P.X(TRUE + z[0] * sd) - P.X(TRUE - z[0] * sd), P.y0 - P.y1); ctx.globalAlpha = 1; });
      for (i = 0; i < nb; i++) if (cnt[i]) { var h = cnt[i] / (n * bw), xa = P.X(xr[0] + i * bw), xb = P.X(xr[0] + (i + 1) * bw);
        ctx.fillStyle = C.sage; ctx.fillRect(xa + 1, P.Y(h), xb - xa - 2, P.y0 - P.Y(h)); ctx.strokeStyle = C.sageT; ctx.lineWidth = 1.5; ctx.strokeRect(xa + 1, P.Y(h), xb - xa - 2, P.y0 - P.Y(h)); }
      if (s.show) { var pts = []; for (var v = xr[0]; v <= xr[1] + 1e-9; v += sd / 20) pts.push([P.X(v), P.Y(normPdf(v, TRUE, sd))]); line(ctx, pts, C.hi, 3.5); }
      ctx.setLineDash([10, 8]); line(ctx, [[P.X(TRUE), P.y0], [P.X(TRUE), P.y1]], C.hi, 2.5); ctx.setLineDash([]);
      [1, 2, 3].forEach(function (z) { [-1, 1].forEach(function (sg) { text(ctx, (sg < 0 ? "−" : "+") + z + "σ", P.X(TRUE + sg * z * sd), P.y1 + 12, C.muted, 21, "center"); }); });
      s.xs.slice(-150).forEach(function (x) { ctx.strokeStyle = C.ink; ctx.globalAlpha = .45; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(P.X(x), P.y0 - 2); ctx.lineTo(P.X(x), P.y0 - 20); ctx.stroke(); ctx.globalAlpha = 1; });
      text(ctx, "true length " + TRUE + " cm", P.X(TRUE) + 10, P.y1 + 40, C.hi, 22, "left");
      if (!n) { u.read.innerHTML = "Press <i>Measure</i>. Each reading = true length + a random error with spread σ = <b>" + sd.toFixed(1) + " cm</b> (how far a typical reading is from the true value)."; return; }
      var m = mean(s.xs), within = [1, 2, 3].map(function (z) { var k = 0; s.xs.forEach(function (x) { if (Math.abs(x - TRUE) <= z * sd) k++; }); return k; });
      u.read.innerHTML = "<b>" + n + "</b> readings, mean = <b>" + m.toFixed(2) + "</b> cm (true " + TRUE + "). Share of readings within: " +
        [1, 2, 3].map(function (z, j) { return "±" + z + "σ: <b>" + (100 * within[j] / n).toFixed(1) + "%</b> (theory " + (100 * pct(z)).toFixed(1) + "%)"; }).join(" &nbsp;·&nbsp; ") +
        "<br>A reading beyond ±3σ is rare: that is why \"3σ\" is a high bar. With few readings the shares wobble; with many they settle on the theory values.";
    }
    slider(u.bar, "reading spread σ (cm)", 0.1, 2, 0.1, s.sd, f1, function (v) { s.sd = v; s.xs = []; draw(); });
    button(u.bar, "Measure once", function () { add(1); }); button(u.bar, "Measure 10", function () { add(10); });
    button(u.bar, "Measure 100", function () { add(100); }); button(u.bar, "Measure 1000", function () { add(1000); });
    button(u.bar, "Clear", function () { s.xs = []; draw(); });
    checkbox(u.bar, "show true curve", true, function (c) { s.show = c; draw(); });
    add(30);
  }

  /* ================= 11. what S/N = 3 means ================= */
  function wSNR(host) {
    var u = build(host), SIG = 10, s = {sn: 3};
    function tail(z) { return 0.5 * (1 - erf(z / Math.SQRT2)); }
    function draw() {
      var ctx = u.ctx, xr = [-45, 75], P = frame(ctx, xr, [0, normPdf(0, 0, SIG) * 1.3], "measured excess counts  (source on − background)", "probability density"), z = s.sn, S = z * SIG, i, pts = [];
      /* tail area beyond the measured value */
      var sh = [[P.X(S), P.Y(0)]]; for (var v = S; v <= xr[1] + 1e-9; v += 0.5) sh.push([P.X(v), P.Y(normPdf(v, 0, SIG))]); sh.push([P.X(xr[1]), P.Y(0)]);
      ctx.fillStyle = C.terra; ctx.globalAlpha = .55; ctx.beginPath(); sh.forEach(function (p, k) { k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      for (v = xr[0]; v <= xr[1] + 1e-9; v += 0.5) pts.push([P.X(v), P.Y(normPdf(v, 0, SIG))]); line(ctx, pts, C.sageT, 4);
      [1, 2, 3, 4, 5].forEach(function (k) { line(ctx, [[P.X(k * SIG), P.y0], [P.X(k * SIG), P.y0 + 8]], C.muted, 2); text(ctx, k + "σ", P.X(k * SIG), P.y0 - 14, C.muted, 21, "center"); });
      text(ctx, "0", P.X(0), P.y0 - 14, C.muted, 21, "center");
      ctx.setLineDash([10, 8]); line(ctx, [[P.X(S), P.y0], [P.X(S), P.y1 + 55]], C.hi, 3.5); ctx.setLineDash([]);
      text(ctx, "your measured excess S = " + S.toFixed(0) + " counts  (" + z.toFixed(1) + "σ)", P.X(S) + (S > 40 ? -12 : 12), P.y1 + 40, C.hi, 23, S > 40 ? "right" : "left");
      text(ctx, "green curve: what noise alone gives if there is NO source (spread σ = " + SIG + " counts)", P.x0 + 12, P.y1 + 12, C.sageT, 22, "left");
      var p = tail(z);
      u.read.innerHTML = "<b>S/N = S / σ = " + S.toFixed(0) + " / " + SIG + " = " + z.toFixed(1) + "</b>: the measured signal sits <b>" + z.toFixed(1) + "σ</b> above zero (the red dashed line is " + z.toFixed(1) + " noise-widths from the middle of the green curve). " +
        "<br>Red area = chance that noise alone, with no source, gives a value this high or higher: <b>" + (p < 0.001 ? p.toExponential(2) : p.toFixed(4)) + "</b>" + (p > 0 && p < 0.5 ? " (about 1 in " + Math.round(1 / p).toLocaleString() + ")" : "") + ". " +
        (z < 2 ? "Easily just noise." : z < 3 ? "Suspicious, not convincing." : z < 5 ? "Hard to blame on noise alone: the usual detection bar is 3σ." : "Very unlikely to be noise.");
    }
    slider(u.bar, "S/N (signal divided by noise)", 0, 6, 0.1, s.sn, f1, function (v) { s.sn = v; draw(); });
    draw();
  }

  /* ================= 12. signal + noise simulator ================= */
  function wSigNoise(host) {
    var u = build(host), N = 120, T0 = 60, WID = 5, BW = 6, YR = [-100, 150], FR = 0.64;
    var s = {sig: 25, noi: 10, view: "both", seed: 7}, z = [];
    function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function resample() { var r = rng(s.seed), i, a, b; z = []; for (i = 0; i < N; i++) { a = r() || 1e-9; b = r(); z.push(Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b)); } }
    function pulse(i) { return s.sig * Math.exp(-Math.pow(i - T0, 2) / (2 * WID * WID)); }
    function draw() {
      var ctx = u.ctx, P = frame(ctx, [0, N / FR], YR, "", "counts in each time bin  (signal + noise)"), xs = P.X(N), i, v, sg = s.noi;
      var showN = s.view !== "signal", showS = s.view !== "noise";
      /* 1σ and 3σ bands of the noise */
      ctx.fillStyle = C.sageT; ctx.globalAlpha = .10; ctx.fillRect(P.x0, P.Y(3 * sg), xs - P.x0, P.Y(-3 * sg) - P.Y(3 * sg)); ctx.globalAlpha = .18; ctx.fillRect(P.x0, P.Y(sg), xs - P.x0, P.Y(-sg) - P.Y(sg)); ctx.globalAlpha = 1;
      ctx.setLineDash([8, 7]); [1, 3].forEach(function (k) { [1, -1].forEach(function (sgn) { line(ctx, [[P.x0, P.Y(sgn * k * sg)], [xs, P.Y(sgn * k * sg)]], C.sageT, 1.8); }); }); ctx.setLineDash([]);
      [[1, "1σ"], [3, "3σ"]].forEach(function (a) { var y = P.Y(a[0] * sg); if (y > P.y1 + 10) text(ctx, "+" + a[1], xs - 6, y - 14, C.sageT, 20, "right"); });
      line(ctx, [[P.x0, P.Y(0)], [xs, P.Y(0)]], C.muted, 1.5);
      /* values shown */
      var vals = [];
      for (i = 0; i < N; i++) { v = (showS ? pulse(i) : 0) + (showN ? sg * z[i] : 0); vals.push(v); }
      if (showS) { var pts = []; for (i = 0; i < N; i += 0.5) pts.push([P.X(i), P.Y(pulse(i))]); line(ctx, pts, C.terra, 4.5); }
      ctx.fillStyle = s.view === "signal" ? C.terra : (s.view === "noise" ? C.sageT : C.ink);
      for (i = 0; i < N; i++) { if (s.view === "signal" && i % 3) continue; ctx.beginPath(); ctx.arc(P.X(i + .5), P.Y(Math.max(YR[0], Math.min(YR[1], vals[i]))), 5, 0, 7); ctx.fill(); }
      text(ctx, "time bin  (each bin is one short time slice)", (P.x0 + xs) / 2, H - 16, C.ink, 24, "center");
      /* distribution panel: histogram of the values, rotated so the counts axis is shared */
      ctx.fillStyle = C.ground; ctx.fillRect(xs + 30, 0, W - xs - 30, H);
      var hx0 = xs + 80, hx1 = W - M.r, bn = {}, bs = {}, bt = {}, mx = 1, kk, b0, wd = hx1 - hx0;
      function add(o, x) { var k = Math.floor((Math.max(YR[0], Math.min(YR[1] - 1e-6, x)) - YR[0]) / BW); o[k] = (o[k] || 0) + 1; }
      for (i = 0; i < N; i++) { add(bn, sg * z[i]); if (pulse(i) >= 1) add(bs, pulse(i)); add(bt, vals[i]); }
      function top(o) { var m = 0; Object.keys(o).forEach(function (k) { m = Math.max(m, o[k]); }); return m; }
      mx = s.view === "signal" ? top(bs) : Math.max(top(bn), s.view === "both" ? top(bt) : 0, N * BW * normPdf(0, 0, sg)); mx = Math.min(mx, 60) * 1.1;
      line(ctx, [[hx0, P.y0], [hx0, P.y1]], C.rule, 1.5); line(ctx, [[hx0, P.y0], [hx1, P.y0]], C.rule, 1.5);
      function bars(o, col, a) { ctx.fillStyle = col; ctx.globalAlpha = a; Object.keys(o).forEach(function (k) { b0 = YR[0] + k * BW; ctx.fillRect(hx0, P.Y(b0 + BW) + 1, Math.min(o[k] / mx, 1) * wd, P.Y(b0) - P.Y(b0 + BW) - 1); }); ctx.globalAlpha = 1; }
      if (showN) bars(bn, C.sageT, .6);
      if (showS) bars(bs, C.terra, .6);
      if (showN && showS) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); for (kk = 0; kk < (YR[1] - YR[0]) / BW; kk++) { var yy = P.Y(YR[0] + kk * BW + BW / 2), xx = hx0 + Math.min((bt[kk] || 0) / mx, 1) * wd; kk ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
      /* legend */
      var lg = [[C.sageT, "noise"], [C.terra, "signal"]].filter(function (a, k) { return k ? showS : showN; }); if (showN && showS) lg.push([C.ink, "signal + noise (outline)"]);
      lg.forEach(function (a, k) { ctx.fillStyle = a[0]; ctx.fillRect(hx0 + 14, P.y1 + 44 + k * 28, 18, 18); text(ctx, a[1], hx0 + 40, P.y1 + 54 + k * 28, C.ink, 20, "left"); });
      text(ctx, "distribution of the values", (hx0 + hx1) / 2, P.y1 + 4, C.ink, 22, "center");
      text(ctx, "number of time bins with that value", (hx0 + hx1) / 2, H - 16, C.ink, 20, "center");
      /* readout */
      var sn = s.noi > 0 ? s.sig / s.noi : 0, over3 = 0, over1 = 0;
      for (i = 0; i < N; i++) { if (sg * z[i] > 3 * sg) over3++; if (Math.abs(z[i]) > 1) over1++; }
      var verdict = sn < 1 ? "Peak is below 1σ: it hides inside the noise band." : sn < 3 ? "Peak is between 1σ and 3σ: visible, but noise could fake it." : "Peak is beyond 3σ: it clears the noise band.";
      u.read.innerHTML = "<ul class='rd'><li>Noise strength σ = <b>" + sg.toFixed(0) + "</b> counts; signal height S = <b>" + s.sig.toFixed(0) + "</b> counts, so <b>S/N = " + sn.toFixed(1) + "</b>. " + verdict + "</li>" +
        "<li>How to read the right panel: each bar is a range of values (same vertical scale as the left plot); its length is how many time bins fall in that range. Green = noise values, red = signal values (pulse bins only), black outline = their sum.</li><li>Noise-only bins outside ±1σ: <b>" + over1 + "</b> of " + N + " (theory about 32%, i.e. 38). Above +3σ: <b>" + over3 + "</b> (theory about 0.2).</li></ul>";
    }
    select(u.bar, "Show", [["both", "signal + noise"], ["noise", "noise only"], ["signal", "signal only"]], function (v) { s.view = v; draw(); });
    slider(u.bar, "signal height S (counts)", 0, 100, 1, s.sig, function (v) { return v.toFixed(0); }, function (v) { s.sig = v; draw(); });
    slider(u.bar, "noise strength σ (counts)", 1, 30, 1, s.noi, function (v) { return v.toFixed(0); }, function (v) { s.noi = v; draw(); });
    button(u.bar, "New noise sample", function () { s.seed = Math.floor(Math.random() * 1e6); resample(); draw(); });
    resample(); draw();
  }

  /* ================= 13. stacking telescope frames (2D) ================= */
  function wStack(host, mode) {
    var u = build(host), NP = 44, SC = 10, NF = 100, S0 = 12, SIG0 = 10, SPSF = 1.6, LO = -15, HI = 45;
    var STARS = [[28, 14, 90], [12, 30, 35], [32, 32, S0]], TG = STARS[2], BP = 12;   /* blank patch: x,y in 0..BP-1 */
    var s = {n: 1, seed: 11}, fr = [], ps = [], off = document.createElement("canvas");
    off.width = NP; off.height = NP;
    function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function truth(x, y) { var v = 0; STARS.forEach(function (a) { v += a[2] * Math.exp(-(Math.pow(x - a[0], 2) + Math.pow(y - a[1], 2)) / (2 * SPSF * SPSF)); }); return v; }
    function resample() {
      var r = rng(s.seed), f, i, a, b, x, y, T = []; fr = [];
      for (i = 0; i < NP * NP; i++) T.push(truth(i % NP, Math.floor(i / NP)));
      for (f = 0; f < NF; f++) { var im = new Float32Array(NP * NP); for (i = 0; i < NP * NP; i++) { a = r() || 1e-9; b = r(); im[i] = T[i] + SIG0 * Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); } fr.push(im); }
      /* measured noise in the blank patch for every stack size k = 1..NF */
      var sum = new Float64Array(BP * BP); ps = [];
      for (f = 0; f < NF; f++) { var k = f + 1, m = 0, q = 0, n = BP * BP, v;
        for (y = 0; y < BP; y++) for (x = 0; x < BP; x++) { sum[y * BP + x] += fr[f][y * NP + x]; v = sum[y * BP + x] / k; m += v; q += v * v; }
        m /= n; ps.push(Math.sqrt(Math.max(q / n - m * m, 0) * n / (n - 1))); }
    }
    function stackImg(n) { var out = new Float32Array(NP * NP), f, i; for (f = 0; f < n; f++) for (i = 0; i < NP * NP; i++) out[i] += fr[f][i]; for (i = 0; i < NP * NP; i++) out[i] /= n; return out; }
    function paint(im, x0, y0) {
      var id = off.getContext("2d").createImageData(NP, NP), i, o = [0, 0, 0];
      for (i = 0; i < NP * NP; i++) { ramp((im[i] - LO) / (HI - LO), o); id.data[4 * i] = o[0]; id.data[4 * i + 1] = o[1]; id.data[4 * i + 2] = o[2]; id.data[4 * i + 3] = 255; }
      off.getContext("2d").putImageData(id, 0, 0); u.ctx.imageSmoothingEnabled = false; u.ctx.drawImage(off, x0, y0, NP * SC, NP * SC);
    }
    function marks(x0, y0) {
      var c = u.ctx; c.strokeStyle = "#FFC857"; c.lineWidth = 3; c.setLineDash([7, 5]);
      c.beginPath(); c.arc(x0 + (TG[0] + .5) * SC, y0 + (TG[1] + .5) * SC, 30, 0, 7); c.stroke(); c.strokeRect(x0, y0, BP * SC, BP * SC); c.setLineDash([]);
      tag(c, "target", x0 + (TG[0] + .5) * SC, y0 + (TG[1] + .5) * SC + 52, "center", 20, "#FFC857");
      tag(c, "blank patch", x0 + 6, y0 + BP * SC + 18, "left", 18, "#FFC857");
    }
    function draw() {
      var c = u.ctx, n = s.n, IY = 48, i, st = stackImg(n);
      c.clearRect(0, 0, W, H); c.fillStyle = C.ground; c.fillRect(0, 0, W, H);
      paint(fr[0], 30, IY); marks(30, IY); text(c, "one photo (single exposure)", 30 + NP * SC / 2, 24, C.ink, 26, "center");
      paint(st, 520, IY); marks(520, IY); text(c, n + " photo" + (n > 1 ? "s" : "") + " averaged", 520 + NP * SC / 2, 24, C.ink, 26, "center");
      /* plot of measured noise-derived quantity versus number of frames */
      var px0 = 1080, px1 = 1560, py0 = 430, py1 = 70, rel = mode === "rel";
      var yl = rel ? [0.03, 2] : [0.5, 20], LX = Math.log(100), LY = [Math.log(yl[0]), Math.log(yl[1])];
      function X(v) { return px0 + Math.log(v) / LX * (px1 - px0); } function Y(v) { return py0 - (Math.log(v) - LY[0]) / (LY[1] - LY[0]) * (py0 - py1); }
      function val(sg) { return rel ? sg / S0 : S0 / sg; }
      c.strokeStyle = C.rule; c.fillStyle = C.muted; c.lineWidth = 1; c.font = "20px " + FONT; c.textBaseline = "middle";
      [1, 2, 5, 10, 20, 50, 100].forEach(function (v) { c.globalAlpha = .45; c.beginPath(); c.moveTo(X(v), py1); c.lineTo(X(v), py0); c.stroke(); c.globalAlpha = 1; c.textAlign = "center"; c.fillText(v, X(v), py0 + 20); });
      (rel ? [0.05, 0.1, 0.2, 0.5, 1, 2] : [1, 2, 5, 10, 20]).forEach(function (v) { c.globalAlpha = .45; c.beginPath(); c.moveTo(px0, Y(v)); c.lineTo(px1, Y(v)); c.stroke(); c.globalAlpha = 1; c.textAlign = "right"; c.fillText(rel ? (v * 100) + "%" : v, px0 - 8, Y(v)); });
      line(c, [[px0, py0], [px1, py0]], C.rule, 1.5); line(c, [[px0, py0], [px0, py1]], C.rule, 1.5);
      var th = []; for (i = 1; i <= 100; i += .5) th.push([X(i), Y(val(SIG0 / Math.sqrt(i)))]); line(c, th, C.sageT, 3.5);
      c.fillStyle = C.ink; for (i = 1; i <= NF; i++) { c.globalAlpha = .55; c.beginPath(); c.arc(X(i), Y(val(ps[i - 1])), 3.5, 0, 7); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = C.hi; c.beginPath(); c.arc(X(n), Y(val(ps[n - 1])), 9, 0, 7); c.fill();
      text(c, "number of photos averaged (N)", (px0 + px1) / 2, H - 14, C.ink, 22, "center");
      text(c, rel ? "relative error = noise / signal" : "S/N = signal / noise", (px0 + px1) / 2, 24, C.ink, 24, "center");
      text(c, "green curve: theory " + (rel ? "(0.83 / √N)" : "(1.2 × √N)") + ";  dots: measured on these frames", (px0 + px1) / 2, 50, C.muted, 18, "center");
      var s1 = ps[0], sN = ps[n - 1], vis = S0 / sN < 2 ? "target is lost in the noise" : S0 / sN < 4 ? "target is faintly visible" : "target is clearly visible";
      u.read.innerHTML = "<ul class='rd'><li><b>One photo</b>: noise per pixel (measured in the blank patch) = " + s1.toFixed(1) + ", target height S = " + S0 + ", so S/N = " + (S0 / s1).toFixed(1) + " and relative error = " + (100 * s1 / S0).toFixed(0) + "%.</li>" +
        "<li><b>Average of " + n + " photo" + (n > 1 ? "s" : "") + "</b>: noise = " + sN.toFixed(1) + " (theory " + (SIG0 / Math.sqrt(n)).toFixed(1) + " = " + SIG0 + " / √" + n + "), so S/N = " + (S0 / sN).toFixed(1) + " and relative error = " + (100 * sN / S0).toFixed(0) + "%: " + vis + ".</li></ul>";
    }
    slider(u.bar, "frames averaged (N)", 1, NF, 1, s.n, function (v) { return v.toFixed(0); }, function (v) { s.n = Math.round(v); draw(); });
    button(u.bar, "New noise", function () { s.seed = Math.floor(Math.random() * 1e6); resample(); draw(); });
    resample(); draw();
  }

  var GALB64 = "CQ0NCQ0NCQ0GDRwQDRk0Hy4rMSgoIiIlKCgxND5BQUZORklJTktQUFBVV1lbXmBeYGRiYmJiYmBeXmRiW1tZV1VVUlJSVVVSUlJQUE5LS0tJQUFGSUZQPjw5MSslHyUcDQ0NDRAQDQk2QRkTExYWJURgWVU0KyUoKC48PD4+PEFZS0tLUlVZV1tbXmRkaGhsbG5ubnBybGpsampoZmRgYmJeWVlZWVdXVVVVUlJSUlVQTktGbqlQRlVENjErKx8WAw0NDRANDQ0oKwkQExYcLkat0W42Li4uLjY2ND48QUZOTlBVVV5gYGRoZmpucnJ1d3l3e3l3e3t5dXJ0dHBqaGxiYGBeW1teW1lXV1dXWVdZVVJQaIFSTk5BPDlELiIfOQYNCQkJDRANEBkTFhkfK0uszWY8NDE5NjZbaD5ESU5VVVleXmRmaGxscnJ1dXmBg4mGgICBgYCBhX58fnx1cGpoaGZmZGBgYFtbWVtZWVteWVdbUkRQUEZGOVV0KCgiIgkJCQ0NDRATFhYZGR8iKE5icoVVPjY2OTZwfERQUFVZXmRmZmhucm50e3l7foiLy8GOjouLi4uLi5+WhYOBe3RwbmpqaGRiYmBgXl5gYGJiZF5bW1VQUEtJQT48MSgfAwkNDRANEBAQExMcHB8oMTk+j8pXPDk5OURERFJVWVtgaG5wcHJ0dXd+gYCGjJKdw7+ZmJOWlpiWn7Wpj46Mi353dHBsbGhoZmRgYmRmYmRoaGZiXltZV1JJV0s5MS40DQ0NDQ0NEBATFiIlIigrLi5EcmhQOTk5QUlOVVVbYGRoam50dXV1eX6DhouPjpilmqqqpaOioaGfpKKZmpqdo4uAeXRydG5uamhmZmZmaGhqampmZGReW1dQVU48NjQ0CRAQDRAQExMWHyUiJSguLjE8Pjk8PjxBSU5VW15iZmhsbnJ1dHV3fIOBiJGVnJ6doaitrLKrqaipqaqin52nqJyPgXx7d3RycG5sbGpqbGxscHRubGZkYFdXUElXSTErDQ0NEBATExYZJSg0MTkxOTE2Njk5PkRGUFdbXmJocHJwdHR1d3l7foOJjI+RlZ2dnaisqbWvrbG0tKuoq6evqKmciYaAe3t3dXJycG5wbnBwdHRycmxqaGBgW1JZTjErDQ0TEBMZFhwiGSs5YGpkRDQ2OTlBRE5VVVliZGhucHJ0dXd3e3x+gYOIjJKWnaGhn6esrbWytL6yu7atsLS0qaKVj4+JhoF8eXd3dHRycnRydXd1cnJ3d3dwclVQTjkuEBAQEBYWFh8iXkFEfN6eXj45PD5ERlVmXl5kbm5scHBydXd5fH6Dg4WIjJGfrJ+hoZ+ho6uwr7Wwt7+0sbq8srSfkpOSjomFhXx5eXl5d3d3dXl5dHJ8pLKogFlXSzkxEBANExMZIh8iUDxBebeJUkRBQURJUFVbYmZqamxucHRydHd+g36Ii4WJi4iOmJ6YnqKkoquop6+zsbe7vby8uMGynpWVmp2WlYWBfHt3fn55d4B8hYV+wv/TgHJeSzw0DRATFiUfHCIrJSs2UFBmbE5BTlBQV2BkZGpwcmpwbnJ0eXl8gX6FiYWIiYuPkZ2jqqyip6WnqLCytL/JztjHubOtoZiZp7CckomJgX6AgH57e4B5n6h+w/LGe2pkSz4xHxATFiIfMTYrKzFOPEGJuE5JSVBVW2BkZGRubm5ucnR1eXt7fIGIhYWGiIyPkpKvys2/o6Kkq6+0v8bExcrSvri0qp2apamhmIuOiYWFgYB8foGOfnyJnpaSe2ZbS0Q2FhYZMSIfLi4rMTZVS0ZbYlJJS1JZW15kZmZqbm5wdHV3d3t8gIWGgYWGiImMj5mz+P/MqKOnsLG7usHKzcvJwb6+taKcpaufkZKSj4yFgYGAgICIgH6AfIFycGxXS0Y8FhkZOSUiKCgxNDY0QURGRFJXTlVZXmJiaG5ucHV1dXd5eXyDhYODhYOFiYmMjpi59f/Jp6OlrLG5vsHJycvOxsTEt7ClqaiTlZqWkpGOhYWDhYGFgYOBfHx1cGhbTkE8GRkfHCIoKC4xNDY5OUFGSUtOUFVZXmJkbHBycnl+e3t8gIGDnKuchYWJi4mLjJKwv8G/p6Goq6+5wcfU18zPzMjH1c62rJqon56ZlpiTj4iGiImFg4iDg353bmxiUkY8GRwiJSUrLi42OTk+QURGS05SV1dbYmRqbnJ5hnuDgX5+hoiDufOlhYmMi4mMj5icn6irsKSqubq8wMHV2s3Qw83Y1da4q6mvnJqnnJaZlY6MjI+JiYuGjoN7d2xiUk5EHBkiJSsrLjE0PD4+RERSUE5ZWV5iZGpucnV3foGDgYWFhYWLp7mehoaJiYySkpaWnaKkqK20x8O6tdTV3czGydHSuby8sbOsn5mqpZqalpicko6OjouOjIN3lX5bWVdQJWQuIislNjQ2PD5BSUlVVVJZXmBmanBydXl8gIODhoiLjI+RkpGRj4+RkpKSlZicoaKlrLa3xMPAxdrVzsvFyszJvdXXwLS2rZ6jsJmZoZ2YlZGSkYuMi4OAfHJiW1JVKDk2MS5BNDk8PkRGSUtQVVlgYmZocHV5e36AgYOIi4mMlqOWlZiTk5aanpqkn5iepKmosbm5w8vJ0tjTyMPDxMvMw8TLwbKnp5+iq5yWnZyZlpWSkZGLmpmDeXBmXldQJSIxNDZOOT4+QUZJS05VV15gYHl1dHt+gYOGiYiLjIySkpKVmp6Tk5qfop2en5+fpaisscDAy+TY1dLJyMK/v8HByb20ybmlpKGovqyVn6WcmZWVlpmTmJmIe3JkZFdSKC4rLjQ0QUFERklLUFdZZmRiaG5yeXuAhoaMj4yOkZWcnKGkpKieoqejo6WhpKSoqaq4v9vS3+HW4NvUysjIxL+5xcq3zM63pLG6rKWWoqOcnJiZmZ+koZWJeXBkW1dQLi40NDlBQURESU5OVVlbe2poanJ1eXuAg4WOj5GVlpyjp6Kyxbutq6+0sq/Js7SxsrXByd/W2NXO393bycXJx728u7jL2s/Auc/MrZ6cpJ+fmp2enJ+ln5WPeW5kXllQPDQ2PD5ERERGSUtSWV5iYGhwcHR3e4CAg5OJkpWVnJyclp23wry0p6y0tNLSwcLAv8bS2NjW287U3t7SxMLL0r/Bt7bb3cnMw8bBtqOeo56imZqjpaOhmJKMe3VkZFtSOTk8PkFGREZJTlBXXmJiaG50dXd7gIOGiYuOk5iinpydlqKxsbKlnaGpx+rfx8fIxtDe3ODh1sra4dPUzsjIzsbBy8zX29vNwr/Avqedn56anZ6lpamsmpKGe3RoW1tXNjk8PkFGSUtOUFVXYmRmcHBydXd+g4aOjIyTmJylnJyfn6WvsbG4vb/H1unf1c/V18/U1t7d2NXZ3NfV0c7Oz8jEycTO4N3MwMHCwKydn56YnKOho7e8mI+De3JoYl5VNjY+QURESU5OUlVbYmRobnB0d3mFg4uTj5KVmZyfnp6jqq+wucHK1tLo+t3P19fW2tfR0tvg293Z2t/Y0tLUzsLDxLjH5NzVycXExbKoqaKZnKOkqrKqmYuBe3JkcmZONjk8REZJS05QV1teYmZqbnJ1eXyAg4mMjpiZnJ6hn6Wor7S3ys7N5Ofj9Onf3drc2dvY1N3g4Ord39jZ0tDR1MrBv73Q2NXYz83HxLWtqaKaoaekr7eymYmFe3RsbGBQPDw+RktLUFBSV2BgZGZqbnR5fH6DiY6Sk5qen6GhqLC3xsvL3ufj6Ozo5efl4ePl3dXY2Nvj3eTj4NjV19TS08u9vLzX0dTU0sjDxLayrKSjpbCruNexkomBgHB7jl5QOUlJREtOUFBSV15gZmp3e3V5fIOPjp6hmp+fsquqtb/K0tPh9vzh4vTw7+Pj6+/kz9TV09zd0t/o5drS2tTSzsW/vbS9zdXa3c7Dx7attaqfoqmsvb6ikYWDfIydgFtVQUZLcGJQUFJXW2BiZmx3e3x+g4yRk5mcnqKjtLS4wsvR197s7Onf3Onm39zr39jKx9fU0tfOzt3m4eHd2M7V0MXCvbbKztfa083Nv7Oztqiioqu6rauci4ODdbuqYmRQRktLp3tOVVdZXmRobG50e4CGi4yRmp+fn6yys77HzM7W2Njo493d397b1tXbz8vX0tvd1djb2M7b4evl29LW0sTFvr/Q6d3P0tLIt7i3r6eopKu7wbKTiYN+fpGFaltORktSV1VSVVlZXmRqdXV5gIWMkpOYnaOlqLnOxMzYzMPIyc3Z3+Lg39zc397c1djh3uDb2+Tn4djp5u/n29vQyMfCvrzG99/J29rHwMG2samvsbqysqSRhX58hpN8ZFJORkZLUlJVVVlkd3BscHl+hYyWmZ6jp6Sos8XOy8vKytje2Njb2uPp6efl4t3e4dve1dXY5eTp6ufq8enf39vb0Mm+v73D3dPP19LOzcG0sK3Gv8G7pJaPg358gYNuXlJLSVVSUFJVV15suIFud3uAhYyTp6iro6zBu8Tb4cvL4ens2tfk6uz0+Ozj3+Xh5OXj4dbb29vn6evx9Obc5uXpzsXFxr2+3dLP0s/Szbyyt8PQvba0p5aPhX58e3lqWVVJSVJVUlJXW15od3R0eXmBhYuVqsGqr7zBxcne5dPh4NvY4e/w9vPu6+rm3tjT19rb4OXj4ePj6e7v8u3j6ePVw77Fw8PJ2szEzdfYy7yzts3HuriwoZyPg36AfHVmWVJJSVBVVVVZW2JmbnJ0dHyGhY6cqLa+t77Ey9HY397gzs7a4ez07+Hh293VycbGytDa5eXk6u/t7u/u8Ovs79/Tw7nGycnO0MzJ0t3YybzBy8a+u7Wrn5iOhXyBeWZeWVBJUFJVV1dZXmJocHJ0dX6JiZGZqeHVt8HJ09XX2OPezczp5+Xi39zVxLm5u8DEytPe5+zp7fDv7uzr7+rs6t3MwsfLysjJxszS3OHYzcjC0M6+urWimpGJgYB3dGZeV0tETlJXV1tbYGRqbHB0e36BjJKYq9nEwcjO1dzn49PT2Nvl6OLXzcvIubOyub7C0N3n7/L08vLw5+Tj4ujq5tXGwMvKycfEv9Xj6t7WzcvJ3Ne6taqhlpGVhXx7cGReWVtJUlVZWVteZGRobHB1e4CFjJWVnqq4zNLP2Oz43dTh5eXl3tvTx8i4t7W1t7zJ1+Lt9Pf39PTx6N/X2N7h5c/Bwc7OyMXEyc7j59zUzsfT3M63sKShj73OiHx5cGJXYIBGUldZWV5gYmZqbnV5fICGkZOapbHA1dXV5+bb1uPd5N3Y2NPNy8m8s7K0vcXO3Or1/P/9+PLt5d/b4Nna18jEydXOxsHJyMzY0tHMzcnJxruwpJ+Yj7m4hXxsZmJbUkZBV1tZXmBiYmhsdHV7fIOOla24pa/F0tTl39bO2+Lb3Njc0drZycK3trW3wMvZ6fn//////fTp4eDX09TTzcPByczMw8HO0s7b2tHJxcPHxrmzpJ6RkZGJgXVsZl5ZUEk+V15gXmJkZmhsdXl8gImSmayxqbjHxdLY18nH0snb2tjSzdXOyMbLvrq7xdDj8////////fPn5N3PyszIxcfMyMbDxc7Q1drY1czEwLvBwLuwpJmOi4iAd3BqYltVUEQ8V1leXmBkaGpucnt+hY+Tmp6irMDKx8nL08/W08/Q1NXPzsvCwcjSx8HDzNvs9vz/////+Ovj3tXPxsTAwc3VzsjDzNLS1dXV1M3OwbO9u7aqn5OLhYB8eW5mXllSTkY+V1tbYGBiaGpudHmAhpKYmZ6pscHOxsTS0s3Pz9LP1NbS0cvKz8nHx8jM1eTv9P3////57ePb0c3Fy9vBwcjDytXMztDP0tTX09/VvLq9v7eonI6Gg3x3cmpiYFdORkE5WVteYGBiZm5ydXmBho+ZnaGstb3ByMbQ09DIyM7R1NfS0M/PzcfSztPb4+fw/P/////37N/UycG7x87BwcTBxNHMztDN1NTGzefEvL2/vK+lmYyDgHl0bGheWVJLRj42WWBeYGBkaHByd3yDiZOcn6e0wcnJxs7Gy83Kzc7S1NnV0tLGwdbS09vj6+3z/v///ffv49jTy82+uLe2t7vGycnJzM7Qy87N2Mi7wb28s6efj4aDgHdwbGRgV1JOUDw2W2BgYmRkbHB1e36FjpaYn6y9ycfE0crNycLJzMrN1dfW0c3Gu8nR1t3t8/f5/P359u3h0snBu720sbW4vcHOzcvSzc7a3NLf0MfJwbu7q6OVi4F+fHRuZmBeV1JLSzw0XmBgYmRocHB3fIGLkpmiqL3IusnB0dvPx8XJysXJ0dPY0sy7vOXf297s8/f39PTz7eXbzMG3s7Ozs8HGysnQ0MrE09Td39ncycnHvLevp5+ShYN7eXBqZGJbUlBQQTw0YGJgYmZobnR3foWSmqqqr7W0tMDEzefRxcXHx8nMztDSztDGw93c2OTq8/Pw7/Ds5NzSyb63tLe4v8PJy87Qy8TIx9HV0NbNy721sK2op5yTiIB5dG5qZmBbUktGPjk0YmBiYmZobHV7hY6aqamstby5u7u/zt/Dwb/Ey8/Oz9jX0NPOztjS2Ont8/Ds6Ofm4djLv7u3tbnAxtDV2NvRzNTIxsfMyMTOxLi2samxqcm/kX6AeWxqZmJXUElEPjYxYGRkYmRwfnV+hqmtoqSzu7zAs7K70dbBwr3J0dDO1dnZ0NTK0efp4efv7evk4d3d2M/Ev7q6vsLIztTV1cnI19nJxcPJx8TDv7u2raepn+zchnyAdGpocGZgVUZBOTEuYGJiYmZ0iHmIiZ+lq6ixuKyvsrS9zMjBxMHJysfN19DM09XHyeb77+Xn4+Ld3dzTzsnCw7zCyMvO187Q1cDS0ufn0M3DxMG3u7WtqZ+SnKqoiXd0dG5oe2R0YEQ8PDQuYGJiZGpudH6FjJOZoqmxs62ts7S7yM7U0cnKwcTW1cnHytHJyOf68eTY0tPT0dbU0c3Mw8HCxcfR2MHGztHHxe3q3cjFxcK8t7Gpp5qPi46Ifndwcm5qZGBSS0Y+OTkrYGRmZmhyeYCLkpmao6ywuLKws7C5wdbk4MzBwcbZ08XBw8jJzOz68Ofj0szS0NLRy8nLzMvMydLLx8LS08zByt/f0sXFwrqztaulnZKJg4F3dXJwbGZiXllSS0E8NC4lZGZkaGx0e4GJkpaepa+wtLCtr7TCw87JtbO1tbjKysW/wMLHxeHw7Onp3cjGz9DJw8TIysrLzdbSz8zJx729vMPL1MG9v7u2q6ejlYyGgHt3dHBwbmZeWVJLSUQ5MSslZGRkZnJ3e4CIlpmkrK2pqquss8LBwsu/r6usq7XAx8HAwcG/vNzp4eHn4c7b0MjNycTAy87Py8LJzsa9rau8u73ByMK6vsGzqKOYjJGPe3V0cGxsaGBbWVJLRD4+NCUlZGRmbHB5fIOWo6OzsKyqp6qvtsDFwcq+ua2tt7m3vr69vr+9weHi4d/d29jp3s3O1NfHx9XZz8jIw7+2r7jFxMHBwMG+t7Kvo5qOjImFd3R0bnBuZmBZV1BGQTk0LiglZGZocHR5gIiSlbStqqqop6qztMLIwcm4paStuLe1tbi8uMDGu9vp3+Pi4Nva39nV2NPX1MvRzsO9vby5zMzJvse7rbq5tK+nmpKLiX55dXR0bHRqYl5XUk5EPDkuKygiZGZobnV5foyLnqqlq6ejpaq1s76+vcSxqKyxsrOxsLHGvrm+wNvi6enb39/d1tHV2dbg28TGxb+7vL3Gz8nAw8y8qrK5sqWflYuGfnl3dHRybmxiYFtXUElBOTYuJSIfZGpubHV8e47A2M60o6ilpauwt7ixurq3uLC3t7Czsa+3tba6v8fG4ObY4vbh09jh29nf2NLJwcG8u7y+vb7EzdTJtLK5r6KcjoiDfHd1cnSTcmZkXldQTkQ+PDkrKCIoZGxubnd8gZzq//+1nKOlpaqwrbG6wLe1sqmssK20r6utsbGzucC9xtXW3N3Vztne1t3X1c/Fwb+1t7m9vr/KycXBuKytpZqOiIN+eXR0cnSRcGRgW1JOSUE8OS4oJSU2ZGhucnR5j630//qyn6WoqKiztK25wcG7tK2rpKqrpaWor7CvtbzCxtXd29XSz87OyMrKzc7Huri2uLm5v8PGwbu7raKkn4yIhXx7d3RydHRmaGRbV1BJREE2LisoIh8cZmpucnd3i7zRzcqwo6ilqKivtLO0v7y5s6qqpaioq6Wkpa+wsri8xOHo1c/JxcnIxL+6wcjRxr/Dvb7BvLi9trKxpZ6kj4aBfnt1dHRycnJsYl5ZUk5GQTk0KyUiHxwfZmpwcnV7lqqnnKGkoZ6jpam1urS2v77CuqyooqmqpaSopa2wsbW7xN3d0dDOyMXIxsrBv7/MzcG3vsTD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", GAL = null;   /* 96x96 grey-scale version of a real galaxy image (author-supplied), used as the 'signal' */
  /* ================= 14. signal hidden in noise, 2D ================= */
  function wSig2D(host) {
    var u = build(host), NP = 48, SC = 8, LO = -30, HI = 50, s = {S: 30, sig: 10, seed: 5, noise: "gauss", shape: "point"}, ub, us, zb, zs, off = document.createElement("canvas");
    off.width = NP; off.height = NP;
    function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function resample() {
      var r = rng(s.seed), i, a, b, n = NP * NP; ub = new Float32Array(n); us = new Float32Array(n); zb = new Float32Array(n); zs = new Float32Array(n);
      for (i = 0; i < n; i++) { ub[i] = r(); us[i] = r(); a = r() || 1e-9; b = r(); zb[i] = Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); a = r() || 1e-9; b = r(); zs[i] = Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b); }
    }
    /* shape of the source, 1 at its brightest point */
    function shape(i) {
      if (s.shape === "real") { if (!GAL) { var bs = atob(GALB64), k; GAL = new Float32Array(bs.length); for (k = 0; k < bs.length; k++) GAL[k] = bs.charCodeAt(k) / 255; } return GAL[i]; }
      var x = i % NP - (NP - 1) / 2, y = Math.floor(i / NP) - (NP - 1) / 2;
      if (s.shape === "point") return Math.exp(-(x * x + y * y) / (2 * 2.6 * 2.6));
      if (s.shape === "ext") return Math.exp(-(x * x + y * y) / (2 * 6 * 6));
      var th = 0.6, ux = Math.cos(th), uy = Math.sin(th), al = x * ux + y * uy, d = -x * uy + y * ux;   /* streak */
      return Math.exp(-d * d / (2 * 1.5 * 1.5)) * (Math.abs(al) < 14 ? 1 : Math.exp(-Math.pow(Math.abs(al) - 14, 2) / 8));
    }
    /* Poisson random number from a fixed uniform u (and normal zn for large means) so sliders change it smoothly */
    function pois(lam, uu, zn) { if (lam <= 0) return 0; if (lam >= 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * zn)); var p = Math.exp(-lam), c = p, k = 0; while (c < uu && k < 200) { k++; p *= lam / k; c += p; } return k; }
    function paint(arr, x0, y0) {
      var id = off.getContext("2d").createImageData(NP, NP), i, o = [0, 0, 0];
      for (i = 0; i < NP * NP; i++) { ramp((arr[i] - LO) / (HI - LO), o); id.data[4 * i] = o[0]; id.data[4 * i + 1] = o[1]; id.data[4 * i + 2] = o[2]; id.data[4 * i + 3] = 255; }
      off.getContext("2d").putImageData(id, 0, 0); u.ctx.imageSmoothingEnabled = false; u.ctx.drawImage(off, x0, y0, NP * SC, NP * SC);
    }
    function draw() {
      var c = u.ctx, Y0 = 56, X = [40, 600, 1160], sz = NP * SC, n = NP * NP, i, pois_ = s.noise === "pois", B = s.sig * s.sig, sh = [], sg = new Float32Array(n), nz = new Float32Array(n), rec = new Float32Array(n);
      for (i = 0; i < n; i++) {
        sh[i] = shape(i);
        if (pois_) { sg[i] = pois(s.S * sh[i], us[i], zs[i]); nz[i] = pois(B, ub[i], zb[i]) - B; }
        else { sg[i] = s.S * sh[i]; nz[i] = s.sig * zb[i]; }
        rec[i] = sg[i] + nz[i];
      }
      c.clearRect(0, 0, W, H); c.fillStyle = C.ground; c.fillRect(0, 0, W, H);
      paint(sg, X[0], Y0); paint(nz, X[1], Y0); paint(rec, X[2], Y0);
      text(c, pois_ ? "signal only (source photons)" : "signal only (the source)", X[0] + sz / 2, 28, C.hi, 25, "center");
      text(c, pois_ ? "noise only (background photons)" : "noise only", X[1] + sz / 2, 28, "#2F5A53", 25, "center");
      text(c, "what the telescope records", X[2] + sz / 2, 28, C.ink, 25, "center");
      text(c, "+", (X[0] + sz + X[1]) / 2, Y0 + sz / 2, C.ink, 70, "center");
      text(c, "=", (X[1] + sz + X[2]) / 2, Y0 + sz / 2, C.ink, 70, "center");
      /* measured noise in a blank corner patch of the recorded image */
      var m = 0, q = 0, k = 0, x, y, v; var pp = NP === 96 ? 8 : 10; for (y = 0; y < pp; y++) for (x = 0; x < pp; x++) { v = rec[y * NP + x]; m += v; q += v * v; k++; } m /= k; var sm = Math.sqrt(Math.max(q / k - m * m, 0) * k / (k - 1));
      var snr = s.sig > 0 ? s.S / s.sig : Infinity;
      var vd = snr < 1 ? "invisible: the source is weaker than the noise" : snr < 3 ? "hard to see: you might guess it is there, noise could fake it" : snr < 5 ? "visible, but not yet a firm detection" : "clearly visible";
      var kind = pois_ ?
        "<li><b>Poisson (photon counting)</b>: each pixel counts photons. Background level B = σ² = " + B.toFixed(0) + " counts per pixel, so the noise is √B = σ. Brighter pixels are noisier (noise = √counts), and the source's own photons are random too.</li>" :
        "<li><b>Gaussian</b>: every pixel gets an independent random value with the same spread σ, whatever its brightness (like detector read-out noise).</li>";
      u.read.innerHTML = "<ul class='rd'><li>Peak signal S = <b>" + s.S + "</b>, noise per pixel σ = <b>" + s.sig + "</b>, so <b>S/N = " + (isFinite(snr) ? snr.toFixed(1) : "∞") + "</b>: " + vd + ". Measured noise (blank corner): <b>" + sm.toFixed(1) + "</b>.</li>" + kind + "</ul>";
    }
    select(u.bar, "Noise type", [["gauss", "Gaussian"], ["pois", "Poisson (photon counts)"]], function (v) { s.noise = v; draw(); });
    select(u.bar, "Signal shape", [["point", "point source (star)"], ["ext", "extended blob (galaxy)"], ["streak", "streak (trail)"], ["real", "real galaxy image"]], function (v) { s.shape = v; NP = v === "real" ? 96 : 48; SC = 384 / NP; off.width = NP; off.height = NP; resample(); draw(); });
    slider(u.bar, "signal strength S (peak)", 0, 80, 1, s.S, function (v) { return v.toFixed(0); }, function (v) { s.S = v; draw(); });
    slider(u.bar, "noise strength σ", 0, 60, 1, s.sig, function (v) { return v.toFixed(0); }, function (v) { s.sig = v; draw(); });
    button(u.bar, "New noise", function () { s.seed = Math.floor(Math.random() * 1e6); resample(); draw(); });
    resample(); draw();
  }

  /* ================= LECTURE 2 ================= */
  function lnPoisL(N, l) { return N === 0 ? -l : N * Math.log(l) - l; }          // ln L(lambda) for N counts, up to a constant
  function lnPoisLmax(N) { return N === 0 ? 0 : N * Math.log(N) - N; }
  function likeInterval(N, k) {                                                  // ln L falls by k^2/2 from its peak
    var d = k * k / 2, lo, hi, a, b, i, m;
    if (N === 0) return [0, d];
    function g(l) { return lnPoisL(N, l) - lnPoisLmax(N) + d; }
    a = 1e-9; b = N; for (i = 0; i < 70; i++) { m = (a + b) / 2; if (g(m) > 0) b = m; else a = m; } lo = (a + b) / 2;
    a = N; b = N + 10 * (d + Math.sqrt(N * d) + 1); for (i = 0; i < 70; i++) { m = (a + b) / 2; if (g(m) > 0) a = m; else b = m; } hi = (a + b) / 2;
    return [lo, hi];
  }
  function sqrtInterval(N, k) { return [N - k * Math.sqrt(N), N + k * Math.sqrt(N)]; }
  function gammaPdf(x, a, b) { return x <= 0 ? 0 : Math.exp((a - 1) * Math.log(x) - b * x + a * Math.log(b) - lgamma(a)); }

  /* --- 1. likelihood of a Poisson rate --- */
  function wLike(host) {
    var u = build(host), s = {n: 3, lam: 4, view: "L", showTrue: true, x: []};
    function gen() { s.x = []; for (var i = 0; i < 10; i++) s.x.push(pois(s.lam)); }
    function draw() {
      var ctx = u.ctx, d = s.x.slice(0, s.n), S = 0, i; d.forEach(function (v) { S += v; });
      var m = S / s.n, se = Math.sqrt(Math.max(m, 0.5) / s.n);
      var lo = Math.max(0, Math.min(m, s.lam) - 5 * se), hi = Math.max(m, s.lam) + 5 * se;
      function lnL(l) { return l <= 0 ? -1e9 : S * Math.log(l) - s.n * l; }
      var lmax = S === 0 ? 0 : S * Math.log(m) - s.n * m;
      function rel(l) { return lnL(l) - lmax; }
      var isL = s.view === "L", yr = isL ? [0, 1.08] : [-5, 0.4];
      var P = frame(ctx, [lo, hi], yr, "guessed rate  λ  (counts per second)", isL ? "likelihood  L(λ) / L(max)" : "ln L(λ) − ln L(max)");
      var NG = 500, pts = [], ivLo = null, ivHi = null;
      for (i = 0; i <= NG; i++) { var l = lo + (hi - lo) * i / NG, r = rel(l); if (r > -0.5 && ivLo === null) ivLo = l; if (r > -0.5) ivHi = l;
        pts.push([P.X(l), P.Y(isL ? Math.exp(r) : Math.max(r, -4.9))]); }
      if (S === 0) { ivLo = 0; ivHi = 0.5 / s.n; }
      // shaded interval
      if (isL) { ctx.fillStyle = "rgba(151,179,174,.55)"; ctx.beginPath(); ctx.moveTo(P.X(lo), P.y0);
        pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); }); ctx.lineTo(P.X(hi), P.y0); ctx.closePath(); ctx.fill(); }
      // cut-off line
      var yc = isL ? Math.exp(-0.5) : -0.5;
      ctx.setLineDash([10, 8]); line(ctx, [[P.x0, P.Y(yc)], [P.x1, P.Y(yc)]], C.muted, 2); ctx.setLineDash([]);
      text(ctx, isL ? "cut-off at 0.61  (ln L has fallen by ½)" : "cut-off: ln L has fallen by ½", P.x1 - 8, P.Y(yc) - 18, "#6B655A", 21, "right");
      line(ctx, pts, C.sageT, 4);
      if (ivLo !== null) { ctx.fillStyle = C.hi; [ivLo, ivHi].forEach(function (v) { ctx.beginPath(); ctx.arc(P.X(v), P.Y(yc), 7, 0, 7); ctx.fill(); }); }
      // best guess
      line(ctx, [[P.X(m), P.y0], [P.X(m), P.y1]], C.hi, 3);
      tag(ctx, "best guess  λ̂ = " + f2(m), Math.min(P.X(m) + 10, P.x1 - 230), P.y1 + 22, "left", 21, C.hi);
      if (s.showTrue) { ctx.setLineDash([4, 8]); line(ctx, [[P.X(s.lam), P.y0], [P.X(s.lam), P.y1]], C.terra, 3); ctx.setLineDash([]);
        tag(ctx, "true rate " + s.lam + "  (unknown in real life)", P.X(s.lam) + (P.X(s.lam) > P.x1 - 400 ? -10 : 10), P.y1 + 62, P.X(s.lam) > P.x1 - 400 ? "right" : "left", 21, C.terra); }
      var se2 = Math.sqrt(m / s.n);
      u.read.innerHTML = "<b>Data</b> (counts in " + s.n + " one-second intervals): <b>" + d.join(", ") + "</b> &nbsp;·&nbsp; best guess = their mean = <b>" + f2(m) + "</b>" +
        "<br><b>Likelihood interval</b> (ln L down by ½): <b>" + f2(ivLo) + " to " + f2(ivHi) + "</b> &nbsp;·&nbsp; compare m ± √(m/n) = " + f2(Math.max(0, m - se2)) + " to " + f2(m + se2) +
        ". More intervals → narrower peak.";
    }
    slider(u.bar, "intervals observed", 1, 10, 1, s.n, function (v) { return v; }, function (v) { s.n = v; draw(); });
    slider(u.bar, "true rate", 1, 15, 1, s.lam, function (v) { return v; }, function (v) { s.lam = v; gen(); draw(); });
    select(u.bar, "plot", [["L", "L (likelihood)"], ["lnL", "ln L (log-likelihood)"]], function (v) { s.view = v; draw(); });
    checkbox(u.bar, "show true rate", true, function (v) { s.showTrue = v; draw(); });
    button(u.bar, "New data", function () { gen(); draw(); });
    gen(); draw();
  }

  /* --- 2. prior x likelihood = posterior --- */
  function wBayes(host) {
    var u = build(host), s = {N: 3, T: 1, lam0: 8, beta: 0, k: 1};
    function draw() {
      var ctx = u.ctx, flat = s.beta === 0, a0 = flat ? 1 : s.beta * s.lam0, b0 = flat ? 0 : s.beta;
      var ap = a0 + s.N, bp = b0 + s.T, al = s.N + 1, bl = s.T, i;
      function q(a, b, p) { var lo = 0, hi = (a + 12 * Math.sqrt(a) + 20) / b; for (var j = 0; j < 60; j++) { var m = (lo + hi) / 2, c = 0, n = 400;
          for (var t = 0; t < n; t++) c += gammaPdf((t + .5) / n * m, a, b); c *= m / n; if (c < p) lo = m; else hi = m; } return (lo + hi) / 2; }
      var xmax = (ap + 6 * Math.sqrt(ap) + 4) / bp; if (!flat) xmax = Math.max(xmax, (a0 + 4 * Math.sqrt(a0)) / b0, s.lam0 * 1.8);
      var ymax = 0, NG = 400, pri = [], lik = [], pos = [];
      for (i = 0; i <= NG; i++) { var x = xmax * i / NG, py = flat ? 0 : gammaPdf(x, a0, b0), ly = gammaPdf(x, al, bl), qy = gammaPdf(x, ap, bp);
        pri.push(py); lik.push(ly); pos.push(qy); ymax = Math.max(ymax, py, ly, qy); }
      if (flat) { var fy = 0.5 * Math.max.apply(null, pos); pri = pri.map(function () { return fy; }); ymax = Math.max(ymax, fy); }
      var P = frame(ctx, [0, xmax], [0, ymax * 1.12], "rate  λ  (counts per second)", "probability density", {noY: true});
      function curve(arr, col, w, dash) { ctx.setLineDash(dash || []); line(ctx, arr.map(function (v, i) { return [P.X(xmax * i / NG), P.Y(v)]; }), col, w); ctx.setLineDash([]); }
      var pk = [0, .6827, .9545, .9973][s.k], tail = (1 - pk) / 2, lo = q(ap, bp, tail), hi = q(ap, bp, 1 - tail);
      ctx.fillStyle = "rgba(156,74,40,.28)"; ctx.beginPath(); ctx.moveTo(P.X(lo), P.y0);
      for (i = 0; i <= NG; i++) { var xx = xmax * i / NG; if (xx >= lo && xx <= hi) ctx.lineTo(P.X(xx), P.Y(pos[i])); } ctx.lineTo(P.X(hi), P.y0); ctx.closePath(); ctx.fill();
      curve(pri, C.terra, 3.5, [12, 8]); curve(lik, C.sageT, 3.5, [3, 6]); curve(pos, C.hi, 5);
      // legend pills
      tag(ctx, flat ? "prior: flat (no preference)" : "prior: rate near " + s.lam0, P.x1 - 8, P.y1 + 20, "right", 21, C.terra);
      tag(ctx, "likelihood: what the data say", P.x1 - 8, P.y1 + 56, "right", 21, C.sageT);
      tag(ctx, "posterior = prior × likelihood", P.x1 - 8, P.y1 + 92, "right", 21, C.hi);
      var mean = ap / bp, mode = ap > 1 ? (ap - 1) / bp : 0;
      u.read.innerHTML = "<b>Data:</b> " + s.N + " counts in " + s.T + " s, so the data alone suggest " + f2(s.N / s.T) + " per second" +
        ((flat) ? " (with a flat prior the posterior has the same shape as the likelihood)" : "") +
        "<br><b>Posterior:</b> mean " + f2(mean) + ", most probable " + f2(mode) + " &nbsp;·&nbsp; <span class='hl'>" + (pk * 100).toFixed(1) + "% credible interval: " + f2(lo) + " to " + f2(hi) + "</span> (shaded)" +
        ". Prior counts as " + (flat ? "no" : f1(s.beta) + " s of") + " earlier data.";
    }
    slider(u.bar, "counts N", 0, 100, 1, s.N, function (v) { return v; }, function (v) { s.N = v; draw(); });
    slider(u.bar, "exposure T (s)", 1, 20, 1, s.T, function (v) { return v; }, function (v) { s.T = v; draw(); });
    slider(u.bar, "prior strength (s of data)", 0, 10, 0.5, s.beta, function (v) { return v === 0 ? "flat" : v; }, function (v) { s.beta = v; draw(); });
    slider(u.bar, "prior guess of rate", 1, 20, 1, s.lam0, function (v) { return v; }, function (v) { s.lam0 = v; draw(); });
    select(u.bar, "interval", [["1", "1σ (68.3%)"], ["2", "2σ (95.4%)"], ["3", "3σ (99.7%)"]], function (v) { s.k = +v; draw(); });
    draw();
  }

  /* --- 3. confidence: coverage of repeated experiments --- */
  function wCover(host) {
    var u = build(host), s = {lam: 3, k: 1, method: "like", view: "runs", runs: []}, NMAX = 160, cache = {};
    function iv(method, k, N) { var key = method + k; if (!cache[key]) { cache[key] = []; for (var n = 0; n <= NMAX; n++) cache[key].push(method === "like" ? likeInterval(n, k) : sqrtInterval(n, k)); } return cache[key][N]; }
    var PK = [0, .6827, .9545, .9973];
    function coverage(method, k, lam) { var p = poisPmf(lam, NMAX), c = 0; for (var n = 0; n <= NMAX; n++) { var r = iv(method, k, n); if (lam >= r[0] && lam <= r[1]) c += p[n]; } return c; }
    function gen() { s.runs = []; for (var i = 0; i < 40; i++) s.runs.push(pois(s.lam)); }
    function draw() {
      var ctx = u.ctx, i, P, cs = coverage("sqrt", s.k, s.lam), cl = coverage("like", s.k, s.lam);
      if (s.view === "runs") {
        var span = 4.2 * Math.sqrt(s.lam + 1) + 2 * s.k, lo = Math.max(0, s.lam - span - 1), hi = s.lam + span + 3;
        P = frame(ctx, [lo, hi], [0, 41], "rate  λ  (counts per second)", "experiment number", {noY: true});
        var hit = 0;
        s.runs.forEach(function (N, j) { var r = iv(s.method, s.k, N), ok = s.lam >= r[0] && s.lam <= r[1], y = P.Y(j + 1); if (ok) hit++;
          ctx.strokeStyle = ok ? C.sageT : C.hi; ctx.lineWidth = 4; ctx.globalAlpha = ok ? .8 : 1;
          ctx.beginPath(); ctx.moveTo(P.X(Math.max(lo, r[0])), y); ctx.lineTo(P.X(Math.min(hi, r[1])), y); ctx.stroke(); ctx.globalAlpha = 1;
          ctx.fillStyle = ok ? C.sageT : C.hi; ctx.beginPath(); ctx.arc(P.X(N), y, 5, 0, 7); ctx.fill(); });
        ctx.setLineDash([6, 8]); line(ctx, [[P.X(s.lam), P.y0], [P.X(s.lam), P.y1]], C.ink, 2.5); ctx.setLineDash([]);
        tag(ctx, "true rate " + s.lam, P.X(s.lam) + 10, P.y1 + 18, "left", 21, C.ink);
        tag(ctx, "green: interval contains the true rate", P.x1 - 8, P.y1 + 18, "right", 21, C.sageT);
        tag(ctx, "red: it misses", P.x1 - 8, P.y1 + 54, "right", 21, C.hi);
        u.read.innerHTML = "<b>These 40 experiments:</b> " + hit + " of 40 intervals contain the true rate (" + Math.round(hit / .4) + "%). " +
          "<b>Long-run coverage at λ = " + s.lam + ":</b> " + (s.method === "like" ? "likelihood interval " + (cl * 100).toFixed(1) : "N ± √N interval " + (cs * 100).toFixed(1)) + "%, promised " + (PK[s.k] * 100).toFixed(1) + "%.";
      } else {
        P = frame(ctx, [0, 30], [0, 1.02], "true rate  λ  (counts per second)", "fraction of experiments that cover the truth");
        var a = [], b = [];
        for (i = 0; i <= 600; i++) { var l = 0.1 + 29.9 * i / 600; a.push([P.X(l), P.Y(coverage("sqrt", s.k, l))]); b.push([P.X(l), P.Y(coverage("like", s.k, l))]); }
        ctx.setLineDash([12, 8]); line(ctx, [[P.x0, P.Y(PK[s.k])], [P.x1, P.Y(PK[s.k])]], C.ink, 2.5); ctx.setLineDash([]);
        line(ctx, a, C.terra, 3); line(ctx, b, C.sageT, 3);
        line(ctx, [[P.X(s.lam), P.y0], [P.X(s.lam), P.y1]], C.muted, 2);
        tag(ctx, "promised: " + (PK[s.k] * 100).toFixed(1) + "%", P.x1 - 8, P.Y(PK[s.k]) - 24, "right", 21, C.ink);
        tag(ctx, "N ± √N", P.x1 - 8, P.y0 - 90, "right", 21, C.terra);
        tag(ctx, "likelihood interval", P.x1 - 8, P.y0 - 54, "right", 21, C.sageT);
        u.read.innerHTML = "<b>Each curve:</b> how often an interval built this way contains the true rate, for every possible true rate. " +
          "At λ = " + s.lam + " (grey line): N ± √N <b>" + (cs * 100).toFixed(1) + "%</b>, likelihood <b>" + (cl * 100).toFixed(1) + "%</b>. The √N recipe undercovers at low rates.";
      }
    }
    slider(u.bar, "true rate", 0.5, 30, 0.5, s.lam, function (v) { return v; }, function (v) { s.lam = v; gen(); draw(); });
    select(u.bar, "level", [["1", "1σ (68.3%)"], ["2", "2σ (95.4%)"], ["3", "3σ (99.7%)"]], function (v) { s.k = +v; draw(); });
    select(u.bar, "interval recipe", [["like", "likelihood (ln L − ½k²)"], ["sqrt", "N ± k√N"]], function (v) { s.method = v; draw(); });
    select(u.bar, "view", [["runs", "40 repeated experiments"], ["curve", "coverage vs true rate"]], function (v) { s.view = v; draw(); });
    button(u.bar, "New 40 experiments", function () { gen(); draw(); });
    gen(); draw();
  }


  /* Real data. GRB 090131090 (Fermi GBM trigger bn090131090): TTE events from NaI n0, n6, n9, na (the catalog detector set),
     50-300 keV, summed and binned at 64 ms from T0-24.96 s. Downloaded from HEASARC with gdt-fermi on 2026-12-02.
     hist: log10(T90) histogram of the Fermi GBM Burst Catalog (HEASARC fermigbrst), retrieved 2026-12-02. */
  var REAL = {"t0":-24.96,"dt":0.064,"c":[89,78,103,73,91,97,81,86,88,93,91,82,95,96,89,95,90,86,98,108,106,106,109,114,101,90,95,94,93,108,96,91,92,112,81,98,94,105,98,82,91,86,110,101,87,101,85,95,114,107,104,112,112,116,107,84,89,91,93,86,112,95,95,95,88,91,109,89,92,93,92,106,101,102,90,98,110,84,97,107,95,96,106,88,100,91,125,86,82,99,99,81,106,111,90,92,99,101,98,78,100,97,92,102,90,70,91,92,118,86,98,105,92,120,92,114,107,80,107,90,102,88,120,105,103,83,105,97,105,92,89,99,94,88,96,101,91,96,94,67,97,83,90,88,96,116,93,82,82,86,87,86,82,74,88,107,97,91,74,101,92,99,100,102,111,80,100,88,79,102,94,100,111,95,87,120,98,124,100,97,102,104,111,94,95,108,80,100,89,96,103,97,99,115,88,90,110,119,97,103,101,88,107,91,78,86,91,97,97,90,79,110,101,94,83,97,105,84,96,106,85,109,97,107,104,92,83,111,91,99,112,127,105,109,97,89,104,99,88,93,107,104,91,112,94,91,94,102,102,105,71,95,94,100,83,95,111,81,101,102,96,105,113,101,78,95,103,97,105,83,96,85,82,91,116,91,109,108,107,93,94,100,98,91,107,102,93,95,101,94,90,105,104,83,90,91,89,83,91,93,107,86,99,92,97,104,100,84,87,94,105,88,120,80,102,108,107,88,99,93,102,92,95,96,96,99,103,83,100,117,63,96,92,74,99,88,101,107,87,73,99,102,88,104,111,92,86,113,79,88,112,91,92,90,115,119,96,115,94,115,94,93,87,81,86,114,94,103,90,101,102,104,75,89,89,93,96,112,96,89,78,91,95,96,116,103,130,137,136,114,125,111,120,105,129,113,110,98,96,109,91,99,100,105,106,106,97,82,101,92,92,93,100,94,111,84,105,102,98,97,96,111,122,147,128,137,140,164,147,146,145,132,140,155,188,203,217,300,307,279,289,296,269,257,218,208,188,168,147,166,131,128,133,140,127,130,112,124,112,114,115,109,101,104,127,111,95,96,86,120,108,83,109,109,117,85,98,117,97,94,94,101,113,171,211,185,238,293,277,274,254,252,225,208,187,240,310,344,351,331,303,296,271,234,233,203,192,194,172,147,138,137,129,115,129,145,102,106,107,104,111,122,108,105,89,104,105,103,105,113,98,99,116,118,100,112,90,95,99,80,106,121,118,99,100,105,106,88,96,113,87,102,91,104,94,99,91,98,106,86,92,118,98,106,103,96,93,92,103,86,80,110,106,94,104,95,101,93,89,83,103,105,115,108,101,106,92,120,88,118,107,81,102,101,98,81,95,86,98,96,103,119,85,111,105,87,92,82,75,89,109,84,108,98,86,101,102,91,107,89,97,88,102,98,102,95,98,99,111,117,102,102,89,92,103,82,112,89,97,105,106,91,96,98,88,86,92,94,102,91,102,87,86,98,78,78,114,105,97,85,104,93,110,98,91,93,92,94,95,95,104,84,95,97,88,99,97,100,93,94,95,88,84,93,122,108,92,90,102,125,99,99,97,91,106,98,119,83,85,101,97,95,93,127,112,77,114,105,106,112,88,101,99,85,90,94,90,94,100,87,111,84,81,101,98,92,101,97,104,94,92,102,112,110,98,110,100,109,110,109,107,139,144,177,234,305,335,388,420,433,461,427,402,342,335,312,298,272,252,274,228,225,206,195,182,194,164,172,190,159,187,158,174,165,152,150,142,121,127,148,141,130,135,154,125,139,124,126,107,119,124,130,122,125,112,123,114,104,111,112,117,136,130,122,132,136,120,125,135,125,131,130,132,128,141,113,140,124,144,162,143,157,176,122,144,192,147,164,151,152,137,146,149,131,149,159,153,148,127,136,151,128,125,125,121,137,115,126,140,134,129,140,131,113,143,133,127,133,132,117,129,108,113,117,133,112,128,131,129,108,98,113,102,107,119,123,104,108,118,124,133,131,144,159,153,153,153,185,186,159,174,192,170,180,187,161,171,171,158,141,141,171,147,146,157,135,136,150,139,147,117,118,111,132,127,127,141,123,123,144,131,131,123,128,140,143,126,102,115,124,137,112,128,129,126,159,125,135,126,128,121,113,119,115,140,132,109,142,114,136,123,119,113,142,119,111,130,134,116,104,101,122,103,111,127,97,110,115,101,107,93,111,103,112,109,112,94,102,119,106,130,113,90,101,102,105,127,106,113,103,115,124,98,117,105,96,119,117,122,115,96,86,113,104,106,103,129,122,112,103,119,112,102,132,91,123,96,106,94,119,100,109,101,106,101,93,88,105,103,94,103,111,106,75,105,109,97,90,106,102,93,98,91,102,107,108,106,89,90,95,73,102,99,105,91,109,86,81,101,93,115,102,102,89,104,100,113,97,118,98,83,108,106,88,89,77,95,96,118,97,93,122,102,94,103,105,98,107,110,93,89,100,85,99,119,99,113,119,93,92,105,99,91,100,91,102,100,103,95,107,98,84,102,85,88,120,104,105,78,104,87,81,103,92,85,93,95,126,88,104,99,96,94,92,107,109,91,96,108,93,87,105,119,101,106,98,97,105,106,97,98,101,93,85,93,93,88,102,81,109,80,109,83,98,94,90,108,113,103,101,98,93,111,117,88,101,89,114,102,101,96,98,85,99,105,97,90,102,105,97,89,96,89,102,106,90,93,91,93,85,109,100,97,102,95,99,108,120,106,105,92,79,99,100,116,111,91,91,95,114,86,117,92,106,103,110,93,103,105,98,104,111,98,95,118,99,115,100,90,75,82,105,117,94,100,102,101,117,86,123,111,97,98,93,93,112,89,97,100,109,129,98,113,90,122,89,103,90,98,89,89,108,96,108,107,107,112,88,104,102,95,95,98,96,94,84,93,91,95,80,107,74,90,92,84,111,99,110,103,83,92,104,106,105,89,90,81,105,95,93,104,88,96,116,100,80,106,90,87,93,104,107,93,100,111,93,104,89,62,90,108,98,92,101,83,95,104,94,89,101,90,84,104,84,100,84,109,100,86,113,91,113,104,84,91,81,80,91,94,103,98,108,95,84,101,86,94,86,115,93,96,95,99,79,77,104,90,87,93,87,102,79,102,94,105,80,114,99,97,97,91,105,100,90,87,85,88,100,91,86,108,107,105,94,80,104,98,96,99,111,98,114,93,103,100,115,98,76,93,94,91,113,97,100,101,90,99,93,95,107,92,97,107,85,93,95,104,86,93,94,86,83,99,104,90,90,81,77,72,106,94,89,90,111,97,85,86,104,100,98,94,99,78,100,79,119,104,111,100,75,89,90,83,107,96,93,90,88,88,115,98,96,102,99,78,93,79,97,104,94,106,89,89,92,94,88,110,100,108,94,94,90,98,97,107,94,123,83,96,84,91,81,99,74,90,93,88,79,103,97,98,117,102,98,79,116,93,108,86,104,92,71,114,82,93,93,82,95,86,98,108,100,85,99,79,118,85,110,89,84,93,95,86,90,103,106,97,111,116,103,96,113,109,104,97,107,98,97,96,98,84,103,115,88,98,110,88,116,91,96,64,101,82,97,105,109,106,88,88,103,112,94,97,84,104,107,110,109,102,106,85,109,105,80,100,90,69,81,75,110,94,100,108,103,83,118,90,83,95,108,103,111,103,88,98,87,87,93,113,95,89,109,89,84,85,109,104,85,84,99,98,106,101,90,99,100,103,96,121,110,103,96,95,95,88,73,125,105,96,112,96,93,97,87,114,74,94,95,92,101,96,84,90,113,102,81,97,108,83,90,100,97,100,85,99,103,99,99,106,114,92,97,84,112,97,95,103,86,96,86,98,102,108,102,100,91,88,91,97,81,85,101,99,103,94,101,107,83,102,81,97,90,111,107,106,119,90,95,96,105,115,83,109],"hist":{"lo":-2.2,"step":0.1,"n":[0,1,0,0,3,1,0,9,5,0,15,17,6,31,60,11,44,77,39,65,84,83,44,70,82,71,73,82,93,126,188,192,206,247,266,302,285,305,270,259,205,164,130,77,52,37,24,15,11,3,0,2]},"ncat":4432,"nshort":747};

  /* ================= LECTURE 3 ================= */
  /* generic plot frame inside a rectangle (does not clear the canvas) */
  function frameR(ctx, R, xr, yr, xlabel, ylabel) {
    var x0 = R.x0, x1 = R.x1, y0 = R.y0, y1 = R.y1;
    var P = {x0: x0, x1: x1, y0: y0, y1: y1,
      X: function (v) { return x0 + (v - xr[0]) / (xr[1] - xr[0]) * (x1 - x0); },
      Y: function (v) { return y0 - (v - yr[0]) / (yr[1] - yr[0]) * (y0 - y1); }};
    ctx.font = "20px " + FONT; ctx.textBaseline = "middle"; ctx.lineWidth = 1; ctx.strokeStyle = C.rule; ctx.fillStyle = C.muted;
    niceTicks(xr[0], xr[1], 8).forEach(function (v) { var x = P.X(v); ctx.globalAlpha = .45; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y0); ctx.stroke(); ctx.globalAlpha = 1;
      if (xlabel !== null) { ctx.textAlign = "center"; ctx.fillText(fmtT(v), x, y0 + 18); } });
    niceTicks(yr[0], yr[1], 4).forEach(function (v) { var y = P.Y(v); ctx.globalAlpha = .45; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.textAlign = "right"; ctx.fillText(fmtT(v), x0 - 8, y); });
    ctx.strokeStyle = C.rule; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.font = "21px " + FONT; ctx.textAlign = "center";
    if (xlabel) ctx.fillText(xlabel, (x0 + x1) / 2, y0 + 42);
    if (ylabel) { ctx.save(); ctx.translate(24, (y0 + y1) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(ylabel, 0, 0); ctx.restore(); }
    return P;
  }
  function clearCv(ctx) { ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.ground; ctx.fillRect(0, 0, W, H); }
  /* rebin the real 64 ms counts by an integer factor */
  function realBinned(k) { var c = REAL.c, n = Math.floor(c.length / k), out = [], i, j, s;
    for (i = 0; i < n; i++) { s = 0; for (j = 0; j < k; j++) s += c[i * k + j]; out.push(s); }
    return {t0: REAL.t0, dt: REAL.dt * k, c: out}; }
  /* simulated burst: two smooth pulses on a flat background, Poisson counts in 64 ms bins */
  function simBurst(amp, bkg, seed) {
    var old = rnd; rnd = seeded(seed); var dt = 0.064, t0 = -20, n = 1250, c = [], i, t, r;
    function pulse(t, tp, rise, decay) { return t < tp ? Math.exp(-Math.pow((t - tp) / rise, 2)) : Math.exp(-(t - tp) / decay); }
    for (i = 0; i < n; i++) { t = t0 + (i + .5) * dt; r = bkg + amp * (pulse(t, 3, 1.2, 4) + .6 * pulse(t, 14, .8, 2.5)); c.push(pois(r * dt)); }
    rnd = old; return {t0: t0, dt: dt, c: c};
  }
  function rebin(d, k) { var n = Math.floor(d.c.length / k), out = [], i, j, s; for (i = 0; i < n; i++) { s = 0; for (j = 0; j < k; j++) s += d.c[i * k + j]; out.push(s); } return {t0: d.t0, dt: d.dt * k, c: out}; }
  /* straight-line background fitted to counts in two time windows (least squares) */
  function bkgLine(d, wins) { var S = 0, Sx = 0, Sy = 0, Sxx = 0, Sxy = 0;
    d.c.forEach(function (v, i) { var t = d.t0 + (i + .5) * d.dt; if (wins.some(function (w) { return t > w[0] && t < w[1]; })) { S++; Sx += t; Sy += v; Sxx += t * t; Sxy += t * v; } });
    var b = (S * Sxy - Sx * Sy) / (S * Sxx - Sx * Sx), a = (Sy - b * Sx) / S; return function (t) { return a + b * t; }; }
  /* Bayesian Blocks (Scargle et al. 2013), binned event data, same cell edges as astropy.stats.bayesian_blocks */
  function bayesBlocks(tc, x, p0) {
    var N = tc.length, edges = [tc[0]], i, r, best = new Float64Array(N), last = new Int32Array(N);
    for (i = 1; i < N; i++) edges.push(.5 * (tc[i - 1] + tc[i])); edges.push(tc[N - 1]);
    var ncp = 4 - Math.log(73.53 * p0 * Math.pow(N, -0.478));          // eq. 21 with the ln restored (arXiv:1304.2818)
    for (r = 0; r < N; r++) { var bestv = -Infinity, bi = 0, cnt = 0;
      for (i = r; i >= 0; i--) { cnt += x[i]; var T = edges[r + 1] - edges[i], fit = cnt > 0 ? cnt * Math.log(cnt / T) : 0;
        var v = fit - ncp + (i > 0 ? best[i - 1] : 0); if (v > bestv) { bestv = v; bi = i; } }
      best[r] = bestv; last[r] = bi; }
    var cps = [], ind = N; while (ind > 0) { cps.push(last[ind - 1]); ind = last[ind - 1]; } cps.reverse();
    var out = cps.map(function (k) { return edges[k]; }); out.push(edges[N]); return {edges: out, ncp: ncp};
  }
  function stepRate(ctx, P, d, col, w, alpha) { ctx.strokeStyle = col; ctx.lineWidth = w || 1.5; ctx.globalAlpha = alpha || 1; ctx.beginPath();
    d.c.forEach(function (v, i) { var a = P.X(d.t0 + i * d.dt), b = P.X(d.t0 + (i + 1) * d.dt), y = P.Y(v / d.dt); i ? ctx.lineTo(a, y) : ctx.moveTo(a, y); ctx.lineTo(b, y); }); ctx.stroke(); ctx.globalAlpha = 1; }
  var BKG_REAL = [[-24.96, -3.12], [59.38, 85.9]];   // GBM catalog background intervals for bn090131090 (low: -31.87 to -3.12 s, clipped to the TTE start)

  /* --- 1. a real GBM light curve: bin width --- */
  function wGbmLC(host) {
    var u = build(host), s = {k: 16, bkg: true};
    function draw() {
      var d = realBinned(s.k), ctx = u.ctx, ymax = 0; d.c.forEach(function (v) { ymax = Math.max(ymax, v / d.dt); });
      clearCv(ctx); var P = frameR(ctx, {x0: 100, x1: W - 30, y0: H - 70, y1: 24}, [-25, 86], [0, ymax * 1.1], "time since trigger T₀ (s)", "count rate (counts/s)");
      if (s.bkg) { ctx.fillStyle = "rgba(151,179,174,.25)"; BKG_REAL.forEach(function (w) { ctx.fillRect(P.X(w[0]), P.y1, P.X(w[1]) - P.X(w[0]), P.y0 - P.y1); }); }
      stepRate(ctx, P, d, C.sageT, s.k < 4 ? 1.2 : 2.2);
      if (s.bkg) { var f = bkgLine(d, BKG_REAL); line(ctx, [[P.X(-25), P.Y(f(-25) / d.dt)], [P.X(86), P.Y(f(86) / d.dt)]], C.hi, 3);
        tag(ctx, "shaded: background windows · red: fitted background", P.x1 - 8, P.y1 + 18, "right", 20, C.hi); }
      var f2_ = bkgLine(d, BKG_REAL), peak = 0, ip = 0; d.c.forEach(function (v, i) { var net = v - f2_(d.t0 + (i + .5) * d.dt); if (net > peak) { peak = net; ip = i; } });
      var bb = f2_(d.t0 + (ip + .5) * d.dt), sn = peak / Math.sqrt(peak + bb);
      u.read.innerHTML = "<b>Real data:</b> Fermi GBM trigger bn090131090, NaI n0+n6+n9+na, 50–300 keV. Bin width <b>" + d.dt.toFixed(3) + " s</b> (" + s.k + " × 64 ms), " + d.c.length + " bins." +
        "<br>Brightest bin: net " + Math.round(peak) + " counts on a background of " + Math.round(bb) + " → S/N ≈ <b>" + f1(sn) + "</b>. Narrow bins show fine structure but each bin is noisier.";
    }
    slider(u.bar, "bin width (× 64 ms)", 0, 5, 1, 4, function (v) { return Math.pow(2, v); }, function (v) { s.k = Math.pow(2, v); draw(); });
    checkbox(u.bar, "background", true, function (v) { s.bkg = v; draw(); });
    draw();
  }

  /* --- 2. Bayesian Blocks --- */
  function wBBlocks(host) {
    var u = build(host), s = {src: "real", lp0: -2, amp: 300, bkg: 600, seed: 3, hist: true}, cache = {};
    function data() { return s.src === "real" ? realBinned(1) : simBurst(s.amp, s.bkg, s.seed); }
    function draw() {
      var d = data(), ctx = u.ctx, tc = d.c.map(function (v, i) { return d.t0 + (i + .5) * d.dt; }), p0 = Math.pow(10, s.lp0);
      var key = s.src + s.amp + s.bkg + s.seed + p0, bb = cache[key] || (cache[key] = bayesBlocks(tc, d.c, p0));
      var e = bb.edges, rates = [], i, j; for (i = 0; i < e.length - 1; i++) { var n = 0, nc = 0; for (j = 0; j < tc.length; j++) if (tc[j] >= e[i] && (tc[j] < e[i + 1] || (i === e.length - 2 && tc[j] <= e[i + 1]))) { n += d.c[j]; nc++; }
        rates.push(nc ? n / (nc * d.dt) : 0); }   // rate over the full width of the cells in the block (the first and last astropy cells are only half wide)
      var d2 = rebin(d, 8), ymax = 0; d2.c.forEach(function (v) { ymax = Math.max(ymax, v / d2.dt); }); rates.forEach(function (r) { ymax = Math.max(ymax, r); });
      clearCv(ctx); var tEnd = d.t0 + d.c.length * d.dt, P = frameR(ctx, {x0: 100, x1: W - 30, y0: H - 70, y1: 24}, [d.t0, tEnd], [0, ymax * 1.1], "time (s)", "count rate (counts/s)");
      if (s.hist) stepRate(ctx, P, d2, C.sage, 1.5, .9);
      ctx.strokeStyle = C.hi; ctx.lineWidth = 3.5; ctx.beginPath();
      for (i = 0; i < rates.length; i++) { var a = P.X(e[i]), b = P.X(e[i + 1]), y = P.Y(rates[i]); i ? ctx.lineTo(a, y) : ctx.moveTo(a, y); ctx.lineTo(b, y); } ctx.stroke();
      tag(ctx, "red: Bayesian Blocks (" + rates.length + " blocks)", P.x1 - 8, P.y1 + 18, "right", 20, C.hi);
      if (s.hist) tag(ctx, "sage: fixed 0.512 s bins, for comparison", P.x1 - 8, P.y1 + 54, "right", 20, C.sageT);
      u.read.innerHTML = (s.src === "real" ? "<b>Real data</b> (bn090131090, 50–300 keV, input: 64 ms counts)" : "<b>Simulated burst</b> (two smooth pulses on a flat background)") +
        ". False-alarm probability p₀ = <b>" + (p0 < .01 ? p0.toExponential(0) : p0.toFixed(2)) + "</b> → change-point penalty ncp_prior = <b>" + f2(bb.ncp) + "</b> → <b>" + rates.length + " blocks</b>." +
        "<br>Smaller p₀ = bigger penalty per new block = fewer, safer blocks. Each block is a stretch of constant rate; the edges are where the data say the rate changed.";
    }
    select(u.bar, "data", [["real", "real GBM burst"], ["sim", "simulated burst"]], function (v) { s.src = v; draw(); });
    slider(u.bar, "log₁₀ p₀", -4, -0.3, 0.1, s.lp0, function (v) { return v.toFixed(1); }, function (v) { s.lp0 = v; draw(); });
    slider(u.bar, "sim: burst strength", 50, 1000, 50, s.amp, function (v) { return v; }, function (v) { s.amp = v; if (s.src === "sim") draw(); });
    checkbox(u.bar, "fixed bins", true, function (v) { s.hist = v; draw(); });
    button(u.bar, "New simulated burst", function () { s.seed++; if (s.src === "sim") draw(); });
    draw();
  }

  /* --- 3. T90 from the cumulative net counts --- */
  function t90calc(d, wins, tEnd) {
    var f = bkgLine(d, wins), cum = [0], tt = [d.t0], i, c = 0;
    for (i = 0; i < d.c.length; i++) { var t = d.t0 + (i + 1) * d.dt; if (t > tEnd) break; c += d.c[i] - f(d.t0 + (i + .5) * d.dt); cum.push(c); tt.push(t); }
    var post = [], w2 = wins[1]; for (i = 0; i < tt.length; i++) if (tt[i] > w2[0] && tt[i] <= w2[1]) post.push(cum[i]); var tot = mean(post);
    function cross(fr) { for (var j = 1; j < cum.length; j++) if (cum[j] >= fr * tot) return tt[j - 1] + (fr * tot - cum[j - 1]) / (cum[j] - cum[j - 1]) * (tt[j] - tt[j - 1]); return NaN; }
    return {tt: tt, cum: cum, tot: tot, t5: cross(.05), t95: cross(.95), t25: cross(.25), t75: cross(.75), f: f};
  }
  function wT90(host) {
    var u = build(host), s = {src: "real", amp: 300, seed: 5, k: 16};
    function draw() {
      var ctx = u.ctx, d, wins, tEnd;
      if (s.src === "real") { d = realBinned(s.k); wins = BKG_REAL; tEnd = 85.9; }
      else { d = rebin(simBurst(s.amp, 600, s.seed), 4); wins = [[-20, -4], [45, 60]]; tEnd = 60; }
      var r = t90calc(d, wins, tEnd), xr = [d.t0, tEnd], ymax = 0; d.c.forEach(function (v, i) { ymax = Math.max(ymax, (v - r.f(d.t0 + (i + .5) * d.dt)) / d.dt); });
      clearCv(ctx);
      var A = frameR(ctx, {x0: 100, x1: W - 30, y0: 200, y1: 16}, xr, [-ymax * .15, ymax * 1.1], null, "net rate");
      var B = frameR(ctx, {x0: 100, x1: W - 30, y0: H - 66, y1: 236}, xr, [Math.min(0, Math.min.apply(null, r.cum)) * 1.1, Math.max(r.tot, Math.max.apply(null, r.cum)) * 1.08], "time since trigger (s)", "cumulative");
      [A, B].forEach(function (P) { ctx.fillStyle = "rgba(196,148,122,.22)"; ctx.fillRect(P.X(r.t5), P.y1, P.X(r.t95) - P.X(r.t5), P.y0 - P.y1); });
      var net = {t0: d.t0, dt: d.dt, c: d.c.map(function (v, i) { return v - r.f(d.t0 + (i + .5) * d.dt); })}; stepRate(ctx, A, net, C.sageT, 1.8);
      line(ctx, r.tt.map(function (t, i) { return [B.X(t), B.Y(r.cum[i])]; }), C.sageT, 3);
      [[.05, r.t5], [.95, r.t95]].forEach(function (p) { ctx.setLineDash([8, 6]); line(ctx, [[B.x0, B.Y(p[0] * r.tot)], [B.x1, B.Y(p[0] * r.tot)]], C.hi, 2); ctx.setLineDash([]);
        line(ctx, [[A.X(p[1]), A.y1], [B.X(p[1]), B.y0]], C.hi, 2); });
      line(ctx, [[B.x0, B.Y(r.tot)], [B.x1, B.Y(r.tot)]], C.muted, 1.5);
      tag(ctx, "95% of total", B.x1 - 8, B.Y(.95 * r.tot) - 22, "right", 19, C.hi); tag(ctx, "5% of total", B.x1 - 8, B.Y(.05 * r.tot) - 22, "right", 19, C.hi);
      tag(ctx, "T90 = " + f2(r.t95 - r.t5) + " s", A.X(r.t5) + 8, A.y1 + 20, "left", 21, C.hi);
      u.read.innerHTML = (s.src === "real" ? "<b>Real data</b> bn090131090, 50–300 keV, " + d.dt.toFixed(3) + " s bins: t₅ = " + f2(r.t5) + " s, t₉₅ = " + f2(r.t95) + " s, <b>T90 = " + f2(r.t95 - r.t5) + " s</b>. GBM catalog: T90 = 35.07 ± 1.06 s (from deconvolved photon flux, so a small difference is expected)."
        : "<b>Simulated burst</b>, strength " + s.amp + ": <b>T90 = " + f2(r.t95 - r.t5) + " s</b>, T50 = " + f2(r.t75 - r.t25) + " s. Lower the strength: the faint tail sinks into the noise and T90 becomes uncertain.");
    }
    select(u.bar, "data", [["real", "real GBM burst"], ["sim", "simulated burst"]], function (v) { s.src = v; draw(); });
    slider(u.bar, "real: bin (× 64 ms)", 2, 5, 1, 4, function (v) { return Math.pow(2, v); }, function (v) { s.k = Math.pow(2, v); if (s.src === "real") draw(); });
    slider(u.bar, "sim: burst strength", 50, 1000, 50, s.amp, function (v) { return v; }, function (v) { s.amp = v; if (s.src === "sim") draw(); });
    button(u.bar, "New simulated burst", function () { s.seed++; if (s.src === "sim") draw(); });
    draw();
  }

  /* --- 4. the GBM T90 distribution --- */
  function wT90Cat(host) {
    var u = build(host), s = {cut: Math.log10(2)}, h = REAL.hist;
    function draw() {
      var ctx = u.ctx, ymax = Math.max.apply(null, h.n), i, nS = 0, nTot = 0;
      clearCv(ctx); var P = frameR(ctx, {x0: 100, x1: W - 30, y0: H - 70, y1: 24}, [h.lo, h.lo + h.step * h.n.length], [0, ymax * 1.12], "log₁₀ T90  (T90 in seconds)", "number of bursts");
      for (i = 0; i < h.n.length; i++) { var a = h.lo + i * h.step, b = a + h.step, mid = (a + b) / 2; nTot += h.n[i]; if (mid < s.cut) nS += h.n[i];
        ctx.fillStyle = mid < s.cut ? C.terra : C.sage; ctx.fillRect(P.X(a) + 1, P.Y(h.n[i]), P.X(b) - P.X(a) - 2, P.y0 - P.Y(h.n[i])); }
      line(ctx, [[P.X(s.cut), P.y0], [P.X(s.cut), P.y1]], C.hi, 3);
      tag(ctx, "divide at " + f2(Math.pow(10, s.cut)) + " s", P.X(s.cut) + 8, P.y1 + 18, "left", 20, C.hi);
      u.read.innerHTML = "<b>Real catalog:</b> " + REAL.ncat + " GBM bursts (HEASARC fermigbrst, retrieved 2 Dec 2026), 50–300 keV. With the divide at " + f2(Math.pow(10, s.cut)) + " s: <b>" + nS + " short</b> (" + Math.round(100 * nS / nTot) + "%), <b>" + (nTot - nS) + " long</b>." +
        "<br>Counts are per 0.1-dex bin, so the divide moves in 0.1-dex steps. Two humps overlap: a burst near the divide cannot be classified from T90 alone.";
    }
    slider(u.bar, "divide (log₁₀ s)", -1, 1.5, 0.1, 0.3, function (v) { return f2(Math.pow(10, v)) + " s"; }, function (v) { s.cut = v; draw(); });
    draw();
  }


  var REG = {gbmlc: wGbmLC, bblocks: wBBlocks, t90: wT90, t90cat: wT90Cat, like: wLike, bayes: wBayes, cover: wCover, sig2d: wSig2D, stackrel: function (h) { wStack(h, 'rel'); }, stacksn: function (h) { wStack(h, 'sn'); }, sigsnr: wSigNoise, snr: wSNR, ruler: wRuler, zoo: wZoo, pmf: wPmf, pdf: wPdf, variance: wVariance, events: wEvents, poisson: wPoisson, clt: wCLT, netcounts: wNet, binning: wBinning};
  function init() { Array.prototype.forEach.call(document.querySelectorAll(".widget[data-widget]"), function (h) {
    var f = REG[h.getAttribute("data-widget")]; if (f && !h.__ready) { h.__ready = true; try { f(h); } catch (e) { h.textContent = "Widget error: " + e.message; console.error(e); } } }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
