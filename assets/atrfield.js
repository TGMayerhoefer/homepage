// Interactive ATR field map (atr-field-map.html). Transcribed from the Field Map tab (7a) of the ATR Workbench:
// monochromatic plane wave, IRE | optional middle layer m | half-space 2, exact boundary conditions, s or p.
// Fields relative to a unit incident amplitude |E0| = 1 for both polarizations. Colours as the page banners.
// Physics checked against site_src/atrfield_check.py.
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

  // ---------- physics
  function epsL(nu, p) { return add(C(p.einf), div(C(p.S * p.S), C(p.nu0 * p.nu0 - nu * nu, -p.g * nu))); }
  // normal wave-vector component in units of k0 = 2 pi nu; branch with Im >= 0 (decaying or outgoing)
  function qz(eps, kx2) {
    var q = csqrt(sub(eps, C(kx2)));
    if (q[1] < 0 || (Math.abs(q[1]) < 1e-15 && q[0] < 0)) q = [-q[0], -q[1]];
    return q;
  }
  // reflection coefficient for the TANGENTIAL electric field component (E_y for s, E_x for p); t = 1 + r
  function rt(pol, ei, ej, qi, qj) {
    if (pol === 's') return div(sub(qi, qj), add(qi, qj));
    var a = mul(ei, qj), b = mul(ej, qi);
    return div(sub(a, b), add(a, b));
  }
  // geometry g: { n1, al (rad), nu (cm-1), e2 (complex, half-space), em (complex, middle layer) or null, l (um) }
  // returns amplitudes of the tangential field: medium 1: inc + r, layer: A e^{ikz} + B e^{-ikz} (z from 0), medium 2: T e^{ik(z-l)}
  function solve(pol, g) {
    var k0 = 2 * Math.PI * g.nu * 1e-4, kx = g.n1 * Math.sin(g.al), kx2 = kx * kx, e1 = C(g.n1 * g.n1);
    var q1 = qz(e1, kx2), q2 = qz(g.e2, kx2), s = { pol: pol, k0: k0, kx: kx, e1: e1, e2: g.e2, q1: q1, q2: q2, l: 0 };
    s.inc = pol === 's' ? C(1) : C(Math.cos(g.al));        // unit amplitude |E0| = 1: tangential part cos(alpha) for p
    if (!g.em || !(g.l > 0)) {
      s.r = rt(pol, e1, g.e2, q1, q2); s.T = add(C(1), s.r); s.em = null;
    } else {
      var qm = qz(g.em, kx2), r1m = rt(pol, e1, g.em, q1, qm), rm2 = rt(pol, g.em, g.e2, qm, q2);
      var ph = cexp(sc(mul(C(0, 1), qm), 2 * k0 * g.l)), den = add(C(1), mul(mul(r1m, rm2), ph));
      s.r = div(add(r1m, mul(rm2, ph)), den);
      s.A = div(add(C(1), r1m), den); s.B = mul(mul(s.A, rm2), ph);
      s.T = mul(mul(s.A, add(C(1), rm2)), cexp(sc(mul(C(0, 1), qm), k0 * g.l)));
      s.em = g.em; s.qm = qm; s.l = g.l;
    }
    s.R = abs2(s.r);
    return s;
  }
  // fields at depth z (um): E = [Ex, Ey, Ez], H = [Hx, Hy, Hz] (H in units of k0 / (omega mu0)), eps there; x-dependence exp(i k0 kx x)
  function fieldAt(s, z) {
    var parts, eps;
    if (z < 0) { parts = [[s.inc, s.q1, 1, z], [mul(s.r, s.inc), s.q1, -1, z]]; eps = s.e1; }
    else if (s.em && z <= s.l) { parts = [[mul(s.A, s.inc), s.qm, 1, z], [mul(s.B, s.inc), s.qm, -1, z]]; eps = s.em; }
    else { parts = [[mul(s.T, s.inc), s.q2, 1, z - s.l]]; eps = s.e2; }
    var E = [C(0), C(0), C(0)], H = [C(0), C(0), C(0)];
    parts.forEach(function (w) {
      var q = sc(w[1], w[2]), ph = mul(w[0], cexp(sc(mul(C(0, 1), q), s.k0 * w[3])));
      if (s.pol === 's') { E[1] = add(E[1], ph); H[0] = sub(H[0], mul(q, ph)); H[2] = add(H[2], sc(ph, s.kx)); }
      else {
        var qq = abs2(q) < 1e-24 ? C(1e-12) : q;
        E[0] = add(E[0], ph); E[2] = sub(E[2], sc(div(ph, qq), s.kx)); H[1] = add(H[1], div(mul(eps, ph), qq));
      }
    });
    var I = abs2(E[0]) + abs2(E[1]) + abs2(E[2]), q1 = s.q1[0];
    return {
      E: E, I: I,
      Sz: (mul(E[0], cj(H[1]))[0] - mul(E[1], cj(H[0]))[0]) / q1,         // normal energy flow / incident normal flow
      Sx: (mul(E[1], cj(H[2]))[0] - mul(E[2], cj(H[1]))[0]) / q1,         // flow along the interface, same units
      P: s.k0 * Math.max(0, eps[1]) * I / q1,                              // absorbed fraction of the incident power per um
    };
  }

  // ---------- IRE dispersion n1(nu), as in the ATR Workbench (materials.py); identical to atrsim.js
  var DIA_NU = [1000.0, 1613.1, 3226.2, 4839.3, 6452.4, 8065.5, 9678.7, 11291.8, 12904.9, 14518.0, 16131.1, 17744.2, 19357.3, 20970.4,
    22583.5, 24196.6, 25809.7, 27422.9, 29036.0, 30649.1, 32262.2, 33875.3, 35488.4, 37101.5, 38714.6, 40327.7, 41940.8, 43553.9, 45167.1];
  var DIA_N = [2.377833, 2.378176, 2.378521, 2.383241, 2.387783, 2.388125, 2.390523, 2.400035, 2.406202, 2.406543, 2.411429, 2.420857,
    2.427076, 2.431479, 2.441252, 2.455052, 2.464987, 2.473324, 2.487867, 2.505813, 2.523632, 2.541324, 2.560885, 2.581765, 2.605957,
    2.638736, 2.666955, 2.690742, 2.727706];
  function interp(x, xs, ys) {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
    var j = 1; while (xs[j] < x) j++;
    return ys[j - 1] + (ys[j] - ys[j - 1]) * (x - xs[j - 1]) / (xs[j] - xs[j - 1]);
  }
  var IRE = {
    dia: function (nu) { return interp(nu, DIA_NU, DIA_N); },
    znse: function (nu) { var x = Math.pow(1e4 / nu, 2);
      return Math.sqrt(1 + 4.45813734 * x / (x - 0.200859853 * 0.200859853) + 0.467216334 * x / (x - 0.391371166 * 0.391371166) + 2.89566290 * x / (x - 47.1362108 * 47.1362108)); },
    ge: function (nu) { var x = Math.pow(1e4 / nu, 2);
      return Math.sqrt(1 + 0.4886331 * x / (x - 1.393959 * 1.393959) + 14.5142535 * x / (x - 0.1626427 * 0.1626427) + 0.0091224 * x / (x - 752.190 * 752.190)); },
    si: function (nu) { var x = Math.pow(1e4 / nu, 2); return Math.sqrt(11.67316 + 1 / x + 0.004482633 / (x - 1.108205 * 1.108205)); },
    zns: function (nu) { var x = Math.pow(1e4 / nu, 2); return Math.sqrt(8.393 + 0.14383 / (x - 0.2421 * 0.2421) + 4430.99 / (x - 36.71 * 36.71)); },
    krs5: function (nu) { var x = Math.pow(1e4 / nu, 2);
      return Math.sqrt(1 + 1.8293958 * x / (x - 0.0225) + 1.6675593 * x / (x - 0.0625) + 1.1210424 * x / (x - 0.1225) + 0.04513366 * x / (x - 0.2025) + 12.380234 * x / (x - 27089.737)); },
  };
  var CUTOFF = { dia: 0, znse: 520, ge: 575, si: 1500, zns: 700, krs5: 250 };
  var IRE_NAME = { dia: 'diamond', znse: 'ZnSe', ge: 'germanium', si: 'silicon', zns: 'ZnS', krs5: 'KRS-5' };

  // exposed for automated checks only
  if (typeof window !== 'undefined') window.__atrfield = { solve: solve, fieldAt: fieldAt, epsL: epsL, IRE: IRE };
  if (typeof document === 'undefined') return;
  var root = document.querySelector('[data-atrfield]');
  if (!root) return;

  // ---------- colours of the page banners (site_src/banners.py)
  var POS = [[0, [11, 14, 19]], [0.25, [90, 0, 22]], [0.5, [190, 24, 40]], [0.75, [255, 110, 50]], [1, [255, 220, 110]]];
  var NEG = [[0, [11, 14, 19]], [0.35, [30, 30, 90]], [0.7, [60, 120, 220]], [1, [120, 220, 255]]];
  function ramp(v, st) {
    for (var i = 1; i < st.length; i++) if (v <= st[i][0]) {
      var a = st[i - 1], b = st[i], f = (v - a[0]) / (b[0] - a[0]);
      return [a[1][0] + (b[1][0] - a[1][0]) * f, a[1][1] + (b[1][1] - a[1][1]) * f, a[1][2] + (b[1][2] - a[1][2]) * f];
    }
    return st[st.length - 1][1];
  }
  var NL = 1024, LUT = new Uint8ClampedArray(NL * 3);          // v in [-1, 1]
  for (var i = 0; i < NL; i++) {
    var v = -1 + 2 * i / (NL - 1), c = v >= 0 ? ramp(v, POS) : ramp(-v, NEG);
    LUT[3 * i] = c[0]; LUT[3 * i + 1] = c[1]; LUT[3 * i + 2] = c[2];
  }

  // ---------- DOM helpers
  function $(id) { return document.getElementById(id); }
  function val(id) { return parseFloat($(id).value); }
  function out(id, t) { var e = $(id); if (e) e.textContent = t; }
  function fmt(v, d) { return v.toFixed(d).replace('-', '−'); }
  function nice(span, n) { var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
  function ticks(a, b, n) {
    var lo = Math.min(a, b), hi = Math.max(a, b), st = nice(hi - lo, n), r = [];
    if (!(hi > lo) || !isFinite(st) || st <= 0) return { t: [lo], st: 1 };
    for (var t = Math.ceil(lo / st) * st, c = 0; t <= hi + st * 1e-6 && c < 50; t += st, c++) r.push(+t.toFixed(10));
    return { t: r, st: st };
  }
  function tf(st) { var d = st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(st))); return function (v) { return fmt(Math.abs(v) < st * 1e-6 ? 0 : v, d); }; }
  function mi(t) { return '<tspan class="mi">' + t + '</tspan>'; }
  function sbp(b, s) { return b + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4">​</tspan>'; }

  var canvas = $('af-canvas'), ctx = canvas.getContext('2d'), ov = $('af-ov'), prof = $('af-prof'), strip = $('af-strip');
  var M = { L: 54, R: 12, T: 12, B: 40 };     // plot box inside the map figure (CSS px)
  var st = null, playing = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), tau = 0, tPrev = null, visible = true;

  function params() {
    var ire = $('af-ire').value, nc = val('af-n1'), nu = val('af-nu');
    var pol = (document.querySelector('input[name="af-pol"]:checked') || {}).value || 's';
    var kind = (document.querySelector('input[name="af-kind"]:checked') || {}).value || 'band';
    var p = {
      ire: ire, n1: ire === 'custom' ? nc : IRE[ire](nu), nu: nu, alDeg: val('af-al'), pol: pol,
      phi: pol === 's' ? 0 : pol === 'p' ? 90 : val('af-phi'), kind: kind,
      S: val('af-S'), nu0: val('af-nu0'), g: val('af-g'), einf: val('af-einf'), ns: val('af-ns'), ks: val('af-ks'),
      geo: $('af-geo').value, l: Math.pow(10, val('af-l')), nt: val('af-nt'), zoom: Math.pow(2, val('af-zoom')),
      show: (document.querySelector('input[name="af-show"]:checked') || {}).value || 'E', comp: $('af-comp').value,
    };
    p.al = p.alDeg * Math.PI / 180;
    p.es = epsAt(p, nu);
    return p;
  }
  function epsAt(p, nu) {
    if (p.kind === 'band') return epsL(nu, p);
    return [p.ns * p.ns - p.ks * p.ks, 2 * p.ns * p.ks];
  }
  function geom(p, nu, es, n1) {
    var et = C(p.nt * p.nt);
    if (p.geo === 'layer') return { n1: n1, al: p.al, nu: nu, em: es, e2: et, l: p.l };       // sample layer m, transparent medium 2 above
    if (p.geo === 'gap') return { n1: n1, al: p.al, nu: nu, em: et, e2: es, l: p.l };         // transparent gap m, sample half-space 2
    return { n1: n1, al: p.al, nu: nu, em: null, e2: es, l: 0 };
  }

  // ---------- compute the field on the z grid
  function compute() {
    var p = params(), g = geom(p, p.nu, p.es, p.n1);
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS;
    var sS = solve('s', g), sP = solve('p', g);
    // view window: about 1.2 vacuum wavelengths, interface at 40 % from the top, layer always visible
    var lam = 1e4 / p.nu, H = 1.2 * lam / p.zoom;
    var z0 = -0.4 * H, z1 = Math.max(0.6 * H, (g.l || 0) + 0.3 * H);
    var w = canvas.clientWidth - M.L - M.R, h = canvas.clientHeight - M.T - M.B;
    var nz = Math.max(60, Math.round(h)), z = [], f = [], I = [], Sz = [], Sx = [], P = [];
    var mixed = p.pol === 'mix', one = p.pol === 'p' ? sP : sS;
    for (var j = 0; j < nz; j++) {
      var zz = z0 + (z1 - z0) * (j + 0.5) / nz, a = fieldAt(sS, zz), b = fieldAt(sP, zz);
      z.push(zz);
      I.push(wS * a.I + wP * b.I); Sz.push(wS * a.Sz + wP * b.Sz); Sx.push(wS * a.Sx + wP * b.Sx); P.push(wS * a.P + wP * b.P);
      if (!mixed) { var fo = p.pol === 'p' ? b : a; f.push(p.pol === 's' ? fo.E[1] : (p.comp === 'z' ? fo.E[2] : fo.E[0])); }
    }
    st = { p: p, g: g, z: z, z0: z0, z1: z1, x1: (z1 - z0) * w / h, f: f, I: I, Sz: Sz, Sx: Sx, P: P, kx: one.kx, k0: one.k0,
      R: wS * sS.R + wP * sP.R, Rs: sS.R, Rp: sP.R, w: w, h: h, mixed: mixed };
    var m = 0; f.forEach(function (c) { m = Math.max(m, Math.sqrt(abs2(c))); }); st.fmax = m || 1;
  }

  // ---------- drawing
  var img = null;
  function sizeCanvas() {
    var cw = canvas.clientWidth, ch = canvas.clientHeight, sx = Math.max(1, Math.round(cw - M.L - M.R)), sy = Math.max(1, Math.round(ch - M.T - M.B));
    var dpr = Math.min(1.5, window.devicePixelRatio || 1);
    var W = Math.round(sx * dpr), Hh = Math.round(sy * dpr);
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    if (!img || img.width !== W || img.height !== Hh) img = ctx.createImageData(W, Hh);
    return dpr;
  }
  function quantity() {
    var p = st.p;
    if (p.show === 'E' && !st.mixed) return null;
    return p.show === 'I' ? st.I : p.show === 'Sz' ? st.Sz : p.show === 'Sx' ? st.Sx : p.show === 'P' ? st.P : st.I;
  }
  function draw() {
    if (!st) return;
    var dpr = sizeCanvas(), W = img.width, Hh = img.height, d = img.data, nz = st.z.length, q = quantity();
    var cosT = new Float32Array(W), sinT = new Float32Array(W);
    if (!q) for (var i = 0; i < W; i++) { var th = st.k0 * st.kx * (st.x1 * (i + 0.5) / W) - tau; cosT[i] = Math.cos(th); sinT[i] = Math.sin(th); }
    var mx = 0, signed = false;
    if (q) { q.forEach(function (v) { mx = Math.max(mx, Math.abs(v)); }); if (!(mx > 1e-9)) mx = 1; q.forEach(function (v) { if (v < -1e-3 * mx) signed = true; }); }
    for (var y = 0; y < Hh; y++) {
      var j = Math.min(nz - 1, Math.floor(y * nz / Hh)), base = y * W * 4;
      if (q) {
        var v = signed ? q[j] / mx : -1 + 2 * Math.max(0, q[j]) / mx;
        if (!signed) v = Math.max(0, q[j]) / mx;
        var li = Math.max(0, Math.min(NL - 1, Math.round((v + 1) / 2 * (NL - 1)))) * 3;
        for (var x = 0; x < W; x++) { var o = base + 4 * x; d[o] = LUT[li]; d[o + 1] = LUT[li + 1]; d[o + 2] = LUT[li + 2]; d[o + 3] = 255; }
      } else {
        var fr = st.f[j][0] / st.fmax, fi = st.f[j][1] / st.fmax;
        for (x = 0; x < W; x++) {
          var u = fr * cosT[x] - fi * sinT[x], k = Math.max(0, Math.min(NL - 1, Math.round((u + 1) / 2 * (NL - 1)))) * 3, o2 = base + 4 * x;
          d[o2] = LUT[k]; d[o2 + 1] = LUT[k + 1]; d[o2 + 2] = LUT[k + 2]; d[o2 + 3] = 255;
        }
      }
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.putImageData(img, Math.round(M.L * dpr), Math.round(M.T * dpr));
    drawProfileCurve(q, mx, signed);
  }
  function Zy(z) { return M.T + (z - st.z0) / (st.z1 - st.z0) * st.h; }
  function overlay() {
    var cw = canvas.clientWidth, ch = canvas.clientHeight, s = '', p = st.p;
    ov.setAttribute('viewBox', '0 0 ' + cw + ' ' + ch);
    var zt = ticks(st.z0, st.z1, Math.max(3, Math.min(7, st.h / 60))), zf = tf(zt.st), xt = ticks(0, st.x1, Math.max(2, Math.min(8, st.w / 75))), xf = tf(xt.st);
    zt.t.forEach(function (t) { var y = Zy(t); s += '<line class="ax" x1="' + (M.L - 5) + '" y1="' + y + '" x2="' + M.L + '" y2="' + y + '"/><text class="tick" x="' + (M.L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + zf(t) + '</text>'; });
    xt.t.forEach(function (t) { var x = M.L + t / st.x1 * st.w; s += '<line class="ax" x1="' + x + '" y1="' + (M.T + st.h) + '" x2="' + x + '" y2="' + (M.T + st.h + 5) + '"/><text class="tick" x="' + x + '" y="' + (M.T + st.h + 18) + '" text-anchor="middle">' + xf(t) + '</text>'; });
    s += '<rect class="frame" x="' + M.L + '" y="' + M.T + '" width="' + st.w + '" height="' + st.h + '"/>';
    s += '<text class="lab" x="' + (M.L + st.w / 2) + '" y="' + (ch - 4) + '" text-anchor="middle">' + mi('x') + ' / µm</text>';
    s += '<text class="lab" transform="translate(14,' + (M.T + st.h / 2) + ') rotate(-90)" text-anchor="middle">' + mi('z') + ' / µm</text>';
    // interfaces and region labels
    var bounds = [0].concat(st.g.l > 0 ? [st.g.l] : []);
    bounds.forEach(function (b) { if (b > st.z0 && b < st.z1) { var y = Zy(b); s += '<line class="iface" x1="' + M.L + '" y1="' + y + '" x2="' + (M.L + st.w) + '" y2="' + y + '"/>'; } });
    var lab = [['IRE  ε₁', st.z0]];
    if (p.geo === 'layer') lab.push(['sample layer m  εₘ', 0], ['medium 2, n = ' + p.nt.toFixed(2), st.g.l]);
    else if (p.geo === 'gap') lab.push(['gap m, n = ' + p.nt.toFixed(2), 0], ['sample  ε₂', st.g.l]);
    else lab.push(['sample  ε₂', 0]);
    lab.forEach(function (a, i) { var y = Zy(a[1]), yEnd = i + 1 < lab.length ? Zy(lab[i + 1][1]) : M.T + st.h; if (yEnd - Math.max(M.T, y) > 24) s += '<text class="reg" x="' + (M.L + st.w - 10) + '" y="' + (Math.max(M.T, y) + 18) + '" text-anchor="end">' + a[0] + '</text>'; });
    // incident and reflected directions (schematic)
    var ax = M.L + Math.min(70, st.w * 0.12), ay = Zy(0), len = Math.min(70, (ay - M.T) * 0.8), sa = Math.sin(p.al), ca = Math.cos(p.al);
    if (len > 20) {
      var x0 = ax, y0 = ay - len * ca, x1 = ax + len * sa, x2 = x1 + len * sa;
      s += '<g class="arr"><line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x1 - 3 * sa) + '" y2="' + (ay - 3 * ca) + '"/><line x1="' + x1 + '" y1="' + ay + '" x2="' + x2 + '" y2="' + y0 + '"/>';
      s += arrowHead(x1, ay, sa, ca) + arrowHead(x2, y0, sa, -ca) + '</g>';
      s += '<path class="arc" d="M' + x1 + ',' + (ay - 24) + ' A24,24 0 0 0 ' + (x1 - 24 * sa) + ',' + (ay - 24 * ca) + '"/>';
      s += '<text class="reg" x="' + (x1 - 9 * sa - 4) + '" y="' + (ay - 30) + '" text-anchor="end">α</text>';
    }
    ov.innerHTML = s;
  }
  function arrowHead(x, y, sa, ca) {
    var bx = x - 9 * sa, by = y - 9 * ca, px = 4 * ca, py = -4 * sa;
    return '<path class="ah" d="M' + x + ',' + y + 'L' + (bx + px) + ',' + (by + py) + 'L' + (bx - px) + ',' + (by - py) + 'Z"/>';
  }

  // ---------- profile beside the map: the quantity as a function of z (shares the z axis)
  var profStatic = '';
  function profileFrame(q, mx, signed) {
    var W = prof.clientWidth || 180, Hp = canvas.clientHeight;
    prof.setAttribute('viewBox', '0 0 ' + W + ' ' + Hp);
    var L = 10, R = 12, lo = q ? (signed ? -mx : 0) : -1, hi = q ? mx : 1, s = '';
    function X(v) { return L + (v - lo) / (hi - lo) * (W - L - R); }
    var t = ticks(lo, hi, W < 140 ? 2 : 4), f = tf(t.st);
    t.t.forEach(function (v) { s += '<line class="grid" x1="' + X(v) + '" y1="' + M.T + '" x2="' + X(v) + '" y2="' + (M.T + st.h) + '"/><text class="tick" x="' + X(v) + '" y="' + (M.T + st.h + 18) + '" text-anchor="middle">' + f(v) + '</text>'; });
    [0].concat(st.g.l > 0 ? [st.g.l] : []).forEach(function (b) { if (b > st.z0 && b < st.z1) s += '<line class="iface" x1="' + L + '" y1="' + Zy(b) + '" x2="' + (W - R) + '" y2="' + Zy(b) + '"/>'; });
    var labs = { E: q ? '' : (st.p.pol === 's' ? 'Re ' + sbp(mi('E'), 'y') : 'Re ' + sbp(mi('E'), st.p.comp)) + ' / |' + sbp(mi('E'), 'max') + '|', I: '|' + mi('E') + '|² / |' + sbp(mi('E'), '0') + '|²', Sz: sbp(mi('S'), 'z') + ' / ' + sbp(mi('S'), 'z,in'), Sx: sbp(mi('S'), 'x') + ' / ' + sbp(mi('S'), 'z,in'), P: 'absorbed / µm' };
    var key = st.p.show === 'E' && st.mixed ? 'I' : st.p.show;
    s += '<text class="lab" x="' + ((L + W - R) / 2) + '" y="' + (Hp - 4) + '" text-anchor="middle">' + labs[key] + '</text>';
    if (!q) { var env1 = '', env2 = ''; st.f.forEach(function (c, j) { var a = Math.sqrt(abs2(c)) / st.fmax, y = Zy(st.z[j]).toFixed(1); env1 += (j ? 'L' : 'M') + X(a).toFixed(1) + ',' + y; env2 += (j ? 'L' : 'M') + X(-a).toFixed(1) + ',' + y; }); s += '<path class="env" d="' + env1 + '"/><path class="env" d="' + env2 + '"/>'; }
    profStatic = s; prof._X = X;
  }
  function drawProfileCurve(q, mx, signed) {
    if (!prof._X || prof._key !== drawKey) { profileFrame(q, mx, signed); prof._key = drawKey; }
    var X = prof._X, d = '';
    for (var j = 0; j < st.z.length; j++) {
      var v = q ? q[j] : (st.f[j][0] * Math.cos(-tau) - st.f[j][1] * Math.sin(-tau)) / st.fmax;
      d += (j ? 'L' : 'M') + X(v).toFixed(1) + ',' + Zy(st.z[j]).toFixed(1);
    }
    prof.innerHTML = profStatic + '<path class="cur" d="' + d + '"/>';
  }

  // ---------- spectrum strip: exact ATR absorbance of the current set-up, click to choose the wavenumber
  var sx = null;
  function spectrum() {
    var p = st.p, band = p.kind === 'band';
    $('af-strip-box').hidden = !band;
    if (!band) return;
    var nuLO = Math.sqrt(p.nu0 * p.nu0 + p.S * p.S / p.einf), m = Math.max(8 * p.g, 0.06 * p.nu0, 40);
    var lo = Math.max(300, p.nu0 - m), hi = nuLO + m, n = 361, xs = [], ys = [], shade = [];
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS;
    for (var i = 0; i < n; i++) {
      var nu = lo + (hi - lo) * i / (n - 1), n1 = p.ire === 'custom' ? p.n1 : IRE[p.ire](nu), es = epsAt(p, nu), g = geom(p, nu, es, n1);
      xs.push(nu); ys.push(-Math.log10(Math.max(1e-12, wS * solve('s', g).R + wP * solve('p', g).R)));
      shade.push(p.geo !== 'gap' ? es[0] > n1 * n1 * Math.pow(Math.sin(p.al), 2) : false);
    }
    var W = strip.clientWidth || 600, H = 128, L = 54, R = 12, T = 22, B = 30, s = '', ym = Math.max.apply(null, ys) * 1.1 || 1;
    strip.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    function X(v) { return L + (hi - v) / (hi - lo) * (W - L - R); }
    function Y(v) { return T + (ym - v) / ym * (H - T - B); }
    var a = null;
    for (i = 0; i < n; i++) { if (shade[i] && a === null) a = xs[i]; if ((!shade[i] || i === n - 1) && a !== null) { s += '<rect class="band" x="' + X(shade[i] ? xs[i] : xs[i - 1]) + '" y="' + T + '" width="' + Math.abs(X(a) - X(shade[i] ? xs[i] : xs[i - 1])) + '" height="' + (H - T - B) + '"/>'; a = null; } }
    var xt = ticks(lo, hi, Math.max(3, Math.min(7, W / 90)));
    xt.t.forEach(function (t) { s += '<line class="ax" x1="' + X(t) + '" y1="' + (H - B) + '" x2="' + X(t) + '" y2="' + (H - B + 4) + '"/><text class="tick" x="' + X(t) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + t + '</text>'; });
    s += '<line class="ax" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
    s += '<text class="lab" transform="translate(16,' + ((T + H - B) / 2) + ') rotate(-90)" text-anchor="middle">A</text>';
    s += '<text class="lab" x="' + (W - R) + '" y="' + (H - 2) + '" text-anchor="end">' + mi('ν̃') + ' / cm⁻¹</text>';
    var d = ''; for (i = 0; i < n; i++) d += (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(ys[i]).toFixed(1);
    s += '<path class="c-atr" d="' + d + '"/>';
    var xm = X(Math.min(hi, Math.max(lo, p.nu)));
    s += '<line class="mark" x1="' + xm + '" y1="' + (T - 6) + '" x2="' + xm + '" y2="' + (H - B) + '"/><text class="key" x="' + xm + '" y="' + (T - 9) + '" text-anchor="middle">' + Math.round(p.nu) + '</text>';
    if (W >= 520) s += '<text class="key" x="' + L + '" y="13">ATR absorbance of this set-up · click or drag to choose ' + mi('ν̃') + '</text>';
    strip.innerHTML = s;
    sx = { lo: lo, hi: hi, L: L, R: R, W: W };
  }
  function pickNu(ev) {
    if (!sx) return;
    var r = strip.getBoundingClientRect(), x = (ev.clientX - r.left) * sx.W / r.width;
    var nu = sx.hi - (x - sx.L) / (sx.W - sx.L - sx.R) * (sx.hi - sx.lo);
    $('af-nu').value = Math.round(Math.min(4000, Math.max(400, Math.min(sx.hi, Math.max(sx.lo, nu))))); update();
  }

  // ---------- readouts
  function readouts() {
    var p = st.p, g = st.g;
    $('af-n1').disabled = p.ire !== 'custom'; if (p.ire !== 'custom') $('af-n1').value = p.n1.toFixed(2);
    $('af-phi').disabled = p.pol !== 'mix';
    $('af-comp-box').hidden = p.pol !== 'p';
    var eOpt = document.querySelector('input[name="af-show"][value="E"]'); eOpt.disabled = st.mixed;
    $('af-band-box').hidden = p.kind !== 'band'; $('af-const-box').hidden = p.kind === 'band';
    $('af-layer-box').hidden = p.geo === 'half';
    $('af-nt-l').innerHTML = p.geo === 'gap' ? 'n of the gap' : 'n₂ above';
    $('af-play').textContent = playing ? 'Pause' : 'Play';
    $('af-play').disabled = !(p.show === 'E' && !st.mixed);
    out('af-n1-o', fmt(p.n1, p.ire === 'custom' ? 2 : 3)); out('af-al-o', p.alDeg + '°'); out('af-phi-o', p.phi + '°'); out('af-nu-o', String(Math.round(p.nu)));
    out('af-S-o', String(p.S)); out('af-nu0-o', String(p.nu0)); out('af-g-o', String(p.g)); out('af-einf-o', fmt(p.einf, 2));
    out('af-ns-o', fmt(p.ns, 2)); out('af-ks-o', fmt(p.ks, 3)); out('af-nt-o', fmt(p.nt, 2));
    out('af-l-o', p.l < 0.1 ? fmt(p.l * 1000, 0) + ' nm' : fmt(p.l, p.l < 1 ? 2 : 1) + ' µm');
    out('af-zoom-o', '×' + (p.zoom >= 1 ? fmt(p.zoom, p.zoom < 10 ? 1 : 0) : fmt(p.zoom, 2)));
    out('af-r-R', fmt(st.R, 4)); out('af-r-A', st.R > 0 ? fmt(-Math.log10(st.R), 4) : '∞');
    var nk = csqrt(p.es); if (nk[1] < 0) nk = [-nk[0], -nk[1]];
    out('af-r-nk', fmt(nk[0], 2) + ' + ' + fmt(nk[1], 3) + 'i');
    // decay of |E|^2 in the sample (half-space or layer)
    var es = p.geo === 'layer' ? g.em : g.e2, qs = qz(es, Math.pow(p.n1 * Math.sin(p.al), 2)), k0 = 2 * Math.PI * p.nu * 1e-4;
    var dp = 1 / (2 * k0 * qs[1]);
    out('af-r-dp', !isFinite(dp) || dp > 1e4 ? '—' : dp < 0.1 ? fmt(dp * 1000, 0) + ' nm' : fmt(dp, 2) + ' µm');
    var crit = p.n1 * p.n1 * Math.pow(Math.sin(p.al), 2), msg;
    var lossless = es[1] < 1e-9;
    if (es[0] > crit) msg = 'Here ε′ of the sample (' + fmt(es[0], 2) + ') exceeds ε₁ sin²α (' + fmt(crit, 2) + '): the angle of incidence is below the (generalized) critical angle. The light is transmitted into the sample as a propagating wave and the reflection is internal reflection, not ATR.';
    else if (lossless) msg = 'The sample does not absorb and ε′ stays below ε₁ sin²α (' + fmt(crit, 2) + '): without absorption the light is totally reflected. The field in the sample decays, and its normal energy flow <i>S</i><sub>z</sub> is zero.';
    else msg = 'ε′ of the sample (' + fmt(es[0], 2) + ') is below ε₁ sin²α (' + fmt(crit, 2) + '), and the sample absorbs: the reflection is attenuated, not total. A fraction ' + fmt(1 - st.R, 4) + ' of the incident power is transmitted into the sample and absorbed there; <i>S</i><sub>z</sub> shows this flow.';
    if (p.geo === 'gap' && p.nt < p.n1 * Math.sin(p.al)) msg += ' In the gap the field decays (frustrated total reflection), so the coupling to the sample drops quickly with the gap thickness.';
    if (p.geo === 'layer' && p.nt >= p.n1 * Math.sin(p.al)) msg += ' Medium 2 above the layer lies below the critical angle, so part of the light also leaves through it.';
    if (st.mixed && p.show === 'E') msg += ' A field snapshot needs one polarization; with mixed polarization the map shows |<i>E</i>|².';
    if (p.ire !== 'custom') {
      var c = CUTOFF[p.ire];
      if (p.ire === 'si' && p.nu < 1500 && p.nu > 475) msg += ' Silicon absorbs between about 475 and 1500 cm⁻¹, which is not included here.';
      else if (p.nu < c) msg += ' Below about ' + c + ' cm⁻¹ a ' + IRE_NAME[p.ire] + ' element no longer transmits usefully.';
    }
    $('af-msg').innerHTML = msg;   // built from numbers and fixed text only
    var name = { E: 'electric field, snapshot', I: '|E|², time average', Sz: 'energy flow into the sample', Sx: 'energy flow along the interface', P: 'absorbed power' };
    out('af-what', (p.show === 'E' && st.mixed ? name.I : name[p.show]) + ' · ' + (p.pol === 'mix' ? 'φ ' + p.phi + '°' : p.pol) + ' · ' + Math.round(p.nu) + ' cm⁻¹');
  }

  var drawKey = 0;
  function update() {
    compute(); drawKey++; prof._X = null;
    readouts(); overlay(); spectrum(); draw();
  }
  function frame(t) {
    if (playing && visible && st && st.p.show === 'E' && !st.mixed) {
      if (tPrev !== null) tau += (t - tPrev) / 1000 * 2 * Math.PI / 2.4;   // one period in 2.4 s
      tPrev = t; draw();
    } else tPrev = null;
    requestAnimationFrame(frame);
  }

  root.querySelectorAll('input, select').forEach(function (e) { e.addEventListener('input', update); e.addEventListener('change', update); });
  $('af-play').addEventListener('click', function () { playing = !playing; readouts(); });
  var drag = false;
  strip.addEventListener('pointerdown', function (e) { drag = true; strip.setPointerCapture(e.pointerId); pickNu(e); });
  strip.addEventListener('pointermove', function (e) { if (drag) pickNu(e); });
  strip.addEventListener('pointerup', function () { drag = false; });
  root.querySelectorAll('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = JSON.parse(b.getAttribute('data-preset'));
      Object.keys(v).forEach(function (k) {
        var e = $(k); if (!e) return;
        if (e.type === 'checkbox' || e.type === 'radio') e.checked = v[k]; else e.value = v[k];
      });
      update();
    });
  });
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);
  var lastW = root.clientWidth;
  if (window.ResizeObserver) new ResizeObserver(function () { var w = root.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w; requestAnimationFrame(update); }).observe(root);
  function stickyTop() { var h = document.querySelector('.site-head'); root.style.setProperty('--as-top', ((h ? h.offsetHeight : 100) + 12) + 'px'); }
  stickyTop();
  update();
  requestAnimationFrame(frame);
})();
