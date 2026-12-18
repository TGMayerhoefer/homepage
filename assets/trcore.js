// Shared core of the transflection apps (transflection-simulator.html, transflection-field-map.html,
// transflection-liquids.html): complex numbers, exact optics of a film on a metal mirror, metals, plotting.
// Physics checked against the independent reference site_src/trcheck.py (transfer matrices in numpy).
(function () {
  // ---------- complex numbers as [re, im]
  function C(a, b) { return [a, b || 0]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function mul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function div(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function sc(a, s) { return [a[0] * s, a[1] * s]; }
  function cj(a) { return [a[0], -a[1]]; }
  function abs2(a) { return a[0] * a[0] + a[1] * a[1]; }
  function csqrt(a) { var r = Math.sqrt(Math.sqrt(abs2(a))), t = Math.atan2(a[1], a[0]) / 2; return [r * Math.cos(t), r * Math.sin(t)]; }
  function cexp(a) { var e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; }

  // ---------- materials
  // sample band: eps_inf + S^2 / (nu0^2 - nu^2 - i gamma nu)   (exp(-i omega t) convention, Im eps >= 0)
  function epsL(nu, p) { return add(C(p.einf), div(C(p.S * p.S), C(p.nu0 * p.nu0 - nu * nu, -p.g * nu))); }
  // metals: tabulated optical constants (trmetals.js, loaded before this file), monotone cubic (PCHIP) interpolation
  // of n and k in wavenumber; outside the table the end values are used
  function pchip(x, y) {
    var N = x.length, h = [], d = [], m = new Array(N).fill(0), i;
    for (i = 0; i < N - 1; i++) { h.push(x[i + 1] - x[i]); d.push((y[i + 1] - y[i]) / h[i]); }
    for (i = 1; i < N - 1; i++) if (d[i - 1] * d[i] > 0) { var w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    function edge(h0, h1, d0, d1) {
      var e = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(e) !== Math.sign(d0)) e = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(e) > Math.abs(3 * d0)) e = 3 * d0;
      return e;
    }
    m[0] = edge(h[0], h[1], d[0], d[1]); m[N - 1] = edge(h[N - 2], h[N - 3], d[N - 2], d[N - 3]);
    return function (t) {
      if (t <= x[0]) return y[0]; if (t >= x[N - 1]) return y[N - 1];
      var lo = 0, hi = N - 1;
      while (hi - lo > 1) { var c = (lo + hi) >> 1; if (x[c] > t) hi = c; else lo = c; }
      var hh = x[hi] - x[lo], u = (t - x[lo]) / hh, u1 = 1 - u;
      return (1 + 2 * u) * u1 * u1 * y[lo] + u * u1 * u1 * hh * m[lo] + u * u * (3 - 2 * u) * y[hi] + u * u * (u - 1) * hh * m[hi];
    };
  }
  var TAB = (typeof window !== 'undefined' && window.TR_METALS) || (typeof require !== 'undefined' ? require('./trmetals.js') : {});
  var METALS = { au: { name: 'gold' }, ag: { name: 'silver' }, al: { name: 'aluminium' }, cu: { name: 'copper' }, ideal: { name: 'ideal mirror' } };
  Object.keys(TAB).forEach(function (k) { var t = TAB[k]; METALS[k].ref = t.ref; METALS[k].n = pchip(t.nu, t.n); METALS[k].k = pchip(t.nu, t.k); });
  function epsMetal(id, nu) {
    var m = METALS[id];
    if (!m || !m.n) return null;                        // null = ideal mirror (perfect conductor)
    var n = m.n(nu), k = Math.max(0, m.k(nu));
    return [n * n - k * k, 2 * n * k];
  }

  // ---------- optics. Wave-vector components in units of k0 = 2 pi nu; incident medium real eps0 (air: 1).
  function qz(eps, kx2) {
    var q = csqrt(sub(eps, C(kx2)));
    if (q[1] < 0 || (Math.abs(q[1]) < 1e-15 && q[0] < 0)) q = [-q[0], -q[1]];
    return q;
  }
  // Fresnel coefficients in the book form (s: E field, p: H field / book convention); ej = null: perfect conductor
  function rif(pol, ei, ej, qi, qj) {
    if (ej === null) return pol === 's' ? C(-1) : C(1);
    if (pol === 's') return div(sub(qi, qj), add(qi, qj));
    var a = mul(ej, qi), b = mul(ei, qj);
    return div(sub(a, b), add(a, b));
  }
  // the mirror: a metal film of thickness mt (um) on glass (eps 2.25, transparent half-space), or, with mt falsy,
  // a metal half-space; em = null is the ideal mirror. Returns the reflection coefficient seen from inside medium ef.
  var GLASS = C(2.25);
  function rMirror(pol, nu, kx2, ef, qf, em, mt) {
    if (!em) return pol === 's' ? C(-1) : C(1);
    var qm = qz(em, kx2), r1 = rif(pol, ef, em, qf, qm);
    if (!(mt > 0)) return r1;
    var qg = qz(GLASS, kx2), r2 = rif(pol, em, GLASS, qm, qg);
    var b = 4 * Math.PI * nu * mt * 1e-4, ph = cexp([-b * qm[1], b * qm[0]]), t = mul(r2, ph);
    return div(add(r1, t), add(C(1), mul(r1, t)));
  }
  // reflection coefficient of incident medium (eps0) | film (eps f, thickness d in um) | mirror
  function rFilm(pol, nu, th, e0, ef, d, em, mt) {
    var kx2 = e0 * Math.pow(Math.sin(th), 2), E0 = C(e0);
    var q0 = qz(E0, kx2), qf = qz(ef, kx2);
    var r01 = rif(pol, E0, ef, q0, qf), r12 = rMirror(pol, nu, kx2, ef, qf, em, mt);
    var b = 4 * Math.PI * nu * d * 1e-4, ph = cexp([-b * qf[1], b * qf[0]]);   // exp(2 i k0 qf d)
    var t = mul(r12, ph);
    return div(add(r01, t), add(C(1), mul(r01, t)));
  }
  function RFilm(pol, nu, th, e0, ef, d, em, mt) { return abs2(rFilm(pol, nu, th, e0, ef, d, em, mt)); }
  // bare mirror (the reference of a transflection measurement)
  function RBare(pol, nu, th, e0, em, mt) {
    if (!em) return 1;
    var kx2 = e0 * Math.pow(Math.sin(th), 2), E0 = C(e0);
    return abs2(rMirror(pol, nu, kx2, E0, qz(E0, kx2), em, mt));
  }
  // transmittance of a free-standing film (thickness D in um) in the incident medium, all multiple reflections.
  // lnTFree returns ln T, computed without underflow (thick, strongly absorbing films give T far below 1e-300)
  function lnTFree(pol, nu, th, e0, ef, D) {
    var kx2 = e0 * Math.pow(Math.sin(th), 2), E0 = C(e0), q0 = qz(E0, kx2), qf = qz(ef, kx2);
    var r = rif(pol, E0, ef, q0, qf), r2 = mul(r, r);
    var b = 2 * Math.PI * nu * D * 1e-4, ph2 = cexp([-2 * b * qf[1], 2 * b * qf[0]]);   // exp(2 i k0 qf D)
    return Math.log(abs2(sub(C(1), r2))) - 2 * b * qf[1] - Math.log(abs2(sub(C(1), mul(r2, ph2))));
  }
  function TFree(pol, nu, th, e0, ef, D) { return Math.exp(lnTFree(pol, nu, th, e0, ef, D)); }
  // Beer's law for a path D through the film (refraction included): A = 4 pi nu Im(qf) D log10(e)
  function ABeer(nu, th, e0, ef, D) {
    var qf = qz(ef, e0 * Math.pow(Math.sin(th), 2));
    return 4 * Math.PI * nu * qf[1] * D * 1e-4 * Math.LOG10E;
  }

  // Gaussian spread of the angle of incidence (standard deviation sig, degrees): 31 nodes over +-3 sig;
  // negative angles are folded back (a cone around normal incidence)
  function angles(a0, sig) {
    if (!(sig > 0)) return { a: [a0 * Math.PI / 180], w: [1] };
    var n = 31, a = [], w = [], sw = 0;
    for (var i = 0; i < n; i++) {
      var x = -3 + 6 * i / (n - 1), g = Math.exp(-0.5 * x * x);
      a.push(Math.min(89.9, Math.abs(a0 + sig * x)) * Math.PI / 180); w.push(g); sw += g;
    }
    for (i = 0; i < n; i++) w[i] /= sw;
    return { a: a, w: w };
  }
  // one wavenumber: s and p reflectances (film and bare mirror), averaged over the angular spread,
  // and the transflection absorbance for the effective polarization weights wS, wP
  function trans(nu, AN, e0, ef, d, em, wS, wP, mt) {
    var Rs = 0, Rp = 0, Bs = 0, Bp = 0;
    for (var q = 0; q < AN.a.length; q++) {
      var th = AN.a[q], w = AN.w[q];
      Rs += w * RFilm('s', nu, th, e0, ef, d, em, mt); Rp += w * RFilm('p', nu, th, e0, ef, d, em, mt);
      Bs += w * RBare('s', nu, th, e0, em, mt); Bp += w * RBare('p', nu, th, e0, em, mt);
    }
    Rs = Math.max(1e-12, Rs); Rp = Math.max(1e-12, Rp);
    return { Rs: Rs, Rp: Rp, Bs: Bs, Bp: Bp, A: -Math.log10((wS * Rs + wP * Rp) / (wS * Bs + wP * Bp)),
      As: -Math.log10(Rs / Bs), Ap: -Math.log10(Rp / Bp) };
  }
  // transmission of the same material: free-standing film of thickness D, same angles and polarization
  function transm(nu, AN, e0, ef, D, wS, wP) {
    // log-sum-exp over angles and polarizations, so that very small transmittances stay exact
    var L = [], W = [];
    for (var q = 0; q < AN.a.length; q++) {
      if (wS > 0) { L.push(lnTFree('s', nu, AN.a[q], e0, ef, D)); W.push(AN.w[q] * wS); }
      if (wP > 0) { L.push(lnTFree('p', nu, AN.a[q], e0, ef, D)); W.push(AN.w[q] * wP); }
    }
    var m = Math.max.apply(null, L), s = 0;
    for (var i = 0; i < L.length; i++) s += W[i] * Math.exp(L[i] - m);
    return -(m + Math.log(s)) * Math.LOG10E;
  }
  function beer(nu, AN, e0, ef, D) {
    var a = 0;
    for (var q = 0; q < AN.a.length; q++) a += AN.w[q] * ABeer(nu, AN.a[q], e0, ef, D);
    return a;
  }

  // ---------- DOM and plotting helpers (same look as the ATR simulator)
  function fmt(v, d) { return v.toFixed(d).replace('-', '−'); }
  function mi(t) { return '<tspan class="mi">' + t + '</tspan>'; }
  function sbp(b, s, suf) { return b + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4">' + suf + '</tspan>'; }
  function sb(b, s) { return b + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4"> </tspan>'; }
  function nice(span, n) { var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
  function ticks(a, b, n) {
    var lo = Math.min(a, b), hi = Math.max(a, b), st = nice(hi - lo, n), r = [];
    if (!(hi > lo) || !isFinite(st) || st <= 0) return { t: [lo], st: 1 };
    for (var t = Math.ceil(lo / st) * st, c = 0; t <= hi + st * 1e-6 && c < 60; t += st, c++) r.push(+t.toFixed(10));
    return { t: r, st: st };
  }
  function tf(st) { var d = st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(st))); return function (v) { return fmt(Math.abs(v) < st * 1e-6 ? 0 : v, d); }; }

  // plot into <svg viewBox="0 0 W H">; o.x0 is drawn on the left (wavenumber plots: x0 = high wavenumber)
  function plot(svg, o) {
    var vb = svg.viewBox.baseVal, W = vb.width, H = vb.height;
    var L = 62, R = 58, Tm = 34, B = 44;
    function X(v) { return L + (v - o.x0) / (o.x1 - o.x0) * (W - L - R); }
    function Y(v, a) { a = a || o; var y = Math.min(Math.max(v, a.y0 - (a.y1 - a.y0) * 0.02), a.y1 + (a.y1 - a.y0) * 0.02); return Tm + (a.y1 - y) / (a.y1 - a.y0) * (H - Tm - B); }
    var s = '', yt = ticks(o.y0, o.y1, 5), xt = ticks(o.x0, o.x1, 7), yf = tf(yt.st), xf = o.xfmt || tf(xt.st);
    yt.t.forEach(function (t) {
      s += '<line class="grid" x1="' + L + '" y1="' + Y(t) + '" x2="' + (W - R) + '" y2="' + Y(t) + '"/>';
      s += '<text class="tick" x="' + (L - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + yf(t) + '</text>';
    });
    xt.t.forEach(function (t) {
      s += '<line class="ax" x1="' + X(t) + '" y1="' + (H - B) + '" x2="' + X(t) + '" y2="' + (H - B + 5) + '"/>';
      s += '<text class="tick" x="' + X(t) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + xf(t) + '</text>';
    });
    s += '<line class="ax" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
    s += '<line class="ax" x1="' + L + '" y1="' + Tm + '" x2="' + L + '" y2="' + (H - B) + '"/>';
    s += '<text class="lab" x="' + ((L + W - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + o.xlab + '</text>';
    s += '<text class="lab" transform="translate(15,' + ((Tm + H - B) / 2) + ') rotate(-90)" text-anchor="middle">' + o.ylab + '</text>';
    if (o.right) {
      var r = o.right, rt = ticks(r.y0, r.y1, 5), rf = tf(rt.st);
      s += '<line class="ax" x1="' + (W - R) + '" y1="' + Tm + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
      rt.t.forEach(function (t) { s += '<text class="tick k-x" x="' + (W - R + 8) + '" y="' + (Y(t, r) + 4) + '">' + rf(t) + '</text>'; });
      s += '<text class="lab k-x" transform="translate(' + (W - 10) + ',' + ((Tm + H - B) / 2) + ') rotate(90)" text-anchor="middle">' + r.lab + '</text>';
    }
    (o.bands || []).forEach(function (b) {
      var xa = X(b[0]), xb = X(b[1]);
      s += '<rect class="band" x="' + Math.min(xa, xb) + '" y="' + Tm + '" width="' + Math.abs(xb - xa) + '" height="' + (H - Tm - B) + '"/>';
    });
    function path(xs, ys, a) {
      var d = '';
      for (var i = 0; i < xs.length; i++) if (isFinite(ys[i])) d += (d ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(ys[i], a).toFixed(1);
      return d;
    }
    (o.vlines || []).forEach(function (v) {
      s += '<line class="' + v.cls + '" x1="' + X(v.x) + '" y1="' + Tm + '" x2="' + X(v.x) + '" y2="' + (H - B) + '"/>';
      if (v.t) s += '<text class="key ' + (v.k || '') + '" x="' + (X(v.x) + 5) + '" y="' + (Tm + 13) + '">' + v.t + '</text>';
    });
    if (o.vline != null) s += '<line class="live-l" x1="' + X(o.vline) + '" y1="' + Tm + '" x2="' + X(o.vline) + '" y2="' + (H - B) + '"/>';
    (o.series || []).forEach(function (c) { s += '<path class="' + c.cls + '" d="' + path(c.x, c.y) + '"/>'; });
    if (o.right) (o.right.series || []).forEach(function (c) { s += '<path class="' + c.cls + '" d="' + path(c.x, c.y, o.right) + '"/>'; });
    (o.dots || []).forEach(function (d) { s += '<circle class="' + d.cls + '" cx="' + X(d.x) + '" cy="' + Y(d.y) + '" r="4.5"/>'; });
    if (o.legend) {
      var lx = L;
      o.legend.forEach(function (g) {
        s += '<line class="' + g.cls + '" x1="' + lx + '" y1="14" x2="' + (lx + 22) + '" y2="14"/>';
        s += '<text class="key ' + g.k + '" x="' + (lx + 28) + '" y="19">' + g.t + '</text>';
        lx += 28 + Math.max(g.w, g.t.replace(/<[^>]+>/g, '').length * 7.4 + 8);
      });
    }
    svg.innerHTML = s;
  }
  function refine(xs, ys, j) {
    if (j > 0 && j < ys.length - 1) {
      var a = ys[j - 1], b = ys[j], c = ys[j + 1], den = a - 2 * b + c;
      if (den < 0) { var dx = 0.5 * (a - c) / den; return { x: xs[j] + dx * (xs[1] - xs[0]), y: b - 0.25 * (a - c) * dx }; }
    }
    return { x: xs[j], y: ys[j] };
  }
  function peak(xs, ys) { var j = 0; for (var i = 1; i < ys.length; i++) if (ys[i] > ys[j]) j = i; return refine(xs, ys, j); }
  // the maximum of the same band in another curve: climb uphill from x0
  function peakNear(xs, ys, x0) {
    var j = Math.round((x0 - xs[0]) / (xs[1] - xs[0])); j = Math.max(0, Math.min(ys.length - 1, j));
    for (var c = 0; c < 100000; c++) { if (j > 0 && ys[j - 1] > ys[j]) j--; else if (j < ys.length - 1 && ys[j + 1] > ys[j]) j++; else break; }
    return refine(xs, ys, j);
  }
  function stickyTop(root) { var h = document.querySelector('.site-head'); root.style.setProperty('--as-top', ((h ? h.offsetHeight : 100) + 12) + 'px'); }
  function sizeSvg(svg, H, px) {
    var cw = svg.clientWidth || 680, W = cw > 720 ? Math.max(680, Math.round(H * cw / px)) : Math.max(460, Math.min(680, Math.round(cw * 1.45)));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  }
  function lenTxt(um) { return um < 0.1 ? fmt(um * 1000, 0) + ' nm' : um < 1 ? fmt(um, 2) + ' µm' : fmt(um, um < 10 ? 2 : 1) + ' µm'; }
  function presets(root, after) {
    root.querySelectorAll('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = JSON.parse(b.getAttribute('data-preset'));
        Object.keys(v).forEach(function (k) {
          var e = document.getElementById(k); if (!e) return;
          if (e.type === 'checkbox' || e.type === 'radio') e.checked = v[k]; else e.value = v[k];
        });
        after();
      });
    });
  }

  var api = { C: C, add: add, sub: sub, mul: mul, div: div, sc: sc, cj: cj, abs2: abs2, csqrt: csqrt, cexp: cexp,
    epsL: epsL, METALS: METALS, epsMetal: epsMetal, qz: qz, rif: rif, rMirror: rMirror, rFilm: rFilm, RFilm: RFilm, RBare: RBare, TFree: TFree, lnTFree: lnTFree,
    ABeer: ABeer, angles: angles, trans: trans, transm: transm, beer: beer,
    fmt: fmt, mi: mi, sbp: sbp, sb: sb, ticks: ticks, tf: tf, plot: plot, peak: peak, peakNear: peakNear,
    stickyTop: stickyTop, sizeSvg: sizeSvg, lenTxt: lenTxt, presets: presets };
  if (typeof window !== 'undefined') window.TRC = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
