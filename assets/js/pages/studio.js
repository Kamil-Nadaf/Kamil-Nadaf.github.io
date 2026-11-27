/* Studio page */
Site.ready.then(function (data) {
  var esc = Site.esc, s = data.studio || {};
  if (s.image) {
    document.querySelector('.book').style.cssText += ';-webkit-mask-image:url("' + s.image + '");mask-image:url("' + s.image + '")';
  }
  Site.$('steps').innerHTML = (s.steps || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  Site.$('gallery').innerHTML = (s.gallery || []).map(function (g) {
    return '<figure><img src="' + esc(g.image) + '" alt="' + esc(g.title) + '" loading="lazy"><figcaption class="sr">' + esc(g.title) + (g.year ? ', ' + esc(g.year) : '') + '</figcaption></figure>';
  }).join('');
});
