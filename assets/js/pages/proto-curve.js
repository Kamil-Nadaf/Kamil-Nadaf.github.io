/* Prototype 2, "The light curve".
   Under the hero, a gamma-ray burst light curve is drawn down the page as you scroll: time runs
   downwards, counts to the right. Each section of the site sits on one pulse of the prompt
   emission; the smooth afterglow tail at the end runs into the contact block.

   SHAPES COME FROM THE ASTRO-VIDEO PIPELINE (animations/c13s00p04_prompt_afterglow.py):
     _prompt_lc  ten Gaussian pulses on a small flickering base, normalised to peak 1
     _after_lc   cubic rise to t_peak = 0.07, then power-law decay with alpha = 1.15
   Both are schematic and normalised; each panel has its own scale, as in that scene.
   The two labels in the diagram restate the physics notes at the top of that file. */
Site.ready.then(function (data) {
  var esc = Site.esc;
  var sec = Site.$('lc'), svg = Site.$('lc-svg'), box = Site.$('lc-cards');
  if (!sec) return;
  var NS = 'http://www.w3.org/2000/svg';

  // ── the two curves (copied from the Astro-Video scene) ────────────
  var PEAKS = [[0.08, 0.38, 0.022], [0.16, 0.72, 0.018], [0.25, 1.00, 0.020], [0.34, 0.55, 0.030], [0.43, 0.88, 0.017],
               [0.51, 0.45, 0.028], [0.60, 0.78, 0.016], [0.70, 0.62, 0.025], [0.80, 0.33, 0.035], [0.89, 0.52, 0.019]];
  function promptRaw(t) {
    var y = 0.04 + 0.05 * Math.abs(Math.sin(t * 160));
    PEAKS.forEach(function (p) { y += p[1] * Math.exp(-0.5 * Math.pow((t - p[0]) / p[2], 2)); });
    return Math.max(0, y);
  }
  function afterRaw(t) {
    t = Math.max(t, 1e-6);
    var tp = 0.07, a = 1.15;
    return t < tp ? Math.pow(t / tp, 3.5) : Math.pow(tp / t, a);
  }
  var N = 1600, prompt = [], after = [], i, mx = 0;
  for (i = 0; i <= N; i++) { var t = i / N, y = promptRaw(t); prompt.push([t, y]); if (y > mx) mx = y; }
  prompt.forEach(function (p) { p[1] /= mx; });
  for (i = 0; i <= 600; i++) after.push([i / 600, afterRaw(i / 600)]);

  // ── which pulse carries which section ─────────────────────────────
  function page(id) { return (data.pages || []).filter(function (p) { return p.id === id; })[0] || { href: id + '.html', label: id }; }
  function link(id, text) { var p = page(id); return '<a class="lb btn btn-line" href="' + esc(p.href) + '">' + esc(text || p.label) + '</a>'; }
  var r = data.research || {}, j = data.journey || {}, a = data.about || {}, st = data.studio || {},
      pubs = (data.publications && data.publications.items) || [], talks = ((data.talks && data.talks.sections) || []).reduce(function (a, g) { return a.concat(g.items || []); }, []), c = data.contact || {};
  var CARDS = [
    { peak: 1, id: 'about', html: '<h3>' + esc(a.title) + '</h3><p>' + esc(a.lead) + '</p>' + link('about') },
    { peak: 2, id: 'research', html: '<h3>' + esc(r.title) + '</h3><p>' + esc(r.intro) + '</p><ul class="mini">' +
        (r.items || []).map(function (it) { return '<li><b>' + esc(it.tag) + '</b>' + esc(it.title) + '</li>'; }).join('') + '</ul>' + link('research') },
    { peak: 4, id: 'journey', html: '<h3>' + esc(j.title) + '</h3><ul class="mini">' +
        (j.stops || []).slice().reverse().map(function (s) { return '<li><b>' + esc(s.year) + '</b>' + esc(s.short) + '</li>'; }).join('') + '</ul>' + link('journey', 'Follow the timeline') },
    { peak: 6, id: 'studio', html: '<h3>' + esc(st.title) + '</h3><p>' + esc(st.text) + '</p>' + link('studio') },
    { peak: 9, id: 'publications', html: '<h3>' + esc(page('publications').label) + ' and ' + esc(page('talks').label) + '</h3><ul class="mini">' +
        pubs.slice(0, 2).map(function (p) { return '<li><b>' + esc(p.year) + '</b>' + esc(p.title) + '</li>'; }).join('') +
        talks.slice(0, 1).map(function (t) { return '<li><b>' + esc(t.date || '2026') + '</b>' + esc(t.title) + '</li>'; }).join('') + '</ul>' +
        '<div class="two">' + link('publications') + link('talks') + '</div>' }
  ];
  var CONTACT = '<h3>' + esc(c.title) + '</h3>' + (data.person && data.person.email ? '<p><a class="mail" href="mailto:' + esc(data.person.email) + '">' + esc(data.person.email) + '</a></p>' : '') +
    '<ul class="mini links">' + (c.links || []).filter(function (l) { return l.url; }).map(function (l) {
      return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a></li>'; }).join('') + '</ul>';

  // diagram between the prompt and the afterglow: source, jet, shock, drawn in as you scroll
  var DIAGRAM = '<svg viewBox="0 0 520 260" class="diag" role="img" aria-label="Schematic: prompt emission inside the jet, afterglow where the jet meets the surrounding medium">' +
    '<circle cx="40" cy="130" r="7" class="ink fill"/>' +
    '<path pathLength="1" class="ink d1" d="M40 130 L330 52"/><path pathLength="1" class="ink d1" d="M40 130 L330 208"/>' +
    '<path pathLength="1" class="acc d2" d="M80 130 l14 -14 l14 28 l14 -28 l14 28 l14 -28 l14 28 l14 -14 M150 114 l12 -10 l12 20 l12 -20 l12 20"/>' +
    '<path pathLength="1" class="ink dash d3" d="M330 40 Q 392 130 330 220"/>' +
    '<path pathLength="1" class="acc d4" d="M372 92 l40 -22 M384 130 l46 0 M372 168 l40 22"/>' +
    '</svg>' +
    '<div class="diag-key"><p><b>Prompt emission</b> internal shocks or magnetic dissipation inside the jet: variable, spiky.</p>' +
    '<p><b>Afterglow</b> forward external shock where the ejecta meet the surrounding medium: smooth decay.</p></div>';

  box.innerHTML = CARDS.map(function (k, n) {
    return '<article class="card" data-n="' + n + '"><p class="lb tag">' + esc(page(k.id).label) + '</p>' + k.html + '</article>';
  }).join('') +
    '<article class="card diagram" data-n="d">' + DIAGRAM + '</article>' +
    '<article class="card contact-card" data-n="c"><p class="lb tag">' + esc(page('contact').label) + '</p>' + CONTACT + '</article>';
  var cardEls = box.querySelectorAll('.card');

  // ── layout ────────────────────────────────────────────────────────
  var G = null;
  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e); return e;
  }
  function pathOf(pts) { return pts.map(function (p, k) { return (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(''); }

  function build() {
    var W = sec.clientWidth, narrow = W < 760;
    var head = sec.querySelector('.lc-head').offsetHeight;
    var y0 = head + 40, Hp = narrow ? 3000 : 3500, Hg = narrow ? 760 : 640, Ha = narrow ? 800 : 900;
    var x0 = narrow ? 20 : W * 0.57, xw = narrow ? 58 : W * 0.33, xwA = xw * 0.8;
    var H = y0 + Hp + Hg + Ha + 320;
    sec.style.height = H + 'px';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.innerHTML = '';

    var P = prompt.map(function (p) { return [x0 + p[1] * xw, y0 + p[0] * Hp]; });
    var yA = y0 + Hp + Hg;
    var A = after.map(function (p) { return [x0 + p[1] * xwA, yA + p[0] * Ha]; });

    // grid and axis
    var defs = el('defs', {});
    var pat = el('pattern', { id: 'lcgrid', width: 40, height: 40, patternUnits: 'userSpaceOnUse' }, defs);
    el('path', { d: 'M40 0 L0 0 0 40', fill: 'none', stroke: 'rgba(17,21,25,.07)', 'stroke-width': 1 }, pat);
    var clip = el('clipPath', { id: 'lcclip' }, defs);
    var clipR = el('rect', { x: 0, y: 0, width: W, height: 0 }, clip);
    el('rect', { x: x0, y: y0, width: xw + 16, height: Hp, fill: 'url(#lcgrid)' });
    el('rect', { x: x0, y: yA, width: xwA + 16, height: Ha, fill: 'url(#lcgrid)' });
    el('line', { x1: x0, y1: y0 - 24, x2: x0, y2: yA + Ha + 20, class: 'axis' });
    for (i = 0; i <= 10; i++) {
      var ty = y0 + i / 10 * Hp;
      el('line', { x1: x0 - 6, y1: ty, x2: x0, y2: ty, class: 'axis' });
      if (!narrow) { var tx = el('text', { x: x0 - 12, y: ty + 4, class: 'tick', 'text-anchor': 'end' }); tx.textContent = (i / 10).toFixed(1); }
    }
    var lab = el('text', { x: x0 + 8, y: y0 - 12, class: 'tick' }); lab.textContent = narrow ? 'prompt' : 'prompt emission · counts →';
    var lab2 = el('text', { x: x0 + 8, y: yA - 12, class: 'tick' }); lab2.textContent = narrow ? 'afterglow' : 'afterglow · own scale';
    el('line', { x1: x0, y1: y0 + Hp, x2: x0, y2: yA, class: 'axis gap' });

    // faint future curve, then the inked part, clipped to the scroll position
    el('path', { d: pathOf(P), class: 'ghost' }); el('path', { d: pathOf(A), class: 'ghost' });
    var ink = el('g', { 'clip-path': 'url(#lcclip)' });
    el('path', { d: pathOf(P) + 'L' + x0 + ' ' + (y0 + Hp) + 'L' + x0 + ' ' + y0 + 'Z', class: 'area' }, ink);
    el('path', { d: pathOf(A) + 'L' + x0 + ' ' + (yA + Ha) + 'L' + x0 + ' ' + yA + 'Z', class: 'area' }, ink);
    el('path', { d: pathOf(P), class: 'curve' }, ink); el('path', { d: pathOf(A), class: 'curve' }, ink);

    // cards: on the left on wide screens, beside the strip on phones; a leader line runs to the pulse
    var cards = [];
    CARDS.forEach(function (k, n) {
      var py = y0 + PEAKS[k.peak][0] * Hp, px = at(P, py);
      cards.push({ el: cardEls[n], y: py, px: px });
    });
    var aPeak = 0; A.forEach(function (p, k) { if (p[0] > A[aPeak][0]) aPeak = k; });
    cards.push({ el: box.querySelector('.diagram'), y: y0 + Hp + Hg * 0.42, px: null });
    var yC = yA + Ha * 0.5;
    cards.push({ el: box.querySelector('.contact-card'), y: yC, px: at(A, yC) });
    var left = narrow ? x0 + 76 : Math.max(24, W * 0.06), width = narrow ? W - x0 - 76 - 16 : Math.min(520, x0 - left - 90);
    cards.forEach(function (k) {
      k.el.style.left = left + 'px'; k.el.style.width = width + 'px';
      k.el.style.top = (k.y - 46) + 'px';
      if (k.px !== null) {
        var ly = k.y;
        k.lead = el('path', { d: 'M' + (narrow ? x0 + 4 : left + width + 20) + ' ' + ly + ' L' + (k.px - 8) + ' ' + ly, class: 'lead', pathLength: 1 });
        k.dot = el('circle', { cx: k.px, cy: ly, r: 4.5, class: 'pk' });
        k.ring = el('circle', { cx: k.px, cy: ly, r: 4.5, class: 'ring' });
      }
    });

    // the moving tip
    var now = el('line', { x1: x0, x2: x0 + xw + 10, y1: 0, y2: 0, class: 'now' });
    var tip = el('circle', { r: 5.5, class: 'tip' });
    var read = el('text', { class: 'read', x: W - 28, 'text-anchor': 'end' });
    G = { xw: xw, W: W, H: H, x0: x0, y0: y0, Hp: Hp, Hg: Hg, Ha: Ha, yA: yA, P: P, A: A, clipR: clipR, now: now, tip: tip, read: read, cards: cards, narrow: narrow };
    update();
  }

  function at(pts, y) {         // x of the curve at height y (points are ordered by y)
    if (y <= pts[0][1]) return pts[0][0];
    var lo = 0, hi = pts.length - 1;
    if (y >= pts[hi][1]) return pts[hi][0];
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (pts[m][1] > y) hi = m; else lo = m; }
    var f = (y - pts[lo][1]) / (pts[hi][1] - pts[lo][1]); return pts[lo][0] + f * (pts[hi][0] - pts[lo][0]);
  }

  var still = Site.reduceMotion || document.body.classList.contains('no-motion');
  function update() {
    if (!G) return;
    var top = sec.getBoundingClientRect().top;
    var y = still ? G.H : Math.max(0, innerHeight * 0.62 - top);
    G.clipR.setAttribute('height', y);
    var vis = y > G.y0 - 30 && y < G.H - 200;
    var x, txt;
    if (y <= G.y0 + G.Hp) { x = at(G.P, y); var tt = Math.max(0, (y - G.y0) / G.Hp); txt = 't ' + tt.toFixed(2) + '  ·  counts ' + ((x - G.x0) / G.xw).toFixed(2); }
    else if (y < G.yA) { x = G.x0; txt = 'end of the prompt'; }
    else { x = at(G.A, y); var ta = Math.min(1, (y - G.yA) / G.Ha); txt = 't ' + ta.toFixed(2) + '  ·  afterglow'; }
    [G.now, G.tip, G.read].forEach(function (e) { e.style.opacity = vis && !still ? 1 : 0; });
    G.now.setAttribute('y1', y); G.now.setAttribute('y2', y);
    G.tip.setAttribute('cx', x); G.tip.setAttribute('cy', y);
    G.read.setAttribute('y', y - 9); G.read.textContent = G.narrow ? '' : txt;
    G.cards.forEach(function (k) {
      var on = y >= k.y - 20;
      k.el.classList.toggle('in', on);
      if (k.lead) { k.lead.classList.toggle('on', on); k.dot.classList.toggle('on', on); k.ring.classList.toggle('on', on); }
    });
    // the diagram draws itself through the gap between prompt and afterglow
    var d = Math.max(0, Math.min(1, (y - (G.y0 + G.Hp + 40)) / (G.Hg * 0.7)));
    box.querySelector('.diagram').style.setProperty('--d', still ? 1 : d);
  }

  var queued = false;
  window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; update(); }); } }, { passive: true });
  var rt = 0; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(build, 150); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(build);
});
