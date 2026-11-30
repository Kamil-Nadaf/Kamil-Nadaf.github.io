/* Publications page */
Site.ready.then(function (data) {
  var esc = Site.esc, pubs = data.publications || {};
  function entry(p) {
    return '<article class="entry"><div class="yr">' + esc(p.year) + '</div><div>' +
      '<p class="lb">' + esc(p.journal) + '</p>' +
      '<h2>' + Site.linkWrap(p.link, esc(p.title)) + '</h2>' +
      '<p class="sr">' + esc(p.authors) + '</p></div></article>';
  }
  // Items with the same "group" go under one heading, in the order they first appear.
  var groups = [], byName = {};
  (pubs.items || []).forEach(function (p) {
    var g = p.group || '';
    if (!byName.hasOwnProperty(g)) { byName[g] = []; groups.push(g); }
    byName[g].push(p);
  });
  Site.$('pubs').innerHTML = groups.map(function (g) {
    var head = g ? '<h2 class="pub-group-h d">' + esc(g) + '</h2>' : '';
    return '<section class="pub-group">' + head +
      '<div class="entries">' + byName[g].map(entry).join('') + '</div></section>';
  }).join('');
  var ads = Site.$('ads');
  if (pubs.ads_link) { ads.href = pubs.ads_link; ads.target = '_blank'; ads.rel = 'noopener'; } else { ads.remove(); }
});
