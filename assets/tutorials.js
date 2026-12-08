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
