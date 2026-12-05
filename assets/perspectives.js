// Beyond Absorbance: calculator for Perspective 01 (works without any library).
(function () {
  var box = document.querySelector('[data-pv-calc]');
  if (!box) return;
  var na = document.getElementById('pv-na'), nc = document.getElementById('pv-nc');
  var nao = document.getElementById('pv-na-o'), nco = document.getElementById('pv-nc-o');
  var rec = document.getElementById('pv-rec'), err = document.getElementById('pv-err'), neo = document.getElementById('pv-ne');
  var live = document.querySelector('#fig-recovery .live');
  function fmt(v, d) { return v.toFixed(d).replace('-', '−'); }
  function update() {
    var a = parseFloat(na.value), c = parseFloat(nc.value);
    var r = c / a;
    var F = Math.pow(2 / 3 + r * r / 3, -1.5);               // Eq. (16)
    var ne = 1 / Math.sqrt((2 / 3) / (c * c) + (1 / 3) / (a * a)); // Eq. (7), real part, theta = 54.74 deg
    nao.textContent = a.toFixed(2); nco.textContent = c.toFixed(2);
    rec.textContent = fmt(100 * F, 1) + ' %';
    var e = 100 * (F - 1);
    err.textContent = (Math.abs(e) < 0.05 ? '0.0' : (e > 0 ? '+' : '') + fmt(e, 1)) + ' %';
    neo.textContent = ne.toFixed(3);
    if (live) {
      var d = live.dataset, x0 = +d.x0, x1 = +d.x1, y0 = +d.y0, y1 = +d.y1;
      var rc = Math.min(Math.max(r, x0), x1), yv = Math.min(Math.max(100 * F, y0), y1);
      var X = +d.l + (rc - x0) / (x1 - x0) * (+d.r - +d.l);
      var Y = +d.t + (y1 - yv) / (y1 - y0) * (+d.b - +d.t);
      live.querySelector('.live-l').setAttribute('x1', X); live.querySelector('.live-l').setAttribute('x2', X);
      var p = live.querySelector('.live-p'); p.setAttribute('cx', X); p.setAttribute('cy', Y);
      live.hidden = false; live.removeAttribute('hidden');
    }
  }
  na.addEventListener('input', update); nc.addEventListener('input', update);
  box.querySelectorAll('button[data-na]').forEach(function (b) {
    b.addEventListener('click', function () { na.value = b.dataset.na; nc.value = b.dataset.nc; update(); });
  });
  update();
})();
// Beyond Absorbance, Perspective 02: three interactive demonstrations (no libraries).
(function () {
  if (!document.querySelector('[data-p02-demo1], [data-p02-demo2], [data-p02-demo3]')) return;
  var NS = 'http://www.w3.org/2000/svg';
  function mi(t) { return '<tspan class="mi">' + t + '</tspan>'; }
  function sub(b, s, it) { return b + '<tspan class="sb' + (it === false ? '' : ' mi') + '" dy="4">' + s + '</tspan><tspan dy="-4"> </tspan>'; }
  var T = mi('T'), PHI = mi('φ'), DD = 'Δ' + mi('δ'), NU = mi('ν̃');
  function fmt(v, d) { return v.toFixed(d).replace('-', '−'); }

  // ---------- tiny plotting helper: draws axes and polylines into an <svg viewBox="0 0 680 H">
  function plot(svg, o) {
    var vb = svg.viewBox.baseVal, W = vb.width, H = vb.height;
    var L = 62, R = o.right ? 62 : 22, Tm = o.legend ? 34 : 14, B = 44;
    function X(v) { return L + (v - o.x0) / (o.x1 - o.x0) * (W - L - R); }
    function Y(v, a) { a = a || o; var y = Math.min(Math.max(v, a.y0), a.y1); return Tm + (a.y1 - y) / (a.y1 - a.y0) * (H - Tm - B); }
    var s = '';
    o.yt.forEach(function (t) {
      s += '<line class="grid" x1="' + L + '" y1="' + Y(t) + '" x2="' + (W - R) + '" y2="' + Y(t) + '"/>';
      s += '<text class="tick" x="' + (L - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + (o.yf ? o.yf(t) : t) + '</text>';
    });
    o.xt.forEach(function (t) {
      s += '<line class="ax" x1="' + X(t) + '" y1="' + (H - B) + '" x2="' + X(t) + '" y2="' + (H - B + 5) + '"/>';
      s += '<text class="tick" x="' + X(t) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + t + '</text>';
    });
    s += '<line class="ax" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
    s += '<line class="ax" x1="' + L + '" y1="' + Tm + '" x2="' + L + '" y2="' + (H - B) + '"/>';
    s += '<text class="lab" x="' + ((L + W - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + o.xlab + '</text>';
    s += '<text class="lab" transform="translate(15,' + ((Tm + H - B) / 2) + ') rotate(-90)" text-anchor="middle">' + o.ylab + '</text>';
    if (o.right) {
      var r = o.right;
      s += '<line class="ax" x1="' + (W - R) + '" y1="' + Tm + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
      r.yt.forEach(function (t) { s += '<text class="tick k-a" x="' + (W - R + 8) + '" y="' + (Y(t, r) + 4) + '">' + t + '</text>'; });
      s += '<text class="lab k-a" transform="translate(' + (W - 12) + ',' + ((Tm + H - B) / 2) + ') rotate(90)" text-anchor="middle">' + r.lab + '</text>';
    }
    function path(xs, ys, a) {
      var d = '';
      for (var i = 0; i < xs.length; i++) d += (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(ys[i], a).toFixed(1);
      return d;
    }
    (o.series || []).forEach(function (c) { s += '<path class="' + c.cls + '" d="' + path(c.x, c.y) + '"/>'; });
    if (o.right) (o.right.series || []).forEach(function (c) { s += '<path class="' + c.cls + '" d="' + path(c.x, c.y, o.right) + '"/>'; });
    if (o.vline != null) s += '<line class="live-l" x1="' + X(o.vline) + '" y1="' + Tm + '" x2="' + X(o.vline) + '" y2="' + (H - B) + '"/>';
    if (o.legend) {
      var lx = L;
      o.legend.forEach(function (g) {
        s += '<line class="' + g.cls + '" x1="' + lx + '" y1="14" x2="' + (lx + 22) + '" y2="14"/>';
        s += '<text class="key ' + g.k + '" x="' + (lx + 28) + '" y="19">' + g.t + '</text>';
        lx += 28 + g.w;
      });
    }
    (o.keys || []).forEach(function (k) {
      s += '<text class="key ' + k.cls + '" x="' + (L + k.fx * (W - L - R)) + '" y="' + (Tm + k.fy * (H - Tm - B)) + '"' + (k.end ? ' text-anchor="end"' : '') + '>' + k.t + '</text>';
    });
    svg.innerHTML = s;
  }
  function range(a, b, n) { var r = []; for (var i = 0; i < n; i++) r.push(a + (b - a) * i / (n - 1)); return r; }
  function bind(ids, fn) { ids.forEach(function (id) { var e = document.getElementById(id); if (e) e.addEventListener('input', fn); }); }
  function val(id) { return parseFloat(document.getElementById(id).value); }
  function out(id, t) { var e = document.getElementById(id); if (e) e.textContent = t; }

  // ---------- Demonstration 1: transparent sample at 45 degrees
  (function () {
    var svg = document.getElementById('p02-d1'); if (!svg) return;
    var xs = range(0, 360, 361);
    var tp = xs.map(function (d) { return 100 * Math.pow(Math.cos(d * Math.PI / 360), 2); });
    var tx = xs.map(function (d) { return 100 - 100 * Math.pow(Math.cos(d * Math.PI / 360), 2); });
    var aa = tp.map(function (t) { return t > 0 ? -Math.log10(t / 100) : 9; });
    function upd() {
      var d = val('p02-dd1');
      out('p02-dd1-o', d + '°');
      var p = Math.pow(Math.cos(d * Math.PI / 360), 2);
      out('p02-d1-tp', fmt(100 * p, 1) + ' %'); out('p02-d1-tx', fmt(100 * (1 - p), 1) + ' %');
      out('p02-d1-a', p > 1e-6 ? fmt(-Math.log10(p), 2) : '∞');
      plot(svg, { x0: 0, x1: 360, y0: 0, y1: 105, xt: [0, 45, 90, 135, 180, 225, 270, 315, 360], yt: [0, 20, 40, 60, 80, 100],
        xlab: 'Phase difference ' + DD + ' / °', ylab: 'Transmittance / %',
        series: [{ x: xs, y: xs.map(function () { return 100; }), cls: 'c-s' }, { x: xs, y: tp, cls: 'c-p' }, { x: xs, y: tx, cls: 'c-x' }],
        right: { y0: 0, y1: 3.15, yt: [0, 1, 2, 3], lab: 'Apparent absorbance', series: [{ x: xs, y: aa, cls: 'c-a' }] },
        vline: d,
        legend: [{ cls: 'c-s', k: 'k-s', t: 'single', w: 62 }, { cls: 'c-p', k: 'k-p', t: 'parallel', w: 78 }, { cls: 'c-x', k: 'k-x', t: 'crossed', w: 72 }, { cls: 'c-a', k: 'k-a', t: 'apparent absorbance (right axis)', w: 260 }] });
    }
    bind(['p02-dd1'], upd); upd();
  })();

  // ---------- Demonstration 2: angular dependence
  (function () {
    var svg = document.getElementById('p02-d2'); if (!svg) return;
    var ph = range(0, 180, 181);
    function upd() {
      var t1 = val('p02-t1'), t2 = val('p02-t2'), d = val('p02-dd2') * Math.PI / 180;
      out('p02-t1-o', t1.toFixed(2)); out('p02-t2-o', t2.toFixed(2)); out('p02-dd2-o', val('p02-dd2') + '°');
      var g = Math.sqrt(t1 * t2), C = (t1 + t2 - 2 * g * Math.cos(d)) / 4;
      var S = [], P = [], Xc = [];
      ph.forEach(function (p) {
        var r = p * Math.PI / 180, c2 = Math.cos(r) * Math.cos(r), s2 = 1 - c2, sin2 = Math.pow(Math.sin(2 * r), 2);
        S.push(100 * (t1 * c2 + t2 * s2));
        P.push(100 * (t1 * c2 * c2 + t2 * s2 * s2 + 2 * g * Math.cos(d) * s2 * c2));
        Xc.push(100 * C * sin2);
      });
      out('p02-c0', fmt(1 - (t1 + t2) / 2 + C / 2, 3)); out('p02-c2', fmt((t2 - t1) / 2, 3)); out('p02-c4', fmt(-C / 2, 3));
      var di = Math.pow(Math.sqrt(t1) - Math.sqrt(t2), 2) / 4, bi = g * Math.pow(Math.sin(d / 2), 2);
      out('p02-split', fmt(100 * di, 1) + ' / ' + fmt(100 * bi, 1) + ' %');
      plot(svg, { x0: 0, x1: 180, y0: 0, y1: 105, xt: [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5, 180], yt: [0, 20, 40, 60, 80, 100],
        xlab: 'Polarizer angle ' + PHI + ' to direction 1 / °', ylab: 'Transmittance / %',
        series: [{ x: ph, y: S, cls: 'c-s' }, { x: ph, y: P, cls: 'c-p' }, { x: ph, y: Xc, cls: 'c-x' }],
        legend: [{ cls: 'c-s', k: 'k-s', t: 'single polarizer', w: 140 }, { cls: 'c-p', k: 'k-p', t: 'parallel', w: 78 }, { cls: 'c-x', k: 'k-x', t: 'crossed', w: 72 }] });
    }
    bind(['p02-t1', 'p02-t2', 'p02-dd2'], upd); upd();
  })();

  // ---------- Demonstration 3: anisotropic Lorentz oscillator in a film
  (function () {
    var sa = document.getElementById('p02-d3a'); if (!sa) return;
    var sb = document.getElementById('p02-d3b'), sc = document.getElementById('p02-d3c');
    function C(r, i) { return { r: r, i: i || 0 }; }
    function add(a, b) { return C(a.r + b.r, a.i + b.i); }
    function subc(a, b) { return C(a.r - b.r, a.i - b.i); }
    function mul(a, b) { return C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r); }
    function div(a, b) { var q = b.r * b.r + b.i * b.i; return C((a.r * b.r + a.i * b.i) / q, (a.i * b.r - a.r * b.i) / q); }
    function sqrtc(a) { var m = Math.hypot(a.r, a.i), r = Math.sqrt((m + a.r) / 2), i = Math.sqrt(Math.max(0, (m - a.r) / 2)); if (a.i < 0) i = -i; return C(r, i); }
    function expi(a) { var e = Math.exp(-a.i); return C(e * Math.cos(a.r), e * Math.sin(a.r)); } // exp(i a)
    function abs2(a) { return a.r * a.r + a.i * a.i; }
    function scal(a, s) { return C(a.r * s, a.i * s); }
    var x0 = 1900, x1 = 1540, nus = range(x0, x1, 721);
    function tcoef(N, nu, dcm, fres) {
      var beta = scal(N, 2 * Math.PI * nu * dcm), e1 = expi(beta);
      if (!fres) return e1;
      var one = C(1), r = div(subc(one, N), add(one, N));
      var tt = div(scal(N, 4), mul(add(one, N), add(one, N)));
      return div(mul(tt, e1), subc(one, mul(mul(r, r), expi(scal(beta, 2)))));
    }
    function upd() {
      var S1 = val('p02-s1'), S2 = val('p02-s2'), nu0 = val('p02-nu0'), g = val('p02-g');
      var e1 = val('p02-einf'), de = val('p02-de'), dum = val('p02-d'), phi = val('p02-phi') * Math.PI / 180;
      var fres = document.getElementById('p02-fres').checked;
      out('p02-s1-o', S1); out('p02-s2-o', S2); out('p02-nu0-o', nu0);
      out('p02-g-o', g); out('p02-einf-o', e1.toFixed(2)); out('p02-de-o', fmt(de, 3)); out('p02-d-o', dum.toFixed(1));
      out('p02-phi-o', Math.round(phi * 180 / Math.PI) + '°');
      var c = Math.cos(phi), s = Math.sin(phi), dcm = dum * 1e-4;
      var n1 = [], n2 = [], k1 = [], k2 = [], Ts = [], Tp = [], Tx = [];
      nus.forEach(function (nu) {
        var L = div(C(1), C(nu0 * nu0 - nu * nu, -g * nu));
        var N1 = sqrtc(add(C(e1), scal(L, S1 * S1))), N2 = sqrtc(add(C(e1 + de), scal(L, S2 * S2)));
        n1.push(N1.r); n2.push(N2.r); k1.push(N1.i); k2.push(N2.i);
        var t1 = tcoef(N1, nu, dcm, fres), t2 = tcoef(N2, nu, dcm, fres);
        Ts.push(100 * (abs2(t1) * c * c + abs2(t2) * s * s));
        Tp.push(100 * abs2(add(scal(t1, c * c), scal(t2, s * s))));
        Tx.push(100 * abs2(subc(t1, t2)) * s * s * c * c);
      });
      var xt = [1900, 1850, 1800, 1750, 1700, 1650, 1600, 1550];
      var all = n1.concat(n2, k1, k2), top = Math.ceil(Math.max.apply(null, all) * 2) / 2, bot = Math.min(0, Math.floor(Math.min.apply(null, all) * 2) / 2);
      var yt = []; for (var v = bot; v <= top + 1e-9; v += (top - bot > 3 ? 1 : 0.5)) yt.push(+v.toFixed(1));
      var wl = 'Wavenumber / cm\u207b\u00b9';
      plot(sa, { x0: x0, x1: x1, y0: bot, y1: top, xt: xt, yt: yt, xlab: wl, ylab: 'Optical constants',
        series: [{ x: nus, y: n1, cls: 'c-p' }, { x: nus, y: n2, cls: 'c-p dash2' }, { x: nus, y: k1, cls: 'c-x' }, { x: nus, y: k2, cls: 'c-x dash2' }],
        legend: [{ cls: 'c-p', k: 'k-p', t: sub(mi('n'), '1'), w: 30 }, { cls: 'c-p dash2', k: 'k-p', t: sub(mi('n'), '2'), w: 30 }, { cls: 'c-x', k: 'k-x', t: sub(mi('\u03ba'), '1'), w: 30 }, { cls: 'c-x dash2', k: 'k-x', t: sub(mi('\u03ba'), '2'), w: 30 }] });
      plot(sb, { x0: x0, x1: x1, y0: 0, y1: 105, xt: xt, yt: [0, 25, 50, 75, 100], xlab: wl, ylab: 'Transmittance / %',
        series: [{ x: nus, y: Ts, cls: 'c-s' }, { x: nus, y: Tp, cls: 'c-p' }],
        legend: [{ cls: 'c-s', k: 'k-s', t: 'single polarizer', w: 140 }, { cls: 'c-p', k: 'k-p', t: 'parallel polarizers', w: 160 }] });
      var mx = Math.max.apply(null, Tx), step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20].filter(function (q) { return mx / q <= 5; })[0] || 25;
      var ymax = Math.max(step, Math.ceil(mx * 1.08 / step) * step), yts = [];
      for (var q = 0; q <= ymax + 1e-9; q += step) yts.push(+q.toFixed(3));
      plot(sc, { x0: x0, x1: x1, y0: 0, y1: ymax, xt: xt, yt: yts, xlab: wl, ylab: 'Transmittance / %',
        series: [{ x: nus, y: Tx, cls: 'c-x' }],
        legend: [{ cls: 'c-x', k: 'k-x', t: 'crossed polarizers (own scale)', w: 240 }] });
    }
    bind(['p02-s1', 'p02-s2', 'p02-nu0', 'p02-g', 'p02-einf', 'p02-de', 'p02-d', 'p02-phi', 'p02-fres'], upd);
    var f = document.getElementById('p02-fres'); if (f) f.addEventListener('change', upd);
    upd();
  })();
})();
// Beyond Absorbance, Perspective 03: orientation calculator (no libraries).
(function () {
  var box = document.querySelector('[data-p03-calc]');
  if (!box) return;
  function mi(t) { return '<tspan class="mi">' + t + '</tspan>'; }
  // complex helpers, [re, im]
  function mul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function div(a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function csqrt(a) { var r = Math.hypot(a[0], a[1]), re = Math.sqrt((r + a[0]) / 2), im = Math.sqrt(Math.max(r - a[0], 0) / 2); return [re, a[1] < 0 ? -im : im]; }
  function kE(chi, c2, eb) { return csqrt(div(mul([eb, 0], [eb + chi[0], chi[1]]), [eb + chi[0] * c2, chi[1] * c2]))[1]; }
  function k2(chi, eb) { return csqrt([eb + chi[0], chi[1]])[1]; }
  function ang(r) { return Math.asin(Math.sqrt(Math.min(Math.max(r, 0), 1))) * 180 / Math.PI; }
  // at resonance, chi = i*eta  (Eqs. 17, 18)
  function recRes(eta, th, nb) {
    if (eta < 1e-6) return th * 180 / Math.PI;
    var eb = nb * nb, c2 = Math.pow(Math.cos(th), 2);
    return ang(kE([0, eta], c2, eb) / k2([0, eta], eb));
  }
  // band maxima: Lorentz band with gamma << nu0, x = (nu - nu0)/gamma, chi = eta/(-2x - i)
  function maxOf(f, a, b) {
    var n = 400, bx = a, bv = -1;
    for (var i = 0; i <= n; i++) { var x = a + (b - a) * i / n, v = f(x); if (v > bv) { bv = v; bx = x; } }
    var h = (b - a) / n, lo = bx - h, hi = bx + h;
    for (var k = 0; k < 40; k++) { var m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (f(m1) < f(m2)) lo = m1; else hi = m2; }
    var xm = (lo + hi) / 2; return [xm, f(xm)];
  }
  function recPeak(eta, th, nb) {
    if (eta < 1e-6) return [th * 180 / Math.PI, 0];
    var eb = nb * nb, c2 = Math.pow(Math.cos(th), 2);
    function chi(x) { var d = 4 * x * x + 1; return [-2 * x * eta / d, eta / d]; }
    var p1 = maxOf(function (x) { return kE(chi(x), c2, eb); }, -4, 4 + 2 * eta);
    var p2 = maxOf(function (x) { return k2(chi(x), eb); }, -4, 4 + 2 * eta);
    return [ang(p1[1] / p2[1]), p1[0]];
  }
  var svg = document.getElementById('p03-plot');
  function draw(eta, th, nb) {
    var vb = svg.viewBox.baseVal, W = vb.width, H = vb.height, L = 62, R = 22, Tm = 34, B = 44;
    var x0 = 0, x1 = 10, thd = th * 180 / Math.PI;
    var xs = [], yr = [], yp = [];
    for (var i = 0; i <= 120; i++) { var e = x1 * i / 120; xs.push(e); yr.push(recRes(e, th, nb)); yp.push(recPeak(e, th, nb)[0]); }
    var lo = Math.min.apply(null, yr.concat(yp, [thd])), hi = Math.max.apply(null, yr.concat(yp, [thd]));
    var y0 = Math.max(0, Math.floor((lo - 2) / 5) * 5), y1 = Math.min(90, Math.ceil((hi + 2) / 5) * 5);
    if (y1 - y0 < 10) { y1 = Math.min(90, y0 + 10); }
    var step = (y1 - y0) > 40 ? 10 : 5;
    function X(v) { return L + (v - x0) / (x1 - x0) * (W - L - R); }
    function Y(v) { return Tm + (y1 - v) / (y1 - y0) * (H - Tm - B); }
    var s = '';
    for (var t = y0; t <= y1 + 1e-9; t += step) {
      s += '<line class="grid" x1="' + L + '" y1="' + Y(t) + '" x2="' + (W - R) + '" y2="' + Y(t) + '"/>';
      s += '<text class="tick" x="' + (L - 8) + '" y="' + (Y(t) + 4) + '" text-anchor="end">' + t + '°</text>';
    }
    for (var u = 0; u <= 10; u += 2) {
      s += '<line class="ax" x1="' + X(u) + '" y1="' + (H - B) + '" x2="' + X(u) + '" y2="' + (H - B + 5) + '"/>';
      s += '<text class="tick" x="' + X(u) + '" y="' + (H - B + 18) + '" text-anchor="middle">' + u + '</text>';
    }
    s += '<line class="ax" x1="' + L + '" y1="' + (H - B) + '" x2="' + (W - R) + '" y2="' + (H - B) + '"/>';
    s += '<line class="ax" x1="' + L + '" y1="' + Tm + '" x2="' + L + '" y2="' + (H - B) + '"/>';
    s += '<text class="lab" x="' + ((L + W - R) / 2) + '" y="' + (H - 6) + '" text-anchor="middle">Oscillator contribution ' + mi('η') + '</text>';
    s += '<text class="lab" transform="translate(15,' + ((Tm + H - B) / 2) + ') rotate(-90)" text-anchor="middle">Recovered orientation</text>';
    function path(ys) { var d = ''; for (var i = 0; i < xs.length; i++) d += (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(ys[i]).toFixed(1); return d; }
    s += '<line class="c-a dash" x1="' + L + '" y1="' + Y(thd) + '" x2="' + (W - R) + '" y2="' + Y(thd) + '"/>';
    s += '<path class="c-p" d="' + path(yp) + '"/>';
    s += '<path class="c-k" d="' + path(yr) + '"/>';
    s += '<line class="live-l" x1="' + X(eta) + '" y1="' + Tm + '" x2="' + X(eta) + '" y2="' + (H - B) + '"/>';
    var lg = [['c-k', 'k-k', 'at ' + mi('ν̃') + '<tspan class="sb" dy="4">0</tspan><tspan dy="-4"> </tspan>', 90],
              ['c-p', 'k-n', 'band maxima', 120], ['c-a dash', 'k-a', 'band areas = true ' + mi('θ'), 160]];
    var lx = L;
    lg.forEach(function (g) {
      s += '<line class="' + g[0] + '" x1="' + lx + '" y1="14" x2="' + (lx + 22) + '" y2="14"/>';
      s += '<text class="key ' + g[1] + '" x="' + (lx + 28) + '" y="19">' + g[2] + '</text>';
      lx += 28 + g[3];
    });
    svg.innerHTML = s;
  }
  function v(id) { return parseFloat(document.getElementById(id).value); }
  function o(id, t) { document.getElementById(id).textContent = t; }
  function update() {
    var eta = v('p03-eta'), thd = v('p03-th'), nb = v('p03-nb'), th = thd * Math.PI / 180;
    o('p03-eta-o', eta.toFixed(2)); o('p03-th-o', thd.toFixed(0) + '°'); o('p03-nb-o', nb.toFixed(2));
    var pk = recPeak(eta, th, nb);
    o('p03-true', thd.toFixed(1) + '°');
    o('p03-res', recRes(eta, th, nb).toFixed(1) + '°');
    o('p03-pk', pk[0].toFixed(1) + '°');
    o('p03-ar', thd.toFixed(1) + '°');
    o('p03-sh', pk[1].toFixed(2) + ' γ');
    draw(eta, th, nb);
  }
  ['p03-eta', 'p03-th', 'p03-nb'].forEach(function (id) { document.getElementById(id).addEventListener('input', update); });
  update();
})();
