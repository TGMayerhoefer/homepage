// ATR spectra of real liquids (atr-liquids.html): exact Fresnel / Airy optics as in atrsim.js (same functions),
// sample = measured optical constants of 57 liquids (PNNL, Myers et al. 2018), interpolated with PCHIP. No libraries.
(function () {
  var root = document.querySelector('[data-atrliq]');
  if (!root) return;

  // ---------- complex numbers as [re, im]
  function C(a, b) { return [a, b || 0]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function mul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function div(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function abs2(a) { return a[0] * a[0] + a[1] * a[1]; }
  function csqrt(a) {
    var r = Math.sqrt(Math.sqrt(abs2(a))), t = Math.atan2(a[1], a[0]) / 2;
    return [r * Math.cos(t), r * Math.sin(t)];
  }
  function cexp(a) { var e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; }

  // ---------- physics
  // normal wave-vector component (in units of 2 pi nu), branch with Im >= 0 (decaying or outgoing wave)
  function qz(eps, kx2) {
    var q = csqrt(sub(eps, C(kx2)));
    if (q[1] < 0 || (Math.abs(q[1]) < 1e-15 && q[0] < 0)) q = [-q[0], -q[1]];
    return q;
  }
  function rif(pol, ei, ej, qi, qj) {
    if (pol === 's') return div(sub(qi, qj), add(qi, qj));
    var a = mul(ej, qi), b = mul(ei, qj);
    return div(sub(a, b), add(a, b));
  }
  // reflectance of IRE | sample (half-space) or IRE | layer m (thickness l in um) | medium 2 (book Appendix B)
  function refl(pol, nu, n1, th, e2, d, e3) {
    var kx2 = Math.pow(n1 * Math.sin(th), 2), e1 = C(n1 * n1);
    var q1 = qz(e1, kx2), q2 = qz(e2, kx2), r12 = rif(pol, e1, e2, q1, q2);
    if (d == null) return abs2(r12);
    var e3c = C(e3), q3 = qz(e3c, kx2), r23 = rif(pol, e2, e3c, q2, q3);
    var b = 4 * Math.PI * nu * d * 1e-4;                       // 2 * (2 pi nu d), nu in cm-1, d in um
    var ph = cexp([-b * q2[1], b * q2[0]]);                    // exp(2 i beta)
    var t = mul(r23, ph);
    return abs2(div(add(r12, t), add(C(1), mul(r12, t))));
  }

  // transmittance of a free-standing film (thickness d in um) in air at normal incidence, all multiple reflections
  function transFilm(nu, eps, d) {
    var nh = csqrt(eps); if (nh[1] < 0) nh = [-nh[0], -nh[1]];
    var den = add(C(1), nh), r = div(sub(C(1), nh), den), t01 = div(C(2), den), t10 = div(mul(C(2), nh), den);
    var b = 2 * Math.PI * nu * d * 1e-4, ph = cexp([-b * nh[1], b * nh[0]]);           // exp(i beta)
    var t = div(mul(mul(t01, t10), ph), sub(C(1), mul(mul(r, r), mul(ph, ph))));
    return abs2(t);
  }


  // ---------- IRE dispersion n1(nu), as in the ATR Workbench (materials.py, v1.403); lambda in um = 1e4/nu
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
  // ---------- tabulated optical constants of real liquids (PNNL, Myers et al. 2018), loaded on demand.
  // Stored points were chosen so that monotone cubic (PCHIP) interpolation through them reproduces every
  // measured point (0.48 cm-1 grid) to |dn| < 5e-5 and |dk| < 2e-5 + 0.3 %; the same interpolation is used here.
  function pchipSlopes(x, y) {
    var N = x.length, h = [], d = [], m = new Array(N).fill(0), i;
    for (i = 0; i < N - 1; i++) { h.push(x[i + 1] - x[i]); d.push((y[i + 1] - y[i]) / h[i]); }
    for (i = 1; i < N - 1; i++) {
      if (d[i - 1] * d[i] > 0) { var w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
    function edge(h0, h1, d0, d1) {
      var e = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
      if (Math.sign(e) !== Math.sign(d0)) e = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(e) > Math.abs(3 * d0)) e = 3 * d0;
      return e;
    }
    m[0] = edge(h[0], h[1], d[0], d[1]); m[N - 1] = edge(h[N - 2], h[N - 3], d[N - 2], d[N - 3]);
    return m;
  }
  function Pchip(x, y) {
    var m = pchipSlopes(x, y), N = x.length;
    return function (t) {
      var lo = 0, hi = N - 1;
      if (t <= x[0]) return y[0]; if (t >= x[N - 1]) return y[N - 1];
      while (hi - lo > 1) { var c = (lo + hi) >> 1; if (x[c] > t) hi = c; else lo = c; }
      var h = x[hi] - x[lo], s = (t - x[lo]) / h, s1 = 1 - s;
      return (1 + 2 * s) * s1 * s1 * y[lo] + s * s1 * s1 * h * m[lo] + s * s * (3 - 2 * s) * y[hi] + s * s * (s - 1) * h * m[hi];
    };
  }
  var LIQ = {}, LIQ_BASE = root.getAttribute('data-nk') || 'assets/nk/';
  function liquid(id) {
    var L = LIQ[id];
    if (L) return L.ready ? L : null;
    L = LIQ[id] = { ready: false };
    fetch(LIQ_BASE + id + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      L.name = d.name; L.lo = d.nu[0]; L.hi = d.nu[d.nu.length - 1]; L.n = Pchip(d.nu, d.n); L.k = Pchip(d.nu, d.k);
      L.ready = true; update();
    }).catch(function () { L.failed = true; update(); });
    return null;
  }

  var IRE = {
    dia: function (nu) { return interp(nu, DIA_NU, DIA_N); },                       // Phillip & Taft 1964
    znse: function (nu) { var x = Math.pow(1e4 / nu, 2);                                // Tatian 1984
      return Math.sqrt(1 + 4.45813734 * x / (x - 0.200859853 * 0.200859853) + 0.467216334 * x / (x - 0.391371166 * 0.391371166) + 2.89566290 * x / (x - 47.1362108 * 47.1362108)); },
    ge: function (nu) { var x = Math.pow(1e4 / nu, 2);                                  // Burnett et al. 2016
      return Math.sqrt(1 + 0.4886331 * x / (x - 1.393959 * 1.393959) + 14.5142535 * x / (x - 0.1626427 * 0.1626427) + 0.0091224 * x / (x - 752.190 * 752.190)); },
    si: function (nu) { var x = Math.pow(1e4 / nu, 2);                                  // Chandler-Horowitz & Amirtharaj 2005
      return Math.sqrt(11.67316 + 1 / x + 0.004482633 / (x - 1.108205 * 1.108205)); },
    zns: function (nu) { var x = Math.pow(1e4 / nu, 2);                                 // Klein 1986
      return Math.sqrt(8.393 + 0.14383 / (x - 0.2421 * 0.2421) + 4430.99 / (x - 36.71 * 36.71)); },
    krs5: function (nu) { var x = Math.pow(1e4 / nu, 2);                                // Rodney & Malitson 1956
      return Math.sqrt(1 + 1.8293958 * x / (x - 0.0225) + 1.6675593 * x / (x - 0.0625) + 1.1210424 * x / (x - 0.1225) + 0.04513366 * x / (x - 0.2025) + 12.380234 * x / (x - 27089.737)); },
  };
  // low-wavenumber limit below which the element stops transmitting usefully (book Table 3.x; ZnS approximate)
  var CUTOFF = { dia: 0, znse: 520, ge: 575, si: 1500, zns: 700, krs5: 250 };
  var IRE_NAME = { dia: 'diamond', znse: 'ZnSe', ge: 'germanium', si: 'silicon', zns: 'ZnS', krs5: 'KRS-5' };

  // ---------- DOM helpers
  function $(id) { return document.getElementById(id); }
  function val(id) { return parseFloat($(id).value); }
  function out(id, t) { var e = $(id); if (e) e.textContent = t; }
  function fmt(v, d) { return v.toFixed(d).replace('-', '−'); }
  function mi(t) { return '<tspan class="mi">' + t + '</tspan>'; }
  function sbp(b, s, suf) { return b + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4">' + suf + '</tspan>'; }
  function sb(b, s) { return b + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4"> </tspan>'; }
  var NU = mi('ν̃');

  function nice(span, n) {
    var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }
  function ticks(a, b, n) {
    var lo = Math.min(a, b), hi = Math.max(a, b), st = nice(hi - lo, n), r = [];
    for (var t = Math.ceil(lo / st) * st; t <= hi + 1e-9; t += st) r.push(+t.toFixed(10));
    return { t: r, st: st };
  }
  function tf(st) { var d = st >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(st))); return function (v) { return fmt(v, d); }; }

  // plotting into <svg viewBox="0 0 680 H">; x axis runs from high to low wavenumber
  function plot(svg, o) {
    var vb = svg.viewBox.baseVal, W = vb.width, H = vb.height;
    var L = 62, R = 58, Tm = 34, B = 44;   // same margins in every plot, so stacked plots share their x axis
    function X(v) { return L + (v - o.x0) / (o.x1 - o.x0) * (W - L - R); }
    function Y(v, a) { a = a || o; var y = Math.min(Math.max(v, a.y0 - (a.y1 - a.y0) * 0.02), a.y1 + (a.y1 - a.y0) * 0.02); return Tm + (a.y1 - y) / (a.y1 - a.y0) * (H - Tm - B); }
    var s = '', yt = ticks(o.y0, o.y1, 5), xt = ticks(o.x0, o.x1, 7), yf = tf(yt.st);
    yt.t.forEach(function (t) {
      s += '<line class="grid" x1="' + L + '" y1="' + Y(t) + '" x2="' + (W - R) + '" y2="' + Y(t) + '"/>';
      s += '<text class="tick" x="' + (L - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + yf(t) + '</text>';
    });
    xt.t.forEach(function (t) {
      s += '<line class="ax" x1="' + X(t) + '" y1="' + (H - B) + '" x2="' + X(t) + '" y2="' + (H - B + 5) + '"/>';
      s += '<text class="tick" x="' + X(t) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + t + '</text>';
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
    (o.hlines || []).forEach(function (h) {
      var a = h.right ? o.right : o;
      s += '<line class="' + h.cls + '" x1="' + L + '" y1="' + Y(h.y, a) + '" x2="' + (W - R) + '" y2="' + Y(h.y, a) + '"/>';
      if (h.t) s += '<text class="key ' + h.k + '" x="' + (W - R - 6) + '" y="' + (Y(h.y, a) - 6) + '" text-anchor="end">' + h.t + '</text>';
    });
    if (o.vline != null) s += '<line class="live-l" x1="' + X(o.vline) + '" y1="' + Tm + '" x2="' + X(o.vline) + '" y2="' + (H - B) + '"/>';
    (o.series || []).forEach(function (c) { s += '<path class="' + c.cls + '" d="' + path(c.x, c.y) + '"/>'; });
    if (o.right) (o.right.series || []).forEach(function (c) { s += '<path class="' + c.cls + '" d="' + path(c.x, c.y, o.right) + '"/>'; });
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

  // parabolic refinement of a maximum on a uniform grid
  function peak(xs, ys) {
    var j = 0;
    for (var i = 1; i < ys.length; i++) if (ys[i] > ys[j]) j = i;
    if (j > 0 && j < ys.length - 1) {
      var a = ys[j - 1], b = ys[j], c = ys[j + 1], den = a - 2 * b + c;
      if (den < 0) { var dx = 0.5 * (a - c) / den; return { x: xs[j] + dx * (xs[1] - xs[0]), y: b - 0.25 * (a - c) * dx }; }
    }
    return { x: xs[j], y: ys[j] };
  }

  // the maximum of the same band in another curve: climb uphill from the wavenumber of the ATR maximum
  function peakNear(xs, ys, x0) {
    var j = Math.round((x0 - xs[0]) / (xs[1] - xs[0])); j = Math.max(0, Math.min(ys.length - 1, j));
    for (;;) {
      if (j > 0 && ys[j - 1] > ys[j]) j--; else if (j < ys.length - 1 && ys[j + 1] > ys[j]) j++; else break;
    }
    if (j > 0 && j < ys.length - 1) {
      var a = ys[j - 1], b = ys[j], c = ys[j + 1], den = a - 2 * b + c;
      if (den < 0) { var dx = 0.5 * (a - c) / den; return { x: xs[j] + dx * (xs[1] - xs[0]), y: b - 0.25 * (a - c) * dx }; }
    }
    return { x: xs[j], y: ys[j] };
  }

  var held = null, last = null, lastDeq = 1;
  // plots keep a fixed on-screen height on wide screens: widen the viewBox instead of scaling everything up
  function stickyTop() {
    var h = document.querySelector('.site-head');
    root.style.setProperty('--as-top', ((h ? h.offsetHeight : 100) + 12) + 'px');
  }
  function sizeSvg(svg, H, px) {
    var cw = svg.clientWidth || 680, W = cw > 720 ? Math.max(680, Math.round(H * cw / px)) : Math.max(460, Math.min(680, Math.round(cw * 1.45)));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  }

  function params() {
    var ire = $('as-ire').value, nc = val('as-n1');
    var pol = (document.querySelector('input[name="as-pol"]:checked') || {}).value || 'mix';
    var phi = pol === 's' ? 0 : pol === 'p' ? 90 : val('as-phi');
    var a = val('as-lo'), b = val('as-hi');
    if (!isFinite(a)) a = 400; if (!isFinite(b)) b = 4000;
    return {
      ire: ire, n1f: ire === 'custom' ? function () { return nc; } : IRE[ire],
      al: val('as-al') * Math.PI / 180, alDeg: val('as-al'), pol: pol, phi: phi, N: Math.round(val('as-N')),
      liq: $('as-liq').value, ire2: $('as-ire2').value, wlo: Math.min(a, b), whi: Math.max(a, b),
      cmp: (document.querySelector('input[name="as-cmp"]:checked') || {}).value || 'film', df: Math.pow(10, val('as-df')),
    };
  }

  function update() {
    var p = params(), L = liquid(p.liq);
    $('as-n1').disabled = p.ire !== 'custom';
    $('as-phi').disabled = p.pol !== 'mix';
    out('as-al-o', p.alDeg + '°'); out('as-phi-o', p.phi + '°'); out('as-N-o', String(p.N));
    out('as-df-o', p.df < 1 ? fmt(p.df, 2) + ' µm' : fmt(p.df, p.df < 10 ? 1 : 0) + ' µm');
    if (!L) {
      out('as-msg', LIQ[p.liq] && LIQ[p.liq].failed ? 'The optical constants could not be loaded. Please reload the page.' : 'Loading the optical constants …');
      return;
    }
    // wavenumber window within the measured range, at least 20 cm-1 wide
    var lo = Math.max(L.lo, Math.min(p.wlo, L.hi - 20)), hi = Math.min(L.hi, Math.max(p.whi, lo + 20));
    out('as-range-note', 'Measured from ' + Math.ceil(L.lo) + ' to ' + Math.floor(L.hi) + ' cm⁻¹' + (lo > p.wlo + 0.5 || hi < p.whi - 0.5 ? '; the plot is limited to ' + Math.round(lo) + '–' + Math.round(hi) + ' cm⁻¹.' : '.'));
    // grid at least as fine as the measured 0.48 cm-1 for windows up to ~1800 cm-1, never coarser than 0.9 cm-1
    var n = Math.min(4001, Math.ceil((hi - lo) / 0.45) + 1), ref = Math.min(L.hi, 4000);
    var n10 = p.n1f(ref), sa = Math.sin(p.al);
    if (p.ire !== 'custom') $('as-n1').value = n10.toFixed(2);
    out('as-n1-o', fmt(n10, p.ire === 'custom' ? 2 : 3));
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS;   // phi measured from s
    var two = p.ire2 && p.ire2 !== p.ire, f2 = two ? IRE[p.ire2] : null, aSel2 = [];
    var xs = [], aSel = [], aS = [], aP = [], aT = [], aF = [], nn = [], kk = [], e1 = [], e2 = [], crit = [], ncrit = [], sub = [];
    for (var i = 0; i < n; i++) {
      var nu = lo + (hi - lo) * i / (n - 1), n1 = p.n1f(nu), nr = L.n(nu), ki = Math.max(0, L.k(nu));
      var eps = [nr * nr - ki * ki, 2 * nr * ki];
      var Rs = Math.max(1e-12, Math.pow(refl('s', nu, n1, p.al, eps), p.N)), Rp = Math.max(1e-12, Math.pow(refl('p', nu, n1, p.al, eps), p.N));
      xs.push(nu); nn.push(nr); kk.push(ki); e1.push(eps[0]); e2.push(eps[1]);
      crit.push(n1 * n1 * sa * sa); ncrit.push(n1 * sa); sub.push(eps[0] > n1 * n1 * sa * sa);
      if (two) {
        var m1 = f2(nu), R2s = Math.max(1e-12, Math.pow(refl('s', nu, m1, p.al, eps), p.N)), R2p = Math.max(1e-12, Math.pow(refl('p', nu, m1, p.al, eps), p.N));
        aSel2.push(-Math.log10(wS * R2s + wP * R2p));
      }
      aS.push(-Math.log10(Rs)); aP.push(-Math.log10(Rp)); aSel.push(-Math.log10(wS * Rs + wP * Rp));
      aT.push(4 * Math.PI * nu * ki * 1e-4 * Math.LOG10E * p.df);           // Beer's law, same film
      if (p.cmp !== 'beer') aF.push(-Math.log10(Math.max(1e-12, transFilm(nu, eps, p.df))));
    }
    var pk = peak(xs, aSel), pB = peakNear(xs, aT, pk.x), pT = p.cmp === 'beer' ? pB : peakNear(xs, aF, pk.x);
    lastDeq = pk.y / pB.y * p.df;
    stickyTop(); sizeSvg($('as-plot'), 300, 340); sizeSvg($('as-plot2'), 220, 220 * 340 / 300);   // same scale as the upper plot
    var bands = [], st = null;
    for (i = 0; i < n; i++) {
      var on = sub[i];
      if (on && st === null) st = xs[i];
      if ((!on || i === n - 1) && st !== null) { bands.push([st, on ? xs[i] : xs[i - 1]]); st = null; }
    }
    var polTxt = p.pol === 's' ? 's' : p.pol === 'p' ? 'p' : 'φ ' + p.phi + '°';
    last = { x: xs, y: aSel };
    var useB = p.cmp !== 'film', useF = p.cmp !== 'beer', spOn = $('as-sp').checked;
    var mx = function (a) { return Math.max.apply(null, a); };
    var pk2 = two ? peak(xs, aSel2) : null;
    var ymax = Math.max(pk.y, two ? pk2.y : 0, useB ? mx(aT) : 0, useF ? mx(aF) : 0, spOn ? Math.max(mx(aS), mx(aP)) : 0);
    var hv = held && held.lo === lo && held.hi === hi ? held : null;
    if (hv) ymax = Math.max(ymax, mx(hv.y));
    var series = [], legend = [];
    if (hv) series.push({ cls: 'c-hold', x: hv.x, y: hv.y });
    if (spOn) series.push({ cls: 'c-sp s', x: xs, y: aS }, { cls: 'c-sp p', x: xs, y: aP });
    if (useB) series.push({ cls: 'c-tr', x: xs, y: aT });
    if (useF) series.push({ cls: 'c-film', x: xs, y: aF });
    if (two) series.push({ cls: 'c-atr2', x: xs, y: aSel2 });
    series.push({ cls: 'c-atr', x: xs, y: aSel });
    var nm1 = p.ire === 'custom' ? 'n₁ ' + fmt(n10, 2) : IRE_NAME[p.ire];
    legend.push({ cls: 'c-atr', k: 'k-x', t: 'ATR, ' + (two ? nm1 + ', ' : '') + polTxt, w: 126 });
    if (two) legend.push({ cls: 'c-atr2', k: 'k-x', t: 'ATR, ' + IRE_NAME[p.ire2], w: 110 });
    if (useF) legend.push({ cls: 'c-film', k: 'k-p', t: 'transmission, real', w: 130 });
    if (useB) legend.push({ cls: 'c-tr', k: 'k-p', t: 'transmission, ideal (Beer)', w: 170 });
    if (spOn) legend.push({ cls: 'c-sp s', k: 'k-s', t: 's', w: 14 }, { cls: 'c-sp p', k: 'k-s', t: 'p', w: 18 });
    if (hv) legend.push({ cls: 'c-hold', k: 'k-d', t: 'held', w: 30 });
    plot($('as-plot'), { x0: hi, x1: lo, y0: 0, y1: ymax * 1.08 || 1, xlab: NU + ' / cm⁻¹', ylab: 'Absorbance', series: series, legend: legend, bands: bands });

    var mode = $('as-oc').value, P2 = $('as-plot2');
    if (mode === 'eps') {
      P2.style.display = '';
      var all = e1.concat(crit), lo1 = Math.min.apply(null, all), hi1 = mx(all), pad = (hi1 - lo1) * 0.08 || 0.1;
      plot(P2, { x0: hi, x1: lo, y0: lo1 - pad, y1: hi1 + pad, xlab: NU + ' / cm⁻¹', ylab: sbp(mi('ε'), '2', '′'), bands: bands,
        series: [{ cls: 'c-crit', x: xs, y: crit }, { cls: 'c-n', x: xs, y: e1 }],
        right: { y0: 0, y1: mx(e2) * 1.08 || 1, lab: sbp(mi('ε'), '2', '″'), series: [{ cls: 'c-k', x: xs, y: e2 }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sbp(mi('ε'), '2', '′'), w: 30 }, { cls: 'c-k', k: 'k-x', t: sbp(mi('ε'), '2', '″'), w: 30 }, { cls: 'c-crit', k: 'k-a', t: sb(mi('ε'), '1') + ' sin²' + mi('α'), w: 90 }] });
    } else if (mode === 'nk') {
      P2.style.display = '';
      var alln = nn.concat(ncrit), lo2 = Math.min.apply(null, alln), hi2 = mx(alln), pad2 = (hi2 - lo2) * 0.08 || 0.1;
      plot(P2, { x0: hi, x1: lo, y0: lo2 - pad2, y1: hi2 + pad2, xlab: NU + ' / cm⁻¹', ylab: sb(mi('n'), '2'), bands: bands,
        series: [{ cls: 'c-crit', x: xs, y: ncrit }, { cls: 'c-n', x: xs, y: nn }],
        right: { y0: 0, y1: mx(kk) * 1.08 || 1, lab: sb(mi('k'), '2'), series: [{ cls: 'c-k', x: xs, y: kk }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sb(mi('n'), '2'), w: 26 }, { cls: 'c-k', k: 'k-x', t: sb(mi('k'), '2'), w: 26 }, { cls: 'c-crit', k: 'k-a', t: sb(mi('n'), '1') + ' sin ' + mi('α'), w: 90 }] });
    } else P2.style.display = 'none';

    out('as-r-atr', fmt(pk.x, 1) + ' cm⁻¹');
    out('as-r-tr', fmt(pT.x, 1) + ' cm⁻¹');
    out('as-r-shift', (pk.x - pT.x >= 0 ? '+' : '') + fmt(pk.x - pT.x, 1) + ' cm⁻¹');
    out('as-r-A', fmt(pk.y, pk.y < 0.1 ? 4 : 3));
    out('as-r-deq', lastDeq < 0.1 ? fmt(lastDeq * 1000, 0) + ' nm' : fmt(lastDeq, 2) + ' µm');
    var nref = L.n(ref), thc = nref < n10 ? Math.asin(nref / n10) * 180 / Math.PI : null;
    out('as-r-crit', thc === null ? 'none' : fmt(thc, 1) + '°');
    function rng(b) { return Math.round(Math.min(b[0], b[1])) + ' and ' + Math.round(Math.max(b[0], b[1])) + ' cm⁻¹'; }
    var msg = 'The readouts refer to the strongest ATR band in the plotted range. ';
    if (thc === null || p.alDeg <= thc) msg += 'The angle of incidence is below the critical angle even far from the bands: this is internal reflection, not ATR.';
    else if (bands.length) msg += 'Shaded: ε₂′ exceeds ε₁ sin²α (about ' + fmt(n10 * n10 * sa * sa, 2) + ') ' + (bands.length > 3 ? 'in ' + bands.length + ' regions' : 'between ' + bands.map(rng).join(', ')) + '. There the light meets the interface below the generalized critical angle: the measurement is internal reflection rather than ATR.';
    else msg += 'ε₂′ stays below ε₁ sin²α (about ' + fmt(n10 * n10 * sa * sa, 2) + ') everywhere: the angle of incidence is beyond the generalized critical angle across the whole range.';
    if (two) msg += ' Dashed: the same measurement on ' + IRE_NAME[p.ire2] + ', strongest band at ' + fmt(pk2.x, 1) + ' cm⁻¹ with absorbance ' + fmt(pk2.y, pk2.y < 0.1 ? 4 : 3) + '.';
    if (p.ire !== 'custom') {
      var c = CUTOFF[p.ire];
      if (p.ire === 'si' && lo < 1500 && hi > 475) msg += ' Silicon absorbs between about 475 and 1500 cm⁻¹ (multiphonon absorption), which is not included here.';
      else if (lo < c) msg += ' Below about ' + c + ' cm⁻¹ a ' + IRE_NAME[p.ire] + ' element no longer transmits usefully; the curve there is a calculation only.';
    }
    out('as-msg', msg);
    $('as-unhold').disabled = !held;
  }

  function setRange(a, b) { $('as-lo').value = Math.round(a); $('as-hi').value = Math.round(b); update(); }
  root.querySelectorAll('input, select').forEach(function (e) {
    if (e.type === 'number') e.addEventListener('change', update);
    else { e.addEventListener('input', update); e.addEventListener('change', update); }
  });
  root.querySelectorAll('[data-range]').forEach(function (b) {
    b.addEventListener('click', function () { var r = b.getAttribute('data-range').split(','); setRange(+r[0], +r[1]); });
  });
  $('as-zoom').addEventListener('click', function () {
    if (!last) return;
    var pk = peak(last.x, last.y), w = Math.max(40, Math.min(200, 0.1 * pk.x));
    setRange(Math.max(400, pk.x - w), Math.min(4000, pk.x + w));
  });
  $('as-useq').addEventListener('click', function () { $('as-df').value = Math.log10(Math.min(100, Math.max(0.1, lastDeq))).toFixed(2); update(); });
  $('as-hold').addEventListener('click', function () { if (last) { held = { x: last.x, y: last.y, lo: last.x[0], hi: last.x[last.x.length - 1] }; } update(); });
  $('as-unhold').addEventListener('click', function () { held = null; update(); });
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
  update();
  var lastW = root.clientWidth;
  if (window.ResizeObserver) new ResizeObserver(function () {
    var w = root.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w; requestAnimationFrame(update);
  }).observe(root);
  window.__atrliq = { Pchip: Pchip, LIQ: LIQ, refl: refl, transFilm: transFilm };
})();
