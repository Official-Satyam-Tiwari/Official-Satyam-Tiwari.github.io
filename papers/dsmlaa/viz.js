/* One small visual per mathematics step. Plain SVG, colours from theme variables. */
(() => {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const T = (txt, a, p) => { const e = S('text', Object.assign({ 'font-size': 11, fill: 'var(--text)' }, a), p); e.textContent = txt; return e; };
const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); };
const RED = '#d62728', GRN = '#2ca02c', ACC = 'var(--accent)', MUT = 'var(--muted)', LIN = 'var(--line)';
const KAPPA = 1.47;

/* figure scaffold: svg + controls row */
function fig(n, h = 190) {
  const f = document.querySelector(`.mviz[data-viz="${n}"]`); if (!f) return null;
  const svg = S('svg', { viewBox: `0 0 440 ${h}`, role: 'img' }); f.insertBefore(svg, f.firstChild);
  const ctl = document.createElement('div'); ctl.className = 'vctl'; f.insertBefore(ctl, svg.nextSibling);
  return { svg, ctl };
}
function slider(ctl, label, min, max, step, val, fmt, on) {
  const l = document.createElement('label'); l.className = 'rng';
  l.innerHTML = `<span>${label}</span><output class="mono"></output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
  const i = l.querySelector('input'), o = l.querySelector('output');
  const f = () => { o.textContent = fmt(+i.value); on(); }; i.addEventListener('input', f); ctl.appendChild(l);
  o.textContent = fmt(+i.value); return () => +i.value;
}
function button(ctl, label, on) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.textContent = label; b.onclick = on; ctl.appendChild(b); return b; }
/* chart frame: returns scale functions and a curve plotter */
function frame(svg, [x0, y0, w, h], [xa, xb], [ya, yb], xl, yl) {
  const X = x => x0 + (x - xa) / (xb - xa) * w, Y = y => y0 + h - (y - ya) / (yb - ya) * h;
  S('line', { x1: x0, y1: y0 + h, x2: x0 + w, y2: y0 + h, stroke: MUT }, svg);
  S('line', { x1: x0, y1: y0, x2: x0, y2: y0 + h, stroke: MUT }, svg);
  if (xl) T(xl, { x: x0 + w / 2, y: y0 + h + 15, 'text-anchor': 'middle', fill: MUT, 'font-size': 10 }, svg);
  if (yl) T(yl, { x: x0 - 6, y: y0 + 4, 'text-anchor': 'end', fill: MUT, 'font-size': 10 }, svg);
  const curve = (fn, at = {}, n = 120) => { let d = ''; for (let k = 0; k <= n; k++) { const x = xa + (xb - xa) * k / n, y = fn(x); if (!isFinite(y)) continue; d += (d ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(Math.max(ya, Math.min(yb, y))).toFixed(1); } return S('path', Object.assign({ d, fill: 'none', stroke: ACC, 'stroke-width': 2 }, at), svg); };
  return { X, Y, curve };
}
const box = (svg, x, y, w, h, txt, col = ACC, sub) => { S('rect', { x, y, width: w, height: h, rx: 8, fill: 'var(--surface)', stroke: col, 'stroke-width': 1.5 }, svg); T(txt, { x: x + w / 2, y: y + (sub ? h / 2 - 2 : h / 2 + 4), 'text-anchor': 'middle', 'font-weight': 600 }, svg); if (sub) T(sub, { x: x + w / 2, y: y + h / 2 + 12, 'text-anchor': 'middle', fill: MUT, 'font-size': 10 }, svg); };
const arrow = (svg, x1, y1, x2, y2, lab) => { S('line', { x1, y1, x2, y2, stroke: MUT, 'stroke-width': 1.4, 'marker-end': 'url(#vArr)' }, svg); if (lab) T(lab, { x: (x1 + x2) / 2, y: (y1 + y2) / 2 - 5, 'text-anchor': 'middle', fill: ACC, 'font-size': 10, 'font-weight': 700 }, svg); };
const defs = svg => { const d = S('defs', {}, svg), m = S('marker', { id: 'vArr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, d); S('path', { d: 'M0,0L10,5L0,10z', fill: 'var(--muted)' }, m); };

/* 1. voxels and line integral */
(() => {
  const F = fig(1, 200); if (!F) return;
  const NX = 10, NY = 6, C = 26, ox = 20, oy = 18, mu = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const dx = (i - 4.5) / 4.6, dy = (j - 2.5) / 2.7; let m = dx * dx + dy * dy <= 1 ? 0.096 : 0; if (m && i === 3 && j === 2) m = 0.03; if (m && i === 6 && j === 3) m = 0.17; mu.push(m); }
  const ang = slider(F.ctl, 'Line angle', -40, 40, 1, 12, v => v + '°', draw);
  function draw() {
    const s = F.svg; clear(s); const a = ang() * Math.PI / 180, cx = ox + NX * C / 2, cy = oy + NY * C / 2, dx = Math.cos(a), dy = Math.sin(a);
    const len = new Array(NX * NY).fill(0), st = 0.25;
    for (let t = -200; t <= 200; t += st) { const x = cx + dx * t, y = cy + dy * t, i = Math.floor((x - ox) / C), j = Math.floor((y - oy) / C); if (i >= 0 && i < NX && j >= 0 && j < NY) len[j * NX + i] += st / C; }
    let ell = 0;
    mu.forEach((m, k) => { const i = k % NX, j = (k / NX) | 0; S('rect', { x: ox + i * C, y: oy + j * C, width: C, height: C, fill: m ? `color-mix(in srgb, var(--accent) ${Math.round(m / 0.17 * 70)}%, transparent)` : 'transparent', stroke: len[k] ? RED : LIN, 'stroke-width': len[k] ? 1.6 : 0.6 }, s); ell += m * len[k]; });
    S('line', { x1: cx - dx * 160, y1: cy - dy * 160, x2: cx + dx * 160, y2: cy + dy * 160, stroke: RED, 'stroke-width': 1.5 }, s);
    const tx = ox + NX * C + 22;
    T('voxel = 1 cm cube', { x: tx, y: 34, fill: MUT }, s);
    T('μ: lung 0.03, water 0.096,', { x: tx, y: 54, fill: MUT }, s); T('bone 0.17 cm⁻¹', { x: tx, y: 68, fill: MUT }, s);
    T('ℓ = Σ g·μ', { x: tx, y: 104, 'font-size': 13 }, s); T('= ' + ell.toFixed(3), { x: tx, y: 126, 'font-size': 18, 'font-weight': 700, fill: ACC }, s);
    T('survival e^(−ℓ) = ' + (Math.exp(-ell) * 100).toFixed(0) + '%', { x: tx, y: 150, fill: MUT }, s);
  }
  draw();
})();

/* 2. pair survival independent of position */
(() => {
  const F = fig(2, 170); if (!F) return;
  const L0 = 40, L1 = 400, B0 = 90, B1 = 350, mu = x => (x > B0 && x < B1 ? (x > 190 && x < 250 ? 0.03 : 0.096) : 0) / 13; // per px, 1 cm = 13 px
  const pos = slider(F.ctl, 'Annihilation position', B0 + 5, B1 - 5, 1, 150, v => ((v - 220) / 13).toFixed(1) + ' cm', draw);
  const integ = (a, b) => { let s = 0; for (let x = a; x < b; x++) s += mu(x + 0.5); return s; };
  function draw() {
    const s = F.svg; clear(s); defs(s); const x = pos();
    S('rect', { x: B0, y: 30, width: B1 - B0, height: 26, rx: 13, fill: 'color-mix(in srgb, var(--accent) 18%, transparent)' }, s);
    S('rect', { x: 190, y: 30, width: 60, height: 26, fill: 'color-mix(in srgb, var(--accent) 6%, transparent)' }, s); T('lung', { x: 220, y: 24, 'text-anchor': 'middle', fill: MUT, 'font-size': 10 }, s);
    arrow(s, x, 43, L0, 43); arrow(s, x, 43, L1, 43);
    S('circle', { cx: x, cy: 43, r: 5, fill: '#f2b705' }, s);
    const a = integ(L0, x), b = integ(x, L1), bars = [['left photon e^(−a)', Math.exp(-a), RED], ['right photon e^(−b)', Math.exp(-b), RED], ['pair e^(−a−b) = e^(−ℓ)', Math.exp(-a - b), ACC]];
    bars.forEach(([n, v, c], k) => { const y = 78 + k * 28; T(n, { x: 160, y: y + 13, 'text-anchor': 'end' }, s); S('rect', { x: 170, y, width: 220 * v, height: 18, rx: 3, fill: c, opacity: k === 2 ? 1 : 0.6 }, s); T((v * 100).toFixed(1) + '%', { x: 176 + 220 * v, y: y + 13, class: 'mono', 'font-size': 11 }, s); });
  }
  draw();
})();

/* 3. prompts vs DS */
(() => {
  const F = fig(3, 190); if (!F) return;
  const act = slider(F.ctl, 'Activity on the line (relative)', 0.3, 1.5, 0.05, 1, v => v.toFixed(2) + '×', draw);
  const el = slider(F.ctl, 'Line integral ℓ', 0, 4, 0.05, 1.9, v => v.toFixed(2), draw);
  function draw() {
    const s = F.svg; clear(s); const P = frame(s, [46, 14, 260, 140], [0, 4], [0, 1.5], 'line integral ℓ', 'count');
    P.curve(l => act() * Math.exp(-l), { stroke: RED });
    P.curve(l => Math.exp(-KAPPA * l), { stroke: GRN, 'stroke-dasharray': '5 3' });
    const l = el(), yp = act() * Math.exp(-l), yd = Math.exp(-KAPPA * l);
    S('circle', { cx: P.X(l), cy: P.Y(yp), r: 4, fill: RED }, s); S('circle', { cx: P.X(l), cy: P.Y(yd), r: 4, fill: GRN }, s);
    T('prompts  p·e^(−ℓ)', { x: 320, y: 40, fill: RED, 'font-weight': 600 }, s); T(yp.toFixed(3), { x: 320, y: 56, class: 'mono' }, s);
    T('DS  β·e^(−κℓ)', { x: 320, y: 90, fill: GRN, 'font-weight': 600 }, s); T(yd.toFixed(3), { x: 320, y: 106, class: 'mono' }, s);
    T('κ = 1.47: DS photons have', { x: 320, y: 136, fill: MUT, 'font-size': 10 }, s); T('lower energy, absorbed more', { x: 320, y: 149, fill: MUT, 'font-size': 10 }, s);
  }
  draw();
})();

/* 4. Poisson and log-likelihood */
(() => {
  const F = fig(4, 190); if (!F) return;
  const mean = slider(F.ctl, 'Expected count ȳ', 1, 30, 1, 10, v => v, draw);
  const meas = slider(F.ctl, 'Measured count y', 0, 30, 1, 13, v => v, draw);
  const pmf = (k, m) => { let l = -m + k * Math.log(m); for (let i = 2; i <= k; i++) l -= Math.log(i); return Math.exp(l); };
  function draw() {
    const s = F.svg; clear(s); const m = mean(), y = meas();
    const P = frame(s, [30, 14, 175, 140], [0, 31], [0, 0.4], 'count y', 'P');
    for (let k = 0; k <= 30; k++) S('rect', { x: P.X(k) + 0.5, y: P.Y(pmf(k, m)), width: 4.5, height: P.Y(0) - P.Y(pmf(k, m)), fill: k === y ? RED : ACC, opacity: k === y ? 1 : 0.6 }, s);
    T('± √ȳ = ±' + Math.sqrt(m).toFixed(1), { x: 200, y: 26, 'text-anchor': 'end', fill: MUT, 'font-size': 10 }, s);
    const ll = b => y * Math.log(b) - b, lo = ll(y || 0.5);
    const Q = frame(s, [262, 14, 165, 140], [0.5, 31], [lo - 25, lo + 2], 'guess ȳ', 'L');
    Q.curve(ll, { stroke: ACC });
    S('line', { x1: Q.X(Math.max(0.5, y)), x2: Q.X(Math.max(0.5, y)), y1: 14, y2: 154, stroke: RED, 'stroke-dasharray': '3 3' }, s);
    T('peak at ȳ = y = ' + y, { x: 425, y: 26, 'text-anchor': 'end', fill: RED, 'font-size': 10 }, s);
  }
  draw();
})();

/* 5. first-order approximation */
(() => {
  const F = fig(5, 190); if (!F) return;
  const at = slider(F.ctl, 'Start ℓ₀', 0.2, 2.5, 0.05, 1, v => v.toFixed(2), draw);
  const st = slider(F.ctl, 'Small change δℓ', 0, 1.2, 0.02, 0.2, v => v.toFixed(2), draw);
  function draw() {
    const s = F.svg; clear(s); const P = frame(s, [46, 14, 260, 140], [0, 3.5], [0, 1], 'ℓ', 'e^(−ℓ)');
    const l0 = at(), d = st(), f0 = Math.exp(-l0);
    P.curve(l => Math.exp(-l)); P.curve(l => f0 * (1 - (l - l0)), { stroke: RED, 'stroke-dasharray': '5 3', 'stroke-width': 1.5 });
    const ex = Math.exp(-l0 - d), ap = f0 * (1 - d);
    S('circle', { cx: P.X(l0), cy: P.Y(f0), r: 4, fill: ACC }, s); S('circle', { cx: P.X(l0 + d), cy: P.Y(ex), r: 4, fill: ACC }, s); S('circle', { cx: P.X(l0 + d), cy: P.Y(Math.max(0, ap)), r: 4, fill: RED }, s);
    T('relative change', { x: 320, y: 40, fill: MUT }, s);
    T('exact   ' + ((ex / f0 - 1) * 100).toFixed(1) + '%', { x: 320, y: 62, class: 'mono' }, s);
    T('linear  ' + (-d * 100).toFixed(1) + '%', { x: 320, y: 80, class: 'mono', fill: RED }, s);
    T('δȳ/ȳ ≈ −δℓ', { x: 320, y: 112, 'font-size': 13, 'font-weight': 700 }, s);
    T('good while δℓ is small', { x: 320, y: 132, fill: MUT, 'font-size': 10 }, s);
  }
  draw();
})();

/* 6. blind direction */
(() => {
  const F = fig(6, 170); if (!F) return;
  const eps = slider(F.ctl, 'ε: activity × e^ε, ℓ + ε', -0.5, 0.5, 0.01, 0.3, v => v.toFixed(2), draw);
  function draw() {
    const s = F.svg; clear(s); const e = eps(), l = 1.5;
    const rows = [['activity on line  p', Math.exp(e), ACC, 1.8], ['attenuation  e^(−ℓ)', Math.exp(-(l + e)) / Math.exp(-l), ACC, 1.8], ['prompts  p·e^(−ℓ)', 1, RED, 1.8], ['DS events  β·e^(−κℓ)', Math.exp(-KAPPA * e), GRN, 1.8]];
    rows.forEach(([n, v, c, mx], k) => { const y = 14 + k * 36; T(n, { x: 168, y: y + 15, 'text-anchor': 'end' }, s); S('line', { x1: 176 + 120, x2: 176 + 120, y1: y - 2, y2: y + 24, stroke: LIN, 'stroke-dasharray': '2 2' }, s); S('rect', { x: 176, y, width: 120 * v, height: 20, rx: 3, fill: c, opacity: 0.8 }, s); const ch = (v - 1) * 100; T((ch >= 0 ? '+' : '') + ch.toFixed(1) + '%', { x: 182 + 120 * v, y: y + 15, class: 'mono', 'font-weight': k > 1 ? 700 : 400 }, s); });
    T('dotted line = before the change', { x: 296, y: 162, 'text-anchor': 'middle', fill: MUT, 'font-size': 10 }, s);
  }
  draw();
})();

/* 7. Fisher information as separation of two noisy distributions */
(() => {
  const F = fig(7, 200); if (!F) return;
  const cnt = slider(F.ctl, 'Expected count ȳ', 1, 4, 0.05, 2, v => Math.round(10 ** v), draw);
  const del = slider(F.ctl, 'Relative change δȳ/ȳ', 0, 0.3, 0.005, 0.1, v => (v * 100).toFixed(1) + '%', draw);
  function draw() {
    const s = F.svg; clear(s); const m = 10 ** cnt(), d = del(), m2 = m * (1 + d), sd = Math.sqrt(m);
    const lo = m - 4 * sd, hi = m2 + 4 * sd, g = (x, mu) => Math.exp(-((x - mu) ** 2) / (2 * mu)) / Math.sqrt(2 * Math.PI * mu);
    const P = frame(s, [20, 14, 270, 140], [lo, hi], [0, 1.15 / Math.sqrt(2 * Math.PI * m)], 'count', '');
    P.curve(x => g(x, m), { stroke: ACC }); P.curve(x => g(x, m2), { stroke: RED, 'stroke-dasharray': '5 3' });
    const I = m * d * d;
    T('signal δȳ = ' + (m * d).toFixed(1), { x: 305, y: 32 }, s); T('noise √ȳ = ' + sd.toFixed(1), { x: 305, y: 50 }, s);
    T('(signal/noise)²', { x: 305, y: 80, fill: MUT }, s); T('= ȳ (δȳ/ȳ)² = ' + (I < 10 ? I.toFixed(2) : I.toFixed(0)), { x: 305, y: 98, 'font-weight': 700, fill: ACC }, s);
    T('one line: ' + (I > 4 ? 'clearly seen' : I > 0.5 ? 'barely seen' : 'lost in noise'), { x: 305, y: 124, fill: MUT }, s);
    T('1000 such lines: I = ' + (I * 1000 < 10 ? (I * 1000).toFixed(1) : (I * 1000).toFixed(0)), { x: 305, y: 142, fill: MUT }, s);
  }
  draw();
})();

/* 8. proof chain */
(() => {
  const F = fig(8, 200); if (!F) return; const s = F.svg; F.ctl.remove(); defs(s);
  box(s, 10, 14, 120, 42, 'I = 0', MUT, 'invisible change');
  box(s, 160, 14, 120, 42, 'all squares 0', MUT, 'sum of squares');
  box(s, 310, 14, 120, 42, 'κδℓ = δb', GRN, 'on every DS line');
  box(s, 310, 120, 120, 42, 'δb = 0', GRN, 'air-only DS lines');
  box(s, 160, 120, 120, 42, 'δμ = 0', GRN, 'DS lines all around');
  box(s, 10, 120, 120, 42, 'δλ = 0', RED, 'emission tomography');
  arrow(s, 130, 35, 158, 35); arrow(s, 280, 35, 308, 35); arrow(s, 370, 56, 370, 118, 'A3'); arrow(s, 310, 141, 282, 141, 'A2'); arrow(s, 160, 141, 132, 141, 'A1');
  T('nothing changed ⇒ locally unique ∎', { x: 70, y: 186, 'text-anchor': 'middle', 'font-weight': 700, fill: ACC, 'font-size': 11 }, s);
})();

/* 9. MLEM on a 1D toy */
(() => {
  const F = fig(9, 190); if (!F) return;
  const N = 40, tru = Array.from({ length: N }, (_, j) => (j > 5 && j < 34 ? 1 : 0) + 2.2 * Math.exp(-((j - 13) ** 2) / 6) + 1.2 * Math.exp(-((j - 26) ** 2) / 3));
  const K = (i, j) => Math.exp(-((i - j) ** 2) / 8); // each measurement blurs over neighbours
  const fwd = l => Array.from({ length: N }, (_, i) => l.reduce((a, v, j) => a + K(i, j) * v, 0));
  const y = fwd(tru), sens = Array.from({ length: N }, (_, j) => y.reduce((a, _, i) => a + K(i, j), 0));
  let lam = new Array(N).fill(1), it = 0;
  const step = () => { const p = fwd(lam); lam = lam.map((v, j) => v / sens[j] * y.reduce((a, yi, i) => a + K(i, j) * yi / p[i], 0)); it++; };
  function draw() {
    const s = F.svg; clear(s); const P = frame(s, [36, 14, 390, 140], [0, N - 1], [0, 3.5], 'position', 'λ');
    P.curve(j => tru[Math.round(j)], { stroke: MUT, 'stroke-dasharray': '4 3', 'stroke-width': 1.5 }, N - 1);
    P.curve(j => lam[Math.round(j)], { stroke: ACC, 'stroke-width': 2.2 }, N - 1);
    T('iteration ' + it, { x: 420, y: 28, 'text-anchor': 'end', 'font-weight': 700, fill: ACC }, s);
  }
  button(F.ctl, '+1 iteration', () => { step(); draw(); });
  button(F.ctl, '+10', () => { for (let k = 0; k < 10; k++) step(); draw(); });
  button(F.ctl, 'Reset', () => { lam = new Array(N).fill(1); it = 0; draw(); });
  draw();
})();

/* 10. gradient on a 4 × 4 grid */
(() => {
  const F = fig(10, 210); if (!F) return;
  const tru = [0, .1, .1, 0, .1, .1, .3, .1, .1, .1, .1, .1, 0, .1, .1, 0], N0 = 1000;
  const lines = []; for (let r = 0; r < 4; r++) lines.push([0, 1, 2, 3].map(c => r * 4 + c)); for (let c = 0; c < 4; c++) lines.push([0, 1, 2, 3].map(r => r * 4 + c));
  for (let k = -3; k <= 3; k++) { const d = [], e = []; for (let r = 0; r < 4; r++) { const c = r + k, c2 = 3 - r + k; if (c >= 0 && c < 4) d.push(r * 4 + c); if (c2 >= 0 && c2 < 4) e.push(r * 4 + c2); } lines.push(d, e); } // diagonals make the image determined
  const cnt = m => lines.map(L => N0 * Math.exp(-L.reduce((a, j) => a + m[j], 0)));
  const y = cnt(tru); let mu = new Array(16).fill(0.1), it = 0;
  const grad = () => { const yb = cnt(mu); return mu.map((_, j) => lines.reduce((a, L, i) => a + (L.includes(j) ? yb[i] - y[i] : 0), 0)); };
  const step = () => { const yb = cnt(mu), g = grad(); mu = mu.map((v, j) => Math.min(0.5, Math.max(0, v + g[j] / lines.reduce((a, L, i) => a + (L.includes(j) ? L.length * yb[i] : 0), 0)))); it++; };
  function draw() {
    const s = F.svg; clear(s); const g = grad(), yb = cnt(mu), gm = Math.max(1, ...g.map(Math.abs)), C = 34, ox = 60, oy = 30;
    mu.forEach((m, j) => { const r = (j / 4) | 0, c = j % 4, v = g[j] / gm; S('rect', { x: ox + c * C, y: oy + r * C, width: C, height: C, fill: v > 0 ? `color-mix(in srgb, ${RED} ${Math.round(v * 80)}%, transparent)` : `color-mix(in srgb, #2b7bba ${Math.round(-v * 80)}%, transparent)`, stroke: LIN }, s); T(m.toFixed(2), { x: ox + c * C + C / 2, y: oy + r * C + C / 2 + 4, 'text-anchor': 'middle', 'font-size': 10, class: 'mono' }, s); });
    for (let r = 0; r < 4; r++) T(`${Math.round(y[r])} / ${Math.round(yb[r])}`, { x: ox + 4 * C + 6, y: oy + r * C + C / 2 + 4, 'font-size': 9, fill: MUT, class: 'mono' }, s);
    for (let c = 0; c < 4; c++) T(`${Math.round(y[4 + c])}`, { x: ox + c * C + C / 2, y: oy + 4 * C + 14, 'text-anchor': 'middle', 'font-size': 9, fill: MUT, class: 'mono' }, s);
    T('measured / predicted', { x: ox + 4 * C + 6, y: oy - 8, 'font-size': 9, fill: MUT }, s);
    const tx = 300; T('step ' + it, { x: tx, y: 40, 'font-weight': 700, fill: ACC }, s);
    S('rect', { x: tx, y: 56, width: 12, height: 12, fill: RED, opacity: 0.7 }, s); T('gradient > 0: raise μ', { x: tx + 18, y: 66, 'font-size': 10 }, s);
    S('rect', { x: tx, y: 76, width: 12, height: 12, fill: '#2b7bba', opacity: 0.7 }, s); T('gradient < 0: lower μ', { x: tx + 18, y: 86, 'font-size': 10 }, s);
    T('true dense voxel: row 2, col 3', { x: tx, y: 116, 'font-size': 10, fill: MUT }, s);
    const err = Math.sqrt(mu.reduce((a, v, j) => a + (v - tru[j]) ** 2, 0) / 16); T('RMSE ' + err.toFixed(3), { x: tx, y: 136, class: 'mono' }, s);
  }
  button(F.ctl, 'Take an update step', () => { step(); draw(); });
  button(F.ctl, 'Reset', () => { mu = new Array(16).fill(0.1); it = 0; draw(); });
  draw();
})();

/* 11. Newton step on one line's log-likelihood */
(() => {
  const F = fig(11, 190); if (!F) return;
  const N = 1000, y = N * Math.exp(-1.2), f = m => -y * m - N * Math.exp(-m), d1 = m => -y + N * Math.exp(-m), d2 = m => -N * Math.exp(-m);
  let m0 = 0.3; const st = slider(F.ctl, 'Where you stand, ℓ', 0.05, 2.4, 0.01, m0, v => v.toFixed(2), () => { m0 = st(); draw(); });
  function draw() {
    const s = F.svg; clear(s); const fmax = f(1.2), P = frame(s, [46, 14, 270, 140], [0, 2.5], [fmax - 700, fmax + 40], 'ℓ', 'L');
    P.curve(f); const a = f(m0), b = d1(m0), c = d2(m0), nx = m0 - b / c;
    P.curve(m => a + b * (m - m0) + c / 2 * (m - m0) ** 2, { stroke: RED, 'stroke-dasharray': '5 3', 'stroke-width': 1.5 });
    S('circle', { cx: P.X(m0), cy: P.Y(a), r: 4.5, fill: ACC }, s); S('circle', { cx: P.X(Math.min(2.5, nx)), cy: P.Y(f(Math.min(2.5, nx))), r: 4.5, fill: RED }, s);
    S('line', { x1: P.X(1.2), x2: P.X(1.2), y1: 14, y2: 154, stroke: LIN, 'stroke-dasharray': '2 3' }, s);
    T('jump = gradient ÷ curvature', { x: 326, y: 36, 'font-size': 10, fill: MUT }, s);
    T(m0.toFixed(2) + ' → ' + nx.toFixed(2), { x: 326, y: 58, 'font-size': 14, 'font-weight': 700, class: 'mono' }, s);
    T('true top: 1.20', { x: 326, y: 80, fill: MUT }, s);
  }
  button(F.ctl, 'Jump', () => { m0 = Math.min(2.4, m0 - d1(m0) / d2(m0)); F.ctl.querySelector('input').value = m0; F.ctl.querySelector('output').textContent = m0.toFixed(2); draw(); });
  draw();
})();

/* 12. closed-form β */
(() => {
  const F = fig(12, 180); if (!F) return;
  const N = 480, Sx = 160, best = N / Sx, f = b => N * Math.log(b) - b * Sx;
  const bt = slider(F.ctl, 'Blank β', 0.5, 8, 0.05, 1.5, v => v.toFixed(2), draw);
  function draw() {
    const s = F.svg; clear(s); const P = frame(s, [46, 14, 270, 130], [0.5, 8], [f(best) - 500, f(best) + 30], 'β', 'L_DS');
    P.curve(f); const b = bt(); S('circle', { cx: P.X(b), cy: P.Y(f(b)), r: 4.5, fill: RED }, s);
    S('line', { x1: P.X(best), x2: P.X(best), y1: 14, y2: 144, stroke: GRN, 'stroke-dasharray': '4 3' }, s);
    T('slope N/β − Σe^(−κℓ) = 0', { x: 326, y: 36, 'font-size': 10, fill: MUT }, s);
    T('β* = N / Σe^(−κℓ)', { x: 326, y: 58, 'font-weight': 700 }, s); T('= 480 / 160 = 3.00', { x: 326, y: 76, class: 'mono', fill: GRN }, s);
    T('slope here: ' + (N / b - Sx).toFixed(0), { x: 326, y: 104, class: 'mono', fill: RED }, s);
  }
  draw();
})();

/* 13. one iteration as a flow */
(() => {
  const F = fig(13, 200); if (!F) return; const s = F.svg; F.ctl.remove(); defs(s);
  box(s, 8, 14, 110, 40, 'prompts y', RED); box(s, 8, 120, 110, 40, 'DS events', GRN, '× γ');
  box(s, 160, 14, 120, 40, 'MLEM (9)', ACC, '→ λ'); box(s, 160, 120, 120, 40, 'one back-projection', ACC, 'numerator + denominator');
  box(s, 318, 120, 114, 40, 'step (11) ×4', ACC, '→ μ'); box(s, 318, 14, 114, 40, 'β, median filter', MUT, 'next iteration');
  arrow(s, 118, 34, 158, 34); arrow(s, 63, 54, 190, 118); arrow(s, 118, 140, 158, 140); arrow(s, 280, 140, 316, 140); arrow(s, 375, 120, 375, 56); arrow(s, 318, 34, 282, 34);
  T('same matrix G for both: no extra projections', { x: 220, y: 188, 'text-anchor': 'middle', fill: MUT, 'font-size': 10 }, s);
})();
})();
