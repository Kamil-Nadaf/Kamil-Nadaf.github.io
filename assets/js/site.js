/* Kamil Nadaf: shared script (every page loads this one).
   It reads content.yml once, applies the colour theme, builds the menu and
   footer, and fills any element that has a data-k="path.in.yaml" attribute.
   Each page then has its own small script in assets/js/pages/ that waits for
   Site.ready and draws that page. You should not need to edit this file:
   change content.yml instead. */
(function () {
  'use strict';

  var PRESETS = {
    jade:    { accent: '#1E5E3F', accent_bright: '#3FD27A', paper: '#E6EAEA', paper2: '#DCE2E2', ink: '#111519', hero_hi: '#D7DBDA', hero_lo: '#9EA4A3' },
    crimson: { accent: '#8E1B1A', accent_bright: '#F0574A', paper: '#F2EEE8', paper2: '#E9E3DB', ink: '#141010', hero_hi: '#DDD6CF', hero_lo: '#A69C93' },
    indigo:  { accent: '#243676', accent_bright: '#7F98FF', paper: '#E9EBF0', paper2: '#DEE2EA', ink: '#0F1220', hero_hi: '#D6D9E1', hero_lo: '#9DA2B0' }
  };

  var Site = window.Site = {
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    data: null,
    ready: null
  };

  Site.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  Site.get = function (obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  };
  Site.$ = function (id) { return document.getElementById(id); };

  /* colour helpers (hex in, hex out) */
  function parse(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function toHex(a) { return '#' + a.map(function (c) { return Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'); }).join(''); }
  Site.mix = function (h1, h2, t) { var a = parse(h1), b = parse(h2); return toHex(a.map(function (v, i) { return v + (b[i] - v) * t; })); };
  Site.cssColor = function (name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  };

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
        paper2: Site.mix(paper, '#000000', 0.04),
        ink: cu.ink || '#111519',
        hero_hi: Site.mix(paper, '#000000', 0.06),
        hero_lo: Site.mix(paper, '#000000', 0.3)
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
    root.setProperty('--light', Site.mix(c.paper, '#ffffff', 0.6));
    if (t.motion === false) document.body.classList.add('no-motion');
  }

  function fillText(data) {
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var v = Site.get(data, el.getAttribute('data-k'));
      if (v != null && v !== '') el.textContent = v;
    });
    document.querySelectorAll('[data-page]').forEach(function (el) {
      var pg = (data.pages || []).filter(function (p) { return p.id === el.getAttribute('data-page'); })[0];
      if (pg) el.textContent = pg.label;
    });
    var name = Site.get(data, 'person.name');
    if (name) {
      var parts = String(name).trim().split(/\s+/);
      var html = parts.length > 1 ? Site.esc(parts[0]) + '<br>' + Site.esc(parts.slice(1).join(' ')) : Site.esc(name);
      document.querySelectorAll('[data-name]').forEach(function (el) { el.innerHTML = html; });
    }
  }

  /* menu + footer, built from content.yml → pages and contact.links */
  function chrome(data) {
    var pages = data.pages || [];
    var here = (location.pathname.split('/').pop() || 'index.html');
    function cur(p) { return p.href === here ? ' aria-current="page"' : ''; }

    var skip = document.createElement('a');
    skip.className = 'skip'; skip.href = '#main'; skip.textContent = 'Skip to content';
    document.body.insertBefore(skip, document.body.firstChild);

    var head = Site.$('site-header');
    if (head) {
      var contact = pages.filter(function (p) { return p.id === 'contact'; })[0];
      head.innerHTML =
        '<a href="index.html" class="brand"' + (here === 'index.html' ? ' aria-current="page"' : '') + '>' +
          '<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 32 L32 8" stroke="var(--accent)" stroke-width="2"/><circle cx="20" cy="20" r="3.5" fill="currentColor"/></svg>' +
          '<span class="lb">' + Site.esc(Site.get(data, 'person.name')) + '</span></a>' +
        '<nav class="lb nav-links" aria-label="Pages">' +
          pages.filter(function (p) { return p.id !== 'contact'; }).map(function (p) {
            return '<a href="' + Site.esc(p.href) + '"' + cur(p) + '>' + Site.esc(p.label) + '</a>';
          }).join('') + '</nav>' +
        (contact ? '<a href="' + Site.esc(contact.href) + '" class="lb btn btn-line"' + cur(contact) + '>' + Site.esc(contact.label) + '</a>' : '');
    }

    var foot = Site.$('site-footer');
    if (foot) {
      var links = (Site.get(data, 'contact.links') || []).filter(function (l) { return l.url; });
      foot.innerHTML = '<div class="wrap foot-in">' +
        '<span class="lb">' + Site.esc(Site.get(data, 'person.name')) + '</span>' +
        '<nav class="lb foot-links" aria-label="Elsewhere">' + links.map(function (l) {
          return '<a href="' + Site.esc(l.url) + '" target="_blank" rel="noopener">' + Site.esc(l.label) + '</a>';
        }).join('') + '</nav>' +
        '<span class="sr">' + Site.esc(Site.get(data, 'contact.footer_line')) + '</span></div>';
    }

    var pg = pages.filter(function (p) { return p.href === here; })[0];
    var name = Site.get(data, 'person.name') || '';
    document.title = pg ? pg.label + ' · ' + name : name + ' · ' + (Site.get(data, 'person.title_script') || '');
  }

  Site.linkWrap = function (url, inner) {
    return url ? '<a href="' + Site.esc(url) + '" target="_blank" rel="noopener">' + inner + '</a>' : inner;
  };

  Site.ready = fetch('content.yml', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('content.yml: HTTP ' + r.status); return r.text(); })
    .then(function (txt) {
      var data = jsyaml.load(txt);
      Site.data = data;
      applyTheme(data.theme);
      chrome(data);
      fillText(data);
      return data;
    })
    .catch(function (err) {
      console.error(err);
      var box = document.createElement('p');
      box.style.cssText = 'position:fixed;left:16px;bottom:16px;max-width:460px;padding:14px 18px;background:#111;color:#fff;font:15px/1.5 sans-serif;z-index:99';
      box.textContent = 'Could not read content.yml (' + err.message + '). If you opened this file straight from your disk, run a local server instead: see README.md.';
      document.body.appendChild(box);
      throw err;
    });
})();
