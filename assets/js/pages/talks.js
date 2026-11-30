/* Talks page: sections, newest first within each */
Site.ready.then(function (data) {
  var esc = Site.esc, secs = (data.talks && data.talks.sections) || [];
  Site.$('talks-list').innerHTML = secs.map(function (s) {
    var rows = (s.items || []).map(function (t) {
      var img = t.image ? '<img class="thumb" src="' + esc(t.image) + '" alt="" loading="lazy">' : '';
      return '<article class="entry' + (t.image ? ' has-img' : '') + '"><div class="when">' + esc(t.date || 'Date to add') + '</div><div>' +
        '<p class="lb">' + esc(t.venue) + '</p>' +
        '<h2>' + Site.linkWrap(t.link, esc(t.title)) + '</h2></div>' + img + '</article>';
    }).join('');
    return '<section class="talk-group"><h2 class="talk-group-h d">' + esc(s.title) + '</h2><div class="entries">' + rows + '</div></section>';
  }).join('');
});
