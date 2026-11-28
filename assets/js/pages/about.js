/* About page: portrait, "now playing" toggle, interest groups */
Site.ready.then(function (data) {
  var esc = Site.esc, a = data.about || {};

  if (a.photo) {
    var p = Site.$('portrait');
    p.classList.add('has-photo');
    p.innerHTML = '<img src="' + esc(a.photo) + '" alt="Portrait of ' + esc(Site.get(data, 'person.name')) + '">';
  }

  // Music: plays only after a click (browsers block sound that starts by itself)
  var player = Site.$('player'), btn = Site.$('play'), prog = player.querySelector('.prog');
  var src = a.now_playing && a.now_playing.audio;
  player.classList.add('paused');
  function sync() { btn.setAttribute('aria-label', player.classList.contains('paused') ? 'Play' : 'Pause'); }
  if (!src) { player.hidden = true; }
  else {
    var au = new Audio(src); au.loop = true; au.preload = 'none';
    btn.addEventListener('click', function () {
      if (au.paused) { au.play().then(function () { player.classList.remove('paused'); sync(); }).catch(function () { player.classList.add('paused'); sync(); }); }
      else { au.pause(); player.classList.add('paused'); sync(); }
    });
    au.addEventListener('timeupdate', function () { if (au.duration) prog.style.width = (au.currentTime / au.duration * 100) + '%'; });
    document.addEventListener('visibilitychange', function () { if (document.hidden && !au.paused) { au.pause(); player.classList.add('paused'); sync(); } });
  }
  sync();

  Site.$('interests').innerHTML = (a.interests || []).concat(a.details || []).map(function (g) {
    return '<div class="group"><h3>' + esc(g.title) + '</h3><ul>' +
      (g.items || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>';
  }).join('');
});
