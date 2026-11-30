# kamilnadaf.github.io

A small multi-page personal site. Plain HTML, CSS and JavaScript. No build step.
All text lives in one file, `content.yml`. Each page has its own HTML, CSS and JS, so you can redesign one page without touching the others.

## Structure

```
index.html (home + About Me)  research.html  journey.html
studio.html publications.html talks.html contact.html

content.yml                 all text, links, colours, menu
assets/css/base.css         shared look (fonts, nav, footer, page header band)
assets/js/site.js           loads content.yml, builds menu + footer, applies theme
assets/css/pages/<page>.css styles for that page only
assets/js/pages/<page>.js   builds that page from content.yml
assets/media/               images and videos
```

To redesign one page, edit its three files: `<page>.html`, `assets/css/pages/<page>.css`, `assets/js/pages/<page>.js`.

## Everyday edits (all in content.yml)

- **Change text or links:** edit the value, save, refresh.
- **Add a journey block:** add a new item at the END of `journey.stops`. The newest stop is drawn on top.
- **Colours:** set `theme.preset` to `jade`, `crimson`, `indigo` or `custom`.
- **Add a page:** add an entry to `pages:` (id, label, href, teaser), create `<id>.html`, `assets/css/pages/<id>.css` and `assets/js/pages/<id>.js` by copying an existing page. The menu and the home page tiles update by themselves.

## Preview locally

```
python3 -m http.server 8000
```

Open http://localhost:8000. Opening the HTML files directly will not work, because the browser blocks loading `content.yml`.

## Publish

Push to `main`. GitHub Pages serves the repository root. For the short address `https://kamil-nadaf.github.io`, the repository must be named `Kamil-Nadaf.github.io`.
