// Interactive transflection simulator (transflection-simulator.html). Needs assets/trcore.js (window.TRC).
// Sample film (one Lorentz oscillator) of thickness d on a metal mirror, in air; exact Airy / Fresnel optics.
(function () {
  var root = document.querySelector('[data-trsim]'), T = window.TRC;
  if (!root || !T) return;
  function $(id) { return document.getElementById(id); }
  function val(id) { return parseFloat($(id).value); }
  function out(id, t) { var e = $(id); if (e) e.textContent = t; }
  var fmt = T.fmt, mi = T.mi, sbp = T.sbp, sb = T.sb, NU = mi('ν̃');
  var held = null, last = null;

  function params() {
    var pol = (document.querySelector('input[name="tr-pol"]:checked') || {}).value || 'mix';
    return {
      metal: $('tr-metal').value, mt: Math.pow(10, val('tr-mt')), alDeg: val('tr-al'), sig: val('tr-sig'), pol: pol,
      phi: pol === 's' ? 0 : pol === 'p' ? 90 : val('tr-phi'), d: Math.pow(10, val('tr-d')),
      S: val('tr-S'), nu0: val('tr-nu0'), g: val('tr-g'), einf: val('tr-einf'),
      cmp: (document.querySelector('input[name="tr-cmp"]:checked') || {}).value || 'film', wide: $('tr-wide').checked,
    };
  }

  function update() {
    var p = params();
    $('tr-phi').disabled = p.pol !== 'mix';
    out('tr-al-o', p.alDeg + '°'); out('tr-sig-o', p.sig === 0 ? '0°' : fmt(p.sig, 1) + '°'); out('tr-phi-o', p.phi + '°');
    out('tr-d-o', T.lenTxt(p.d)); out('tr-mt-o', fmt(p.mt * 1000, 0) + ' nm'); $('tr-mt').disabled = p.metal === 'ideal'; out('tr-S-o', String(p.S)); out('tr-nu0-o', String(p.nu0)); out('tr-g-o', String(p.g)); out('tr-einf-o', fmt(p.einf, 2));

    var nuLO = Math.sqrt(p.nu0 * p.nu0 + p.S * p.S / p.einf), m = Math.max(8 * p.g, 0.06 * p.nu0, 40);
    var lo = Math.max(300, p.nu0 - m), hi = nuLO + m, n = 701;
    if (p.wide) { lo = Math.max(300, Math.min(400, lo)); hi = Math.max(4000, hi); n = 2401; }
    var cs = Math.cos(p.phi * Math.PI / 180), wS = cs * cs, wP = 1 - wS, AN = T.angles(p.alDeg, p.sig), D = 2 * p.d;
    var useB = p.cmp === 'beer' || p.cmp === 'both', useF = p.cmp === 'film' || p.cmp === 'both', spOn = $('tr-sp').checked;
    var xs = [], aSel = [], aS = [], aP = [], aF = [], aB = [], e1 = [], e2 = [], nn = [], kk = [];
    for (var i = 0; i < n; i++) {
      var nu = lo + (hi - lo) * i / (n - 1), ef = T.epsL(nu, p), em = T.epsMetal(p.metal, nu), nk = T.csqrt(ef);
      var r = T.trans(nu, AN, 1, ef, p.d, em, wS, wP, p.mt);
      xs.push(nu); aSel.push(r.A); aS.push(r.As); aP.push(r.Ap); e1.push(ef[0]); e2.push(ef[1]); nn.push(nk[0]); kk.push(nk[1]);
      aB.push(T.beer(nu, AN, 1, ef, D));
      if (useF) aF.push(T.transm(nu, AN, 1, ef, D, wS, wP));
    }
    var pk = T.peak(xs, aSel), pB = T.peakNear(xs, aB, pk.x), pT = useF ? T.peakNear(xs, aF, pk.x) : pB;
    T.stickyTop(root); T.sizeSvg($('tr-plot'), 300, 340); T.sizeSvg($('tr-plot2'), 240, 240 * 340 / 300);
    last = { x: xs, y: aSel };
    var mx = function (a) { return a.length ? Math.max.apply(null, a) : 0; }, mn = function (a) { return Math.min.apply(null, a); };
    var ymax = Math.max(pk.y, useB ? mx(aB) : 0, useF ? mx(aF) : 0, spOn ? Math.max(mx(aS), mx(aP)) : 0, held ? mx(held.y) : 0);
    var ymin = Math.min(0, mn(aSel), spOn ? Math.min(mn(aS), mn(aP)) : 0);
    var series = [], legend = [], polTxt = p.pol === 's' ? 's' : p.pol === 'p' ? 'p' : 'φ ' + p.phi + '°';
    if (held) series.push({ cls: 'c-hold', x: held.x, y: held.y });
    if (spOn) series.push({ cls: 'c-sp s', x: xs, y: aS }, { cls: 'c-sp p', x: xs, y: aP });
    if (useB) series.push({ cls: 'c-tr', x: xs, y: aB });
    if (useF) series.push({ cls: 'c-film', x: xs, y: aF });
    series.push({ cls: 'c-atr', x: xs, y: aSel });
    legend.push({ cls: 'c-atr', k: 'k-x', t: 'transflection, ' + T.lenTxt(p.d) + ' (' + polTxt + ')', w: 150 });
    if (useF) legend.push({ cls: 'c-film', k: 'k-p', t: 'transmission, real, 2' + mi('d'), w: 150 });
    if (useB) legend.push({ cls: 'c-tr', k: 'k-p', t: 'Beer, 2' + mi('d'), w: 70 });
    if (spOn) legend.push({ cls: 'c-sp s', k: 'k-s', t: 's', w: 14 }, { cls: 'c-sp p', k: 'k-s', t: 'p', w: 18 });
    if (held) legend.push({ cls: 'c-hold', k: 'k-d', t: 'held', w: 30 });
    T.plot($('tr-plot'), { x0: hi, x1: lo, y0: ymin, y1: ymax * 1.08 || 1, xlab: NU + ' / cm⁻¹', ylab: 'Absorbance', series: series, legend: legend, vline: p.nu0 });

    // lower plot
    var mode = $('tr-oc').value, P2 = $('tr-plot2'), thk = null;
    if (mode === 'thick') {
      P2.style.display = '';
      var dmax = Math.max(20, 1.25 * p.d), nd = 641, ds = [], yT = [], yF = [], yB = [];
      var ef0 = T.epsL(p.nu0, p), em0 = T.epsMetal(p.metal, p.nu0);
      for (i = 0; i < nd; i++) {
        var dd = dmax * i / (nd - 1); ds.push(dd);
        yT.push(dd > 0 ? T.trans(p.nu0, AN, 1, ef0, dd, em0, wS, wP, p.mt).A : 0);
        yB.push(T.beer(p.nu0, AN, 1, ef0, 2 * dd));
        yF.push(T.transm(p.nu0, AN, 1, ef0, 2 * dd, wS, wP));
      }
      var cur = T.trans(p.nu0, AN, 1, ef0, p.d, em0, wS, wP, p.mt).A;
      thk = { cur: cur, beer: T.beer(p.nu0, AN, 1, ef0, D) };
      var ym2 = Math.max(mx(yT), mx(yB), mx(yF)) * 1.06 || 1;
      T.plot(P2, { x0: 0, x1: dmax, y0: Math.min(0, mn(yT)), y1: ym2, xlab: 'film thickness ' + mi('d') + ' / µm', ylab: 'Absorbance at ' + sb(NU, '0'),
        series: [{ cls: 'c-tr', x: ds, y: yB }, { cls: 'c-film', x: ds, y: yF }, { cls: 'c-atr', x: ds, y: yT }],
        vlines: p.d <= dmax ? [{ cls: 'live-l', x: p.d }] : [], dots: p.d <= dmax ? [{ cls: 'dot-tf', x: p.d, y: cur }] : [],
        legend: [{ cls: 'c-atr', k: 'k-x', t: 'transflection', w: 96 }, { cls: 'c-film', k: 'k-p', t: 'transmission, real, 2' + mi('d'), w: 150 }, { cls: 'c-tr', k: 'k-p', t: 'Beer, 2' + mi('d'), w: 70 }] });
    } else if (mode === 'eps') {
      P2.style.display = '';
      var lo1 = mn(e1), hi1 = mx(e1), pad = (hi1 - lo1) * 0.08 || 0.1;
      T.plot(P2, { x0: hi, x1: lo, y0: lo1 - pad, y1: hi1 + pad, xlab: NU + ' / cm⁻¹', ylab: sbp(mi('ε'), 'f', '′'), vline: p.nu0,
        series: [{ cls: 'c-n', x: xs, y: e1 }],
        right: { y0: 0, y1: mx(e2) * 1.08 || 1, lab: sbp(mi('ε'), 'f', '″'), series: [{ cls: 'c-k', x: xs, y: e2 }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sbp(mi('ε'), 'f', '′'), w: 30 }, { cls: 'c-k', k: 'k-x', t: sbp(mi('ε'), 'f', '″'), w: 30 }] });
    } else if (mode === 'nk') {
      P2.style.display = '';
      var lo2 = mn(nn), hi2 = mx(nn), pad2 = (hi2 - lo2) * 0.08 || 0.1;
      T.plot(P2, { x0: hi, x1: lo, y0: lo2 - pad2, y1: hi2 + pad2, xlab: NU + ' / cm⁻¹', ylab: sb(mi('n'), 'f'), vline: p.nu0,
        series: [{ cls: 'c-n', x: xs, y: nn }],
        right: { y0: 0, y1: mx(kk) * 1.08 || 1, lab: sb(mi('k'), 'f'), series: [{ cls: 'c-k', x: xs, y: kk }] },
        legend: [{ cls: 'c-n', k: 'k-p', t: sb(mi('n'), 'f'), w: 26 }, { cls: 'c-k', k: 'k-x', t: sb(mi('k'), 'f'), w: 26 }] });
    } else P2.style.display = 'none';

    // readouts
    out('tr-r-tf', fmt(pk.x, 1) + ' cm⁻¹');
    out('tr-r-tr', fmt(pT.x, 1) + ' cm⁻¹');
    out('tr-r-shift', (pk.x - pT.x >= 0 ? '+' : '') + fmt(pk.x - pT.x, 1) + ' cm⁻¹');
    out('tr-r-A', fmt(pk.y, Math.abs(pk.y) < 0.1 ? 4 : 3));
    var ratio = pk.y / pB.y;
    out('tr-r-ratio', isFinite(ratio) ? fmt(ratio, 2) : '—');
    var th0 = p.alDeg * Math.PI / 180, qinf = Math.sqrt(p.einf - Math.pow(Math.sin(th0), 2)), dq = 1e4 / p.nu0 / (4 * qinf);
    out('tr-r-qw', T.lenTxt(dq));
    var em = T.epsMetal(p.metal, p.nu0), Rb = wS * T.RBare('s', p.nu0, th0, 1, em, p.mt) + wP * T.RBare('p', p.nu0, th0, 1, em, p.mt);
    out('tr-r-Rm', fmt(Rb, 4));

    var cmpTxt = ratio < 0.8 ? 'weaker than' : ratio > 1.25 ? 'stronger than' : 'close to what';
    var msg = 'The film is ' + T.lenTxt(p.d) + ' thick, the light passes it twice. The transflection band maximum is ' + fmt(ratio, 2) + ' times the Beer’s-law absorbance of the double path 2d, ' + cmpTxt + ' Beer’s law predicts. ';
    var pObl = p.alDeg >= 50 && p.pol !== 's';
    if (p.d < 0.5 * dq && pObl) msg += 'The film is much thinner than a quarter wavelength (' + T.lenTxt(dq) + '), but at this oblique angle p-polarized light keeps a strong field component normal to the metal right at its surface, and the thin film absorbs through that component (the surface selection rule of reflection–absorption spectroscopy).';
    else if (p.d < 0.5 * dq) msg += 'The film is much thinner than a quarter wavelength in the film (' + T.lenTxt(dq) + '): it sits close to the metal, where the incoming and reflected waves almost cancel.';
    else if (p.d < 1.5 * dq) msg += 'The film is about a quarter wavelength thick (' + T.lenTxt(dq) + ' at ' + p.nu0 + ' cm⁻¹): its upper part reaches the first maximum of the standing wave.';
    else msg += 'In a film this thick, the standing wave has several maxima and minima across it; whether the band is stronger or weaker than Beer’s law predicts changes with every fraction of a micrometre.';
    if (p.metal === 'ideal') msg += ' On an ideal mirror, a film that does not absorb reflects everything: without absorption, transflection shows no interference fringes at all.';
    out('tr-msg', msg);
    $('tr-unhold').disabled = !held;
  }

  root.querySelectorAll('input, select').forEach(function (e) { e.addEventListener('input', update); e.addEventListener('change', update); });
  $('tr-hold').addEventListener('click', function () { held = last; update(); });
  $('tr-unhold').addEventListener('click', function () { held = null; update(); });
  T.presets(root, update);
  update();
  var lastW = root.clientWidth;
  if (window.ResizeObserver) new ResizeObserver(function () { var w = root.clientWidth; if (Math.abs(w - lastW) < 2) return; lastW = w; requestAnimationFrame(update); }).observe(root);
})();
