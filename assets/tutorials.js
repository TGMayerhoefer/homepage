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
    if (base !== null) s += '<line class="bgl" x1="' + L + '" x2="' + R + '" y1="' + Y(base).toFixed(1) + '" y2="' + Y(base).toFixed(1) + '"/><text class="tick" x="' + (R - 4) + '" y="' + (Y(base) - 5).toFixed(1) + '" text-anchor="end">ε<tspan dy="3" font-size="9">b</tspan></text>';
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
        '<text class="axl" x="498" y="' + (cy - 6) + '" text-anchor="end">x</text><text class="axl" x="' + (cx + 8) + '" y="22">y</text>';
      for (var r = 1; r <= 6; r++) s += '<path class="ring" d="M' + (cx - r * sc) + ',' + cy + ' A' + r * sc + ',' + r * sc + ' 0 0 1 ' + (cx + r * sc) + ',' + cy + '"/>';
      s += arrow(cx, cy, cx + Px * sc, cy - Py * sc, 'pv') + arrow(cx, cy, cx + Dx * sc, cy - Dy * sc, 'dv') + arrow(cx, cy, cx + Ex * sc, cy - Ey * sc, 'ev');
      var lab = function (x, y, cls, t) { var L = Math.hypot(x, y) || 1; return '<text class="' + cls + '" x="' + f(cx + (x + 0.45 * x / L) * sc) + '" y="' + f(cy - (y + 0.45 * y / L) * sc + 5) + '" text-anchor="middle">' + t + '</text>'; };
      s += lab(Ex, Ey, 'lbl-e', '<tspan class="mb lbl-e">E</tspan>') + lab(Dx, Dy, 'lbl-d', '<tspan class="mb lbl-d">D</tspan>/ε₀') + (Math.hypot(Px, Py) > 0.3 ? lab(Px, Py, 'lbl-p', '<tspan class="mb lbl-p">P</tspan>/ε₀') : '');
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
        '<text class="axl" x="186" y="94" text-anchor="end">x</text><text class="axl" x="106" y="22">y</text>' +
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
