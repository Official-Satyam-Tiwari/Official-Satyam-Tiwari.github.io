/* DS-LOR physics + reconstruction engine.
   A JavaScript port of the 2D Monte Carlo model and reconstruction pipeline of
   S. Tiwari et al., "A proof-of-concept simulation study of detector-scattered coincidences
   for attenuation map estimation in plastic scintillator PET" (arXiv:2612.04326).
   Runs in a Web Worker (worker.js) or, as a fallback, on the main thread. */
(function (G) {
  'use strict';
  const R_IN = 36.95, TH = 2.4, R_OUT = R_IN + TH, R_READ = R_IN + TH / 2, NSTRIP = 312;
  const DPHI = 2 * Math.PI / NSTRIP, PI = Math.PI, TAU = 2 * Math.PI;

  /* NIST XCOM mass attenuation coefficients (cm^2/g), log-log interpolated, as in the paper's code */
  const E_N = [100, 150, 200, 300, 400, 500, 600, 800, 1000];
  const MU_W = [0.1707, 0.1505, 0.1370, 0.1186, 0.1061, 0.09687, 0.08956, 0.07865, 0.07072];
  const MU_PVT = [0.1635, 0.1458, 0.1331, 0.1155, 0.1034, 0.09443, 0.08732, 0.07668, 0.06894];
  const lE = E_N.map(Math.log), lW = MU_W.map(Math.log), lP = MU_PVT.map(Math.log);
  function interp(x, xs, ys) {
    if (x <= xs[0]) return ys[0];
    for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
    return ys[ys.length - 1];
  }
  const muWater = E => Math.exp(interp(Math.log(E), lE, lW));            // cm^-1 (rho = 1)
  const MUW511 = muWater(511);
  const nistRatio = E => muWater(E) / MUW511;                            // R(E) = mu(E)/mu(511)
  const muScint = E => 1.023 * Math.exp(interp(Math.log(E), lE, lP));   // EJ-230, cm^-1
  const MU511 = muScint(511);
  const ePrime = th => 511 / (2 - Math.cos(th));
  const knPdf = th => { const P = 1 / (2 - Math.cos(th)), s = Math.sin(th); return 0.5 * P * P * (P + 1 / P - s * s); };

  /* E'-indexed lookup tables over theta (fast path for the Monte Carlo loop) */
  const NT_LUT = 4096, LUT_E = new Float64Array(NT_LUT + 1), LUT_MU = new Float64Array(NT_LUT + 1), LUT_R = new Float64Array(NT_LUT + 1);
  for (let i = 0; i <= NT_LUT; i++) { const th = PI * i / NT_LUT, E = ePrime(th); LUT_E[i] = E; LUT_MU[i] = muScint(E); LUT_R[i] = nistRatio(E); }

  function sampleKN(rnd) {
    for (;;) { const t = rnd() * PI; if (rnd() < knPdf(t)) return t; }
  }

  /* chord length of segment p1->p2 inside circle (cx,cy,r) */
  function segLen(p1x, p1y, p2x, p2y, cx, cy, r) {
    let vx = p2x - p1x, vy = p2y - p1y; const d = Math.hypot(vx, vy) || 1e-9; vx /= d; vy /= d;
    const lx = p1x - cx, ly = p1y - cy, b = lx * vx + ly * vy, c = lx * lx + ly * ly - r * r, disc = b * b - c;
    if (disc < 0) return 0;
    const sq = Math.sqrt(disc), t1 = -b - sq, t2 = -b + sq;
    return Math.max(0, Math.min(d, t2) - Math.max(0, t1));
  }
  function lineIntegral(p1x, p1y, p2x, p2y, ph, scale) {
    let s = 0;
    for (let i = 0; i < ph.length; i++) { const c = ph[i]; s += segLen(p1x, p1y, p2x, p2y, c.x, c.y, c.r) * c.mu; }
    return s * scale;
  }
  const snapAngle = (x, y) => Math.round(Math.atan2(y, x) / DPHI) * DPHI;

  /* sinogram coordinates of a line through (x1,y1),(x2,y2), phi in [0,pi) */
  function lorToSino(x1, y1, x2, y2) {
    let phi = Math.atan2(y2 - y1, x2 - x1) + PI / 2, s = x1 * Math.cos(phi) + y1 * Math.sin(phi);
    if (phi >= PI) { phi -= PI; s = -s; }
    if (phi < 0) { phi += PI; s = -s; }
    return [s, phi];
  }

  const PAPER_MUS = [0.06, 0.08, 0.10, 0.12];
  const INSERTS = [
    { x: 15, y: 15, r: 8, name: 'Adipose', act: 2.0 },
    { x: -15, y: 15, r: 8, name: 'Soft tissue', act: 0.5 },
    { x: -15, y: -15, r: 8, name: 'Water/muscle', act: 1.0 },
    { x: 15, y: -15, r: 8, name: 'Spongy bone', act: 4.0 }
  ];
  const DISTS = {
    gaussian_center: { label: 'Centered Gaussian', short: 'Centered Gaussian' },
    uniform_disk: { label: 'Uniform disc', short: 'Uniform disc' },
    gaussian_offset: { label: 'Off-center Gaussian', short: 'Off-center Gaussian' },
    phantom_sources: { label: 'Internal sources', short: 'Internal sources' }
  };
  function makePhantom(mus) { return INSERTS.map((c, i) => ({ x: c.x, y: c.y, r: c.r, mu: mus[i], name: c.name, act: c.act })); }

  function gauss(rnd) { let u = 0; while (u === 0) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * rnd()); }
  function sampleSource(dist, rnd, out, ph) {
    if (dist === 'gaussian_center' || dist === 'gaussian_offset') {
      const cx = dist === 'gaussian_center' ? 0 : 10; out[0] = cx + 8 * gauss(rnd); out[1] = 8 * gauss(rnd);
    } else if (dist === 'uniform_disk') {
      const r = 8 * Math.sqrt(rnd()), a = TAU * rnd(); out[0] = -10 + r * Math.cos(a); out[1] = r * Math.sin(a);
    } else { // activity inside the inserts: weights = concentration x area
      const P = ph || INSERTS.map(c => ({ x: c.x, y: c.y, r: c.r, act: c.act }));
      let tot = 0; for (const c of P) tot += Math.max(0, c.act) * c.r * c.r;
      if (!(tot > 0)) { out[0] = out[1] = 1e3; return; }
      let u = rnd() * tot, i = 0; while (i < P.length - 1 && u > Math.max(0, P[i].act) * P[i].r * P[i].r) { u -= Math.max(0, P[i].act) * P[i].r * P[i].r; i++; }
      const c = P[i], r = c.r * Math.sqrt(rnd()), a = TAU * rnd(); out[0] = c.x + r * Math.cos(a); out[1] = c.y + r * Math.sin(a);
    }
  }
  /* analytic activity density (for display) */
  function activityAt(dist, x, y, ph) {
    if (dist === 'gaussian_center') return Math.exp(-(x * x + y * y) / 128);
    if (dist === 'gaussian_offset') return Math.exp(-((x - 10) ** 2 + y * y) / 128);
    if (dist === 'uniform_disk') return ((x + 10) ** 2 + y * y <= 64) ? 1 : 0;
    const P = ph || INSERTS, mx = Math.max(1e-9, ...P.map(c => c.act)); let a = 0;
    for (const c of P) if ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r) a += c.act / mx;
    return Math.min(1, a);
  }

  /* Follow one 511 keV photon from (sx,sy) along phi. Sequential Bernoulli trials are equivalent to the
     paper's single rejection test on the product P_total = exp(-sum mu L) P_B P_esc P_C.
     Returns 0 (rejected), 1 (accepted in the blank scan only: phantom off on B->C) or 2 (accepted).
     out = [Bx, By, Cx, Cy, Rratio] with B and C snapped to strip centres at mid-depth. */
  function photon(sx, sy, phi, ph, rnd, out) {
    const ux = Math.cos(phi), uy = Math.sin(phi);
    const b = sx * ux + sy * uy, s2 = sx * sx + sy * sy;
    const dIn = b * b - (s2 - R_IN * R_IN); if (dIn < 0) return 0;
    const tIn = -b + Math.sqrt(dIn), tOut = -b + Math.sqrt(b * b - (s2 - R_OUT * R_OUT));
    const LX = tOut - tIn, PX = 1 - Math.exp(-MU511 * LX);
    if (rnd() >= PX) return 0;                                                   // interaction in B
    if (rnd() >= Math.exp(-lineIntegral(sx, sy, sx + tIn * ux, sy + tIn * uy, ph, 1))) return 0;  // source -> B
    const dX = -Math.log(1 - rnd() * PX) / MU511;
    const Xx = sx + (tIn + dX) * ux, Xy = sy + (tIn + dX) * uy;
    const th = sampleKN(rnd), phi2 = phi + (rnd() < 0.5 ? -th : th);
    const vx = Math.cos(phi2), vy = Math.sin(phi2);
    const li = Math.min(NT_LUT, Math.round(th / PI * NT_LUT)), muE = LUT_MU[li], Rr = LUT_R[li];
    const b2 = Xx * vx + Xy * vy, x2 = Xx * Xx + Xy * Xy, d2 = b2 * b2 - (x2 - R_IN * R_IN);
    if (d2 <= 0) return 0;
    const sq = Math.sqrt(d2), tEn = -b2 - sq, tEx = -b2 + sq;
    if (tEn <= 0) return 0;                                                      // must re-cross the bore
    const tFar = -b2 + Math.sqrt(b2 * b2 - (x2 - R_OUT * R_OUT));
    if (rnd() >= Math.exp(-muE * tEn)) return 0;                                 // escape from B
    const LY = tFar - tEx, PY = 1 - Math.exp(-muE * LY);
    if (rnd() >= PY) return 0;                                                   // interaction in C
    const dY = -Math.log(1 - rnd() * PY) / muE;
    const Yx = Xx + (tEx + dY) * vx, Yy = Xy + (tEx + dY) * vy;
    const aB = snapAngle(Xx, Xy), aC = snapAngle(Yx, Yy);
    out[0] = R_READ * Math.cos(aB); out[1] = R_READ * Math.sin(aB); out[2] = R_READ * Math.cos(aC); out[3] = R_READ * Math.sin(aC); out[4] = Rr; out[5] = LUT_E[li];
    const wBC = Math.exp(-lineIntegral(Xx + tEn * vx, Xy + tEn * vy, Xx + tEx * vx, Xy + tEx * vy, ph, Rr));
    return rnd() < wBC ? 2 : 1;                                                  // B -> C through the patient
  }

  /* Deterministic quantities of Eq. (1) for one geometry (used by the "anatomy" explorer).
     B at mid-depth of the strip hit along phi; returns every factor and the path end points. */
  function explain(sx, sy, phi, th, side, ph) {
    const ux = Math.cos(phi), uy = Math.sin(phi), b = sx * ux + sy * uy, s2 = sx * sx + sy * sy;
    const r = { ok: false };
    const dIn = b * b - (s2 - R_IN * R_IN); if (dIn < 0) return r;
    const tIn = -b + Math.sqrt(dIn), tOut = -b + Math.sqrt(b * b - (s2 - R_OUT * R_OUT)), LX = tOut - tIn;
    const tB = tIn + LX / 2, Bx = sx + tB * ux, By = sy + tB * uy;
    const Ein = [sx + tIn * ux, sy + tIn * uy];
    // partner photon A
    const ba = -b, dA = ba * ba - (s2 - R_IN * R_IN), tA = -ba + Math.sqrt(dA);
    r.A = [sx - tA * ux, sy - tA * uy];
    r.S = [sx, sy]; r.B = [Bx, By]; r.Bin = Ein;
    r.PB = 1 - Math.exp(-MU511 * LX);
    r.LSB = lineIntegral(sx, sy, Ein[0], Ein[1], ph, 1); r.wSB = Math.exp(-r.LSB);
    const E = ePrime(th), muE = muScint(E), Rr = nistRatio(E);
    r.E = E; r.R = Rr; r.th = th;
    const phi2 = phi + side * th, vx = Math.cos(phi2), vy = Math.sin(phi2);
    r.v = [vx, vy];
    const b2 = Bx * vx + By * vy, x2 = Bx * Bx + By * By, d2 = b2 * b2 - (x2 - R_IN * R_IN);
    if (d2 <= 0 || -b2 - Math.sqrt(d2) <= 0) {   // goes outward: escapes the ring
      const tf = -b2 + Math.sqrt(b2 * b2 - (x2 - R_OUT * R_OUT));
      r.escape = [Bx + (tf + 6) * vx, By + (tf + 6) * vy]; return r;
    }
    const sq = Math.sqrt(d2), tEn = -b2 - sq, tEx = -b2 + sq, tFar = -b2 + Math.sqrt(b2 * b2 - (x2 - R_OUT * R_OUT));
    const LY = tFar - tEx, tC = tEx + LY / 2;
    r.C = [Bx + tC * vx, By + tC * vy]; r.Cen = [Bx + tEn * vx, By + tEn * vy]; r.Cex = [Bx + tEx * vx, By + tEx * vy];
    r.Pesc = Math.exp(-muE * tEn); r.PC = 1 - Math.exp(-muE * LY);
    r.LBC511 = lineIntegral(r.Cen[0], r.Cen[1], r.Cex[0], r.Cex[1], ph, 1);
    r.LBC = r.LBC511 * Rr; r.wBC = Math.exp(-r.LBC);
    r.total = r.wSB * r.wBC * r.PB * r.Pesc * r.PC;
    const aB = snapAngle(Bx, By), aC = snapAngle(r.C[0], r.C[1]);
    const sp = lorToSino(R_READ * Math.cos(aB), R_READ * Math.sin(aB), R_READ * Math.cos(aC), R_READ * Math.sin(aC));
    r.s = sp[0]; r.phiS = sp[1]; r.ok = true;
    // per-insert chord lengths on B->C (for highlighting)
    r.chords = ph.map(c => segLen(r.Cen[0], r.Cen[1], r.Cex[0], r.Cex[1], c.x, c.y, c.r));
    return r;
  }

  /* ---------- reconstruction helpers ---------- */
  function gaussKernel(sig) {
    const rad = Math.max(1, Math.round(4 * sig)), k = new Float64Array(2 * rad + 1); let s = 0;
    for (let i = -rad; i <= rad; i++) { k[i + rad] = Math.exp(-0.5 * i * i / (sig * sig)); s += k[i + rad]; }
    for (let i = 0; i < k.length; i++) k[i] /= s; return { k, rad };
  }
  const reflect = (i, n) => { for (;;) { if (i < 0) i = -i - 1; else if (i >= n) i = 2 * n - i - 1; else return i; } };
  /* separable Gaussian, scipy 'reflect' boundary; a is [nt][ns] row-major (row = phi bin) */
  function smooth2(a, ns, nt, sig) {
    const { k, rad } = gaussKernel(sig), tmp = new Float64Array(a.length), out = new Float64Array(a.length);
    for (let t = 0; t < nt; t++) for (let s = 0; s < ns; s++) {
      let v = 0; for (let j = -rad; j <= rad; j++) v += k[j + rad] * a[t * ns + reflect(s + j, ns)]; tmp[t * ns + s] = v;
    }
    for (let t = 0; t < nt; t++) for (let s = 0; s < ns; s++) {
      let v = 0; for (let j = -rad; j <= rad; j++) v += k[j + rad] * tmp[reflect(t + j, nt) * ns + s]; out[t * ns + s] = v;
    }
    return out;
  }
  function percentile(a, q) {
    const s = Float64Array.from(a).sort(), pos = (s.length - 1) * q / 100, lo = Math.floor(pos), hi = Math.ceil(pos);
    return s[lo] + (s[hi] - s[lo]) * (pos - lo);
  }
  function fft(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (inv ? 2 : -2) * PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const ar = re[i + j], ai = im[i + j], br = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, bi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
          re[i + j] = ar + br; im[i + j] = ai + bi; re[i + j + len / 2] = ar - br; im[i + j + len / 2] = ai - bi;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  /* skimage-style Hann-windowed ramp filter of length P */
  function hannRamp(P) {
    const re = new Float64Array(P), im = new Float64Array(P);
    re[0] = 0.25; for (let i = 1; i < P; i += 2) { const n = i <= P / 2 ? i : P - i; re[i] = -1 / Math.pow(PI * n, 2); }
    fft(re, im, false);
    const f = new Float64Array(P);
    for (let i = 0; i < P; i++) {
      const sh = (i + P / 2) % P;                          // fftshift(np.hanning(P))
      const hann = 0.5 - 0.5 * Math.cos(2 * PI * sh / (P - 1));
      f[i] = 2 * re[i] * hann;
    }
    return f;
  }

  class Engine {
    constructor() { this.NS = 200; this.NT = 200; this.ds = 2 * R_IN / this.NS; this.ramp = hannRamp(512); this.rnd = Math.random; this.reset(); }
    reset(p) {
      this.p = p || { dist: 'gaussian_center', mus: PAPER_MUS.slice() };
      this.ph = this.p.circles ? this.p.circles.map(c => ({ x: c.x, y: c.y, r: c.r, mu: c.mu, act: c.act, name: c.name })) : makePhantom(this.p.mus);
      this.sino = new Float64Array(this.NS * this.NT); this.blank = new Float64Array(this.NS * this.NT);
      this.done = 0; this.acc = 0; this.accBlank = 0; this.sumR = 0;
      this.eHist = new Float64Array(70);   // E' 170-520 keV, 5 keV bins
    }
    bin(arr, o) {
      const sp = lorToSino(o[0], o[1], o[2], o[3]);
      const si = Math.floor((sp[0] + R_IN) / this.ds), ti = Math.floor(sp[1] / PI * this.NT);
      if (si < 0 || si >= this.NS || ti < 0 || ti >= this.NT) return false;
      arr[ti * this.NS + si]++; return true;
    }
    run(n) {
      const rnd = this.rnd, ph = this.ph, dist = this.p.dist, src = [0, 0], o = new Float64Array(6);
      for (let i = 0; i < n; i++) {
        sampleSource(dist, rnd, src, ph);
        if (src[0] * src[0] + src[1] * src[1] >= R_IN * R_IN) continue;
        const phi = TAU * rnd();
        for (let k = 0; k < 2; k++) {
          const res = photon(src[0], src[1], k ? phi + PI : phi, ph, rnd, o);
          if (!res) continue;
          this.bin(this.blank, o); this.accBlank++;
          if (res === 2) {
            this.bin(this.sino, o); this.acc++; this.sumR += o[4];
            const eb = Math.floor((o[5] - 170) / 5); if (eb >= 0 && eb < this.eHist.length) this.eHist[eb]++;
          }
        }
      }
      this.done += n;
    }
    /* full pipeline: smooth -> floor -> -ln(I/I0) -> Hann FBP -> /ds -> calibration metrics */
    recon(opt) {
      const NS = this.NS, NT = this.NT, ds = this.ds, sig = (opt.sigma || 1) / ds;
      const I = smooth2(this.sino, NS, NT, sig);
      for (let i = 0; i < I.length; i++) if (I[i] < 1e-2) I[i] = 1e-2;
      const p = new Float64Array(I.length);
      let I0 = 1;
      if (opt.ref === 'blank') {
        const B = smooth2(this.blank, NS, NT, sig);
        for (let i = 0; i < I.length; i++) p[i] = -Math.log(I[i] / Math.max(B[i], 1e-2));
      } else {
        I0 = percentile(I, 99.5);
        for (let i = 0; i < I.length; i++) p[i] = -Math.log(I[i] / I0);
      }
      // filter each projection (row t) along s
      const P = this.ramp.length, re = new Float64Array(P), im = new Float64Array(P), q = new Float64Array(I.length);
      for (let t = 0; t < NT; t++) {
        re.fill(0); im.fill(0);
        for (let s = 0; s < NS; s++) re[s] = p[t * NS + s];
        fft(re, im, false);
        for (let i = 0; i < P; i++) { re[i] *= this.ramp[i]; im[i] *= this.ramp[i]; }
        fft(re, im, true);
        for (let s = 0; s < NS; s++) q[t * NS + s] = re[s];
      }
      // back-projection onto NS x NS pixels of size ds; img row = y index (y up), col = x index
      const N = NS, img = new Float64Array(N * N), cosT = new Float64Array(NT), sinT = new Float64Array(NT);
      for (let t = 0; t < NT; t++) { const a = (t + 0.5) / NT * PI; cosT[t] = Math.cos(a); sinT[t] = Math.sin(a); }
      const rad = N / 2, norm = PI / (2 * NT) / ds;
      for (let r = 0; r < N; r++) {
        const yp = r - rad + 0.5;   // pixel centre in units of ds
        for (let c = 0; c < N; c++) {
          const xp = c - rad + 0.5;
          if ((c - rad) * (c - rad) + (r - rad) * (r - rad) > rad * rad) continue;
          let v = 0;
          for (let t = 0; t < NT; t++) {
            const u = xp * cosT[t] + yp * sinT[t] + rad - 0.5, i0 = Math.floor(u), f = u - i0;
            if (i0 < 0 || i0 >= NS - 1) { if (i0 === NS - 1 && f === 0) v += q[t * NS + i0]; continue; }
            v += q[t * NS + i0] * (1 - f) + q[t * NS + i0 + 1] * f;
          }
          img[r * N + c] = v * norm;
        }
      }
      return { img, proj: p, metrics: this.metrics(img), I0 };
    }
    metrics(img) {
      const N = this.NS, ds = this.ds, ph = this.ph, pc = i => -R_IN + (i + 0.5) * ds;
      const means = [], stds = [], ns = [];
      for (const c of ph) {
        let s = 0, s2 = 0, n = 0;
        for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
          const x = pc(q), y = pc(r);
          if ((x - c.x) ** 2 + (y - c.y) ** 2 < (0.95 * c.r) ** 2) { const v = Math.max(0, img[r * N + q]); s += v; s2 += v * v; n++; }
        }
        const m = n ? s / n : 0; means.push(m); stds.push(Math.sqrt(Math.max(0, s2 / n - m * m))); ns.push(n);
      }
      let bs = 0, bs2 = 0, bn = 0;
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
        const x = pc(q), y = pc(r); if (x * x + y * y >= 900) continue;
        let near = false; for (const c of ph) if ((x - c.x) ** 2 + (y - c.y) ** 2 < (1.05 * c.r) ** 2) { near = true; break; }
        if (near) continue; const v = img[r * N + q]; bs += v; bs2 += v * v; bn++;
      }
      const b = bn ? bs / bn : 0, sb = Math.sqrt(Math.max(0, bs2 / bn - b * b)), k = this.acc ? this.sumR / this.acc : 1.42;
      const tru = ph.map(c => c.mu);
      // linearity r^2 of raw ROI means vs true mu
      const n = tru.length, mx = tru.reduce((a, v) => a + v, 0) / n, my = means.reduce((a, v) => a + v, 0) / n;
      let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++) { sxy += (tru[i] - mx) * (means[i] - my); sxx += (tru[i] - mx) ** 2; syy += (means[i] - my) ** 2; }
      const r2 = sxx > 0 && syy > 0 ? sxy * sxy / (sxx * syy) : NaN;
      return { means, stds, ns, b, sigmaAir: sb, k, tru, r2, slope: sxx > 0 ? sxy / sxx : NaN };
    }
    state() { return { done: this.done, acc: this.acc, accBlank: this.accBlank, k: this.acc ? this.sumR / this.acc : NaN, eHist: Array.from(this.eHist) }; }
  }

  G.DS = { R_IN, R_OUT, R_READ, TH, NSTRIP, DPHI, MU511, MUW511, PAPER_MUS, INSERTS, DISTS, E_N, MU_W,
    muWater, nistRatio, muScint, ePrime, knPdf, sampleKN, sampleSource, activityAt, makePhantom, photon, explain,
    lorToSino, lineIntegral, segLen, Engine };
})(typeof self !== 'undefined' ? self : this);
;
/* Interactive paper page: hero animation, single-event explorer, in-browser simulator, result charts. */
(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PI = Math.PI, TAU = 2 * PI, D2R = PI / 180;
const PAPER = DS.PAPER_MUS, NAMES = DS.INSERTS.map(c => c.name);
const DKEYS = ['gaussian_center', 'uniform_disk', 'gaussian_offset', 'phantom_sources'];
const DLAB = ['Centered Gaussian', 'Uniform disc', 'Off-center Gaussian', 'Internal sources'];
const SVAR = ['--s1', '--s2', '--s3', '--s4'];
// 8 fixed categorical colours for phantom inserts (index = insert order, never re-cycled by rank)
const CAT = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', '#8b5cf6', '#d9468f', '#6b8e23', '#b7791f'];

/* ---------- colours (resolved from theme tokens, so canvases follow the theme) ---------- */
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
const pc = document.createElement('canvas'); pc.width = pc.height = 1; const pctx = pc.getContext('2d', { willReadFrequently: true });
function rgbOf(v) {
  probe.style.color = `var(${v})`; const s = getComputedStyle(probe).color;
  pctx.clearRect(0, 0, 1, 1); pctx.fillStyle = '#808080'; pctx.fillStyle = s; pctx.fillRect(0, 0, 1, 1);
  const d = pctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]];
}
let C = {};
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function readColors() { C = { ink: rgbOf('--text'), muted: rgbOf('--muted'), line: rgbOf('--line'), surf: rgbOf('--surface'), bg: rgbOf('--bg'), acc: rgbOf('--accent'), teal: rgbOf('--teal') }; C.dark = document.documentElement.dataset.theme === 'dark'; }

/* ---------- small helpers ---------- */
const NS = 'http://www.w3.org/2000/svg';
function S(tag, at, par) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (par) par.appendChild(e); return e; }
const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); };
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
function sci(n) { const e = Math.floor(Math.log10(n) + 1e-9), m = +(n / 10 ** e).toFixed(1); return (m === 1 ? '' : m + ' × ') + '10' + String(e).split('').map(c => SUP[c]).join(''); }
function sciP(p) { if (!(p > 0)) return '0'; if (p >= 0.01) return p.toFixed(3); const e = Math.floor(Math.log10(p)), m = p / 10 ** e; return m.toFixed(2) + ' × 10' + String(e).split('').map(c => SUP[c]).join(''); }
const tip = $('#tip');
function showTip(html, x, y) { tip.innerHTML = html; tip.classList.add('on'); const r = tip.getBoundingClientRect(); let L = x + 14, T = y + 14; if (L + r.width > innerWidth - 8) L = x - r.width - 14; if (T + r.height > innerHeight - 8) T = y - r.height - 14; tip.style.left = L + 'px'; tip.style.top = T + 'px'; }
const hideTip = () => tip.classList.remove('on');
function say(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('show'), 2200); }
function hexRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
function makeLut(stops) {
  const st = stops.map(([t, h]) => [t, hexRgb(h)]), o = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) { const t = i / 255; let j = 0; while (j < st.length - 2 && t > st[j + 1][0]) j++; const [t0, c0] = st[j], [t1, c1] = st[j + 1], f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); for (let k = 0; k < 3; k++) o[i * 3 + k] = c0[k] + (c1[k] - c0[k]) * f; }
  return { o, css: 'linear-gradient(90deg,' + stops.map(([t, h]) => `${h} ${t * 100}%`).join(',') + ')' };
}
const HEAT = makeLut([[0, '#05070d'], [0.25, '#13224a'], [0.52, '#2b59c3'], [0.76, '#7aa2ff'], [1, '#f0f4ff']]);
const COOL = makeLut([[0, '#05070d'], [0.3, '#0b3a3c'], [0.6, '#0f8b8d'], [0.84, '#5fd6c9'], [1, '#effcfa']]);

/* ---------- ring scene shared by the hero and the explorer ---------- */
function view(cv, pad) {
  const d = Math.min(devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
  cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
  const ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
  const w = r.width, h = r.height, sc = Math.min(w, h) / 2 / (pad || 41.5);
  return { ctx, w, h, sc, X: x => w / 2 + x * sc, Y: y => h / 2 - y * sc };
}
const STRIPS = [];
for (let i = 0; i < DS.NSTRIP; i++) {
  const a = i * DS.DPHI, cx = Math.cos(a), cy = Math.sin(a), tx = -cy * 0.3, ty = cx * 0.3;
  STRIPS.push([[DS.R_IN * cx - tx, DS.R_IN * cy - ty], [DS.R_IN * cx + tx, DS.R_IN * cy + ty], [DS.R_OUT * cx + tx, DS.R_OUT * cy + ty], [DS.R_OUT * cx - tx, DS.R_OUT * cy - ty]]);
}
const stripIndex = (x, y) => ((Math.round(Math.atan2(y, x) / DS.DPHI) % DS.NSTRIP) + DS.NSTRIP) % DS.NSTRIP;
function drawStrip(V, i, fill) { const p = STRIPS[i], c = V.ctx; c.beginPath(); c.moveTo(V.X(p[0][0]), V.Y(p[0][1])); for (let k = 1; k < 4; k++) c.lineTo(V.X(p[k][0]), V.Y(p[k][1])); c.closePath(); c.fillStyle = fill; c.fill(); }
function drawScene(V, o) {
  const c = V.ctx, mus = o.mus || PAPER;
  DS.INSERTS.forEach((ins, i) => {
    c.beginPath(); c.arc(V.X(ins.x), V.Y(ins.y), ins.r * V.sc, 0, TAU);
    c.fillStyle = rgba(C.ink, 0.035 + mus[i] * 0.9); c.fill();
    c.setLineDash([3, 3]); c.lineWidth = 1; c.strokeStyle = rgba(C.ink, 0.35); c.stroke(); c.setLineDash([]);
  });
  for (let i = 0; i < DS.NSTRIP; i++) drawStrip(V, i, rgba(C.muted, C.dark ? 0.32 : 0.26));
}
function drawLabels(V, mus) {
  const c = V.ctx; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  DS.INSERTS.forEach((ins, i) => {
    const t1 = ins.name, t2 = 'μ = ' + (mus || PAPER)[i].toFixed(2), x = V.X(ins.x), y = V.Y(ins.y);
    c.font = `600 ${Math.max(10, V.sc * 1.3)}px 'DM Sans',sans-serif`; c.lineWidth = 4; c.strokeStyle = rgba(C.surf, 0.9); c.strokeText(t1, x, y - 2); c.fillStyle = rgba(C.ink, 0.95); c.fillText(t1, x, y - 2);
    c.font = `${Math.max(9.5, V.sc * 1.15)}px 'DM Mono',monospace`; c.strokeText(t2, x, y + V.sc * 1.7); c.fillStyle = rgba(C.muted, 1); c.fillText(t2, x, y + V.sc * 1.7);
  });
}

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
  btn.onclick = () => { const o = $('#authMore').hidden; $('#authMore').hidden = !o; $('#authDots').hidden = o; btn.textContent = o ? 'show fewer' : 'show all 37'; btn.setAttribute('aria-expanded', o); };
})();

/* =====================================================================
   1. Hero animation: real accepted DS-LORs from the model
   ===================================================================== */
const hero = (() => {
  const cv = $('#heroCv'), ph = DS.makePhantom(PAPER), src = [0, 0], o = new Float64Array(6);
  let V, live = [], hist = [], flashes = [], count = 0, playing = !RM, visible = true, lastSpawn = 0, raf = 0;
  const SPEED = 0.075; // cm per ms
  function sample() {
    for (let k = 0; k < 100000; k++) {
      DS.sampleSource('gaussian_center', Math.random, src);
      const phi = TAU * Math.random();
      if (DS.photon(src[0], src[1], phi, ph, Math.random, o) === 2) {
        const sx = src[0], sy = src[1], ux = -Math.cos(phi), uy = -Math.sin(phi), b = sx * ux + sy * uy;
        const t = -b + Math.sqrt(b * b - (sx * sx + sy * sy - DS.R_IN * DS.R_IN));
        return { S: [sx, sy], A: [sx + t * ux, sy + t * uy], B: [o[0], o[1]], C: [o[2], o[3]] };
      }
    }
  }
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  function spawn(now) { const e = sample(); e.t0 = now; e.d1 = dist(e.S, e.B); e.dA = dist(e.S, e.A); e.d2 = dist(e.B, e.C); e.hitB = false; live.push(e); }
  function seg(c, p, q, f0, f1, col, w) { c.beginPath(); c.moveTo(V.X(p[0] + (q[0] - p[0]) * f0), V.Y(p[1] + (q[1] - p[1]) * f0)); c.lineTo(V.X(p[0] + (q[0] - p[0]) * f1), V.Y(p[1] + (q[1] - p[1]) * f1)); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  function dot(c, p, q, f, col, r) { c.beginPath(); c.arc(V.X(p[0] + (q[0] - p[0]) * f), V.Y(p[1] + (q[1] - p[1]) * f), r, 0, TAU); c.fillStyle = col; c.fill(); }
  function frame(now) {
    raf = 0; if (!V) return;
    const c = V.ctx; c.clearRect(0, 0, V.w, V.h);
    const g = c.createRadialGradient(V.X(0), V.Y(0), 0, V.X(0), V.Y(0), 16 * V.sc);
    g.addColorStop(0, rgba(C.acc, C.dark ? 0.16 : 0.12)); g.addColorStop(1, rgba(C.acc, 0)); c.fillStyle = g; c.fillRect(0, 0, V.w, V.h);
    drawScene(V, {});
    // history of DS-LORs
    hist = hist.filter(h => now - h.t < 12000);
    for (const h of hist) seg(c, h.B, h.C, 0, 1, rgba(C.teal, 0.42 * (1 - (now - h.t) / 12000)), 1);
    flashes = flashes.filter(f => now - f.t < 700);
    for (const f of flashes) drawStrip(V, f.i, rgba(f.c, 1 - (now - f.t) / 700));
    if (playing && now - lastSpawn > 420) { spawn(now); lastSpawn = now; }
    const keep = [];
    for (const e of live) {
      const dt = now - e.t0, x1 = dt * SPEED;
      if (dt < 320) { c.beginPath(); c.arc(V.X(e.S[0]), V.Y(e.S[1]), (2 + dt / 22), 0, TAU); c.fillStyle = rgba(C.acc, 0.5 * (1 - dt / 320)); c.fill(); }
      if (x1 < e.dA) { const f = x1 / e.dA; seg(c, e.S, e.A, Math.max(0, f - 6 / e.dA), f, rgba(C.acc, 0.35), 1.5); dot(c, e.S, e.A, f, rgba(C.acc, 0.5), 2); }
      if (x1 < e.d1) { const f = x1 / e.d1; seg(c, e.S, e.B, Math.max(0, f - 7 / e.d1), f, rgba(C.acc, 0.9), 1.8); dot(c, e.S, e.B, f, rgba(C.acc, 1), 2.6); }
      else {
        if (!e.hitB) { e.hitB = true; flashes.push({ i: stripIndex(e.B[0], e.B[1]), t: now, c: C.acc }); }
        const x2 = x1 - e.d1;
        if (x2 < e.d2) {
          const f = x2 / e.d2; seg(c, e.B, e.C, Math.max(0, f - 9 / e.d2), f, rgba(C.teal, 0.95), 1.8); dot(c, e.B, e.C, f, rgba(C.teal, 1), 2.6);
          c.font = "600 11px 'DM Sans',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = rgba(C.ink, 0.8);
          c.fillText('B', V.X(e.B[0] * 1.09), V.Y(e.B[1] * 1.09));
        } else { flashes.push({ i: stripIndex(e.C[0], e.C[1]), t: now, c: C.teal }); hist.push({ B: e.B, C: e.C, t: now }); count++; continue; }
      }
      keep.push(e);
    }
    live = keep;
    $('#heroCount').textContent = count ? `${count} DS-LOR${count > 1 ? 's' : ''} recorded` : '';
    if ((playing || live.length || flashes.length) && visible) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  function redraw() {
    V = view(cv, 43.5);
    if (RM && !hist.length) { const n = performance.now(); for (let i = 0; i < 70; i++) { const e = sample(); hist.push({ B: e.B, C: e.C, t: n }); } count = 70; }
    if (RM) { hist.forEach(h => h.t = performance.now()); frame(performance.now()); } else kick();
  }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }).observe(cv);
  const pb = $('#heroPlay');
  pb.onclick = () => { playing = !playing; pb.textContent = playing ? '❚❚' : '▶'; pb.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation'); kick(); };
  if (RM) { pb.textContent = '▶'; pb.setAttribute('aria-label', 'Play animation'); }
  return { redraw };
})();

/* =====================================================================
   2. Anatomy of one DS-LOR
   ===================================================================== */
const anat = (() => {
  const cv = $('#anatCv'), ph = DS.makePhantom(PAPER);
  const st = { sx: 2, sy: -4, phi: 60 * D2R, th: 150 * D2R, side: -1 };
  let V, r, drag = false;
  const phiIn = $('#aPhi'), thIn = $('#aTh');
  function arrow(c, x1, y1, x2, y2, col) {
    const a = Math.atan2(y2 - y1, x2 - x1), s = 7; c.beginPath(); c.moveTo(x2, y2);
    c.lineTo(x2 - s * Math.cos(a - 0.4), y2 - s * Math.sin(a - 0.4)); c.lineTo(x2 - s * Math.cos(a + 0.4), y2 - s * Math.sin(a + 0.4)); c.closePath(); c.fillStyle = col; c.fill();
  }
  function label(c, t, x, y, col) { c.font = "600 12px 'DM Sans',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, V.X(x), V.Y(y)); }
  function draw() {
    if (!V) return;
    const c = V.ctx; c.clearRect(0, 0, V.w, V.h);
    r = DS.explain(st.sx, st.sy, st.phi, st.th, st.side, ph);
    drawScene(V, { labels: true });
    if (!r.B) return;
    const X = V.X, Y = V.Y;
    // partner photon
    c.setLineDash([5, 5]); c.beginPath(); c.moveTo(X(st.sx), Y(st.sy)); c.lineTo(X(r.A[0]), Y(r.A[1])); c.strokeStyle = rgba(C.acc, 0.45); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
    label(c, 'A', r.A[0] * 1.1, r.A[1] * 1.1, rgba(C.muted, 1));
    // primary photon S -> B
    c.beginPath(); c.moveTo(X(st.sx), Y(st.sy)); c.lineTo(X(r.B[0]), Y(r.B[1])); c.strokeStyle = rgba(C.acc, 1); c.lineWidth = 2; c.stroke();
    const mx = (st.sx + r.B[0]) / 2, my = (st.sy + r.B[1]) / 2; arrow(c, X(st.sx), Y(st.sy), X(mx), Y(my), rgba(C.acc, 1));
    drawStrip(V, stripIndex(r.B[0], r.B[1]), rgba(C.acc, 1));
    // incoming direction continued (reference for theta) + angle arc
    const ux = Math.cos(st.phi), uy = Math.sin(st.phi);
    c.setLineDash([2, 3]); c.beginPath(); c.moveTo(X(r.B[0]), Y(r.B[1])); c.lineTo(X(r.B[0] + 5 * ux), Y(r.B[1] + 5 * uy)); c.strokeStyle = rgba(C.muted, 0.9); c.lineWidth = 1; c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(X(r.B[0]), Y(r.B[1]), 3.2 * V.sc, -st.phi, -(st.phi + st.side * st.th), st.side > 0); c.strokeStyle = rgba(C.ink, 0.7); c.lineWidth = 1.2; c.stroke();
    const am = st.phi + st.side * st.th / 2; c.font = "italic 12px 'DM Sans',sans-serif"; c.fillStyle = rgba(C.ink, 0.85); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('θ', X(r.B[0] + 5.2 * Math.cos(am)), Y(r.B[1] + 5.2 * Math.sin(am)));
    label(c, 'B', r.B[0] * 1.12, r.B[1] * 1.12, rgba(C.acc, 1));
    if (r.C) {
      c.beginPath(); c.moveTo(X(r.B[0]), Y(r.B[1])); c.lineTo(X(r.C[0]), Y(r.C[1])); c.strokeStyle = rgba(C.teal, 0.95); c.lineWidth = 1.6; c.stroke();
      // thicker where the scattered photon is inside an insert
      ph.forEach((ins, i) => { if (!r.chords[i]) return; c.save(); c.beginPath(); c.arc(X(ins.x), Y(ins.y), ins.r * V.sc, 0, TAU); c.clip(); c.beginPath(); c.moveTo(X(r.B[0]), Y(r.B[1])); c.lineTo(X(r.C[0]), Y(r.C[1])); c.strokeStyle = rgba(C.teal, 1); c.lineWidth = 5; c.stroke(); c.restore(); });
      const qx = r.B[0] + (r.C[0] - r.B[0]) * 0.55, qy = r.B[1] + (r.C[1] - r.B[1]) * 0.55;
      arrow(c, X(r.B[0]), Y(r.B[1]), X(qx), Y(qy), rgba(C.teal, 1));
      drawStrip(V, stripIndex(r.C[0], r.C[1]), rgba(C.teal, 1));
      label(c, 'C', r.C[0] * 1.12, r.C[1] * 1.12, rgba(C.teal, 1));
    } else if (r.escape) {
      c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(r.B[0]), Y(r.B[1])); c.lineTo(X(r.escape[0]), Y(r.escape[1])); c.strokeStyle = rgba(C.teal, 0.9); c.lineWidth = 1.6; c.stroke(); c.setLineDash([]);
    }
    // source handle
    c.beginPath(); c.arc(X(st.sx), Y(st.sy), 12, 0, TAU); c.fillStyle = rgba(C.acc, drag ? 0.25 : 0.14); c.fill();
    c.beginPath(); c.arc(X(st.sx), Y(st.sy), 6, 0, TAU); c.fillStyle = rgba(C.acc, 1); c.fill(); c.lineWidth = 2; c.strokeStyle = rgba(C.surf, 1); c.stroke();
    label(c, 'S', st.sx + 2.6, st.sy + 2.6, rgba(C.ink, 0.85));
    drawLabels(V);
  }
  function bar(name, sub, v, cls, txt) {
    const w = v == null ? 0 : Math.max(0, Math.min(1, v)) * 100;
    return `<div class="bar ${cls || ''}"><span class="nm">${name}<small>${sub}</small></span><span class="tr"><i style="width:${w}%"></i></span><span class="v">${txt != null ? txt : (v == null ? '—' : v.toFixed(3))}</span></div>`;
  }
  function panel() {
    phiIn.value = Math.round(((st.phi / D2R) % 360 + 360) % 360); thIn.value = Math.round(st.th / D2R);
    $('#aPhiV').textContent = phiIn.value + '°'; $('#aThV').textContent = thIn.value + '°';
    $$('[data-side]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.side === st.side));
    if (!r || !r.B) return;
    $('#aE').textContent = r.E.toFixed(1) + ' keV'; $('#aR').textContent = r.R.toFixed(3);
    $('#aS').textContent = r.ok ? `${r.s.toFixed(1)} cm, ${(r.phiS / D2R).toFixed(0)}°` : '—';
    const ok = r.ok;
    let h = bar('P<sub>B</sub> interaction in B', '511 keV, oblique path in the strip', r.PB);
    h += bar('Source → B attenuation', `exp(−${r.LSB.toFixed(2)})`, r.wSB);
    h += bar('P<sub>esc</sub> escape from B', ok ? `at E′ = ${r.E.toFixed(0)} keV` : 'scattered outward', ok ? r.Pesc : null);
    h += bar('B → C attenuation', ok ? `exp(−${r.LBC.toFixed(2)}): μ scaled by ${r.R.toFixed(3)}` : '', ok ? r.wBC : null, 't');
    h += bar('P<sub>C</sub> interaction in C', ok ? 'at E′' : '', ok ? r.PC : null);
    const lt = ok ? Math.max(0, Math.min(1, (Math.log10(r.total) + 4) / 4)) : 0;
    h += `<div class="bar total"><span class="nm">P<sub>total</sub><small>log scale, 10⁻⁴ to 1</small></span><span class="tr"><i style="width:${lt * 100}%"></i></span><span class="v">${ok ? sciP(r.total) : '0'}</span></div>`;
    $('#aBars').innerHTML = h;
    const n = $('#aNote');
    if (!ok) { n.className = 'note bad'; n.textContent = 'The scattered photon heads outward and leaves the ring, so no DS-LOR is formed. Try θ > 90°.'; }
    else {
      const cr = ph.map((c, i) => r.chords[i] > 0.05 ? `${c.name} (${r.chords[i].toFixed(1)} cm)` : null).filter(Boolean);
      n.className = 'note';
      n.textContent = cr.length ? `B → C crosses ${cr.join(' and ')}. That attenuation is what the map measures.` : 'B → C passes only through air: this line sets the unattenuated reference level.';
    }
    rChart.marker(r.E);
    kn.marker(st.th, st.side);
  }
  function update() { draw(); panel(); }
  function toWorld(e) { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left - V.w / 2) / V.sc, -(e.clientY - b.top - V.h / 2) / V.sc]; }
  function setS(p) { const d = Math.hypot(p[0], p[1]), m = 33; if (d > m) { p[0] *= m / d; p[1] *= m / d; } st.sx = p[0]; st.sy = p[1]; update(); }
  const nearS = e => { const p = toWorld(e); return Math.hypot(p[0] - st.sx, p[1] - st.sy) < 4.5; };
  // touch: only grab when the finger lands on the handle, so the page still scrolls over the canvas
  cv.addEventListener('touchstart', e => { const t = e.touches[0]; if (t && nearS(t)) e.preventDefault(); }, { passive: false });
  cv.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !nearS(e)) return; drag = true; cv.setPointerCapture(e.pointerId); setS(toWorld(e)); });
  cv.addEventListener('pointermove', e => { if (drag) setS(toWorld(e)); else { const p = toWorld(e); cv.style.cursor = Math.hypot(p[0] - st.sx, p[1] - st.sy) < 2.5 ? 'grab' : 'crosshair'; } });
  cv.addEventListener('pointerup', () => { drag = false; draw(); });
  phiIn.oninput = () => { st.phi = +phiIn.value * D2R; update(); };
  thIn.oninput = () => { st.th = +thIn.value * D2R; update(); };
  $$('[data-side]').forEach(b => b.onclick = () => { st.side = +b.dataset.side; update(); });
  $('#aRand').onclick = () => {
    const src = [0, 0];
    for (let k = 0; k < 200000; k++) {
      DS.sampleSource('gaussian_center', Math.random, src);
      const phi = TAU * Math.random(), th = DS.sampleKN(Math.random), side = Math.random() < 0.5 ? -1 : 1;
      const q = DS.explain(src[0], src[1], phi, th, side, ph);
      if (q.ok && Math.random() < q.total) { Object.assign(st, { sx: src[0], sy: src[1], phi, th, side }); break; }
    }
    update();
  };
  return { redraw() { V = view(cv, 45); update(); } };
})();

/* ---------- Klein–Nishina polar plot ---------- */
const kn = (() => {
  const svg = $('#knSvg'), cx = 100, cy = 92, R = 150;
  let ray, dotE, txt;
  function build() {
    clear(svg);
    const pts = []; for (let i = -180; i <= 180; i += 2) { const t = Math.abs(i) * D2R, r = DS.knPdf(t) * R, a = i * D2R; pts.push([cx + r * Math.cos(a), cy - r * Math.sin(a)]); }
    S('path', { d: `M${cx} ${cy} L${cx - 70 * Math.cos(PI / 2)} ${cy - 70} A70 70 0 0 0 ${cx} ${cy + 70} Z`, class: 'band' }, svg);
    S('text', { x: cx - 64, y: cy - 78, class: 'lbl-t' }, svg).textContent = 'θ > 90°: back across the scanner';
    const ax = S('g', { class: 'ax' }, svg); S('line', { x1: 8, y1: cy, x2: 300, y2: cy }, ax);
    S('path', { d: 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join(' L') + 'Z', class: 'curve', style: 'fill:color-mix(in srgb,var(--text) 6%,transparent)' }, svg);
    S('line', { x1: 10, y1: cy, x2: cx - 10, y2: cy, style: 'stroke:var(--accent);stroke-width:2' }, svg);
    S('path', { d: `M${cx - 10} ${cy} l-8 -4 v8 z`, style: 'fill:var(--accent)' }, svg);
    S('text', { x: 12, y: cy - 8, class: 'lbl-t' }, svg).textContent = '511 keV in';
    S('text', { x: 258, y: cy - 7, class: 'lbl-t' }, svg).textContent = 'forward';
    ray = S('line', { x1: cx, y1: cy, x2: cx, y2: cy, style: 'stroke:var(--teal);stroke-width:2;stroke-linecap:round' }, svg);
    dotE = S('circle', { r: 5, class: 'mk t' }, svg);
    txt = S('text', { x: 300, y: 178, class: 'lbl-v', 'text-anchor': 'end' }, svg);
  }
  function marker(th, side) {
    if (!ray) return;
    const r = Math.max(DS.knPdf(th) * R, 0), a = side * th, L = Math.max(r, 40);
    ray.setAttribute('x2', cx + L * Math.cos(a)); ray.setAttribute('y2', cy - L * Math.sin(a));
    dotE.setAttribute('cx', cx + r * Math.cos(a)); dotE.setAttribute('cy', cy - r * Math.sin(a));
    txt.textContent = `θ = ${(th / D2R).toFixed(0)}°  →  E′ = ${DS.ePrime(th).toFixed(0)} keV`;
  }
  build();
  return { marker };
})();

/* ---------- mu(E)/mu(511) for water, with DS band, scattered-energy histogram and k ---------- */
const rChart = (() => {
  const svg = $('#rSvg'), m = { l: 40, r: 14, t: 12, b: 32 }, W = 360, H = 200, x0 = 150, x1 = 520, y0 = 0.95, y1 = 1.6;
  const X = e => m.l + (e - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  let mk, mkl, hg, kl, kt;
  clear(svg);
  const gr = S('g', { class: 'grid' }, svg);
  [1, 1.2, 1.4, 1.6].forEach(v => S('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, gr));
  S('rect', { x: X(170.33), y: m.t, width: X(255.5) - X(170.33), height: H - m.t - m.b, class: 'band' }, svg);
  S('text', { x: X(212.9), y: H - m.b - 6, class: 'lbl-t', 'text-anchor': 'middle' }, svg).textContent = 'DS-LOR band';
  hg = S('g', { class: 'ehist' }, svg);
  const ax = S('g', { class: 'ax' }, svg);
  S('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }, ax);
  [200, 300, 400, 500].forEach(e => { S('line', { x1: X(e), x2: X(e), y1: H - m.b, y2: H - m.b + 4 }, ax); S('text', { x: X(e), y: H - m.b + 16, 'text-anchor': 'middle' }, ax).textContent = e; });
  [1, 1.2, 1.4, 1.6].forEach(v => S('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, ax).textContent = v.toFixed(1));
  S('text', { x: W - m.r, y: H - 2, 'text-anchor': 'end' }, ax).textContent = 'photon energy [keV]';
  const pts = []; for (let e = x0; e <= x1; e += 2) pts.push(`${X(e).toFixed(1)},${Y(DS.nistRatio(e)).toFixed(1)}`);
  S('polyline', { points: pts.join(' '), class: 'curve' }, svg);
  kl = S('line', { class: 'ident', x1: m.l, x2: W - m.r, y1: -10, y2: -10, style: 'display:none' }, svg);
  kt = S('text', { x: W - m.r, y: -10, class: 'lbl-v', 'text-anchor': 'end', style: 'display:none' }, svg);
  mk = S('circle', { r: 5, class: 'mk' }, svg); mkl = S('text', { class: 'lbl-v', 'text-anchor': 'start' }, svg);
  const xh = S('line', { class: 'xh', y1: m.t, y2: H - m.b, style: 'display:none' }, svg);
  const hit = S('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
  hit.addEventListener('pointermove', ev => {
    const b = svg.getBoundingClientRect(), px = (ev.clientX - b.left) / b.width * W, e = x0 + (px - m.l) / (W - m.l - m.r) * (x1 - x0);
    xh.style.display = ''; xh.setAttribute('x1', px); xh.setAttribute('x2', px);
    showTip(`<b>${e.toFixed(0)} keV</b><br>μ(E)/μ(511 keV) = ${DS.nistRatio(e).toFixed(3)}<br>μ<sub>water</sub> = ${DS.muWater(e).toFixed(4)} cm⁻¹`, ev.clientX, ev.clientY);
  });
  hit.addEventListener('pointerleave', () => { xh.style.display = 'none'; hideTip(); });
  return {
    marker(E) { mk.setAttribute('cx', X(E)); mk.setAttribute('cy', Y(DS.nistRatio(E))); mkl.setAttribute('x', X(E) + 8); mkl.setAttribute('y', Y(DS.nistRatio(E)) - 8); mkl.textContent = `E′ = ${E.toFixed(0)} keV`; },
    hist(h, k) {
      clear(hg); const mx = Math.max(...h); if (!(mx > 0)) return;
      h.forEach((v, i) => { if (!v) return; const e = 170 + i * 5, hh = v / mx * (H - m.t - m.b) * 0.55; S('rect', { x: X(e) + 0.3, y: H - m.b - hh, width: Math.max(0.5, X(e + 5) - X(e) - 0.6), height: hh }, hg); });
      kl.style.display = kt.style.display = ''; kl.setAttribute('y1', Y(k)); kl.setAttribute('y2', Y(k));
      kt.setAttribute('y', Y(k) - 5); kt.textContent = `k = ${k.toFixed(3)} (my run)`;
    }
  };
})();

/* =====================================================================
   3. The simulator
   ===================================================================== */
const lab = (() => {
  const NV = [1e6, 2e6, 5e6, 1e7, 2e7, 5e7];
  const paperCircles = () => DS.INSERTS.map((c, i) => ({ x: c.x, y: c.y, r: c.r, mu: PAPER[i], act: c.act, name: c.name }));
  const PRESETS = {
    paper: paperCircles,
    thorax: () => [{ x: -14, y: 6, r: 8, mu: 0.03, act: 0.5, name: 'Left lung' }, { x: 14, y: 6, r: 8, mu: 0.03, act: 0.5, name: 'Right lung' }, { x: 0, y: -16, r: 3.5, mu: 0.17, act: 1, name: 'Spine' }, { x: 0, y: -3, r: 4.5, mu: 0.1, act: 4, name: 'Heart' }],
    metal: () => [{ x: 0, y: 0, r: 12, mu: 0.096, act: 1, name: 'Water' }, { x: 22, y: 0, r: 3, mu: 0.5, act: 0, name: 'Implant' }, { x: -20, y: 10, r: 6, mu: 0.12, act: 2, name: 'Bone' }],
    single: () => [{ x: 0, y: 0, r: 15, mu: 0.096, act: 1, name: 'Water cylinder' }]
  };
  const L = { dist: 'gaussian_center', circles: paperCircles(), sel: 0, n: 2, sigma: 1, ref: 'flat', useB: true, useK: true, view: 'map' };
  const D = { sino: null, img: null, met: null, state: null, N: 0, running: false, t0: 0, params: null };
  const cv = $('#labCv'), off = document.createElement('canvas'); off.width = off.height = 200;
  const octx = off.getContext('2d'), idata = octx.createImageData(200, 200);
  let worker = null;

  /* worker, or the same job runner on the main thread */
  function onMsg(m) { handle(m); }
  function startLocal() {
    if (worker && worker.local) return;
    window.__dsPost = onMsg;
    const go = () => { worker = { local: true, postMessage: m => setTimeout(() => self.__dsHandle(m), 0) }; if (pending) { worker.postMessage(pending); pending = null; } };
    if (self.__dsHandle) go(); else { const s = document.createElement('script'); s.src = 'ds/worker.js'; s.onload = go; document.body.appendChild(s); }
  }
  let pending = null;
  try {
    worker = new Worker('ds/worker.js');
    worker.onmessage = e => onMsg(e.data);
    worker.onerror = e => { e.preventDefault && e.preventDefault(); worker = null; if (D.running && lastRun) pending = lastRun; startLocal(); };
  } catch (e) { worker = null; startLocal(); }
  let lastRun = null;
  function send(m) { if (m.cmd === 'run') lastRun = m; if (worker) worker.postMessage(m); else pending = m; }

  /* controls */
  const dists = $('#dists');
  DKEYS.forEach((k, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dcard'; b.dataset.d = k; b.setAttribute('aria-pressed', k === L.dist);
    const c = document.createElement('canvas'); c.width = c.height = 128; b.appendChild(c); b.append(['Centered Gaussian', 'Uniform disc', 'Off-center Gaussian', 'Inside the inserts'][i]);
    b.onclick = () => { L.dist = k; $$('.dcard').forEach(x => x.setAttribute('aria-pressed', x === b)); drawEd(); run(); if (L.view === 'act') render(); };
    dists.appendChild(b);
  });
  function drawThumbs() {
    $$('.dcard canvas').forEach(c => {
      const k = c.parentNode.dataset.d, x = c.getContext('2d'), im = x.createImageData(128, 128);
      for (let r = 0; r < 128; r++) for (let q = 0; q < 128; q++) {
        const X = (q + 0.5) / 128 * 80 - 40, Y = 40 - (r + 0.5) / 128 * 80, inside = X * X + Y * Y < 37 * 37;
        const v = inside ? DS.activityAt(k, X, Y, L.circles) : 0, li = Math.round(Math.min(1, v) * 255) * 3, o = (r * 128 + q) * 4;
        if (!inside) { im.data[o + 3] = 0; continue; }
        im.data[o] = COOL.o[li]; im.data[o + 1] = COOL.o[li + 1]; im.data[o + 2] = COOL.o[li + 2]; im.data[o + 3] = 255;
      }
      x.putImageData(im, 0, 0);
      x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.5; x.setLineDash([3, 3]);
      L.circles.forEach(ins => { x.beginPath(); x.arc(64 + ins.x * 1.6, 64 - ins.y * 1.6, ins.r * 1.6, 0, TAU); x.stroke(); });
    });
  }
  /* phantom editor: click empty space to add an insert, drag to move, edit the selected one below */
  const ed = $('#edCv'); let EV = null, edDrag = null;
  const muAt = (x, y) => { let mu = 0; for (const c of L.circles) if ((x - c.x) ** 2 + (y - c.y) ** 2 <= c.r * c.r) mu += c.mu; return mu; };
  function drawEd() {
    EV = view(ed, 41); const c = EV.ctx; c.clearRect(0, 0, EV.w, EV.h);
    c.beginPath(); c.arc(EV.X(0), EV.Y(0), DS.R_IN * EV.sc, 0, TAU); c.fillStyle = rgba(C.bg, 1); c.fill(); c.strokeStyle = rgba(C.muted, 0.6); c.lineWidth = 3; c.stroke();
    L.circles.forEach((ci, i) => {
      c.beginPath(); c.arc(EV.X(ci.x), EV.Y(ci.y), ci.r * EV.sc, 0, TAU);
      c.fillStyle = rgba(C.ink, Math.min(0.75, 0.05 + ci.mu * 1.6)); c.fill();
      c.lineWidth = i === L.sel ? 2.5 : 1; c.setLineDash(i === L.sel ? [] : [3, 3]); c.strokeStyle = i === L.sel ? rgba(C.acc, 1) : rgba(C.ink, 0.5); c.stroke(); c.setLineDash([]);
      if (L.dist === 'phantom_sources' && ci.act > 0) { c.beginPath(); c.arc(EV.X(ci.x), EV.Y(ci.y), 3 + Math.min(6, ci.act), 0, TAU); c.fillStyle = rgba(C.acc, 0.85); c.fill(); }
    });
  }
  function edPanel() {
    const ci = L.circles[L.sel], box = $('#edSel');
    $('#edCount').textContent = `${L.circles.length} insert${L.circles.length === 1 ? '' : 's'}`;
    if (!ci) { box.innerHTML = '<p class="edhint">Click inside the ring to add an insert.</p>'; return; }
    box.innerHTML = `<div class="edname"><input id="edN" value="${ci.name.replace(/"/g, '')}" aria-label="Insert name"><button type="button" class="linkbtn" id="edDel">delete</button></div>
      <label class="murow"><span>μ₅₁₁ [cm⁻¹]</span><input id="edMu" type="range" min="0" max="0.5" step="0.005" value="${ci.mu}"><output>${ci.mu.toFixed(3)}</output></label>
      <label class="murow"><span>radius [cm]</span><input id="edR" type="range" min="1" max="20" step="0.5" value="${ci.r}"><output>${ci.r.toFixed(1)}</output></label>
      <label class="murow"><span>activity</span><input id="edA" type="range" min="0" max="5" step="0.1" value="${ci.act}"><output>${ci.act.toFixed(1)}</output></label>`;
    const bind = (id, key, fx) => { const inp = $('#' + id), out = inp.nextElementSibling; inp.oninput = () => { ci[key] = +inp.value; out.textContent = (+inp.value).toFixed(fx); changed(false); }; inp.onchange = () => changed(true); };
    bind('edMu', 'mu', 3); bind('edR', 'r', 1); bind('edA', 'act', 1);
    $('#edN').oninput = e => { ci.name = e.target.value || 'Insert'; };
    $('#edN').onchange = () => results();
    $('#edDel').onclick = () => { L.circles.splice(L.sel, 1); L.sel = Math.min(L.sel, L.circles.length - 1); changed(true); edPanel(); };
  }
  let rerun = 0;
  function changed(go) { drawEd(); drawThumbs(); if (L.view === 'truth' || L.view === 'act') render(); if (go) { clearTimeout(rerun); rerun = setTimeout(() => { if (L.circles.length) run(); }, 250); } }
  const edW = e => { const b = ed.getBoundingClientRect(); return [(e.clientX - b.left - EV.w / 2) / EV.sc, -(e.clientY - b.top - EV.h / 2) / EV.sc]; };
  ed.addEventListener('pointerdown', e => {
    const p = edW(e); if (Math.hypot(p[0], p[1]) > DS.R_IN - 1) return;
    let hit = -1; L.circles.forEach((c, i) => { if (Math.hypot(p[0] - c.x, p[1] - c.y) <= c.r) hit = i; });
    if (hit < 0) { if (L.circles.length >= 8) { say('Up to 8 inserts'); return; } L.circles.push({ x: p[0], y: p[1], r: 5, mu: 0.1, act: 1, name: 'Insert ' + (L.circles.length + 1) }); hit = L.circles.length - 1; changed(true); }
    L.sel = hit; edDrag = { i: hit, dx: p[0] - L.circles[hit].x, dy: p[1] - L.circles[hit].y, moved: false }; ed.setPointerCapture(e.pointerId); drawEd(); edPanel();
  });
  ed.addEventListener('pointermove', e => {
    if (!edDrag) return; const p = edW(e), c = L.circles[edDrag.i]; let x = p[0] - edDrag.dx, y = p[1] - edDrag.dy;
    const d = Math.hypot(x, y), m = DS.R_IN - 1 - c.r; if (d > m && d > 0) { x *= m / d; y *= m / d; }
    c.x = x; c.y = y; edDrag.moved = true; changed(false);
  });
  ed.addEventListener('pointerup', () => { if (edDrag && edDrag.moved) changed(true); edDrag = null; });
  $$('[data-preset]').forEach(b => b.onclick = () => { L.circles = PRESETS[b.dataset.preset](); L.sel = 0; edPanel(); changed(true); });
  const nIn = $('#nIn');
  const nLabel = () => { const N = NV[L.n], s = N / 2.4e6; $('#nV').textContent = `${sci(N)}  ·  ≈ ${s < 1.5 ? '1' : Math.round(s)} s`; };
  nIn.oninput = () => { L.n = +nIn.value; nLabel(); }; nIn.onchange = () => run(); nLabel();
  const sgIn = $('#sgIn'); const sgL = () => $('#sgV').textContent = (+sgIn.value).toFixed(2) + ' cm'; sgL();
  sgIn.oninput = sgL; sgIn.onchange = () => { L.sigma = +sgIn.value; send({ cmd: 'recon', opts: opts() }); };
  $$('#refSeg button').forEach(b => b.onclick = () => { L.ref = b.dataset.ref; $$('#refSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); send({ cmd: 'recon', opts: opts() }); });
  $('#useB').onchange = e => { L.useB = e.target.checked; refresh(); };
  $('#useK').onchange = e => { L.useK = e.target.checked; refresh(); };
  $$('.tabs button').forEach(b => b.onclick = () => { L.view = b.dataset.v; $$('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); render(); });
  $('#runBtn').onclick = () => run();
  $('#stopBtn').onclick = () => { if (D.running) send({ cmd: 'stop' }); };
  const opts = () => ({ sigma: L.sigma, ref: L.ref });

  function run() {
    const params = { dist: L.dist, circles: L.circles.map(c => ({ ...c })), N: NV[L.n] };
    D.running = true; D.t0 = performance.now(); D.params = params; D.img = null; D.met = null;
    $('#runBtn').textContent = 'Restart'; $('#stopBtn').disabled = false;
    send({ cmd: 'run', params, opts: opts() });
    status();
  }
  function handle(m) {
    D.sino = m.sino; D.state = m.state; if (m.N) D.N = m.N;
    if (m.img) { D.img = m.img; D.met = m.metrics; }
    if (m.final) { D.running = false; $('#stopBtn').disabled = true; $('#runBtn').textContent = 'Run again'; }
    status(); render(); if (m.img) results();
  }
  function status() {
    const s = D.state, N = D.params ? D.params.N : 0;
    $('#progBar').style.width = (s && N ? Math.min(100, s.done / N * 100) : 0) + '%';
    if (!s) { $('#status').textContent = D.running ? 'Starting…' : 'Ready'; return; }
    const sec = ((performance.now() - D.t0) / 1000).toFixed(1);
    $('#status').textContent = `${(s.done / 1e6).toFixed(1)} M of ${sci(N)} annihilations · ${s.acc.toLocaleString()} DS-LORs (${(100 * s.acc / Math.max(1, s.done)).toFixed(2)}%)` + (D.running ? ` · ${sec} s` : ' · done');
  }
  const cal = v => (v - (L.useB ? D.met.b : 0)) / (L.useK ? D.met.k : 1);
  function vmax() { return (L.useK ? 0.15 : 0.21) + (L.useB ? 0 : (L.useK ? 0.02 : 0.03)); }
  function smoothImg(a) {
    const k = [0.0545, 0.2442, 0.4026, 0.2442, 0.0545], N = 200, t = new Float32Array(a.length), o = new Float32Array(a.length);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let v = 0; for (let j = -2; j <= 2; j++) { const cc = Math.min(N - 1, Math.max(0, c + j)); v += k[j + 2] * a[r * N + cc]; } t[r * N + c] = v; }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { let v = 0; for (let j = -2; j <= 2; j++) { const rr = Math.min(N - 1, Math.max(0, r + j)); v += k[j + 2] * t[rr * N + c]; } o[r * N + c] = v; }
    return o;
  }
  let disp = null, dispMax = 1;
  function render() {
    const V = view(cv, DS.R_IN), c = V.ctx, N = 200, px = idata.data;
    c.clearRect(0, 0, V.w, V.h);
    let lut = HEAT, lo = '0', hi = '', has = true, vm = 1;
    const put = (r, q, t, a) => { const li = Math.round(Math.max(0, Math.min(1, t)) * 255) * 3, o = ((N - 1 - r) * N + q) * 4; px[o] = lut.o[li]; px[o + 1] = lut.o[li + 1]; px[o + 2] = lut.o[li + 2]; px[o + 3] = a == null ? 255 : a; };
    const inCirc = (r, q) => (q - 99.5) ** 2 + (r - 99.5) ** 2 <= 10000;
    if (L.view === 'map') {
      if (!D.img) has = false; else {
        vm = vmax(); const a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = cal(D.img[i]);
        disp = smoothImg(a); dispMax = vm;
        for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) put(r, q, disp[r * N + q] / vm, inCirc(r, q) ? 255 : 0);
        hi = vm.toFixed(2) + ' cm⁻¹';
      }
    } else if (L.view === 'truth') {
      vm = 0.15; hi = '0.15 cm⁻¹';
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
        const x = -DS.R_IN + (q + 0.5) * 0.3695, y = -DS.R_IN + (r + 0.5) * 0.3695; let mu = 0;
        mu = muAt(x, y);
        put(r, q, mu / vm, inCirc(r, q) ? 255 : 0);
      }
    } else if (L.view === 'act') {
      lut = COOL; hi = 'max';
      for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) { const x = -DS.R_IN + (q + 0.5) * 0.3695, y = -DS.R_IN + (r + 0.5) * 0.3695; put(r, q, DS.activityAt(L.dist, x, y, L.circles), inCirc(r, q) ? 255 : 0); }
    } else {
      lut = COOL; if (!D.sino) has = false; else {
        const s = Float32Array.from(D.sino).sort(); vm = Math.max(1, s[Math.floor(s.length * 0.995)]); hi = Math.round(vm) + ' counts';
        for (let t = 0; t < N; t++) for (let q = 0; q < N; q++) { const li = Math.round(Math.min(1, D.sino[t * N + q] / vm) * 255) * 3, o = (t * N + q) * 4; px[o] = lut.o[li]; px[o + 1] = lut.o[li + 1]; px[o + 2] = lut.o[li + 2]; px[o + 3] = 255; }
      }
    }
    $('#scrMsg').classList.toggle('off', has);
    $('#cbGrad').style.background = lut.css; $('#cbLo').textContent = lo; $('#cbHi').textContent = hi;
    if (!has) return;
    octx.putImageData(idata, 0, 0);
    c.imageSmoothingEnabled = L.view !== 'sino'; c.imageSmoothingQuality = 'high';
    c.drawImage(off, 0, 0, V.w, V.h);
    if (L.view === 'sino') {
      c.fillStyle = 'rgba(255,255,255,.75)'; c.font = "11px 'DM Mono',monospace"; c.textAlign = 'left';
      c.fillText('s →  (−37 … 37 cm)', 10, V.h - 10); c.save(); c.translate(14, V.h - 30); c.rotate(-PI / 2); c.fillText('φ →  (0 … 180°)', 0, 0); c.restore();
    } else {
      c.setLineDash([4, 4]); c.lineWidth = 1; c.strokeStyle = 'rgba(255,255,255,.45)';
      L.circles.forEach(ins => { c.beginPath(); c.arc(V.X(ins.x), V.Y(ins.y), ins.r * V.sc, 0, TAU); c.stroke(); });
      c.setLineDash([1, 4]); c.beginPath(); c.arc(V.X(0), V.Y(0), 30 * V.sc, 0, TAU); c.strokeStyle = 'rgba(255,255,255,.18)'; c.stroke(); c.setLineDash([]);
    }
  }
  cv.addEventListener('pointermove', e => {
    const b = cv.getBoundingClientRect(), fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height;
    const q = Math.min(199, Math.max(0, Math.floor(fx * 200))), rr = Math.min(199, Math.max(0, Math.floor(fy * 200)));
    const x = -DS.R_IN + fx * 2 * DS.R_IN, y = DS.R_IN - fy * 2 * DS.R_IN; let t = '';
    if (L.view === 'map' && disp) t = `x ${x.toFixed(1)} cm, y ${y.toFixed(1)} cm  ·  μ = ${disp[(199 - rr) * 200 + q].toFixed(4)} cm⁻¹ (display-smoothed)`;
    else if (L.view === 'truth') { const mu = muAt(x, y); t = `x ${x.toFixed(1)} cm, y ${y.toFixed(1)} cm  ·  μ = ${mu.toFixed(3)} cm⁻¹`; }
    else if (L.view === 'sino' && D.sino) t = `s = ${(-DS.R_IN + fx * 2 * DS.R_IN).toFixed(1)} cm, φ = ${(fy * 180).toFixed(0)}°  ·  ${D.sino[rr * 200 + q]} DS-LORs`;
    else if (L.view === 'act') t = `x ${x.toFixed(1)} cm, y ${y.toFixed(1)} cm  ·  relative activity ${DS.activityAt(L.dist, x, y, L.circles).toFixed(2)}`;
    $('#readout').textContent = t || ' ';
  });
  cv.addEventListener('pointerleave', () => $('#readout').textContent = ' ');

  /* results: table, chips, calibration plot */
  let lastRec = null;
  function results() {
    const m = D.met, s = D.state; if (!m) return;
    const NM = D.params.circles.map(c => c.name), tru = D.params.circles.map(c => c.mu), k = L.useK ? m.k : 1, b = L.useB ? m.b : 0;
    const rows = tru.map((mu, i) => { const v = (m.means[i] - b) / k, e = m.stds[i] / Math.sqrt(m.ns[i]) / k; return { mu, v, e, rec: 100 * v / mu, cnr: (m.means[i] - m.b) / m.sigmaAir, v0: m.means[i] / k }; });
    $('#rtab tbody').innerHTML = rows.map((r, i) => `<tr><td><span class="sw" style="background:rgba(127,127,127,${0.15 + r.mu * 4})"></span>${NM[i]}</td><td>${r.mu.toFixed(3)}</td><td>${r.v.toFixed(4)} ± ${r.e.toFixed(4)}</td><td><span class="rec"><i style="width:${Math.max(2, Math.min(130, r.rec)) * 0.45}px"></i>${r.rec.toFixed(1)}%</span></td><td>${r.cnr.toFixed(1)}</td></tr>`).join('');
    $('#sumChips').innerHTML = `<div><span>DS-LORs</span><b>${s.acc.toLocaleString()}</b></div><div><span>scaling k (NIST)</span><b>${m.k.toFixed(4)}</b></div><div><span>offset b [cm⁻¹]</span><b>${m.b.toFixed(4)}</b></div><div><span>linearity r²</span><b>${m.r2.toFixed(4)}</b></div>`;
    calPlot(rows, NM);
    rChart.hist(s.eHist, m.k);
    const mean = rows.reduce((a, r) => a + r.rec, 0) / rows.length;
    const pc0 = paperCircles(), paperSetup = D.params.circles.length === 4 && D.params.circles.every((c, i) => ['x', 'y', 'r', 'mu', 'act'].every(k => Math.abs(c[k] - pc0[i][k]) < 1e-9)) && L.useB && L.useK && L.ref === 'flat';
    lastRec = paperSetup && !D.running ? { N: D.N, rec: mean, dist: D.params.dist } : null;
    stat.mark(lastRec);
  }
  function refresh() { render(); results(); }
  function calPlot(rows, NM) {
    NM = NM || NAMES;
    const svg = $('#calSvg'), W = 360, H = 250, m = { l: 48, r: 16, t: 14, b: 38 }; clear(svg);
    const hiV = Math.max(0.12, ...[...rows.map(r => r.mu), ...rows.map(r => r.v), ...rows.map(r => r.v0)].filter(Number.isFinite)) * 1.08;
    rows = rows.map((r, i) => ({ ...r, i })).filter(r => Number.isFinite(r.v));
    const X = v => m.l + v / hiV * (W - m.l - m.r), Y = v => H - m.b - v / hiV * (H - m.t - m.b);
    const g = S('g', { class: 'grid' }, svg), ax = S('g', { class: 'ax' }, svg), step = hiV > 0.24 ? 0.1 : 0.05;
    for (let v = 0; v <= hiV + 1e-9; v += step) { S('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, g); S('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, ax).textContent = v.toFixed(2); S('text', { x: X(v), y: H - m.b + 16, 'text-anchor': 'middle' }, ax).textContent = v.toFixed(2); }
    S('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }, ax);
    S('text', { x: W - m.r, y: H - 4, 'text-anchor': 'end' }, ax).textContent = 'true μ₅₁₁ [cm⁻¹]';
    S('text', { x: 4, y: m.t - 2, 'text-anchor': 'start' }, ax).textContent = 'calibrated μ [cm⁻¹]';
    S('line', { x1: X(0), y1: Y(0), x2: X(hiV), y2: Y(hiV), class: 'ident' }, svg);
    const pts = [];
    rows.forEach(r => { const i = r.i;
      if (L.useB) pts.push({ x: r.mu, y: r.v0, cls: 'mk hol', i, t: `<b>${NM[i]}</b> without offset b<br>calibrated μ = ${r.v0.toFixed(4)} cm⁻¹ (${(100 * r.v0 / r.mu).toFixed(1)}%)` });
      pts.push({ x: r.mu, y: r.v, cls: 'mk', i, t: `<b>${NM[i]}</b><br>true μ = ${r.mu.toFixed(3)} cm⁻¹<br>calibrated μ = ${r.v.toFixed(4)} ± ${r.e.toFixed(4)} cm⁻¹<br>recovery ${r.rec.toFixed(1)}%`, lab: i });
    });
    pts.forEach(p => {
      const el = S('circle', { cx: X(p.x), cy: Y(p.y), r: 5, class: p.cls, style: p.cls === 'mk' ? `fill:${CAT[p.i % CAT.length]}` : `stroke:${CAT[p.i % CAT.length]}` }, svg);
      const hit = S('circle', { cx: X(p.x), cy: Y(p.y), r: 12, class: 'hit' }, svg);
      hit.addEventListener('pointermove', e => showTip(p.t, e.clientX, e.clientY)); hit.addEventListener('pointerleave', hideTip);
    });
    // identity lives in the HTML legend below the plot (no in-plot text, so nothing can overlap)
    const leg = $('#calLeg'); leg.innerHTML = '';
    rows.forEach(r => { const sp = document.createElement('span'); sp.innerHTML = `<i class="dot" style="background:${CAT[r.i % CAT.length]}"></i>${NM[r.i]}`; leg.appendChild(sp); });
    if (L.useB && rows.length) { const sp = document.createElement('span'); sp.innerHTML = '<i class="dot hol"></i>without offset b'; leg.appendChild(sp); }
  }
  // start automatically the first time the simulator comes into view
  let started = false;
  new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { started = true; run(); } }, { threshold: 0.25 }).observe($('.lab'));
  return { redraw() { drawThumbs(); drawEd(); edPanel(); render(); if (D.met) results(); else calPlot(PAPER.map(mu => ({ mu, v: NaN, v0: NaN, e: 0, rec: NaN }))); } };
})();

/* =====================================================================
   4. Paper results
   ===================================================================== */
const T2 = {
  mu: [[0.0559, 0.0753, 0.0951, 0.1151], [0.0547, 0.0745, 0.0935, 0.1117], [0.0546, 0.0754, 0.0952, 0.1147], [0.0550, 0.0758, 0.0946, 0.1125]],
  sd: [[5, 5, 6, 7], [4, 6, 6, 6], [5, 5, 6, 7], [5, 6, 7, 7]],
  rec: [[93.1, 94.1, 95.1, 95.9], [91.1, 93.1, 93.5, 93.1], [91.0, 94.2, 95.2, 95.6], [91.7, 94.7, 94.6, 93.7]],
  k: [1.4197, 1.4199, 1.4140, 1.4005], b: [0.0246, 0.0283, 0.0281, 0.0279],
  cnr: ['8.0–16.4', '7.3–14.9', '7.4–15.5', '7.9–16.2'], edge: ['2.98–3.22', '2.98–3.12', '3.03–3.20', '3.00–3.21'], nrmse: [0.302, 0.301, 0.302, 0.299]
};
const rec = (() => {
  const svg = $('#recSvg'), chips = $('#recChips'), W = 420, H = 240, m = { l: 42, r: 18, t: 14, b: 34 }, y0 = 88, y1 = 100;
  let sel = 0;
  DLAB.forEach((l, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (i === sel ? ' on' : ''); b.innerHTML = `<i class="dot" style="background:var(${SVAR[i]})"></i>${l}`; b.onclick = () => { sel = i; $$('#recChips .chip').forEach((x, j) => x.classList.toggle('on', j === i)); draw(); }; chips.appendChild(b); });
  const X = i => m.l + (i + 0.5) / 4 * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  function draw() {
    clear(svg);
    const g = S('g', { class: 'grid' }, svg), ax = S('g', { class: 'ax' }, svg);
    [88, 90, 92, 94, 96, 98, 100].forEach(v => { S('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, g); S('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, ax).textContent = v + '%'; });
    S('line', { x1: m.l, x2: W - m.r, y1: Y(100), y2: Y(100), class: 'ident' }, svg);
    NAMES.forEach((n, i) => { S('text', { x: X(i), y: H - m.b + 16, 'text-anchor': 'middle' }, ax).textContent = n; S('text', { x: X(i), y: H - m.b + 29, 'text-anchor': 'middle' }, ax).textContent = 'μ = ' + PAPER[i].toFixed(2); });
    const pts = [], others = [0, 1, 2, 3].filter(z => z !== sel);
    for (let d = 0; d < 4; d++) for (let i = 0; i < 4; i++) {
      const v = T2.rec[d][i], e = T2.sd[d][i] / 1e4 / PAPER[i] * 100, me = d === sel;
      pts.push({ d, i, v, e, me, x: X(i) + (me ? 0 : 16 + others.indexOf(d) * 10) });
    }
    pts.filter(p => !p.me).forEach(p => S('circle', { cx: p.x, cy: Y(p.v), r: 4, class: 'mk gr' }, svg));
    pts.filter(p => p.me).forEach(p => {
      S('line', { x1: p.x, x2: p.x, y1: Y(p.v - p.e), y2: Y(p.v + p.e), style: `stroke:var(${SVAR[sel]});stroke-width:2` }, svg);
      S('circle', { cx: p.x, cy: Y(p.v), r: 6, class: 'mk', style: `fill:var(${SVAR[sel]})` }, svg);
      S('text', { x: p.x - 10, y: Y(p.v) + 4, class: 'lbl-v', 'text-anchor': 'end' }, svg).textContent = p.v.toFixed(1);
    });
    pts.forEach(p => {
      const h = S('circle', { cx: p.x, cy: Y(p.v), r: 11, class: 'hit' }, svg);
      h.addEventListener('pointermove', ev => showTip(`<i style="background:var(${SVAR[p.d]})"></i><b>${DLAB[p.d]}</b><br>${NAMES[p.i]}: calibrated μ = ${T2.mu[p.d][p.i].toFixed(4)}(${T2.sd[p.d][p.i]}) cm⁻¹<br>recovery ${p.v.toFixed(1)}%`, ev.clientX, ev.clientY));
      h.addEventListener('pointerleave', hideTip);
    });
    $('#recFacts').innerHTML = [['k', T2.k[sel].toFixed(4)], ['b [cm⁻¹]', T2.b[sel].toFixed(4)], ['CNR<sub>air</sub>', T2.cnr[sel]], ['edge blur [cm]', T2.edge[sel]], ['NRMSE', T2.nrmse[sel].toFixed(3)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  }
  draw();
})();

const stat = (() => {
  const svg = $('#statSvg'), W = 440, H = 260, m = { l: 42, r: 92, t: 14, b: 34 };
  const NX = [1e6, 2e6, 5e6, 1e7, 2e7, 5e7, 1e8], NL = ['10⁶', '2×10⁶', '5×10⁶', '10⁷', '2×10⁷', '5×10⁷', '10⁸'];
  const R = [[80.2, 88.6, 95.6, 96.1, 95.7, 94.5, 94.5], [79.4, 87.1, 94.0, 94.7, 93.4, 92.8, 92.7], [79.6, 89.5, 94.3, 95.7, 95.2, 94.1, 94.0], [78.2, 89.2, 95.7, 95.8, 94.9, 93.9, 93.7]];
  const SD = [[0.9, 1.3, 0.6, 1.7, 0.9, 0.3, 0], [1.1, 2.0, 1.4, 0.7, 0.5, 0.3, 0], [1.0, 0.9, 1.2, 1.3, 0.4, 0.6, 0], [1.4, 2.9, 1.9, 0.4, 0.7, 0.2, 0]];
  const LOR = [[10663, 21326, 53314, 106628, 213256, 533140, 1066279], [10789, 21577, 53943, 107886, 215773, 539432, 1078864], [10926, 21852, 54630, 109259, 218518, 546296, 1092592], [9006, 18012, 45029, 90059, 180117, 450293, 900586]];
  const y0 = 74, y1 = 98;
  const X = n => m.l + (Math.log10(n) - 6) / 2 * (W - m.l - m.r), Y = v => H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b);
  let youG;
  function draw() {
    clear(svg);
    const g = S('g', { class: 'grid' }, svg), ax = S('g', { class: 'ax' }, svg);
    [76, 80, 84, 88, 92, 96].forEach(v => { S('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, g); S('text', { x: m.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, ax).textContent = v + '%'; });
    S('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }, ax);
    NX.forEach((n, i) => { S('line', { x1: X(n), x2: X(n), y1: H - m.b, y2: H - m.b + 4 }, ax); S('text', { x: X(n), y: H - m.b + 16, 'text-anchor': 'middle' }, ax).textContent = NL[i]; });
    S('text', { x: W - m.r, y: H - 2, 'text-anchor': 'end' }, ax).textContent = 'annihilations';
    S('line', { x1: m.l, x2: W - m.r, y1: Y(92.7), y2: Y(92.7), class: 'ident' }, svg);
    S('text', { x: m.l + 4, y: Y(92.7) - 5, class: 'lbl-t' }, svg).textContent = '92.7%';
    R.forEach((s, d) => {
      S('polyline', { points: s.map((v, i) => `${X(NX[i]).toFixed(1)},${Y(v).toFixed(1)}`).join(' '), class: 'curve', style: `stroke:var(${SVAR[d]})` }, svg);
      s.forEach((v, i) => S('circle', { cx: X(NX[i]), cy: Y(v), r: 4, class: 'mk', style: `fill:var(${SVAR[d]})` }, svg));
    });
    // direct labels at the right end, nudged apart
    const ends = R.map((s, d) => ({ d, y: Y(s[6]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    ends.forEach(e => { S('line', { x1: X(1e8) + 6, x2: X(1e8) + 12, y1: Y(R[e.d][6]), y2: e.y, style: `stroke:var(${SVAR[e.d]});stroke-width:1` }, svg); S('text', { x: X(1e8) + 15, y: e.y + 4, class: 'lbl-n' }, svg).textContent = ['Centered', 'Uniform', 'Off-center', 'Internal'][e.d]; });
    youG = S('g', {}, svg);
    const xh = S('line', { class: 'xh', y1: m.t, y2: H - m.b, style: 'display:none' }, svg);
    const hit = S('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' }, svg);
    hit.addEventListener('pointermove', ev => {
      const b = svg.getBoundingClientRect(), px = (ev.clientX - b.left) / b.width * W;
      let bi = 0; NX.forEach((n, i) => { if (Math.abs(X(n) - px) < Math.abs(X(NX[bi]) - px)) bi = i; });
      xh.style.display = ''; xh.setAttribute('x1', X(NX[bi])); xh.setAttribute('x2', X(NX[bi]));
      showTip(`<b>${NL[bi]} annihilations</b><br>` + R.map((s, d) => `<i style="background:var(${SVAR[d]})"></i>${DLAB[d]}: ${s[bi].toFixed(1)}%${SD[d][bi] ? ' ± ' + SD[d][bi] : ''} <span style="opacity:.7">(${LOR[d][bi].toLocaleString()} DS-LORs)</span>`).join('<br>'), ev.clientX, ev.clientY);
    });
    hit.addEventListener('pointerleave', () => { xh.style.display = 'none'; hideTip(); });
    $('#statLegend').innerHTML = DLAB.map((l, d) => `<span><i style="background:var(${SVAR[d]})"></i>${l}</span>`).join('') + `<span id="youLeg" hidden><i class="ring"></i>my simulator run</span>`;
  }
  draw();
  return {
    mark(r) {
      clear(youG); const lg = $('#youLeg'); if (lg) lg.hidden = !r; if (!r) return;
      const n = Math.min(1e8, Math.max(1e6, r.N)), y = Y(Math.max(y0, Math.min(y1, r.rec)));
      S('circle', { cx: X(n), cy: y, r: 7, style: 'fill:none;stroke:var(--text);stroke-width:2' }, youG);
      S('text', { x: X(n), y: y - 12, class: 'lbl-v', 'text-anchor': 'middle' }, youG).textContent = `my run: ${r.rec.toFixed(1)}%`;
    }
  };
})();

(() => { // offset card
  const btns = $$('#offSeg button');
  btns.forEach(b => b.onclick = () => {
    const on = b.dataset.o === '1'; btns.forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#offNum').textContent = on ? '93.7%' : '116.6%'; $('#offNum').parentNode.classList.toggle('bad', !on);
    $('#offTxt').textContent = on ? 'mean recovery, four distributions' : 'mean recovery with b = 0: every tissue shifted up by b/k';
  });
})();
(() => { // blank scan bars
  const svg = $('#blankSvg'), W = 320, H = 150, m = { l: 122, r: 50, t: 18, b: 6 }, F = [0.0246, 0.0283, 0.0281, 0.0279], B = [0.0030, 0.0032, 0.0030, 0.0031];
  const X = v => m.l + v / 0.03 * (W - m.l - m.r), rowH = (H - m.t - m.b) / 4;
  S('rect', { x: m.l, y: 2, width: 10, height: 6, rx: 2, style: 'fill:var(--muted);opacity:.55' }, svg); S('text', { x: m.l + 14, y: 9, class: 'lbl-t' }, svg).textContent = 'flat field';
  S('rect', { x: m.l + 76, y: 2, width: 10, height: 6, rx: 2, style: 'fill:var(--teal)' }, svg); S('text', { x: m.l + 90, y: 9, class: 'lbl-t' }, svg).textContent = 'blank scan';
  DLAB.forEach((l, i) => {
    const y = m.t + i * rowH + 4;
    S('text', { x: m.l - 8, y: y + 12, class: 'lbl-t', 'text-anchor': 'end' }, svg).textContent = l;
    [[F[i], 'fill:var(--muted);opacity:.55', 'flat field'], [B[i], 'fill:var(--teal)', 'blank scan']].forEach(([v, st, nm], j) => {
      const yy = y + j * 9, r = S('rect', { x: m.l, y: yy, width: Math.max(2, X(v) - m.l), height: 7, rx: 2, style: st }, svg);
      S('text', { x: X(v) + 5, y: yy + 7, class: 'lbl-v', style: 'font-size:9.5px' }, svg).textContent = v.toFixed(4);
      r.addEventListener('pointermove', e => showTip(`<b>${l}</b><br>offset b, ${nm}: ${v.toFixed(4)} cm⁻¹`, e.clientX, e.clientY)); r.addEventListener('pointerleave', hideTip);
    });
  });
})();

/* ---------- citation ---------- */
(() => {
  const authors = 'Tiwari, Satyam and Sharma, Sushil and Beyene, Ermias Yitayew and Chug, Neha and Czerwi{\\\'n}ski, Eryk and Curceanu, Catalina and Das, Manish and Eliyan, Kavya Valsan and Jalali, Sharareh and Kacprzak, Krzysztof and Kaplanoglu, Tevfik and Kap{\\l}on, {\\L}ukasz and Kasperska, Kamila and Khreptak, Aleksander and Korcyl, Grzegorz and Kozik, Tomasz and Kubat, Karol and Kumar, Deepak and Kundu, Sumit Kumar and Lisowski, Edward and Lisowski, Filip and M{\\k{e}}drala-Sowa, Justyna and Moyo, Simbarashe and Mryka, Wiktor and Nied{\\\'z}wiecki, Szymon and Pandey, Piyush and Pandey, Anand and Porcelli, Alessio and Rachwa{\\l}, Bart{\\l}omiej and R{\\"a}dler, Martin and Skurzok, Magdalena and Szumlak, Tomasz and Tanty, Pooja and Tayefi Ardebili, Keyvan and Venadan, Anoop Kunimmal and St{\\k{e}}pie{\\\'n}, Ewa {\\L}ucja and Moskal, Pawe{\\l}';
  const bib = `@misc{Tiwari2026DSLOR,
  title         = {A proof-of-concept simulation study of detector-scattered
                   coincidences for attenuation map estimation in plastic
                   scintillator {PET}},
  author        = {${authors.replace(/ and /g, ' and\n                   ')}},
  year          = {2026},
  eprint        = {2612.04326},
  archivePrefix = {arXiv},
  primaryClass  = {physics.med-ph},
  doi           = {10.48550/arXiv.2612.04326},
  note          = {Submitted to IEEE Transactions on Radiation and Plasma Medical Sciences}
}`;
  $('#bib').textContent = bib;
  $('#bibCopy').onclick = async () => { try { await navigator.clipboard.writeText(bib); say('BibTeX copied'); } catch (e) { say('Could not copy'); } };
})();

/* ---------- theme + resize ---------- */
function redrawAll() { readColors(); hero.redraw(); anat.redraw(); lab.redraw(); const meta = $('meta[name=theme-color]'); if (meta) meta.content = C.dark ? '#0c1220' : '#f4f6fa'; }
window.__applyTheme = () => requestAnimationFrame(redrawAll);
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(redrawAll, 150); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(redrawAll);
redrawAll();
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
