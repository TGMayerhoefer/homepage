// Interactive transmission (cuvette) simulator (transmission-simulator.html) and transmission spectra of real liquids
// (transmission-liquids.html, root with data-nk). Needs trcore.js (TRC), tmwin.js, tmcore.js (TMC).
// Liquid (one Lorentz oscillator, or measured optical constants: PNNL, Myers et al. 2018, PCHIP as on the ATR liquids page)
// of thickness d between two thick windows, in air; exact optics, several backgrounds.
(function () {
  var root = document.querySelector('[data-tmsim]'), T = window.TRC, M = window.TMC;
  if (!root || !T || !M) return;
  function $(id) { return document.getElementById(id); }
  function val(id) { return parseFloat($(id).value); }
  function out(id, t) { var e = $(id); if (e) e.textContent = t; }
  function radio(n, def) { return (document.querySelector('input[name="' + n + '"]:checked') || {}).value || def; }
  var fmt = T.fmt, mi = T.mi, sbp = T.sbp, sb = T.sb, NU = mi('ν̃');
  var BG = ['open', 'empty', 'win1', 'win2', 'k0'], BCLS = { open: 'c-b1', empty: 'c-b2', win1: 'c-b3', win2: 'c-b4', k0: 'c-b5' };
  var BSHORT = { open: 'open beam', empty: 'empty cuvette', win1: 'one window', win2: 'two windows', k0: 'k = 0' };
  var held = null, last = null, LQ = root.hasAttribute('data-nk'), autoD = LQ;   // liquids: the page opens with A = 1 as well

  // ---------- tabulated optical constants of real liquids (same files and interpolation as atrliq.js / trliq.js)
  function Pchip(x, y) {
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

  function params() {
    var pol = radio('tm-pol', 'mix');
    return {
      win: $('tm-win').value, Dw: val('tm-Dw'), d: Math.pow(10, val('tm-d')), alDeg: val('tm-al'), sig: val('tm-sig'), pol: pol,
      phi: pol === 's' ? 0 : pol === 'p' ? 90 : val('tm-phi'), inc: $('tm-inc').checked,
      S: LQ ? 0 : val('tm-S'), nu0: LQ ? 0 : val('tm-nu0'), g: LQ ? 0 : val('tm-g'), einf: LQ ? 0 : val('tm-einf'),
      liq: LQ ? $('tm-liq').value : null, wlo: LQ ? val('tm-lo') : 0, whi: LQ ? val('tm-hi') : 0,
      bg: radio('tm-bg', 'k0'), beer: $('tm-beer').checked, range: $('tm-range') ? $('tm-range').value : 'wide',
    };
  }
  // split a curve at non-finite values (opaque window), so that no line is drawn across the gap
  function segs(cls, xs, ys) {
    var r = [], cx = [], cy = [];
    for (var i = 0; i < xs.length; i++) {
      if (isFinite(ys[i])) { cx.push(xs[i]); cy.push(ys[i]); }
      else if (cx.length) { r.push({ cls: cls, x: cx, y: cy }); cx = []; cy = []; }
    }
    if (cx.length) r.push({ cls: cls, x: cx, y: cy });
    return r;
  }
  function finite(a) { return a.filter(function (v) { return isFinite(v); }); }
  function mx(a) { a = finite(a); return a.length ? Math.max.apply(null, a) : 0; }
  function mn(a) { a = finite(a); return a.length ? Math.min.apply(null, a) : 0; }
  function peakIn(xs, ys, a, b) {
    var j = -1;
    for (var i = 0; i < xs.length; i++) if (xs[i] >= a && xs[i] <= b && isFinite(ys[i]) && (j < 0 || ys[i] > ys[j])) j = i;
    if (j < 0) return { x: NaN, y: NaN };
    if (j > 0 && j < ys.length - 1 && isFinite(ys[j - 1]) && isFinite(ys[j + 1])) {
      var den = ys[j - 1] - 2 * ys[j] + ys[j + 1];
      if (den < 0) { var dx = 0.5 * (ys[j - 1] - ys[j + 1]) / den; return { x: xs[j] + dx * (xs[1] - xs[0]), y: ys[j] - 0.25 * (ys[j - 1] - ys[j + 1]) * dx }; }
    }
    return { x: xs[j], y: ys[j] };
  }

  function update() {
    var p = params();
    $('tm-phi').disabled = p.pol !== 'mix';
    out('tm-al-o', p.alDeg + '°'); out('tm-sig-o', p.sig === 0 ? '0°' : fmt(p.sig, 1) + '°'); out('tm-phi-o', p.phi + '°');
    out('tm-d-o', T.lenTxt(p.d)); out('tm-Dw-o', fmt(p.Dw, 1) + ' mm');
    var L = null, epsF, lo = 400, hi = 4000, nuLO = 0, bm = 0, nHi;
    if (LQ) {
      L = liquid(p.liq);
      if (!L) { out('tm-msg', LIQ[p.liq] && LIQ[p.liq].failed ? 'The optical constants could not be loaded. Please reload the page.' : 'Loading the optical constants …'); return; }
      var a0 = isFinite(p.wlo) ? p.wlo : 400, b0 = isFinite(p.whi) ? p.whi : 4000;
      lo = Math.max(L.lo, Math.min(Math.min(a0, b0), L.hi - 20)); hi = Math.min(L.hi, Math.max(Math.max(a0, b0), lo + 20));
      out('tm-range-note', 'Measured from ' + Math.ceil(L.lo) + ' to ' + Math.floor(L.hi) + ' cm⁻¹' + (lo > Math.min(a0, b0) + 0.5 || hi < Math.max(a0, b0) - 0.5 ? '; the plot is limited to ' + Math.round(lo) + '–' + Math.round(hi) + ' cm⁻¹.' : '.'));
      epsF = function (nu) { var n = L.n(nu), k = Math.max(0, L.k(nu)); return [n * n - k * k, 2 * n * k]; };
      nHi = L.n(hi);
    } else {
      out('tm-S-o', String(p.S)); out('tm-nu0-o', String(p.nu0)); out('tm-g-o', String(p.g)); out('tm-einf-o', fmt(p.einf, 2));
      nuLO = Math.sqrt(p.nu0 * p.nu0 + p.S * p.S / p.einf); bm = Math.max(8 * p.g, 0.06 * p.nu0, 40);
      if (p.range === 'band') { var hw = Math.max(100, 4 * p.g); lo = Math.max(400, p.nu0 - hw); hi = Math.min(4000, nuLO + hw); }
      epsF = function (nu) { return T.epsL(nu, p); };
      nHi = Math.sqrt(p.einf);
    }
    var step = M.gridStep(Math.max(nHi, 1) * p.d), pad = 0;
    if (LQ) step = Math.min(step, 0.9);   // resolve the measured bands
    step = Math.min(step, Math.max(0.05, (hi - lo) / 1500));   // narrow ranges: smooth band shape
    var n = Math.min(9001, Math.ceil((hi - lo + 2 * pad) / step) + 1), x0 = lo - pad, h = (hi - lo + 2 * pad) / (n - 1);
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS, AN = T.angles(p.alDeg, p.sig);
    var kinds = p.bg === 'all' ? BG : [p.bg], xs = [], Ts = [], Tw = [], TB = {}, AB = [], e1 = [], e2 = [], nn = [], kk = [];
    kinds.forEach(function (k) { TB[k] = []; });
    for (var i = 0; i < n; i++) {
      var nu = x0 + h * i, el = epsF(nu), o = { win: p.win, Dw: p.Dw, liq: el, d: p.d, inc: p.inc }, nk = T.csqrt(el);
      xs.push(nu); Ts.push(M.Tset('cell', o, nu, AN, wS, wP)); Tw.push(M.Tset('win2', o, nu, AN, wS, wP));
      kinds.forEach(function (k) { TB[k].push(k === 'win2' ? Tw[i] : M.Tset(k, o, nu, AN, wS, wP)); });
      AB.push(M.ABeer(nu, AN, el, p.d)); e1.push(el[0]); e2.push(el[1]); nn.push(nk[0]); kk.push(nk[1]);
    }
    // crop the padding
    var i0 = 0, i1 = n - 1; while (xs[i0] < lo - 1e-9) i0++; while (xs[i1] > hi + 1e-9) i1--;
    function crop(a) { return a.slice(i0, i1 + 1); }
    xs = crop(xs); Ts = crop(Ts); Tw = crop(Tw); AB = crop(AB); e1 = crop(e1); e2 = crop(e2); nn = crop(nn); kk = crop(kk);
    kinds.forEach(function (k) { TB[k] = crop(TB[k]); });
    var opaque = Tw.map(function (t) { return t < 2e-3; }), A = {};
    kinds.forEach(function (k) { A[k] = Ts.map(function (t, j) { return opaque[j] || !(t > 0) || !(TB[k][j] > 0) ? NaN : -Math.log10(t / TB[k][j]); }); });
    var sel = p.bg === 'all' ? 'k0' : p.bg, Asel = A[sel], ABm = AB.map(function (v, j) { return opaque[j] ? NaN : v; });
    var bands = [], b0 = null;
    opaque.forEach(function (o2, j) { if (o2 && b0 === null) b0 = xs[j]; if ((!o2 || j === xs.length - 1) && b0 !== null) { bands.push([b0, xs[j]]); b0 = null; } });

    // reference band: the oscillator (simulator) or the strongest Beer's-law band in the range (real liquids)
    var pS = LQ ? peakIn(xs, ABm, lo, hi) : null, nuR = LQ ? pS.x : p.nu0;
    // real liquids: after choosing a liquid, set d so that its strongest Beer's-law band in the range reaches A = 1
    if (LQ && autoD && isFinite(pS.y) && pS.y > 0) {
      autoD = false;
      var dl = $('tm-d'), lg = Math.log10(p.d / pS.y), mn0 = parseFloat(dl.min), mx0 = parseFloat(dl.max);
      lg = Math.min(mx0, Math.max(mn0, lg));
      if (Math.abs(lg - val('tm-d')) > 1e-3) { dl.value = lg.toFixed(3); update(); return; }
    }
    T.stickyTop(root); T.sizeSvg($('tm-plot'), 300, 340); T.sizeSvg($('tm-plot2'), 240, 240 * 340 / 300);
    last = { x: xs, y: Asel, lo: lo, hi: hi };
    var hv = held && held.lo === lo && held.hi === hi ? held : null;
    var series = [], legend = [], polTxt = p.pol === 's' ? 's' : p.pol === 'p' ? 'p' : 'φ ' + p.phi + '°';
    if (hv) series = series.concat(segs('c-hold', hv.x, hv.y));
    if (p.beer) series = series.concat(segs('c-tr', xs, ABm));
    var ys = [p.beer ? mx(ABm) : 0, hv ? mx(hv.y) : 0], yl = [0, hv ? mn(hv.y) : 0];
    kinds.forEach(function (k) { series = series.concat(segs(p.bg === 'all' ? BCLS[k] : 'c-atr', xs, A[k])); ys.push(mx(A[k])); yl.push(mn(A[k])); });
    if (p.bg === 'all') kinds.forEach(function (k) { legend.push({ cls: BCLS[k], k: 'k-x', t: BSHORT[k], w: 60 }); });
    else legend.push({ cls: 'c-atr', k: 'k-x', t: 'background: ' + M.KINDS[p.bg] + ' (' + polTxt + ')', w: 200 });
    if (p.beer) legend.push({ cls: 'c-tr', k: 'k-p', t: 'Beer, ' + mi('d'), w: 60 });
    if (hv) legend.push({ cls: 'c-hold', k: 'k-d', t: 'held', w: 30 });
    var yMax = Math.max.apply(null, ys), yMin = Math.min.apply(null, yl), span = (yMax - yMin) || 1;
    T.plot($('tm-plot'), { x0: hi, x1: lo, y0: yMin - 0.04 * span, y1: yMax + 0.08 * span, xlab: NU + ' / cm⁻¹', ylab: 'Absorbance', series: series, legend: legend, bands: bands,
      vline: !LQ && p.nu0 >= lo && p.nu0 <= hi ? p.nu0 : null });

    // lower plot
    var mode = $('tm-oc').value, P2 = $('tm-plot2');
    P2.style.display = mode === 'off' ? 'none' : '';
    if (mode === 'diff') {
      var s2 = [], lg2 = [], ya = [], yb = [];
      kinds.forEach(function (k) {
        var dd = A[k].map(function (v, j) { return 1000 * (v - ABm[j]); });   // in units of 10^-3
        s2 = s2.concat(segs(p.bg === 'all' ? BCLS[k] : 'c-atr', xs, dd)); ya.push(mx(dd)); yb.push(mn(dd));
      });
      var a2 = Math.max.apply(null, ya.concat([0])), b2 = Math.min.apply(null, yb.concat([0])), sp2 = (a2 - b2) || 0.01;
      T.plot(P2, { x0: hi, x1: lo, y0: b2 - 0.06 * sp2, y1: a2 + 0.1 * sp2, xlab: NU + ' / cm⁻¹', ylab: '(' + mi('A') + ' − Beer) / 10⁻³', series: [{ cls: 'c-zero', x: [lo, hi], y: [0, 0] }].concat(s2), bands: bands,
        legend: [{ cls: p.bg === 'all' ? 'c-b5' : 'c-atr', k: 'k-x', t: 'real − Beer: baseline, fringes and band distortion', w: 300 }] });
    } else if (mode === 'T') {
      var s3 = segs('c-atr', xs, Ts), lg3 = [{ cls: 'c-atr', k: 'k-x', t: 'filled cuvette', w: 90 }];
      kinds.forEach(function (k) { if (k !== 'open') { s3 = s3.concat(segs(p.bg === 'all' ? BCLS[k] : 'c-film', xs, TB[k])); if (p.bg !== 'all') lg3.push({ cls: 'c-film', k: 'k-p', t: M.KINDS[k], w: 120 }); } });
      if (p.bg === 'all') lg3.push({ cls: 'c-b2', k: 'k-p', t: 'backgrounds (colours as above)', w: 200 });
      T.plot(P2, { x0: hi, x1: lo, y0: 0, y1: 1.02, xlab: NU + ' / cm⁻¹', ylab: 'Transmittance', series: s3, legend: lg3, bands: bands });
    } else if (mode === 'thick') {
      var dmax = Math.max(50, 1.25 * p.d), nd = 501, ds = [], yA = [], yB = [], ef0 = epsF(nuR);
      var AN0 = AN, o0 = { win: p.win, Dw: p.Dw, liq: ef0, d: 0, inc: p.inc };
      for (i = 0; i < nd; i++) {
        var dd2 = dmax * i / (nd - 1); ds.push(dd2); o0.d = dd2;
        yA.push(-Math.log10(M.Tset('cell', o0, nuR, AN0, wS, wP) / M.Tset(sel, o0, nuR, AN0, wS, wP)));
        yB.push(M.ABeer(nuR, AN0, ef0, dd2));
      }
      o0.d = p.d;
      var cur = -Math.log10(M.Tset('cell', o0, nuR, AN0, wS, wP) / M.Tset(sel, o0, nuR, AN0, wS, wP));
      T.plot(P2, { x0: 0, x1: dmax, y0: Math.min(0, mn(yA)), y1: Math.max(mx(yA), mx(yB)) * 1.06 || 1, xlab: 'layer thickness ' + mi('d') + ' / µm', ylab: LQ ? 'Absorbance at ' + Math.round(nuR) + ' cm⁻¹' : 'Absorbance at ' + sb(NU, '0'),
        series: [{ cls: 'c-tr', x: ds, y: yB }, { cls: 'c-atr', x: ds, y: yA }],
        vlines: p.d <= dmax ? [{ cls: 'live-l', x: p.d }] : [], dots: p.d <= dmax ? [{ cls: 'dot-tf', x: p.d, y: cur }] : [],
        legend: [{ cls: 'c-atr', k: 'k-x', t: 'cuvette, background: ' + M.KINDS[sel] + ' ', w: 260 }, { cls: 'c-tr', k: 'k-p', t: 'Beer', w: 40 }] });
    } else if (mode === 'eps') {
      var l1 = mn(e1), h1 = mx(e1), pd = (h1 - l1) * 0.08 || 0.1;
      T.plot(P2, { x0: hi, x1: lo, y0: l1 - pd, y1: h1 + pd, xlab: NU + ' / cm⁻¹', ylab: sbp(mi('ε'), 'L', '′'), series: [{ cls: 'c-n', x: xs, y: e1 }],
        right: { y0: 0, y1: mx(e2) * 1.08 || 1, lab: sbp(mi('ε'), 'L', '″'), series: [{ cls: 'c-k', x: xs, y: e2 }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sbp(mi('ε'), 'L', '′'), w: 30 }, { cls: 'c-k', k: 'k-x', t: sbp(mi('ε'), 'L', '″'), w: 30 }] });
    } else if (mode === 'nk') {
      var l2 = mn(nn), h2 = mx(nn), pd2 = (h2 - l2) * 0.08 || 0.1;
      T.plot(P2, { x0: hi, x1: lo, y0: l2 - pd2, y1: h2 + pd2, xlab: NU + ' / cm⁻¹', ylab: sb(mi('n'), 'L'), series: [{ cls: 'c-n', x: xs, y: nn }],
        right: { y0: 0, y1: mx(kk) * 1.08 || 1, lab: sb(mi('k'), 'L'), series: [{ cls: 'c-k', x: xs, y: kk }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sb(mi('n'), 'L'), w: 26 }, { cls: 'c-k', k: 'k-x', t: sb(mi('k'), 'L'), w: 26 }] });
    }

    // readouts (for the selected background; with "all": the liquid with k = 0)
    var pk = LQ ? (isFinite(pS.x) ? T.peakNear(xs, Asel.map(function (v) { return isFinite(v) ? v : -1e9; }), pS.x) : pS) : peakIn(xs, Asel, p.nu0 - bm, nuLO + bm), pB = isFinite(pk.x) ? T.peakNear(xs, AB, pk.x) : { x: NaN, y: NaN };
    var base = [], bthr = (!LQ && p.range === 'band') ? 0.012 : 0.003;
    for (i = 0; i < xs.length; i++) if (!opaque[i] && AB[i] < bthr * mx(AB) + 1e-4) base.push(bthr > 0.003 ? Asel[i] - AB[i] : Asel[i]);   // band range: subtract the Beer wing of the band
    var bl = base.length ? mn(base) : NaN, bh = base.length ? mx(base) : NaN, nInf = nHi;
    out('tm-r-pk', isFinite(pk.x) ? fmt(pk.x, 1) + ' cm⁻¹' : '—');
    out('tm-r-A', isFinite(pk.y) ? fmt(pk.y, 3) : '—');
    out('tm-r-beer', isFinite(pB.y) ? fmt(pB.y, 3) : '—');
    out('tm-r-ratio', isFinite(pk.y / pB.y) ? fmt(pk.y / pB.y, 3) : '—');
    out('tm-r-base', base.length ? fmt(bl, 3) + ' to ' + fmt(bh, 3) : '—');
    out('tm-r-fr', fmt(1e4 / (2 * nHi * p.d), 0) + ' / ' + fmt(1e4 / (2 * p.d), 0) + ' cm⁻¹');
    var o1 = { win: p.win, Dw: p.Dw, liq: epsF(nuR), d: p.d }, tw0 = isFinite(nuR) ? M.Tset('win2', o1, nuR, T.angles(p.alDeg, 0), wS, wP) : NaN;
    out('tm-r-tw', isFinite(tw0) ? fmt(tw0, 3) : '—');

    var msg = { open: 'With the open beam as background, the absorbance contains everything the cuvette does to the light besides absorption in the liquid: reflection at the outer window surfaces, absorption in the windows and the interference fringes of the liquid layer. The baseline lies well above zero.',
      empty: 'The empty cuvette has an air gap with strong fringes of its own, and the inner window surfaces reflect much more against air than against the liquid. Filling the cuvette lowers these reflection losses, so the baseline can drop below zero, and the fringes of the empty cell appear upside down in the absorbance.',
      win1: 'One window as background removes its absorption only partly: the cuvette has two windows. The second window’s reflection and absorption, the liquid’s fringes and the difference in reflection at the inner surfaces stay in the spectrum.',
      win2: 'Both windows without a gap account for the window absorption and the outer surfaces, but not for the inner interfaces and the fringes of the liquid layer.',
      k0: 'The same liquid with k = 0 is the reference that only theory can provide: it has the same reflections and the same fringes away from the band. What remains is the effect of absorption on the fringes and on the reflection at the inner window surfaces inside the band.',
      all: 'All five backgrounds at once: the same measured sample spectrum, divided by five different references. Note how far apart the baselines are.' }[p.bg];
    if (LQ && isFinite(pS.x)) msg += ' Readouts: the strongest band of the Beer’s-law spectrum in the range, at ' + fmt(pS.x, 1) + ' cm⁻¹.';
    if (isFinite(pk.y / pB.y)) msg += ' The band maximum (background: ' + M.KINDS[sel] + ') is ' + fmt(pk.y / pB.y, 2) + ' times the Beer’s-law value.';
    if (p.inc) msg += ' The liquid layer is treated as incoherent: no fringes, only the intensities of the multiple reflections add up.';
    if (bands.length) msg += ' Shaded: the windows absorb practically all the light there (below 0.2 % transmission), no spectrum can be measured.';
    out('tm-msg', msg);
    $('tm-unhold').disabled = !held;
  }

  if (LQ) ['input', 'change'].forEach(function (ev) { $('tm-liq').addEventListener(ev, function () { autoD = true; }); });
  root.querySelectorAll('input, select').forEach(function (e) { if (e.type === 'number') e.addEventListener('change', update); else { e.addEventListener('input', update); e.addEventListener('change', update); } });
  root.querySelectorAll('[data-range]').forEach(function (b) {
    b.addEventListener('click', function () { var r = b.getAttribute('data-range').split(','); $('tm-lo').value = r[0]; $('tm-hi').value = r[1]; update(); });
  });
  $('tm-hold').addEventListener('click', function () { held = last; update(); });
  $('tm-unhold').addEventListener('click', function () { held = null; update(); });
  T.presets(root, update);
  update();
  var lastW = root.clientWidth;
  if (window.ResizeObserver) new ResizeObserver(function () { var w = root.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w; requestAnimationFrame(update); }).observe(root);
})();
