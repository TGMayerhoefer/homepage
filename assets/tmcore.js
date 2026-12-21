// Shared core of the transmission (cuvette) apps (transmission-simulator.html, transmission-field-map.html,
// transmission-liquids.html): window materials, exact optics of a liquid layer between two thick windows, backgrounds,
// coherent or incoherent liquid layer. Needs trcore.js (window.TRC: complex numbers, plotting) and tmwin.js (window.TM_WIN).
// Physics checked against the independent reference site_src/tmcheck.py.
(function () {
  var T = typeof window !== 'undefined' && window.TRC ? window.TRC : (typeof require !== 'undefined' ? require('./trcore.js') : null);
  var W = (typeof window !== 'undefined' && window.TM_WIN) || (typeof require !== 'undefined' ? require('./tmwin.js') : {});
  var C = T.C, add = T.add, sub = T.sub, mul = T.mul, div = T.div, abs2 = T.abs2, cexp = T.cexp, qz = T.qz;

  // ---------- window materials: n(nu) from dispersion formulas, k(nu) from tables (log-interpolated) or models
  function lin(x, xs, ys, extrapLo) {
    var N = xs.length;
    if (x <= xs[0]) {
      if (!extrapLo) return ys[0];
      var j = 1; while (j < N - 1 && xs[j] - xs[0] < 40) j++;          // slope over ~40 cm-1 at the low end
      return ys[0] + (ys[j] - ys[0]) / (xs[j] - xs[0]) * (x - xs[0]);
    }
    if (x >= xs[N - 1]) return ys[N - 1];
    var lo = 0, hi = N - 1;
    while (hi - lo > 1) { var c = (lo + hi) >> 1; if (xs[c] > x) hi = c; else lo = c; }
    return ys[lo] + (ys[hi] - ys[lo]) * (x - xs[lo]) / (xs[hi] - xs[lo]);
  }
  function sell(nu, c0, P) { var x = Math.pow(1e4 / nu, 2), e = 1 + c0; for (var i = 0; i < P.length; i += 2) e += P[i] * x / (x - P[i + 1] * P[i + 1]); return Math.sqrt(e); }
  // CaF2 multiphonon edge: alpha = 3.6 cm-1 at 943 cm-1 (10.6 um; measured 3.3 and 4.1 cm-1), one decade per 217 cm-1
  function kCaF2edge(nu) { return 3.6 * Math.pow(10, (943 - nu) / 217) / (4 * Math.PI * nu); }
  var WIN = {
    caf2: { name: 'CaF₂', short: 'CaF2',
      n: function (nu) {
        var nLi = sell(Math.max(nu, 834), 0.33973, [0.69913, 0.09374, 0.11994, 21.18, 4.35181, 38.46]);   // Li 1980
        if (nu >= 1000) return nLi;
        var nK = lin(nu, W.caf2.nu, W.caf2.n);                                                           // Kaiser et al. 1962
        if (nu <= 834) return nK;
        var f = (nu - 834) / (1000 - 834); return f * nLi + (1 - f) * nK;
      },
      k: function (nu) { var ke = kCaF2edge(nu); return nu >= 1000 ? ke : Math.min(ke, Math.pow(10, lin(nu, W.caf2.nu, W.caf2.lk))); } },
    znse: { name: 'ZnSe', short: 'ZnSe',
      n: function (nu) { return sell(nu, 0, [4.45813734, 0.200859853, 0.467216334, 0.391371166, 2.89566290, 47.1362108]); },  // Tatian 1984
      k: function (nu) { return nu > W.znse.nu[W.znse.nu.length - 1] ? 0 : Math.pow(10, lin(nu, W.znse.nu, W.znse.lk, true)); } },     // Querry 1987
    si: { name: 'Si', short: 'Si',
      n: function (nu) { var x = Math.pow(1e4 / nu, 2); return Math.sqrt(11.67316 + 1 / x + 0.004482633 / (x - 1.108205 * 1.108205)); },  // Chandler-Horowitz 2005
      k: function (nu) { return Math.pow(10, lin(nu, W.si.nu, W.si.lk)); } },                                                         // Franta et al. 2017
  };
  function epsWin(id, nu) { var w = WIN[id], n = w.n(nu), k = Math.max(0, w.k(nu)); return [n * n - k * k, 2 * n * k]; }

  // ---------- optics of a stack in air with coherent (thin) and incoherent (thick) layers
  // Fresnel coefficients for the tangential field (s: E, p: H; book form), t = 1 + r
  function rI(pol, ei, ej, qi, qj) {
    if (pol === 's') return div(sub(qi, qj), add(qi, qj));
    var a = mul(ej, qi), b = mul(ei, qj); return div(sub(a, b), add(a, b));
  }
  // amplitude r, t of a coherent block: incoherent medium a | coherent layers | incoherent medium b
  function block(pol, k0, kx2, ea, layers, eb) {
    var media = [ea].concat(layers.map(function (l) { return l.e; })).concat([eb]), q = media.map(function (e) { return qz(e, kx2); });
    var M = [[C(1), C(0)], [C(0), C(1)]];
    for (var i = 0; i < media.length - 1; i++) {
      var r = rI(pol, media[i], media[i + 1], q[i], q[i + 1]), t = add(C(1), r), it = div(C(1), t);
      var I = [[it, mul(r, it)], [mul(r, it), it]];
      M = [[add(mul(M[0][0], I[0][0]), mul(M[0][1], I[1][0])), add(mul(M[0][0], I[0][1]), mul(M[0][1], I[1][1]))],
           [add(mul(M[1][0], I[0][0]), mul(M[1][1], I[1][0])), add(mul(M[1][0], I[0][1]), mul(M[1][1], I[1][1]))]];
      if (i + 1 < media.length - 1) {
        var d = k0 * layers[i].d, pm = cexp(mul(C(0, -1), [q[i + 1][0] * d, q[i + 1][1] * d])), pp = cexp(mul(C(0, 1), [q[i + 1][0] * d, q[i + 1][1] * d]));
        M = [[mul(M[0][0], pm), mul(M[0][1], pp)], [mul(M[1][0], pm), mul(M[1][1], pp)]];
      }
    }
    return { r: div(M[1][0], M[0][0]), t: div(C(1), M[0][0]) };
  }
  // transmittance (and reflectance) of air | layers | air; layer = { e: eps, d: thickness in um, inc: true for thick layers }.
  // Incoherent layers: intensities, coherent groups between them: amplitudes (Katsidis & Siapkas, Appl. Opt. 41, 3978 (2002)).
  function stack(pol, nu, th, layers) {
    var k0 = 2 * Math.PI * nu * 1e-4, kx2 = Math.pow(Math.sin(th), 2), AIR = C(1);
    var M = [[1, 0], [0, 1]], ea = AIR, grp = [];
    function mm(A, B) { return [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]], [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]]; }
    function close(eb) {
      var f = block(pol, k0, kx2, ea, grp, eb), b = block(pol, k0, kx2, eb, grp.slice().reverse(), ea);
      var tf = abs2(f.t), rf = abs2(f.r), rb = abs2(b.r), tt = abs2(mul(f.t, b.t)), rr = abs2(mul(f.r, b.r));
      M = mm(M, [[1 / tf, -rb / tf], [rf / tf, (tt - rr) / tf]]);
      grp = [];
    }
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (!L.inc) { grp.push(L); continue; }
      close(L.e);
      var a = Math.min(300, 2 * k0 * L.d * qz(L.e, kx2)[1]);           // intensity attenuation of one pass, capped (opaque)
      M = mm(M, [[Math.exp(a), 0], [0, Math.exp(-a)]]);
      ea = L.e;
    }
    close(AIR);
    return { T: 1 / M[0][0], R: M[1][0] / M[0][0] };
  }

  // the set-ups. o: { win, Dw (window thickness, mm), liq (eps of the liquid), d (um), inc (liquid layer incoherent) }
  function layersFor(kind, o, nu) {
    var ew = epsWin(o.win, nu), Dw = o.Dw * 1000;
    if (kind === 'open') return null;
    if (kind === 'win1') return [{ e: ew, d: Dw, inc: true }];
    if (kind === 'win2') return [{ e: ew, d: 2 * Dw, inc: true }];
    var el = kind === 'empty' ? C(1) : o.liq;
    if (kind === 'k0') { var nk = T.csqrt(o.liq); el = C(nk[0] * nk[0]); }
    return [{ e: ew, d: Dw, inc: true }, { e: el, d: o.d, inc: !!o.inc }, { e: ew, d: Dw, inc: true }];
  }
  // transmittance of a set-up, averaged over the angles AN and mixed with the polarization weights wS, wP
  function Tset(kind, o, nu, AN, wS, wP) {
    var L = layersFor(kind, o, nu);
    if (!L) return 1;
    var s = 0, same = AN.a.length === 1 && AN.a[0] === 0;
    for (var q = 0; q < AN.a.length; q++) {
      var ts = wS > 0 || same ? stack('s', nu, AN.a[q], L).T : 0, tp = same ? ts : (wP > 0 ? stack('p', nu, AN.a[q], L).T : 0);
      s += AN.w[q] * (wS * ts + wP * tp);
    }
    return s;
  }
  // Beer's law for the liquid layer: A = 4 pi nu Im(q) d log10(e), q in the liquid for the angle of incidence in air
  function ABeer(nu, AN, eL, d) {
    var a = 0;
    for (var q = 0; q < AN.a.length; q++) a += AN.w[q] * 4 * Math.PI * nu * qz(eL, Math.pow(Math.sin(AN.a[q]), 2))[1] * d * 1e-4 * Math.LOG10E;
    return a;
  }
  // grid step that resolves the fringes of a layer of optical thickness nd (um)
  function gridStep(nd) {
    var per = 1e4 / (2 * Math.max(nd, 1e-3));          // fringe period in cm-1
    return Math.max(0.05, Math.min(1.5, per / 14));
  }

  var KINDS = { open: 'open beam', empty: 'empty cuvette', win1: 'one window', win2: 'both windows, no gap', k0: 'same liquid with k = 0' };
  var api = { WIN: WIN, epsWin: epsWin, stack: stack, block: block, layersFor: layersFor, Tset: Tset, ABeer: ABeer, gridStep: gridStep, KINDS: KINDS };
  if (typeof window !== 'undefined') window.TMC = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
