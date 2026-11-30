/* Talks page: featured billboard + horizontal rows of cards, newest first */
Site.ready.then(function (data) {
  var esc = Site.esc, secs = (data.talks && data.talks.sections) || [];
  function year(t) { var m = /\d{4}/.exec(t.date || ''); return m ? m[0] : ''; }
  function card(t, isPoster) {
    var th = t.image
      ? '<img src="' + esc(t.image) + '" alt="" loading="lazy">'
      : '<div class="tile"><span class="ty">' + esc(isPoster ? 'Poster' : year(t)) + '</span><span class="tv">' + esc((t.venue || '').split(' (')[0].split(', ').slice(-2).join(', ')) + '</span></div>';
    var inner = '<div class="th">' + th + '<div class="shade"><span class="pill">' + esc(t.date || '') + '</span></div></div>' +
      '<div class="cap"><div class="ct">' + esc(t.title) + '</div><div class="cv">' + esc(t.venue) + '</div></div>';
    return t.link
      ? '<a class="tcard" href="' + esc(t.link) + '" target="_blank" rel="noopener">' + inner + '</a>'
      : '<div class="tcard">' + inner + '</div>';
  }
  var first = secs.length && secs[0].items && secs[0].items[0], hero = '';
  if (first) {
    hero = '<div class="billboard">' + (first.image ? '<img src="' + esc(first.image) + '" alt="">' : '') +
      '<div class="bb-shade"></div><div class="bb-text"><p class="bb-lb">Latest · ' + esc(first.date) + ' · ' + esc(first.venue) + '</p>' +
      '<h2>' + esc(first.title) + '</h2>' +
      (first.link ? '<a class="bb-btn" href="' + esc(first.link) + '" target="_blank" rel="noopener">View talk</a>' : '') + '</div></div>';
  }
  var rows = secs.map(function (s) {
    var poster = /poster/i.test(s.title);
    return '<section class="talk-group"><h2 class="talk-group-h d">' + esc(s.title) + '</h2><div class="trow">' +
      (s.items || []).map(function (t) { return card(t, poster); }).join('') + '</div></section>';
  }).join('');
  Site.$('talks-list').innerHTML = hero + rows;
});
