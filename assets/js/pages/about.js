/* About page: portrait, "now playing" toggle, interest groups */
Site.ready.then(function (data) {
  var esc = Site.esc, a = data.about || {};

  if (a.photo) {
    var p = Site.$('portrait');
    p.classList.add('has-photo');
    p.innerHTML = '<img src="' + esc(a.photo) + '" alt="Portrait of ' + esc(Site.get(data, 'person.name')) + '">';
  }

  var player = Site.$('player'), btn = Site.$('play');
  if (Site.reduceMotion) player.classList.add('paused');
  function sync() { btn.setAttribute('aria-label', player.classList.contains('paused') ? 'Play' : 'Pause'); }
  btn.addEventListener('click', function () { player.classList.toggle('paused'); sync(); });
  sync();

  Site.$('interests').innerHTML = (a.interests || []).concat(a.details || []).map(function (g) {
    return '<div class="group"><h3>' + esc(g.title) + '</h3><ul>' +
      (g.items || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>';
  }).join('');
});
