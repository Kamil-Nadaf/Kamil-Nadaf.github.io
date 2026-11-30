/* Prototype 1, "Scroll is time".
   The tall section #tl holds a stage that stays on screen. How far you have scrolled through
   #tl is the time in the story, handed to the clock (window.GW in hero-gw.js):
     0  the name               I  inspiral → About      II merger → Research
     III jets → Journey        IV ripples → Studio, Publications, Talks
   Words come from content.yml. Numbers in the readout come from the waveform data
   (assets/data/gw170817.json, from the Astro-Video pipeline): time to the peak and GW frequency. */
Site.ready.then(function (data) {
  var esc = Site.esc;
  var tl = Site.$('tl'), panelsBox = Site.$('panels'), rail = Site.$('chapters'), readout = Site.$('readout'), cue = Site.$('cue');
  if (!tl) return;

  function page(id) { return (data.pages || []).filter(function (p) { return p.id === id; })[0] || { href: id + '.html', label: id }; }
  function btn(id, text) { var p = page(id); return '<a class="lb btn btn-ink" href="' + esc(p.href) + '">' + esc(text || ('Open ' + p.label)) + '</a>'; }

  // ── chapters: [start of scroll share, time u at that start] ───────
  // u is seconds in hero-gw.js: the stars touch at u = 8 (S_PEAK), the jets grow from 8.5 to 10.7
  var CH = [
    { p: 0.00, u: 0.0 },
    { p: 0.10, u: 0.6, num: 'I',   phase: 'Inspiral', id: 'about' },
    { p: 0.45, u: 7.2, num: 'II',  phase: 'Merger',   id: 'research' },
    { p: 0.62, u: 8.5, num: 'III', phase: 'Jets',     id: 'pubtalks' },
    { p: 0.80, u: 10.8, num: 'IV', phase: 'Ripples',  id: 'journey' },
    { p: 1.00, u: 13.8 }
  ];

  var r = data.research || {}, j = data.journey || {}, a = data.about || {};
  var stops = (j.stops || []).slice().reverse();
  // every title and every row opens its page; the button says so in words
  function hl(id, text) { var p = page(id); return '<a class="open-h" href="' + esc(p.href) + '">' + esc(text) + '</a>'; }
  function row(id, tag, text) { var p = page(id); return '<li><a href="' + esc(p.href) + '"><b>' + esc(tag) + '</b>' + esc(text) + '</a></li>'; }
  var html = {
    about: '<h2><a class="open-h" href="#about">' + esc(a.title) + '</a></h2><p class="say">' + esc(a.lead) + '</p><a class="lb btn btn-ink" href="#about">More about me</a>',
    research: '<h2>' + hl('research', r.title) + '</h2><p class="say">' + esc(r.intro) + '</p>' +
      '<ul class="ch-list">' + (r.items || []).map(function (it) { return row('research', it.tag, it.title); }).join('') + '</ul>' + btn('research', 'Open Research'),
    pubtalks: '<h2>Publications and Talks</h2>' +
      '<ul class="ch-list">' + ['publications', 'talks'].map(function (id) {
        var p = page(id); return row(id, p.label, p.teaser || '');
      }).join('') + '</ul>' + btn('publications', 'Open Publications'),
    journey: '<h2>' + hl('journey', j.title) + '</h2>' +
      '<ul class="ch-list">' + stops.map(function (s) { return row('journey', s.year, s.short); }).join('') +
      row('studio', 'Studio', page('studio').teaser || '') + '</ul>' + btn('journey', 'Open Journey')
  };
  CH.forEach(function (c, i) {
    if (!c.id) return;
    var d = document.createElement('div');
    d.className = 'panel'; d.dataset.ch = i;
    d.innerHTML = html[c.id];
    panelsBox.appendChild(d);
  });
  var panels = panelsBox.querySelectorAll('.panel');

  // rail I–IV; a click scrolls to just inside that chapter
  rail.innerHTML = CH.map(function (c, i) {
    return c.num ? '<button type="button" data-i="' + i + '" aria-label="Chapter ' + c.num + ': ' + c.phase + '">' + c.num + ' <span class="tip">' + c.phase + '</span></button>' : '';
  }).join('');
  function span() { return tl.offsetHeight - innerHeight; }
  rail.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var c = CH[+b.dataset.i], nx = CH[+b.dataset.i + 1];
    var p = c.p + (nx.p - c.p) * 0.35;
    window.scrollTo({ top: tl.offsetTop + p * span(), behavior: Site.reduceMotion ? 'auto' : 'smooth' });
  });

  // opening a page: a ring of paper spreads from the click, then the page loads
  panelsBox.addEventListener('click', function (e) {
    var a = e.target.closest('a[href]');
    if (a && a.getAttribute('href').charAt(0) === '#') {
      e.preventDefault();
      var tgt = document.querySelector(a.getAttribute('href'));
      if (tgt) tgt.scrollIntoView({ behavior: Site.reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button || Site.reduceMotion) return;
    e.preventDefault();
    var o = document.createElement('div');
    o.className = 'leave';
    o.style.setProperty('--x', e.clientX + 'px'); o.style.setProperty('--y', e.clientY + 'px');
    document.body.appendChild(o);
    requestAnimationFrame(function () { o.classList.add('go'); });
    setTimeout(function () { location.href = a.href; }, 520);
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) document.querySelectorAll('.leave').forEach(function (n) { n.remove(); }); });

  var GW = window.GW;
  if (GW) GW.marks(CH.slice(1, -1).map(function (c) { return c.p; }));

  // ── readout from the waveform data ────────────────────────────────
  function interp(x, xs, ys) {
    var n = xs.length; if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    var lo = 0, hi = n - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (xs[m] > x) hi = m; else lo = m; }
    var f = (x - xs[lo]) / (xs[hi] - xs[lo]); return ys[lo] + f * (ys[hi] - ys[lo]);
  }
  function read(u) {
    var D = GW && GW.data;
    if (!D) return '';
    if (u <= D.sEnd) {
      var t = interp(u, D.S, D.t) * 1000, f = interp(u, D.S, D.f);
      var ts = (t < 0 ? '−' : '+') + Math.abs(t).toFixed(1);
      return 't = ' + ts + ' ms  ·  f<sub>GW</sub> = ' + Math.round(f) + ' Hz';
    }
    return '';
  }

  // ── scroll → time ─────────────────────────────────────────────────
  var cur = -1, last = '';
  function update() {
    var s = span(), p = Math.max(0, Math.min(1, (scrollY - tl.offsetTop) / s));
    var i = 0; while (i < CH.length - 2 && p >= CH[i + 1].p) i++;
    var c = CH[i], n = CH[i + 1], k = (p - c.p) / (n.p - c.p);
    var u = c.u + (n.u - c.u) * k;
    if (GW) GW.set(u, p);
    if (i !== cur) {
      panels.forEach(function (el) { var d = +el.dataset.ch; el.classList.toggle('on', d === i); el.classList.toggle('past', d < i); });
      rail.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.i === i); });
      cur = i;
    }
    if (readout) { var txt = read(u); if (txt !== last) { readout.innerHTML = txt || '&nbsp;'; last = txt; } }
    cue.classList.toggle('gone', p > 0.02);
  }
  var queued = false;
  window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; update(); }); } }, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('gw-ready', update);
  update();
});
