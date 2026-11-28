/* Studio page: a notebook whose pages turn.
   Pages come from content.yml → studio.notebook.pages. They are glued, two at a time, onto
   leaves of paper that hinge on the spine: a leaf's front is a right-hand page, its back is the
   left-hand page you see after turning it. Turning a leaf = rotating it 180° about the spine. */
Site.ready.then(function (data) {
  var esc = Site.esc, s = data.studio || {}, nb = s.notebook || {};
  var root = Site.$('nb'), book = Site.$('nb-book');
  var prevB = Site.$('nb-prev'), nextB = Site.$('nb-next'), count = Site.$('nb-count');

  Site.$('steps').innerHTML = (s.steps || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  Site.$('gallery').innerHTML = (s.gallery || []).map(function (g) {
    return '<figure><img src="' + esc(g.image) + '" alt="' + esc(g.title) + '" loading="lazy"><figcaption class="sr">' + esc(g.title) + (g.year ? ', ' + esc(g.year) : '') + '</figcaption></figure>';
  }).join('');
  if (!root) return;

  // ── what is printed on each page ─────────────────────────────────
  function cover() {
    return '<div class="pg cover"><span class="band" aria-hidden="true"></span>' +
      '<span class="emb logo" aria-hidden="true"><i></i><i></i></span>' +
      '<p class="cv-title">' + esc(nb.cover_title || 'Sketchbook') + '</p>' +
      '<p class="cv-name lb">' + esc(Site.get(data, 'person.name') || '') + '</p></div>';
  }
  function backCover() { return '<div class="pg cover back"><span class="band" aria-hidden="true"></span></div>'; }
  function endpaper() {
    return '<div class="pg paper endp"><p class="hand">' + esc(nb.owner_note || '') + '</p></div>';
  }
  function titlePage() {
    return '<div class="pg paper titlep"><p class="tp-title">' + esc(s.title || '') + '</p>' +
      '<p class="tp-text">' + esc(s.text || '') + '</p></div>';
  }
  function blank(last) {
    return '<div class="pg paper dots">' + (last ? '<p class="hand faint">The next pages are still empty.</p>' : '') + '</div>';
  }
  function page(p) {
    p = p || {};
    var cap = p.title ? '<p class="cap"><span>' + esc(p.title) + '</span>' + (p.year ? ' <span class="yr">' + esc(p.year) + '</span>' : '') +
      (p.note ? '<br><i>' + esc(p.note) + '</i>' : '') + '</p>' : '';
    if (p.ink) return '<div class="pg paper inkp" role="img" aria-label="' + esc(p.title || 'Sketchbook page') + '">' +
      '<div class="ink" style="-webkit-mask-image:url(&quot;' + esc(p.ink) + '&quot;);mask-image:url(&quot;' + esc(p.ink) + '&quot;)"></div></div>';
    if (p.image) return '<div class="pg paper imgp"><figure><span class="tape t1"></span><span class="tape t2"></span>' +
      '<img src="' + esc(p.image) + '" alt="' + esc(p.title || 'Artwork') + '" loading="lazy"></figure>' + cap + '</div>';
    return blank(false);
  }

  // cover | endpaper, title | your pages ... | an empty spread | back cover
  var P = [cover(), endpaper(), titlePage()];
  (nb.pages || []).forEach(function (p) { P.push(page(p)); });
  if (P.length % 2 === 0) P.push(blank(false));        // so the empty spread starts on a left page
  P.push(blank(true), blank(false));
  if (P.length % 2 === 0) P.push(blank(false));
  P.push(backCover());                                 // always the back of the last leaf

  var leaves = [], L = P.length / 2;
  for (var k = 0; k < L; k++) {
    var el = document.createElement('div');
    el.className = 'leaf' + (k === 0 ? ' first' : '') + (k === L - 1 ? ' last' : '');
    el.innerHTML = '<div class="face front">' + P[2 * k] + '<span class="shade"></span></div>' +
                   '<div class="face back">' + P[2 * k + 1] + '<span class="shade"></span></div>';
    book.appendChild(el); leaves.push(el);
  }

  // ── turning ──────────────────────────────────────────────────────
  var cur = 0;                    // how many leaves lie on the left
  var DUR = Site.reduceMotion ? 0 : 900;
  function stack() {
    leaves.forEach(function (el, k) {
      var flipped = k < cur;
      el.classList.toggle('flipped', flipped);
      if (!el.classList.contains('turning')) el.style.zIndex = flipped ? k + 1 : L - k;
      el.setAttribute('aria-hidden', String(!(k === cur || k === cur - 1)));
    });
    root.dataset.state = cur === 0 ? 'closed' : cur === L ? 'end' : 'open';
    prevB.disabled = cur === 0; nextB.disabled = cur === L;
    count.textContent = cur === 0 ? 'Cover' : cur === L ? 'Back cover' : 'Pages ' + (2 * cur - 1) + ' and ' + (2 * cur) + ' of ' + (P.length - 2);
  }
  function go(dir) {
    if ((dir > 0 && cur >= L) || (dir < 0 && cur <= 0)) return;
    var el = leaves[dir > 0 ? cur : cur - 1];
    cur += dir;
    el.classList.add('turning'); el.style.zIndex = 2 * L + 2;
    el.classList.toggle('back-turn', dir < 0);
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('turning', 'back-turn'); stack(); }, DUR);
    stack();
  }
  prevB.addEventListener('click', function () { go(-1); });
  nextB.addEventListener('click', function () { go(1); });

  // swipe left/right; a plain click on the right page goes on, on the left page goes back
  var x0 = null, swiped = false;
  book.addEventListener('pointerdown', function (e) { x0 = e.clientX; swiped = false; });
  book.addEventListener('pointerup', function (e) {
    if (x0 === null) return; var dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { swiped = true; go(dx < 0 ? 1 : -1); }
  });
  book.addEventListener('click', function (e) {
    if (swiped) { swiped = false; return; }
    var st = root.dataset.state;
    if (st === 'closed') return go(1);
    if (st === 'end') return go(-1);
    var r = book.getBoundingClientRect();
    go(e.clientX >= r.left + r.width / 2 ? 1 : -1);
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
  });

  stack();
});
