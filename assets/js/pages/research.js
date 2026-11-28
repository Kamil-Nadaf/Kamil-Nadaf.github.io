/* Research page: rows with a looping clip (plays only while on screen) */
Site.ready.then(function (data) {
  var esc = Site.esc, r = data.research || {};
  Site.$('research-rows').innerHTML = (r.items || []).map(function (it) {
    var media = it.video && !Site.reduceMotion
      ? '<video muted loop playsinline preload="metadata" poster="' + esc(it.poster) + '" src="' + esc(it.video) + '" aria-hidden="true"></video>'
      : (it.poster ? '<img src="' + esc(it.poster) + '" alt="" loading="lazy">' : '');
    return '<article class="row">' +
      '<div class="media">' + media + '</div>' +
      '<div><div class="tagline"><span class="lb">' + esc(it.tag) + '</span><span></span></div>' +
      '<h2 class="d">' + esc(it.title) + '</h2><p>' + esc(it.text) + '</p></div></article>';
  }).join('');

  var ex = Site.$('experience');
  if (ex) {
    Site.$('exp-title').textContent = r.experience_title || '';
    ex.innerHTML = (r.experience || []).map(function (e) {
      return '<article class="xp"><div class="yr">' + esc(e.year) + '</div><div><p class="lb">' + esc(e.place) + '</p>' +
        '<h3>' + esc(e.title) + '</h3><p class="tx">' + esc(e.text) + '</p></div></article>';
    }).join('');
  }

  var vids = document.querySelectorAll('.media video');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (document.body.classList.contains('no-motion')) return;
        if (e.isIntersecting) { e.target.play().catch(function () {}); } else { e.target.pause(); }
      });
    }, { threshold: 0.25 });
    vids.forEach(function (v) { io.observe(v); });
  }
});
