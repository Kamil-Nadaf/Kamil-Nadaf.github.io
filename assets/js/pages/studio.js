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
  var STYLES = ['cloth', 'flower', 'key', 'tooled', 'glass', 'charms'];
  var style = STYLES.indexOf(nb.cover_style) >= 0 ? nb.cover_style : 'cloth';
  try { var q = new URLSearchParams(location.search).get('cover'); if (STYLES.indexOf(q) >= 0) style = q; } catch (e) {}
  function seeded(n) { return function () { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }
  function svg(inner, cls) { return '<svg class="art ' + (cls || '') + '" viewBox="0 0 72 100" aria-hidden="true">' + inner + '</svg>'; }
  function titles(cls) {
    return '<p class="cv-title ' + (cls || '') + '">' + esc(nb.cover_title || 'Sketchbook') + '</p>';
  }

  // ── brown leather journal with a glass window of pressed forget-me-nots (after a photo Kamil chose)
  // The leather is lit with an SVG lighting filter: noise becomes a bumpy surface, a light from the
  // top left shades it, and the result is multiplied onto the brown. The ring around the window is
  // a raised band of leather; the window is sunk into it.
  function leatherDefs(id) {
    return '<filter id="lth' + id + '" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
        '<feTurbulence type="fractalNoise" baseFrequency=".022 .017" numOctaves="4" seed="' + (id === 'f' ? 8 : 3) + '" result="n"/>' +
        '<feDiffuseLighting in="n" surfaceScale="1.5" diffuseConstant="1" lighting-color="#fff3e2" result="d"><feDistantLight azimuth="235" elevation="52"/></feDiffuseLighting>' +
        '<feSpecularLighting in="n" surfaceScale="1.5" specularConstant=".7" specularExponent="12" lighting-color="#ffe9cc" result="sp"><feDistantLight azimuth="235" elevation="40"/></feSpecularLighting>' +
        '<feFlood flood-color="#55301b"/><feComposite in2="d" operator="arithmetic" k1="1.12" k2="0" k3="0" k4="0" result="c"/>' +
        '<feComposite in="sp" in2="c" operator="arithmetic" k1="0" k2=".22" k3="1" k4="0"/></filter>' +
      '<filter id="bev' + id + '" x="-10%" y="-10%" width="120%" height="120%">' +
        '<feGaussianBlur in="SourceAlpha" stdDeviation=".9" result="b"/>' +
        '<feSpecularLighting in="b" surfaceScale="3" specularConstant=".7" specularExponent="16" lighting-color="#ffe6c4" result="s"><feDistantLight azimuth="235" elevation="38"/></feSpecularLighting>' +
        '<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>' +
        '<feOffset in="SourceAlpha" dx=".5" dy=".9" result="o"/><feGaussianBlur in="o" stdDeviation=".7" result="sh"/>' +
        '<feFlood flood-color="#000" flood-opacity=".55"/><feComposite in2="sh" operator="in" result="sh2"/>' +
        '<feMerge><feMergeNode in="sh2"/><feMergeNode in="SourceGraphic"/><feMergeNode in="s2"/></feMerge></filter>' +
      '<filter id="mot' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="4" seed="' + (id === 'f' ? 21 : 6) + '"/><feColorMatrix values="0 0 0 0 .08 0 0 0 0 .03 0 0 0 0 .01 1.7 0 0 0 -.68"/></filter>' +
      '<filter id="pore' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.3 0 0 0 -.55"/></filter>' +
      '<filter id="scuff' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".02 .6" numOctaves="3" seed="13"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .86 0 0 0 0 .7 3 0 0 0 -2.15"/></filter>' +
      '<radialGradient id="sheen' + id + '" cx=".32" cy=".22" r=".75"><stop offset="0" stop-color="#ffd9a8" stop-opacity=".22"/><stop offset=".55" stop-color="#ffd9a8" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>' +
      '<linearGradient id="cordg' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0743f"/><stop offset=".5" stop-color="#7a4523"/><stop offset="1" stop-color="#4a2611"/></linearGradient>';
  }
  function leatherBase(id, spineLeft) {
    var spine = spineLeft
      ? '<rect x="0" y="0" width="9" height="100" fill="url(#spine' + id + ')"/>'
      : '<rect x="63" y="0" width="9" height="100" fill="url(#spine' + id + ')"/>';
    return '<linearGradient id="spine' + id + '" x1="' + (spineLeft ? 0 : 1) + '" y1="0" x2="' + (spineLeft ? 1 : 0) + '" y2="0">' +
        '<stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".35" stop-color="#ffdcae" stop-opacity=".18"/><stop offset=".7" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>' +
      '<rect width="72" height="100" filter="url(#lth' + id + ')"/>' +
      '<rect width="72" height="100" filter="url(#mot' + id + ')"/>' +
      '<rect width="72" height="100" filter="url(#pore' + id + ')" opacity=".35"/>' +
      '<rect width="72" height="100" filter="url(#scuff' + id + ')" opacity=".2" transform="rotate(-12 36 50)"/>' +
      '<rect width="72" height="100" fill="url(#sheen' + id + ')"/>' + spine;
  }
  function cordPath(d, id) {          // a round leather thong: shadow, body, highlight
    return '<path class="th-sh" d="' + d + '"/><path class="th" stroke="url(#cordg' + id + ')" d="' + d + '"/><path class="th-hi" d="' + d + '"/>';
  }
  function knot(x, y, s, id) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
      cordPath('M-2.2 -1.4C-1 -2.4 1 -2.4 2.2 -1.2C1 .2 -1 .2 -2.2 1.2', id) +
      cordPath('M-2 1.4C-.8 2.4 1 2.2 2.2 1.2C1.2 -.4 -.6 -.8 -2.2 -1.4', id) + '</g>';
  }
  function bouquet() {
    var r = seeded(1234), g = '', k, i, x, y, a;
    // stems gather at the bottom of the window and spread upward
    var tips = [];
    for (i = 0; i < 24; i++) tips.push([30 + r() * 19, 21 + r() * 15]);
    tips.forEach(function (t) {
      var bx = 39.3 + (r() - 0.5) * 2.2, by = 51.5;
      g += '<path class="stm" d="M' + bx.toFixed(2) + ' ' + by + 'C' + (bx + (t[0] - bx) * 0.2).toFixed(2) + ' ' + (by - 8) + ' ' + (t[0] - (t[0] - bx) * 0.1).toFixed(2) + ' ' + (t[1] + 7).toFixed(2) + ' ' + t[0].toFixed(2) + ' ' + t[1].toFixed(2) + '"/>';
    });
    // a few narrow leaves
    [[37, 43, -40], [42, 41, 35], [35, 37, -60], [45, 36, 55], [40, 46, 10]].forEach(function (l) {
      g += '<path class="flf" transform="translate(' + l[0] + ' ' + l[1] + ') rotate(' + l[2] + ')" d="M0 0C1 -2 1 -4 0 -6C-1 -4 -1 -2 0 0Z"/>';
    });
    // florets: five round petals and a yellow eye; buds are small dark dots
    var blues = ['#3d66b8', '#4c7bd0', '#5f8de0', '#7aa1ea', '#6e86d6', '#8a9be0'];
    tips.forEach(function (t) {
      var n = 9 + Math.floor(r() * 7);
      for (k = 0; k < n; k++) {
        a = r() * Math.PI * 2; var d = Math.sqrt(r()) * 2.8;
        x = t[0] + Math.cos(a) * d; y = t[1] + Math.sin(a) * d * 0.8 + 0.6;
        if (r() < 0.22) { g += '<circle class="bud" cx="' + x.toFixed(2) + '" cy="' + y.toFixed(2) + '" r=".42"/>'; continue; }
        var sc = (0.42 + r() * 0.3).toFixed(2), col = blues[Math.floor(r() * blues.length)];
        g += '<g transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + Math.floor(r() * 72) + ') scale(' + sc + ')" fill="' + col + '">' +
          '<circle cx="0" cy="-1.05" r=".9"/><circle cx="1" cy="-.32" r=".9"/><circle cx=".62" cy=".85" r=".9"/><circle cx="-.62" cy=".85" r=".9"/><circle cx="-1" cy="-.32" r=".9"/>' +
          '<circle r=".42" fill="#f1d561"/><circle r=".18" fill="#fffbe6"/></g>';
      }
    });
    return g;
  }
  function coverFlower() {
    var id = 'f';
    return '<div class="pg cover cv-flower real">' + svg(
      '<defs>' + leatherDefs(id) +
        '<clipPath id="winf"><circle cx="39" cy="35" r="14.6"/></clipPath>' +
        '<filter id="fibre"><feTurbulence type="fractalNoise" baseFrequency="1.6 .9" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 .3 0 0 0 0 .34 0 0 0 0 .4 0 0 0 .35 0"/></filter>' +
        '<radialGradient id="wpaper" cx=".45" cy=".42" r=".6"><stop offset="0" stop-color="#e7e9e6"/><stop offset=".8" stop-color="#c7ccca"/><stop offset="1" stop-color="#9aa09d"/></radialGradient>' +
        '<radialGradient id="wdepth" cx=".5" cy=".5" r=".5"><stop offset=".78" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2a1608" stop-opacity=".75"/></radialGradient>' +
        '<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset=".25" stop-color="#fff" stop-opacity="0"/><stop offset=".4" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
        '<mask id="ringm"><rect width="72" height="100" fill="#000"/><circle cx="39" cy="35" r="20.5" fill="#fff"/><circle cx="39" cy="35" r="15.3" fill="#000"/></mask>' +
      '</defs>' +
      leatherBase(id, true) +
      // the seam beside the spine, stepping out near the bottom like the photo
      '<path class="seam-d" d="M9.6 -1C9.6 30 10.2 58 10.8 70L14 78.5V101"/><path class="seam" d="M9.2 -1C9.2 30 9.8 58 10.4 70L13.6 78.5V101"/>' +
      // raised leather ring with saddle stitching
      '<g filter="url(#bevf)"><rect width="72" height="100" filter="url(#lthf)" mask="url(#ringm)"/></g>' +
      '<circle class="ring-shade" cx="39" cy="35" r="20.5"/>' +
      '<circle class="stitchf" cx="39" cy="35" r="18.6"/>' +
      // the window: paper, flowers, depth, glass
      '<g clip-path="url(#winf)"><rect x="22" y="18" width="34" height="34" fill="url(#wpaper)"/><rect x="22" y="18" width="34" height="34" filter="url(#fibre)"/>' +
        bouquet() + '<circle cx="39" cy="35" r="14.6" fill="url(#wdepth)"/><rect x="22" y="18" width="34" height="34" fill="url(#glass)"/></g>' +
      '<circle class="win-lip" cx="39" cy="35" r="14.8"/>' +
      // the thongs: one ties around the spine up top; two wrap the book and tie at the spine
      cordPath('M-1 26.2C3 25 7 25 12 26.4', id) + cordPath('M-1 27.6C3 26.6 7 26.8 12 27.8', id) + knot(11.6, 27.1, 0.75, id) +
      cordPath('M10.6 27.6Q9.4 30 8.2 32.4', id) + cordPath('M11.8 27.8Q12.2 30.6 12 33', id) +
      cordPath('M-1 58.6C20 57.2 45 55 73 52.4', id) + cordPath('M-1 60.8C20 59.4 46 57.6 73 55.4', id) +
      cordPath('M17.4 62.2C34 56 52 49.6 73 43.4', id) + cordPath('M18 62.6C36 57.4 54 52.4 73 47.6', id) +
      knot(17.4, 62.4, 0.9, id) + cordPath('M16.4 63.4Q14.2 66 12.4 68.6', id) + cordPath('M17.8 63.6Q16.8 66.6 15.6 69.6', id)
    ) + '</div>';
  }
  function backFlower() {
    var id = 'fb';
    return '<div class="pg cover back cv-flower real">' + svg('<defs>' + leatherDefs(id) + '</defs>' + leatherBase(id, false) +
      '<path class="seam-d" d="M62.4 -1C62.4 30 61.8 58 61.2 70L58 78.5V101"/><path class="seam" d="M62.8 -1C62.8 30 62.2 58 61.6 70L58.4 78.5V101"/>' +
      cordPath('M-1 52.4C26 55 52 57.2 73 58.6', id) + cordPath('M-1 55.4C26 57.6 52 59.4 73 60.8', id)) + '</div>';
  }

  // ── cloth-bound journal: matte sage cloth, a printed linen strip on the opening edge, a snap tab,
  // daisies embroidered in thread and a little gold-foil sprig. Drawn in a 72 × 100 box, spine on the left.
  function vines(id) {                         // the small printed vine on the linen strip
    var sp = function (x, y, r, c) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M0 0C.3 -2 .2 -4 0 -6" fill="none" stroke="' + c + '" stroke-width=".22"/>' +
      '<path fill="' + c + '" d="M0 -1.4q-1.5-.2-2-1.3q1.4 0 2 1.3zM.1 -2.8q1.5-.3 1.9-1.4q-1.4 0-1.9 1.4zM0 -4.4q-1.3-.3-1.6-1.3q1.2.1 1.6 1.3zM0 -6q-.5-.9 0-1.6q.5.7 0 1.6z"/></g>'; };
    return '<pattern id="vine' + id + '" width="12" height="16" patternUnits="userSpaceOnUse">' +
      sp(3.4, 7.6, -16, '#6b774c') + sp(8.8, 15.6, 18, '#82905f') +
      '<circle cx="7.4" cy="3.4" r=".32" fill="#b3ab86"/><circle cx="10.6" cy="6.4" r=".26" fill="#b3ab86"/><circle cx="2.4" cy="12.6" r=".28" fill="#a59f7a"/></pattern>' +
      '<filter id="linen' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="2.2 .25" numOctaves="2" seed="3" result="a"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency=".25 2.2" numOctaves="2" seed="5" result="b"/><feBlend in="a" in2="b" mode="multiply"/>' +
      '<feColorMatrix values="0 0 0 0 .35 0 0 0 0 .3 0 0 0 0 .2 0 0 0 -1.1 .62"/></filter>' +
      '<filter id="felt' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="2.4" numOctaves="2" seed="9"/>' +
      '<feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -.8 .42"/></filter>' +
      '<filter id="soft' + id + '" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx=".35" dy=".7" stdDeviation=".55" flood-color="#1d2414" flood-opacity=".5"/></filter>' +
      '<linearGradient id="foil' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6a2c"/><stop offset=".35" stop-color="#e9cf8a"/><stop offset=".6" stop-color="#b48d43"/><stop offset="1" stop-color="#f0dca0"/></linearGradient>' +
      '<radialGradient id="snap' + id + '" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#f4e2a8"/><stop offset=".45" stop-color="#c3a056"/><stop offset="1" stop-color="#6e5222"/></radialGradient>';
  }
  // embroidery, drawn the way thread lies: each petal is a satin stitch with a fine line down it,
  // the middle is a cluster of French knots, stems are stitched lines that curve a little.
  function daisy(x, y, s, rot, seed) {
    var r = seeded(seed), g = '<g class="daisy" transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + s + ' ' + (s * 0.86).toFixed(3) + ')">';
    var n = 15;
    for (var i = 0; i < n; i++) {
      var L = (2.7 + r() * 0.7).toFixed(2), w = (0.36 + r() * 0.1).toFixed(2), a = (i * 360 / n + (r() - 0.5) * 8).toFixed(1);
      g += '<g transform="rotate(' + a + ')"><path d="M0 -.7C' + w + ' -1.3 ' + w + ' -' + (L - 0.6) + ' 0 -' + L + 'C-' + w + ' -' + (L - 0.6) + ' -' + w + ' -1.3 0 -.7Z"/>' +
        '<path class="pv" d="M0 -.95V-' + (L - 0.35) + '"/></g>';
    }
    g += '<circle class="dz-c" r="1.05"/>';
    for (i = 0; i < 9; i++) {
      var aa = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.75;
      g += '<circle class="' + (r() < 0.5 ? 'kn' : 'kn k2') + '" cx="' + (Math.cos(aa) * d).toFixed(2) + '" cy="' + (Math.sin(aa) * d).toFixed(2) + '" r=".24"/>';
    }
    return g + '</g>';
  }
  function bud(x, y, rot) {
    return '<g class="bud-c" transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')"><path class="bw" d="M0 0C-.9 -.6 -.8 -2 0 -2.6C.8 -2 .9 -.6 0 0Z"/><path class="bs" d="M0 .3C-.8 -.1 -.9 -.7 -.7 -1.1L0 -.2L.7 -1.1C.9 -.7 .8 -.1 0 .3Z"/></g>';
  }
  function leaf(x, y, ang, sz) {
    return '<g transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + ang.toFixed(1) + ') scale(' + sz + ')"><path class="lfm" d="M0 0C1 -.9 1.1 -2.6 0 -3.8C-1.1 -2.6 -1 -.9 0 0Z"/><path class="lfv" d="M0 -.3V-3.3"/></g>';
  }
  function embroidery() {
    var r = seeded(77), base = [24.6, 79], g = '', stems = '', leaves = '', heads = '';
    var H = [[24.4, 33.6, 1.18, 4], [30.6, 39.2, 0.98, -12], [19.2, 40.8, 1.02, 14], [27.8, 46.4, 0.86, 6], [15.8, 49.6, 0.72, -8],
             [33.8, 48.6, 0.78, 18], [21.6, 52.6, 0.66, -4], [29.4, 28.2, 0.8, -16], [19.8, 30.6, 0.68, 10]];
    var B = [[34.6, 34.8, 25], [14.2, 43.4, -30], [26.4, 23.6, 6], [36.6, 55.6, 38]];
    function stem(t, k) {
      var mx = (base[0] + t[0]) / 2, my = (base[1] + t[1]) / 2, dx = t[0] - base[0], dy = t[1] - base[1], len = Math.sqrt(dx * dx + dy * dy);
      var off = (r() - 0.5) * 5, cx = mx - dy / len * off, cy = my + dx / len * off;
      stems += '<path d="M' + (base[0] + (r() - 0.5) * 1.4).toFixed(2) + ' ' + base[1] + 'Q' + cx.toFixed(2) + ' ' + cy.toFixed(2) + ' ' + t[0] + ' ' + (t[1] + 1.2) + '"/>';
      [0.34, 0.58].forEach(function (u, j) {          // two leaves on each stem, on alternate sides
        var x = (1 - u) * (1 - u) * base[0] + 2 * (1 - u) * u * cx + u * u * t[0];
        var y = (1 - u) * (1 - u) * base[1] + 2 * (1 - u) * u * cy + u * u * t[1];
        var tx = 2 * (1 - u) * (cx - base[0]) + 2 * u * (t[0] - cx), ty = 2 * (1 - u) * (cy - base[1]) + 2 * u * (t[1] - cy);
        var ang = Math.atan2(ty, tx) * 180 / Math.PI + 90 + ((j + k) % 2 ? 48 : -48);
        if (len > 22 || j === 0) leaves += leaf(x, y, ang, 0.62 + r() * 0.3);
      });
    }
    H.forEach(stem); B.forEach(stem);
    H.forEach(function (h, i) { heads += daisy(h[0], h[1], h[2], h[3], 100 + i); });
    B.forEach(function (b) { heads += bud(b[0], b[1] + 0.6, b[2]); });
    g += '<g class="thread">' + stems + '</g><g class="thread-hi">' + stems + '</g><g class="lv">' + leaves + '</g>' + heads;

    // gold foil sprig pressed under the bouquet, and a few gold specks
    var foil = '<path d="M13.6 86.4C19 89.6 30.4 89.4 38.4 82.2" fill="none" stroke-width=".4"/>';
    for (var i = 0; i < 11; i++) {
      var t = i / 10, x = 13.6 + t * 24.8, y = 86.4 + Math.sin(t * Math.PI) * 2.4 - t * 4.2, sz = 1 - t * 0.45, ang = -62 + t * 50;
      foil += '<path transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + (ang - 55).toFixed(1) + ') scale(' + sz.toFixed(2) + ')" d="M0 0C.55 -.6 .6 -1.7 0 -2.5C-.6 -1.7 -.55 -.6 0 0Z"/>' +
             '<path transform="translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + (ang + 55).toFixed(1) + ') scale(' + sz.toFixed(2) + ')" d="M0 0C.55 -.6 .6 -1.7 0 -2.5C-.6 -1.7 -.55 -.6 0 0Z"/>';
    }
    foil += '<path transform="translate(38.6 81.6) rotate(52)" d="M0 0C.5 -.5 .55 -1.5 0 -2.2C-.55 -1.5 -.5 -.5 0 0Z"/>';
    [[13, 27, .5], [36.4, 26.2, .38], [38.8, 42, .3], [10.8, 36.4, .32], [33, 20.6, .28], [17.4, 21.4, .26]].forEach(function (d) {
      foil += '<path transform="translate(' + d[0] + ' ' + d[1] + ') scale(' + d[2] + ')" d="M0 -1.6L.35 -.35 1.6 0 .35 .35 0 1.6-.35 .35-1.6 0-.35-.35Z"/>';
    });
    g += '<g class="foil-d" transform="translate(-.12 -.18)">' + foil + '</g><g class="foil">' + foil + '</g>';
    return g;
  }
  function clothBase(id, spineLeft) {
    var x = spineLeft ? 5.4 : 66.6;
    return '<path class="groove" d="M' + x + ' 0V100"/><path class="groove-hi" d="M' + (x + (spineLeft ? .7 : -.7)) + ' 0V100"/>';
  }
  function strip(id, xL, xR) {
    return '<g filter="url(#soft' + id + ')"><rect class="lin" x="' + xL + '" y="-1" width="' + (xR - xL) + '" height="102"/></g>' +
      '<rect x="' + xL + '" y="-1" width="' + (xR - xL) + '" height="102" fill="url(#vine' + id + ')"/>' +
      '<rect x="' + xL + '" y="-1" width="' + (xR - xL) + '" height="102" filter="url(#linen' + id + ')"/>' +
      '<path class="st-l" d="M' + (xL + .8) + ' 0V100M' + (xR - .8) + ' 0V100"/>';
  }
  function coverCloth() {
    var id = 'c';
    return '<div class="pg cover cv-cloth">' + svg(
      '<defs>' + vines(id) + '<linearGradient id="foilc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6a2c"/><stop offset=".35" stop-color="#ecd38e"/><stop offset=".62" stop-color="#b08940"/><stop offset="1" stop-color="#f2dfa4"/></linearGradient></defs>' +
      clothBase(id, true) + strip(id, 54, 69.5) + embroidery() +
      // the snap tab comes round from the back and closes over the strip
      '<g filter="url(#soft' + id + ')"><path class="tabc" d="M73 52.6H51Q46.2 52.6 46.2 57.4Q46.2 62.2 51 62.2H73Z"/></g>' +
      '<path class="tab-hi" d="M73 53.1H51Q46.8 53.1 46.7 56.8"/><path class="tab-lo" d="M46.9 58.6Q47.4 61.6 51 61.7H73"/>' +
      '<path class="st-t" d="M73 54H51Q47.6 54 47.6 57.4Q47.6 60.8 51 60.8H73"/>' +
      '<circle cx="51.6" cy="57.4" r="2.2" fill="url(#snapc)" filter="url(#soft' + id + ')"/><circle cx="51.6" cy="57.4" r="1.45" fill="none" stroke="rgba(80,56,18,.6)" stroke-width=".28"/>' +
      '<circle cx="51.6" cy="57.4" r=".75" fill="url(#snapc)"/><ellipse cx="50.9" cy="56.6" rx=".7" ry=".35" fill="rgba(255,248,220,.7)" transform="rotate(-30 50.9 56.6)"/>' +
      '<defs><radialGradient id="snapc" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#f4e2a8"/><stop offset=".45" stop-color="#c3a056"/><stop offset="1" stop-color="#6e5222"/></radialGradient></defs>'
    ) + '</div>';
  }
  function backCloth() {
    var id = 'cb';
    return '<div class="pg cover back cv-cloth">' + svg('<defs>' + vines(id) + '</defs>' + clothBase(id, false) + strip(id, 2.5, 18) +
      '<g filter="url(#soft' + id + ')"><path class="tabc" d="M-1 53H19V61.8H-1Z"/></g><path class="st-t" d="M-1 54.1H19M-1 60.7H19"/>') + '</div>';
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
    return style === 'cloth' ? coverCloth() : style === 'flower' ? coverFlower() : style === 'key' ? coverKey() : style === 'tooled' ? coverTooled() : style === 'glass' ? coverGlass() : coverCharms();
  }
  function backCover() { return style === 'charms' ? backCharms() : style === 'cloth' ? backCloth() : style === 'flower' ? backFlower() : backPlain(); }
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
    var m = Math.min(n * 3, 12), i;
    for (i = 1; i <= m; i++) sh.push((dir * i * 0.55) + 'px ' + (i * 0.8) + 'px 0 ' + (i % 2 ? '#ece2c6' : '#cdbd96'));
    if (m) sh.push((dir * (m + 1) * 0.55) + 'px ' + ((m + 1) * 0.8) + 'px 0 rgba(60,50,30,.5)', (dir * 12) + 'px 22px 30px rgba(40,35,20,.32)');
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
    var names = { cloth: 'Cloth and daisies', flower: 'Flower window', key: 'Key and flap', tooled: 'Tooled', glass: 'Stained glass', charms: 'Charms' };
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
