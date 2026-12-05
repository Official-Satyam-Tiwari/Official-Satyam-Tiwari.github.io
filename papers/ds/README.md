# DS-LOR interactive paper (`../ds-coincidences.html`)

| File | Role |
|---|---|
| `physics.js` | Global `DS` namespace. Detector geometry (312 EJ-230 strips, R_IN 36.95 cm, 2.4 cm thick), NIST XCOM tables, Klein-Nishina sampling, photon transport (`photon`, `explain`), source/phantom sampling (`sampleSource`, `activityAt`, `makePhantom`), and `Engine` (`reset`, `run`, `recon`, `metrics`, `state`). Reconstruction: 200×200 sinogram, Gaussian smoothing, Hann-ramp FBP, linear calibration μ = (μ_meas - b)/k. No DOM access. |
| `worker.js` | Runs `Engine` jobs off the main thread. Commands: `run`, `stop`, `recon`. Falls back to the main thread via `self.__dsPost` when Workers are unavailable. |
| `page.js` | Everything visual, in numbered blocks: 1 hero animation, 2 single-event explorer ("One event"), 3 simulator (presets `PRESETS`, phantom editor, results table, calibration plot `calPlot`), 4 paper results charts (data from Table II in `T2`), then the citation block and theme/resize handling. |
| `paper.css` | Page palette (light/dark, scoped to `body.paper`), section and figure styles. A "minimal + modern pass" block near the end overrides earlier rules. Edit there first. |

## Editing tips

- **Paper numbers shown in charts:** the `T2`, `PAPER` and `NAMES` constants in `page.js`.
- **Phantom presets:** `PRESETS` in `page.js`. Each circle is `{x, y, r, mu, act, name}` in cm and cm⁻¹. Up to 8 inserts are allowed, and inserts that overlap add their μ.
- **Insert colours:** `CAT` at the top of `page.js`. The colour follows the insert's index.
- **Chart colours/text:** use CSS variables (`--accent`, `--teal`, `--s1..--s4`, `--muted`). Canvas code reads them through `readColors()`.
- Text on the page is written in the author's first person ("my run").
