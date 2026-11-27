/* Kamil Nadaf — reads content.yml and fills the page.
   You should not need to edit this file: change content.yml instead. */
(function () {
  'use strict';

  var PRESETS = {
    jade:    { accent: '#1E5E3F', accent_bright: '#3FD27A', paper: '#E6EAEA', paper2: '#DCE2E2', ink: '#111519', hero_hi: '#D7DBDA', hero_lo: '#9EA4A3' },
    crimson: { accent: '#8E1B1A', accent_bright: '#F0574A', paper: '#F2EEE8', paper2: '#E9E3DB', ink: '#141010', hero_hi: '#DDD6CF', hero_lo: '#A69C93' },
    indigo:  { accent: '#243676', accent_bright: '#7F98FF', paper: '#E9EBF0', paper2: '#DEE2EA', ink: '#0F1220', hero_hi: '#D6D9E1', hero_lo: '#9DA2B0' }
  };

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function $(id) { return document.getElementById(id); }

  /* mix a hex colour toward white (amt 0..1) */
  function lighten(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.round(c + (255 - c) * amt); }
    return '#' + [f(r), f(g), f(b)].map(function (c) { return c.toString(16).padStart(2, '0'); }).join('');
  }
  function darken(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.round(c * (1 - amt)); }
    return '#' + [f(r), f(g), f(b)].map(function (c) { return c.toString(16).padStart(2, '0'); }).join('');
  }

  function applyTheme(t) {
    t = t || {};
    var name = String(t.preset || 'jade').toLowerCase();
    var c = PRESETS[name];
    if (!c) {
      var cu = t.custom || {};
      var paper = cu.paper || '#E6EAEA';
      c = {
        accent: cu.accent || '#1E5E3F',
        accent_bright: cu.accent_bright || cu.accent || '#3FD27A',
        paper: paper,
        paper2: darken(paper, 0.04),
        ink: cu.ink || '#111519',
        hero_hi: darken(paper, 0.06),
        hero_lo: darken(paper, 0.3)
      };
    }
    var root = document.documentElement.style;
    root.setProperty('--accent', c.accent);
    root.setProperty('--accent-bright', c.accent_bright);
    root.setProperty('--paper', c.paper);
    root.setProperty('--paper2', c.paper2);
    root.setProperty('--ink', c.ink);
    root.setProperty('--hero-hi', c.hero_hi);
    root.setProperty('--hero-lo', c.hero_lo);
    root.setProperty('--light', lighten(c.paper, 0.6));
    if (t.motion === false) document.body.classList.add('no-motion');
  }

  function fillText(data) {
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var v = get(data, el.getAttribute('data-k'));
      if (v != null && v !== '') el.textContent = v;
    });
    var name = get(data, 'person.name');
    if (name) {
      var parts = String(name).trim().split(/\s+/);
      var html = parts.length > 1 ? esc(parts[0]) + '<br>' + esc(parts.slice(1).join(' ')) : esc(name);
      document.querySelectorAll('[data-name]').forEach(function (el) { el.innerHTML = html; });
      document.title = name + ' — ' + (get(data, 'person.title_script') || 'Astrophysics');
    }
  }

  function ticker(items) {
    if (!items || !items.length) return;
    var one = items.map(function (t) { return esc(t) + '<span class="star" aria-hidden="true">✦</span>'; }).join('');
    $('ticker').innerHTML = '<span>' + one + '</span><span aria-hidden="true">' + one + '</span>';
  }

  function research(r) {
    if (!r || !r.items) return;
    $('research-cards').innerHTML = r.items.map(function (it) {
      var media = it.video && !reduceMotion
        ? '<video muted loop playsinline preload="metadata" poster="' + esc(it.poster) + '" src="' + esc(it.video) + '" aria-hidden="true"></video>'
        : (it.poster ? '<img src="' + esc(it.poster) + '" alt="" loading="lazy">' : '');
      return '<article class="card">' +
        '<div class="media">' + media + '</div>' +
        '<div class="tagline"><span class="lb">' + esc(it.tag) + '</span><span></span></div>' +
        '<h3 class="d">' + esc(it.title) + '</h3>' +
        '<p>' + esc(it.text) + '</p>' +
      '</article>';
    }).join('');

    /* play clips only while they are on screen */
    var vids = document.querySelectorAll('.card video');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (document.body.classList.contains('no-motion')) return;
          if (e.isIntersecting) { e.target.play().catch(function () {}); } else { e.target.pause(); }
        });
      }, { threshold: 0.25 });
      vids.forEach(function (v) { io.observe(v); });
    }
  }

  function journey(j) {
    if (!j || !j.stops || !j.stops.length) return;
    var stops = j.stops, n = stops.length;
    var sel = n - 1;
    function y(i) { return n === 1 ? 50 : 83 - (68 * i) / (n - 1); }   /* roots (83%) to crown (15%) */

    $('stops').innerHTML = stops.map(function (s, i) {
      return '<li><button type="button" data-i="' + i + '"><span class="lb">' + esc(s.year) + '</span><span class="d">' + esc(s.short || s.place) + '</span></button></li>';
    }).join('');
    $('tree-dots').innerHTML = stops.map(function (s, i) {
      return '<button type="button" class="dot" data-i="' + i + '" style="top:' + y(i) + '%" aria-label="Show ' + esc(s.place) + '"><span></span></button>';
    }).join('');

    function show(i) {
      sel = i;
      var s = stops[i];
      $('detail').innerHTML =
        '<p class="lb">' + esc(s.role) + '</p>' +
        '<h3 class="d">' + esc(s.place) + '</h3>' +
        (s.mentor ? '<p class="sr">' + esc(s.mentor) + '</p>' : '') +
        (s.text ? '<p>' + esc(s.text) + '</p>' : '');
      document.querySelectorAll('#stops button, #tree-dots .dot').forEach(function (b) {
        b.setAttribute('aria-pressed', String(+b.getAttribute('data-i') === i));
      });
    }
    document.querySelectorAll('#stops button, #tree-dots .dot').forEach(function (b) {
      b.addEventListener('click', function () { show(+b.getAttribute('data-i')); });
    });
    show(sel);
  }

  function about(a) {
    if (!a) return;
    if (a.photo) {
      var p = $('portrait');
      p.classList.add('has-photo');
      p.innerHTML = '<img src="' + esc(a.photo) + '" alt="Portrait of ' + esc(get(window.__content, 'person.name')) + '">';
    }
    var player = $('player'), btn = $('play');
    if (reduceMotion) player.classList.add('paused');
    function sync() {
      var paused = player.classList.contains('paused');
      btn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    }
    btn.addEventListener('click', function () { player.classList.toggle('paused'); sync(); });
    sync();
  }

  function studio(s) {
    if (!s) return;
    if (s.image) {
      document.querySelector('.book').style.cssText += ';-webkit-mask-image:url("' + s.image + '");mask-image:url("' + s.image + '")';
    }
    $('steps').innerHTML = (s.steps || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    $('gallery').innerHTML = (s.gallery || []).map(function (g) {
      return '<figure><img src="' + esc(g.image) + '" alt="' + esc(g.title) + '" loading="lazy"><figcaption class="sr">' + esc(g.title) + (g.year ? ', ' + esc(g.year) : '') + '</figcaption></figure>';
    }).join('');
  }

  function linkWrap(url, inner) {
    return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + inner + '</a>' : inner;
  }

  function writing(pubs, talks) {
    if (pubs) {
      $('pubs').innerHTML = (pubs.items || []).map(function (p) {
        return '<article class="entry"><p class="lb">' + esc(p.year) + ' / ' + esc(p.journal) + '</p>' +
          '<h3 class="d">' + linkWrap(p.link, esc(p.title)) + '</h3>' +
          '<p class="sr">' + esc(p.authors) + '</p></article>';
      }).join('');
      if (pubs.ads_link) { $('ads').href = pubs.ads_link; $('ads').target = '_blank'; $('ads').rel = 'noopener'; }
      else { $('ads').remove(); }
    }
    $('talks').innerHTML = (talks || []).map(function (t) {
      return '<article class="entry talk"><p class="lb">' + esc(t.date) + ' / ' + esc(t.venue) + '</p>' +
        '<h3 class="d">' + linkWrap(t.link, esc(t.title)) + '</h3></article>';
    }).join('');
  }

  function contact(data) {
    var email = get(data, 'person.email');
    var a = $('email');
    a.textContent = email || 'Email';
    if (email && email.indexOf('@') > 0) a.href = 'mailto:' + email;
    var links = (get(data, 'contact.links') || []).filter(function (l) { return l.url; });
    $('links').innerHTML = links.map(function (l) {
      return '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>';
    }).join('');
  }

  function render(data) {
    window.__content = data;
    applyTheme(data.theme);
    fillText(data);
    ticker(data.ticker);
    research(data.research);
    journey(data.journey);
    about(data.about);
    studio(data.studio);
    writing(data.publications, data.talks);
    contact(data);
  }

  fetch('content.yml', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('content.yml: HTTP ' + r.status); return r.text(); })
    .then(function (txt) { render(jsyaml.load(txt)); })
    .catch(function (err) {
      console.error(err);
      var box = document.createElement('p');
      box.style.cssText = 'position:fixed;left:16px;bottom:16px;max-width:460px;padding:14px 18px;background:#111;color:#fff;font:15px/1.5 sans-serif;z-index:99';
      box.textContent = 'Could not read content.yml (' + err.message + '). If you opened index.html straight from your disk, run a local server instead: see README.md.';
      document.body.appendChild(box);
    });
})();
