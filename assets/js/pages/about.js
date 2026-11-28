/* About page: portrait, "now playing" toggle, interest groups */
Site.ready.then(function (data) {
  var esc = Site.esc, a = data.about || {};

  if (a.photo) {
    var p = Site.$('portrait');
    p.classList.add('has-photo');
    p.innerHTML = '<img src="' + esc(a.photo) + '" alt="Portrait of ' + esc(Site.get(data, 'person.name')) + '">';
  }

  // Music starts by itself. Browsers allow that when the visitor has clicked on this site before
  // (for example the link that led here). On a first, direct visit sound is blocked until the
  // first click, tap or key press anywhere on the page, so it starts then.
  var player = Site.$('player'), btn = Site.$('play'), prog = player.querySelector('.prog');
  var src = a.now_playing && a.now_playing.audio;
  player.classList.add('paused');
  function sync() { btn.setAttribute('aria-label', player.classList.contains('paused') ? 'Play' : 'Pause'); }
  if (!src) { player.hidden = true; }
  else {
    var au = new Audio(src); au.loop = true; au.preload = 'auto';
    var chosen = false;                 /* true once the visitor presses the button themselves */
    var kinds = ['pointerdown', 'keydown', 'touchstart'];
    function stopWaiting() { kinds.forEach(function (k) { document.removeEventListener(k, firstTouch, true); }); }
    function start() {
      return au.play().then(function () { player.classList.remove('paused'); sync(); stopWaiting(); });
    }
    function firstTouch(e) {
      if (chosen || (e.target.closest && e.target.closest('#play'))) return;
      start().catch(function () {});
    }
    btn.addEventListener('click', function () {
      chosen = true; stopWaiting();
      if (au.paused) { start().catch(function () { player.classList.add('paused'); sync(); }); }
      else { au.pause(); player.classList.add('paused'); sync(); }
    });
    au.addEventListener('timeupdate', function () { if (au.duration) prog.style.width = (au.currentTime / au.duration * 100) + '%'; });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && !au.paused) { au.pause(); player.classList.add('paused'); sync(); }
      else if (!document.hidden && au.paused && !chosen && player.dataset.started === '1') start().catch(function () {});
    });
    au.addEventListener('play', function () { player.dataset.started = '1'; });
    start().catch(function () { kinds.forEach(function (k) { document.addEventListener(k, firstTouch, true); }); });
  }
  sync();

  Site.$('interests').innerHTML = (a.interests || []).concat(a.details || []).map(function (g) {
    return '<div class="group"><h3>' + esc(g.title) + '</h3><ul>' +
      (g.items || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>';
  }).join('');
});
