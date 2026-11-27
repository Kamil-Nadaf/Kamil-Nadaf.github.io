# kamilnadaf.github.io

Personal website of Kamil Nadaf — *Journey Through the Cosmos*.
Live at **https://kamilnadaf.github.io** once pushed to GitHub.

## Updating the site

Everything you see on the site lives in **one file: `content.yml`**.

1. Open `content.yml` in any text editor.
2. Change the text. Keep the indentation (spaces, not tabs). If a line
   contains a colon `:`, wrap the text in `"double quotes"`.
3. Save, then commit and push:

   ```bash
   git add -A
   git commit -m "Update content"
   git push
   ```

GitHub Pages republishes the site within a minute or two.

### Common edits

| I want to… | In `content.yml` |
|---|---|
| Change colours | `theme.preset`: `jade`, `crimson`, `indigo`, or `custom` and set `theme.custom` |
| Turn animation off | `theme.motion: false` |
| Add a paper | add an entry under `publications.items` |
| Add a talk | add an entry under `talks` |
| Add a stop to the journey | add an entry under `journey.stops` (oldest first, the last one is "now") |
| Add my photo | put `portrait.png` in `assets/media/` and set `about.photo: assets/media/portrait.png` (a cut-out with a transparent background looks best) |
| Add artwork | put images in `assets/media/art/` and list them under `studio.gallery` |
| Change a research clip | put a short looping `.mp4` in `assets/media/` and set its `video` and `poster` |

### Replacing the hero clock with a rendered clip

The clock and gamma-ray burst in the hero is drawn in code (`index.html`,
the `<svg class="clock">`). To use a render from Astro-Video instead, export
a short loop to `assets/media/clock-grb.mp4` and follow the comment above
the `<svg>` in `index.html`.

## Previewing on your computer

The page reads `content.yml`, so open it through a small local server
rather than by double-clicking `index.html`:

```bash
cd kamilnadaf.github.io
python3 -m http.server 8000
```

Then visit <http://localhost:8000>.

## Files

```
index.html               page structure and the hero clock animation
content.yml              ALL the content and colours
assets/css/style.css     styles
assets/js/main.js        reads content.yml and fills the page
assets/js/js-yaml.min.js YAML reader (MIT licence)
assets/media/            images, ink prints and video loops
.nojekyll                tells GitHub Pages to serve the files as they are
```
