/* Scroll motion, shared by every page. Nothing here changes content; it only
   moves things. Off when the visitor prefers reduced motion or content.yml
   has motion: false. */
(function () {
  'use strict';
  if (!window.Site) return;
  Site.ready.then(function () {
    if (Site.reduceMotion || document.body.classList.contains('no-motion')) return;
    var root = document.documentElement, main = document.getElementById('main');
    if (!main) return;
    root.classList.add('fx');

    /* 1. headings rise out of a mask, blocks are inked in from the left.
       (Checked by hand on scroll: an IntersectionObserver ignores boxes that are clipped to nothing.) */
    var pending = [];
    function show(el) {
      el.classList.add('in');
      var done = function () { el.classList.remove('rv-w', 'rv-h', 'in'); };
      el.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 1800);
    }
    function check() {
      pending = pending.filter(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < innerHeight * 0.94 && r.bottom > 0) { show(el); return false; }
        return true;
      });
    }
    function tag() {
      main.querySelectorAll('h1, h2, .ph-script, .lede').forEach(function (el) {
        if (el.dataset.rv || el.closest('.hero')) return;
        el.dataset.rv = 1; el.classList.add('rv-h'); el.style.setProperty('--d', (el.tagName === 'H1' ? .1 : 0) + 's'); pending.push(el);
      });
      main.querySelectorAll('.door, .entry, .xp, .group, .row .tagline, .bio .body, .player, .portrait-col, .elsewhere').forEach(function (el) {
        if (el.dataset.rv) return;
        el.dataset.rv = 1; el.classList.add('rv-w');
        var sib = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
        el.style.setProperty('--d', (Math.min(sib, 5) * 0.07) + 's'); pending.push(el);
      });
      requestAnimationFrame(check);
    }
    tag();
    new MutationObserver(tag).observe(main, { childList: true, subtree: true });

    /* 2. the time line */
    var trail = document.createElement('div'); trail.className = 'trail';
    trail.innerHTML = '<span class="fill"></span><span class="dot"></span>';
    document.body.appendChild(trail);
    var dot = trail.querySelector('.dot'), fill = trail.querySelector('.fill'), ticks = [];
    function marks() {
      ticks.forEach(function (t) { t.remove(); }); ticks = [];
      var H = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      document.querySelectorAll('main > section, footer').forEach(function (s, i) {
        if (!i) return;
        var p = Math.min(1, (s.getBoundingClientRect().top + scrollY) / (H + innerHeight));
        var t = document.createElement('i'); t.className = 'tick'; t.style.top = (p * 100) + '%'; trail.appendChild(t); ticks.push(t);
      });
    }

    /* 3. depth: heads, hero text and research rows move at different speeds; the clock winds; the strip speeds up */
    var heads = document.querySelectorAll('.page-head .wrap'), rows = [], marquee = document.querySelector('.marquee'), anim = null, last = scrollY, vel = 0, ticking = false;
    function collect() { rows = Array.prototype.slice.call(document.querySelectorAll('.row')); marquee = document.querySelector('.marquee'); anim = marquee && marquee.getAnimations ? marquee.getAnimations()[0] : null; marks(); }
    collect(); new MutationObserver(collect).observe(main, { childList: true });
    window.addEventListener('resize', function () { marks(); check(); });
    window.addEventListener('load', marks);

    function update() {
      ticking = false;
      var y = scrollY, H = Math.max(1, document.documentElement.scrollHeight - innerHeight), p = Math.min(1, y / H);
      var tr = trail.clientHeight;
      dot.style.top = (p * tr) + 'px'; fill.style.height = (p * tr) + 'px';
      heads.forEach(function (h) { h.style.transform = 'translateY(' + (Math.min(y, 600) * 0.22).toFixed(1) + 'px)'; });
      check();
      rows.forEach(function (r) { var b = r.getBoundingClientRect(); var c = (b.top + b.height / 2 - innerHeight / 2) / innerHeight; r.style.setProperty('--my', (Math.max(-1, Math.min(1, c)) * 36).toFixed(1) + 'px'); });
    }
    function tick() {
      var v = scrollY - last; last = scrollY;
      vel = vel * 0.9 + v * 0.1;
      if (anim) anim.playbackRate = 1 + Math.min(Math.abs(vel) * 0.6, 7);
      requestAnimationFrame(tick);
    }
    window.addEventListener('scroll', function () {
      window.dispatchEvent(new CustomEvent('site-scroll', { detail: scrollY }));
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update(); requestAnimationFrame(tick);
  });
})();
