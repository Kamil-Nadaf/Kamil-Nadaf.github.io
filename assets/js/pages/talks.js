/* Talks page: cinematic billboard + horizontal rows of cards, newest first */
Site.ready.then(function (data) {
  var esc = Site.esc, secs = (data.talks && data.talks.sections) || [], n = 0;
  function year(t) { var m = /\d{4}/.exec(t.date || ''); return m ? m[0] : ''; }
  function card(t) {
    var th = t.image ? '<img src="' + esc(t.image) + '" alt="" loading="lazy">'
      : '<div class="tile m' + (n++ % 4) + '"><span class="ty">' + esc(year(t)) + '</span></div>';
    var inner = '<div class="th">' + th + '<div class="shade"><span class="pill">' + esc(t.date || '') + '</span><div>' +
      '<div class="ct">' + esc(t.title) + '</div><div class="cv">' + esc(t.venue) + '</div></div></div></div>';
    return t.link ? '<a class="tcard" href="' + esc(t.link) + '" target="_blank" rel="noopener">' + inner + '</a>'
                  : '<div class="tcard">' + inner + '</div>';
  }
  var f = secs.length && secs[0].items && secs[0].items[0], hero = '';
  if (f) {
    hero = '<div class="billboard">' + (f.image ? '<img src="' + esc(f.image) + '" alt="">' : '') +
      '<div class="bb-shade"></div><div class="bb-year">' + esc(year(f)) + '</div><div class="bb-text">' +
      '<span class="bb-badge">Latest talk</span><h2>' + esc(f.title) + '</h2>' +
      '<p class="bb-meta"><b>' + esc(f.date) + '</b> · ' + esc(f.venue) + ' · ' + esc(secs[0].title.replace(/s$/, '')) + '</p>' +
      (f.link ? '<a class="bb-btn" href="' + esc(f.link) + '" target="_blank" rel="noopener">View talk</a>' : '') + '</div></div>';
  }
  var rows = secs.map(function (s) {
    return '<section class="talk-group"><h2 class="talk-group-h">' + esc(s.title) + ' <small>' + (s.items || []).length + '</small></h2><div class="trow">' +
      (s.items || []).map(card).join('') + '</div></section>';
  }).join('');
  Site.$('talks-list').innerHTML = hero + rows;
});
