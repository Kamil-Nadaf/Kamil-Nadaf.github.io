/* Talks page */
Site.ready.then(function (data) {
  var esc = Site.esc, talks = (data.talks && data.talks.items) || [];
  Site.$('talks-list').innerHTML = talks.map(function (t) {
    return '<article class="entry"><div class="when">' + esc(t.date) + '</div><div>' +
      '<p class="lb">' + esc(t.venue) + '</p>' +
      '<h2>' + Site.linkWrap(t.link, esc(t.title)) + '</h2></div></article>';
  }).join('');
});
