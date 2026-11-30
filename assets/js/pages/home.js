/* Home page: the moving strip and one door tile per page (from content.yml → pages) */
Site.ready.then(function (data) {
  var esc = Site.esc;
  // the hero fills the screen under the menu
  var nav = document.getElementById('site-header');
  if (nav) document.documentElement.style.setProperty('--nav-h', nav.offsetHeight + 'px');

  if (data.ticker && data.ticker.length) {
    var one = data.ticker.map(function (t) { return esc(t) + '<span class="star" aria-hidden="true">✦</span>'; }).join('');
    Site.$('ticker').innerHTML = '<span>' + one + '</span><span aria-hidden="true">' + one + '</span>';
  }

  if (Site.$('doors')) Site.$('doors').innerHTML = (data.pages || []).filter(function (p) { return p.id !== 'about'; }).map(function (p) {
    var art = '', cls = 'door';
    if (p.art) art = '<div class="art" style="background-image:url(\'' + esc(p.art) + '\')"></div>';
    else if (p.ink) art = '<div class="art ink" style="-webkit-mask-image:url(\'' + esc(p.ink) + '\');mask-image:url(\'' + esc(p.ink) + '\')"></div>';
    else { cls += ' plain'; art = '<span class="glyph" aria-hidden="true">' + esc((p.label||'?').charAt(0)) + '</span>'; }
    return '<a class="' + cls + '" href="' + esc(p.href) + '">' + art +
      '<div class="txt"><h3>' + esc(p.label) + '</h3><p>' + esc(p.teaser) + '</p></div></a>';
  }).join('');
});
