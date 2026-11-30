/* Journey page.
   Draws one block per stop in content.yml → journey.stops, stacked in true
   two-point perspective. The newest stop (last in the list) is the top block.
   Click a block, or its name, to open its details.
   The camera looks along +Z from eye level (the horizon). Every block is turned
   45 degrees so two walls show; their edges run to vanishing points at
   x = cx - f and x = cx + f on the horizon. Blocks above the horizon show their
   undersides, blocks below show their tops, the one on the horizon shows neither. */
Site.ready.then(function (data) {
  var esc = Site.esc;
  var stops = ((data.journey && data.journey.stops) || []).slice().reverse();   /* newest first */
  var n = stops.length;
  if (!n) return;

  var accent = Site.cssColor('--accent', '#1E5E3F');
  var W = 1296, CX = 648, F = 1500, Z0 = 3000;
  var UNIT = 85, GAP = 70, CUBES = 7, LAYERS = 3;     /* every block: 7 cubes across, 3 thick */

  function rd(x) { return Math.round(x * 10) / 10; }
  function pc(x) { return Math.round(x * 100) / 100; }

  function box(yTop, hy, t) {
    var r = (CUBES * UNIT) / Math.SQRT2, yBot = yTop - t;
    var L = [-r, Z0], Fr = [0, Z0 - r], R = [r, Z0], B = [0, Z0 + r];
    function pr(w, y) { return [rd(CX + (F * w[0]) / w[1]), rd(hy - (F * y) / w[1])]; }
    function lerp(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
    function poly(arr) { return arr.map(function (p) { return p.join(','); }).join(' '); }
    function seg(a, b) { return 'M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1]; }
    var left = [pr(L, yTop), pr(Fr, yTop), pr(Fr, yBot), pr(L, yBot)];
    var right = [pr(Fr, yTop), pr(R, yTop), pr(R, yBot), pr(Fr, yBot)];
    var py = yTop < 0 ? yTop : yBot > 0 ? yBot : null;      /* the top or bottom face we can see */
    var py0 = py === null ? 0 : py;
    var plane = [pr(L, py0), pr(Fr, py0), pr(R, py0), pr(B, py0)];
    var g = '', k, q, a, b, j, y;
    for (k = 1; k < CUBES; k++) {
      q = k / CUBES;
      if (py !== null) {
        g += seg(pr(lerp(Fr, L, q), py), pr(lerp(R, B, q), py));
        g += seg(pr(lerp(Fr, R, q), py), pr(lerp(L, B, q), py));
      }
      a = lerp(L, Fr, q); b = lerp(Fr, R, q);
      g += seg(pr(a, yTop), pr(a, yBot)) + seg(pr(b, yTop), pr(b, yBot));
    }
    for (j = 1; j < LAYERS; j++) {
      y = yTop - (t * j) / LAYERS;
      g += seg(pr(L, y), pr(Fr, y)) + seg(pr(Fr, y), pr(R, y));
    }
    var all = left.concat(right, plane);
    return {
      left: poly(left), right: poly(right), plane: poly(plane), showPlane: py !== null, grid: g,
      xs: all.map(function (p) { return p[0]; }), ys: all.map(function (p) { return p[1]; }),
      midY: (left[0][1] + left[3][1] + right[1][1] + right[2][1]) / 4
    };
  }

  function hull(pts) {
    var P = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cr(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i, p;
    for (i = 0; i < P.length; i++) { p = P[i]; while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (i = P.length - 1; i >= 0; i--) { p = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  /* vertical position of every block: the horizon runs through the middle one */
  /* blocks get thinner as you go down the tower: the newest is full height, the oldest about 45% of it */
  var horizonAt = Math.floor((n - 1) / 2), yT = [], T = [], i;
  for (i = 0; i < n; i++) T[i] = LAYERS * UNIT * (1 - (n > 1 ? (i / (n - 1)) * 0.55 : 0));
  yT[horizonAt] = T[horizonAt] / 2;
  for (i = horizonAt - 1; i >= 0; i--) yT[i] = yT[i + 1] + GAP + T[i];
  for (i = horizonAt + 1; i < n; i++) yT[i] = yT[i - 1] - T[i - 1] - GAP;

  var first = stops.map(function (s, k) { return box(yT[k], 0, T[k]); });
  var minY = Math.min.apply(null, first.map(function (b) { return Math.min.apply(null, b.ys); }));
  var maxY = Math.max.apply(null, first.map(function (b) { return Math.max.apply(null, b.ys); }));
  var hy = Math.round(28 - minY);
  var H = Math.round(maxY - minY + 56);

  var blocks = '', labels = '';
  stops.forEach(function (s, k) {
    var b = box(yT[k], hy, T[k]);
    var cT = Site.mix(accent, '#ffffff', n > 1 ? (k / (n - 1)) * 0.72 : 0);
    var cR = Site.mix(cT, '#000000', 0.3), cP = Site.mix(cT, '#ffffff', 0.28);
    var xL = Math.min.apply(null, b.xs), xR = Math.max.apply(null, b.xs);
    var yL = Math.min.apply(null, b.ys), yR = Math.max.apply(null, b.ys);
    var hl = hull(b.xs.map(function (x, m) { return [x, b.ys[m]]; })).map(function (p) {
      return pc(((p[0] - xL) / (xR - xL)) * 100) + '% ' + pc(((p[1] - yL) / (yR - yL)) * 100) + '%';
    }).join(',');
    var place = s.place || s.short || '', abbr = s.abbr || s.short || place;
    var onLeft = k % 2 === 0;
    var z = n - Math.abs(k - horizonAt);          /* blocks nearest the horizon are drawn last */

    blocks += '<div class="blk" data-i="' + k + '" style="z-index:' + z + '">' +
      '<svg aria-hidden="true" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<polygon points="' + b.left + '" fill="' + cT + '"/>' +
      '<polygon points="' + b.right + '" fill="' + cR + '"/>' +
      '<polygon class="hatch" points="' + b.right + '" fill="url(#hatchJ)"/>' +
      (b.showPlane ? '<polygon points="' + b.plane + '" fill="' + cP + '"/>' : '') +
      '<path class="grid" d="' + b.grid + '"/></svg>' +
      '<button type="button" data-i="' + k + '" aria-pressed="false" aria-label="' + esc(place) + (s.year ? ', ' + esc(s.year) : '') + '" style="left:' + pc((xL / W) * 100) + '%;top:' + pc((yL / H) * 100) + '%;width:' + pc(((xR - xL) / W) * 100) + '%;height:' + pc(((yR - yL) / H) * 100) + '%;clip-path:polygon(' + hl + ')"></button></div>';

    labels += '<div class="label ' + (onLeft ? 'on-left' : 'on-right') + '" data-i="' + k + '" data-r="' + pc(((W - (xL - 26)) / W) * 100) + '" data-l="' + pc(((xR + 26) / W) * 100) + '" data-home="' + (onLeft ? 'left' : 'right') + '" style="top:' + pc((b.midY / H) * 100) + '%;' +
      (onLeft ? 'right:' + pc(((W - (xL - 26)) / W) * 100) : 'left:' + pc(((xR + 26) / W) * 100)) + '%">' +
      '<span class="pill">' + esc(s.year) + '</span>' +
      '<h2 class="name-wrap" style="margin:0"><button type="button" class="name" data-i="' + k + '" title="' + esc(place) + '">' + esc(abbr) + '</button></h2>' +
      '<div class="more">' +
        (abbr !== place ? '<p class="full">' + esc(place) + '</p>' : '') +
        (s.role ? '<p class="sr">' + esc(s.role) + '</p>' : '') +
        (s.mentor ? '<p class="sr">' + esc(s.mentor) + '</p>' : '') +
        (s.text ? '<p class="txt">' + esc(s.text) + '</p>' : '') +
        (s.topics ? '<p class="topics"><b style="font-weight:500">Examples:</b> <i>' + esc(s.topics) + '</i></p>' : '') +
      '</div></div>';
  });

  Site.$('tower').innerHTML =
    '<svg class="defs" aria-hidden="true"><defs><pattern id="hatchJ" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="7" stroke="#0b1f14" stroke-opacity=".38" stroke-width="1.2"/></pattern></defs></svg>' +
    '<div class="stage"><div class="art" style="aspect-ratio:' + W + ' / ' + H + '">' + blocks + '</div><div class="labels">' + labels + '</div></div>';

  function setSide(el, left) {
    el.classList.toggle('on-left', left); el.classList.toggle('on-right', !left);
    el.style.right = left ? el.getAttribute('data-r') + '%' : '';
    el.style.left = left ? '' : el.getAttribute('data-l') + '%';
  }
  function select(i) {
    document.querySelectorAll('.blk').forEach(function (el) { el.setAttribute('data-sel', String(+el.getAttribute('data-i') === i)); });
    document.querySelectorAll('.label').forEach(function (el) { el.setAttribute('data-sel', String(+el.getAttribute('data-i') === i)); });
    /* an open label grows downward: any label on the same side that it now covers
       hops to the other side of the tower (or fades if that side is busy too) */
    var labs = Array.prototype.slice.call(document.querySelectorAll('.label')), sel = labs[i];
    labs.forEach(function (el) { setSide(el, el.getAttribute('data-home') === 'left'); el.removeAttribute('data-dim'); });
    if (sel) {
      var r = sel.getBoundingClientRect();
      function hit(a, b) { return a.top < b.bottom && a.bottom > b.top; }
      labs.forEach(function (el) {
        if (el === sel || el.className.split(' ')[1] !== sel.className.split(' ')[1]) return;
        if (!hit(el.getBoundingClientRect(), r)) return;
        var wasLeft = el.classList.contains('on-left');
        setSide(el, !wasLeft);
        var q = el.getBoundingClientRect(), clash = labs.some(function (o) {
          return o !== el && o.className.split(' ')[1] === el.className.split(' ')[1] && hit(o.getBoundingClientRect(), q);
        });
        if (clash) { setSide(el, wasLeft); el.setAttribute('data-dim', 'true'); }
      });
    }
    document.querySelectorAll('.blk button').forEach(function (el) { el.setAttribute('aria-pressed', String(+el.getAttribute('data-i') === i)); });
  }
  Site.$('tower').addEventListener('click', function (e) {
    var el = e.target.closest('button[data-i]');
    if (el) select(+el.getAttribute('data-i'));
  });
  select(0);
});
