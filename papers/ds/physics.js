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
