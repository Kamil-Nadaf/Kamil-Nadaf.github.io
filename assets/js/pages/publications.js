/* Publications page */
Site.ready.then(function (data) {
  var esc = Site.esc, pubs = data.publications || {};
  Site.$('pubs').innerHTML = (pubs.items || []).map(function (p) {
    return '<article class="entry"><div class="yr">' + esc(p.year) + '</div><div>' +
      '<p class="lb">' + esc(p.journal) + '</p>' +
      '<h2>' + Site.linkWrap(p.link, esc(p.title)) + '</h2>' +
      '<p class="sr">' + esc(p.authors) + '</p></div></article>';
  }).join('');
  var ads = Site.$('ads');
  if (pubs.ads_link) { ads.href = pubs.ads_link; ads.target = '_blank'; ads.rel = 'noopener'; } else { ads.remove(); }
});
