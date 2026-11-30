/* Talks page: filter chips + grid of cards, newest first */
Site.ready.then(function (data) {
  var esc = Site.esc, items = (data.talks && data.talks.items) || [], cur = 'All';
  var tints = ['#d4e5da', '#e2e7df', '#cfdfd6', '#dfe6e3'];
  var cats = ['All'];
  items.forEach(function (t) { if (cats.indexOf(t.cat) < 0) cats.push(t.cat); });
  var chips = Site.$('talks-chips'), grid = Site.$('talks-list'), n;

  function card(t) {
    var pic = t.image
      ? '<img class="p" src="' + esc(t.image) + '" alt="" loading="lazy">'
      : '<span class="tint" style="background:' + tints[n++ % 4] + '"></span><img class="a" src="' + esc(t.art || '') + '" alt="" loading="lazy">';
    var inner = '<div class="pic">' + pic + '<span class="cat">' + esc(t.cat) + '</span></div>' +
      '<div class="tbody"><h3 class="t">' + esc(t.title) + '</h3><div class="v">' + esc(t.venue) + '</div></div>' +
      '<div class="tfoot"><span class="tdate">' + esc(t.date) + '</span><span class="go' + (t.link ? '' : ' dim') + '">&rarr;</span></div>';
    return t.link ? '<a class="tcard" href="' + esc(t.link) + '" target="_blank" rel="noopener">' + inner + '</a>'
                  : '<div class="tcard">' + inner + '</div>';
  }
  function draw() {
    n = 0;
    chips.innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (c === cur ? ' on' : '') + '" data-c="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
    grid.innerHTML = items.filter(function (t) { return cur === 'All' || t.cat === cur; }).map(card).join('');
  }
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    cur = b.getAttribute('data-c'); draw();
  });
  draw();
});
