/* Studio page: a notebook whose pages turn.
   Pages come from content.yml → studio.notebook.pages. They are glued, two at a time, onto
   leaves of paper that hinge on the spine: a leaf's front is a right-hand page, its back is the
   left-hand page you see after turning it. Turning a leaf = rotating it 180° about the spine. */
Site.ready.then(function (data) {
  var esc = Site.esc, s = data.studio || {}, nb = s.notebook || {};
  var root = Site.$('nb'), book = Site.$('nb-book');
  var prevB = Site.$('nb-prev'), nextB = Site.$('nb-next'), count = Site.$('nb-count');

  Site.$('steps').innerHTML = (s.steps || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  Site.$('gallery').innerHTML = (s.gallery || []).map(function (g) {
    return '<figure><img src="' + esc(g.image) + '" alt="' + esc(g.title) + '" loading="lazy"><figcaption class="sr">' + esc(g.title) + (g.year ? ', ' + esc(g.year) : '') + '</figcaption></figure>';
  }).join('');
  if (!root) return;

  // ── what is printed on each page ─────────────────────────────────
  // ── the cover: worn leather, stitching, painted leaves, two straps, charms on a ring ──
  var LEAF = '<path d="M0 0C5-7 15-8 24 0C15 8 5 7 0 0Z"/><path class="rib" d="M1 0H22"/>';
  function leafAt(x, y, r, s, cls) {
    return '<g class="' + (cls || 'lf') + '" transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + (s || 1) + ')">' + LEAF + '</g>';
  }
  function sprig(x, y, r, s) {          // a painted branch: a stem with leaves in pairs
    var g = '<g class="paint" transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + s + ')"><path class="stem" d="M0 0C2 -30 -2 -60 4 -96"/>';
    [[-14, -40], [-30, 35], [-46, -38], [-62, 30], [-78, -30]].forEach(function (q) { g += leafAt(q[1] > 0 ? 1 : 2, q[0], q[1] > 0 ? q[1] - 75 : q[1] - 105, 0.85, 'pl'); });
    return g + leafAt(4, -96, -86, 0.8, 'pl') + '</g>';
  }
  function stitches() { return '<rect class="stitch" x="2.6%" y="2.4%" width="94.8%" height="95.2%" rx="1.4%"/>'; }
  function straps(withBuckle) {
    return '<g class="strap" transform="rotate(-4 50 48)"><rect x="-5" y="41" width="110" height="5.2"/><path class="sstitch" d="M-5 41.8H105M-5 45.4H105"/></g>' +
      '<g class="strap s2" transform="rotate(-2 50 52)"><rect x="-5" y="50" width="110" height="4.2"/><path class="sstitch" d="M-5 50.7H105M-5 53.5H105"/></g>' +
      (withBuckle ? '<g class="buckle" transform="rotate(-4 50 48)"><rect x="76" y="39.6" width="7" height="8" rx=".8"/><path d="M79.5 39.6V47.6"/></g>' : '');
  }
  function coverCharms() {
    var charms =
      '<svg class="charms" viewBox="0 0 60 110" aria-hidden="true">' +
        '<path class="cord" d="M30 6C28 30 22 46 20 62M30 6C31 32 33 52 36 74M30 6C30 28 28 40 28 50M30 6C33 26 40 40 44 56"/>' +
        leafAt(20, 60, 96, 1.3, 'lf') + leafAt(19, 58, 118, 1.1, 'lf l2') + leafAt(21, 59, 74, 1.05, 'lf l3') + leafAt(44, 55, 82, 0.95, 'lf l2') +
        '<path class="fang" d="M27 50q5 9 1 24q-6-10-5-24z"/><path class="fang" d="M42 56q4 8 0 19q-4-9-3-19z"/>' +
        '<circle class="bead" cx="20" cy="56" r="2"/><circle class="bead b2" cx="36" cy="70" r="2.2"/><circle class="bead" cx="44" cy="53" r="1.6"/>' +
        '<circle class="ring" cx="30" cy="6" r="5"/>' +
      '</svg>' +
      '<span class="coin"><span class="logo"><i></i><i></i></span></span>';
    return '<div class="pg cover">' +
      '<svg class="art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + stitches() + straps(true) + '</svg>' +
      '<svg class="art" viewBox="0 0 100 140" aria-hidden="true">' + sprig(76, 46, 14, 0.42) + '</svg>' +
      '<span class="hang" aria-hidden="true">' + charms + '</span>' +
      '<p class="cv-title">' + esc(nb.cover_title || 'Sketchbook') + '</p>' +
      '<p class="cv-name">' + esc(Site.get(data, 'person.name') || '') + '</p></div>';
  }
  function backCharms() {
    return '<div class="pg cover back"><svg class="art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + stitches() + straps(false) + '</svg>' +
      '<svg class="art" viewBox="0 0 100 140" aria-hidden="true">' + sprig(50, 112, 0, 0.26) + '</svg></div>';
  }

  // ── more cover styles, chosen with studio.notebook.cover_style in content.yml ──
  // Every cover is drawn in a 72 × 100 box (the page shape); the spine is on the left (x = 0).
  var STYLES = ['flower', 'key', 'tooled', 'glass', 'charms'];
  var style = STYLES.indexOf(nb.cover_style) >= 0 ? nb.cover_style : 'key';
  try { var q = new URLSearchParams(location.search).get('cover'); if (STYLES.indexOf(q) >= 0) style = q; } catch (e) {}
  function seeded(n) { return function () { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }
  function svg(inner, cls) { return '<svg class="art ' + (cls || '') + '" viewBox="0 0 72 100" aria-hidden="true">' + inner + '</svg>'; }
  function titles(cls) {
    return '<p class="cv-title ' + (cls || '') + '">' + esc(nb.cover_title || 'Sketchbook') + '</p>';
  }

  // pressed forget-me-nots under a round window, a stitched ring, a cord with knots
  function flowers() {
    var r = seeded(42), g = '', i, k, x, y;
    var heads = [[33, 24], [38, 21], [43, 25], [36, 28], [41, 30], [30, 30], [46, 31], [39, 34], [34, 33], [44, 22]];
    heads.forEach(function (h) { g += '<path class="fstem" d="M' + (38 + (h[0] - 38) * 0.15) + ' 52Q' + (h[0] + 1) + ' 42 ' + h[0] + ' ' + h[1] + '"/>'; });
    g += '<path class="fleaf" d="M38 46q-6-3-7-8q5 2 7 8z"/><path class="fleaf" d="M39 44q6-3 8-7q-5 1-8 7z"/>';
    heads.forEach(function (h) {
      for (k = 0; k < 7; k++) {
        x = h[0] + (r() - 0.5) * 6; y = h[1] + (r() - 0.5) * 5;
        var c = r() < 0.5 ? 'fl' : 'fl f2';
        g += '<g class="' + c + '" transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') scale(' + (0.55 + r() * 0.35).toFixed(2) + ')">' +
          '<circle cx="0" cy="-.9" r=".75"/><circle cx=".86" cy="-.28" r=".75"/><circle cx=".53" cy=".73" r=".75"/><circle cx="-.53" cy=".73" r=".75"/><circle cx="-.86" cy="-.28" r=".75"/>' +
          '<circle class="eye" r=".35"/></g>';
      }
    });
    return g;
  }
  function coverFlower() {
    return '<div class="pg cover cv-flower">' + svg(
      '<defs><clipPath id="win"><circle cx="40" cy="36" r="15.5"/></clipPath><radialGradient id="winbg" cx=".45" cy=".4"><stop offset="0" stop-color="#e4e6e1"/><stop offset="1" stop-color="#b8bdb8"/></radialGradient></defs>' +
      '<path class="fold" d="M7.5 0V100"/><path class="fold-st" d="M9.2 2V98"/>' +
      '<circle class="ring-st" cx="40" cy="36" r="19.5"/>' +
      '<circle class="win-rim" cx="40" cy="36" r="16.2"/>' +
      '<g clip-path="url(#win)"><rect x="20" y="16" width="40" height="40" fill="url(#winbg)"/><rect class="winpaper" x="20" y="16" width="40" height="40"/>' + flowers() + '</g>' +
      '<circle class="win-in" cx="40" cy="36" r="15.5"/>' +
      '<path class="cord" d="M-1 63.5Q36 61 73 58.5M-1 66Q36 63.6 73 61.2"/>' +
      '<path class="cord" d="M17 65.2Q44 57 73 48.5"/><path class="cord" d="M17 65.6Q46 60 73 53.5"/>' +
      '<path class="cord" d="M17 65.2q-2 3-5 6M17.5 65.5q-1 3.5-2 7.5"/>' +
      '<g class="knot"><ellipse cx="17" cy="65.2" rx="1.8" ry="1.3"/><path d="M15.6 64.6q1.4 1.4 2.8 0M15.6 65.8q1.4-1.2 2.8 0"/></g>' +
      '<path class="cord" d="M3 28Q8 27 12.5 28.4M3 29.8Q8 29 12.5 30.2"/>' +
      '<g class="knot"><ellipse cx="9" cy="29" rx="1.6" ry="1.2"/><path d="M7.8 28.4q1.2 1.3 2.4 0"/></g><path class="cord" d="M9 29.6l-2 3.4M9.4 29.8l.6 3.6"/>'
    ) + titles('deboss') + '</div>';
  }

  // an antique key held by a riveted tab, a strap around the book, and an envelope flap
  function key(x, y, rot, sc) {
    return '<g class="key" transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sc + ')">' +
      '<path d="M0 0H-17M-13 0v3.2h-1.6v-2M-9.5 0v2.4h-1.4V0" />' +                                // shaft and bit
      '<path d="M0 0c0-2 .4-3 1.5-3.6M0 0c0 2 .4 3 1.5 3.6"/>' +                                    // collar
      '<circle cx="5" cy="0" r="3.6"/><circle cx="3.6" cy="-2.6" r="1.6"/><circle cx="3.6" cy="2.6" r="1.6"/><circle cx="7.6" cy="0" r="1.4"/>' + // ornate bow
      '<path class="kfill" d="M1.4 -1.6l.9 1.6-.9 1.6"/></g>';
  }
  function rivet(x, y) { return '<circle class="rivet" cx="' + x + '" cy="' + y + '" r="1.15"/>'; }
  function flap(cls) { return '<path class="flap ' + (cls || '') + '" d="M50 -1C42 28 42 70 53 101H73V-1Z"/><path class="flap-edge" d="M50 -1C42 28 42 70 53 101"/>'; }
  function coverKey() {
    return '<div class="pg cover cv-key">' + svg(
      '<path class="fold" d="M6 0V100"/>' + flap() +
      '<g class="strapk"><path d="M-1 43.5H73V48.5H-1Z"/><path class="edge" d="M-1 43.5H73M-1 48.5H73"/></g>' +
      '<path class="loop" d="M52 43.5q4-2.2 5.4 1.6q1 3-2.6 3.4"/>' + rivet(49.5, 46) +
      key(31, 46.6, 148, 1.5) +
      '<g class="tab" transform="rotate(-14 26 55)"><rect x="15" y="52.4" width="22" height="5.4" rx="2.7"/></g>' + rivet(18.2, 56.6) + rivet(33.6, 52.8)
    ) + titles('deboss low') + '</div>';
  }
  // the same, with embossed swirls and tan tooled straps
  function coverTooled() {
    return '<div class="pg cover cv-tooled">' + svg(
      '<defs><pattern id="swirl" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">' +
        '<g class="emb-hi"><path d="M3 12c0-5 6-7 9-3s-1 7-4 5 0-4 2-3M12 3c3 1 4 4 2 6M1 3c2-2 5-1 5 2"/></g>' +
        '<g class="emb-lo" transform="translate(.35 .35)"><path d="M3 12c0-5 6-7 9-3s-1 7-4 5 0-4 2-3M12 3c3 1 4 4 2 6M1 3c2-2 5-1 5 2"/></g>' +
      '</pattern><pattern id="tool" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 4c1.5-3 3.5-3 5 0" class="tl"/></pattern></defs>' +
      '<rect x="0" y="0" width="72" height="100" fill="url(#swirl)"/>' +
      '<path class="fold" d="M6 0V100"/>' + flap() +
      '<g class="strapt"><path d="M-1 22H41V27H-1Z"/><path class="pat" d="M-1 22H41V27H-1Z"/><path class="edge" d="M-1 22H41M-1 27H41"/></g>' +
      '<g class="strapt"><path d="M46 21.2H58l-2 2.2 2 2.4H46Z"/><path class="pat" d="M46 21.2H58l-2 2.2 2 2.4H46Z"/></g>' +
      '<g class="strapt"><path d="M44 46H73V51H44Z"/><path class="pat" d="M44 46H73V51H44Z"/><path class="edge" d="M44 46H73M44 51H73"/></g>' + rivet(48, 48.5) +
      key(31, 47, 128, 1.5) +
      '<g class="strapt" transform="rotate(-6 24 56)"><rect x="13" y="53.2" width="22" height="5.6" rx="1.2"/><rect class="pat" x="13" y="53.2" width="22" height="5.6" rx="1.2"/></g>' + rivet(16.4, 56.7) + rivet(31.6, 55.1)
    ) + titles('deboss low') + '</div>';
  }
  // black leather, gold scrollwork, an arched stained-glass window with a gamma-ray burst
  function scroll(x, y, sx, sy) {
    return '<g class="gold-s" transform="translate(' + x + ' ' + y + ') scale(' + sx + ' ' + sy + ')">' +
      '<path d="M0 0h9M0 0v9M0 0q6 1 7 6q-3 1-4-2M0 0q1 6 6 7q1-3-2-4M2 2q4 0 4 4"/><circle cx="7.2" cy="6.3" r=".7"/><path d="M9 0q2 1.5 4 0M0 9q1.5 2 0 4"/></g>';
  }
  function coverGlass() {
    var arch = 'M21 82V38Q21 22 36 15Q51 22 51 38V82Z';
    var lead = '', i, a, cx = 36, cy = 50;
    // lead lines: rays out of the burst, crossed by three uneven rings
    for (i = 0; i < 18; i++) {
      a = (i / 18) * Math.PI * 2 + 0.09;
      lead += '<path d="M' + (cx + 4.2 * Math.cos(a)).toFixed(2) + ' ' + (cy + 4.2 * Math.sin(a)).toFixed(2) + 'L' + (cx + 60 * Math.cos(a)).toFixed(2) + ' ' + (cy + 60 * Math.sin(a)).toFixed(2) + '"/>';
    }
    [10, 17.5, 26].forEach(function (rr, k) {
      lead += '<ellipse cx="' + cx + '" cy="' + (cy + k) + '" rx="' + (rr * 0.8).toFixed(1) + '" ry="' + rr + '"/>';
    });
    return '<div class="pg cover cv-glass">' + svg(
      '<defs><clipPath id="arch"><path d="' + arch + '"/></clipPath>' +
        '<radialGradient id="glow" cx=".5" cy=".55" r=".65"><stop offset="0" stop-color="#ffe9a8"/><stop offset=".3" stop-color="#e9a83a"/><stop offset=".62" stop-color="#3f6db0"/><stop offset="1" stop-color="#16285a"/></radialGradient>' +
        '<filter id="crackle"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .28 -.05"/></filter></defs>' +
      '<rect class="gframe" x="3.2" y="3" width="65.6" height="94"/><rect class="gframe thin" x="4.6" y="4.4" width="62.8" height="91.2"/>' +
      scroll(6, 6, 1, 1) + scroll(66, 6, -1, 1) + scroll(6, 94, 1, -1) + scroll(66, 94, -1, -1) +
      '<path class="vine" d="M12 80C9 64 15 52 11 38S13 18 12 12M60 80C63 64 57 52 61 38S59 18 60 12"/>' +
      '<g class="vine-l"><path d="M11 66q-4-2-4-6q3 1 4 6zM12 50q4-1 5-5q-4 1-5 5zM11 32q-4-1-5-5q4 0 5 5zM61 66q4-2 4-6q-3 1-4 6zM60 50q-4-1-5-5q4 1 5 5zM61 32q4-1 5-5q-4 0-5 5z"/></g>' +
      '<g clip-path="url(#arch)"><rect x="18" y="12" width="36" height="74" fill="url(#glow)"/>' +
        '<path class="jet j2" d="M36 50L32.4 12H39.6Z"/><path class="jet j2" d="M36 50L32.4 88H39.6Z"/>' +
        '<path class="jet" d="M36 50L34.6 12H37.4Z"/><path class="jet" d="M36 50L34.6 88H37.4Z"/>' +
        '<circle class="burst" cx="36" cy="50" r="4.2"/><circle class="burst c2" cx="36" cy="50" r="2"/>' +
        '<rect x="18" y="12" width="36" height="74" filter="url(#crackle)"/>' +
        '<g class="leadl">' + lead + '<ellipse cx="36" cy="50" rx="4.2" ry="4.2"/><path d="M32.4 12L36 50 39.6 12M32.4 88L36 50 39.6 88"/></g></g>' +
      '<path class="garch" d="' + arch + '"/><path class="garch thin" d="M19.4 83.6V38Q19.4 20.6 36 13.2Q52.6 20.6 52.6 38V83.6Z"/>' +
      scroll(21, 84, 1, -1) + scroll(51, 84, -1, -1) + '<path class="gold-s" d="M33 13q3-4 6 0M36 9.5v3"/>'
    ) + titles('gilt') + '</div>';
  }
  function backPlain() {
    var extra = style === 'glass' ? '<rect class="gframe" x="3.2" y="3" width="65.6" height="94"/><rect class="gframe thin" x="4.6" y="4.4" width="62.8" height="91.2"/>'
      : style === 'flower' ? '<path class="cord" d="M-1 63.5Q36 61 73 58.5M-1 66Q36 63.6 73 61.2"/>'
      : '<g class="' + (style === 'tooled' ? 'strapt' : 'strapk') + '"><path d="M-1 43.5H73V48.5H-1Z"/>' + (style === 'tooled' ? '<path class="pat" d="M-1 43.5H73V48.5H-1Z"/>' : '') + '<path class="edge" d="M-1 43.5H73M-1 48.5H73"/></g>';
    return '<div class="pg cover back cv-' + style + '">' + svg((style === 'tooled' ? '<defs><pattern id="tool2" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 4c1.5-3 3.5-3 5 0" class="tl"/></pattern></defs>' : '') + extra) + '</div>';
  }
  function cover() {
    return style === 'flower' ? coverFlower() : style === 'key' ? coverKey() : style === 'tooled' ? coverTooled() : style === 'glass' ? coverGlass() : coverCharms();
  }
  function backCover() { return style === 'charms' ? backCharms() : backPlain(); }
  var flourish = '<svg class="flourish" viewBox="0 0 200 24" aria-hidden="true"><path d="M4 12c30 0 40-9 62-9 14 0 18 9 34 9s20-9 34-9c22 0 32 9 62 9M100 12c-6 0-9 5-4 8 4 2 8-2 4-8z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
  function endpaper() {
    return '<div class="pg paper endp">' + flourish + '<p class="hand">' + esc(nb.owner_note || '') + '</p>' + flourish + '</div>';
  }
  function titlePage() {
    return '<div class="pg paper titlep"><p class="tp-title">' + esc(s.title || '') + '</p>' + flourish +
      '<p class="tp-text">' + esc(s.text || '') + '</p></div>';
  }
  function blank(last) {
    return '<div class="pg paper dots">' + (last ? '<p class="hand faint">The next pages are still empty.</p>' : '') + '</div>';
  }
  function page(p) {
    p = p || {};
    var cap = p.title ? '<p class="cap"><span>' + esc(p.title) + '</span>' + (p.year ? ' <span class="yr">' + esc(p.year) + '</span>' : '') +
      (p.note ? '<br><i>' + esc(p.note) + '</i>' : '') + '</p>' : '';
    if (p.ink) return '<div class="pg paper inkp" role="img" aria-label="' + esc(p.title || 'Sketchbook page') + '">' +
      '<div class="ink" style="-webkit-mask-image:url(&quot;' + esc(p.ink) + '&quot;);mask-image:url(&quot;' + esc(p.ink) + '&quot;)"></div></div>';
    if (p.image) return '<div class="pg paper imgp"><figure><span class="tape t1"></span><span class="tape t2"></span>' +
      '<img src="' + esc(p.image) + '" alt="' + esc(p.title || 'Artwork') + '" loading="lazy"></figure>' + cap + '</div>';
    return blank(false);
  }

  // cover | endpaper, title | your pages ... | an empty spread | back cover
  var P = [cover(), endpaper(), titlePage()];
  (nb.pages || []).forEach(function (p) { P.push(page(p)); });
  if (P.length % 2 === 0) P.push(blank(false));        // so the empty spread starts on a left page
  P.push(blank(true), blank(false));
  if (P.length % 2 === 0) P.push(blank(false));
  P.push(backCover());                                 // always the back of the last leaf

  book.innerHTML = '<div class="case" aria-hidden="true"><span class="ribbon"><span class="charm"><span class="logo"><i></i><i></i></span></span></span></div>' +
    '<div class="edges l" aria-hidden="true"></div><div class="edges r" aria-hidden="true"></div>' +
    '<div class="tabs" aria-hidden="true"><i style="top:14%"></i><i style="top:31%"></i><i style="top:58%"></i><i style="top:77%"></i></div>';
  var edgeL = book.querySelector('.edges.l'), edgeR = book.querySelector('.edges.r');
  // the stack of page edges under each side: one line of paper per leaf lying there
  function edges(el, n, dir) {
    var sh = [];
    for (var i = 1; i <= Math.min(n * 2, 10); i++) sh.push((dir * i * 0.6) + 'px ' + (i * 0.7) + 'px 0 ' + (i % 2 ? '#e4d3aa' : '#b89d6c'));
    el.style.boxShadow = sh.join(',') || 'none';
  }
  // rough, torn-looking paper edges (not on the spine side)
  function deckle(spineLeft) {
    var pts = [], i, j = function () { return (Math.random() * 0.55).toFixed(2); };
    for (i = 0; i <= 24; i++) pts.push((i / 24 * 100).toFixed(2) + '% ' + j() + '%');                 // top
    for (i = 1; i <= 34; i++) pts.push((100 - j()) + '% ' + (i / 34 * 100).toFixed(2) + '%');         // outer side
    for (i = 23; i >= 0; i--) pts.push((i / 24 * 100).toFixed(2) + '% ' + (100 - j()) + '%');         // bottom
    var poly = pts.map(function (p) { return p; });
    if (!spineLeft) poly = poly.map(function (p) { var a = p.split(' '); return (100 - parseFloat(a[0])).toFixed(2) + '% ' + a[1]; });
    return 'polygon(' + poly.join(',') + ')';
  }

  var leaves = [], L = P.length / 2;
  for (var k = 0; k < L; k++) {
    var el = document.createElement('div');
    el.className = 'leaf' + (k === 0 ? ' first' : '') + (k === L - 1 ? ' last' : '');
    el.innerHTML = '<div class="face front">' + P[2 * k] + '<span class="shade"></span></div>' +
                   '<div class="face back">' + P[2 * k + 1] + '<span class="shade"></span></div>';
    book.appendChild(el); leaves.push(el);
    el.querySelectorAll('.face').forEach(function (f) {
      if (f.querySelector('.paper')) f.style.clipPath = deckle(f.classList.contains('front'));
    });
  }

  // ── turning ──────────────────────────────────────────────────────
  var cur = 0;                    // how many leaves lie on the left
  var DUR = Site.reduceMotion ? 0 : 900;
  function stack() {
    leaves.forEach(function (el, k) {
      var flipped = k < cur;
      el.classList.toggle('flipped', flipped);
      if (!el.classList.contains('turning')) el.style.zIndex = flipped ? k + 1 : L - k;
      el.setAttribute('aria-hidden', String(!(k === cur || k === cur - 1)));
    });
    edges(edgeR, L - cur - 1, 1); edges(edgeL, cur - 1, -1);
    edgeR.classList.toggle('none', cur >= L - 1); edgeL.classList.toggle('none', cur <= 1);
    root.dataset.state = cur === 0 ? 'closed' : cur === L ? 'end' : 'open';
    prevB.disabled = cur === 0; nextB.disabled = cur === L;
    count.textContent = cur === 0 ? 'Cover' : cur === L ? 'Back cover' : 'Pages ' + (2 * cur - 1) + ' and ' + (2 * cur) + ' of ' + (P.length - 2);
  }
  function go(dir) {
    if ((dir > 0 && cur >= L) || (dir < 0 && cur <= 0)) return;
    var el = leaves[dir > 0 ? cur : cur - 1];
    cur += dir;
    el.classList.add('turning'); el.style.zIndex = 2 * L + 2;
    el.classList.toggle('back-turn', dir < 0);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('turning', 'back-turn'); stack(); }, DUR);
    stack();
  }
  // ── scrolling turns the pages ─────────────────────────────────────
  // The studio section is made tall; the notebook stays on screen (sticky) while you scroll
  // through it, and how far you are decides how many leaves lie on the left.
  var run = Site.$('nb-scroll'), STEP = 0.55;          // one leaf per 55% of the window height
  function span() { return run.offsetHeight - innerHeight; }
  function want() {
    var p = (scrollY - run.offsetTop) / Math.max(1, span());
    return Math.max(0, Math.min(L, Math.floor(p * (L + 1))));
  }
  var stepT = null;
  function follow() {                                   // turn one leaf at a time toward the scroll position
    clearTimeout(stepT);
    var t = want();
    if (t === cur) return;
    go(t > cur ? 1 : -1);
    if (want() !== cur) stepT = setTimeout(follow, Site.reduceMotion ? 0 : 160);
  }
  function scrollToLeaf(k) {                            // buttons, keys, clicks and swipes move the page there
    k = Math.max(0, Math.min(L, k));
    if (!run) { while (cur !== k) go(k > cur ? 1 : -1); return; }
    window.scrollTo({ top: run.offsetTop + ((k + 0.5) / (L + 1)) * span(), behavior: Site.reduceMotion ? 'auto' : 'smooth' });
  }
  if (run) {
    run.style.height = 'calc(100svh + ' + (L * STEP * 100 + 30) + 'svh)';
    var queued = false;
    window.addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; follow(); }); } }, { passive: true });
    window.addEventListener('resize', follow);
  }
  prevB.addEventListener('click', function () { scrollToLeaf(cur - 1); });
  nextB.addEventListener('click', function () { scrollToLeaf(cur + 1); });

  // swipe left/right; a plain click on the right page goes on, on the left page goes back
  var x0 = null, swiped = false;
  book.addEventListener('pointerdown', function (e) { x0 = e.clientX; swiped = false; });
  book.addEventListener('pointerup', function (e) {
    if (x0 === null) return; var dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; scrollToLeaf(cur + (dx < 0 ? 1 : -1)); }
  });
  book.addEventListener('click', function (e) {
    if (swiped) { swiped = false; return; }
    var st = root.dataset.state;
    if (st === 'closed') return scrollToLeaf(1);
    if (st === 'end') return scrollToLeaf(L - 1);
    var r = book.getBoundingClientRect();
    scrollToLeaf(cur + (e.clientX >= r.left + r.width / 2 ? 1 : -1));
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollToLeaf(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollToLeaf(cur - 1); }
  });

  // a small picker to compare the cover styles (turn it off with show_cover_picker: false)
  function setCovers() {
    root.dataset.cover = style;
    leaves[0].querySelector('.front').innerHTML = cover() + '<span class="shade"></span>';
    leaves[L - 1].querySelector('.back').innerHTML = backCover() + '<span class="shade"></span>';
  }
  setCovers();
  var pick = Site.$('nb-pick');
  if (pick && nb.show_cover_picker !== false) {
    var names = { flower: 'Flower window', key: 'Key and flap', tooled: 'Tooled', glass: 'Stained glass', charms: 'Charms' };
    pick.innerHTML = '<span>Cover:</span>' + STYLES.map(function (k) { return '<button type="button" data-s="' + k + '" aria-pressed="' + (k === style) + '">' + names[k] + '</button>'; }).join('');
    pick.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      style = b.dataset.s; setCovers();
      pick.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    });
  }
  stack();
  if (run) follow();
});
