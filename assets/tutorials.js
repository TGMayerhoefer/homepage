// Beyond Absorbance, From Molecules to Spectra 01: the molecular squared-cosine relationship.
(function () {
  var box = document.querySelector('[data-tu-cos2]');
  if (!box) return;
  var CX = 150, CY = 150, R = 108;
  var sl = document.getElementById('tu-phi'), out = document.getElementById('tu-phi-o');
  var pP = document.getElementById('tu-p'), pC = document.getElementById('tu-c');
  var plot = document.getElementById('tu-plot'), dial = document.getElementById('tu-dial');
  var L = +plot.dataset.l, Rr = +plot.dataset.r, T = +plot.dataset.t, B = +plot.dataset.b;
  function f(v) { return v.toFixed(1); }
  function arrow(x1, y1, x2, y2) {
    var a = Math.atan2(y2 - y1, x2 - x1), h = 11, w = 6;
    var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    return '<line class="mv" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/>' +
      '<polygon class="mv-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
  }
  function set(phi) {
    phi = Math.max(0, Math.min(180, phi));
    var a = phi * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), c = Math.cos(a), v = c * c;
    var r = R * 0.86, mx = CX + r * ux, my = CY + r * uy;
    document.getElementById('tu-mu').innerHTML = arrow(CX, CY, mx, my);
    var mol = document.getElementById('tu-mol').children;
    mol[0].setAttribute('x1', f(CX - 20 * ux)); mol[0].setAttribute('y1', f(CY - 20 * uy));
    mol[0].setAttribute('x2', f(CX + 20 * ux)); mol[0].setAttribute('y2', f(CY + 20 * uy));
    mol[1].setAttribute('cx', f(CX - 20 * ux)); mol[1].setAttribute('cy', f(CY - 20 * uy));
    mol[2].setAttribute('cx', f(CX + 20 * ux)); mol[2].setAttribute('cy', f(CY + 20 * uy));
    var px = CX + r * c * ux, py = CY + r * c * uy;
    var pr = document.getElementById('tu-proj'); pr.setAttribute('x2', f(px)); pr.setAttribute('y2', f(py));
    var dr = document.getElementById('tu-drop'); dr.setAttribute('x2', f(px)); dr.setAttribute('y2', f(py));
    var ar = 34;
    document.getElementById('tu-arc').setAttribute('d', 'M' + f(CX + ar) + ',' + CY + ' A' + ar + ',' + ar + ' 0 0 0 ' + f(CX + ar * Math.cos(a)) + ',' + f(CY - ar * Math.sin(a)));
    var pl = document.getElementById('tu-phil');
    pl.setAttribute('x', f(CX + 50 * Math.cos(a / 2))); pl.setAttribute('y', f(CY - 50 * Math.sin(a / 2) + 5));
    var ml = document.getElementById('tu-mul');
    ml.setAttribute('x', f(mx + 16 * ux)); ml.setAttribute('y', f(my + 16 * uy + 5));
    var X = L + phi / 180 * (Rr - L), Y = B - v * (B - T);
    var ll = document.getElementById('tu-ll'); ll.setAttribute('x1', f(X)); ll.setAttribute('x2', f(X));
    var lp = document.getElementById('tu-lp'); lp.setAttribute('cx', f(X)); lp.setAttribute('cy', f(Y));
    sl.value = phi;
    out.textContent = (Math.round(phi * 10) / 10) + '°';
    pP.textContent = (100 * v).toFixed(1) + ' %';
    pC.textContent = v.toFixed(3);
  }
  sl.addEventListener('input', function () { set(parseFloat(sl.value)); });
  box.querySelectorAll('button[data-phi]').forEach(function (b) {
    b.addEventListener('click', function () { set(parseFloat(b.dataset.phi)); });
  });
  var drag = false;
  function fromEvent(e) {
    var pt = dial.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    var p = pt.matrixTransform(dial.getScreenCTM().inverse());
    var deg = Math.abs(Math.atan2(-(p.y - CY), p.x - CX) * 180 / Math.PI);
    set(Math.round(deg * 2) / 2);
  }
  dial.addEventListener('pointerdown', function (e) { drag = true; dial.setPointerCapture(e.pointerId); fromEvent(e); });
  dial.addEventListener('pointermove', function (e) { if (drag) fromEvent(e); });
  dial.addEventListener('pointerup', function () { drag = false; });
  dial.addEventListener('pointercancel', function () { drag = false; });
  set(parseFloat(sl.value));
})();

// From Molecules to Spectra 02: single damped harmonic oscillator.
(function () {
  var box = document.querySelector('[data-tu-osc]');
  if (!box) return;
  var D = {S: 300, g: 40, eb: 1.0, nu: 1000}, NU0 = 1000, LO = 600, HI = 1400;
  var ids = {S: 'tu-S', g: 'tu-g', eb: 'tu-eb', nu: 'tu-nu'};
  var el = {}; Object.keys(ids).forEach(function (k) { el[k] = document.getElementById(ids[k]); el[k + 'o'] = document.getElementById(ids[k] + '-o'); });
  var L = 52, R = 448, T = 28, B = 168;
  function eps(nu, S, g, eb) {
    var a = NU0 * NU0 - nu * nu, b = g * nu, d = a * a + b * b;
    return [eb + S * S * a / d, S * S * b / d];
  }
  function nice(lo, hi) {
    var span = hi - lo || 1, step = Math.pow(10, Math.floor(Math.log10(span / 4))), m = span / 4 / step;
    step *= m > 5 ? 10 : m > 2 ? 5 : m > 1 ? 2 : 1;
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step, step];
  }
  function fmt(v) { return (Math.abs(v) < 1e-9 ? 0 : v).toFixed(Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2).replace('-', '−'); }
  function draw(svg, xs, ys, cls, base, nu, val) {
    var lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
    if (base !== null) { lo = Math.min(lo, base); hi = Math.max(hi, base); }
    if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
    var n = nice(lo, hi), y0 = n[0], y1 = n[1], st = n[2];
    var X = function (v) { return L + (v - LO) / (HI - LO) * (R - L); }, Y = function (v) { return B - (v - y0) / (y1 - y0) * (B - T); };
    var s = '';
    for (var v = y0; v <= y1 + st / 2; v += st) s += '<line class="grid" x1="' + L + '" x2="' + R + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="tick" x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end">' + fmt(v) + '</text>';
    for (var x = LO; x <= HI; x += 200) s += '<line class="grid" y1="' + T + '" y2="' + B + '" x1="' + X(x) + '" x2="' + X(x) + '"/><text class="tick" y="' + (B + 16) + '" x="' + X(x) + '" text-anchor="middle">' + x + '</text>';
    if (base !== null) s += '<line class="bgl" x1="' + L + '" x2="' + R + '" y1="' + Y(base).toFixed(1) + '" y2="' + Y(base).toFixed(1) + '"/><text class="tick" x="' + (R - 4) + '" y="' + (Y(base) - 5).toFixed(1) + '" text-anchor="end"><tspan class="mi">ε</tspan><tspan class="mi sb" dy="4">b</tspan></text>';
    s += '<rect class="frame" x="' + L + '" y="' + T + '" width="' + (R - L) + '" height="' + (B - T) + '"/>';
    s += '<polyline class="' + cls + '" points="' + xs.map(function (x, i) { return X(x).toFixed(1) + ',' + Y(ys[i]).toFixed(1); }).join(' ') + '"/>';
    s += '<line class="live-l" x1="' + X(nu) + '" x2="' + X(nu) + '" y1="' + T + '" y2="' + B + '"/><circle class="live-p" r="5" cx="' + X(nu).toFixed(1) + '" cy="' + Y(val).toFixed(1) + '"/>';
    s += '<text class="tick" x="' + ((L + R) / 2) + '" y="' + (B + 30) + '" text-anchor="middle">Wavenumber / cm⁻¹</text>';
    svg.querySelector('.plot').innerHTML = s;
  }
  function update() {
    var S = +el.S.value, g = +el.g.value, eb = +el.eb.value, nu = +el.nu.value;
    el.So.textContent = S + ' cm⁻¹'; el.go.textContent = g + ' cm⁻¹'; el.ebo.textContent = eb.toFixed(2); el.nuo.textContent = nu + ' cm⁻¹';
    var xs = [], re = [], im = [];
    for (var x = LO; x <= HI; x += 2) { var e = eps(x, S, g, eb); xs.push(x); re.push(e[0]); im.push(e[1]); }
    var e0 = eps(nu, S, g, eb);
    draw(document.getElementById('tu-re'), xs, re, 'c-re', eb, nu, e0[0]);
    draw(document.getElementById('tu-im'), xs, im, 'c-im', null, nu, e0[1]);
    document.getElementById('tu-er').textContent = e0[0].toFixed(3).replace('-', '−');
    document.getElementById('tu-ei').textContent = e0[1].toFixed(3);
  }
  Object.keys(ids).forEach(function (k) { el[k].addEventListener('input', update); });
  document.getElementById('tu-reset').addEventListener('click', function () { Object.keys(D).forEach(function (k) { el[k].value = D[k]; }); update(); });
  update();
})();

// From Molecules to Spectra 03: E, P and D in an anisotropic material; rotating an oscillator.
(function () {
  function f(v) { return v.toFixed(1); }
  function arrow(x1, y1, x2, y2, cls) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), h = Math.min(11, len * 0.5), w = h * 0.55;
    if (len < 1) return '';
    var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    return '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/>' +
      '<polygon class="' + cls + '-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
  }
  function deg(x, y) { var a = Math.atan2(y, x) * 180 / Math.PI; return a < -0.05 ? a + 360 : Math.max(a, 0); }
  var b1 = document.querySelector('[data-tu-eps]');
  if (b1) {
    var ph = document.getElementById('tu-phi3'), ex = document.getElementById('tu-ex'), ey = document.getElementById('tu-ey');
    var upd1 = function () {
      var p = +ph.value * Math.PI / 180, a = +ex.value, b = +ey.value;
      document.getElementById('tu-phi3-o').textContent = ph.value + '°';
      document.getElementById('tu-ex-o').textContent = a.toFixed(1); document.getElementById('tu-ey-o').textContent = b.toFixed(1);
      var Ex = Math.cos(p), Ey = Math.sin(p), Dx = a * Ex, Dy = b * Ey, Px = Dx - Ex, Py = Dy - Ey;
      var cx = 260, cy = 268, sc = 40;   // 6 units -> 240 px
      var s = '<line class="ax" x1="20" y1="' + cy + '" x2="500" y2="' + cy + '"/><line class="ax" x1="' + cx + '" y1="' + cy + '" x2="' + cx + '" y2="12"/>' +
        '<text class="axl" x="498" y="' + (cy - 6) + '" text-anchor="end"><tspan class="mi">x</tspan></text><text class="axl" x="' + (cx + 8) + '" y="22"><tspan class="mi">y</tspan></text>';
      for (var r = 1; r <= 6; r++) s += '<path class="ring" d="M' + (cx - r * sc) + ',' + cy + ' A' + r * sc + ',' + r * sc + ' 0 0 1 ' + (cx + r * sc) + ',' + cy + '"/>';
      s += arrow(cx, cy, cx + Px * sc, cy - Py * sc, 'pv') + arrow(cx, cy, cx + Dx * sc, cy - Dy * sc, 'dv') + arrow(cx, cy, cx + Ex * sc, cy - Ey * sc, 'ev');
      var lab = function (x, y, cls, t) { var L = Math.hypot(x, y) || 1; return '<text class="' + cls + '" x="' + f(cx + (x + 0.45 * x / L) * sc) + '" y="' + f(cy - (y + 0.45 * y / L) * sc + 5) + '" text-anchor="middle">' + t + '</text>'; };
      s += lab(Ex, Ey, 'lbl-e', '<tspan class="mb lbl-e">E</tspan>') + lab(Dx, Dy, 'lbl-d', '<tspan class="mb lbl-d">D</tspan>/<tspan class="mi lbl-d">ε</tspan><tspan class="sb lbl-d" dy="4">0</tspan>') + (Math.hypot(Px, Py) > 0.3 ? lab(Px, Py, 'lbl-p', '<tspan class="mb lbl-p">P</tspan>/<tspan class="mi lbl-p">ε</tspan><tspan class="sb lbl-p" dy="4">0</tspan>') : '');
      document.querySelector('#tu-edp .plot').innerHTML = s;
      var aE = deg(Ex, Ey), aD = deg(Dx, Dy);
      document.getElementById('tu-aE').textContent = aE.toFixed(1) + '°';
      document.getElementById('tu-aD').textContent = aD.toFixed(1) + '°';
      document.getElementById('tu-aP').textContent = Math.hypot(Px, Py) < 1e-9 ? '—' : deg(Px, Py).toFixed(1) + '°';
      document.getElementById('tu-aED').textContent = Math.abs(aE - aD).toFixed(1) + '°';
    };
    [ph, ex, ey].forEach(function (e) { e.addEventListener('input', upd1); });
    document.getElementById('tu-iso').addEventListener('click', function () { ey.value = ex.value; upd1(); });
    document.getElementById('tu-reset3').addEventListener('click', function () { ph.value = 45; ex.value = 4; ey.value = 2; upd1(); });
    upd1();
  }
  var b2 = document.querySelector('[data-tu-rot]');
  if (b2) {
    var S = 300, G = 40, NU0 = 1000, LO = 700, HI = 1300, th = document.getElementById('tu-th');
    var xs = [], chi = [];
    for (var x = LO; x <= HI; x += 2) { var a = NU0 * NU0 - x * x, b = G * x, d = a * a + b * b; xs.push(x); chi.push([S * S * a / d, S * S * b / d]); }
    var L = 52, R = 448, T = 28;
    function plot(id, part, B, y0, y1, st, c) {
      var X = function (v) { return L + (v - LO) / (HI - LO) * (R - L); }, Y = function (v) { return B - (v - y0) / (y1 - y0) * (B - T); };
      var s = '';
      for (var v = y0; v <= y1 + 1e-9; v += st) s += '<line class="grid" x1="' + L + '" x2="' + R + '" y1="' + f(Y(v)) + '" y2="' + f(Y(v)) + '"/><text class="tick" x="' + (L - 6) + '" y="' + f(Y(v) + 4) + '" text-anchor="end">' + (Math.abs(v) < 1e-9 ? '0' : v.toFixed(1).replace('-', '−')) + '</text>';
      for (var x = LO; x <= HI; x += 100) s += '<text class="tick" y="' + (B + 16) + '" x="' + X(x) + '" text-anchor="middle">' + (x % 200 === 0 ? x : '') + '</text>';
      s += '<line class="zero" x1="' + L + '" x2="' + R + '" y1="' + f(Y(0)) + '" y2="' + f(Y(0)) + '"/><rect class="frame" x="' + L + '" y="' + T + '" width="' + (R - L) + '" height="' + (B - T) + '"/>';
      [['c-xx', c[0]], ['c-yy', c[1]], ['c-xy', c[2]]].forEach(function (q) {
        s += '<polyline class="' + q[0] + '" points="' + xs.map(function (x, i) { return f(X(x)) + ',' + f(Y(q[1] * chi[i][part])); }).join(' ') + '"/>';
      });
      if (B > 170) s += '<text class="tick" x="' + ((L + R) / 2) + '" y="' + (B + 30) + '" text-anchor="middle">Wavenumber / cm⁻¹</text>';
      document.querySelector('#' + id + ' .plot').innerHTML = s;
    }
    var upd2 = function () {
      var t = +th.value * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), fx = [c * c, s * s, s * c];
      document.getElementById('tu-th-o').textContent = th.value + '°';
      ['tu-fxx', 'tu-fyy', 'tu-fxy'].forEach(function (id, i) { var v = Math.abs(fx[i]) < 5e-4 ? 0 : fx[i]; document.getElementById(id).textContent = v.toFixed(3).replace('-', '−'); });
      plot('tu-rim', 1, 160, -1.5, 2.5, 0.5, fx);
      plot('tu-rre', 0, 170, -1.5, 1.5, 0.5, fx);
      var cx = 100, cy = 100, r = 70, ux = c, uy = -s;
      var d = '<circle class="ring" cx="100" cy="100" r="80"/><line class="ax" x1="12" y1="100" x2="188" y2="100"/><line class="ax" x1="100" y1="188" x2="100" y2="12"/>' +
        '<text class="axl" x="186" y="94" text-anchor="end"><tspan class="mi">x</tspan></text><text class="axl" x="106" y="22"><tspan class="mi">y</tspan></text>' +
        '<line class="bond" x1="' + f(cx - 18 * ux) + '" y1="' + f(cy - 18 * uy) + '" x2="' + f(cx + 18 * ux) + '" y2="' + f(cy + 18 * uy) + '"/>' +
        '<circle class="atom" cx="' + f(cx - 18 * ux) + '" cy="' + f(cy - 18 * uy) + '" r="8"/><circle class="atom" cx="' + f(cx + 18 * ux) + '" cy="' + f(cy + 18 * uy) + '" r="6"/>' +
        arrow(cx, cy, cx + r * ux, cy + r * uy, 'mv') +
        '<text class="lbl-m" x="' + f(cx + (r + 14) * ux) + '" y="' + f(cy + (r + 14) * uy + 5) + '" text-anchor="middle"><tspan class="mb lbl-m">u</tspan></text>' +
        '<path class="arc" d="M' + (cx + 30) + ',' + cy + ' A30,30 0 0 0 ' + f(cx + 30 * c) + ',' + f(cy - 30 * s) + '"/>' +
        '<text x="' + f(cx + 42 * Math.cos(t / 2)) + '" y="' + f(cy - 42 * Math.sin(t / 2) + 5) + '"><tspan class="mi">θ</tspan></text>';
      document.querySelector('#tu-rdial .plot').innerHTML = d;
    };
    th.addEventListener('input', upd2);
    b2.querySelectorAll('button[data-th]').forEach(function (b) { b.addEventListener('click', function () { th.value = b.dataset.th; upd2(); }); });
    upd2();
  }
})();

// From Molecules to Spectra 04: transverse D, nontransverse E.
(function () {
  var box = document.querySelector('[data-tu-int]');
  if (!box) return;
  function f(v) { return v.toFixed(1); }
  function arrow(x1, y1, x2, y2, cls) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), h = Math.min(11, len * 0.5), w = h * 0.55;
    if (len < 1) return '';
    var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    return '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/>' +
      '<polygon class="' + cls + '-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
  }
  var t = document.getElementById('tu-it'), b = document.getElementById('tu-ib'), d = document.getElementById('tu-id');
  function upd() {
    var th = +t.value * Math.PI / 180, eb = +b.value, de = +d.value, s = Math.sin(th), c = Math.cos(th);
    document.getElementById('tu-it-o').textContent = t.value + '°';
    document.getElementById('tu-ib-o').textContent = eb.toFixed(1); document.getElementById('tu-id-o').textContent = de.toFixed(1);
    var r = -de * s * c / (eb + de * c * c), Ex = 1, Ez = r;
    var Dx = (eb + de * s * s) * Ex + de * s * c * Ez;   // D/eps0, Dz = 0
    var big = Math.max(Math.hypot(Ex, Ez), Dx), sc = 330 / big;
    var ox = 90, oy = 150, sy = 50;   // origin inside the material; surface at y = 50 (z up)
    var g = '<rect class="med1" x="10" y="10" width="500" height="40"/><rect class="med2" x="10" y="50" width="500" height="240"/><rect class="med2a" x="10" y="50" width="500" height="240"/>' +
      '<line class="surf" x1="10" y1="' + sy + '" x2="510" y2="' + sy + '"/><text class="ptx2" x="18" y="34">incident side (isotropic)</text><text class="ptx2" x="18" y="282">anisotropic material</text>' +
      arrow(470, 250, 470, 70, 'nrm') + '<text class="ptx2" x="478" y="80"><tspan class="mi">z</tspan></text><text class="ptx2" x="478" y="94">normal</text>' +
      '<line class="axis" x1="30" y1="' + oy + '" x2="440" y2="' + oy + '"/><text class="ptx2" x="34" y="' + (oy - 6) + '"><tspan class="mi">x</tspan></text>';
    var L = 120; g += '<line class="oax" x1="' + f(ox - L * s) + '" y1="' + f(oy + L * c) + '" x2="' + f(ox + L * s) + '" y2="' + f(oy - L * c) + '"/>' +
      '<text class="lbl-y" font-size="12" x="' + f(ox - L * s + 6) + '" y="' + f(oy + L * c + 4) + '">optical axis</text>';
    g += arrow(ox, oy, ox + Dx * sc, oy, 'dv') + arrow(ox, oy, ox + Ex * sc, oy - Ez * sc, 'ev');
    g += '<text class="lbl-d" x="' + f(ox + Dx * sc + 6) + '" y="' + (oy + 5) + '"><tspan class="mb lbl-d">D</tspan>/<tspan class="mi lbl-d">ε</tspan><tspan class="sb lbl-d" dy="4">0</tspan></text>';
    g += '<text class="lbl-e" x="' + f(ox + Ex * sc + 6) + '" y="' + f(oy - Ez * sc + 18) + '"><tspan class="mb lbl-e">E</tspan></text>';
    document.querySelector('#tu-int .plot').innerHTML = g;
    document.getElementById('tu-ir').textContent = (Math.abs(r) < 5e-4 ? 0 : r).toFixed(3).replace('-', '−');
    document.getElementById('tu-ia').textContent = Math.abs(Math.atan(r) * 180 / Math.PI).toFixed(1) + '°';
  }
  [t, b, d].forEach(function (e) { e.addEventListener('input', upd); });
  document.getElementById('tu-iiso').addEventListener('click', function () { d.value = 0; upd(); });
  document.getElementById('tu-ireset').addEventListener('click', function () { t.value = 45; b.value = 2; d.value = 2; upd(); });
  upd();
})();

// From Molecules to Spectra 05: eigenwaves, indicatrix, walk-off.
(function () {
  function f(v) { return v.toFixed(1); }
  function arrow(x1, y1, x2, y2, cls, hh) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), h = Math.min(hh || 11, len * 0.5), w = h * 0.55;
    if (len < 1) return '';
    var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    return '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/>' +
      '<polygon class="' + cls + '-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
  }
  function T(x, y, cls, inner, extra) { return '<text class="' + cls + '" x="' + f(x) + '" y="' + f(y) + '"' + (extra || '') + '>' + inner + '</text>'; }
  function mn(v, d) { return v.toFixed(d).replace('-', '−'); }

  // Figure 1: projections and polarization ellipse
  var eb = document.querySelector('[data-tu-eig]');
  if (eb) {
    var ep = document.getElementById('tu-ep'), ed = document.getElementById('tu-ed'), dial = document.getElementById('tu-edial');
    var upd1 = function () {
      var p = +ep.value * Math.PI / 180, d = +ed.value * Math.PI / 180, c = Math.cos(p), s = Math.sin(p), R = 100, ox = 130, oy = 130;
      document.getElementById('tu-ep-o').textContent = ep.value + '°'; document.getElementById('tu-ed-o').textContent = ed.value + '°';
      var g = '<circle class="ring" cx="130" cy="130" r="100"/>' +
        '<line class="ov" x1="18" y1="130" x2="242" y2="130"/><line class="xv" x1="130" y1="242" x2="130" y2="18"/>' +
        T(196, 148, 'lbl-o', 'ordinary') + T(138, 24, 'lbl-x', 'extraordinary');
      if (c > 0.01) g += '<line class="po" x1="130" y1="130" x2="' + f(ox + R * c) + '" y2="130"/>';
      if (s > 0.01) g += '<line class="px" x1="130" y1="130" x2="130" y2="' + f(oy - R * s) + '"/>';
      g += '<line class="drop" x1="' + f(ox + R * c) + '" y1="' + f(oy - R * s) + '" x2="' + f(ox + R * c) + '" y2="130"/>' +
        '<line class="drop" x1="' + f(ox + R * c) + '" y1="' + f(oy - R * s) + '" x2="130" y2="' + f(oy - R * s) + '"/>';
      g += arrow(ox, oy, ox + R * c, oy - R * s, 'ev');
      g += T(ox + (R + 12) * c - 4, oy - (R + 12) * s + 6, 'lbl-e', '<tspan class="mb lbl-e">E</tspan><tspan class="sb lbl-e" dy="4">inc</tspan>');
      var ar = 34, ax = ox + ar * Math.cos(p), ay = oy - ar * Math.sin(p);
      if (p > 0.05) g += '<path class="arc" d="M' + (ox + ar) + ',' + oy + ' A' + ar + ',' + ar + ' 0 0 0 ' + f(ax) + ',' + f(ay) + '"/>' +
        T(ox + 44 * Math.cos(p / 2) - 2, oy - 44 * Math.sin(p / 2) + 6, 'mi', 'φ');
      dial.querySelector('.plot').innerHTML = g;
      // ellipse: Eo = c cos t, Ee = s cos(t - d)
      var pts = [], i, t;
      for (i = 0; i <= 120; i++) { t = i / 120 * 2 * Math.PI; pts.push(f(130 + R * c * Math.cos(t)) + ',' + f(130 - R * s * Math.cos(t - d))); }
      var h = '<line class="ov" x1="18" y1="130" x2="242" y2="130"/><line class="xv" x1="130" y1="242" x2="130" y2="18"/>' +
        '<polyline class="ell" points="' + pts.join(' ') + '"/>' + T(14, 252, 'tick', 'tangential <tspan class="mb">E</tspan> after the phase difference') ;
      var cd = Math.cos(d), sd = Math.sin(d), st;
      if (c < 0.01 || s < 0.01 || Math.abs(sd) < 0.01) st = 'linear';
      else if (Math.abs(cd) < 0.01 && Math.abs(c - s) < 0.01) st = 'circular';
      else st = 'elliptical';
      // direction of rotation marker
      var t0 = 0.6, x0 = 130 + R * c * Math.cos(t0), y0 = 130 - R * s * Math.cos(t0 - d), x1 = 130 + R * c * Math.cos(t0 + 0.12), y1 = 130 - R * s * Math.cos(t0 + 0.12 - d);
      if (st !== 'linear') h += arrow(x0, y0, x1 + (x1 - x0) * 2, y1 + (y1 - y0) * 2, 'sv', 9);
      document.querySelector('#tu-eell .plot').innerHTML = h;
      document.getElementById('tu-eo').textContent = c.toFixed(3); document.getElementById('tu-ex').textContent = s.toFixed(3);
      document.getElementById('tu-es').textContent = st;
    };
    var dragging = false;
    var fromEvt = function (e) {
      var r = dial.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 260 - 130, y = 130 - (e.clientY - r.top) / r.height * 260;
      var a = Math.round(Math.atan2(y, x) * 180 / Math.PI); ep.value = Math.max(0, Math.min(90, a)); upd1();
    };
    dial.addEventListener('pointerdown', function (e) { dragging = true; dial.setPointerCapture(e.pointerId); fromEvt(e); });
    dial.addEventListener('pointermove', function (e) { if (dragging) fromEvt(e); });
    dial.addEventListener('pointerup', function () { dragging = false; });
    [ep, ed].forEach(function (e) { e.addEventListener('input', upd1); });
    eb.querySelectorAll('[data-ep]').forEach(function (b) { b.addEventListener('click', function () { ep.value = b.dataset.ep; upd1(); }); });
    eb.querySelectorAll('[data-ed]').forEach(function (b) { b.addEventListener('click', function () { ed.value = b.dataset.ed; upd1(); }); });
    document.getElementById('tu-ereset').addEventListener('click', function () { ep.value = 35; ed.value = 0; upd1(); });
    upd1();
  }

  // Figure 2: indicatrix section
  var ib = document.querySelector('[data-tu-ind]');
  if (ib) {
    var no = document.getElementById('tu-no'), ne = document.getElementById('tu-ne'), nt = document.getElementById('tu-nt');
    var upd2 = function () {
      var o = +no.value, e = +ne.value, th = +nt.value * Math.PI / 180, s = Math.sin(th), c = Math.cos(th);
      document.getElementById('tu-no-o').textContent = o.toFixed(2); document.getElementById('tu-ne-o').textContent = e.toFixed(2);
      document.getElementById('tu-nt-o').textContent = nt.value + '°';
      var nx = 1 / Math.sqrt(c * c / (o * o) + s * s / (e * e)), k = 64, ox = 250, oy = 190;
      var g = '<line class="axis" x1="' + (ox - 200) + '" y1="' + oy + '" x2="' + (ox + 200) + '" y2="' + oy + '"/>' +
        '<line class="oax" x1="' + ox + '" y1="' + (oy + 178) + '" x2="' + ox + '" y2="' + (oy - 178) + '"/>' +
        T(ox + 8, oy - 166, 'lbl-y', 'optical axis', ' font-size="12"') +
        '<ellipse class="ind" cx="' + ox + '" cy="' + oy + '" rx="' + f(o * k) + '" ry="' + f(e * k) + '"/>';
      // semiaxis labels
      g += T(ox + o * k + 6, oy + 18, 'mi', 'n<tspan class="sb" dy="4">o</tspan>') + T(ox - 26, oy - e * k - 6, 'mi', 'n<tspan class="sb" dy="4">e</tspan>');
      // wave normal s: angle th from vertical axis
      var L = 170;
      g += arrow(ox, oy, ox + L * s, oy - L * c, 'sv');
      g += T(ox + (L + 10) * s - 4, oy - (L + 10) * c + 2, 'lbl-s', '<tspan class="mb lbl-s">s</tspan>');
      // section line perpendicular to s: direction d = (c, -s) in (x, z) -> screen (c, +s)
      var M = 200;
      g += '<line class="sec" x1="' + f(ox - M * c) + '" y1="' + f(oy - M * s) + '" x2="' + f(ox + M * c) + '" y2="' + f(oy + M * s) + '"/>';
      g += '<line class="rad" x1="' + ox + '" y1="' + oy + '" x2="' + f(ox + nx * k * c) + '" y2="' + f(oy + nx * k * s) + '"/>';
      g += T(ox + nx * k * c + 14, oy + nx * k * s + 6, 'lbl-x', '<tspan class="mi lbl-x">n</tspan><tspan class="sb lbl-x" dy="4">ex</tspan><tspan dy="-4">(</tspan><tspan class="mi lbl-x">θ</tspan>)');
      // angle arc between axis and s
      if (th > 0.05) { var ar = 40; g += '<path class="arc" d="M' + ox + ',' + (oy - ar) + ' A' + ar + ',' + ar + ' 0 0 1 ' + f(ox + ar * s) + ',' + f(oy - ar * c) + '"/>' + T(ox + 52 * Math.sin(th / 2) - 3, oy - 52 * Math.cos(th / 2) + 5, 'mi', 'θ'); }
      // ordinary semiaxis perpendicular to the plane
      g += '<circle class="odot" cx="' + ox + '" cy="' + oy + '" r="8"/><circle class="odot-c" cx="' + ox + '" cy="' + oy + '" r="2.6"/>';
      g += T(18, 372, 'tick', 'ordinary semiaxis (length <tspan class="mi">n</tspan><tspan class="sb" dy="4">o</tspan><tspan dy="-4">) points out of the page at the centre</tspan>');
      document.querySelector('#tu-ind .plot').innerHTML = g;
      document.getElementById('tu-ro').textContent = o.toFixed(4); document.getElementById('tu-rx').textContent = nx.toFixed(4);
      document.getElementById('tu-rb').textContent = mn(nx - o, 4);
    };
    [no, ne, nt].forEach(function (e) { e.addEventListener('input', upd2); });
    ib.querySelectorAll('[data-ind]').forEach(function (b) { b.addEventListener('click', function () { var v = b.dataset.ind.split(','); no.value = v[0]; ne.value = v[1]; upd2(); }); });
    document.getElementById('tu-nreset').addEventListener('click', function () { no.value = 1.5; ne.value = 2; nt.value = 45; upd2(); });
    upd2();
  }

  // Figure 3: k, D, E, S
  var wb = document.querySelector('[data-tu-wo]');
  if (wb) {
    var wt = document.getElementById('tu-wt'), wn = document.getElementById('tu-wo-n'), we = document.getElementById('tu-we');
    var upd3 = function () {
      var th = +wt.value * Math.PI / 180, o = +wn.value, e = +we.value, s = Math.sin(th), c = Math.cos(th);
      document.getElementById('tu-wt-o').textContent = wt.value + '°'; document.getElementById('tu-wo-n-o').textContent = o.toFixed(2); document.getElementById('tu-we-o').textContent = e.toFixed(2);
      // frame: x along surface, z into the crystal (wave normal). Axis u = (s, 0, c). D along x.
      var a = 1 / (o * o), b = 1 / (e * e) - a;
      var Ex = a + b * s * s, Ez = b * s * c, r = Ez / Ex;            // E proportional to eps^-1 D
      var al = Math.atan(r);                                            // tilt of E out of the surface plane (towards +z if > 0)
      var Sx = -Ez, Sz = Ex, nS = Math.hypot(Sx, Sz);                   // S perpendicular to E, along +z
      var psi = Math.atan2(Sx * s + Sz * c, Sx * c - Sz * s);           // not used for display
      var tpsi = (o * o) / (e * e) * Math.tan(th), psiDeg = Math.atan(tpsi) * 180 / Math.PI, rho = psiDeg - wt.value;
      if (+wt.value === 90) { rho = 0; psiDeg = 90; }
      var nx = 1 / Math.sqrt(c * c / (o * o) + s * s / (e * e));
      var ox = 190, oy = 140, sy = 70, K = 130;
      var g = '<rect class="med1" x="10" y="10" width="500" height="' + sy + '"/><rect class="med2" x="10" y="' + sy + '" width="500" height="' + (330 - sy) + '"/><rect class="med2a" x="10" y="' + sy + '" width="500" height="' + (330 - sy) + '"/>' +
        '<line class="surf" x1="10" y1="' + sy + '" x2="510" y2="' + sy + '"/>' + T(18, 30, 'ptx2', 'incident side (isotropic)') + T(18, 322, 'ptx2', 'transparent uniaxial crystal') +
        arrow(ox, 22, ox, sy - 4, 'kv', 9) + T(ox + 8, 44, 'ptx2', 'incident light');
      var Lx = 150, Lu = c > 0.01 ? Math.min(Lx, (oy - sy - 2) / c) : Lx; g += '<line class="oax" x1="' + f(ox - Lu * s) + '" y1="' + f(oy - Lu * c) + '" x2="' + f(ox + Lx * s) + '" y2="' + f(oy + Lx * c) + '"/>' +
        T(ox + Lx * s + 6, Math.min(oy + Lx * c + 4, 300), 'lbl-y', 'optical axis', ' font-size="12"');
      g += '<line class="axis" x1="' + (ox - 160) + '" y1="' + oy + '" x2="' + (ox + 300) + '" y2="' + oy + '"/>';
      // vectors (screen y down = +z)
      g += arrow(ox, oy, ox, oy + 170, 'kv') + T(ox - 22, oy + 174, 'lbl-k', '<tspan class="mb lbl-k">k</tspan>');
      var Ls = 170, sxn = Sx / nS, szn = Sz / nS;
      g += arrow(ox, oy, ox + Ls * sxn, oy + Ls * szn, 'sv') + T(ox + Ls * sxn + 8, oy + Ls * szn + 4, 'lbl-s', '<tspan class="mb lbl-s">S</tspan>');
      g += arrow(ox, oy, ox + K * 1.55, oy, 'dv') + T(ox + K * 1.55 + 8, oy + 5, 'lbl-d', '<tspan class="mb lbl-d">D</tspan>');
      var Le = K * 1.35;
      g += arrow(ox, oy, ox + Le * Math.cos(al), oy + Le * Math.sin(al), 'ev') + T(ox + Le * Math.cos(al) + 8, oy + Le * Math.sin(al) + (al < 0 ? -2 : 16), 'lbl-e', '<tspan class="mb lbl-e">E</tspan>');
      document.querySelector('#tu-wo .plot').innerHTML = g;
      var deg = Math.abs(al) * 180 / Math.PI;
      document.getElementById('tu-wa').textContent = deg.toFixed(2) + '°';
      document.getElementById('tu-wr').textContent = (Math.abs(rho) < 0.005 ? '0.00' : mn(rho, 2)) + '°';
      document.getElementById('tu-wn').textContent = nx.toFixed(4);
    };
    [wt, wn, we].forEach(function (e) { e.addEventListener('input', upd3); });
    document.getElementById('tu-wreset').addEventListener('click', function () { wt.value = 45; wn.value = 1.5; we.value = 2; upd3(); });
    upd3();
  }
})();

// From Molecules to Spectra 06: eigenwave versus projected refractive index.
(function () {
  var box = document.querySelector('[data-tu-cri]');
  if (!box) return;
  function f(v) { return v.toFixed(1); }
  function C(re, im) { return { re: re, im: im }; }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function sc(a, k) { return C(a.re * k, a.im * k); }
  function inv(a) { var d = a.re * a.re + a.im * a.im; return C(a.re / d, -a.im / d); }
  function sqrt(a) { var r = Math.hypot(a.re, a.im), x = Math.sqrt((r + a.re) / 2), y = Math.sqrt(Math.max(0, (r - a.re) / 2)); return C(x, a.im < 0 ? -y : y); }
  var o = document.getElementById('tu-co'), e = document.getElementById('tu-ce'), t = document.getElementById('tu-ct'), l = document.getElementById('tu-cl');
  function calc(no, ne, eta, th) {
    var c = Math.cos(th), s = Math.sin(th), ea = C(no * no, 0), ec = C(ne * ne, eta);
    var nx = inv(sqrt(add(sc(inv(ea), c * c), sc(inv(ec), s * s))));
    var np = add(sc(sqrt(ea), c * c), sc(sqrt(ec), s * s));
    return [nx, np];
  }
  function plot(id, key, th0, no, ne, eta) {
    var X0 = 54, X1 = 318, Y0 = 30, Y1 = 206, N = 91, a = [], b = [], i, r;
    for (i = 0; i < N; i++) { r = calc(no, ne, eta, i * Math.PI / 180); a.push(r[0][key]); b.push(r[1][key]); }
    var lo = Math.min.apply(null, a.concat(b)), hi = Math.max.apply(null, a.concat(b));
    if (key === 'im') { lo = 0; if (hi < 1e-12) hi = 1; }
    var pad = (hi - lo) * 0.08 || 0.05; if (key === 're') { lo -= pad; } hi += pad;
    function X(i) { return X0 + (X1 - X0) * i / 90; } function Y(v) { return Y1 - (Y1 - Y0) * (v - lo) / (hi - lo); }
    function line(arr) { return arr.map(function (v, i) { return f(X(i)) + ',' + f(Y(v)); }).join(' '); }
    var g = '<line class="frame" x1="' + X0 + '" y1="' + Y0 + '" x2="' + X0 + '" y2="' + Y1 + '"/><line class="frame" x1="' + X0 + '" y1="' + Y1 + '" x2="' + X1 + '" y2="' + Y1 + '"/>';
    [0, 30, 60, 90].forEach(function (d) { g += '<text class="tick" x="' + f(X(d)) + '" y="' + (Y1 + 16) + '" text-anchor="middle">' + d + '°</text>'; });
    var dig = (hi - lo) < 0.01 ? 5 : (hi - lo) < 0.1 ? 4 : 3;
    [lo, (lo + hi) / 2, hi].forEach(function (v) { g += '<text class="tick" x="' + (X0 - 6) + '" y="' + f(Y(v) + 4) + '" text-anchor="end">' + v.toFixed(dig) + '</text>'; });
    g += '<text class="tick" x="' + ((X0 + X1) / 2) + '" y="' + (Y1 + 32) + '" text-anchor="middle">wave-normal angle <tspan class="mi">θ</tspan></text>';
    g += '<polyline class="c-pj" points="' + line(b) + '"/><polyline class="c-em" points="' + line(a) + '"/>';
    g += '<line class="live-l" x1="' + f(X(th0)) + '" y1="' + Y0 + '" x2="' + f(X(th0)) + '" y2="' + Y1 + '"/>';
    document.querySelector('#' + id + ' .plot').innerHTML = g;
  }
  function cs(z, d) { return z.re.toFixed(d) + ' + ' + z.im.toFixed(d) + 'i'; }
  function pct(a, b) { if (Math.abs(a) < 1e-12) return 'undefined'; var p = (b / a - 1) * 100; if (Math.abs(p) < 0.005) return '0.00%'; return (p >= 0 ? '+' : '−') + Math.abs(p).toFixed(2) + '%'; }
  function upd() {
    var no = +o.value, ne = +e.value, th = +t.value, eta = +l.value;
    document.getElementById('tu-co-o').textContent = no.toFixed(2); document.getElementById('tu-ce-o').textContent = ne.toFixed(2);
    document.getElementById('tu-ct-o').textContent = th + '°'; document.getElementById('tu-cl-o').textContent = eta.toFixed(3);
    var r = calc(no, ne, eta, th * Math.PI / 180), d = eta > 0 && eta < 0.05 ? 6 : 5;
    document.getElementById('tu-cx').textContent = cs(r[0], d); document.getElementById('tu-cp').textContent = cs(r[1], d);
    document.getElementById('tu-dn').textContent = pct(r[0].re, r[1].re);
    document.getElementById('tu-dk').textContent = pct(r[0].im, r[1].im);
    plot('tu-cn', 're', th, no, ne, eta); plot('tu-ck', 'im', th, no, ne, eta);
  }
  [o, e, t, l].forEach(function (x) { x.addEventListener('input', upd); });
  box.querySelectorAll('[data-c]').forEach(function (b) { b.addEventListener('click', function () { var v = b.dataset.c.split(','); o.value = v[0]; e.value = v[1]; t.value = v[2]; l.value = v[3]; upd(); }); });
  upd();
})();

// From Molecules to Spectra 07: dissipation versus attenuation.
(function () {
  function f(v) { return v.toFixed(1); }
  function C(re, im) { return { re: re, im: im }; }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function sc(a, k) { return C(a.re * k, a.im * k); }
  function inv(a) { var d = a.re * a.re + a.im * a.im; return C(a.re / d, -a.im / d); }
  function div(a, b) { return mul(a, inv(b)); }
  function sqrt(a) { var r = Math.hypot(a.re, a.im), x = Math.sqrt((r + a.re) / 2), y = Math.sqrt(Math.max(0, (r - a.re) / 2)); return C(x, a.im < 0 ? -y : y); }
  function abs2(a) { return a.re * a.re + a.im * a.im; }
  function fa(a) { return a < 1000 ? a.toFixed(1) : a.toFixed(0); }
  function curves(id, alphas, classes, title) {
    var X0 = 54, X1 = 318, Y0 = 30, Y1 = 196, W = X1 - X0;
    var amin = Math.min.apply(null, alphas.filter(function (a) { return a > 0; }).concat([1e9]));
    var L = amin < 1e8 ? 2.5 / amin : 0.01;                // cm
    var um = L * 1e4, g = '';
    g += '<line class="frame" x1="' + X0 + '" y1="' + Y0 + '" x2="' + X0 + '" y2="' + Y1 + '"/><line class="frame" x1="' + X0 + '" y1="' + Y1 + '" x2="' + X1 + '" y2="' + Y1 + '"/>';
    [0, 0.5, 1].forEach(function (v) { g += '<text class="tick" x="' + (X0 - 6) + '" y="' + f(Y1 - (Y1 - Y0) * v + 4) + '" text-anchor="end">' + v.toFixed(1) + '</text>'; });
    [0, 0.5, 1].forEach(function (v) { g += '<text class="tick" x="' + f(X0 + W * v) + '" y="' + (Y1 + 16) + '" text-anchor="middle">' + (um * v < 100 ? (um * v).toFixed(1) : (um * v).toFixed(0)) + '</text>'; });
    g += '<text class="tick" x="' + ((X0 + X1) / 2) + '" y="' + (Y1 + 32) + '" text-anchor="middle">depth <tspan class="mi">z</tspan> (µm)</text>';
    g += '<text class="tick" x="14" y="' + ((Y0 + Y1) / 2) + '" transform="rotate(-90 14 ' + ((Y0 + Y1) / 2) + ')" text-anchor="middle"><tspan class="mi">I</tspan>(<tspan class="mi">z</tspan>)/<tspan class="mi">I</tspan>(0)</text>';
    alphas.forEach(function (a, k) {
      var p = [], i; for (i = 0; i <= 80; i++) { var z = L * i / 80; p.push(f(X0 + W * i / 80) + ',' + f(Y1 - (Y1 - Y0) * Math.exp(-a * z))); }
      g += '<polyline class="' + classes[k] + '" points="' + p.join(' ') + '"/>';
    });
    return g;
  }

  // Figure 1
  var ib = document.querySelector('[data-tu-iso]');
  if (ib) {
    var e1 = document.getElementById('tu-i1'), e2 = document.getElementById('tu-i2'), ee = document.getElementById('tu-ie'), ev = document.getElementById('tu-iv');
    var upd1 = function () {
      var a1 = +e1.value, a2 = +e2.value, eta = +ee.value, nu = +ev.value;
      document.getElementById('tu-i1-o').textContent = a1.toFixed(2); document.getElementById('tu-i2-o').textContent = a2.toFixed(2);
      document.getElementById('tu-ie-o').textContent = eta.toFixed(3); document.getElementById('tu-iv-o').textContent = nu + ' cm⁻¹';
      var n1 = sqrt(C(a1, eta)), n2 = sqrt(C(a2, eta));
      var al1 = 2 * Math.PI * nu * eta / n1.re, al2 = 2 * Math.PI * nu * eta / n2.re;
      // bars: q (units w eps0 E0^2/2), S (units eps0 c E0^2/2), alpha (cm^-1)
      var rows = [['dissipated power <tspan class="mi">q</tspan>', [eta, eta], 0.5, '<tspan class="mi">η</tspan>'],
                  ['energy flux ⟨<tspan class="mi">S</tspan>⟩', [n1.re, n2.re], 3, '<tspan class="mi">n</tspan>'],
                  ['absorption coefficient <tspan class="mi">α</tspan>', [al1, al2], Math.max(al1, al2, 1e-9), 'cm⁻¹']];
      var g = '', y = 30;
      rows.forEach(function (r) {
        g += '<text class="bl" x="10" y="' + y + '">' + r[0] + '</text>';
        [0, 1].forEach(function (k) {
          var w = r[2] > 0 ? 200 * r[1][k] / r[2] : 0, yy = y + 8 + k * 20;
          g += '<rect class="b' + (k + 1) + '" x="10" y="' + yy + '" width="' + f(Math.max(w, 0.5)) + '" height="14" rx="2"/>';
          var lab = r[3] === 'cm⁻¹' ? fa(r[1][k]) + ' cm⁻¹' : r[1][k].toFixed(r[3].indexOf('η') > 0 ? 3 : 4);
          g += '<text class="tick" x="' + f(16 + Math.max(w, 0.5)) + '" y="' + (yy + 11) + '">' + lab + '</text>';
        });
        y += 74;
      });
      document.querySelector('#tu-ib .plot').innerHTML = g;
      document.querySelector('#tu-ic .plot').innerHTML = curves('tu-ic', [al1, al2], ['c1', 'c2']);
      document.getElementById('tu-ia1').textContent = n1.re.toFixed(4) + ' · ' + fa(al1) + ' cm⁻¹';
      document.getElementById('tu-ia2').textContent = n2.re.toFixed(4) + ' · ' + fa(al2) + ' cm⁻¹';
      document.getElementById('tu-ir').textContent = eta > 0 ? (al1 / al2).toFixed(3) : 'undefined';
    };
    [e1, e2, ee, ev].forEach(function (x) { x.addEventListener('input', upd1); });
    upd1();
  }

  // Figure 2
  var ab = document.querySelector('[data-tu-ani]');
  if (ab) {
    var o = document.getElementById('tu-ao'), e = document.getElementById('tu-ae'), l = document.getElementById('tu-al'), t = document.getElementById('tu-at'), v = document.getElementById('tu-av');
    var arrow = function (x1, y1, x2, y2, cls) {
      var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), h = Math.min(10, len * 0.5), w = h * 0.55;
      var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
      return '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/><polygon class="' + cls + '-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
    };
    var upd2 = function () {
      var no = +o.value, ne = +e.value, eta = +l.value, th = +t.value * Math.PI / 180, nu = +v.value;
      document.getElementById('tu-ao-o').textContent = no.toFixed(2); document.getElementById('tu-ae-o').textContent = ne.toFixed(2);
      document.getElementById('tu-al-o').textContent = eta.toFixed(3); document.getElementById('tu-at-o').textContent = t.value + '°'; document.getElementById('tu-av-o').textContent = nu + ' cm⁻¹';
      var s = Math.sin(th), c = Math.cos(th), ea = C(no * no, 0), ec = C(ne * ne, eta), de = add(ec, sc(ea, -1));
      // frame: z = wave normal, axis u = (s, 0, c)
      var ezx = sc(de, s * c), ezz = add(ea, sc(de, c * c)), r = sc(div(ezx, ezz), -1);       // Ez/Ex
      var ue = add(C(s, 0), sc(r, c));                                                        // u . E (E = (1,0,r))
      var q = eta * abs2(ue);                                                                 // 2q/(w eps0 E0^2)
      var nx = inv(sqrt(add(sc(inv(ea), c * c), sc(inv(ec), s * s))));
      var np = add(sc(sqrt(ea), c * c), sc(sqrt(ec), s * s));
      var Sn = nx.re;                                                                         // 2<S>.s/(eps0 c E0^2)
      var ax = 4 * Math.PI * nu * nx.im, ap = 4 * Math.PI * nu * np.im;
      // Panel A
      var ox = 110, oy = 120, sy = 44, K = 90;
      var g = '<rect class="med1" x="4" y="26" width="252" height="' + (sy - 26) + '"/><rect class="med2" x="4" y="' + sy + '" width="252" height="' + (246 - sy) + '"/>' +
        '<line class="surf" x1="4" y1="' + sy + '" x2="256" y2="' + sy + '"/>';
      var Lu = c > 0.01 ? Math.min(110, (oy - sy - 2) / c) : 110;
      g += '<line class="oax" x1="' + f(ox - Lu * s) + '" y1="' + f(oy - Lu * c) + '" x2="' + f(ox + 110 * s) + '" y2="' + f(oy + 110 * c) + '"/>';
      g += arrow(ox, oy, ox, oy + 110, 'kv') + '<text class="lbl-k" x="' + (ox - 16) + '" y="' + (oy + 112) + '"><tspan class="mb lbl-k">s</tspan></text>';
      g += arrow(ox, oy, ox + K * 1.3, oy, 'dv') + '<text class="lbl-d" x="' + (ox + K * 1.3 - 4) + '" y="' + (oy - 8) + '"><tspan class="mb lbl-d">D</tspan></text>';
      var p = [], i, tt, ex, ez, nE = Math.sqrt(1 + abs2(r));
      for (i = 0; i <= 72; i++) { tt = i / 72 * 2 * Math.PI; ex = Math.cos(tt); ez = r.re * Math.cos(tt) + r.im * Math.sin(tt); p.push(f(ox + K * ex / nE) + ',' + f(oy + K * ez / nE)); }
      g += '<polygon class="elx" points="' + p.join(' ') + '"/>';
      g += '<text class="lbl-e" x="' + f(ox + K / nE + 4) + '" y="' + f(oy + K * r.re / nE + (r.re < 0 ? -6 : 16)) + '"><tspan class="mb lbl-e">E</tspan></text>';
      document.querySelector('#tu-aa .plot').innerHTML = g;
      // Panel B
      var mx = Math.max(q, 1e-12), h = '';
      h += '<text class="bl" x="10" y="48">dissipated power</text><text class="tick" x="10" y="62"><tspan class="mi">q</tspan> in units of <tspan class="mi">ωε</tspan><tspan class="sb" dy="3">0</tspan><tspan dy="-3"><tspan class="mi">E</tspan></tspan><tspan class="sb" dy="3">0</tspan><tspan dy="-3">²/2</tspan></text>';
      h += '<rect class="b1" x="10" y="70" width="' + f(Math.max(200 * Math.min(q / 0.25, 1), 0.5)) + '" height="16" rx="2"/><text class="tick" x="' + f(16 + Math.max(200 * Math.min(q / 0.25, 1), 0.5)) + '" y="83">' + q.toFixed(5) + '</text>';
      h += '<text class="bl" x="10" y="122">normal energy flux</text><text class="tick" x="10" y="136">⟨<tspan class="mb">S</tspan>⟩·<tspan class="mb">s</tspan> in units of <tspan class="mi">ε</tspan><tspan class="sb" dy="3">0</tspan><tspan dy="-3"><tspan class="mi">cE</tspan></tspan><tspan class="sb" dy="3">0</tspan><tspan dy="-3">²/2</tspan></text>';
      h += '<rect class="b2" x="10" y="144" width="' + f(200 * Sn / 2.6) + '" height="16" rx="2"/><text class="tick" x="' + f(16 + 200 * Sn / 2.6) + '" y="157">' + Sn.toFixed(5) + '</text>';
      h += '<text class="bl" x="10" y="200">ratio <tspan class="mi">α</tspan>/<tspan class="mi">k</tspan><tspan class="sb" dy="3">0</tspan><tspan dy="-3"> = ' + (q / Sn).toFixed(5) + '</tspan></text>';
      h += '<text class="tick" x="10" y="218">2<tspan class="mi">κ</tspan><tspan class="sb" dy="3">ex</tspan><tspan dy="-3"> = ' + (2 * nx.im).toFixed(5) + '</tspan></text>';
      document.querySelector('#tu-ab .plot').innerHTML = h;
      // Panel C
      var cg = curves('tu-ac', [ax, ap], ['c1', 'c2d']).replace(/X0/g, '');
      document.querySelector('#tu-ac .plot').innerHTML = cg;
      document.getElementById('tu-ax').textContent = nx.im.toFixed(6) + ' · ' + ax.toFixed(2) + ' cm⁻¹';
      document.getElementById('tu-ap').textContent = np.im.toFixed(6) + ' · ' + ap.toFixed(2) + ' cm⁻¹';
      var pc = ax > 1e-12 ? (ap / ax - 1) * 100 : null;
      document.getElementById('tu-ad').textContent = pc === null ? 'undefined' : (Math.abs(pc) < 0.005 ? '0.00%' : (pc >= 0 ? '+' : '−') + Math.abs(pc).toFixed(2) + '%');
      document.getElementById('tu-ar').textContent = (r.re.toFixed(4) + (r.im < 0 ? ' − ' : ' + ') + Math.abs(r.im).toFixed(4) + 'i').replace(/^-/, '−');
    };
    [o, e, l, t, v].forEach(function (x) { x.addEventListener('input', upd2); });
    document.getElementById('tu-areset').addEventListener('click', function () { o.value = 1.5; e.value = 2; l.value = 0.4; t.value = 45; v.value = 1000; upd2(); });
    upd2();
  }
})();

// From Molecules to Spectra 08: two squared cosines.
(function () {
  function f(v) { return v.toFixed(1); }
  function arrow(x1, y1, x2, y2, cls, hh) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), h = Math.min(hh || 10, len * 0.5), w = h * 0.55;
    if (len < 1) return '';
    var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    return '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/><polygon class="' + cls + '-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
  }
  function axes(x0, x1, y0, y1, xt, yt, xl) {
    var g = '<line class="frame" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + y1 + '"/><line class="frame" x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '"/>';
    xt.forEach(function (t) { g += '<text class="tick" x="' + f(x0 + (x1 - x0) * t[0]) + '" y="' + (y1 + 16) + '" text-anchor="middle">' + t[1] + '</text>'; });
    yt.forEach(function (t) { g += '<text class="tick" x="' + (x0 - 6) + '" y="' + f(y1 - (y1 - y0) * t[0] + 4) + '" text-anchor="end">' + t[1] + '</text>'; });
    if (xl) g += '<text class="tick" x="' + ((x0 + x1) / 2) + '" y="' + (y1 + 32) + '" text-anchor="middle">' + xl + '</text>';
    return g;
  }
  function poly(fn, x0, x1, y0, y1, xmax, ymax, cls) {
    var p = [], i; for (i = 0; i <= 120; i++) { var x = xmax * i / 120, y = Math.min(fn(x) / ymax, 1.05); p.push(f(x0 + (x1 - x0) * i / 120) + ',' + f(y1 - (y1 - y0) * y)); }
    return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>';
  }
  var MI = function (s) { return '<tspan class="mi">' + s + '</tspan>'; };

  // Figure 1
  var b1 = document.querySelector('[data-tu-two]');
  if (b1) {
    var sp = document.getElementById('tu-2p');
    var u1 = function () {
      var ph = +sp.value, p = ph * Math.PI / 180, c = Math.cos(p);
      document.getElementById('tu-2p-o').textContent = ph + '°';
      // A: E vertical, mu at angle phi from E
      var ox = 130, oy = 130, L = 80;
      var g = arrow(ox, oy + 70, ox, oy - 80, 'ev') + '<text class="lbl-e" x="' + (ox + 8) + '" y="' + (oy - 72) + '"><tspan class="mb lbl-e">E</tspan></text>';
      var mx = ox + L * Math.sin(p), my = oy - L * Math.cos(p);
      g += '<circle class="atom" cx="' + f(ox - 14 * Math.sin(p)) + '" cy="' + f(oy + 14 * Math.cos(p)) + '" r="7"/><circle class="atom" cx="' + f(ox + 14 * Math.sin(p)) + '" cy="' + f(oy - 14 * Math.cos(p)) + '" r="5"/>';
      g += arrow(ox, oy, mx, my, 'mv') + '<text class="lbl-m" x="' + f(mx + 6) + '" y="' + f(my + 4) + '"><tspan class="mbi lbl-m">μ</tspan></text>';
      if (ph > 2) g += '<path class="arc" d="M' + ox + ',' + (oy - 36) + ' A36,36 0 ' + (ph > 180 ? 1 : 0) + ' 1 ' + f(ox + 36 * Math.sin(p)) + ',' + f(oy - 36 * Math.cos(p)) + '"/><text class="mi" x="' + f(ox + 48 * Math.sin(p / 2) - 4) + '" y="' + f(oy - 48 * Math.cos(p / 2) + 5) + '">φ</text>';
      document.querySelector('#tu-2a .plot').innerHTML = g;
      // B: E vertical, polarizer axis at phi
      var h = '<circle class="polf" cx="' + ox + '" cy="' + oy + '" r="78"/>';
      for (var k = -5; k <= 5; k++) { var d = k * 13, hl = Math.sqrt(Math.max(0, 78 * 78 - d * d)); h += '<line class="slit" x1="' + f(ox + d * Math.cos(p) - hl * Math.sin(p)) + '" y1="' + f(oy + d * Math.sin(p) + hl * Math.cos(p)) + '" x2="' + f(ox + d * Math.cos(p) + hl * Math.sin(p)) + '" y2="' + f(oy + d * Math.sin(p) - hl * Math.cos(p)) + '"/>'; }
      h += '<line class="axis" x1="' + f(ox - 100 * Math.sin(p)) + '" y1="' + f(oy + 100 * Math.cos(p)) + '" x2="' + f(ox + 100 * Math.sin(p)) + '" y2="' + f(oy - 100 * Math.cos(p)) + '"/>';
      h += arrow(ox, oy + 70, ox, oy - 80, 'ev') + '<text class="lbl-e" x="' + (ox + 8) + '" y="' + (oy - 72) + '"><tspan class="mb lbl-e">E</tspan></text>';
      h += arrow(ox, oy, ox + 80 * c * Math.sin(p), oy - 80 * c * Math.cos(p), 'dv') + '<text class="lbl-d" x="' + f(ox + 80 * c * Math.sin(p) + 6) + '" y="' + f(oy - 80 * c * Math.cos(p) + 14) + '"><tspan class="mb lbl-d">E</tspan><tspan class="sb lbl-d" dy="4">t</tspan></text>';
      h += '<text class="tick" x="10" y="214">transmission axis at ' + MI('φ') + ' to the field</text>';
      document.querySelector('#tu-2b .plot').innerHTML = h;
      var X0 = 60, X1 = 580, Y0 = 14, Y1 = 150;
      var q = axes(X0, X1, Y0, Y1, [[0, '0°'], [0.25, '45°'], [0.5, '90°'], [0.75, '135°'], [1, '180°']], [[0, '0'], [0.5, '0.5'], [1, '1']], MI('φ'));
      q += '<text class="tick" x="14" y="' + ((Y0 + Y1) / 2) + '" transform="rotate(-90 14 ' + ((Y0 + Y1) / 2) + ')" text-anchor="middle">cos²' + MI('φ') + '</text>';
      q += poly(function (x) { var cc = Math.cos(x * Math.PI / 180); return cc * cc; }, X0, X1, Y0, Y1, 180, 1, 'curve');
      var xx = X0 + (X1 - X0) * ph / 180; q += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * c * c) + '" r="5"/>';
      document.querySelector('#tu-2c .plot').innerHTML = q;
      document.getElementById('tu-2w').textContent = (c * c).toFixed(3); document.getElementById('tu-2i').textContent = (c * c).toFixed(3);
    };
    sp.addEventListener('input', u1); u1();
  }

  // Figure 2
  var b2 = document.querySelector('[data-tu-ta]');
  if (b2) {
    var tp = document.getElementById('tu-tp'), t1 = document.getElementById('tu-t1'), t2 = document.getElementById('tu-t2'), td = document.getElementById('tu-td');
    var u2 = function () {
      var ph = +tp.value, p = ph * Math.PI / 180, T1 = +t1.value, T2 = +t2.value, dd = +td.value * Math.PI / 180, c = Math.cos(p), s = Math.sin(p);
      document.getElementById('tu-tp-o').textContent = ph + '°'; document.getElementById('tu-t1-o').textContent = T1.toFixed(3); document.getElementById('tu-t2-o').textContent = T2.toFixed(3); document.getElementById('tu-td-o').textContent = td.value + '°';
      var Tf = function (x) { var a = Math.cos(x * Math.PI / 180); return T1 * a * a + T2 * (1 - a * a); };
      var Af = function (x) { return -Math.log10(Tf(x)); };
      var Wf = function (x) { var a = Math.cos(x * Math.PI / 180); return -Math.log10(T1) * a * a - Math.log10(T2) * (1 - a * a); };
      var X0 = 50, X1 = 290, Y0 = 30, Y1 = 180, xt = [[0, '0°'], [0.5, '45°'], [1, '90°']];
      var g = axes(X0, X1, Y0, Y1, xt, [[0, '0'], [0.5, '0.5'], [1, '1']], MI('φ'));
      g += poly(function (x) { var a = Math.cos(x * Math.PI / 180); return T1 * a * a; }, X0, X1, Y0, Y1, 90, 1, 'c1');
      g += poly(function (x) { var a = Math.sin(x * Math.PI / 180); return T2 * a * a; }, X0, X1, Y0, Y1, 90, 1, 'c2');
      g += poly(Tf, X0, X1, Y0, Y1, 90, 1, 'c3');
      var xx = X0 + (X1 - X0) * ph / 90; g += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>';
      document.querySelector('#tu-tT .plot').innerHTML = g;
      var am = Math.max(Wf(0), Wf(90), 0.1) * 1.08, h = axes(X0, X1, Y0, Y1, xt, [[0, '0'], [0.5, (am / 2).toFixed(2)], [1, am.toFixed(2)]], MI('φ'));
      h += poly(Wf, X0, X1, Y0, Y1, 90, am, 'c3d') + poly(Af, X0, X1, Y0, Y1, 90, am, 'c3');
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>';
      document.querySelector('#tu-tA .plot').innerHTML = h;
      // transmitted field ellipse: (sqrt T1 c cos t, sqrt T2 s cos(t - dd))
      var R = 75, ox = 100, oy = 125, pts = [], i, t;
      for (i = 0; i <= 96; i++) { t = i / 96 * 2 * Math.PI; pts.push(f(ox + R * Math.sqrt(T1) * c * Math.cos(t)) + ',' + f(oy - R * Math.sqrt(T2) * s * Math.cos(t - dd))); }
      var e = '<line class="xv" x1="15" y1="' + oy + '" x2="185" y2="' + oy + '"/><line class="ov" x1="' + ox + '" y1="210" x2="' + ox + '" y2="40"/>' +
        '<text class="lbl-x" x="160" y="' + (oy + 16) + '"><tspan class="mb lbl-x">e</tspan><tspan class="sb lbl-x" dy="4">1</tspan></text><text class="lbl-o" x="' + (ox + 6) + '" y="48"><tspan class="mb lbl-o">e</tspan><tspan class="sb lbl-o" dy="4">2</tspan></text>' +
        '<polyline class="ell" points="' + pts.join(' ') + '"/>';
      document.querySelector('#tu-tE .plot').innerHTML = e;
      document.getElementById('tu-tT-o').textContent = Tf(ph).toFixed(3); document.getElementById('tu-tA-o').textContent = Af(ph).toFixed(3); document.getElementById('tu-tW-o').textContent = Wf(ph).toFixed(3);
    };
    [tp, t1, t2, td].forEach(function (x) { x.addEventListener('input', u2); }); u2();
  }

  // Figure 3
  var b3 = document.querySelector('[data-tu-an]');
  if (b3) {
    var np = document.getElementById('tu-np'), nb = document.getElementById('tu-nb'), nd = document.getElementById('tu-nd');
    var u3 = function () {
      var p = +np.value * Math.PI / 180, b = +nb.value * Math.PI / 180, d = +nd.value * Math.PI / 180, c = Math.cos(p), s = Math.sin(p);
      document.getElementById('tu-np-o').textContent = np.value + '°'; document.getElementById('tu-nb-o').textContent = nb.value + '°'; document.getElementById('tu-nd-o').textContent = nd.value + '°';
      var Ta = c * c * Math.cos(b) * Math.cos(b) + s * s * Math.sin(b) * Math.sin(b) + 2 * c * s * Math.cos(b) * Math.sin(b) * Math.cos(d);
      var s22 = Math.pow(Math.sin(2 * p), 2), Tp = function (x) { return 1 - s22 * Math.pow(Math.sin(x / 2), 2); }, Tc = function (x) { return s22 * Math.pow(Math.sin(x / 2), 2); };
      var R = 90, ox = 130, oy = 140, pts = [], i, t;
      for (i = 0; i <= 96; i++) { t = i / 96 * 2 * Math.PI; pts.push(f(ox + R * c * Math.cos(t)) + ',' + f(oy - R * s * Math.cos(t - d))); }
      var g = '<line class="xv" x1="20" y1="' + oy + '" x2="240" y2="' + oy + '"/><line class="ov" x1="' + ox + '" y1="250" x2="' + ox + '" y2="30"/>' +
        '<text class="lbl-x" x="222" y="' + (oy + 16) + '"><tspan class="mb lbl-x">e</tspan><tspan class="sb lbl-x" dy="4">1</tspan></text><text class="lbl-o" x="' + (ox + 6) + '" y="40"><tspan class="mb lbl-o">e</tspan><tspan class="sb lbl-o" dy="4">2</tspan></text>' +
        '<line class="axis" x1="' + f(ox - 110 * c) + '" y1="' + f(oy + 110 * s) + '" x2="' + f(ox + 110 * c) + '" y2="' + f(oy - 110 * s) + '"/>' +
        '<line class="anl" x1="' + f(ox - 115 * Math.cos(b)) + '" y1="' + f(oy + 115 * Math.sin(b)) + '" x2="' + f(ox + 115 * Math.cos(b)) + '" y2="' + f(oy - 115 * Math.sin(b)) + '"/>' +
        '<text class="tick" x="' + f(Math.max(2, ox + 100 * Math.cos(b) + (Math.cos(b) < 0 ? -60 : 4))) + '" y="' + f(oy - 100 * Math.sin(b) - 6) + '">analyzer</text>' +
        '<polyline class="ell" points="' + pts.join(' ') + '"/>' +
        '<text class="tick" x="10" y="252">dotted: incident polarization; white: analyzer</text>';
      document.querySelector('#tu-ae2 .plot').innerHTML = g;
      var X0 = 50, X1 = 276, Y0 = 30, Y1 = 200;
      var h = axes(X0, X1, Y0, Y1, [[0, '0°'], [0.5, '180°'], [1, '360°']], [[0, '0'], [0.5, '0.5'], [1, '1']], 'retardation ' + MI('Δδ'));
      h += poly(function (x) { return Tp(x * Math.PI / 180); }, X0, X1, Y0, Y1, 360, 1, 'c1') + poly(function (x) { return Tc(x * Math.PI / 180); }, X0, X1, Y0, Y1, 360, 1, 'c2') + poly(function () { return 1; }, X0, X1, Y0, Y1, 360, 1, 'c3d');
      var xx = X0 + (X1 - X0) * (+nd.value) / 360; h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>' +
        '<circle class="live-p" style="fill:var(--k)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * Tp(d)) + '" r="5"/><circle class="live-p" style="fill:var(--n)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * Tc(d)) + '" r="5"/><circle class="live-p" cx="' + f(xx) + '" cy="' + Y0 + '" r="4"/>';
      document.querySelector('#tu-ab2 .plot').innerHTML = h;
      var z = function (v) { return (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3); };
      document.getElementById('tu-na').textContent = z(Ta); document.getElementById('tu-npar').textContent = z(Tp(d)); document.getElementById('tu-ncr').textContent = z(Tc(d)); document.getElementById('tu-nsum').textContent = z(Tp(d) + Tc(d));
    };
    [np, nb, nd].forEach(function (x) { x.addEventListener('input', u3); });
    b3.querySelectorAll('[data-an]').forEach(function (bt) { bt.addEventListener('click', function () { var v = bt.dataset.an.split(','); np.value = v[0]; nb.value = v[1]; nd.value = v[2]; u3(); }); });
    u3();
  }
})();

// From Molecules to Spectra 09: rotating the polarizer is not rotating the crystal.
(function () {
  function f(v) { return v.toFixed(1); }
  function arrow(x1, y1, x2, y2, cls, hh) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1), h = Math.min(hh || 10, len * 0.5), w = h * 0.55;
    if (len < 1) return '';
    var bx = x2 - h * Math.cos(a), by = y2 - h * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    return '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(bx) + '" y2="' + f(by) + '"/><polygon class="' + cls + '-h" points="' + f(x2) + ',' + f(y2) + ' ' + f(bx + px) + ',' + f(by + py) + ' ' + f(bx - px) + ',' + f(by - py) + '"/>';
  }
  function axes(x0, x1, y0, y1, xt, yt, xl) {
    var g = '<line class="frame" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + y1 + '"/><line class="frame" x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '"/>';
    xt.forEach(function (t) { g += '<text class="tick" x="' + f(x0 + (x1 - x0) * t[0]) + '" y="' + (y1 + 16) + '" text-anchor="middle">' + t[1] + '</text>'; });
    yt.forEach(function (t) { g += '<text class="tick" x="' + (x0 - 6) + '" y="' + f(y1 - (y1 - y0) * t[0] + 4) + '" text-anchor="end">' + t[1] + '</text>'; });
    if (xl) g += '<text class="tick" x="' + ((x0 + x1) / 2) + '" y="' + (y1 + 32) + '" text-anchor="middle">' + xl + '</text>';
    return g;
  }
  function line(xs, ys, cls) { var p = []; for (var i = 0; i < xs.length; i++) p.push(f(xs[i]) + ',' + f(ys[i])); return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>'; }
  var MI = function (s) { return '<tspan class="mi">' + s + '</tspan>'; };
  var R = Math.PI / 180;
  function press(btns, el) { btns.forEach(function (b) { b.setAttribute('aria-pressed', b === el ? 'true' : 'false'); }); }
  // a crystal plate seen along the normal, eigenpolarization e1 at angle ang (deg, from the horizontal, counterclockwise)
  function plate(ox, oy, ang, cls) {
    var c = Math.cos(ang * R), s = Math.sin(ang * R), h = 62, pts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(function (p) { return f(ox + p[0] * c - p[1] * s) + ',' + f(oy - p[0] * s - p[1] * c); });
    return '<polygon class="' + cls + '" points="' + pts.join(' ') + '"/>';
  }

  // Figure 1: two rotations
  var b1 = document.querySelector('[data-tu-rot9]');
  if (b1) {
    var rr = document.getElementById('tu-rr'), geo = 0, gb = [].slice.call(b1.querySelectorAll('[data-geo]'));
    var u1 = function () {
      var t = +rr.value; document.getElementById('tu-rr-o').textContent = t + '°';
      var ox = 130, oy = 135;
      // e1 of the fixed crystal: vertical (= s direction at oblique incidence); E in panel B fixed vertical
      var panel = function (eAng, cAng, txt) {
        var g = '';
        if (geo) g += '<line class="poi" x1="20" y1="' + oy + '" x2="240" y2="' + oy + '"/>';
        g += plate(ox, oy, cAng, 'xtal');
        var c = Math.cos(cAng * R), s = Math.sin(cAng * R);
        g += '<line class="oax" x1="' + f(ox - 80 * c) + '" y1="' + f(oy + 80 * s) + '" x2="' + f(ox + 80 * c) + '" y2="' + f(oy - 80 * s) + '"/>';
        var ec = Math.cos(eAng * R), es = Math.sin(eAng * R);
        g += arrow(ox - 70 * ec, oy + 70 * es, ox + 70 * ec, oy - 70 * es, 'ev');
        g += '<text class="lbl-e" x="' + f(ox + 76 * ec + (ec < -0.2 ? -14 : 2)) + '" y="' + f(oy - 76 * es + 4) + '"><tspan class="mb lbl-e">E</tspan></text>';
        g += '<text class="tick" x="10" y="238">' + txt + '</text>';
        return g;
      };
      document.querySelector('#tu-ra .plot').innerHTML = panel(90 + t, 90, MI('φ') + ' = ' + t + '°, ' + MI('ψ') + ' = 0°');
      document.querySelector('#tu-rb .plot').innerHTML = panel(90, 90 - t, MI('φ') + ' = 0°, ' + MI('ψ') + ' = −' + t + '°');
      var c2 = Math.pow(Math.cos(t * R), 2);
      b1.querySelectorAll('[data-g0]').forEach(function (e) { e.hidden = !!geo; }); b1.querySelectorAll('[data-g1]').forEach(function (e) { e.hidden = !geo; });
      document.getElementById('tu-rr-rel').textContent = t + '°';
      if (!geo) {
        var T = 0.8 * c2 + 0.3 * (1 - c2);
        document.getElementById('tu-rr-a').textContent = T.toFixed(3); document.getElementById('tu-rr-b').textContent = T.toFixed(3);
      } else {
        document.getElementById('tu-rr-a').textContent = (Math.abs(1 - c2) < 5e-4 ? 0 : 1 - c2).toFixed(3); document.getElementById('tu-rr-b').textContent = '0.000';
      }
    };
    rr.addEventListener('input', u1);
    gb.forEach(function (b) { b.addEventListener('click', function () { geo = +b.dataset.geo; press(gb, b); u1(); }); });
    u1();
  }

  // Figure 2: glass
  var b2 = document.querySelector('[data-tu-gl]');
  if (b2) {
    var ga = document.getElementById('tu-ga1'), gp = document.getElementById('tu-gp'), gs = document.getElementById('tu-gs'), gn = document.getElementById('tu-gn');
    var fres = function (a, n) {
      var ci = Math.cos(a), st = Math.sin(a) / n, ct = Math.sqrt(1 - st * st);
      var rs = (ci - n * ct) / (ci + n * ct), rp = (n * ci - ct) / (n * ci + ct);
      return [rs * rs, rp * rp];
    };
    var u2 = function () {
      var a = +ga.value, ph = +gp.value, ps = +gs.value, n = +gn.value;
      document.getElementById('tu-ga1-o').textContent = a.toFixed(1) + '°'; document.getElementById('tu-gp-o').textContent = ph + '°';
      document.getElementById('tu-gs-o').textContent = ps + '°'; document.getElementById('tu-gn-o').textContent = n.toFixed(2);
      var r = fres(a * R, n), c2 = Math.pow(Math.cos(ph * R), 2), Rm = r[0] * c2 + r[1] * (1 - c2), aB = Math.atan(n) / R;
      var X0 = 50, X1 = 285, Y0 = 30, Y1 = 190;
      var xs = [], ys1 = [], ys2 = [];
      for (var i = 0; i <= 178; i++) { var aa = i * 0.5; var q = fres(aa * R, n); xs.push(X0 + (X1 - X0) * aa / 90); ys1.push(Y1 - (Y1 - Y0) * q[0]); ys2.push(Y1 - (Y1 - Y0) * q[1]); }
      var h = axes(X0, X1, Y0, Y1, [[0, '0°'], [1 / 3, '30°'], [2 / 3, '60°'], [1, '90°']], [[0, '0'], [0.5, '0.5'], [1, '1']], 'angle of incidence ' + MI('α'));
      var xb = X0 + (X1 - X0) * aB / 90; h += '<line class="bw" x1="' + f(xb) + '" y1="' + Y0 + '" x2="' + f(xb) + '" y2="' + Y1 + '"/>';
      h += line(xs, ys1, 'c1') + line(xs, ys2, 'c2');
      var xx = X0 + (X1 - X0) * a / 90;
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>';
      h += '<circle class="live-p" style="fill:var(--k)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * r[0]) + '" r="4.5"/><circle class="live-p" style="fill:var(--n)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * r[1]) + '" r="4.5"/><circle class="live-p" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * Rm) + '" r="5.5"/>';
      document.querySelector('#tu-ga .plot').innerHTML = h;
      var ox = 130, oy = 128, g = '';
      if (a > 0) g += '<line class="poi" x1="20" y1="' + oy + '" x2="240" y2="' + oy + '"/><text class="tick" x="10" y="214">dotted: plane of incidence</text>';
      else g += '<text class="tick" x="22" y="' + (oy - 80) + '">normal incidence: no plane of incidence</text>';
      g += plate(ox, oy, ps, 'glass');
      var c = Math.cos(ps * R), s = Math.sin(ps * R); g += '<circle class="mark" cx="' + f(ox + 50 * c - 50 * s) + '" cy="' + f(oy - 50 * s - 50 * c) + '" r="4"/>';
      var ea = 90 - ph, ec = Math.cos(ea * R), es = Math.sin(ea * R);
      g += arrow(ox - 70 * ec, oy + 70 * es, ox + 70 * ec, oy - 70 * es, 'ev') + '<text class="lbl-e" x="' + f(ox + 76 * ec + 2) + '" y="' + f(oy - 76 * es + 4) + '"><tspan class="mb lbl-e">E</tspan></text>';
      g += '<text class="tick" x="10" y="232">the dot marks the rotation of the glass</text>';
      document.querySelector('#tu-gb .plot').innerHTML = g;
      var z = function (v) { return (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3); };
      document.getElementById('tu-g-rs').textContent = z(r[0]); document.getElementById('tu-g-rp').textContent = z(r[1]);
      document.getElementById('tu-g-r').textContent = z(Rm); document.getElementById('tu-g-b').textContent = aB.toFixed(1) + '°';
    };
    [ga, gp, gs, gn].forEach(function (x) { x.addEventListener('input', u2); }); u2();
  }

  // Figure 3: uniaxial crystal
  var b3 = document.querySelector('[data-tu-ux]');
  if (b3) {
    var ut = document.getElementById('tu-ut'), up = document.getElementById('tu-up'), NO = 1.5, NE = 2.0;
    var nex = function (t) { return 1 / Math.sqrt(Math.pow(Math.cos(t), 2) / (NO * NO) + Math.pow(Math.sin(t), 2) / (NE * NE)); };
    var u3 = function () {
      var t = +ut.value, ph = +up.value; document.getElementById('tu-ut-o').textContent = t + '°'; document.getElementById('tu-up-o').textContent = ph + '°';
      var ox = 120, oy = 150, g = '';
      g += arrow(ox, oy + 60, ox, oy - 105, 'kv') + '<text class="lbl-k" x="' + (ox + 8) + '" y="' + (oy - 98) + '"><tspan class="mb lbl-k">k</tspan></text>';
      var c = Math.cos(t * R), s = Math.sin(t * R);
      g += '<line class="oax" x1="' + f(ox - 95 * s) + '" y1="' + f(oy + 95 * c) + '" x2="' + f(ox + 95 * s) + '" y2="' + f(oy - 95 * c) + '"/><text class="tick" x="' + f(ox + 98 * s + 4) + '" y="' + f(oy - 98 * c + 4) + '">optical axis</text>';
      if (t > 2) g += '<path class="arc" d="M' + ox + ',' + (oy - 40) + ' A40,40 0 0 1 ' + f(ox + 40 * s) + ',' + f(oy - 40 * c) + '"/><text class="mi" x="' + f(ox + 52 * Math.sin(t * R / 2) - 3) + '" y="' + f(oy - 52 * Math.cos(t * R / 2) + 5) + '">θ</text>';
      // eigenpolarizations at the origin: e-wave in the drawing plane, perpendicular to k; o-wave out of the plane
      g += arrow(ox, oy, ox - 62, oy, 'xv', 8) + '<text class="lbl-x" x="' + (ox - 86) + '" y="' + (oy + 18) + '">e-wave</text>';
      g += '<circle class="odot" cx="' + (ox + 34) + '" cy="' + (oy + 30) + '" r="7"/><circle class="odot-c" cx="' + (ox + 34) + '" cy="' + (oy + 30) + '" r="2.2"/><text class="lbl-o" x="' + (ox + 46) + '" y="' + (oy + 34) + '">o-wave</text>';
      document.querySelector('#tu-ua .plot').innerHTML = g;
      var X0 = 50, X1 = 285, Y0 = 30, Y1 = 190, lo = 1.4, hi = 2.1, Y = function (n) { return Y1 - (Y1 - Y0) * (n - lo) / (hi - lo); };
      var h = axes(X0, X1, Y0, Y1, [[0, '0°'], [0.5, '45°'], [1, '90°']], [[(1.5 - lo) / (hi - lo), '1.5'], [(2 - lo) / (hi - lo), '2.0']], 'angle ' + MI('θ') + ' between ' + '<tspan class="mb">k</tspan>' + ' and the optical axis');
      var xs = [], y1 = [], y2 = [];
      for (var i = 0; i <= 90; i++) { xs.push(X0 + (X1 - X0) * i / 90); y1.push(Y(NO)); y2.push(Y(nex(i * R))); }
      h += line(xs, y1, 'c2') + line(xs, y2, 'c1');
      var xx = X0 + (X1 - X0) * t / 90, ne = nex(t * R);
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" style="fill:var(--n)" cx="' + f(xx) + '" cy="' + f(Y(NO)) + '" r="4.5"/><circle class="live-p" style="fill:var(--k)" cx="' + f(xx) + '" cy="' + f(Y(ne)) + '" r="5"/>';
      document.querySelector('#tu-ub .plot').innerHTML = h;
      var c2 = Math.pow(Math.cos(ph * R), 2), z = function (v) { return (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3); };
      document.getElementById('tu-u-no').textContent = NO.toFixed(3); document.getElementById('tu-u-ne').textContent = ne.toFixed(3);
      document.getElementById('tu-u-so').textContent = z(c2); document.getElementById('tu-u-se').textContent = z(1 - c2);
    };
    [ut, up].forEach(function (x) { x.addEventListener('input', u3); }); u3();
  }

  // Figure 4: ADW reflectance spectra
  var b4 = document.querySelector('[data-tu-adw]');
  if (b4) {
    var D = JSON.parse(b4.dataset.r), wp = document.getElementById('tu-wp'), aoi = 8, ab = [].slice.call(b4.querySelectorAll('[data-aoi]'));
    var u4 = function () {
      var ps = +wp.value; document.getElementById('tu-wp-o').textContent = ps + '°';
      var d = D.R[aoi + '_' + ps], n = D.n, X0 = 60, X1 = 585, Y0 = 18, Y1 = 210, xs = [], yc = [], yp = [], best = 0, bi = 0;
      for (var i = 0; i < n; i++) { xs.push(X0 + (X1 - X0) * i / (n - 1)); yc.push(Y1 - (Y1 - Y0) * d[0][i] / 1e4); yp.push(Y1 - (Y1 - Y0) * d[1][i] / 1e4); var df = Math.abs(d[0][i] - d[1][i]); if (df > best) { best = df; bi = i; } }
      var nu = D.nu0 + D.dnu * bi, ticks = [];
      for (var v = 900; v <= 1200; v += 100) ticks.push([(v - D.nu0) / (D.dnu * (n - 1)), String(v)]);
      var h = axes(X0, X1, Y0, Y1, ticks, [[0, '0'], [0.5, '0.5'], [1, '1']], 'Wavenumber / cm⁻¹');
      h += line(xs, yc, 'c1') + line(xs, yp, 'c2d');
      if (best > 0) { var xx = X0 + (X1 - X0) * bi / (n - 1); h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>'; }
      document.querySelector('#tu-ws .plot').innerHTML = h;
      document.getElementById('tu-w-d').textContent = (best / 1e4).toFixed(4);
      document.getElementById('tu-w-n').textContent = best > 0 ? nu + ' cm⁻¹' : '—';
      document.getElementById('tu-w-r').textContent = best > 0 ? (100 * best / Math.max(d[0][bi], 1)).toFixed(1) + '%' : '0%';
    };
    wp.addEventListener('input', u4);
    ab.forEach(function (b) { b.addEventListener('click', function () { aoi = +b.dataset.aoi; press(ab, b); u4(); }); });
    u4();
  }
})();

// From Molecules to Spectra 10: can transmittance be a tensor?
(function () {
  function f(v) { return v.toFixed(1); }
  function axes(x0, x1, y0, y1, xt, yt, xl) {
    var g = '<line class="frame" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + y1 + '"/><line class="frame" x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '"/>';
    xt.forEach(function (t) { g += '<text class="tick" x="' + f(x0 + (x1 - x0) * t[0]) + '" y="' + (y1 + 16) + '" text-anchor="middle">' + t[1] + '</text>'; });
    yt.forEach(function (t) { g += '<text class="tick" x="' + (x0 - 6) + '" y="' + f(y1 - (y1 - y0) * t[0] + 4) + '" text-anchor="end">' + t[1] + '</text>'; });
    if (xl) g += '<text class="tick" x="' + ((x0 + x1) / 2) + '" y="' + (y1 + 32) + '" text-anchor="middle">' + xl + '</text>';
    return g;
  }
  function line(xs, ys, cls) { var p = []; for (var i = 0; i < xs.length; i++) p.push(f(xs[i]) + ',' + f(ys[i])); return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>'; }
  var MI = function (s) { return '<tspan class="mi">' + s + '</tspan>'; };
  var R = Math.PI / 180;
  function press(btns, el) { btns.forEach(function (b) { b.setAttribute('aria-pressed', b === el ? 'true' : 'false'); }); }
  function z(v, n) { return (Math.abs(v) < 0.5 * Math.pow(10, -(n || 3)) ? 0 : v).toFixed(n || 3).replace('-', '−'); }
  // complex helpers [re, im]
  function cm(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cc(a) { return [a[0], -a[1]]; }
  function ca(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cplx(c) { var re = Math.abs(c[0]) < 5e-4 ? 0 : c[0], im = Math.abs(c[1]) < 5e-4 ? 0 : c[1]; if (!im) return z(re); if (!re) return z(im) + '<span class="ki">i</span>'; return z(re) + (im < 0 ? ' − ' : ' + ') + z(Math.abs(im)) + '<span class="ki">i</span>'; }
  // polarization ellipse of a Jones vector [[re,im],[re,im]], unit-normalized, radius r, y up
  function ellipse(v, ox, oy, r, cls) {
    var n = Math.sqrt(v[0][0] * v[0][0] + v[0][1] * v[0][1] + v[1][0] * v[1][0] + v[1][1] * v[1][1]) || 1, p = [];
    for (var i = 0; i <= 96; i++) { var t = i / 96 * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t); p.push(f(ox + r * (v[0][0] * c + v[0][1] * s) / n) + ',' + f(oy - r * (v[1][0] * c + v[1][1] * s) / n)); }
    return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>';
  }

  // Figure 1: isotropic plate
  var b1 = document.querySelector('[data-tu-plate]');
  if (b1) {
    var al = document.getElementById('tu-pl-al'), nn = document.getElementById('tu-pl-n');
    var plate = function (a, n) {
      var ci = Math.cos(a), st = Math.sin(a) / n, ct = Math.sqrt(1 - st * st);
      var rs = (ci - n * ct) / (ci + n * ct), rp = (n * ci - ct) / (n * ci + ct), Rs = rs * rs, Rp = rp * rp;
      return [(1 - Rs) / (1 + Rs), (1 - Rp) / (1 + Rp)];
    };
    var u1 = function () {
      var a = +al.value, n = +nn.value, t = plate(a * R, n);
      document.getElementById('tu-pl-al-o').textContent = a.toFixed(1) + '°'; document.getElementById('tu-pl-n-o').textContent = n.toFixed(2);
      document.getElementById('tu-pl-e').textContent = (n * n).toFixed(2);
      var X0 = 50, X1 = 285, Y0 = 30, Y1 = 190, xs = [], y1 = [], y2 = [];
      for (var i = 0; i <= 178; i++) { var aa = i * 0.5, q = plate(aa * R, n); xs.push(X0 + (X1 - X0) * aa / 90); y1.push(Y1 - (Y1 - Y0) * q[0]); y2.push(Y1 - (Y1 - Y0) * q[1]); }
      var h = axes(X0, X1, Y0, Y1, [[0, '0°'], [1 / 3, '30°'], [2 / 3, '60°'], [1, '90°']], [[0, '0'], [0.5, '0.5'], [1, '1']], 'angle of incidence ' + MI('α'));
      h += line(xs, y1, 'c1') + line(xs, y2, 'c2');
      var xx = X0 + (X1 - X0) * a / 90;
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" style="fill:var(--k)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * t[0]) + '" r="4.5"/><circle class="live-p" style="fill:var(--n)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * t[1]) + '" r="4.5"/>';
      document.querySelector('#tu-pl-a .plot').innerHTML = h;
      // geometry: plate between y=100 and y=150, beam from upper left
      var g = '<rect class="glass" x="20" y="100" width="220" height="50" style="fill:rgba(255,255,255,.05);stroke:var(--ink-soft);stroke-width:1.4"/>';
      var sa = Math.sin(a * R), ca2 = Math.cos(a * R), st = sa / n, ctt = Math.sqrt(1 - st * st), x0 = 130 - 50 * (st / ctt) / 2;
      var L = 80, xi = x0 - L * sa, yi = 100 - L * ca2;
      g += '<line class="nrm" x1="' + f(x0) + '" y1="60" x2="' + f(x0) + '" y2="100"/>';
      g += '<line class="ev" x1="' + f(xi) + '" y1="' + f(yi) + '" x2="' + f(x0) + '" y2="100"/>';
      var x2 = x0 + 50 * st / ctt; g += '<line class="ev" style="opacity:.7" x1="' + f(x0) + '" y1="100" x2="' + f(x2) + '" y2="150"/>';
      g += '<line class="ev" x1="' + f(x2) + '" y1="150" x2="' + f(x2 + L * sa) + '" y2="' + f(150 + L * ca2) + '"/>';
      g += '<text class="tick" x="24" y="166">glass, ' + MI('ε') + ' = ' + (n * n).toFixed(2) + '</text>';
      if (a > 1) g += '<text class="tick" x="' + f(x0 + 6) + '" y="74">' + MI('α') + '</text>';
      document.querySelector('#tu-pl-b .plot').innerHTML = g;
      document.getElementById('tu-pl-ts').textContent = z(t[0]); document.getElementById('tu-pl-tp').textContent = z(t[1]); document.getElementById('tu-pl-d').textContent = z(t[1] - t[0]);
    };
    [al, nn].forEach(function (x) { x.addEventListener('input', u1); }); u1();
  }

  // Figure 3: retarder with and without analyzer
  var b3 = document.querySelector('[data-tu-ret]');
  if (b3) {
    var rp = document.getElementById('tu-ret-p'), rd = document.getElementById('tu-ret-d'), rb = document.getElementById('tu-ret-b'), an = 0, ab = [].slice.call(b3.querySelectorAll('[data-an]'));
    var Tof = function (p, d, b) { // |a^T J e|^2 or |J e|^2
      if (!an) return 1;
      var c = Math.cos(p), s = Math.sin(p), cb = Math.cos(b), sb = Math.sin(b);
      var re = c * cb + s * sb * Math.cos(d), im = s * sb * Math.sin(d); return re * re + im * im;
    };
    var u3 = function () {
      var p = +rp.value * R, d = +rd.value * R, b = +rb.value * R;
      document.getElementById('tu-ret-p-o').textContent = rp.value + '°'; document.getElementById('tu-ret-d-o').textContent = rd.value + '°'; document.getElementById('tu-ret-b-o').textContent = rb.value + '°';
      rb.disabled = !an;
      var ox = 130, oy = 135, v = [[Math.cos(p), 0], [Math.sin(p) * Math.cos(d), Math.sin(p) * Math.sin(d)]];
      var g = '<line class="xv" x1="20" y1="' + oy + '" x2="240" y2="' + oy + '"/><line class="ov" x1="' + ox + '" y1="245" x2="' + ox + '" y2="28"/>';
      g += '<text class="lbl-x" x="222" y="' + (oy + 16) + '"><tspan class="mb lbl-x">e</tspan><tspan class="sb lbl-x" dy="4">1</tspan></text><text class="lbl-o" x="' + (ox + 6) + '" y="38"><tspan class="mb lbl-o">e</tspan><tspan class="sb lbl-o" dy="4">2</tspan></text>';
      g += '<line class="axis" x1="' + f(ox - 105 * Math.cos(p)) + '" y1="' + f(oy + 105 * Math.sin(p)) + '" x2="' + f(ox + 105 * Math.cos(p)) + '" y2="' + f(oy - 105 * Math.sin(p)) + '"/>';
      if (an) g += '<line class="anl" x1="' + f(ox - 110 * Math.cos(b)) + '" y1="' + f(oy + 110 * Math.sin(b)) + '" x2="' + f(ox + 110 * Math.cos(b)) + '" y2="' + f(oy - 110 * Math.sin(b)) + '"/>';
      g += ellipse(v, ox, oy, 90, 'ell');
      g += '<text class="tick" x="10" y="246">dotted: incident polarization' + (an ? '; white: analyzer' : '') + '</text>';
      document.querySelector('#tu-ret-sa .plot').innerHTML = g;
      var X0 = 50, X1 = 280, Y0 = 30, Y1 = 200, xs = [], ys = [];
      for (var i = 0; i <= 180; i++) { xs.push(X0 + (X1 - X0) * i / 180); ys.push(Y1 - (Y1 - Y0) * Tof(i * R, d, b)); }
      var h = axes(X0, X1, Y0, Y1, [[0, '0°'], [0.5, '90°'], [1, '180°']], [[0, '0'], [0.5, '0.5'], [1, '1']], 'incident polarization ' + MI('φ'));
      h += line(xs, ys, 'c3');
      var T = Tof(p, d, b), xx = X0 + (X1 - X0) * (+rp.value) / 180;
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * T) + '" r="5"/>';
      document.querySelector('#tu-ret-sb .plot').innerHTML = h;
      document.getElementById('tu-ret-t').textContent = z(T);
      var Hm;
      if (!an) Hm = [[1, 0], [0, 0], [0, 0], [1, 0]];
      else { var cb = Math.cos(b), sb = Math.sin(b); Hm = [[cb * cb, 0], [cb * sb * Math.cos(d), cb * sb * Math.sin(d)], [cb * sb * Math.cos(d), -cb * sb * Math.sin(d)], [sb * sb, 0]]; }
      document.getElementById('tu-ret-h').innerHTML = Hm.map(function (c) { return '<span>' + cplx(c) + '</span>'; }).join('');
    };
    [rp, rd, rb].forEach(function (x) { x.addEventListener('input', u3); });
    ab.forEach(function (bt) { bt.addEventListener('click', function () { an = +bt.dataset.an; press(ab, bt); u3(); }); });
    u3();
  }

  // Figure 4: linear vs circular probing
  var b4 = document.querySelector('[data-tu-cd]');
  if (b4) {
    var cp = document.getElementById('tu-cd-p'), cx = document.getElementById('tu-cd-c');
    var evec = function (p, x) { // R(p) (cos x, i sin x)
      var c = Math.cos(p), s = Math.sin(p), a = Math.cos(x), b = Math.sin(x);
      return [[c * a, -s * b], [s * a, c * b]];
    };
    var T2 = function (e) { // 0.55|e|^2 + 2 Re(conj(e1) * 0.45 i * e2)
      var t = cm(cm(cc(e[0]), [0, 0.45]), e[1]); return 0.55 + 2 * t[0];
    };
    var u4 = function () {
      var p = +cp.value * R, x = +cx.value * R, e = evec(p, x);
      document.getElementById('tu-cd-p-o').textContent = cp.value + '°'; document.getElementById('tu-cd-c-o').textContent = cx.value + '°';
      var ox = 130, oy = 130, g = '<line class="ax" x1="20" y1="' + oy + '" x2="240" y2="' + oy + '"/><line class="ax" x1="' + ox + '" y1="235" x2="' + ox + '" y2="30"/>';
      g += ellipse(e, ox, oy, 90, 'ell');
      var hand = Math.abs(+cx.value) < 1 ? 'linear' : (+cx.value > 0 ? 'rotating like ' + '<tspan class="mb">e</tspan><tspan class="sb" dy="4">+</tspan>' : 'rotating like ' + '<tspan class="mb">e</tspan><tspan class="sb" dy="4">−</tspan>');
      g += '<text class="tick" x="10" y="236">' + hand + '</text>';
      document.querySelector('#tu-cd-a .plot').innerHTML = g;
      var X0 = 50, X1 = 280, Y0 = 30, Y1 = 190, xs = [], y1 = [], y2 = [];
      for (var i = -45; i <= 45; i++) { xs.push(X0 + (X1 - X0) * (i + 45) / 90); y1.push(Y1 - (Y1 - Y0) * 0.55); y2.push(Y1 - (Y1 - Y0) * T2(evec(p, i * R))); }
      var h = axes(X0, X1, Y0, Y1, [[0, '−45°'], [0.5, '0°'], [1, '45°']], [[0, '0'], [0.5, '0.5'], [1, '1']], 'ellipticity angle ' + MI('χ'));
      h += line(xs, y1, 'c1') + line(xs, y2, 'c2d');
      var xx = X0 + (X1 - X0) * (+cx.value + 45) / 90, t2 = T2(e);
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" style="fill:var(--k)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * 0.55) + '" r="4.5"/><circle class="live-p" style="fill:var(--n)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * t2) + '" r="4.5"/>';
      document.querySelector('#tu-cd-b .plot').innerHTML = h;
      document.getElementById('tu-cd-t1').textContent = '0.550'; document.getElementById('tu-cd-t2').textContent = z(t2);
    };
    [cp, cx].forEach(function (q) { q.addEventListener('input', u4); });
    b4.querySelectorAll('[data-cd]').forEach(function (bt) { bt.addEventListener('click', function () { var v = bt.dataset.cd.split(','); cp.value = v[0]; cx.value = v[1]; u4(); }); });
    u4();
  }

  // Figure 5: eigenwaves vs eigenchannels (ADW)
  var b5 = document.querySelector('[data-tu-ch]');
  if (b5) {
    var D = JSON.parse(b5.dataset.r), sd = document.getElementById('tu-ch-d');
    var Ev = function (k) { return [D.E[k], D.E[2 + k]]; }; // column k: [Ex, Ey]
    var u5 = function () {
      var r = D.runs[+sd.value]; document.getElementById('tu-ch-d-o').textContent = r.d.toFixed(1) + ' µm';
      var V = function (k) { return [r.V[k], r.V[2 + k]]; };
      var ox = 130, oy = 140, g = '<line class="ax" x1="20" y1="' + oy + '" x2="240" y2="' + oy + '"/><line class="ax" x1="' + ox + '" y1="250" x2="' + ox + '" y2="30"/>';
      g += '<text class="axl" x="236" y="' + (oy - 6) + '" text-anchor="end"><tspan class="mi">x</tspan></text><text class="axl" x="' + (ox + 6) + '" y="40"><tspan class="mi">y</tspan></text>';
      g += ellipse(Ev(0), ox, oy, 95, 'c1d') + ellipse(Ev(1), ox, oy, 95, 'c2d') + ellipse(V(1), ox, oy, 82, 'c3') + ellipse(V(0), ox, oy, 82, 'c4');
      document.querySelector('#tu-ch-a .plot').innerHTML = g;
      var X0 = 50, X1 = 285, Y0 = 34, Y1 = 210, n = D.runs.length, dmax = D.runs[n - 1].d, xs = [], y1 = [], y2 = [];
      for (var i = 0; i < n; i++) { xs.push(X0 + (X1 - X0) * D.runs[i].d / dmax); y1.push(Y1 - (Y1 - Y0) * D.runs[i].lam[1]); y2.push(Y1 - (Y1 - Y0) * D.runs[i].lam[0]); }
      var h = axes(X0, X1, Y0, Y1, [[0, '0'], [1 / 3, '10'], [2 / 3, '20'], [1, '30']], [[0, '0'], [0.5, '0.5'], [1, '1']], 'thickness ' + MI('d') + ' / µm');
      h += line(xs, y1, 'c3') + line(xs, y2, 'c4');
      var xx = X0 + (X1 - X0) * r.d / dmax;
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * r.lam[1]) + '" r="4.5"/><circle class="live-p" style="fill:var(--ink)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * r.lam[0]) + '" r="4.5"/>';
      document.querySelector('#tu-ch-b .plot').innerHTML = h;
      // linear extremes: eigenvalues of Re(H)
      var a = r.H[0][0], c = r.H[1][0], b = r.H[3][0], mid = (a + b) / 2, rad = Math.sqrt((a - b) * (a - b) / 4 + c * c);
      document.getElementById('tu-ch-tx').textContent = r.lam[1].toFixed(3); document.getElementById('tu-ch-tn').textContent = r.lam[0].toFixed(3);
      document.getElementById('tu-ch-lx').textContent = (mid + rad).toFixed(3); document.getElementById('tu-ch-ln').textContent = (mid - rad).toFixed(3);
    };
    sd.addEventListener('input', u5); u5();
  }
})();

// From Molecules to Spectra 11: averaging orientations is not averaging spectra
(function () {
  function f(v) { return v.toFixed(1); }
  function axes(x0, x1, y0, y1, xt, yt, xl) {
    var g = '<line class="frame" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + y1 + '"/><line class="frame" x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '"/>';
    xt.forEach(function (t) { g += '<text class="tick" x="' + f(x0 + (x1 - x0) * t[0]) + '" y="' + (y1 + 16) + '" text-anchor="middle">' + t[1] + '</text>'; });
    yt.forEach(function (t) { g += '<text class="tick" x="' + (x0 - 6) + '" y="' + f(y1 - (y1 - y0) * t[0] + 4) + '" text-anchor="end">' + t[1] + '</text>'; });
    if (xl) g += '<text class="tick" x="' + ((x0 + x1) / 2) + '" y="' + (y1 + 32) + '" text-anchor="middle">' + xl + '</text>';
    return g;
  }
  function line(xs, ys, cls) { var p = []; for (var i = 0; i < xs.length; i++) p.push(f(xs[i]) + ',' + f(ys[i])); return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>'; }
  var MI = function (s) { return '<tspan class="mi">' + s + '</tspan>'; };
  var SUB = function (b, s) { return MI(b) + '<tspan class="sb" dy="4">' + s + '</tspan><tspan dy="-4"></tspan>'; };
  function press(btns, el) { btns.forEach(function (b) { b.setAttribute('aria-pressed', b === el ? 'true' : 'false'); }); }

  // Figure 2: series, side by side, finely mixed
  var b2 = document.querySelector('[data-tu-mos]');
  if (b2) {
    var sl = document.getElementById('tu-mos-s');
    var cmul = function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; };
    var csqrt = function (a) { var r = Math.hypot(a[0], a[1]), x = Math.sqrt((r + a[0]) / 2), y = Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [x, a[1] < 0 ? -y : y]; };
    // finely mixed: n = 1.5 for both, k_B from A_B for 5 um at 1000 cm-1; Bruggeman, equal fractions
    var NB = 1.5, KD = 4 * Math.PI * 1000 * 5e-4;
    var Amix = function (aB) {
      var k = aB * Math.LN10 / KD, ea = [NB * NB, 0], eb = [NB * NB - k * k, 2 * NB * k];
      var sm = [ea[0] + eb[0], ea[1] + eb[1]], p = cmul(ea, eb), dsc = csqrt([sm[0] * sm[0] - sm[1] * sm[1] + 32 * p[0], 2 * sm[0] * sm[1] + 32 * p[1]]);
      var r1 = [(sm[0] + dsc[0]) / 8, (sm[1] + dsc[1]) / 8], r2 = [(sm[0] - dsc[0]) / 8, (sm[1] - dsc[1]) / 8], e = r1[1] >= r2[1] ? r1 : r2;
      return KD * csqrt(e)[1] / Math.LN10;
    };
    var u2 = function () {
      var aB = +sl.value, TB = Math.pow(10, -aB), Ts = Math.sqrt(TB), Tp = (1 + TB) / 2, As = -Math.log10(Ts), Ap = -Math.log10(Tp), Am = Amix(aB), Tm = Math.pow(10, -Am);
      document.getElementById('tu-mos-s-o').textContent = aB.toFixed(2);
      document.getElementById('tu-mos-as').textContent = As.toFixed(3); document.getElementById('tu-mos-ap').textContent = Ap.toFixed(3); document.getElementById('tu-mos-am').textContent = Am.toFixed(3);
      var dark = 'rgba(232,93,63,' + Math.min(0.85, 0.12 + 0.2 * aB).toFixed(2) + ')';
      var arrow = function (x, y, w) { return '<rect class="beam" x="' + x + '" y="' + f(y - w / 2) + '" width="' + (248 - x) + '" height="' + f(w) + '"/><polygon class="beam" points="248,' + f(y - w / 2 - 4) + ' 268,' + y + ' 248,' + f(y + w / 2 + 4) + '"/>'; };
      var g = '<text class="tick" x="10" y="44">behind one another</text>';
      g += '<rect class="matA" x="110" y="54" width="34" height="60"/><rect class="matB" style="fill:' + dark + '" x="144" y="54" width="34" height="60"/>';
      g += '<text class="tick" x="127" y="88" text-anchor="middle">A</text><text class="tick" x="161" y="88" text-anchor="middle">B</text>';
      g += '<rect class="beam" x="20" y="64" width="90" height="40"/>' + arrow(178, 84, Math.max(0.6, 40 * Ts));
      g += '<text class="tick" x="10" y="140">side by side</text>';
      g += '<rect class="matA" x="127" y="150" width="34" height="30"/><rect class="matB" style="fill:' + dark + '" x="127" y="180" width="34" height="30"/>';
      g += '<rect class="beam" x="20" y="155" width="107" height="20"/><rect class="beam" x="20" y="185" width="107" height="20"/>';
      g += arrow(161, 165, 20) + '<rect class="beam" x="161" y="' + f(195 - Math.max(0.6, 20 * TB) / 2) + '" width="87" height="' + f(Math.max(0.6, 20 * TB)) + '"/>';
      g += '<text class="tick" x="144" y="169" text-anchor="middle">A</text><text class="tick" x="144" y="199" text-anchor="middle">B</text>';
      g += '<text class="tick" x="10" y="236">finely mixed</text><g>';
      for (var i = 0; i < 12; i++) for (var j = 0; j < 10; j++) g += '<rect x="' + (110 + 5.67 * i).toFixed(1) + '" y="' + (246 + 6 * j) + '" width="5.67" height="6" style="' + ((i + j) % 2 ? 'fill:' + dark : 'fill:rgba(255,255,255,.06)') + '"/>';
      g += '</g><rect x="110" y="246" width="68" height="60" style="fill:none;stroke:var(--ink-soft);stroke-width:1.2"/>';
      g += '<rect class="beam" x="20" y="256" width="90" height="40"/>' + arrow(178, 276, Math.max(0.6, 40 * Tm));
      document.querySelector('#tu-mos-a .plot').innerHTML = g;
      var X0 = 50, X1 = 285, Y0 = 30, Y1 = 200, ym = 2, xs = [], y1 = [], y2 = [], y3 = [];
      for (var q = 0; q <= 200; q++) { var a = 4 * q / 200, t = Math.pow(10, -a); xs.push(X0 + (X1 - X0) * a / 4); y1.push(Y1 - (Y1 - Y0) * Math.min(a / 2, ym) / ym); y2.push(Y1 - (Y1 - Y0) * (-Math.log10((1 + t) / 2)) / ym); y3.push(Y1 - (Y1 - Y0) * Amix(a) / ym); }
      var hh = axes(X0, X1, Y0, Y1, [[0, '0'], [0.25, '1'], [0.5, '2'], [0.75, '3'], [1, '4']], [[0, '0'], [0.25, '0.5'], [0.5, '1'], [0.75, '1.5'], [1, '2']], 'absorbance of material B, ' + SUB('A', 'B'));
      var yl = Y1 - (Y1 - Y0) * Math.log10(2) / ym;
      hh += '<line class="c4d" x1="' + X0 + '" y1="' + f(yl) + '" x2="' + X1 + '" y2="' + f(yl) + '"/>';
      hh += line(xs, y1, 'c2') + line(xs, y3, 'c5d') + line(xs, y2, 'c1');
      var xx = X0 + (X1 - X0) * aB / 4;
      hh += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" style="fill:var(--n)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * As / ym) + '" r="4.5"/><circle class="live-p" style="fill:#b48cff" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * Am / ym) + '" r="4"/><circle class="live-p" style="fill:var(--k)" cx="' + f(xx) + '" cy="' + f(Y1 - (Y1 - Y0) * Ap / ym) + '" r="4.5"/>';
      document.querySelector('#tu-mos-b .plot').innerHTML = hh;
    };
    sl.addEventListener('input', u2); u2();
  }

  // Figure 5: ADW comparison of averaging procedures
  var b5 = document.querySelector('[data-tu-avg]');
  if (b5) {
    var D = JSON.parse(b5.dataset.r), bt = [].slice.call(b5.querySelectorAll('[data-s]')), S = '300';
    var nu = function (k) { return D.nu0 + k * D.dnu; };
    var LO = 940, HI = 1100;
    var nice = function (v) { var p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
    var fmt = function (v, st) { var dd = Math.max(0, -Math.floor(Math.log10(st) + 1e-9)); return (Math.abs(v) < st / 1e3 ? 0 : v).toFixed(dd).replace('-', '−'); };
    var plot = function (sel, keys, cls, base) {
      var X0 = 56, X1 = 285, Y0 = 30, Y1 = 190, D0 = 214, D1 = 286, ks = [], k, j, v, mx = 0, dm = 0;
      for (k = 0; k < D.n; k++) if (nu(k) >= LO && nu(k) <= HI) ks.push(k);
      keys.forEach(function (key) { ks.forEach(function (k) { v = D.S[S][key][k] / 1e4; mx = Math.max(mx, v); dm = Math.max(dm, Math.abs(v - D.S[S][base][k] / 1e4)); }); });
      var st = nice(mx / 4), ym = Math.ceil(mx * 1.05 / st) * st, ds = nice(Math.max(dm, 1e-4) / 2), dy = Math.ceil(dm * 1.05 / ds) * ds || ds;
      var X = function (n) { return X0 + (X1 - X0) * (n - LO) / (HI - LO); };
      var h = '<line class="frame" x1="' + X0 + '" y1="' + Y0 + '" x2="' + X0 + '" y2="' + Y1 + '"/><line class="frame" x1="' + X0 + '" y1="' + Y1 + '" x2="' + X1 + '" y2="' + Y1 + '"/>';
      for (v = 0; v <= ym + 1e-9; v += st) h += '<text class="tick" x="' + (X0 - 6) + '" y="' + f(Y1 - (Y1 - Y0) * v / ym + 4) + '" text-anchor="end">' + fmt(v, st) + '</text>';
      // difference panel
      var Dm = (D0 + D1) / 2, DY = function (x) { return Dm - (D1 - D0) / 2 * x / dy; };
      h += '<line class="frame" x1="' + X0 + '" y1="' + D0 + '" x2="' + X0 + '" y2="' + D1 + '"/><line class="frame" x1="' + X0 + '" y1="' + D1 + '" x2="' + X1 + '" y2="' + D1 + '"/><line class="c4d" x1="' + X0 + '" y1="' + Dm + '" x2="' + X1 + '" y2="' + Dm + '"/>';
      h += '<text class="tick" x="' + (X0 - 6) + '" y="' + (D0 + 4) + '" text-anchor="end">' + fmt(dy, ds) + '</text><text class="tick" x="' + (X0 - 6) + '" y="' + (Dm + 4) + '" text-anchor="end">0</text><text class="tick" x="' + (X0 - 6) + '" y="' + (D1 + 4) + '" text-anchor="end">−' + fmt(dy, ds) + '</text>';
      h += '<text class="tick" x="' + (X0 + 4) + '" y="' + (D0 + 9) + '">difference to 1</text>';
      [960, 1000, 1040, 1080].forEach(function (n) { h += '<text class="tick" x="' + f(X(n)) + '" y="' + (D1 + 16) + '" text-anchor="middle">' + n + '</text>'; });
      h += '<text class="tick" x="' + ((X0 + X1) / 2) + '" y="' + (D1 + 32) + '" text-anchor="middle">Wavenumber / cm⁻¹</text>';
      keys.forEach(function (key, j) {
        var xs = [], ys = [], yd = [];
        ks.forEach(function (k) { var y = D.S[S][key][k] / 1e4; xs.push(X(nu(k))); ys.push(Y1 - (Y1 - Y0) * y / ym); yd.push(DY(y - D.S[S][base][k] / 1e4)); });
        h += line(xs, ys, cls[j]); if (key !== base) h += line(xs, yd, cls[j]);
      });
      document.querySelector(sel + ' .plot').innerHTML = h;
    };
    var u5 = function () {
      plot('#tu-avg-a', ['R1', 'RB', 'R2', 'R3'], ['c4d', 'c5', 'c2', 'c1'], 'R1');
      plot('#tu-avg-b', ['A1', 'AB', 'A2', 'A5', 'A3'], ['c4d', 'c5', 'c2', 'c3', 'c1'], 'A1');
      var mx = function (key) { return (Math.max.apply(null, D.S[S][key]) / 1e4).toFixed(3); };
      document.getElementById('tu-avg-1').textContent = mx('A1'); document.getElementById('tu-avg-2').textContent = mx('A2'); document.getElementById('tu-avg-5').textContent = mx('AB');
      document.getElementById('tu-avg-3').textContent = mx('A3'); document.getElementById('tu-avg-4').textContent = mx('A5');
    };
    bt.forEach(function (b) { b.addEventListener('click', function () { S = b.dataset.s; press(bt, b); u5(); }); });
    u5();
  }
})();

// From Molecules to Spectra 12: why the size of a crystallite matters
(function () {
  function f(v) { return v.toFixed(1); }
  function axes(x0, x1, y0, y1, xt, yt, xl) {
    var g = '<line class="frame" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + y1 + '"/><line class="frame" x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '"/>';
    xt.forEach(function (t) { g += '<text class="tick" x="' + f(x0 + (x1 - x0) * t[0]) + '" y="' + (y1 + 16) + '" text-anchor="middle">' + t[1] + '</text>'; });
    yt.forEach(function (t) { g += '<text class="tick" x="' + (x0 - 6) + '" y="' + f(y1 - (y1 - y0) * t[0] + 4) + '" text-anchor="end">' + t[1] + '</text>'; });
    if (xl) g += '<text class="tick" x="' + ((x0 + x1) / 2) + '" y="' + (y1 + 32) + '" text-anchor="middle">' + xl + '</text>';
    return g;
  }
  function line(xs, ys, cls) { var p = []; for (var i = 0; i < xs.length; i++) p.push(f(xs[i]) + ',' + f(ys[i])); return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>'; }
  function press(btns, el) { btns.forEach(function (b) { b.setAttribute('aria-pressed', b === el ? 'true' : 'false'); }); }
  // seeded random numbers, so that the mosaics stay the same
  function rng(s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

  // Figure 2: Abbe
  var b2 = document.querySelector('[data-tu-abbe]');
  if (b2) {
    var snu = document.getElementById('tu-ab-nu'), sna = document.getElementById('tu-ab-na'), sa = document.getElementById('tu-ab-a');
    var FOV = 30, r2 = rng(12), HUE = []; for (var i = 0; i < 1024; i++) HUE.push(Math.floor(r2() * 360));
    var mosaic = function (id, a, dmin) {
      var n = Math.ceil(FOV / a), px = 190 / FOV, g = '<defs><clipPath id="' + id + '-c"><rect x="5" y="26" width="190" height="190"/></clipPath><filter id="' + id + '-f" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="' + f(0.5 * dmin * px) + '"/></filter></defs><g clip-path="url(#' + id + '-c)"><g filter="url(#' + id + '-f)">';
      for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) g += '<rect x="' + f(5 + i * a * px) + '" y="' + f(26 + j * a * px) + '" width="' + f(a * px + 0.4) + '" height="' + f(a * px + 0.4) + '" style="fill:hsl(' + HUE[(i * 31 + j) % 1024] + ',45%,45%)"/>';
      return g + '</g></g><rect x="5" y="26" width="190" height="190" style="fill:none;stroke:var(--ink-soft)"/>';
    };
    var u2 = function () {
      var nu = +snu.value, na = +sna.value, a = +sa.value, l0 = 1e4 / nu, dv = 0.5 / (2 * na), di = l0 / (2 * na);
      document.getElementById('tu-ab-nu-o').textContent = nu + ' cm⁻¹'; document.getElementById('tu-ab-na-o').textContent = na.toFixed(2); document.getElementById('tu-ab-a-o').textContent = a.toFixed(1) + ' µm';
      document.querySelector('#tu-ab-v .plot').innerHTML = mosaic('tu-ab-v', a, dv);
      document.querySelector('#tu-ab-i .plot').innerHTML = mosaic('tu-ab-i', a, di);
      // size vs wavelength: row of crystallites, 30 um wide, with the two wavelengths
      var px = 190 / FOV, g = '', n = Math.ceil(FOV / a);
      for (var k = 0; k < n; k++) g += '<rect x="' + f(5 + k * a * px) + '" y="150" width="' + f(a * px) + '" height="22" style="fill:hsl(' + HUE[k] + ',45%,45%);stroke:var(--bg);stroke-width:.6"/>';
      var wv = function (lam, y, cls) { var p = []; for (var x = 0; x <= 190; x++) p.push(f(5 + x) + ',' + f(y - 14 * Math.sin(2 * Math.PI * (x / px) / lam))); return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>'; };
      g += wv(l0, 70, 'wave') + wv(l0 / 1.5, 118, 'wave2');
      g += '<text class="tick" x="5" y="44">' + '<tspan class="mi">λ</tspan><tspan class="sb" dy="4">0</tspan><tspan dy="-4"> = ' + l0.toFixed(1) + ' µm</tspan></text>';
      g += '<text class="tick" x="5" y="96"><tspan class="mi">λ</tspan><tspan class="sb" dy="4">0</tspan><tspan dy="-4">/</tspan><tspan class="mi">n</tspan> = ' + (l0 / 1.5).toFixed(1) + ' µm</text>';
      g += '<text class="tick" x="5" y="190">crystallites, <tspan class="mi">a</tspan> = ' + a.toFixed(1) + ' µm</text><line class="frame" x1="5" y1="205" x2="195" y2="205"/><text class="tick" x="100" y="218" text-anchor="middle">30 µm</text>';
      document.querySelector('#tu-ab-w .plot').innerHTML = g;
      document.getElementById('tu-ab-dv').textContent = dv.toFixed(2) + ' µm'; document.getElementById('tu-ab-di').textContent = di.toFixed(2) + ' µm';
      document.getElementById('tu-ab-r').textContent = (a / l0).toFixed(2);
    };
    [snu, sna, sa].forEach(function (x) { x.addEventListener('input', u2); }); u2();
  }

  // Figure 4: one oscillator, three spectra
  var b4 = document.querySelector('[data-tu-three]');
  if (b4) {
    var cd = function (a, b) { var q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
    var cm = function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; };
    var cs = function (a) { var r = Math.hypot(a[0], a[1]), x = Math.sqrt(Math.max(0, (r + a[0]) / 2)), y = Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [x, a[1] < 0 ? -y : y]; };
    var Rn = function (n) { var t = cd([1 - n[0], -n[1]], [1 + n[0], n[1]]); return t[0] * t[0] + t[1] * t[1]; };
    var NU = 200;
    var three = function (nu, S, g, ei) {
      var eo = [ei, 0], ee = [ei, 0], den = [1e6 - nu * nu, -g * nu];
      ee = [ei + cd([S * S, 0], den)[0], cd([S * S, 0], den)[1]];
      var R1 = Rn(cs([(2 * eo[0] + ee[0]) / 3, (2 * eo[1] + ee[1]) / 3]));
      var no = cs(eo), sn = [0, 0], sr = 0, p = cm(eo, ee);
      for (var k = 0; k < NU; k++) {
        var u = (k + 0.5) / NU, dn = [ee[0] * u * u + eo[0] * (1 - u * u), ee[1] * u * u + eo[1] * (1 - u * u)], n = cs(cd(p, dn));
        sn[0] += n[0] / NU; sn[1] += n[1] / NU; sr += Rn(n) / NU;
      }
      return [R1, Rn([(no[0] + sn[0]) / 2, (no[1] + sn[1]) / 2]), (Rn(no) + sr) / 2];
    };
    var ss = document.getElementById('tu-th-s'), sg = document.getElementById('tu-th-g'), se = document.getElementById('tu-th-e'), sv = document.getElementById('tu-th-nu');
    var u4 = function () {
      var S = +ss.value, g = +sg.value, ei = +se.value, nv = +sv.value, lo = 900, hi = 1150;
      document.getElementById('tu-th-s-o').textContent = S + ' cm⁻¹'; document.getElementById('tu-th-g-o').textContent = g + ' cm⁻¹'; document.getElementById('tu-th-e-o').textContent = ei.toFixed(2); document.getElementById('tu-th-nu-o').textContent = nv + ' cm⁻¹';
      var xs = [], c = [[], [], []], mx = 0, dm = 0, k, q;
      for (var nu = lo; nu <= hi; nu += 1) { q = three(nu, S, g, ei); xs.push(nu); for (k = 0; k < 3; k++) { c[k].push(q[k]); mx = Math.max(mx, q[k]); } dm = Math.max(dm, Math.abs(q[1] - q[0]), Math.abs(q[2] - q[0])); }
      var X0 = 50, X1 = 285, Y0 = 30, Y1 = 200, X = function (n) { return X0 + (X1 - X0) * (n - lo) / (hi - lo); };
      var st = mx > 0.4 ? 0.2 : mx > 0.2 ? 0.1 : 0.05, ym = Math.ceil(mx * 1.05 / st) * st, yt = [];
      for (var v = 0; v <= ym + 1e-9; v += st) yt.push([v / ym, v.toFixed(2).replace(/0$/, '')]);
      var xt = [[0, '900'], [0.4, '1000'], [0.8, '1100']];
      var h = axes(X0, X1, Y0, Y1, xt, yt, 'Wavenumber / cm⁻¹'), cls = ['c4d', 'c2', 'c1'];
      for (k = 0; k < 3; k++) h += line(xs.map(X), c[k].map(function (y) { return Y1 - (Y1 - Y0) * y / ym; }), cls[k]);
      var now = three(nv, S, g, ei), xx = X(nv);
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>';
      document.querySelector('#tu-th-a .plot').innerHTML = h;
      var dy = Math.max(0.005, Math.ceil(dm * 1.05 * 20) / 20), Ym = (Y0 + Y1) / 2, D = function (y) { return Ym - (Y1 - Y0) / 2 * y / dy; };
      var h2 = axes(X0, X1, Y0, Y1, xt, [[0, '−' + dy.toFixed(2)], [0.5, '0'], [1, dy.toFixed(2)]], 'Wavenumber / cm⁻¹');
      h2 += '<line class="c4d" x1="' + X0 + '" y1="' + Ym + '" x2="' + X1 + '" y2="' + Ym + '"/>';
      h2 += line(xs.map(X), c[1].map(function (y, i) { return D(y - c[0][i]); }), 'c2') + line(xs.map(X), c[2].map(function (y, i) { return D(y - c[0][i]); }), 'c1');
      h2 += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/>';
      document.querySelector('#tu-th-b .plot').innerHTML = h2;
      document.getElementById('tu-th-r1').textContent = (100 * now[0]).toFixed(2) + ' %'; document.getElementById('tu-th-r2').textContent = (100 * now[1]).toFixed(2) + ' %'; document.getElementById('tu-th-r3').textContent = (100 * now[2]).toFixed(2) + ' %';
    };
    [ss, sg, se, sv].forEach(function (x) { x.addEventListener('input', u4); }); u4();
  }

  // Figure 5: crossed polarizers
  var b5 = document.querySelector('[data-tu-xpol]');
  if (b5) {
    var N = 24, r5 = rng(5), PHI = []; for (var i5 = 0; i5 < N * N; i5++) PHI.push(r5() * Math.PI);
    var BS = [1, 2, 3, 4, 6, 8, 12], mode = 0, mb = [].slice.call(b5.querySelectorAll('[data-xm]'));
    var sb = document.getElementById('tu-xp-bs'), sd = document.getElementById('tu-xp-d');
    var image = function (b, d) { // returns block intensities
      var s = Math.sin(d / 2), out = [], nb = N / b;
      for (var I = 0; I < nb; I++) for (var J = 0; J < nb; J++) {
        var ai = 0, ii = 0;
        for (var i = 0; i < b; i++) for (var j = 0; j < b; j++) { var a = Math.sin(2 * PHI[(I * b + i) * N + J * b + j]) * s; ai += a; ii += a * a; }
        out.push(mode ? Math.pow(ai / (b * b), 2) : ii / (b * b));
      }
      return out;
    };
    var u5 = function () {
      var b = BS[+sb.value], d = +sd.value * Math.PI / 180, im = image(b, d), nb = N / b, px = 230 / nb, g = '';
      document.getElementById('tu-xp-b-o').textContent = b; document.getElementById('tu-xp-d-o').textContent = sd.value + '°';
      im.forEach(function (v, k) { var I = Math.floor(k / nb), J = k % nb, L = Math.round(6 + 90 * v); g += '<rect x="' + f(5 + I * px) + '" y="' + f(5 + J * px) + '" width="' + f(px + 0.3) + '" height="' + f(px + 0.3) + '" style="fill:hsl(45,70%,' + L + '%)"/>'; });
      g += '<rect x="5" y="5" width="230" height="230" style="fill:none;stroke:var(--ink-soft)"/>';
      document.querySelector('#tu-xp-a .plot').innerHTML = g;
      var mean = function (arr) { return arr.reduce(function (x, y) { return x + y; }, 0) / arr.length; };
      var X0 = 50, X1 = 285, Y0 = 30, Y1 = 190, xs = [], y0 = [], y1 = [], save = mode;
      for (var k = 0; k < BS.length; k++) { xs.push(X0 + (X1 - X0) * k / (BS.length - 1)); mode = 0; y0.push(mean(image(BS[k], d))); mode = 1; y1.push(mean(image(BS[k], d))); }
      mode = save;
      var h = axes(X0, X1, Y0, Y1, BS.map(function (v, k) { return [k / (BS.length - 1), String(v)]; }), [[0, '0'], [0.5, '0.25'], [1, '0.5']], 'crystallites per resolution element, <tspan class="mi">b</tspan>');
      var Y = function (v) { return Y1 - (Y1 - Y0) * v / 0.5; };
      h += line(xs, y0.map(Y), 'c2') + line(xs, y1.map(Y), 'c1');
      var xx = xs[+sb.value], cur = mean(im);
      h += '<line class="live-l" x1="' + f(xx) + '" y1="' + Y0 + '" x2="' + f(xx) + '" y2="' + Y1 + '"/><circle class="live-p" style="fill:' + (mode ? 'var(--k)' : 'var(--n)') + '" cx="' + f(xx) + '" cy="' + f(Y(cur)) + '" r="4.5"/>';
      h += '<text class="tick" x="' + (X1 - 4) + '" y="' + f(Math.min(Y(y0[y0.length - 1]) - 6, Y1 - 20)) + '" text-anchor="end">coarser pixels</text><text class="tick" x="' + (X1 - 4) + '" y="' + (Y1 - 6) + '" text-anchor="end">smaller aperture</text>';
      document.querySelector('#tu-xp-b .plot').innerHTML = h;
      document.getElementById('tu-xp-t').textContent = cur.toFixed(3); document.getElementById('tu-xp-e').textContent = (0.5 * Math.pow(Math.sin(d / 2), 2)).toFixed(3);
    };
    [sb, sd].forEach(function (x) { x.addEventListener('input', u5); });
    mb.forEach(function (bt) { bt.addEventListener('click', function () { mode = +bt.dataset.xm; press(mb, bt); u5(); }); });
    u5();
  }
})();

// Tutorial 12, Figure 1: field maps of the wire grid (ADW_FW)
(function () {
  var fig = document.querySelector('[data-tu-mw]');
  if (!fig) return;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var panels = [].slice.call(fig.querySelectorAll('canvas')).map(function (cv) {
    var c = JSON.parse(cv.getAttribute('data-g')), raw = atob(c.d), q = new Int8Array(raw.length);
    for (var i = 0; i < raw.length; i++) q[i] = (raw.charCodeAt(i) << 24) >> 24;
    var cols = Math.round(c.nx * c.span), off = document.createElement('canvas');
    off.width = cols; off.height = c.nz;
    return { cv: cv, c: c, q: q, cols: cols, off: off, img: off.getContext('2d').createImageData(cols, c.nz) };
  });
  function draw(p, ph) {
    var c = p.c, q = p.q, im = p.img.data, cs = Math.cos(ph), sn = Math.sin(ph);
    for (var k = 0; k < c.nz; k++) for (var i = 0; i < p.cols; i++) {
      var o = 2 * (k * c.nx + (i % c.nx)), v = (q[o] * cs + q[o + 1] * sn) / 127, a = Math.min(1, Math.abs(v)), t = 4 * (k * p.cols + i);
      var r = v > 0 ? 255 : 90, g = v > 0 ? 140 : 180, b = v > 0 ? 60 : 255;
      im[t] = 17 + (r - 17) * a; im[t + 1] = 22 + (g - 22) * a; im[t + 2] = 30 + (b - 30) * a; im[t + 3] = 255;
    }
    p.off.getContext('2d').putImageData(p.img, 0, 0);
    var x = p.cv.getContext('2d'), W = p.cv.width, H = p.cv.height, zs = H / (c.z1 - c.z0);
    x.imageSmoothingEnabled = true; x.fillStyle = '#11161e'; x.fillRect(0, 0, W, H);
    x.drawImage(p.off, 0, 0, p.cols, c.nz, 0, (c.zd0 - c.z0) * zs, W, (c.zd1 - c.zd0) * zs);
    x.fillStyle = '#8a94a3';
    for (var m = 0; m < Math.ceil(c.span) + 1; m++) x.fillRect((m + 0.3) / c.span * W, (c.strip[0] - c.z0) * zs, 0.4 / c.span * W, Math.max(3, (c.strip[1] - c.strip[0]) * zs));
    // wavelength bar
    var L = c.lam * zs, y0 = 14, xb = W - 18;
    x.strokeStyle = '#e8ecf1'; x.lineWidth = 2; x.beginPath(); x.moveTo(xb, y0); x.lineTo(xb, y0 + L); x.moveTo(xb - 6, y0); x.lineTo(xb + 6, y0); x.moveTo(xb - 6, y0 + L); x.lineTo(xb + 6, y0 + L); x.stroke();
    x.fillStyle = '#e8ecf1'; x.font = 'italic 26px serif'; x.textAlign = 'right'; x.fillText('\u03bb', xb - 10, y0 + L / 2 + 9);
  }
  var t0 = null, on = false;
  function frame(t) {
    if (!on) return;
    if (t0 === null) t0 = t;
    var ph = best + 2 * Math.PI * ((t - t0) / 2400);
    panels.forEach(function (p) { draw(p, ph); });
    requestAnimationFrame(frame);
  }
  var best = 0, bv = -1; for (var h = 0; h < 24; h++) { var ph = h * Math.PI / 12, p0 = panels[0], e = 0; for (var o = 0; o < p0.q.length; o += 2) { var v = p0.q[o] * Math.cos(ph) + p0.q[o + 1] * Math.sin(ph); e += v * v; } if (e > bv) { bv = e; best = ph; } }
  panels.forEach(function (p) { draw(p, best); });
  if (still || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(function (es) {
    var vis = es.some(function (e) { return e.isIntersecting; });
    if (vis && !on) { on = true; t0 = null; requestAnimationFrame(frame); } else if (!vis) on = false;
  }).observe(fig);
})();

// From Molecules to Spectra 13: three measurements versus an orientational average
(function () {
  function f(v) { return v.toFixed(1); }
  function C(a, b) { return [a, b || 0]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function mul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function dv(a, b) { var q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; }
  function sq(a) { var r = Math.hypot(a[0], a[1]), x = Math.sqrt((r + a[0]) / 2), y = Math.sqrt(Math.max(0, (r - a[0]) / 2)); if (a[1] < 0) y = -y; return y < 0 ? [-x, -y] : [x, y]; }
  function ex(a) { var e = Math.exp(a[0]); return [e * Math.cos(a[1]), e * Math.sin(a[1])]; }
  function ab2(a) { return a[0] * a[0] + a[1] * a[1]; }
  var EO = 2.25;
  function epsE(nu, S, g) { return add(C(2.25), dv(C(S * S), [1e6 - nu * nu, -g * nu])); }
  function nEx(u, ee) { var n = dv(C(1), sq(add(C(u * u / EO), dv(C(1 - u * u), ee)))); return (n[1] < 0 || (n[1] === 0 && n[0] < 0)) ? [-n[0], -n[1]] : n; }
  function Tn(n, nu, d) {
    var k0 = 2 * Math.PI * nu * 1e-4, r = dv(sub(n, C(1)), add(n, C(1))), np1 = add(n, C(1));
    var pre = dv(mul(C(4), n), mul(np1, np1)), ph = ex(mul([0, k0 * d], n)), ph2 = mul(ph, ph);
    return ab2(dv(mul(pre, ph), sub(C(1), mul(mul(r, r), ph2))));
  }
  function axes(x0, x1, y0, y1, xt, yt, xl) {
    var g = '<line class="frame" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + y1 + '"/><line class="frame" x1="' + x0 + '" y1="' + y1 + '" x2="' + x1 + '" y2="' + y1 + '"/>';
    xt.forEach(function (t) { g += '<text class="tick" x="' + f(x0 + (x1 - x0) * t[0]) + '" y="' + (y1 + 16) + '" text-anchor="middle">' + t[1] + '</text>'; });
    yt.forEach(function (t) { g += '<text class="tick" x="' + (x0 - 6) + '" y="' + f(y1 - (y1 - y0) * t[0] + 4) + '" text-anchor="end">' + t[1] + '</text>'; });
    if (xl) g += '<text class="tick" x="' + ((x0 + x1) / 2) + '" y="' + (y1 + 32) + '" text-anchor="middle">' + xl + '</text>';
    return g;
  }
  function line(xs, ys, cls) { var p = []; for (var i = 0; i < xs.length; i++) p.push(f(xs[i]) + ',' + f(ys[i])); return '<polyline class="' + cls + '" points="' + p.join(' ') + '"/>'; }
  function nice(v) { var s = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10]; for (var i = 0; i < s.length; i++) if (v / s[i] <= 5) return s[i]; return 20; }
  function yticks(lo, hi, dig) { var st = nice(hi - lo), t = []; for (var v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) t.push([(v - lo) / (hi - lo), v.toFixed(dig)]); return t; }
  function bind(ids, fn) { ids.forEach(function (id) { var e = document.getElementById(id); if (e) e.addEventListener('input', fn); }); }

  // Figure 1: sphere of wave-vector directions
  var fd = document.querySelector('[data-tu-dirs]');
  if (fd) {
    var cv = document.getElementById('tu-dirs-c'), cx = cv.getContext('2d'), W = cv.width, R = W / 2 - 14, tilt = 0.35;
    var ud = function () {
      var S = +document.getElementById('tu-dirs-s').value, nu = +document.getElementById('tu-dirs-nu').value, ee = epsE(nu, S, 25);
      document.getElementById('tu-dirs-s-o').textContent = S + ' cm⁻¹'; document.getElementById('tu-dirs-nu-o').textContent = nu + ' cm⁻¹';
      var n0 = nEx(1, ee)[0], n9 = nEx(0, ee)[0], lo = Math.min(n0, n9), hi = Math.max(n0, n9);
      var N = 101, LUT = []; for (var k = 0; k < N; k++) LUT.push(nEx(k / (N - 1), ee)[0]);
      for (k = 0; k < N; k++) { lo = Math.min(lo, LUT[k]); hi = Math.max(hi, LUT[k]); }
      if (hi - lo < 0.02) { var mid = (hi + lo) / 2; lo = mid - 0.01; hi = mid + 0.01; }
      var img = cx.createImageData(W, W), d = img.data, ct = Math.cos(tilt), st = Math.sin(tilt);
      for (var j = 0; j < W; j++) for (var i = 0; i < W; i++) {
        var x = (i - W / 2) / R, y = (W / 2 - j) / R, rr = x * x + y * y, o = 4 * (j * W + i);
        if (rr > 1) { d[o + 3] = 0; continue; }
        var z = Math.sqrt(1 - rr), uz = y * ct + z * st;          // component along the optic axis (tilted towards the viewer)
        var v = (LUT[Math.round(Math.abs(uz) * (N - 1))] - lo) / (hi - lo), sh = 0.55 + 0.45 * z;
        d[o] = sh * (90 + 165 * v); d[o + 1] = sh * (180 - 40 * v); d[o + 2] = sh * (255 - 195 * v); d[o + 3] = 255;
      }
      cx.clearRect(0, 0, W, W); cx.putImageData(img, 0, 0);
      cx.strokeStyle = '#e8ecf1'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(W / 2, W / 2 + R * ct * 1.08); cx.lineTo(W / 2, W / 2 - R * ct * 1.08); cx.stroke();
      cx.fillStyle = '#e8ecf1'; cx.font = '22px sans-serif'; cx.fillText('optic axis', W / 2 + 8, W / 2 - R * ct - 2);
      document.getElementById('tu-dirs-lo').textContent = lo.toFixed(2); document.getElementById('tu-dirs-hi').textContent = hi.toFixed(2);
      document.getElementById('tu-dirs-r0').textContent = n0.toFixed(3); document.getElementById('tu-dirs-r9').textContent = n9.toFixed(3);
    };
    bind(['tu-dirs-s', 'tu-dirs-nu'], ud); ud();
  }

  // Figure 2: rotating an orthogonal polarization basis
  var fb = document.querySelector('[data-tu-basis]');
  if (fb) {
    var ub = function () {
      var t1 = +document.getElementById('tu-bs-t1').value, t2 = +document.getElementById('tu-bs-t2').value, p = +document.getElementById('tu-bs-p').value;
      document.getElementById('tu-bs-t1-o').textContent = t1.toFixed(2); document.getElementById('tu-bs-t2-o').textContent = t2.toFixed(2); document.getElementById('tu-bs-p-o').textContent = p + '°';
      var T = function (a) { var c = Math.cos(a * Math.PI / 180); return t1 * c * c + t2 * (1 - c * c); };
      var xs = [], ts = [], as = [], hi = 0;
      for (var a = 0; a <= 90; a += 1) { var s1 = T(a) + T(a + 90), s2 = -Math.log10(T(a)) - Math.log10(T(a + 90)); xs.push(a); ts.push(s1); as.push(s2); hi = Math.max(hi, s1, s2); }
      hi = Math.max(0.5, Math.ceil(hi * 1.1 / nice(hi)) * nice(hi));
      var x0 = 60, x1 = 540, y0 = 24, y1 = 200, X = function (a) { return x0 + (x1 - x0) * a / 90; }, Y = function (v) { return y1 - (y1 - y0) * v / hi; };
      var g = axes(x0, x1, y0, y1, [[0, '0°'], [0.25, '22.5°'], [0.5, '45°'], [0.75, '67.5°'], [1, '90°']], yticks(0, hi, 2), 'Rotation angle φ of the orthogonal basis');
      g += line(xs.map(X), ts.map(Y), 'c2') + line(xs.map(X), as.map(Y), 'c1');
      var st = T(p) + T(p + 90), sa = -Math.log10(T(p)) - Math.log10(T(p + 90));
      g += '<line x1="' + f(X(p)) + '" y1="' + y0 + '" x2="' + f(X(p)) + '" y2="' + y1 + '" style="stroke:#f4e04d;stroke-dasharray:3 3"/>';
      g += '<circle cx="' + f(X(p)) + '" cy="' + f(Y(st)) + '" r="4" class="dot2"/><circle cx="' + f(X(p)) + '" cy="' + f(Y(sa)) + '" r="4" class="dot1"/>';
      document.querySelector('#tu-bs-a .plot').innerHTML = g;
      document.getElementById('tu-bs-r1').textContent = st.toFixed(3); document.getElementById('tu-bs-r2').textContent = sa.toFixed(3);
    };
    bind(['tu-bs-t1', 'tu-bs-t2', 'tu-bs-p'], ub); ub();
  }

  // Figure 3: indices versus angle
  var fn = document.querySelector('[data-tu-nex]');
  if (fn) {
    var un = function () {
      var S = +document.getElementById('tu-nx-s').value, nu = +document.getElementById('tu-nx-nu').value, ee = epsE(nu, S, 25);
      document.getElementById('tu-nx-s-o').textContent = S + ' cm⁻¹'; document.getElementById('tu-nx-nu-o').textContent = nu + ' cm⁻¹';
      var th = [], re = [], im = [];
      for (var k = 0; k <= 90; k++) { var n = nEx(Math.cos(k * Math.PI / 180), ee); th.push(k); re.push(n[0]); im.push(n[1]); }
      var x0 = 50, x1 = 290, y0 = 30, y1 = 196, X = function (a) { return x0 + (x1 - x0) * a / 90; };
      [['tu-nx-a', re, 1.5], ['tu-nx-b', im, 0]].forEach(function (q) {
        var v = q[1], lo = Math.min.apply(null, v.concat([q[2]])), hi = Math.max.apply(null, v.concat([q[2]]));
        if (hi - lo < 0.05) { hi = lo + 0.05; }
        var pad = 0.08 * (hi - lo); lo = Math.max(0, lo - pad); hi += pad;
        var Y = function (w) { return y1 - (y1 - y0) * (w - lo) / (hi - lo); };
        var g = axes(x0, x1, y0, y1, [[0, '0°'], [1 / 3, '30°'], [2 / 3, '60°'], [1, '90°']], yticks(lo, hi, 2), 'Angle θ to the optic axis');
        g += '<line class="c4d" x1="' + x0 + '" y1="' + f(Y(q[2])) + '" x2="' + x1 + '" y2="' + f(Y(q[2])) + '"/>';
        g += line(th.map(X), v.map(Y), 'c1');
        g += '<circle cx="' + f(X(0)) + '" cy="' + f(Y(v[0])) + '" r="4" class="dot1"/><circle cx="' + f(X(90)) + '" cy="' + f(Y(v[90])) + '" r="4" class="dot1"/>';
        document.querySelector('#' + q[0] + ' .plot').innerHTML = g;
      });
    };
    bind(['tu-nx-s', 'tu-nx-nu'], un); un();
  }

  // Figure 4: three averaging procedures
  var fa = document.querySelector('[data-tu-avg3]');
  if (fa) {
    var NU = 400;
    var three = function (nu, S, g, d) {
      var ee = epsE(nu, S, g), no = sq(C(EO)), To = Tn(no, nu, d), Te = Tn(sq(ee), nu, d), s = 0;
      for (var k = 0; k < NU; k++) s += Tn(nEx((k + 0.5) / NU, ee), nu, d);
      return [(-2 * Math.log10(To) - Math.log10(Te)) / 3, -Math.log10((2 * To + Te) / 3), -Math.log10(0.5 * (To + s / NU))];
    };
    var ua = function () {
      var S = +document.getElementById('tu-a3-s').value, g = +document.getElementById('tu-a3-g').value, d = +document.getElementById('tu-a3-d').value, nu0 = +document.getElementById('tu-a3-nu').value;
      document.getElementById('tu-a3-s-o').textContent = S + ' cm⁻¹'; document.getElementById('tu-a3-g-o').textContent = g + ' cm⁻¹';
      document.getElementById('tu-a3-d-o').textContent = d.toFixed(1) + ' µm'; document.getElementById('tu-a3-nu-o').textContent = nu0 + ' cm⁻¹';
      var xs = [], a1 = [], a2 = [], a3 = [], hi = 0.05;
      for (var nu = 900; nu <= 1150; nu += 1) { var r = three(nu, S, g, d); xs.push(nu); a1.push(r[0]); a2.push(r[1]); a3.push(r[2]); hi = Math.max(hi, r[0], r[1], r[2]); }
      hi *= 1.08;
      var x0 = 60, x1 = 540, y0 = 20, y1 = 200, X = function (v) { return x0 + (x1 - x0) * (v - 900) / 250; }, Y = function (v) { return y1 - (y1 - y0) * Math.min(v, hi) / hi; };
      var gg = axes(x0, x1, y0, y1, [[0, '900'], [0.4, '1000'], [0.8, '1100']], yticks(0, hi, 2), 'Wavenumber / cm⁻¹');
      gg += '<text class="ttl" x="' + x0 + '" y="14">Absorbance <tspan class="mi">A</tspan></text>';
      gg += line(xs.map(X), a1.map(Y), 'c4d') + line(xs.map(X), a2.map(Y), 'c2') + line(xs.map(X), a3.map(Y), 'c1');
      gg += '<line x1="' + f(X(nu0)) + '" y1="' + y0 + '" x2="' + f(X(nu0)) + '" y2="' + y1 + '" style="stroke:#f4e04d;stroke-dasharray:3 3"/>';
      document.querySelector('#tu-a3-a .plot').innerHTML = gg;
      var r0 = three(nu0, S, g, d);
      document.getElementById('tu-a3-r1').textContent = r0[0].toFixed(4); document.getElementById('tu-a3-r2').textContent = r0[1].toFixed(4); document.getElementById('tu-a3-r3').textContent = r0[2].toFixed(4);
    };
    bind(['tu-a3-s', 'tu-a3-g', 'tu-a3-d', 'tu-a3-nu'], ua); ua();
  }
})();
