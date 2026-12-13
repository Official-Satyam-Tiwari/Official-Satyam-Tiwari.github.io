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
| `ds-mlaa.html` | `dsmlaa/` | DS-MLAA joint activity–attenuation reconstruction (arXiv:2612.10156). No simulator (the reconstruction is too heavy for the browser): a step-by-step derivation (KaTeX) with one visual per step (`dsmlaa/viz.js`) and click-to-explain popups for terms (`dsmlaa/explain.js`), a one-line crosstalk explorer and charts of the paper's numbers. Reuses `ds/paper.css`; charts are SVG with CSS variables, so they follow the theme without `__applyTheme`. |

Each page loads one script, `<short>/bundle.js`, built from its JS files plus `../js/13-theme-panel.js`. After editing any of them, run `sh js/build.sh` from the repo root (`ds/worker.js` is loaded on its own and is not bundled).

## Adding a new paper page

1. Copy `ds-coincidences.html` to `<slug>.html`, keep the `<nav>`, theme panel and footer, and replace the sections.
2. Create `papers/<short>/` with a `paper.css` (copy the palette block at the top of `ds/paper.css`) and a `page.js`.
3. In `page.js`, define `window.__applyTheme` so canvases redraw when the theme changes.
4. Add a `cat_js` line for the new bundle to `js/build.sh` and run it.
5. Link the page from a `.pub-feature` card in `index.html`.
