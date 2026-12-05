# satyam-tiwari.github.io

Personal academic website of Satyam Tiwari, served by **GitHub Pages** straight from `master`.
It is plain HTML, CSS and JS: no build step, no framework and no dependencies. Push to `master` and the site updates in about a minute.

## Run it locally

```powershell
python -m http.server 8123
```
Then open <http://localhost:8123>. Use a server, not `file://`: the paper simulator runs in a Web Worker.

## Layout

```
index.html                 the whole main page (all sections live here)
404.html                   GitHub Pages "not found" page
css/
  style.css                base layout, typography, cards, all main-page components
  theme.css                light/dark mode + "intensity" slider (CSS var --k)
  sections.css             per-section background motifs
js/                        one feature per file, loaded in numeric order at the end of index.html
  01-scroll-nav.js         progress bar, active nav link, reveal-on-scroll
  02-worldmap.js           "Talks around the world" map
  03-section-colors.js     accent colour per section
  04-shortcuts-email.js    keyboard shortcuts, e-mail obfuscation, toast
  05-copy-buttons.js       copy-to-clipboard buttons (.cp)
  06-dialogs-citations.js  BibTeX / citation dialogs
  07-contact-filter.js     contact list filter + "show more"
  08-pointer-effect.js     card hover glow
  09-social-icons.js       inline SVG social icons
  10-avatar-drag.js        draggable profile photo
  11-avatar-zoom.js        wheel/pinch zoom on photo
  12-magnetic-buttons.js   magnetic hover on buttons
  13-theme-panel.js        theme button + panel (shared with paper pages)
  14-scene.js              background canvas: growing tree + PET ring
  15-cv-time-machine.js    CV time-machine slider (Background section)
papers/                    interactive paper pages (see papers/README.md)
assets/img/                images
  profile.jpg              hero profile photo
  profile-small.jpg        smaller photo (not used by any page right now)
  og.png                   social-media preview image (absolute URL in <meta og:image>)
  favicon.png, apple-touch-icon.png   browser / home-screen icons
cv-source/                 LaTeX source of the CV (main.tex, photo.jpg, archive/ = old section files)
cv.pdf, satyam-tiwari.vcf  downloadable CV and vCard. They stay at the root so public links to them keep working.
```

Local-only files such as `Linkedin_Profile.pdf` and `New_photo.jpeg` are git-ignored and never published.

## Common edits

| Task | Where |
|---|---|
| Add a publication | `index.html`, `<section id="publications">`: copy an existing card. Update the publication count in the hero. |
| Feature a paper with its own page | Copy the `#dslor-preprint` card (`.pub-feature` styles at the end of `css/style.css`) and follow `papers/README.md`. |
| Add a talk / map pin | `index.html` `#talks` + the coordinates list at the top of `js/02-worldmap.js` |
| Add an image | Put it in `assets/img/` and reference it as `assets/img/name` (or `../assets/img/name` from `papers/`). |
| Change colours | Dark defaults: `:root` in `css/style.css`. Light mode and intensity: `css/theme.css`. Per-section accents: `js/03-section-colors.js`. |
| Update the CV | Edit `cv-source/main.tex`, compile it, and copy the PDF over `/cv.pdf`. |
| New page-wide feature | Add `js/NN-name.js` (next number) and a `<script>` tag at the end of `index.html`. |

Conventions: each JS file is a self-contained IIFE with no globals, except `window.__applyTheme`, which a page can define to redraw its canvases after a theme change. Every animation respects `prefers-reduced-motion`.
