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
    var START = 0;                      /* time-theme.mp3 is the track already trimmed to where the main theme comes in, so it starts instantly */
    var au = new Audio(src); au.preload = 'auto'; au.volume = 0;
    function fadeIn() { var t0 = performance.now(); (function step(t) { var k = Math.min(1, (t - t0) / 700); au.volume = k * k; if (k < 1 && !au.paused) requestAnimationFrame(step); })(t0); }
    function seekStart() { try { au.currentTime = START; } catch (e) {} }
    au.addEventListener('loadedmetadata', seekStart); au.addEventListener('canplay', function () { if (!au.dataset.seeked) { au.dataset.seeked = '1'; if (au.currentTime < START - 0.5) seekStart(); } });
    if (au.readyState > 0) seekStart();
    au.addEventListener('ended', function () { seekStart(); au.play().catch(function () {}); });
    var chosen = false;                 /* true once the visitor presses the button themselves */
    var kinds = ['pointerdown', 'keydown', 'touchstart'];
    function stopWaiting() { kinds.forEach(function (k) { document.removeEventListener(k, firstTouch, true); }); }
    function start() {
      if (au.currentTime < START - 0.5) seekStart();
      return au.play().then(function () { fadeIn(); player.classList.remove('paused'); sync(); stopWaiting(); });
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
    au.addEventListener('timeupdate', function () { if (au.duration) prog.style.width = Math.max(0, (au.currentTime - START) / (au.duration - START) * 100) + '%'; });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && !au.paused) { au.pause(); player.classList.add('paused'); sync(); }
      else if (!document.hidden && au.paused && !chosen && player.dataset.started === '1') start().catch(function () {});
    });
    au.addEventListener('play', function () { player.dataset.started = '1'; });
    /* starts by itself when the home page opens; if the browser blocks sound, on the first click, tap or key press */
    start().catch(function () { kinds.forEach(function (k) { document.addEventListener(k, firstTouch, true); }); });
  }
  sync();

  Site.$('interests').innerHTML = (a.interests || []).concat(a.details || []).map(function (g) {
    return '<div class="group"><h3>' + esc(g.title) + '</h3><ul>' +
      (g.items || []).map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul></div>';
  }).join('');
});
