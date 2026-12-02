/* Lectures page: Netflix-style rows built from content.yml (lectures:). Each card opens the slide deck. */
Site.ready.then(function (data) {
  var esc = Site.esc, L = data.lectures || {}, base = L.base || "lectures/grb-data-analysis/index.html";
  var SAGE = "#97B3AE", TERRA = "#C4947A", CREAM = "#F5F2ED", DEEP = "#2C5A52";

  /* ---- little generated posters, drawn in the course colours ---- */
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(x, m, s) { return Math.exp(-0.5 * Math.pow((x - m) / s, 2)); }
  function path(pts, close, W, H) { return "M" + pts.map(function (p) { return p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("L") + (close ? "L" + pts[pts.length - 1][0] + " " + H + "L" + pts[0][0] + " " + H + "Z" : ""); }
  function art(kind, W, H, seed) {
    var r = rng(seed || 7), i, s = "", n = 40, pts = [];
    function curve(f, col, w, dash, fill) { pts = []; for (i = 0; i <= 120; i++) { var x = i / 120; pts.push([x * W, H * (0.88 - 0.66 * f(x))]); }
      return (fill ? '<path d="' + path(pts, true, W, H) + '" fill="' + fill + '"/>' : "") + '<path d="' + path(pts) + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + '/>'; }
    if (kind === "counts") { for (i = 0; i < 18; i++) { var x = i / 18, v = gauss(x, .5, .22) * .9 + (r() - .5) * .25, h = Math.max(.05, v) * H * .62;
        s += '<rect x="' + (x * W + 3).toFixed(1) + '" y="' + (H * .9 - h).toFixed(1) + '" width="' + (W / 18 - 6).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + SAGE + '" opacity=".85"/>'; }
      s += curve(function (x) { return gauss(x, .5, .22) * .9; }, TERRA, 3, "7 6"); }
    else if (kind === "likelihood") { s += curve(function (x) { return gauss(x, .45, .17) * 1.05; }, SAGE, 3.5, null, "rgba(151,179,174,.28)");
      s += '<line x1="' + (W * .45) + '" x2="' + (W * .45) + '" y1="' + H * .12 + '" y2="' + H * .9 + '" stroke="' + TERRA + '" stroke-width="3"/><line x1="0" x2="' + W + '" y1="' + H * .5 + '" y2="' + H * .5 + '" stroke="' + CREAM + '" stroke-dasharray="6 7" opacity=".6"/>'; }
    else if (kind === "lightcurve") { for (i = 0; i < n; i++) { var x2 = i / n, v2 = (gauss(x2, .38, .07) + .55 * gauss(x2, .62, .1)) * .75 + r() * .12, h2 = v2 * H * .62;
        s += '<rect x="' + (x2 * W).toFixed(1) + '" y="' + (H * .9 - h2).toFixed(1) + '" width="' + (W / n - 1.5).toFixed(1) + '" height="' + h2.toFixed(1) + '" fill="' + SAGE + '" opacity=".9"/>'; } }
    else if (kind === "signal") { s += curve(function (x) { return .18 + .06 * Math.sin(x * 40) * r(); }, DEEP, 2, null, "rgba(44,90,82,.5)") + curve(function (x) { return .18 + .8 * gauss(x, .55, .09); }, TERRA, 3.5); }
    else if (kind === "spectrum") { pts = []; for (i = 0; i <= 120; i++) { var x3 = i / 120; pts.push([x3 * W, H * (.28 + (x3 < .45 ? .34 * x3 / .45 : .34 + .5 * (x3 - .45)))]); }
      s += '<path d="' + path(pts) + '" fill="none" stroke="' + TERRA + '" stroke-width="3.5"/>'; for (i = 1; i < 12; i++) { var xx = i / 12, yy = pts[Math.round(xx * 120)][1] + (r() - .5) * 14; s += '<circle cx="' + xx * W + '" cy="' + yy + '" r="4" fill="' + SAGE + '"/><line x1="' + xx * W + '" x2="' + xx * W + '" y1="' + (yy - 12) + '" y2="' + (yy + 12) + '" stroke="' + SAGE + '"/>'; } }
    else if (kind === "response") { var g = 9, c = W / g * .8, ox = W * .1, oy = H * .12; for (var a = 0; a < g; a++) for (var b = 0; b < g; b++) { var d = Math.abs(a - b), o = Math.max(0, 1 - d * .38) * (.5 + .5 * gauss(a / g, .5, .5));
        s += '<rect x="' + (ox + a * c).toFixed(1) + '" y="' + (oy + b * c * (H * .72 / (W * .8))).toFixed(1) + '" width="' + (c - 3).toFixed(1) + '" height="' + (c * (H * .72 / (W * .8)) - 3).toFixed(1) + '" fill="' + (d === 0 ? CREAM : SAGE) + '" opacity="' + (.12 + o * .85).toFixed(2) + '"/>'; } }
    else if (kind === "fit") { s += curve(function (x) { return .15 + .75 * Math.pow(1 - x, 1.6); }, TERRA, 3.5); for (i = 1; i < 16; i++) { var x4 = i / 16; s += '<circle cx="' + x4 * W + '" cy="' + (H * (.88 - .66 * (.15 + .75 * Math.pow(1 - x4, 1.6))) + (r() - .5) * 18) + '" r="4.5" fill="' + SAGE + '"/>'; } }
    else if (kind === "posterior") { for (i = 4; i >= 1; i--) s += '<ellipse cx="' + W * .5 + '" cy="' + H * .5 + '" rx="' + (W * .09 * i) + '" ry="' + (H * .075 * i) + '" transform="rotate(-28 ' + W * .5 + ' ' + H * .5 + ')" fill="' + (i === 1 ? TERRA : SAGE) + '" opacity="' + (.12 + (5 - i) * .1) + '"/>'; }
    else if (kind === "compare") { s += curve(function (x) { return gauss(x, .35, .14) * .9; }, SAGE, 3.5, null, "rgba(151,179,174,.22)") + curve(function (x) { return gauss(x, .62, .2) * .75; }, TERRA, 3.5, "8 6"); }
    else { for (i = 1; i <= 5; i++) s += '<circle cx="' + W * .5 + '" cy="' + H * .55 + '" r="' + (i * W * .085) + '" fill="none" stroke="' + (i % 2 ? SAGE : TERRA) + '" stroke-width="' + (4 - i * .5) + '" opacity="' + (1.05 - i * .15) + '"/>'; s += '<circle cx="' + W * .5 + '" cy="' + H * .55 + '" r="9" fill="' + CREAM + '"/>'; }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + s + '</svg>';
  }
  

  /* ---- hero ---- */
  var h = L.hero || {}, first = null, rows = L.rows || [];
  rows.forEach(function (row) { (row.items || []).forEach(function (it) { if (!first && it.status === "ready") first = it; }); });
  var startHref = first ? base + "#/" + first.slide : base;
  Site.$("lec-hero").innerHTML = '<div class="hero-art">' + art("counts", 900, 560, 3).replace("</svg>", "") + art("likelihood", 900, 560, 5).replace(/<svg[^>]*>/, "") + '</div>' +
    '<div class="hero-in"><div class="kick">' + esc(h.kicker || "Lecture series") + '</div><h1>' + esc(h.title || "GRB Data Analysis") + '</h1>' +
    '<div class="meta">' + (h.chips || []).map(function (c) { return "<span>" + esc(c) + "</span>"; }).join("") + '</div>' +
    '<p>' + esc(h.text || "") + '</p><div class="btns"><a class="lbtn play" href="' + esc(startHref) + '">' + esc(h.play || "Start Lecture 1") + '</a>' +
    '<a class="lbtn ghost" href="' + esc(base + "#/1") + '">' + esc(h.roadmap || "Course roadmap") + '</a></div></div>';

  /* ---- rows ---- */
  Site.$("lec-rows").innerHTML = rows.map(function (row, ri) {
    var cards = (row.items || []).map(function (it) {
      var ready = it.status === "ready", tag = ready ? "a" : "div", href = ready ? ' href="' + esc(base + "#/" + it.slide) + '"' : "";
      return '<' + tag + ' class="card' + (ready ? "" : " soon") + '"' + href + (ready ? "" : ' aria-disabled="true"') + '>' +
        '<div class="art">' + art(it.art || "counts", 244, 217, 11 + (+it.num || 0) * 3) + '</div>' +
        '<div class="num">' + esc(String(it.num).padStart(2, "0")) + '</div>' +
        '<div class="badge">' + esc(ready ? (it.badge || "Watch") : "Coming soon") + '</div>' +
        '<div class="info"><div class="sub">Lecture ' + esc(it.num) + (it.slides ? " · " + esc(it.slides) + " slides" : "") + '</div><h3>' + esc(it.title) + '</h3>' +
        '<div class="more">' + esc(it.blurb || "") + '<div class="tags">' + (it.tags || []).map(function (t) { return "<i>" + esc(t) + "</i>"; }).join("") + '</div></div></div></' + tag + '>';
    }).join("");
    return '<section class="lrow" data-r="' + ri + '"><h2>' + esc(row.title) + '<small>' + esc(row.note || "") + '</small></h2>' +
      '<button class="arrow l" aria-label="Scroll left">‹</button><div class="track">' + cards + '</div><button class="arrow r" aria-label="Scroll right">›</button></section>';
  }).join("");
  Array.prototype.forEach.call(document.querySelectorAll(".lrow"), function (row) {
    var tr = row.querySelector(".track");
    row.querySelector(".arrow.l").onclick = function () { tr.scrollBy({left: -tr.clientWidth * .8, behavior: "smooth"}); };
    row.querySelector(".arrow.r").onclick = function () { tr.scrollBy({left: tr.clientWidth * .8, behavior: "smooth"}); };
  });
});
