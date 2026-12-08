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
