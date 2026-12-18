// Transflection spectra of real liquids (transflection-liquids.html). Needs assets/trcore.js (window.TRC).
// Film of a liquid (measured optical constants, PNNL, Myers et al. 2018; PCHIP as on the ATR liquids page) on a metal mirror.
(function () {
  var root = document.querySelector('[data-trliq]'), T = window.TRC;
  if (!root || !T) return;
  function $(id) { return document.getElementById(id); }
  function val(id) { return parseFloat($(id).value); }
  function out(id, t) { var e = $(id); if (e) e.textContent = t; }
  var fmt = T.fmt, mi = T.mi, sbp = T.sbp, sb = T.sb, NU = mi('ν̃');

  // ---------- tabulated optical constants, same files and interpolation as atrliq.js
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
  function epsLiq(L, nu) { var n = L.n(nu), k = Math.max(0, L.k(nu)); return [n * n - k * k, 2 * n * k]; }

  var held = null, last = null;
  function params() {
    var pol = (document.querySelector('input[name="tr-pol"]:checked') || {}).value || 'mix';
    var a = val('tr-lo'), b = val('tr-hi');
    if (!isFinite(a)) a = 400; if (!isFinite(b)) b = 4000;
    return {
      liq: $('tr-liq').value, wlo: Math.min(a, b), whi: Math.max(a, b), metal: $('tr-metal').value, mt: Math.pow(10, val('tr-mt')), d: Math.pow(10, val('tr-d')),
      cmpd: parseFloat($('tr-d2').value) || 0, alDeg: val('tr-al'), pol: pol, phi: pol === 's' ? 0 : pol === 'p' ? 90 : val('tr-phi'),
      cmp: (document.querySelector('input[name="tr-cmp"]:checked') || {}).value || 'film',
    };
  }

  function update() {
    var p = params(), L = liquid(p.liq);
    $('tr-phi').disabled = p.pol !== 'mix';
    out('tr-al-o', p.alDeg + '°'); out('tr-phi-o', p.phi + '°'); out('tr-d-o', T.lenTxt(p.d)); out('tr-mt-o', fmt(p.mt * 1000, 0) + ' nm'); $('tr-mt').disabled = p.metal === 'ideal';
    if (!L) {
      out('tr-msg', LIQ[p.liq] && LIQ[p.liq].failed ? 'The optical constants could not be loaded. Please reload the page.' : 'Loading the optical constants …');
      return;
    }
    var lo = Math.max(L.lo, Math.min(p.wlo, L.hi - 20)), hi = Math.min(L.hi, Math.max(p.whi, lo + 20));
    out('tr-range-note', 'Measured from ' + Math.ceil(L.lo) + ' to ' + Math.floor(L.hi) + ' cm⁻¹' + (lo > p.wlo + 0.5 || hi < p.whi - 0.5 ? '; the plot is limited to ' + Math.round(lo) + '–' + Math.round(hi) + ' cm⁻¹.' : '.'));
    var n = Math.min(4001, Math.ceil((hi - lo) / 0.45) + 1);
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS, AN = T.angles(p.alDeg, 0), D = 2 * p.d, d2 = p.cmpd > 0 ? p.cmpd * p.d : 0;
    var useB = p.cmp === 'beer' || p.cmp === 'both', useF = p.cmp === 'film' || p.cmp === 'both', spOn = $('tr-sp').checked;
    var xs = [], aSel = [], aS = [], aP = [], aF = [], aB = [], a2 = [], e1 = [], e2 = [], nn = [], kk = [];
    for (var i = 0; i < n; i++) {
      var nu = lo + (hi - lo) * i / (n - 1), ef = epsLiq(L, nu), em = T.epsMetal(p.metal, nu), r = T.trans(nu, AN, 1, ef, p.d, em, wS, wP, p.mt);
      xs.push(nu); aSel.push(r.A); aS.push(r.As); aP.push(r.Ap); e1.push(ef[0]); e2.push(ef[1]); nn.push(L.n(nu)); kk.push(Math.max(0, L.k(nu)));
      aB.push(T.beer(nu, AN, 1, ef, D));
      if (useF) aF.push(T.transm(nu, AN, 1, ef, D, wS, wP));
      if (d2) a2.push(T.trans(nu, AN, 1, ef, d2, em, wS, wP, p.mt).A);
    }
    var pk = T.peak(xs, aSel), pB = T.peakNear(xs, aB, pk.x), pT = useF ? T.peakNear(xs, aF, pk.x) : pB, pS = T.peak(xs, aB);
    T.stickyTop(root); T.sizeSvg($('tr-plot'), 300, 340); T.sizeSvg($('tr-plot2'), 240, 240 * 340 / 300);
    last = { x: xs, y: aSel };
    var mx = function (a) { return a.length ? Math.max.apply(null, a) : 0; }, mn = function (a) { return a.length ? Math.min.apply(null, a) : 0; };
    var hv = held && held.lo === lo && held.hi === hi ? held : null;
    var ymax = Math.max(pk.y, useB ? mx(aB) : 0, useF ? mx(aF) : 0, d2 ? mx(a2) : 0, spOn ? Math.max(mx(aS), mx(aP)) : 0, hv ? mx(hv.y) : 0);
    var ymin = Math.min(0, mn(aSel), d2 ? mn(a2) : 0);
    var series = [], legend = [], polTxt = p.pol === 's' ? 's' : p.pol === 'p' ? 'p' : 'φ ' + p.phi + '°';
    if (hv) series.push({ cls: 'c-hold', x: hv.x, y: hv.y });
    if (spOn) series.push({ cls: 'c-sp s', x: xs, y: aS }, { cls: 'c-sp p', x: xs, y: aP });
    if (useB) series.push({ cls: 'c-tr', x: xs, y: aB });
    if (useF) series.push({ cls: 'c-film', x: xs, y: aF });
    if (d2) series.push({ cls: 'c-atr2', x: xs, y: a2 });
    series.push({ cls: 'c-atr', x: xs, y: aSel });
    legend.push({ cls: 'c-atr', k: 'k-x', t: 'transflection, ' + T.lenTxt(p.d) + ' (' + polTxt + ')', w: 150 });
    if (d2) legend.push({ cls: 'c-atr2', k: 'k-x', t: 'transflection, ' + T.lenTxt(d2), w: 120 });
    if (useF) legend.push({ cls: 'c-film', k: 'k-p', t: 'transmission, real, 2' + mi('d'), w: 150 });
    if (useB) legend.push({ cls: 'c-tr', k: 'k-p', t: 'Beer, 2' + mi('d'), w: 70 });
    if (spOn) legend.push({ cls: 'c-sp s', k: 'k-s', t: 's', w: 14 }, { cls: 'c-sp p', k: 'k-s', t: 'p', w: 18 });
    if (hv) legend.push({ cls: 'c-hold', k: 'k-d', t: 'held', w: 30 });
    T.plot($('tr-plot'), { x0: hi, x1: lo, y0: ymin, y1: ymax * 1.08 || 1, xlab: NU + ' / cm⁻¹', ylab: 'Absorbance', series: series, legend: legend });

    var mode = $('tr-oc').value, P2 = $('tr-plot2'), nuS = pS.x;
    if (mode === 'thick') {
      P2.style.display = '';
      var dmax = Math.max(20, 1.25 * p.d), nd = 641, ds = [], yT = [], yF = [], yB = [];
      var ef0 = epsLiq(L, nuS), em0 = T.epsMetal(p.metal, nuS);
      for (i = 0; i < nd; i++) {
        var dd = dmax * i / (nd - 1); ds.push(dd);
        yT.push(dd > 0 ? T.trans(nuS, AN, 1, ef0, dd, em0, wS, wP, p.mt).A : 0);
        yB.push(T.beer(nuS, AN, 1, ef0, 2 * dd)); yF.push(T.transm(nuS, AN, 1, ef0, 2 * dd, wS, wP));
      }
      var cur = T.trans(nuS, AN, 1, ef0, p.d, em0, wS, wP, p.mt).A, ym2 = Math.max(mx(yT), mx(yB), mx(yF)) * 1.06 || 1;
      T.plot(P2, { x0: 0, x1: dmax, y0: Math.min(0, mn(yT)), y1: ym2, xlab: 'film thickness ' + mi('d') + ' / µm', ylab: 'Absorbance at ' + Math.round(nuS) + ' cm⁻¹',
        series: [{ cls: 'c-tr', x: ds, y: yB }, { cls: 'c-film', x: ds, y: yF }, { cls: 'c-atr', x: ds, y: yT }],
        vlines: p.d <= dmax ? [{ cls: 'live-l', x: p.d }] : [], dots: p.d <= dmax ? [{ cls: 'dot-tf', x: p.d, y: cur }] : [],
        legend: [{ cls: 'c-atr', k: 'k-x', t: 'transflection', w: 96 }, { cls: 'c-film', k: 'k-p', t: 'transmission, real, 2' + mi('d'), w: 150 }, { cls: 'c-tr', k: 'k-p', t: 'Beer, 2' + mi('d'), w: 70 }] });
    } else if (mode === 'eps') {
      P2.style.display = '';
      var lo1 = mn(e1), hi1 = mx(e1), pad = (hi1 - lo1) * 0.08 || 0.1;
      T.plot(P2, { x0: hi, x1: lo, y0: lo1 - pad, y1: hi1 + pad, xlab: NU + ' / cm⁻¹', ylab: sbp(mi('ε'), 'f', '′'),
        series: [{ cls: 'c-n', x: xs, y: e1 }], right: { y0: 0, y1: mx(e2) * 1.08 || 1, lab: sbp(mi('ε'), 'f', '″'), series: [{ cls: 'c-k', x: xs, y: e2 }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sbp(mi('ε'), 'f', '′'), w: 30 }, { cls: 'c-k', k: 'k-x', t: sbp(mi('ε'), 'f', '″'), w: 30 }] });
    } else if (mode === 'nk') {
      P2.style.display = '';
      var lo2 = mn(nn), hi2 = mx(nn), pad2 = (hi2 - lo2) * 0.08 || 0.1;
      T.plot(P2, { x0: hi, x1: lo, y0: lo2 - pad2, y1: hi2 + pad2, xlab: NU + ' / cm⁻¹', ylab: sb(mi('n'), 'f'),
        series: [{ cls: 'c-n', x: xs, y: nn }], right: { y0: 0, y1: mx(kk) * 1.08 || 1, lab: sb(mi('k'), 'f'), series: [{ cls: 'c-k', x: xs, y: kk }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sb(mi('n'), 'f'), w: 26 }, { cls: 'c-k', k: 'k-x', t: sb(mi('k'), 'f'), w: 26 }] });
    } else P2.style.display = 'none';

    out('tr-r-tf', fmt(pk.x, 1) + ' cm⁻¹');
    out('tr-r-tr', fmt(pT.x, 1) + ' cm⁻¹');
    out('tr-r-shift', (pk.x - pT.x >= 0 ? '+' : '') + fmt(pk.x - pT.x, 1) + ' cm⁻¹');
    out('tr-r-A', fmt(pk.y, Math.abs(pk.y) < 0.1 ? 4 : 3));
    var ratio = pk.y / pB.y;
    out('tr-r-ratio', isFinite(ratio) ? fmt(ratio, 2) : '—');
    var msg = 'The readouts refer to the strongest transflection band in the plotted range; its maximum is ' + fmt(ratio, 2) + ' times the Beer’s-law absorbance of the double path 2d at the same band.';
    if (Math.abs(pB.x - pS.x) > 3) msg += ' In transmission (Beer, 2d) the strongest band lies elsewhere, at ' + fmt(pS.x, 1) + ' cm⁻¹: the relative band intensities differ.';
    if (d2) { var pk2 = T.peak(xs, a2); msg += ' Dashed: a film of ' + T.lenTxt(d2) + ', strongest band at ' + fmt(pk2.x, 1) + ' cm⁻¹ with absorbance ' + fmt(pk2.y, pk2.y < 0.1 ? 4 : 3) + '.'; }
    if (mode === 'thick') msg += ' Lower plot: absorbance at ' + Math.round(nuS) + ' cm⁻¹, the strongest band of the Beer’s-law spectrum in the range.';
    out('tr-msg', msg);
    $('tr-unhold').disabled = !held;
  }

  function setRange(a, b) { $('tr-lo').value = Math.round(a); $('tr-hi').value = Math.round(b); update(); }
  root.querySelectorAll('input, select').forEach(function (e) {
    if (e.type === 'number') e.addEventListener('change', update);
    else { e.addEventListener('input', update); e.addEventListener('change', update); }
  });
  root.querySelectorAll('[data-range]').forEach(function (b) {
    b.addEventListener('click', function () { var r = b.getAttribute('data-range').split(','); setRange(+r[0], +r[1]); });
  });
  $('tr-zoom').addEventListener('click', function () {
    if (!last) return;
    var pk = T.peak(last.x, last.y), w = Math.max(40, Math.min(200, 0.1 * pk.x));
    setRange(Math.max(400, pk.x - w), Math.min(4000, pk.x + w));
  });
  $('tr-hold').addEventListener('click', function () { if (last) held = { x: last.x, y: last.y, lo: last.x[0], hi: last.x[last.x.length - 1] }; update(); });
  $('tr-unhold').addEventListener('click', function () { held = null; update(); });
  T.presets(root, update);
  update();
  var lastW = root.clientWidth;
  if (window.ResizeObserver) new ResizeObserver(function () { var w = root.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w; requestAnimationFrame(update); }).observe(root);
})();
