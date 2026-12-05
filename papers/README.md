# Interactive paper pages

Each paper gets one HTML page here and a folder of its own assets:

```
papers/<slug>.html        the page (nav, sections, figures); links back to ../index.html
papers/<short>/           page-specific CSS/JS
```

The pages reuse the main site's `../css/style.css`, `../css/theme.css` and `../js/13-theme-panel.js` for the nav and the theme switcher. Each page then overrides colours with its own palette, scoped to `body.paper` in its CSS, so it looks distinct from the main site.

| Page | Folder | Paper |
|---|---|---|
| `ds-coincidences.html` | `ds/` | Detector-scattered coincidences for attenuation maps (arXiv:2612.04326) - see `ds/README.md` |

## Adding a new paper page

1. Copy `ds-coincidences.html` to `<slug>.html`, keep the `<nav>`, theme panel and footer, and replace the sections.
2. Create `papers/<short>/` with a `paper.css` (copy the palette block at the top of `ds/paper.css`) and a `page.js`.
3. In `page.js`, define `window.__applyTheme` so canvases redraw when the theme changes.
4. Link the page from a `.pub-feature` card in `index.html`.
