// Beyond Absorbance, Perspective 06: interactive two-eigenwave explorer (no library).
// Normal incidence from vacuum on a crystal with orthogonal linear eigenpolarizations x and y,
// n̂1 = n1 + iκ1 (x), n̂2 = n2 + iκ2 (y), at 1000 cm⁻¹ (λ = 10 µm). Exact: Fresnel t_j = 2/(1+n̂_j),
// fields c_j exp(i k0 n̂_j z), modal fluxes ½|c_j|² n_j exp(−α_j z), α_j = 4πν̃κ_j.
(function () {
  "use strict";
  // movies play by themselves while they are on screen (muted, looped), and pause when scrolled away
  const vids = document.querySelectorAll("video[data-autoplay]");
  if (vids.length) {
    const go = (v) => { v.preload = "auto"; const p = v.play(); if (p && p.catch) p.catch(() => {}); };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) go(e.target); else e.target.pause(); }), { threshold: 0.25 });
      vids.forEach((v) => io.observe(v));
    } else vids.forEach(go);
  }
})();
(function () {
  "use strict";
  const root = document.querySelector("[data-p06]");
  if (!root) return;
  const K0 = 2 * Math.PI / 10, ZMAX = 120, W = 680;
  const $ = (id) => document.getElementById(id);
  const ns = "http://www.w3.org/2000/svg";
  const C1 = "#ff6b3d", C2 = "#5cc8ff", CT = "#f4e04d", MUT = "#8e98a8", RULE = "#253041", INK = "#e7eaf0";
  const ids = ["phi", "k1", "k2", "dn", "z"];
  const el = {}; ids.forEach((k) => { el[k] = $("p06-" + k); el[k + "o"] = $("p06-" + k + "-o"); });
  const ideal = $("p06-ideal");
  function cdiv(ar, ai, br, bi) { const d = br * br + bi * bi; return [(ar * br + ai * bi) / d, (ai * br - ar * bi) / d]; }
  function model() {
    const phi = +el.phi.value * Math.PI / 180, n1 = 1.6, n2 = 1.6 + (+el.dn.value), k1 = +el.k1.value, k2 = +el.k2.value;
    let c1 = [Math.cos(phi), 0], c2 = [Math.sin(phi), 0];
    if (!ideal.checked) {
      const t1 = cdiv(2, 0, 1 + n1, k1), t2 = cdiv(2, 0, 1 + n2, k2);
      c1 = [c1[0] * t1[0], c1[0] * t1[1]]; c2 = [c2[0] * t2[0], c2[0] * t2[1]];
    }
    const a1 = 2 * K0 * k1, a2 = 2 * K0 * k2;
    const s1 = 0.5 * (c1[0] ** 2 + c1[1] ** 2) * n1, s2 = 0.5 * (c2[0] ** 2 + c2[1] ** 2) * n2;
    return { n1, n2, k1, k2, a1, a2, s1, s2, c1, c2, S0: s1 + s2 };
  }
  function field(m, z) {   // complex Ex, Ey at depth z
    const f = (c, n, k) => { const amp = Math.exp(-K0 * k * z), ph = K0 * n * z;
      return [amp * (c[0] * Math.cos(ph) - c[1] * Math.sin(ph)), amp * (c[0] * Math.sin(ph) + c[1] * Math.cos(ph))]; };
    return [f(m.c1, m.n1, m.k1), f(m.c2, m.n2, m.k2)];
  }
  function mk(tag, attrs, parent) { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
  function frame(svg, h, L, B, yt, yl, ylab) {
    svg.innerHTML = "";
    const R = 16, T = 12, X = (v) => L + v / ZMAX * (W - L - R), Y = (v) => T + (1 - (v - yl[0]) / (yl[1] - yl[0])) * (h - T - B);
    yt.forEach(([v, t]) => { mk("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: RULE }, svg);
      const tx = mk("text", { x: L - 8, y: Y(v) + 4, "text-anchor": "end", fill: MUT, "font-size": 15 }, svg); tx.textContent = t; });
    [0, 20, 40, 60, 80, 100, 120].forEach((v) => { const tx = mk("text", { x: X(v), y: h - B + 18, "text-anchor": "middle", fill: MUT, "font-size": 15 }, svg); tx.textContent = v; });
    mk("line", { x1: L, x2: W - R, y1: h - B, y2: h - B, stroke: MUT }, svg);
    const xl = mk("text", { x: (L + W - R) / 2, y: h - 4, "text-anchor": "middle", fill: "#c3c9d4", "font-size": 16 }, svg); xl.textContent = "depth z / µm";
    const yl2 = mk("text", { transform: `translate(14,${(T + h - B) / 2}) rotate(-90)`, "text-anchor": "middle", fill: "#c3c9d4", "font-size": 16 }, svg); yl2.textContent = ylab;
    return { X, Y };
  }
  function path(svg, xs, ys, X, Y, color, w, dash) {
    let d = "", pen = false; xs.forEach((x, i) => { const y = ys[i];
      if (y === null || !isFinite(y)) { pen = false; return; }
      d += (pen ? "L" : "M") + X(x).toFixed(1) + "," + Y(y).toFixed(1); pen = true; });
    mk("path", { d, fill: "none", stroke: color, "stroke-width": w, "stroke-dasharray": dash || "none" }, svg);
  }
  function draw() {
    ids.forEach((k) => { el[k + "o"].textContent = k === "phi" ? el[k].value + "°" : (+el[k].value).toFixed(k === "z" ? 0 : (k === "dn" ? 2 : 3)); });
    const m = model(), zc = +el.z.value;
    const zs = []; for (let i = 0; i <= 600; i++) zs.push(i / 600 * ZMAX);
    // A: log flux
    const sA = $("p06-flux"), lo = -3, hi = 0.3;
    const g = frame(sA, 250, 64, 34, [[0, "1"], [-1, "0.1"], [-2, "0.01"], [-3, "0.001"]], [lo, hi], "S_z / S_z(0⁺)");
    const cl = (v) => (v < lo ? null : Math.min(hi, v));
    const S = zs.map((z) => m.s1 * Math.exp(-m.a1 * z) + m.s2 * Math.exp(-m.a2 * z));
    if (m.s1 > 1e-9) path(sA, zs, zs.map((z) => cl(Math.log10(m.s1 * Math.exp(-m.a1 * z) / m.S0))), g.X, g.Y, C1, 1.8);
    if (m.s2 > 1e-9) path(sA, zs, zs.map((z) => cl(Math.log10(m.s2 * Math.exp(-m.a2 * z) / m.S0))), g.X, g.Y, C2, 1.8);
    path(sA, zs, S.map((s) => cl(Math.log10(s / m.S0))), g.X, g.Y, CT, 2.6);
    // reference: Beer's law with the initial slope
    const a0 = (m.s1 * m.a1 + m.s2 * m.a2) / m.S0;
    path(sA, zs, zs.map((z) => cl(-a0 * z / Math.LN10)), g.X, g.Y, MUT, 1.3, "5 4");
    mk("line", { x1: g.X(zc), x2: g.X(zc), y1: 12, y2: 216, stroke: INK, "stroke-dasharray": "2 3" }, sA);
    // B: alpha_eff
    const sB = $("p06-aeff"), amax = Math.max(m.a1, m.a2, 0.01) * 1.12;
    const tk = []; const st = amax > 0.2 ? 0.05 : (amax > 0.08 ? 0.02 : 0.01); for (let v = 0; v <= amax; v += st) tk.push([v, v.toFixed(2)]);
    const gb = frame(sB, 220, 64, 34, tk, [0, amax], "α / µm⁻¹");
    if (m.s1 > 1e-9) path(sB, [0, ZMAX], [m.a1, m.a1], gb.X, gb.Y, C1, 1.4, "6 4");
    if (m.s2 > 1e-9) path(sB, [0, ZMAX], [m.a2, m.a2], gb.X, gb.Y, C2, 1.4, "6 4");
    const ae = zs.map((z, i) => (m.s1 * m.a1 * Math.exp(-m.a1 * z) + m.s2 * m.a2 * Math.exp(-m.a2 * z)) / S[i]);
    path(sB, zs, ae, gb.X, gb.Y, CT, 2.6);
    mk("line", { x1: gb.X(zc), x2: gb.X(zc), y1: 12, y2: 186, stroke: INK, "stroke-dasharray": "2 3" }, sB);
    // C: ellipse at depth zc
    const sC = $("p06-ell"); sC.innerHTML = "";
    const E = field(m, zc), nrm = Math.sqrt(E[0][0] ** 2 + E[0][1] ** 2 + E[1][0] ** 2 + E[1][1] ** 2) || 1;
    mk("line", { x1: 10, x2: 190, y1: 100, y2: 100, stroke: RULE }, sC); mk("line", { x1: 100, x2: 100, y1: 10, y2: 190, stroke: RULE }, sC);
    mk("line", { x1: 100, x2: 186, y1: 100, y2: 100, stroke: C1, "stroke-width": 1.4 }, sC);
    mk("line", { x1: 100, x2: 100, y1: 100, y2: 14, stroke: C2, "stroke-width": 1.4 }, sC);
    let d = "";
    for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
      const ex = (E[0][0] * c + E[0][1] * s) / nrm, ey = (E[1][0] * c + E[1][1] * s) / nrm;
      d += (i ? "L" : "M") + (100 + 82 * ex).toFixed(1) + "," + (100 - 82 * ey).toFixed(1); }
    mk("path", { d, fill: "none", stroke: CT, "stroke-width": 2.6 }, sC);
    const lx = mk("text", { x: 188, y: 118, "text-anchor": "end", fill: C1, "font-size": 13 }, sC); lx.textContent = "x (wave 1)";
    const ly = mk("text", { x: 106, y: 20, fill: C2, "font-size": 13 }, sC); ly.textContent = "y (wave 2)";
    // numbers
    const Sz = m.s1 * Math.exp(-m.a1 * zc) + m.s2 * Math.exp(-m.a2 * zc);
    const aez = (m.s1 * m.a1 * Math.exp(-m.a1 * zc) + m.s2 * m.a2 * Math.exp(-m.a2 * zc)) / Sz;
    const A = -Math.log10(Sz / m.S0), ex2 = E[0][0] ** 2 + E[0][1] ** 2, ey2 = E[1][0] ** 2 + E[1][1] ** 2;
    const s3 = 2 * (E[0][1] * E[1][0] - E[0][0] * E[1][1]), chi = 0.5 * Math.asin(Math.max(-1, Math.min(1, s3 / (ex2 + ey2)))) * 180 / Math.PI;
    $("p06-r-a").textContent = aez.toFixed(4) + " µm⁻¹";
    $("p06-r-A").textContent = (Sz / m.S0).toPrecision(3);
    $("p06-r-b").textContent = Math.exp(-a0 * zc).toPrecision(3);
    $("p06-r-e").textContent = Math.abs(chi).toFixed(1) + "°";
  }
  ids.forEach((k) => el[k].addEventListener("input", draw)); ideal.addEventListener("change", draw);
  root.querySelectorAll("button[data-set]").forEach((b) => b.addEventListener("click", () => {
    const v = b.dataset.set.split(","); el.phi.value = v[0]; el.k1.value = v[1]; el.k2.value = v[2]; el.dn.value = v[3]; draw();
  }));
  draw();
})();
