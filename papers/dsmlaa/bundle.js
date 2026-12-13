/* Plain-language explanations for the clickable terms in the mathematics section.
   Each entry: title, HTML body (KaTeX \( \) and \[ \] allowed), related keys. */
window.XP = {
howto: ['How these explanations work', String.raw`
<p>Every dotted term in the derivation opens one of these boxes. Each assumes only school algebra and common sense: no prior knowledge of PET, statistics or calculus.</p>
<p>At the bottom of each box are links to related ideas, so you can follow a chain of explanations as far back as you need.</p>`, ['voxel', 'poisson', 'fisher']],

voxel: ['Voxel', String.raw`
<p>A <b>voxel</b> is a 3D pixel: a small cube of the body, here 1 cm on each side. The computer cannot store a continuous body, so it cuts it into about 270,000 cubes and gives each cube two numbers:</p>
<ul><li>\(\lambda_j\): how much radioactive tracer is in cube \(j\) (the <i>activity</i>, the image doctors look at);</li>
<li>\(\mu_j\): how strongly cube \(j\) absorbs 511 keV photons (the <i>attenuation</i>; bone more, lung less, air almost zero).</li></ul>
<p>Reconstruction means finding all these numbers from what the detector measures.</p>`, ['lineint', 'matrix']],

siddon: ['Siddon path lengths', String.raw`
<p>To know how much of each cube a line passes through, you walk along the line and note every place it crosses a cube boundary. The distance between two consecutive crossings is the length inside one cube. This bookkeeping trick is <b>Siddon's algorithm</b> (1985). It gives exact lengths \(g_{ij}\) quickly.</p>`, ['matrix', 'lineint']],

matrix: ['System matrix', String.raw`
<p>A big table: one row per detector line \(i\), one column per voxel \(j\). The entry \(g_{ij}\) is how many centimetres line \(i\) spends inside voxel \(j\). Most entries are zero, because a line only touches a thin tube of voxels.</p>
<p>Multiplying this table by the list of voxel values answers "what does line \(i\) see?" for every line at once. That is called a <b>projection</b>. Going the other way, spreading line values back over the voxels they cross, is a <b>back-projection</b>.</p>`, ['lineint', 'backproj']],

lineint: ['Line integral', String.raw`
<p>An integral along a line is just "add up as you go". Walk along the line and, in every voxel, multiply the absorption strength \(\mu_j\) by the distance you spend there, \(g_{ij}\). The total</p>
\[\ell_i = g_{i1}\mu_1 + g_{i2}\mu_2 + \dots\]
<p>is the total "absorbing power" the line passes through. Example: 20 cm of water (\(\mu = 0.096\) cm⁻¹) gives \(\ell = 1.92\).</p>`, ['beer', 'voxel']],

beer: ['Beer–Lambert law', String.raw`
<p>Each centimetre of tissue absorbs the same <i>fraction</i> of the photons that reach it. If 1 cm lets through 90%, then 2 cm let through 90% of 90% = 81%, 3 cm 72.9%, and so on. Repeated multiplication by the same fraction is an exponential, so the surviving fraction is</p>
\[ e^{-\ell}, \qquad \ell = \text{line integral of } \mu .\]
<p>For 20 cm of water, \(e^{-1.92} \approx 0.15\): only 15% of photons get through. And because exponents add when you multiply, \(e^{-a}e^{-b} = e^{-(a+b)}\): this is why two partial paths combine into the whole line in step 2.</p>`, ['lineint', 'log']],

tof: ['Time of flight (TOF)', String.raw`
<p>The two photons fly in opposite directions at the speed of light. If the annihilation happened closer to one detector, that photon arrives first. Measuring the arrival-time difference tells you roughly <i>where on the line</i> it happened: every 100 ps of difference is 1.5 cm of offset.</p>
<p>The timing is not perfect (here 490 ps, i.e. a few cm of blur), so TOF gives a fuzzy position, modelled as a bell curve (Gaussian) along the line. Without TOF you only know the line, not the position on it.</p>`, ['ambig']],

compton: ['Compton scattering', String.raw`
<p>A photon hits an electron like a billiard ball, gives it some energy and bounces off in a new direction with less energy. The bigger the bounce angle, the more energy is lost: a 511 keV photon bounced straight back keeps only 170 keV.</p>
<p>In plastic scintillators this is the main way photons interact. The energy given to the electron is what the detector in module B records; the photon flies on to module C.</p>`, ['kn']],

kn: ['Klein–Nishina formula', String.raw`
<p>The formula from quantum electrodynamics (1929) that gives the probability of each Compton bounce angle. At 511 keV small forward deflections are most likely, but every angle is possible. The DS-MLAA model does not need it explicitly: it is absorbed into the unknown constant \(\beta\).</p>`, ['compton']],

poisson: ['Poisson counts', String.raw`
<p>Radioactive decays are random. If you expect on average \(\bar y = 100\) counts on a line, you will measure 93 one time, 108 the next. The <b>Poisson distribution</b> describes exactly this kind of counting of independent random events:</p>
\[ P(y \mid \bar y) = \frac{\bar y^{\,y}\, e^{-\bar y}}{y!} .\]
<p>Two facts are all we need: its average is \(\bar y\), and its typical spread (standard deviation) is \(\sqrt{\bar y}\). 100 expected counts fluctuate by about ±10; 10,000 by about ±100, which is relatively much smaller. More counts, less relative noise.</p>`, ['variance', 'loglik']],

log: ['Why take the logarithm', String.raw`
<p>The logarithm turns multiplication into addition: \(\ln(ab) = \ln a + \ln b\), and \(\ln e^{x} = x\). Products of many probabilities become sums, which are far easier to differentiate and to add up over millions of lines.</p>
<p>Taking the log does not move the best answer: if one choice of parameters makes the probability larger, it also makes its logarithm larger.</p>`, ['loglik']],

loglik: ['Log-likelihood and maximum likelihood', String.raw`
<p><b>Likelihood</b> asks: if the body really had these activity and attenuation values, how probable would the data we actually measured be? <b>Maximum likelihood</b> picks the values that make the measured data most probable.</p>
<p>For one line, the probability is the Poisson formula. Its logarithm is \(y\ln\bar y - \bar y - \ln y!\). The last term does not depend on the body, so it is dropped. Lines are independent, so their probabilities multiply and their logarithms add:</p>
\[ L = \sum_i \big(y_i \ln \bar y_i - \bar y_i\big).\]
<p>Sanity check: for one line, \(L\) is largest when \(\bar y = y\) (set the derivative \(y/\bar y - 1\) to zero). The best guess matches the measurement, as it should.</p>`, ['poisson', 'log', 'deriv']],

indep: ['Why the two terms add', String.raw`
<p>If two experiments are independent, the probability of seeing both results is the product of the two probabilities. Logarithms turn that product into a sum. So the log-likelihood of prompts and DS events together is simply the prompt term plus the DS term.</p>
<p>The weight \(\gamma\) then lets you trust one term more than the other. \(\gamma = 1\) is the exact joint likelihood; \(\gamma = 0\) ignores the DS events entirely.</p>`, ['loglik']],

firstorder: ['"To first order"', String.raw`
<p>Zoom in far enough on any smooth curve and it looks like a straight line. "To first order" means: for small changes, keep only the straight-line part and ignore the tiny curved corrections.</p>
<p>Example: \(e^{0.01} = 1.01005\dots \approx 1 + 0.01\). Likewise, a small change \(\delta\bar y\) changes \(\ln \bar y\) by about \(\delta\bar y / \bar y\), the <i>relative</i> change. This turns hard exponential models into simple additions.</p>`, ['deriv', 'log']],

ambig: ['Crosstalk and ambiguity', String.raw`
<p>Imagine a shop reports only its total revenue, price × number sold. If the price doubles and the number sold halves, the total is unchanged: from the total alone you cannot tell the two apart.</p>
<p>Prompts without TOF see only (activity along the line) × (attenuation factor). Raise one, lower the other, and the data look the same. Errors in activity hide in the attenuation image and vice versa: <b>crosstalk</b>. Try it in the crosstalk explorer further down the page.</p>`, ['fisher', 'tof']],

fisher: ['Fisher information, from scratch', String.raw`
<p><b>Question:</b> if a parameter changes a little, can the data tell? Compare the change in the expected count (the <i>signal</i>) with the random fluctuation of the count (the <i>noise</i>).</p>
<ol>
<li>Signal: the expected count moves from \(\bar y\) to \(\bar y + \delta\bar y\).</li>
<li>Noise: a Poisson count fluctuates by about \(\sqrt{\bar y}\).</li>
<li>Signal-to-noise ratio, squared: \(\left(\dfrac{\delta\bar y}{\sqrt{\bar y}}\right)^2 = \dfrac{(\delta\bar y)^2}{\bar y} = \bar y\left(\dfrac{\delta\bar y}{\bar y}\right)^2 .\)</li>
<li>Independent measurements add up their evidence, so sum this over all lines.</li>
</ol>
<p>That sum is the Fisher information. Example: a line with 100 expected counts that changes by 10% has a signal of 10 counts against a noise of 10 counts, a contribution of 1. A thousand such lines give 1000: the change is easily seen.</p>
<p>The squares can never be negative, so the information is zero only if <i>every</i> line's relative change is zero. That is the key to the proof in step 8.</p>`, ['score', 'variance', 'unique']],

score: ['Score', String.raw`
<p>The score is the slope of the log-likelihood with respect to a parameter: how quickly the plausibility of the data changes when you nudge the parameter. For Poisson data it is \((y/\bar y - 1)\,\partial_\theta \bar y\).</p>
<p>On average it is zero at the true value (the data are as likely to push up as down). Its typical size, measured by its variance, is the Fisher information: a big typical slope means the data strongly favour one value.</p>`, ['fisher', 'deriv']],

variance: ['Variance of a Poisson count', String.raw`
<p>Variance measures spread: the average of (measured − expected)². For Poisson counts it equals the mean, \(\mathrm{Var}(y) = \bar y\), so the typical deviation is \(\sqrt{\bar y}\).</p>
<p>This is why the Fisher formula divides by \(\bar y\): the same change of 10 counts is huge on a line expecting 20 counts and invisible on a line expecting 10,000.</p>`, ['poisson', 'fisher']],

unique: ['Locally unique', String.raw`
<p>A problem is <b>locally unique</b> if, near the solution, no other set of parameters explains the data equally well. There may be very different, far-away answers, but you cannot slide away from the solution in any direction without the data noticing.</p>
<p>Fisher information makes this precise: if every small change (every direction) has information greater than zero, every direction is noticed. Mathematically, the Fisher matrix has no zero eigenvalue ("non-singular").</p>`, ['fisher', 'proof']],

support: ['Support', String.raw`
<p>The set of voxels where the reconstruction is allowed to put non-zero values. Here it is the whole field of view, with no body outline given: the method must itself find out that the air around the patient has no activity and no attenuation.</p>`, ['unique']],

proof: ['How to read this proof', String.raw`
<p>The logic is: assume a change is invisible (\(I = 0\)) and show it must be no change at all.</p>
<ol><li>A sum of squares is zero only if each square is zero. (3² + 0² ≠ 0.)</li>
<li>So every DS line and every prompt line must see no relative change.</li>
<li>The three assumptions then remove the remaining loopholes one at a time: first the common shift \(\delta b\), then the attenuation, then the activity.</li></ol>
<p>Nothing is left, so the only invisible change is no change. That is what "locally unique" means.</p>`, ['fisher', 'unique']],

em: ['Expectation-maximization (MLEM)', String.raw`
<p>A classic way to find the maximum-likelihood activity, step by step. The idea fits in one sentence: <b>compare what you measured with what your current guess predicts, and scale each voxel by how well it agrees.</b></p>
<ol><li>Forward-project the current image to predict each event's line, \(\sum_k h_{ek}\lambda_k\).</li>
<li>For each measured event, take 1 / prediction: large where the guess predicted too little.</li>
<li>Back-project these ratios and divide by the sensitivity: this is a correction factor per voxel.</li>
<li>Multiply each voxel by its factor.</li></ol>
<p>If the guess predicts the data perfectly, every factor is 1 and nothing changes. Values stay positive, and each step never makes the likelihood worse.</p>`, ['sens', 'listmode', 'backproj']],

listmode: ['List mode', String.raw`
<p>Instead of counting events into a fixed grid of lines (a sinogram), the scanner keeps a list: one entry per detected event, with its exact line and time stamps. Sums run over events \(e\) rather than over lines \(i\). This keeps the full TOF information and suits the J-PET, which records every interaction.</p>`, ['em', 'tof']],

sens: ['Sensitivity', String.raw`
<p>How likely an annihilation in voxel \(j\) is to be detected at all, summed over all lines through it and including the attenuation on each line. A voxel deep inside the body, with lots of tissue around it, has lower sensitivity. MLEM divides by it so that such voxels are not underestimated.</p>`, ['em', 'beer']],

deriv: ['Derivative', String.raw`
<p>A derivative is a rate: how much the output changes per small change of an input. Rules used here:</p>
<ul><li>\(\dfrac{d}{dx}e^{-ax} = -a\,e^{-ax}\): an exponential's rate is proportional to itself.</li>
<li>\(\dfrac{d}{dx}\ln f = \dfrac{f'}{f}\).</li>
<li>Chain rule: if \(\bar y\) depends on \(\ell\) and \(\ell\) on \(\mu_j\), multiply the rates. Since \(\partial \ell_i/\partial\mu_j = g_{ij}\), we get \(\partial\bar y_i/\partial \mu_j = -g_{ij}\bar y_i\).</li></ul>`, ['gradient', 'firstorder']],

gradient: ['Gradient', String.raw`
<p>The list of derivatives with respect to every voxel. It points "uphill": the direction in which to change the attenuation to make the measured data most likely. A positive entry means "increase \(\mu_j\)".</p>
<p>Here each entry is a back-projection of (predicted − measured) counts: voxels on lines that received fewer counts than predicted are pushed to absorb more.</p>`, ['deriv', 'backproj', 'newton']],

backproj: ['Back-projection', String.raw`
<p>Take a number for every line and smear it back along the line, adding \(g_{ij}\) × (that number) into every voxel the line crosses. Doing this for all lines adds up, in each voxel, the evidence from every line through it. It is the transpose of projection, written \(\mathbf G^{\!\top}\).</p>`, ['matrix', 'gradient']],

curv: ['Curvature', String.raw`
<p>The gradient tells which way is uphill; the curvature (second derivative) tells how quickly the slope changes, i.e. how sharp the peak is. Near a sharp peak you take small steps; near a flat one, larger steps. Knowing both gives a much better step size than the gradient alone.</p>`, ['newton', 'gradient']],

cs: ['Cauchy–Schwarz inequality', String.raw`
<p>The square of a sum is never larger than the number of terms (or here, the total length) times the sum of squares. For example \((a+b)^2 \le 2(a^2+b^2)\), since the difference is \((a-b)^2 \ge 0\).</p>
<p>Applied here, it replaces a curvature that couples all voxels on a line by a safe, slightly larger curvature for each voxel alone. Each voxel can then be updated on its own, cheaply, without overshooting.</p>`, ['curv', 'newton']],

newton: ['Newton step', String.raw`
<p>To find the top of a hill, approximate it near where you stand by a parabola, then jump straight to the parabola's top. The jump is <b>gradient ÷ curvature</b>: steep slope means move far, sharp curve means move carefully.</p>
<p>Equation (11) is exactly this, voxel by voxel, followed by a clip so that \(\mu\) never becomes negative or unphysically large.</p>`, ['gradient', 'curv', 'cs']],

median: ['Median filter', String.raw`
<p>Replace each voxel by the median (middle value) of itself and its 26 neighbours in a 3×3×3 block. Isolated noise spikes disappear, while sharp edges, such as the boundary between lung and soft tissue, are kept better than with simple averaging.</p>`, []],
};
;
/* One small visual per mathematics step. Plain SVG, colours from theme variables. */
(() => {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const S = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const T = (txt, a, p) => { a = Object.assign({ 'font-size': 11.5, fill: 'var(--text)' }, a); a['font-size'] = Math.max(10.5, +a['font-size']); const e = S('text', a, p); e.textContent = txt; return e; };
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

/* 4. composite likelihood along the blind direction: prompts flat, γ·DS curved */
(() => {
  const F = fig(4, 200); if (!F) return;
  const gam = slider(F.ctl, 'DS weight γ', 0, 3, 0.05, 1, v => v.toFixed(2), draw);
  const ND = 6, R = 0.6, LD = e => -ND * KAPPA ** 2 * e * e / 2;
  function draw() {
    const s = F.svg; clear(s); const g = gam(), sd = g > 0 ? 1 / Math.sqrt(g * ND * KAPPA ** 2) : Infinity;
    const P = frame(s, [40, 14, 250, 150], [-R, R], [-7, 1], 'ε: activity × e^ε and every ℓ + ε', 'Φ');
    // band of equally good answers: Φ within ½ of its maximum
    const w = Math.min(R, sd);
    S('rect', { x: P.X(-w), y: 14, width: P.X(w) - P.X(-w), height: 150, fill: 'color-mix(in srgb, var(--accent) 12%, transparent)' }, s);
    S('line', { x1: P.X(0), x2: P.X(0), y1: 14, y2: 164, stroke: LIN, 'stroke-dasharray': '2 3' }, s);
    T('truth', { x: P.X(0) + 3, y: 160, fill: MUT, 'font-size': 9 }, s);
    for (const gg of [0.25, 0.5, 1, 2, 3]) if (Math.abs(gg - g) > 0.05) P.curve(e => gg * LD(e), { stroke: LIN, 'stroke-width': 1 });
    P.curve(() => 0, { stroke: RED, 'stroke-width': 2 });
    P.curve(e => g * LD(e), { stroke: GRN, 'stroke-dasharray': '5 3', 'stroke-width': 2 });
    P.curve(e => g * LD(e), { 'stroke-width': 3, opacity: 0.55 });
    const tx = 304;
    T('prompts L: flat', { x: tx, y: 30, fill: RED, 'font-weight': 600 }, s);
    T('γ·L(DS): curved', { x: tx, y: 48, fill: GRN, 'font-weight': 600 }, s);
    T('Φ = sum', { x: tx, y: 66, fill: ACC, 'font-weight': 700 }, s);
    T('shaded = answers the', { x: tx, y: 94, fill: MUT, 'font-size': 10 }, s); T('data cannot tell apart', { x: tx, y: 107, fill: MUT, 'font-size': 10 }, s);
    T(g > 0 ? 'width ±' + sd.toFixed(2) + ' ∝ 1/√γ' : 'γ = 0: the whole line', { x: tx, y: 132, fill: g > 0 ? ACC : RED, 'font-weight': 700 }, s);
    T(g === 0 ? 'plain (TOF-)MLAA' : g < 1 ? 'DS trusted less' : g === 1 ? 'exact joint likelihood' : 'DS trusted more', { x: tx, y: 150, fill: MUT, 'font-size': 10 }, s);
    T('grey: other γ values', { x: tx, y: 182, fill: MUT, 'font-size': 9 }, s);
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

/* 6. TOF shrinks crosstalk, but one constant stays */
(() => {
  const F = fig(6, 210); if (!F) return;
  const ST = [['off', Infinity], ['1200 ps', 1200], ['800 ps', 800], ['500 ps', 500], ['300 ps', 300], ['150 ps', 150], ['50 ps', 50]];
  const tof = slider(F.ctl, 'TOF resolution', 0, 6, 1, 0, v => ST[v][0], draw);
  let ds = false; const b = button(F.ctl, 'Add DS events: off', () => { ds = !ds; b.textContent = 'Add DS events: ' + (ds ? 'on' : 'off'); draw(); });
  const NL = 14, rnd = [0.9, -0.7, 0.4, 1.0, -0.9, 0.2, -0.4, 0.8, -1.0, 0.5, -0.2, 0.7, -0.6, 0.1], C0 = 0.35;
  const spread = fw => isFinite(fw) ? fw / (fw + 450) : 1;   // illustrative: per-line freedom left by TOF
  function draw() {
    const s = F.svg; clear(s); const fw = ST[tof()][1], sp = spread(fw), c = ds ? 0 : C0;
    T('possible error in each line integral ℓᵢ', { x: 20, y: 14, fill: MUT, 'font-size': 10 }, s);
    const y0 = 95, k = 50;
    S('line', { x1: 20, x2: 250, y1: y0, y2: y0, stroke: MUT }, s);
    S('line', { x1: 20, x2: 250, y1: y0 - c * k, y2: y0 - c * k, stroke: RED, 'stroke-dasharray': '5 3', 'stroke-width': 1.5 }, s);
    for (let i = 0; i < NL; i++) {
      const v = c + sp * rnd[i] * (ds ? 0.15 : 1), x = 26 + i * 16;
      S('rect', { x, y: Math.min(y0, y0 - v * k), width: 11, height: Math.abs(v * k), rx: 2, fill: ACC, opacity: 0.75 }, s);
    }
    T(ds ? 'dashed: constant c = 0, fixed by DS' : 'dashed: shared constant c', { x: 250, y: 30, 'text-anchor': 'end', fill: RED, 'font-size': 10 }, s);
    T('lines i →', { x: 250, y: y0 + 62, 'text-anchor': 'end', fill: MUT, 'font-size': 10 }, s);
    // right: error vs TOF resolution
    const P = frame(s, [298, 18, 130, 130], [0, 6], [0, 1.4], 'better TOF →', 'error');
    P.curve(t => spread(ST[Math.round(t)][1]), { stroke: ACC }, 6);
    P.curve(() => c, { stroke: RED, 'stroke-dasharray': '5 3' }, 6);
    S('circle', { cx: P.X(tof()), cy: P.Y(sp), r: 4, fill: ACC }, s);
    T('crosstalk', { x: 428, y: 40, 'text-anchor': 'end', fill: ACC, 'font-size': 10 }, s);
    T('floor = c', { x: 302, y: P.Y(c) + 14, 'text-anchor': 'start', fill: RED, 'font-size': 10 }, s);
    T(ds ? 'With DS events every line integral is pinned, constant included.' : fw === Infinity ? 'No TOF: every line has its own free error (crosstalk).' : 'TOF: line errors shrink toward one shared constant, never below it.', { x: 20, y: 200, fill: 'var(--text)', 'font-size': 10.5, 'font-weight': 600 }, s);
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
  box(s, 160, 14, 120, 40, 'MLEM (9)', ACC, '→ λ'); box(s, 160, 120, 120, 40, 'one back-projection', ACC, 'num. + denom.');
  box(s, 318, 120, 114, 40, 'step (11) ×4', ACC, '→ μ'); box(s, 318, 14, 114, 40, 'β, median filter', MUT, 'next iteration');
  arrow(s, 118, 34, 158, 34); arrow(s, 63, 54, 190, 118); arrow(s, 118, 140, 158, 140); arrow(s, 280, 140, 316, 140); arrow(s, 375, 120, 375, 56); arrow(s, 318, 34, 282, 34);
  T('same matrix G for both: no extra projections', { x: 220, y: 188, 'text-anchor': 'middle', fill: MUT, 'font-size': 10 }, s);
})();
})();
;
/* DS-MLAA interactive paper: hero figure, crosstalk explorer, result charts, γ slider, BibTeX. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const S = (tag, at, par) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (par) par.appendChild(e); return e; };
const T = (txt, at, par) => { const e = S('text', at, par); e.textContent = txt; return e; };
const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); };
const say = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('show'), 2200); };
const press = (btns, on) => btns.forEach(b => b.setAttribute('aria-pressed', b === on));

const METHODS = ['MLAA', 'DS-MLAA', 'TOF-MLAA', 'DS-TOF-MLAA'];
const MCOL = ['#8a8a8a', '#2b7bba', '#f28e2b', '#d62728'];
const KAPPA = 1.47;

/* ---------- nav progress, active link, reveal, authors ---------- */
(() => {
  const bar = $('#progress'), links = $$('nav ul a');
  const f = () => {
    const h = document.documentElement.scrollHeight - innerHeight; bar.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%';
    let cur = ''; $$('section[id]').forEach(s => { if (s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id; });
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + cur));
  };
  addEventListener('scroll', f, { passive: true }); f();
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.06 });
  $$('section > .wrap').forEach(w => { w.classList.add('reveal'); io.observe(w); });
  const btn = $('#authBtn');
  btn.onclick = () => { const o = $('#authMore').hidden; $('#authMore').hidden = !o; $('#authDots').hidden = o; btn.textContent = o ? 'show fewer' : 'show all 34'; btn.setAttribute('aria-expanded', o); };
})();

/* ---------- mathematics: KaTeX + open/close all steps ---------- */
(() => {
  const sec = $('#math');
  if (window.renderMathInElement) renderMathInElement(sec, { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
  // click-to-explain popups
  const dlg = $('#xpDlg'), KX = { delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }], throwOnError: false };
  const show = k => {
    const e = (window.XP || {})[k]; if (!e) return;
    $('#xpH').textContent = e[0]; $('#xpB').innerHTML = e[1];
    const rel = e[2].filter(r => XP[r]);
    $('#xpRel').innerHTML = rel.length ? 'Related: ' + rel.map(r => `<button type="button" class="xp" data-x="${r}">${XP[r][0]}</button>`).join(' · ') : '';
    if (window.renderMathInElement) renderMathInElement(dlg, KX);
    if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
  };
  document.addEventListener('click', ev => { const b = ev.target.closest('.xp'); if (b) { ev.preventDefault(); show(b.dataset.x); } });
  dlg.querySelector('.xpclose').onclick = () => dlg.close();
  dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
  const btn = $('#mathAll'), steps = $$('#math details');
  btn.onclick = () => { const open = steps.some(d => !d.open); steps.forEach(d => d.open = open); btn.textContent = open ? 'close all steps' : 'open all steps'; };
})();

/* ---------- hero: Fig. 1(a) as SVG ---------- */
(() => {
  const g = $('#heroSvg'), R = 38;
  for (let i = 0; i < 24; i++) S('rect', { x: R - 2, y: -3.2, width: 4, height: 6.4, rx: 0.6, transform: `rotate(${i * 15})`, fill: 'var(--muted)', opacity: 0.35 }, g);
  S('circle', { cx: 0, cy: 0, r: 15, fill: 'var(--accent)', opacity: 0.12, stroke: 'var(--accent)', 'stroke-opacity': 0.4, 'stroke-dasharray': '1.5 1.5' }, g);
  const pt = d => [R * Math.cos(d * Math.PI / 180), -R * Math.sin(d * Math.PI / 180)];
  const A = pt(220), B = pt(40), C = pt(255), src = [A[0] + (B[0] - A[0]) * 0.42, A[1] + (B[1] - A[1]) * 0.42];
  S('line', { x1: A[0], y1: A[1], x2: B[0], y2: B[1], stroke: '#d62728', 'stroke-width': 1.1 }, g);
  S('line', { x1: B[0], y1: B[1], x2: C[0], y2: C[1], stroke: '#2ca02c', 'stroke-width': 1.1, 'stroke-dasharray': '2.5 1.2' }, g);
  S('circle', { cx: src[0], cy: src[1], r: 1.6, fill: '#f2b705' }, g);
  [[A, 'A'], [B, 'B'], [C, 'C']].forEach(([p, n]) => { S('circle', { cx: p[0], cy: p[1], r: 1.3, fill: 'var(--text)' }, g); T(n, { x: p[0] * 1.13, y: p[1] * 1.13 + 1.5, 'text-anchor': 'middle', 'font-size': 4.5, 'font-weight': 700, fill: 'var(--text)' }, g); });
})();

/* ---------- crosstalk explorer (one line, Eqs. 6–12) ---------- */
(() => {
  const N = 41, X = Array.from({ length: N }, (_, i) => -20 + i), body = x => Math.abs(x) <= 15;
  const lam = (x, sh = 0) => body(x) ? 0.3 + Math.exp(-((x - sh + 3) ** 2) / 32) : 0; // background + hot spot moved by sh
  const sv = $('#xtSvg'), eps = $('#xEps'), dl = $('#xDl'), sh = $('#xSh');
  const W = 440, H = 230, L = 34, Rm = 10, top = 14, mid = 110, bot = 205;
  const px = x => L + (x + 20) / 40 * (W - L - Rm);
  const pct = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%';
  const flag = (el, v) => { const seen = Math.abs(v) > 0.005; el.textContent = seen ? 'changes: the data can see this' : 'no change: invisible to this data'; el.className = seen ? 'seen' : 'same'; return seen; };
  function draw() {
    const e = +eps.value, d = +dl.value, s = +sh.value;
    $('#xEpsV').textContent = e.toFixed(2); $('#xDlV').textContent = d.toFixed(2); $('#xShV').textContent = (s > 0 ? '+' : '') + s + ' cm';
    const sum = a => a.reduce((p, c) => p + c, 0), att = Math.exp(-d);
    const l0 = X.map(x => lam(x)), moved = X.map(x => lam(x, s)), norm = sum(l0) / sum(moved); // moving keeps the total activity
    const l1 = moved.map(v => Math.exp(e) * v * norm);
    const rNo = sum(l1) / sum(l0) * att - 1;
    const tof0 = l0, tof1 = l1.map(v => v * att);
    const tofDiff = Math.sqrt(sum(tof1.map((v, i) => (v - tof0[i]) ** 2)) / sum(tof0.map(v => v * v)));
    const rDs = Math.exp(-KAPPA * d) - 1;
    clear(sv);
    S('rect', { x: px(-15), y: top, width: px(15) - px(-15), height: bot - top, fill: 'var(--accent)', opacity: 0.08 }, sv);
    T('body', { x: px(0), y: top + 10, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, sv);
    const ymax = 2.2, py = v => mid - v / ymax * (mid - top - 14);
    const path = a => a.map((v, i) => (i ? 'L' : 'M') + px(X[i]).toFixed(1) + ',' + py(v).toFixed(1)).join('');
    S('path', { d: path(l0), fill: 'none', stroke: 'var(--text)', 'stroke-width': 1.6 }, sv);
    S('path', { d: path(l1), fill: 'none', stroke: '#d62728', 'stroke-width': 1.6, 'stroke-dasharray': '4 3' }, sv);
    T('activity λ', { x: L - 4, y: top + 22, 'text-anchor': 'end', 'font-size': 9, fill: 'var(--muted)', transform: `rotate(-90 ${L - 22} ${top + 40})` }, sv);
    const bmax = Math.max(...tof0, ...tof1) || 1, bh = bot - mid - 14, bw = (px(1) - px(0)) / 2 - 0.5;
    X.forEach((x, i) => {
      S('rect', { x: px(x) - bw, y: bot - tof0[i] / bmax * bh, width: bw, height: tof0[i] / bmax * bh, fill: 'var(--muted)', opacity: 0.55 }, sv);
      S('rect', { x: px(x), y: bot - tof1[i] / bmax * bh, width: bw, height: tof1[i] / bmax * bh, fill: '#d62728', opacity: 0.7 }, sv);
    });
    S('line', { x1: L, x2: W - Rm, y1: bot, y2: bot, stroke: 'var(--line)' }, sv);
    T('TOF prompts', { x: L + 2, y: mid + 8, 'font-size': 9, fill: 'var(--muted)' }, sv);
    T('position along the line (cm)', { x: px(0), y: H - 4, 'text-anchor': 'middle', 'font-size': 9, fill: 'var(--muted)' }, sv);
    $('#xP').textContent = pct(rNo); $('#xT').textContent = (tofDiff * 100).toFixed(1) + '% profile change'; $('#xD').textContent = pct(rDs);
    const a = flag($('#xPv'), rNo), b = flag($('#xTv'), tofDiff), c = flag($('#xDv'), rDs);
    $('#xNote').textContent = !a && !b && !c ? 'Nothing changed.'
      : !a && b && c ? 'Crosstalk: prompts without TOF cannot tell this change from the truth. TOF or the DS events can.'
      : !a && !b && c ? 'The constant TOF cannot fix: activity scaled by e^ε and every line integral raised by ε. Only the DS events see it, because they do not depend on the activity.'
      : 'This change is visible to the prompts, so plain MLAA can already detect it.';
    $('#xNote').className = 'note' + (!a && c ? ' bad' : '');
  }
  [eps, dl, sh].forEach(i => i.addEventListener('input', draw));
  $$('#xtPre button').forEach(b => b.onclick = () => { const [e, d, s] = b.dataset.p.split(',').map(Number); eps.value = e; dl.value = d; sh.value = s; draw(); });
  draw();
})();

/* ---------- Table III explorer ---------- */
(() => {
  const DATA = [ // [λ NRMSE %, CoV %, μ RMSE cm⁻¹, μ scale] per method
    [[82.8, 63.1, 0.079, 0.16], [52.0, 19.4, 0.022, 0.85], [30.5, 17.5, 0.066, 0.29], [27.9, 16.6, 0.019, 0.85]],
    [[84.1, 35.9, 0.086, 0.09], [44.4, 15.5, 0.030, 0.78], [41.4, 15.6, 0.059, 0.38], [32.2, 16.9, 0.028, 0.79]]];
  const MET = [['Activity NRMSE (%)', 1, 100], ['CoV (%)', 1, 70], ['μ RMSE (cm⁻¹)', 3, 0.1], ['μ scale (truth = 1)', 2, 1.1]];
  const st = { ph: 0, m: 2 }, sv = $('#resSvg'), mseg = $('#mSeg');
  MET.forEach(([n], i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (i === st.m ? ' on' : ''); b.textContent = n; b.onclick = () => { st.m = i; $$('#mSeg .chip').forEach(x => x.classList.toggle('on', x === b)); draw(); }; mseg.appendChild(b); });
  $$('#phSeg button').forEach(b => b.onclick = () => { st.ph = +b.dataset.ph; press($$('#phSeg button'), b); draw(); });
  function draw() {
    clear(sv); const [name, dp, max] = MET[st.m], vals = DATA[st.ph].map(r => r[st.m]);
    const L = 104, R = 400, y0 = 18, h = 40, x = v => L + v / max * (R - L);
    const best = st.m === 3 ? vals.indexOf(vals.reduce((a, v) => Math.abs(v - 1) < Math.abs(a - 1) ? v : a)) : vals.indexOf(Math.min(...vals));
    vals.forEach((v, i) => {
      const y = y0 + i * h;
      T(METHODS[i], { x: L - 8, y: y + 19, 'text-anchor': 'end', 'font-size': 12, 'font-weight': i === best ? 700 : 400, fill: 'var(--text)' }, sv);
      S('rect', { x: L, y: y + 6, width: Math.max(1, x(v) - L), height: 20, rx: 3, fill: MCOL[i], opacity: i === best ? 1 : 0.7 }, sv);
      T(v.toFixed(dp), { x: x(v) + 6, y: y + 20, class: 'bar-v' }, sv);
    });
    if (st.m === 3) { S('line', { x1: x(1), x2: x(1), y1: 10, y2: y0 + 4 * h, stroke: 'var(--text)', 'stroke-dasharray': '3 3' }, sv); T('truth', { x: x(1), y: y0 + 4 * h + 12, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, sv); }
    T(name + (st.ph ? ' · ICRP 110' : ' · HCP'), { x: L, y: 220, 'font-size': 10, fill: 'var(--muted)' }, sv);
  }
  draw();
})();

/* ---------- initialization ranges (Fig. 4, ICRP 110, 100 iterations) ---------- */
(() => {
  const sv = $('#initSvg'), R = [[0.28, 1.35], [0.79, 0.80], [0.48, 1.39], [0.79, 0.80]];
  const L = 104, Rx = 345, x = v => L + v / 1.5 * (Rx - L), y0 = 18, h = 40;
  [0, 0.5, 1, 1.5].forEach(v => { S('line', { x1: x(v), x2: x(v), y1: 10, y2: y0 + 4 * h, stroke: 'var(--line)', 'stroke-dasharray': v === 1 ? '' : '2 3' }, sv); T(v.toFixed(1), { x: x(v), y: y0 + 4 * h + 12, 'text-anchor': 'middle', 'font-size': 10, fill: 'var(--muted)' }, sv); });
  R.forEach(([a, b], i) => {
    const y = y0 + i * h + 16;
    T(METHODS[i], { x: L - 8, y: y + 4, 'text-anchor': 'end', 'font-size': 12, fill: 'var(--text)' }, sv);
    S('line', { x1: x(a), x2: x(b), y1: y, y2: y, stroke: MCOL[i], 'stroke-width': 8, 'stroke-linecap': 'round' }, sv);
    T(a === b ? a.toFixed(2) : `${a.toFixed(2)}–${b.toFixed(2)}`, { x: x(b) + 10, y: y + 4, class: 'bar-v' }, sv);
  });
  T('attenuation scale after 100 iterations', { x: L, y: 224, 'font-size': 10, fill: 'var(--muted)' }, sv);
})();

/* ---------- γ slider (Section IV-G) ---------- */
(() => {
  const G = [
    ['0', '0.079–0.086', 'μ RMSE (cm⁻¹): plain MLAA, no DS term'],
    ['0.1', '↓', 'errors start to fall as soon as γ > 0'],
    ['1', '0.044–0.045', 'μ RMSE (cm⁻¹), already at γ = 1'],
    ['5–25', '0.022–0.030', 'μ RMSE (cm⁻¹): broad optimum, used in the paper'],
    ['100', '↑', 'above γ ≈ 25 both errors rise again'],
    ['→ ∞', '0.036–0.037', 'μ RMSE (cm⁻¹): attenuation from the noisier DS events alone']];
  const i = $('#gIn'), f = () => { const [g, n, t] = G[+i.value]; $('#gV').textContent = g; $('#gNum').textContent = n; $('#gTxt').textContent = t + ' (no TOF, both phantoms)'; };
  i.addEventListener('input', f); f();
})();

/* ---------- BibTeX ---------- */
const bib = `@misc{tiwari2026dsmlaa,
  title         = {{DS-MLAA}: Resolving Crosstalk and Scale Ambiguity in Joint Activity-Attenuation {PET} Reconstruction},
  author        = {Tiwari, Satyam and Sharma, Sushil and Czerwi{\\'n}ski, Eryk and others and Moskal, Pawe{\\l}},
  year          = {2026},
  eprint        = {2612.10156},
  archivePrefix = {arXiv},
  primaryClass  = {physics.med-ph},
  doi           = {10.48550/arXiv.2612.10156},
  note          = {Submitted to IEEE Transactions on Medical Imaging}
}`;
$('#bib').textContent = bib;
$('#bibCopy').onclick = async () => { try { await navigator.clipboard.writeText(bib); say('BibTeX copied'); } catch (e) { say('Could not copy'); } };
})();
;
/* Theme button + panel (light/dark + intensity). Also used by papers/*.html; calls window.__applyTheme if defined. */
(()=>{const R=document.documentElement,$=q=>document.querySelector(q),bt=$('#tbtn'),pn=$('#tpanel'),rg=$('#tk'),ov=$('#tkv');
function save(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function sync(){const m=R.dataset.theme,k=parseInt(R.style.getPropertyValue('--k'))||0;rg.value=k;ov.textContent=k+'%';
 pn.querySelectorAll('.seg button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.m===m));
 $('#tlo').textContent=m==='dark'?'soft dim':'warm paper';$('#thi').textContent=m==='dark'?'pure black':'bright white';
 bt.innerHTML=m==='dark'?'&#9790;':'&#9728;';window.__applyTheme&&window.__applyTheme()}
bt.onclick=e=>{e.stopPropagation();const o=pn.classList.toggle('open');bt.setAttribute('aria-expanded',o)};
document.addEventListener('click',e=>{if(!pn.contains(e.target)&&e.target!==bt){pn.classList.remove('open');bt.setAttribute('aria-expanded',false)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')pn.classList.remove('open')});
pn.querySelectorAll('.seg button').forEach(x=>x.onclick=()=>{R.dataset.theme=x.dataset.m;save('theme',x.dataset.m);sync()});
rg.oninput=()=>{R.style.setProperty('--k',rg.value+'%');save('themeK',rg.value);sync()};
const t=document.createElement('button');t.id='theme';t.hidden=true;t.onclick=()=>{R.dataset.theme=R.dataset.theme==='dark'?'light':'dark';save('theme',R.dataset.theme);sync()};document.body.appendChild(t);
sync()})();
;
