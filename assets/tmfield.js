// Interactive transmission field map (transmission-field-map.html). Needs trcore.js (TRC), tmwin.js, tmcore.js (TMC).
// Monochromatic plane wave in the entrance window onto the liquid layer (thickness d) and the exit window; exact boundary
// conditions, s or p. Same solver as the ATR and transflection field maps (atrfield.js, trfield.js): the entrance window as
// medium 1 (thick, its absorption neglected for the field), the liquid as the middle layer, the exit window as the
// half-space behind it. Fields relative to a unit incident amplitude |E0| = 1 in the entrance window. Colours as the banners.
(function () {
  var T = typeof window !== 'undefined' ? window.TRC : null, TM = typeof window !== 'undefined' ? window.TMC : null;
  if (!T || !TM) return;
  var C = T.C, add = T.add, sub = T.sub, mul = T.mul, div = T.div, sc = T.sc, cj = T.cj, abs2 = T.abs2, csqrt = T.csqrt, cexp = T.cexp, qz = T.qz;

  // reflection coefficient for the TANGENTIAL electric field component (E_y for s, E_x for p); t = 1 + r
  function rt(pol, ei, ej, qi, qj) {
    if (pol === 's') return div(sub(qi, qj), add(qi, qj));
    var a = mul(ei, qj), b = mul(ej, qi);
    return div(sub(a, b), add(a, b));
  }
  // g: { n1 (entrance window, real), al (rad, angle in the window), nu (cm-1), em (liquid), e2 (exit window), l (layer thickness, um) }
  function solve(pol, g) {
    var k0 = 2 * Math.PI * g.nu * 1e-4, kx = g.n1 * Math.sin(g.al), kx2 = kx * kx, e1 = C(g.n1 * g.n1);
    var q1 = qz(e1, kx2), q2 = qz(g.e2, kx2), s = { pol: pol, k0: k0, kx: kx, e1: e1, e2: g.e2, q1: q1, q2: q2, l: 0 };
    s.inc = pol === 's' ? C(1) : C(Math.cos(g.al));
    var qm = qz(g.em, kx2), r1m = rt(pol, e1, g.em, q1, qm), rm2 = rt(pol, g.em, g.e2, qm, q2);
    var ph = cexp(sc(mul(C(0, 1), qm), 2 * k0 * g.l)), den = add(C(1), mul(mul(r1m, rm2), ph));
    s.r = div(add(r1m, mul(rm2, ph)), den);
    s.A = div(add(C(1), r1m), den); s.B = mul(mul(s.A, rm2), ph);
    s.T = mul(mul(s.A, add(C(1), rm2)), cexp(sc(mul(C(0, 1), qm), k0 * g.l)));
    s.em = g.em; s.qm = qm; s.l = g.l;
    s.R = abs2(s.r);
    return s;
  }
  function fieldAt(s, z) {
    var parts, eps;
    if (z < 0) { parts = [[s.inc, s.q1, 1, z], [mul(s.r, s.inc), s.q1, -1, z]]; eps = s.e1; }
    else if (z <= s.l) { parts = [[mul(s.A, s.inc), s.qm, 1, z], [mul(s.B, s.inc), s.qm, -1, z]]; eps = s.em; }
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
      E: E, I: I, metal: z > s.l || z < 0,
      Sz: (mul(E[0], cj(H[1]))[0] - mul(E[1], cj(H[0]))[0]) / q1,
      Sx: (mul(E[1], cj(H[2]))[0] - mul(E[2], cj(H[1]))[0]) / q1,
      P: s.k0 * Math.max(0, eps[1]) * I / q1,
    };
  }

  if (typeof window !== 'undefined') window.__tmfield = { solve: solve, fieldAt: fieldAt };
  if (typeof document === 'undefined') return;
  var root = document.querySelector('[data-tmfield]');
  if (!root) return;

  var POS = [[0, [11, 14, 19]], [0.25, [90, 0, 22]], [0.5, [190, 24, 40]], [0.75, [255, 110, 50]], [1, [255, 220, 110]]];
  var NEG = [[0, [11, 14, 19]], [0.35, [30, 30, 90]], [0.7, [60, 120, 220]], [1, [120, 220, 255]]];
  function ramp(v, st) {
    for (var i = 1; i < st.length; i++) if (v <= st[i][0]) {
      var a = st[i - 1], b = st[i], f = (v - a[0]) / (b[0] - a[0]);
      return [a[1][0] + (b[1][0] - a[1][0]) * f, a[1][1] + (b[1][1] - a[1][1]) * f, a[1][2] + (b[1][2] - a[1][2]) * f];
    }
    return st[st.length - 1][1];
  }
  var NL = 1024, LUT = new Uint8ClampedArray(NL * 3);
  for (var i = 0; i < NL; i++) {
    var v = -1 + 2 * i / (NL - 1), c = v >= 0 ? ramp(v, POS) : ramp(-v, NEG);
    LUT[3 * i] = c[0]; LUT[3 * i + 1] = c[1]; LUT[3 * i + 2] = c[2];
  }

  function $(id) { return document.getElementById(id); }
  function val(id) { return parseFloat($(id).value); }
  function out(id, t) { var e = $(id); if (e) e.textContent = t; }
  var fmt = T.fmt, mi = T.mi, ticks = T.ticks, tf = T.tf;
  function sbp(b, s) { return b + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4">​</tspan>'; }

  var canvas = $('tf-canvas'), ctx = canvas.getContext('2d'), ov = $('tf-ov'), prof = $('tf-prof'), strip = $('tf-strip');
  var M = { L: 54, R: 12, T: 12, B: 40 };
  var st = null, playing = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), tau = 0, tPrev = null, visible = true;

  function params() {
    var pol = (document.querySelector('input[name="tf-pol"]:checked') || {}).value || 's';
    var kind = (document.querySelector('input[name="tf-kind"]:checked') || {}).value || 'band';
    var p = {
      nu: val('tf-nu'), alDeg: val('tf-al'), pol: pol, phi: pol === 's' ? 0 : pol === 'p' ? 90 : val('tf-phi'), kind: kind,
      S: val('tf-S'), nu0: val('tf-nu0'), g: val('tf-g'), einf: val('tf-einf'), ns: val('tf-ns'), ks: val('tf-ks'),
      win: $('tf-win').value, l: Math.pow(10, val('tf-l')), zoom: Math.pow(2, val('tf-zoom')),
      show: (document.querySelector('input[name="tf-show"]:checked') || {}).value || 'E', comp: $('tf-comp').value,
    };
    p.al = p.alDeg * Math.PI / 180; p.nw = TM.WIN[p.win].n(p.nu); p.alW = Math.asin(Math.sin(p.al) / p.nw);
    p.es = epsAt(p, p.nu);
    return p;
  }
  function epsAt(p, nu) { return p.kind === 'band' ? T.epsL(nu, p) : [p.ns * p.ns - p.ks * p.ks, 2 * p.ns * p.ks]; }
  function geom(p, nu, es) { var nw = TM.WIN[p.win].n(nu); return { n1: nw, al: Math.asin(Math.sin(p.al) / nw), nu: nu, em: es, e2: TM.epsWin(p.win, nu), l: p.l }; }
  // power transmitted into the exit window (S_z just below the layer), mixed polarization
  function Tout(g, wS, wP) { var z = g.l * (1 + 1e-9) + 1e-9; return wS * fieldAt(solve('s', g), z).Sz + wP * fieldAt(solve('p', g), z).Sz; }

  function compute() {
    var p = params(), g = geom(p, p.nu, p.es);
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS;
    var sS = solve('s', g), sP = solve('p', g);
    // window: the layer in the middle, part of both windows above and below
    var lam = 1e4 / p.nu, span = Math.max(1.2 * lam, p.l / 0.6) / p.zoom;
    var z1 = p.l + Math.max(0.15 * span, 0.5 * (span - p.l)), z0 = z1 - span;
    var w = canvas.clientWidth - M.L - M.R, h = canvas.clientHeight - M.T - M.B;
    var nz = Math.max(60, Math.round(h)), z = [], f = [], I = [], Sz = [], Sx = [], P = [];
    var mixed = p.pol === 'mix', one = p.pol === 'p' ? sP : sS;
    for (var j = 0; j < nz; j++) {
      var zz = z0 + (z1 - z0) * (j + 0.5) / nz, a = fieldAt(sS, zz), b = fieldAt(sP, zz);
      z.push(zz);
      I.push(wS * a.I + wP * b.I); Sz.push(wS * a.Sz + wP * b.Sz); Sx.push(wS * a.Sx + wP * b.Sx);
      P.push(a.metal ? 0 : wS * a.P + wP * b.P);                       // absorbed power shown in the liquid only
      if (!mixed) { var fo = p.pol === 'p' ? b : a; f.push(p.pol === 's' ? fo.E[1] : (p.comp === 'z' ? fo.E[2] : fo.E[0])); }
    }
    // power balance: into the exit window = S_z just below the layer; in the liquid = 1 - R - that
    var zm = p.l * (1 + 1e-9) + 1e-9, Ms = fieldAt(sS, zm).Sz, Mp = fieldAt(sP, zm).Sz;
    var nk0 = T.csqrt(p.es), g0 = geom(p, p.nu, C(nk0[0] * nk0[0])), T0 = Tout(g0, wS, wP);
    st = { p: p, g: g, z: z, z0: z0, z1: z1, x1: (z1 - z0) * w / h, f: f, I: I, Sz: Sz, Sx: Sx, P: P, kx: one.kx, k0: one.k0,
      R: wS * sS.R + wP * sP.R, T0: T0, inMetal: wS * Ms + wP * Mp, w: w, h: h, mixed: mixed };
    var m = 0; f.forEach(function (c) { m = Math.max(m, Math.sqrt(abs2(c))); }); st.fmax = m || 1;
  }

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
        var v = signed ? q[j] / mx : Math.max(0, q[j]) / mx;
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
    var cw = canvas.clientWidth, ch = canvas.clientHeight, s = '', p = st.p, l = st.g.l;
    ov.setAttribute('viewBox', '0 0 ' + cw + ' ' + ch);
    // vertical axis: height above the exit window, h = l - z
    var zt = ticks(l - st.z1, l - st.z0, Math.max(3, Math.min(7, st.h / 60))), zf = tf(zt.st), xt = ticks(0, st.x1, Math.max(2, Math.min(8, st.w / 75))), xf = tf(xt.st);
    zt.t.forEach(function (t) { var y = Zy(l - t); s += '<line class="ax" x1="' + (M.L - 5) + '" y1="' + y + '" x2="' + M.L + '" y2="' + y + '"/><text class="tick" x="' + (M.L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + zf(t) + '</text>'; });
    xt.t.forEach(function (t) { var x = M.L + t / st.x1 * st.w; s += '<line class="ax" x1="' + x + '" y1="' + (M.T + st.h) + '" x2="' + x + '" y2="' + (M.T + st.h + 5) + '"/><text class="tick" x="' + x + '" y="' + (M.T + st.h + 18) + '" text-anchor="middle">' + xf(t) + '</text>'; });
    s += '<rect class="frame" x="' + M.L + '" y="' + M.T + '" width="' + st.w + '" height="' + st.h + '"/>';
    s += '<text class="lab" x="' + (M.L + st.w / 2) + '" y="' + (ch - 4) + '" text-anchor="middle">' + mi('x') + ' / µm</text>';
    s += '<text class="lab" transform="translate(14,' + (M.T + st.h / 2) + ') rotate(-90)" text-anchor="middle">height above the exit window / µm</text>';
    [0, l].forEach(function (b) { if (b > st.z0 && b < st.z1) { var y = Zy(b); s += '<line class="iface" x1="' + M.L + '" y1="' + y + '" x2="' + (M.L + st.w) + '" y2="' + y + '"/>'; } });
    var wn = TM.WIN[p.win].name, lab = [[wn + ', entrance window', st.z0], ['liquid', 0], [wn + ', exit window', l]];
    lab.forEach(function (a, i) {
      var y = Math.max(M.T, Zy(a[1])), yEnd = i + 1 < lab.length ? Zy(lab[i + 1][1]) : M.T + st.h;
      if (yEnd - y > 22) s += '<text class="reg" x="' + (M.L + st.w - 10) + '" y="' + (y + 18) + '" text-anchor="end">' + a[0] + '</text>';
      else if (i === 2) s += '<text class="reg" x="' + (M.L + st.w - 10) + '" y="' + (M.T + st.h - 4) + '" text-anchor="end">' + a[0] + '</text>';
    });
    var ax = M.L + Math.min(70, st.w * 0.12), ay = Zy(0), len = Math.min(70, (ay - M.T) * 0.8), sa = Math.sin(p.alW), ca = Math.cos(p.alW);
    if (len > 20) {
      if (p.alDeg < 3) {   // normal incidence: down and up arrows side by side
        s += '<g class="arr"><line x1="' + ax + '" y1="' + (ay - len) + '" x2="' + ax + '" y2="' + (ay - 3) + '"/><line x1="' + (ax + 14) + '" y1="' + ay + '" x2="' + (ax + 14) + '" y2="' + (ay - len + 3) + '"/>';
        s += arrowHead(ax, ay, 0, 1) + arrowHead(ax + 14, ay - len, 0, -1) + '</g>';
      } else {
        var x0 = ax, y0 = ay - len * ca, x1 = ax + len * sa, x2 = x1 + len * sa;
        s += '<g class="arr"><line x1="' + x0 + '" y1="' + y0 + '" x2="' + (x1 - 3 * sa) + '" y2="' + (ay - 3 * ca) + '"/><line x1="' + x1 + '" y1="' + ay + '" x2="' + x2 + '" y2="' + y0 + '"/>';
        s += arrowHead(x1, ay, sa, ca) + arrowHead(x2, y0, sa, -ca) + '</g>';
        if (p.alDeg >= 20) {
          s += '<path class="arc" d="M' + x1 + ',' + (ay - 24) + ' A24,24 0 0 0 ' + (x1 - 24 * sa) + ',' + (ay - 24 * ca) + '"/>';
          s += '<text class="reg" x="' + (x1 - 9 * sa - 4) + '" y="' + (ay - 30) + '" text-anchor="end">θ</text>';
        }
      }
    }
    ov.innerHTML = s;
  }
  function arrowHead(x, y, sa, ca) {
    var bx = x - 9 * sa, by = y - 9 * ca, px = 4 * ca, py = -4 * sa;
    return '<path class="ah" d="M' + x + ',' + y + 'L' + (bx + px) + ',' + (by + py) + 'L' + (bx - px) + ',' + (by - py) + 'Z"/>';
  }

  var profStatic = '', drawKey = 0;
  function profileFrame(q, mx, signed) {
    var W = prof.clientWidth || 180, Hp = canvas.clientHeight;
    prof.setAttribute('viewBox', '0 0 ' + W + ' ' + Hp);
    var L = 10, R = 12, lo = q ? (signed ? -mx : 0) : -1, hi = q ? mx : 1, s = '';
    function X(v) { return L + (v - lo) / (hi - lo) * (W - L - R); }
    var t = ticks(lo, hi, W < 140 ? 2 : 4), f = tf(t.st);
    t.t.forEach(function (v) { s += '<line class="grid" x1="' + X(v) + '" y1="' + M.T + '" x2="' + X(v) + '" y2="' + (M.T + st.h) + '"/><text class="tick" x="' + X(v) + '" y="' + (M.T + st.h + 18) + '" text-anchor="middle">' + f(v) + '</text>'; });
    [0, st.g.l].forEach(function (b) { if (b > st.z0 && b < st.z1) s += '<line class="iface" x1="' + L + '" y1="' + Zy(b) + '" x2="' + (W - R) + '" y2="' + Zy(b) + '"/>'; });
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

  // spectrum strip: transflection absorbance of the current set-up, click to choose the wavenumber
  var sx = null;
  function spectrum() {
    var p = st.p, band = p.kind === 'band';
    $('tf-strip-box').hidden = !band;
    if (!band) return;
    var nuLO = Math.sqrt(p.nu0 * p.nu0 + p.S * p.S / p.einf), m = Math.max(8 * p.g, 0.06 * p.nu0, 40);
    var lo = Math.max(300, p.nu0 - m), hi = nuLO + m, n = 361, xs = [], ys = [];
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS, AN = T.angles(p.alDeg, 0);
    for (var i = 0; i < n; i++) {
      var nu = lo + (hi - lo) * i / (n - 1);
      var e = epsAt(p, nu), nk = T.csqrt(e);
      xs.push(nu); ys.push(-Math.log10(Math.max(1e-300, Tout(geom(p, nu, e), wS, wP)) / Tout(geom(p, nu, C(nk[0] * nk[0])), wS, wP)));
    }
    var W = strip.clientWidth || 600, H = 128, L = 54, R = 12, Tt = 22, B = 30, s = '', ym = Math.max.apply(null, ys) * 1.1 || 1, y0 = Math.min(0, Math.min.apply(null, ys));
    strip.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    function X(v) { return L + (hi - v) / (hi - lo) * (W - L - R); }
    function Y(v) { return Tt + (ym - v) / (ym - y0) * (H - Tt - B); }
    var xt = ticks(lo, hi, Math.max(3, Math.min(7, W / 90)));
    xt.t.forEach(function (t) { s += '<line class="ax" x1="' + X(t) + '" y1="' + (H - B) + '" x2="' + X(t) + '" y2="' + (H - B + 4) + '"/><text class="tick" x="' + X(t) + '" y="' + (H - B + 16) + '" text-anchor="middle">' + t + '</text>'; });
    s += '<line class="ax" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
    s += '<text class="lab" transform="translate(16,' + ((Tt + H - B) / 2) + ') rotate(-90)" text-anchor="middle">A</text>';
    s += '<text class="lab" x="' + (W - R) + '" y="' + (H - 2) + '" text-anchor="end">' + mi('ν̃') + ' / cm⁻¹</text>';
    var d = ''; for (i = 0; i < n; i++) d += (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(ys[i]).toFixed(1);
    s += '<path class="c-atr" d="' + d + '"/>';
    var xm = X(Math.min(hi, Math.max(lo, p.nu)));
    s += '<line class="mark" x1="' + xm + '" y1="' + (Tt - 6) + '" x2="' + xm + '" y2="' + (H - B) + '"/><text class="key" x="' + xm + '" y="' + (Tt - 9) + '" text-anchor="middle">' + Math.round(p.nu) + '</text>';
    if (W >= 520) s += '<text class="key" x="' + L + '" y="13">absorbance of the layer (reference: same liquid with k = 0) · click or drag to choose ' + mi('ν̃') + '</text>';
    strip.innerHTML = s;
    sx = { lo: lo, hi: hi, L: L, R: R, W: W };
  }
  function pickNu(ev) {
    if (!sx) return;
    var r = strip.getBoundingClientRect(), x = (ev.clientX - r.left) * sx.W / r.width;
    var nu = sx.hi - (x - sx.L) / (sx.W - sx.L - sx.R) * (sx.hi - sx.lo);
    $('tf-nu').value = Math.round(Math.min(4000, Math.max(400, Math.min(sx.hi, Math.max(sx.lo, nu))))); update();
  }

  function readouts() {
    var p = st.p;
    $('tf-phi').disabled = p.pol !== 'mix';
    $('tf-comp-box').hidden = p.pol !== 'p';
    document.querySelector('input[name="tf-show"][value="E"]').disabled = st.mixed;
    $('tf-band-box').hidden = p.kind !== 'band'; $('tf-const-box').hidden = p.kind === 'band';
    $('tf-play').textContent = playing ? 'Pause' : 'Play';
    $('tf-play').disabled = !(p.show === 'E' && !st.mixed);
    out('tf-al-o', p.alDeg + '°'); out('tf-phi-o', p.phi + '°'); out('tf-nu-o', String(Math.round(p.nu)));
    out('tf-S-o', String(p.S)); out('tf-nu0-o', String(p.nu0)); out('tf-g-o', String(p.g)); out('tf-einf-o', fmt(p.einf, 2));
    out('tf-ns-o', fmt(p.ns, 2)); out('tf-ks-o', fmt(p.ks, 3)); out('tf-l-o', T.lenTxt(p.l));
    out('tf-zoom-o', '×' + (p.zoom >= 1 ? fmt(p.zoom, p.zoom < 10 ? 1 : 0) : fmt(p.zoom, 2)));
    var Tx = Math.max(0, st.inMetal), A = -Math.log10(Math.max(1e-300, Tx) / st.T0), inFilm = Math.max(0, 1 - st.R - Tx);
    out('tf-r-R', fmt(st.R, 4)); out('tf-r-A', fmt(A, 4));
    var nk = csqrt(p.es); if (nk[1] < 0) nk = [-nk[0], -nk[1]];
    out('tf-r-nk', fmt(nk[0], 2) + ' + ' + fmt(nk[1], 3) + 'i');
    out('tf-r-film', fmt(inFilm, 4)); out('tf-r-metal', fmt(Tx, 4));
    var nk2 = csqrt(p.es), per = 1e4 / (2 * Math.max(1e-6, qz(p.es, Math.pow(Math.sin(p.al), 2))[0]));
    var msg = 'The light reflected at the two inner window surfaces runs back and forth through the liquid and interferes with itself: the layer is a resonator, and the field forms a partial standing wave. ';
    msg += 'Its contrast grows with the reflectance of the window–liquid interfaces: ' + fmt(st.R, 4) + ' of the light is reflected back into the entrance window here. ';
    msg += 'The fringes in the spectrum repeat every ' + fmt(per / p.l, per / p.l < 100 ? 1 : 0) + ' cm⁻¹ for this layer. ';
    msg += 'The liquid absorbs ' + fmt(inFilm, 4) + ' of the incident power, ' + fmt(Tx, 4) + ' passes into the exit window.';
    if (nk2[1] < 1e-6) msg += ' The liquid does not absorb at this wavenumber: whatever is not reflected is transmitted.';
    if (st.mixed && p.show === 'E') msg += ' A field snapshot needs one polarization; with mixed polarization the map shows |<i>E</i>|².';
    $('tf-msg').innerHTML = msg;   // built from numbers and fixed text only
    var name = { E: 'electric field, snapshot', I: '|E|², time average', Sz: 'energy flow towards the exit window', Sx: 'energy flow along the windows', P: 'absorbed power in the liquid' };
    out('tf-what', (p.show === 'E' && st.mixed ? name.I : name[p.show]) + ' · ' + (p.pol === 'mix' ? 'φ ' + p.phi + '°' : p.pol) + ' · ' + Math.round(p.nu) + ' cm⁻¹');
  }

  function update() { compute(); drawKey++; prof._X = null; readouts(); overlay(); spectrum(); draw(); }
  function frame(t) {
    if (playing && visible && st && st.p.show === 'E' && !st.mixed) {
      if (tPrev !== null) tau += (t - tPrev) / 1000 * 2 * Math.PI / 2.4;
      tPrev = t; draw();
    } else tPrev = null;
    requestAnimationFrame(frame);
  }
  root.querySelectorAll('input, select').forEach(function (e) { e.addEventListener('input', update); e.addEventListener('change', update); });
  $('tf-play').addEventListener('click', function () { playing = !playing; readouts(); });
  var drag = false;
  strip.addEventListener('pointerdown', function (e) { drag = true; strip.setPointerCapture(e.pointerId); pickNu(e); });
  strip.addEventListener('pointermove', function (e) { if (drag) pickNu(e); });
  strip.addEventListener('pointerup', function () { drag = false; });
  T.presets(root, update);
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);
  var lastW = root.clientWidth;
  if (window.ResizeObserver) new ResizeObserver(function () { var w = root.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w; requestAnimationFrame(update); }).observe(root);
  T.stickyTop(root);
  update();
  requestAnimationFrame(frame);
})();
