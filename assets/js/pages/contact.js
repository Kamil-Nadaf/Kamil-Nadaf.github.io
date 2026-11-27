/* Contact page */
Site.ready.then(function (data) {
  var email = Site.get(data, 'person.email'), a = Site.$('email');
  a.textContent = email || 'Email';
  if (email && email.indexOf('@') > 0) a.href = 'mailto:' + email;
  var links = (Site.get(data, 'contact.links') || []).filter(function (l) { return l.url; });
  Site.$('elsewhere').innerHTML = links.map(function (l) {
    return '<a href="' + Site.esc(l.url) + '" target="_blank" rel="noopener">' + Site.esc(l.label) + '</a>';
  }).join('');
});
