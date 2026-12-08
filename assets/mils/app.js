/* MILS Calibration Workbench, browser version: user interface.
   The calculations run in assets/mils/worker.js (Python, unchanged workbench modules). */
(() => {
  "use strict";
  const root = document.querySelector("[data-milsweb]");
  if (!root) return;
  const VER = root.dataset.ver || "1";
  const BASE = root.dataset.base || "assets/mils/";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const SVGNS = "http://www.w3.org/2000/svg";
  const COLORS = ["#ff6b3d", "#5cc8ff", "#6fdc8c", "#f4e04d", "#8a7dff", "#ff4d8a", "#ffb340", "#3cc7ff"];

  let worker = null, info = null, ready = false, busy = false;
  let spec = null, comp = null;           // {name, buf}
  let data = null;                         // summary from the last load
  let results = [], sel = -1, runStart = 0, lastParams = null;
  let reloadAfterInit = false;
  let job = null;                          // "load" | "run" | "lc" | "noise" | "save" | "predict"
  let models = [], modelSel = -1, pspec = null, pred = null;
  let lc = null, nz = null, lastPct = -1;

  // ---------------------------------------------------------------- log
  function log(msg, cls) {
    const t = new Date();
    const ts = t.toTimeString().slice(0, 8);
    const li = document.createElement("div");
    li.className = "mw-log-line" + (cls ? " " + cls : "");
    li.textContent = `[${ts}] ${msg}`;
    $("mw-log").appendChild(li);
    $("mw-log").scrollTop = $("mw-log").scrollHeight;
  }
  function status(msg, kind) {
    const el = $("mw-status");
    el.textContent = msg;
    el.dataset.kind = kind || "";
  }

  // ---------------------------------------------------------------- tabs
  function showTab(name) {
    root.querySelectorAll("[data-tab]").forEach((b) => {
      const on = b.dataset.tab === name;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    root.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== name; });
    if (name === "spectra") drawSpectra();
    if (name === "results") drawResults();
    if (name === "predict") drawPredict();
    if (name === "lc") drawLC();
    if (name === "noise") drawNoise();
    if (name === "display") drawDisplay();
    if (name === "help") { showHelp(helpFor); } else helpFor = name;
  }
  // help: opens at the section of the tab you came from, like the desktop program
  let helpFor = "data";
  function showHelp(tab) {
    const secs = [...root.querySelectorAll("[data-hsec]")];
    const s = secs.find((x) => x.dataset.hsec === tab || x.dataset.for === tab) || secs[0];
    secs.forEach((x) => { x.hidden = x !== s; });
    root.querySelectorAll("[data-help]").forEach((b) => b.setAttribute("aria-current", b.dataset.help === s.dataset.hsec ? "true" : "false"));
  }
  root.querySelectorAll("[data-help]").forEach((b) => b.addEventListener("click", () => showHelp(b.dataset.help)));
  root.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));

  // ---------------------------------------------------------------- worker
  function startWorker() {
    if (worker) worker.terminate();
    ready = false;
    worker = new Worker(BASE + "worker.js?v=" + VER);
    worker.onmessage = onMessage;
    worker.onerror = (e) => { status("The calculation engine could not start: " + (e.message || e), "err"); log("Worker error: " + (e.message || e), "err"); };
    worker.postMessage({ cmd: "init", args: { ver: VER, engine: root.dataset.engine || "zip" } });
    $("mw-start").disabled = true;
    root.classList.add("mw-started");
  }

  function onMessage(ev) {
    const { type, data: d } = ev.data;
    if (type === "status") { status(d); log(d); return; }
    if (type === "ready") {
      info = d; ready = true;
      status(`Ready. ${info.version} is running in your browser.`, "ok");
      log(`Ready: ${info.version}`);
      buildSettings();
      root.classList.add("mw-ready");
      if (reloadAfterInit && spec) { reloadAfterInit = false; loadData(false); }
      return;
    }
    if (type === "loaded") { busy = false; onLoaded(d); return; }
    if (type === "progress") { onProgress(d); return; }
    if (type === "result") { onResult(d); return; }
    if (type === "done") { onDone(d); return; }
    if (type === "saved") { busy = false; setRunning(false); onSaved(d); return; }
    if (type === "modelmeta") { onModelMeta(d); return; }
    if (type === "predicted") { busy = false; setRunning(false); onPredicted(d); return; }
    if (type === "lcdone") { busy = false; setRunning(false); onLC(d); return; }
    if (type === "noisedone") { busy = false; setRunning(false); onNoise(d); return; }
    if (type === "file") { onFile(d); return; }
    if (type === "decomp") { onDecomp(d); return; }
    if (type === "error") {
      busy = false; setRunning(false); decompWait = false;
      const what = { load: "Could not load the data: ", save: "Could not make the model: ", predict: "Prediction failed: ",
        lc: "Learning curve failed: ", noise: "Noise sweep failed: ", modelmeta: "Could not read the model file: ",
        export: "Could not write the file: ", predxlsx: "Could not write the file: ", decompzip: "Could not write the file: ", decomp: "Decomposition failed: " }[d.cmd] || "Error: ";
      status(what + d.short, "err");
      log(d.full, "err");
      return;
    }
  }

  // ---------------------------------------------------------------- settings (from the engine's registries)
  const DEFAULT_METHODS = ["cls", "mils", "pls1"];
  function buildSettings() {
    if ($("mw-ch").childElementCount) return;
    $("mw-ch").innerHTML = info.channels.filter((c) => !c[2]).map(([k, lab]) =>
      `<label class="mw-chk"><input type="checkbox" name="mw-ch" value="${esc(k)}" checked> ${esc(lab)}</label>`).join("");
    $("mw-me").innerHTML = info.methods.map(([k, lab]) =>
      `<label class="mw-chk"><input type="checkbox" name="mw-me" value="${esc(k)}"${DEFAULT_METHODS.includes(k) ? " checked" : ""}> ${esc(lab.replace(/\s+/g, " "))}</label>`).join("");
    $("mw-post").innerHTML = info.post.map((p) => `<option>${esc(p)}</option>`).join("");
    $("mw-val").innerHTML = info.val_modes.map((p) => `<option>${esc(p)}</option>`).join("");
    valModeChanged();
  }
  const VAL_DESC = {
    "LOO only": "Leave-one-out cross-validation. The best number of latent variables is selected on the LOO path. Fast.",
    "LOO + MC report": "LOO selects the number of latent variables. Monte-Carlo train/test splits are added as a robustness report.",
    "MC-assisted selection": "The number of latent variables is selected by an inner LOO within each outer split. MC mean and SD refer to the selected value.",
    "Fully nested MC": "Leakage-free: selection and evaluation both happen inside the Monte-Carlo loop. Slowest.",
  };
  function valModeChanged() {
    const vm = $("mw-val").value;
    $("mw-val-desc").textContent = VAL_DESC[vm] || "";
    $("mw-outer").hidden = vm === "LOO only";
    $("mw-inner").hidden = !(vm === "MC-assisted selection" || vm === "Fully nested MC");
  }
  $("mw-val").addEventListener("change", valModeChanged);
  root.querySelectorAll("[data-vpreset]").forEach((b) => b.addEventListener("click", () => {
    const p = { Quick: [20, 10], Standard: [100, 20], Thorough: [500, 50] }[b.dataset.vpreset];
    $("mw-mc-splits").value = p[0]; $("mw-mc-train").value = 8; $("mw-mc-seed").value = 97531;
    $("mw-in-splits").value = p[1]; $("mw-in-seed").value = 12345;
    log(`Validation preset '${b.dataset.vpreset}' applied: ${p[0]} splits, train=8, inner=${p[1]}`);
  }));

  // ---------------------------------------------------------------- data
  function safeName(n) { return (n || "data.txt").replace(/[^A-Za-z0-9._-]/g, "_").slice(-80); }
  async function readOne(f) {
    if (!f) return null;
    if (f.size > 60e6) { status("This file is larger than 60 MB. Please use a smaller wavenumber range or fewer points.", "err"); return null; }
    return { name: safeName(f.name), buf: await f.arrayBuffer(), label: f.name };
  }
  /* One way in for each file: the file picker, dropping a file on its box, or pasting the text.
     Some viewers block the picker; dropping and pasting still work there. */
  function fileSource(id, onFiles, multi) {
    const take = async (list) => {
      const files = [...(list || [])].slice(0, multi ? 4 : 1);
      if (!files.length) return;
      const got = []; for (const f of files) { const r = await readOne(f); if (r) got.push(r); }
      if (got.length) onFiles(got);
    };
    $(id).addEventListener("change", () => take($(id).files));
    const zone = root.querySelector(`[data-drop="${id}"]`);
    if (zone) {
      ["dragenter", "dragover"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add("mw-over"); }));
      ["dragleave", "drop"].forEach((t) => zone.addEventListener(t, () => zone.classList.remove("mw-over")));
      zone.addEventListener("drop", (e) => { e.preventDefault(); if (!ready) { status("The workbench is still starting …"); return; } take(e.dataTransfer.files); });
    }
    const ta = $(id + "-paste"), use = $(id + "-paste-use");
    if (ta && use) use.addEventListener("click", () => {
      const t = ta.value.trim();
      if (!t) { status("Paste the contents of the file into the text box first.", "err"); return; }
      const buf = new TextEncoder().encode(t + "\n").buffer;
      onFiles([{ name: id.replace("mw-", "") + "_pasted.txt", buf, label: `pasted text (${t.split("\n").length} lines)` }]);
    });
  }
  fileSource("mw-spec", ([f]) => { spec = f; $("mw-spec-name").textContent = spec.label; loadData(true); });
  fileSource("mw-comp", ([f]) => { comp = f; $("mw-comp-name").textContent = comp.label; $("mw-comp-file").checked = true; compModeChanged(); if (spec) loadData(false); });
  function compModeChanged() { $("mw-comp-row").classList.toggle("off", !$("mw-comp-file").checked); }
  root.querySelectorAll('input[name="mw-cmode"]').forEach((r) => r.addEventListener("change", () => { compModeChanged(); if (spec && ($("mw-comp-auto").checked || comp)) loadData(false); }));
  $("mw-reload").addEventListener("click", () => loadData(false));
  $("mw-mode").addEventListener("change", () => { if (spec) loadData(false); });

  root.querySelectorAll("[data-example]").forEach((b) => b.addEventListener("click", async () => {
    const ex = JSON.parse(b.dataset.example);
    if (!ready) { status("The workbench is still starting …"); return; }
    status(`Downloading example: ${ex.label} …`);
    try {
      const get = (f) => fetch(BASE + "data/" + f + "?v=" + VER).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
      spec = { name: ex.spec, buf: await get(ex.spec), label: ex.label };
      $("mw-spec-name").textContent = ex.label + " (example)";
      $("mw-mode").value = ex.mode || "Complex spectra";
      $("mw-kk").value = ex.kk || 1.45;
      if (ex.comp) {
        comp = { name: ex.comp, buf: await get(ex.comp), label: ex.comp };
        $("mw-comp-name").textContent = ex.compLabel || ex.comp; $("mw-comp-file").checked = true;
      } else { $("mw-comp-auto").checked = true; }
      compModeChanged();
      loadData(true);
    } catch (e) { status("Could not download the example: " + e.message, "err"); }
  }));

  function loadData(auto) {
    if (!ready || !spec) { if (!ready && spec) reloadAfterInit = true; return; }
    if (busy) { status("Please wait for the current calculation to finish, or press Stop."); return; }
    const useComp = $("mw-comp-file").checked && comp;
    if ($("mw-comp-file").checked && !comp) { status("Choose a composition file, or switch to automatic binary compositions.", "err"); return; }
    busy = true; job = "load";
    status("Reading the spectra …");
    results = []; sel = -1; renderTable(); drawResults();
    worker.postMessage({
      cmd: "load", args: {
        specName: spec.name, spec: spec.buf.slice(0),
        compName: useComp ? "comp_" + comp.name : null, comp: useComp ? comp.buf.slice(0) : null,
        nuMin: +$("mw-numin").value, nuMax: +$("mw-numax").value, dNu: +$("mw-dnu").value,
        dataMode: $("mw-mode").value, kk: +$("mw-kk").value, auto: !!auto,
      },
    });
  }

  function onLoaded(d) {
    data = d;
    $("mw-numin").value = d.nu_min.toFixed(1);
    $("mw-numax").value = d.nu_max.toFixed(1);
    const fmt = (v) => (Math.abs(v) < 1e-12 ? 0 : v).toFixed(4);
    const lines = [
      `File:        ${spec.label}`,
      `Samples:     ${d.n_samples}`,
      `Components:  ${d.n_components}  (${d.names.join(", ")})`,
      `Grid:        ${d.nu_first.toFixed(1)} – ${d.nu_last.toFixed(1)} cm⁻¹  (Δν = ${d.d_nu.toFixed(2)}, ${d.n_points} points)`,
      "", "Composition matrix:",
      ...d.compositions.map((r, i) => `  ${String(i + 1).padStart(3)}   ` + r.map(fmt).join("  ")),
    ];
    $("mw-summary").textContent = lines.join("\n");
    status(`Loaded ${d.n_samples} spectra with ${d.n_components} components. Choose the settings and press Run.`, "ok");
    log(`Loaded: ${spec.label}  (${d.n_samples} samples, ${d.n_components} components, ${d.n_points} grid pts)`);
    $("mw-mc-train").max = Math.max(2, d.n_samples - 1);
    $("mw-lc-max").value = Math.max(2, d.n_samples - 1); $("mw-lc-max").max = Math.max(2, d.n_samples - 1);
    lc = null; nz = null; drawLC(); drawNoise();
    root.classList.add("mw-has-data");
    drawSpectra();
  }

  // ---------------------------------------------------------------- run
  function collect() {
    return {
      channels: [...root.querySelectorAll('input[name="mw-ch"]:checked')].map((x) => x.value),
      methods: [...root.querySelectorAll('input[name="mw-me"]:checked')].map((x) => x.value),
      post: $("mw-post").value, metric: $("mw-metric").value, ec: $("mw-ec").checked,
      max_lv: +$("mw-maxlv").value,
      val_mode: $("mw-val").value,
      mc_splits: +$("mw-mc-splits").value, mc_train: +$("mw-mc-train").value, mc_seed: +$("mw-mc-seed").value,
      inner_splits: +$("mw-in-splits").value, inner_seed: +$("mw-in-seed").value,
      data_mode: $("mw-mode").value,
    };
  }
  const PROG = { run: "mw-prog", lc: "mw-lc-prog", noise: "mw-nz-prog" };
  function setRunning(on) {
    ["mw-run", "mw-lc-run", "mw-nz-run", "mw-predict", "mw-savemodel"].forEach((id) => { if ($(id)) $(id).disabled = on; });
    root.querySelectorAll("[data-stop]").forEach((b) => { b.disabled = !(on && PROG[job] && b.dataset.stop === job); });
    Object.entries(PROG).forEach(([k, id]) => { $(id).hidden = !(on && job === k); });
    root.classList.toggle("mw-running", on);
  }
  function startJob(kind, args, tab) {
    busy = true; job = kind; lastPct = -1;
    const pid = PROG[kind];
    if (pid) { $(pid + "-bar").value = 0; $(pid + "-bar").max = 100; $(pid + "-txt").textContent = "Starting …"; }
    setRunning(true);
    runStart = performance.now();
    if (tab) showTab(tab);
    worker.postMessage({ cmd: kind, args });
  }
  function ensureData() {
    if (!ready) { status("The workbench is still starting …"); return false; }
    if (!data) { status("Load data first (tab 1).", "err"); showTab("data"); return false; }
    if (busy) { status("Please wait for the current calculation to finish, or press Stop."); return false; }
    return true;
  }
  function checkParams(p) {
    if (!p.channels.length) { status("Select at least one representation (tab 3).", "err"); return false; }
    if (!p.methods.length) { status("Select at least one method (tab 3).", "err"); return false; }
    if (p.val_mode !== "LOO only" && (p.mc_train < 2 || p.mc_train >= data.n_samples)) {
      status(`Train samples per split must be between 2 and ${data.n_samples - 1} (tab 3).`, "err"); return false;
    }
    return true;
  }
  $("mw-run").addEventListener("click", () => {
    if (!ensureData()) return;
    const p = collect();
    if (!checkParams(p)) return;
    lastParams = p;
    results = []; sel = -1; renderTable();
    log("Run started.");
    log(`Settings: representations=${p.channels.join(", ")}; methods=${p.methods.join(", ")}; post=${p.post}; metric=${p.metric}; EC=${p.ec}; max LV=${p.max_lv}; validation=${p.val_mode}` +
      (p.val_mode !== "LOO only" ? `; MC splits=${p.mc_splits}, train=${p.mc_train}, seed=${p.mc_seed}` : "") +
      (/nested|assisted/i.test(p.val_mode) ? `; inner=${p.inner_splits}, inner seed=${p.inner_seed}` : ""));
    status("Running …");
    startJob("run", p, "results");
  });
  root.querySelectorAll("[data-stop]").forEach((b) => b.addEventListener("click", () => {
    log("Stop requested by user. Restarting the calculation engine.");
    status("Stopped. Restarting the engine and reloading the data …");
    busy = false; setRunning(false);
    reloadAfterInit = true;
    startWorker();
  }));
  function onProgress([msg, cur, tot]) {
    const pid = PROG[job]; if (!pid) return;
    const label = msg.replace(/\s+/g, " ");
    $(pid + "-txt").textContent = job === "run" ? label : `${cur} % · ${label}`;
    if (job === "run") { $(pid + "-bar").max = tot; $(pid + "-bar").value = cur - 1; log(label); return; }
    $(pid + "-bar").value = Math.max(0, cur);
    if (cur >= 0 && Math.floor(cur / 10) !== Math.floor(lastPct / 10)) log(`${cur} %  ${label}`);
    if (cur < 0) log(label, "err");
    lastPct = cur;
  }
  function onResult(r) {
    results.push(r);
    renderTable();
    if (sel < 0) sel = 0;
    drawResults();
  }
  function onDone(d) {
    busy = false; setRunning(false);
    const s = (performance.now() - runStart) / 1000;
    log(`Run finished in ${s.toFixed(1)} s — ${d.n} cells.`);
    status(`Run finished in ${s.toFixed(1)} s. Click a row to see its plots.`, "ok");
    const ok = results.map((r, i) => [r, i]).filter(([r]) => r.status === "ok" && r.loo_mae != null);
    if (ok.length) { ok.sort((a, b) => a[0].loo_mae - b[0].loo_mae); sel = ok[0][1]; }
    renderTable(); drawResults(); dPopulate();
  }

  // ---------------------------------------------------------------- results table
  const f5 = (v) => (v == null ? "—" : v.toFixed(5));
  function renderTable() {
    const tb = $("mw-table").tBodies[0];
    if (!results.length) { tb.innerHTML = `<tr><td colspan="11" class="mw-empty">No results yet. Load data, choose settings and press Run.</td></tr>`; $("mw-dl").hidden = true; return; }
    const best = Math.min(...results.filter((r) => r.loo_mae != null).map((r) => r.loo_mae));
    tb.innerHTML = results.map((r, i) => `<tr data-i="${i}" tabindex="0"${i === sel ? ' aria-selected="true"' : ""}>
      <td>${esc(r.channel_label)}</td><td>${esc(r.method_label)}</td><td>${r.ec ? "✓" : ""}</td><td>${esc(r.k_summary || (r.k > 0 ? r.k : "—"))}</td>
      <td class="num${r.loo_mae === best ? " best" : ""}">${f5(r.loo_mae)}</td><td class="num">${f5(r.loo_rmse)}</td><td class="num">${f5(r.loo_r2)}</td>
      <td class="num">${f5(r.closure_mae)}</td><td class="num">${f5(r.mc_mean)}</td><td class="num">${f5(r.mc_sd)}</td><td>${esc(r.status)}</td></tr>`).join("");
    $("mw-dl").hidden = false;
  }
  $("mw-table").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-i]"); if (tr) { sel = +tr.dataset.i; renderTable(); drawResults(); } });
  $("mw-table").addEventListener("keydown", (e) => { const tr = e.target.closest("tr[data-i]"); if (tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); sel = +tr.dataset.i; renderTable(); drawResults(); $("mw-table").querySelector(`tr[data-i="${sel}"]`).focus(); } });

  // ---------------------------------------------------------------- downloads (CSV, made locally)
  function download(name, text) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const csv = (rows) => rows.map((r) => r.map((v) => (v == null ? "" : typeof v === "number" ? String(v) : `"${String(v).replace(/"/g, '""')}"`)).join(",")).join("\n") + "\n";
  $("mw-dl-table").addEventListener("click", () => {
    const head = ["Representation", "Method", "EC", "k / LV", "LOO MAE", "LOO RMSE", "LOO R2", "Closure MAE", "MC mean MAE", "MC SD", "MC q05", "MC q95", "Seconds", "Status"];
    download("mils_results.csv", "# " + (info ? info.version : "") + ", browser version; data: " + (spec ? spec.label : "") + "\n" + csv([head, ...results.map((r) => [r.channel_label, r.method_label, r.ec ? "yes" : "", r.k_summary || r.k, r.loo_mae, r.loo_rmse, r.loo_r2, r.closure_mae, r.mc_mean, r.mc_sd, r.mc_q05, r.mc_q95, r.seconds, r.status])]));
  });
  $("mw-dl-pred").addEventListener("click", () => {
    const r = results[sel]; if (!r || !r.pred) return;
    const head = ["Sample", ...r.names.map((n) => n + " reference"), ...r.names.map((n) => n + " predicted (LOO)")];
    download(`mils_predictions_${r.channel}_${r.method}.csv`, csv([head, ...r.pred.map((row, i) => [i + 1, ...data.compositions[i], ...row])]));
  });
  $("mw-dl-coef").addEventListener("click", () => {
    const r = results[sel]; if (!r || !r.coef) return;
    download(`mils_coefficients_${r.channel}_${r.method}.csv`, csv([["Wavenumber / cm-1", ...r.names], ...r.coef_nu.map((x, i) => [x, ...r.coef[i]])]));
  });

  // ---------------------------------------------------------------- plotting (plain SVG)
  function niceTicks(lo, hi, n) {
    if (!(hi > lo)) { hi = lo + 1; }
    const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9 * step; v += step) out.push(+v.toPrecision(12));
    return out;
  }
  function tickFmt(v, ticks) {
    const st = ticks.length > 1 ? Math.abs(ticks[1] - ticks[0]) : 1;
    if (Math.abs(v) < st * 1e-6) return "0";
    const d = Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
    return d > 4 ? v.toExponential(1) : v.toFixed(d);
  }
  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  /* opts: {xlab, ylab, title, xrev, series:[{x,y,color,width,dash,pts,err}], xlim, ylim, diag, bars, legend:[[label,color]]} */
  function logTicks(lo, hi) {
    const span = hi - lo, mult = span > 3 ? [1] : span > 1 ? [1, 2, 5] : [1, 2, 3, 4, 5, 6, 7, 8, 9], out = [];
    for (let e = Math.floor(lo) - 1; e <= Math.ceil(hi); e++) mult.forEach((m) => { const v = Math.log10(m) + e; if (v >= lo - 1e-9 && v <= hi + 1e-9) out.push(v); });
    return out.length >= 2 ? out : niceTicks(lo, hi, 5);
  }
  const logFmt = (v) => { const x = Math.pow(10, v); return (x < 1e-3 || x >= 1e4) ? x.toExponential(0).replace("e", "e") : +x.toPrecision(2) + ""; };
  /* log axes: data are mapped to log10 first, then drawn like linear data */
  function plot(svg, opts) {
    if (opts.xlog || opts.ylog) {
      const lg = (v) => (v != null && v > 0 ? Math.log10(v) : null);
      const fx = opts.xlog ? (a) => a.map(lg) : (a) => a, fy = opts.ylog ? (a) => a.map(lg) : (a) => a;
      opts = { ...opts, xlog: false, ylog: false, _xl: opts.xlog, _yl: opts.ylog,
        series: (opts.series || []).map((s) => ({ ...s, x: fx(s.x), y: fy(s.y), err: opts.ylog ? null : s.err, band: s.band ? s.band.map(fy) : null })),
        vlines: (opts.vlines || []).map((v) => ({ ...v, x: opts.xlog ? lg(v.x) : v.x })), zeroY: opts.ylog ? false : opts.zeroY };
    }
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const W = 640, H = opts.h || 300, L = 64, R = 14, T = opts.title ? 28 : 12, B = opts.xticklabels ? 74 : 44;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const xs = [], ys = [];
    (opts.series || []).forEach((s) => { s.x.forEach((v, i) => { if (v != null && s.y[i] != null) { xs.push(v); ys.push(s.y[i]); if (s.err && s.err[i] != null) { ys.push(s.y[i] + s.err[i]); ys.push(s.y[i] - s.err[i]); } if (s.band) s.band.forEach((b) => { if (b[i] != null) ys.push(b[i]); }); } }); });
    if (!xs.length) { el("text", { x: W / 2, y: H / 2, class: "lab", "text-anchor": "middle" }, svg, opts.empty || "No data"); return; }
    let [x0, x1] = opts.xlim || [Math.min(...xs), Math.max(...xs)];
    let [y0, y1] = opts.ylim || [Math.min(...ys), Math.max(...ys)];
    if (opts.diag) { const lo = Math.min(x0, y0), hi = Math.max(x1, y1); x0 = y0 = lo; x1 = y1 = hi; }
    if (y1 === y0) { y0 -= 1; y1 += 1; }
    if (x1 === x0) { x0 -= 1; x1 += 1; }
    if (!opts.ylim) { const p = (y1 - y0) * 0.06; y0 -= p; y1 += p; if (opts.zeroY && y0 > 0) y0 = 0; }
    if (opts.diag || opts.padX) { const p = (x1 - x0) * 0.06; x0 -= p; x1 += p; if (opts.diag) { y0 = x0; y1 = x1; } }
    const X = (v) => opts.xrev ? L + (x1 - v) / (x1 - x0) * (W - L - R) : L + (v - x0) / (x1 - x0) * (W - L - R);
    const Y = (v) => T + (y1 - v) / (y1 - y0) * (H - T - B);
    const g = el("g", {}, svg);
    if (opts.title) el("text", { x: L, y: 17, class: "ttl" }, g, opts.title);
    const yt = opts._yl ? logTicks(y0, y1) : niceTicks(y0, y1, 5);
    yt.forEach((v) => { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "grid" }, g); el("text", { x: L - 7, y: Y(v) + 4, class: "tick", "text-anchor": "end" }, g, opts._yl ? logFmt(v) : tickFmt(v, yt)); });
    if (opts.xticklabels) {
      opts.xticklabels.forEach((t, i) => { const tx = el("text", { x: X(i), y: H - B + 14, class: "tick", "text-anchor": "end", transform: `rotate(-35 ${X(i)} ${H - B + 14})` }, g); t.split("\n").forEach((ln, j) => el("tspan", { x: X(i), dy: j ? 11 : 0 }, tx, ln)); });
    } else {
      let xt = opts._xl ? logTicks(Math.min(x0, x1), Math.max(x0, x1)) : niceTicks(Math.min(x0, x1), Math.max(x0, x1), 7);
      if (opts.intX) xt = xt.filter((v) => Number.isInteger(v));
      xt.forEach((v) => { el("line", { x1: X(v), x2: X(v), y1: H - B, y2: H - B + 4, class: "ax" }, g); el("text", { x: X(v), y: H - B + 17, class: "tick", "text-anchor": "middle" }, g, opts._xl ? logFmt(v) : tickFmt(v, xt)); });
    }
    el("line", { x1: L, x2: W - R, y1: H - B, y2: H - B, class: "ax" }, g);
    el("line", { x1: L, x2: L, y1: T, y2: H - B, class: "ax" }, g);
    if (opts.xlab) el("text", { x: (L + W - R) / 2, y: H - 6, class: "lab", "text-anchor": "middle" }, g, opts.xlab);
    if (opts.ylab) el("text", { x: 14, y: (T + H - B) / 2, class: "lab", "text-anchor": "middle", transform: `rotate(-90 14 ${(T + H - B) / 2})` }, g, opts.ylab);
    if (opts.diag) el("line", { x1: X(x0), y1: Y(x0), x2: X(x1), y2: Y(x1), class: "diag" }, g);
    if (opts.hline != null && opts.hline > y0 && opts.hline < y1) el("line", { x1: L, x2: W - R, y1: Y(opts.hline), y2: Y(opts.hline), class: "diag" }, g);
    const clipId = "c" + Math.random().toString(36).slice(2);
    const cp = el("clipPath", { id: clipId }, g); el("rect", { x: L, y: T, width: W - L - R, height: H - T - B }, cp);
    const pg = el("g", { "clip-path": `url(#${clipId})` }, g);
    (opts.vlines || []).forEach((v) => { if (v.x == null || v.x < x0 || v.x > x1) return; el("line", { x1: X(v.x), x2: X(v.x), y1: T, y2: H - B, class: "diag" }, pg); if (v.label) el("text", { x: X(v.x) + 4, y: T + 12, class: "tick" }, pg, v.label); });
    (opts.series || []).forEach((s) => {
      if (s.band) {
        const [lo, hi] = s.band, idx = s.x.map((v, i) => i).filter((i) => s.x[i] != null && lo[i] != null && hi[i] != null);
        if (idx.length > 1) el("path", { d: "M" + idx.map((i) => X(s.x[i]).toFixed(1) + "," + Y(hi[i]).toFixed(1)).join("L") + "L" + idx.slice().reverse().map((i) => X(s.x[i]).toFixed(1) + "," + Y(lo[i]).toFixed(1)).join("L") + "Z", fill: s.color, "fill-opacity": 0.13, stroke: "none" }, pg);
        return;
      }
      if (s.bars) {
        const bw = s.bw ? Math.abs(X(s.bw) - X(0)) : Math.min(46, (W - L - R) / (s.x.length + 1) * 0.7);
        s.x.forEach((v, i) => { const yb = Y(Math.max(y0, 0)); const yv = Y(s.y[i]); el("rect", { x: X(v) - bw / 2, y: Math.min(yb, yv), width: bw, height: Math.abs(yb - yv), fill: s.colors ? s.colors[i] : s.color, opacity: s.sel != null && s.sel !== i ? 0.45 : 0.9 }, pg); });
        if (s.err) s.x.forEach((v, i) => { if (s.err[i] != null) el("line", { x1: X(v), x2: X(v), y1: Y(s.y[i] - s.err[i]), y2: Y(s.y[i] + s.err[i]), stroke: "#e7eaf0", "stroke-width": 1.2 }, pg); });
        return;
      }
      if (s.err) s.x.forEach((v, i) => { if (s.err[i] != null && s.y[i] != null) el("line", { x1: X(v), x2: X(v), y1: Y(s.y[i] - s.err[i]), y2: Y(s.y[i] + s.err[i]), stroke: s.color, "stroke-width": 1, opacity: 0.6 }, pg); });
      if (s.pts) { s.x.forEach((v, i) => { if (v != null && s.y[i] != null) el(s.marker === "d" ? "rect" : "circle", s.marker === "d" ? { x: X(v) - 4, y: Y(s.y[i]) - 4, width: 8, height: 8, transform: `rotate(45 ${X(v)} ${Y(s.y[i])})`, fill: "#0b0e13", stroke: s.color, "stroke-width": 1.6 } : (s.marker === "o" ? { cx: X(v), cy: Y(s.y[i]), r: s.r || 5, fill: "none", stroke: s.color, "stroke-width": 1.6 } : { cx: X(v), cy: Y(s.y[i]), r: s.r || 4, fill: s.color, "fill-opacity": 0.9 }), pg); }); if (!s.line) return; }
      let d = ""; let pen = false;
      s.x.forEach((v, i) => { const yv = s.y[i]; if (v == null || yv == null) { pen = false; return; } d += (pen ? "L" : "M") + X(v).toFixed(1) + "," + Y(yv).toFixed(1); pen = true; });
      el("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width || 1.6, "stroke-dasharray": s.dash || "", "stroke-linejoin": "round" }, pg);
    });
    if (opts.legend && opts.legend.length) {
      const lg = el("g", {}, g); let lx = W - R - 6;
      const items = opts.legend.slice().reverse();
      items.forEach(([lab, col, mk]) => { const tw = lab.length * 6.6 + 22; lx -= tw; if (mk === "o") { el("circle", { cx: lx + 6, cy: T + 8, r: 4.5, fill: "none", stroke: col, "stroke-width": 1.5 }, lg); el("text", { x: lx + 14, y: T + 12, class: "key" }, lg, lab); return; } el(mk === "d" ? "rect" : "circle", mk === "d" ? { x: lx + 2, y: T + 4, width: 7, height: 7, transform: `rotate(45 ${lx + 5.5} ${T + 7.5})`, fill: "#0b0e13", stroke: col, "stroke-width": 1.5 } : { cx: lx + 6, cy: T + 8, r: 4, fill: col }, lg); el("text", { x: lx + 14, y: T + 12, class: "key" }, lg, lab); });
    }
  }

  // comparison: one horizontal bar per result, click selects the row
  function hbar(svg, ok, hasMC, metricName) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const W = Math.max(640, Math.round(svg.getBoundingClientRect().width) || 640), L = 290, R = 80, T = 32, rowH = 21, B = 30;
    const H = Math.max(140, T + B + rowH * ok.length);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    el("text", { x: 12, y: 18, class: "ttl" }, svg, hasMC ? "Comparison: MC mean MAE ± 1 SD (◇ LOO MAE)" : "Comparison: LOO MAE");
    if (!ok.length) { el("text", { x: W / 2, y: H / 2, class: "lab", "text-anchor": "middle" }, svg, "Results appear here during the run"); return; }
    const vals = ok.map((r) => (hasMC ? r.mc_mean + (r.mc_sd || 0) : r.loo_mae)).concat(ok.map((r) => r.loo_mae));
    const xmax = Math.max(...vals) * 1.05 || 1;
    const X = (v) => L + v / xmax * (W - L - R);
    const xt = niceTicks(0, xmax, 5);
    xt.forEach((v) => { el("line", { x1: X(v), x2: X(v), y1: T - 4, y2: H - B, class: "grid" }, svg); el("text", { x: X(v), y: H - B + 15, class: "tick", "text-anchor": "middle" }, svg, tickFmt(v, xt)); });
    const chs = [...new Set(ok.map((r) => r.channel))];
    ok.forEach((r, i) => {
      const y = T + i * rowH, g = el("g", { class: "hb", "data-i": results.indexOf(r) }, svg);
      const isSel = results.indexOf(r) === sel;
      if (isSel) el("rect", { x: 4, y: y - 1, width: W - 8, height: rowH, fill: "rgba(255,107,61,.13)" }, g);
      el("text", { x: L - 8, y: y + rowH * 0.68, class: "tick", "text-anchor": "end" }, g, `${r.method_label}${r.ec ? " +EC" : ""} · ${r.channel_label}`);
      const v = hasMC ? r.mc_mean : r.loo_mae, col = COLORS[chs.indexOf(r.channel) % COLORS.length];
      el("rect", { x: L, y: y + 3, width: Math.max(1, X(v) - L), height: rowH - 6, fill: col, opacity: isSel ? 1 : 0.75 }, g);
      if (hasMC && r.mc_sd != null) el("line", { x1: X(Math.max(0, v - r.mc_sd)), x2: X(v + r.mc_sd), y1: y + rowH / 2, y2: y + rowH / 2, stroke: "#e7eaf0", "stroke-width": 1.2 }, g);
      if (hasMC) el("rect", { x: X(r.loo_mae) - 3.5, y: y + rowH / 2 - 3.5, width: 7, height: 7, transform: `rotate(45 ${X(r.loo_mae)} ${y + rowH / 2})`, fill: "#0b0e13", stroke: "#e7eaf0", "stroke-width": 1.3 }, g);
      el("text", { x: W - R + 6, y: y + rowH * 0.68, class: "tick" }, g, v.toFixed(5));
    });
    el("line", { x1: L, x2: L, y1: T - 4, y2: H - B, class: "ax" }, svg);
  }
  $("mw-bar").addEventListener("click", (e) => { const g = e.target.closest("g.hb"); if (g) { sel = +g.dataset.i; renderTable(); drawResults(); } });

  // spectra tab
  function drawSpectra() {
    const svg = $("mw-specplot");
    if (!svg || !data || $("mw-p-spectra").hidden) return;
    const part = root.querySelector('input[name="mw-part"]:checked').value;
    const P = data.plot, n = P[part].length;
    const c0 = data.compositions.map((r) => r[0]);
    const lo = Math.min(...c0), hi = Math.max(...c0);
    const col = (v) => { const t = hi > lo ? (v - lo) / (hi - lo) : 0; return `hsl(${(200 - 190 * t).toFixed(0)} 90% ${(58 + 4 * Math.sin(t * Math.PI)).toFixed(0)}%)`; };
    plot(svg, {
      h: 340, xrev: $("mw-xrev").checked, xlab: "Wavenumber / cm⁻¹",
      ylab: part === "re" ? "Real part (e.g. n)" : "Imaginary part (e.g. k)",
      series: P[part].map((y, i) => ({ x: P.nu, y, color: col(c0[i]), width: 1.3 })),
    });
    $("mw-spec-key").innerHTML = `Colour: ${esc(data.names[0])} fraction, <span style="color:${col(lo)}">${lo.toFixed(2)}</span> → <span style="color:${col(hi)}">${hi.toFixed(2)}</span>. ${n} spectra.`;
  }
  root.querySelectorAll('input[name="mw-part"]').forEach((r) => r.addEventListener("change", drawSpectra));
  $("mw-xrev").addEventListener("change", () => { drawSpectra(); drawResults(); });

  // results plots
  function drawResults() {
    if ($("mw-p-results").hidden) return;
    const ok = results.filter((r) => r.status === "ok" && r.loo_mae != null);
    const hasMC = ok.length && ok.every((r) => r.mc_mean != null);
    const metricName = lastParams ? lastParams.metric : "MAE";
    hbar($("mw-bar"), ok, hasMC, metricName);
    const r = results[sel];
    const tag = r ? `${r.method_label}${r.ec ? " +EC" : ""} · ${r.channel_label}` : "";
    $("mw-sel").textContent = r ? `Selected: ${tag}${r.k_summary ? " · " + r.k_summary : ""} · LOO MAE ${f5(r.loo_mae)}` : "";
    // predicted vs reference
    if (r && r.pred && data) {
      const C = data.compositions, sd = r.mc_pred_sd;
      const series = r.names.map((nm, j) => ({ x: C.map((row) => row[j]), y: r.pred.map((row) => row[j]), pts: true, marker: j ? "o" : "", r: j ? 6 : 4, color: COLORS[j % COLORS.length], err: sd ? sd.map((row) => row[j]) : null }));
      plot($("mw-pred"), { h: 300, diag: true, title: "Predicted vs reference" + (sd ? " (±1 SD from MC)" : ""), xlab: "Reference composition", ylab: "Predicted (LOO)", series, legend: r.names.map((n, j) => [n, COLORS[j % COLORS.length], j ? "o" : ""]) });
    } else plot($("mw-pred"), { h: 300, empty: "Select a row to view predictions" });
    // coefficients
    if (r && r.coef) {
      plot($("mw-coef"), { h: 300, title: "Regression coefficients", xrev: $("mw-xrev").checked, xlab: "Wavenumber / cm⁻¹", ylab: "Coefficient", hline: 0,
        series: r.names.map((n, j) => ({ x: r.coef_nu, y: r.coef.map((row) => row[j]), color: COLORS[j % COLORS.length], width: 1.2 })), legend: r.names.map((n, j) => [n, COLORS[j % COLORS.length]]) });
    } else plot($("mw-coef"), { h: 300, empty: "No coefficients for this result" });
    // MAE vs LV
    if (r && r.lv_path && r.lv_path.length) {
      plot($("mw-lv"), { h: 300, title: "LOO MAE vs number of latent variables", xlab: "Latent variables / components", ylab: "LOO MAE", padX: true, zeroY: true,
        series: [{ x: r.lv_path.map((p) => p[0]), y: r.lv_path.map((p) => p[1]), color: COLORS[1], pts: true, line: true }] });
    } else plot($("mw-lv"), { h: 300, empty: "Only for PLS and PCR results" });
    // MC distribution
    if (r && r.mc_scores && r.mc_scores.length) {
      const v = r.mc_scores.filter((x) => x != null), nb = Math.max(8, Math.min(40, Math.round(Math.sqrt(v.length) * 2)));
      const lo = Math.min(...v), hi = Math.max(...v), w = (hi - lo) / nb || 1, cnt = new Array(nb).fill(0);
      v.forEach((x) => { cnt[Math.min(nb - 1, Math.floor((x - lo) / w))]++; });
      plot($("mw-mc"), { h: 300, title: `MC split errors (${v.length} splits)`, xlab: "MAE of one split", ylab: "Count", zeroY: true, xlim: [lo - w, hi + w],
        series: [{ bars: true, x: cnt.map((_, i) => lo + (i + 0.5) * w), y: cnt, color: COLORS[0] }] });
    } else plot($("mw-mc"), { h: 300, empty: "Only with a Monte-Carlo validation mode" });
  }

  // ---------------------------------------------------------------- Predict (desktop: "Save selected model…" + Predict tab)
  const fmtMeta = (m) => `Method: ${m.method_name}  |  Channel: ${m.channel_name}  |  k/LV: ${m.k}  |  LOO MAE: ${m.loo_mae == null ? "n/a" : m.loo_mae}  |  n_training: ${m.n_training}  |  ν: ${m.nu_min}–${m.nu_max} cm⁻¹`;
  $("mw-savemodel").addEventListener("click", () => {
    if (!ensureData()) return;
    const r = results[sel];
    if (!r) { status("Select a result row first.", "err"); return; }
    if (r.status !== "ok") { status("This result has no valid model.", "err"); return; }
    const stem = `${r.channel}_${r.method}_k${r.k}`.replace(/[^A-Za-z0-9_.-]/g, "_");
    status(`Fitting ${r.method_label} · ${r.channel_label} on all ${data.n_samples} samples …`);
    startJob("save", { index: results.indexOf(r), stem });
  });
  function addModel(m) {
    const i = models.findIndex((x) => x.stem === m.stem && x.source === m.source);
    if (i >= 0) models[i] = m; else models.push(m);
    modelSel = models.indexOf(m);
    renderModels();
  }
  function onSaved(d) {
    const names = d.meta.component_names || data.names;
    addModel({ stem: d.stem, meta: d.meta, json: d.json, npz: d.npz, names, source: "this session", label: `${d.stem} (from this session, data: ${spec ? spec.label : ""})` });
    log(`Model kept: ${d.stem}.json + ${d.stem}.npz  (${fmtMeta(d.meta)})`);
    status(`Model ${d.stem} is ready in tab 5 (Predict).`, "ok");
    showTab("predict");
  }
  function renderModels() {
    const s = $("mw-model-sel");
    s.innerHTML = models.length ? models.map((m, i) => `<option value="${i}"${i === modelSel ? " selected" : ""}>${esc(m.label)}</option>`).join("") : "<option>No model yet</option>";
    s.disabled = !models.length;
    const m = models[modelSel];
    $("mw-model-meta").textContent = m ? fmtMeta(m.meta) : "Run a calibration (tab 4), select a row and press “Use selected row for prediction”. Or load a model saved with the desktop program.";
    $("mw-model-dl").hidden = !m;
  }
  $("mw-model-sel").addEventListener("change", () => { modelSel = +$("mw-model-sel").value; pred = null; renderModels(); drawPredict(); });
  function dlBlob(name, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  $("mw-dl-mjson").addEventListener("click", () => { const m = models[modelSel]; if (m) dlBlob(m.stem + ".json", new Blob([m.json], { type: "application/json" })); });
  $("mw-dl-mnpz").addEventListener("click", () => { const m = models[modelSel]; if (m) dlBlob(m.stem + ".npz", new Blob([m.npz], { type: "application/octet-stream" })); });
  // a model saved by the desktop program: the .json and the .npz with the same name
  let pendingModel = {};
  fileSource("mw-model", (files) => {
    files.forEach((f) => {
      const stem = f.label.replace(/\.(json|npz)$/i, "");
      pendingModel[stem] = pendingModel[stem] || {};
      if (/\.json$/i.test(f.label)) pendingModel[stem].json = new TextDecoder().decode(f.buf);
      else if (/\.npz$/i.test(f.label)) pendingModel[stem].npz = f.buf;
    });
    const done = Object.entries(pendingModel).find(([, v]) => v.json && v.npz);
    if (!done) { $("mw-model-name").textContent = "Now add the matching " + (Object.values(pendingModel).some((v) => v.json) ? ".npz" : ".json") + " file."; return; }
    const [stem, v] = done; delete pendingModel[stem];
    let meta; try { meta = JSON.parse(v.json); } catch (e) { status("The .json file is not a model file: " + e.message, "err"); return; }
    if (!meta.method_name || !meta.nu_min) { status("The .json file does not look like a model saved by the MILS Calibration Workbench.", "err"); return; }
    const safe = safeName(stem).replace(/\.+/g, "_");
    addModel({ stem: safe, meta, json: v.json, npz: v.npz, names: null, source: "file", label: `${stem} (loaded file)` });
    $("mw-model-name").textContent = `${stem}.json + .npz`;
    log(`Model loaded from files: ${stem}  (${fmtMeta(meta)})`);
    status("Model loaded. Now choose the spectra of the unknown samples.", "ok");
  }, true);
  fileSource("mw-pspec", ([f]) => { pspec = f; $("mw-pspec-name").textContent = f.label; pred = null; drawPredict(); });
  $("mw-puse").addEventListener("change", () => {
    const v = $("mw-puse").value; $("mw-puse").value = "";
    if (v === "train") { if (!spec) { status("No calibration data loaded.", "err"); return; } pspec = { ...spec, label: spec.label + " (the loaded calibration spectra)" }; $("mw-pspec-name").textContent = pspec.label; pred = null; drawPredict(); return; }
    if (!v) return;
    const ex = JSON.parse(v);
    fetch(BASE + "data/" + ex.spec + "?v=" + VER).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((buf) => { pspec = { name: ex.spec, buf, label: ex.label + " (example)" }; $("mw-pspec-name").textContent = pspec.label; pred = null; drawPredict(); })
      .catch((e) => status("Could not download the example: " + e.message, "err"));
  });
  $("mw-predict").addEventListener("click", () => {
    if (!ready) { status("The workbench is still starting …"); return; }
    if (busy) { status("Please wait for the current calculation to finish, or press Stop."); return; }
    const m = models[modelSel];
    if (!m || !pspec) { status("Select both a model and a spectra file.", "err"); return; }
    status("Predicting …");
    startJob("predict", { stem: m.stem, json: m.json, npz: m.npz.slice(0), specName: "unk_" + pspec.name, spec: pspec.buf.slice(0), post: $("mw-ppost").value });
  });
  function onPredicted(d) {
    const m = models[modelSel];
    pred = { ...d, model: m, file: pspec.label, post: $("mw-ppost").value };
    log(`Predicted ${d.n_samples} samples using ${d.meta.method_name} / ${d.meta.channel_name} (k=${d.meta.k})`);
    status(`Predicted ${d.n_samples} samples.`, "ok");
    drawPredict();
  }
  function compNames(n) { const m = pred && pred.model; return (m && m.names && m.names.length === n) ? m.names : Array.from({ length: n }, (_, i) => `Comp${i + 1}`); }
  function drawPredict() {
    if ($("mw-p-predict").hidden) return;
    const tb = $("mw-ptable");
    if (!pred) { tb.innerHTML = `<tbody><tr><td class="mw-empty">No prediction yet.</td></tr></tbody>`; $("mw-dl-ptable").hidden = true; if ($("mw-dl-pxlsx")) $("mw-dl-pxlsx").hidden = true; plot($("mw-pplot"), { h: 260, empty: "Predictions appear here" }); return; }
    const n = pred.pred[0] ? pred.pred[0].length : 0, names = compNames(n);
    tb.innerHTML = `<thead><tr><th>Sample</th>${names.map((x) => `<th>${esc(x)}</th>`).join("")}<th>Sum</th></tr></thead><tbody>` +
      pred.pred.map((row, i) => `<tr><td>Sample ${i + 1}</td>${row.map((v) => `<td class="num">${v == null ? "—" : v.toFixed(6)}</td>`).join("")}<td class="num">${row.reduce((a, b) => a + (b || 0), 0).toFixed(4)}</td></tr>`).join("") + "</tbody>";
    $("mw-dl-ptable").hidden = false; if ($("mw-dl-pxlsx")) $("mw-dl-pxlsx").hidden = false;
    const idx = pred.pred.map((_, i) => i + 1);
    plot($("mw-pplot"), { h: 260, title: `Predicted composition (${pred.post})`, xlab: "Sample", ylab: "Predicted fraction", padX: true,
      series: names.map((nm, j) => ({ x: idx, y: pred.pred.map((r) => r[j]), color: COLORS[j % COLORS.length], pts: true, line: true, width: 1, marker: j ? "o" : "", r: j ? 5 : 4 })),
      legend: names.map((nm, j) => [nm, COLORS[j % COLORS.length], j ? "o" : ""]) });
  }
  $("mw-dl-ptable").addEventListener("click", () => {
    if (!pred) return;
    const names = compNames(pred.pred[0].length);
    download(`predictions_${pred.model.stem}.csv`, `# ${info ? info.version : ""}, browser version; model ${pred.model.stem}; spectra: ${pred.file}; post-processing: ${pred.post}\n` + csv([["Sample", ...names], ...pred.pred.map((r, i) => [`Sample ${i + 1}`, ...r])]));
  });

  // ---------------------------------------------------------------- curves shared by Learning Curve and Noise Robustness
  const DASH = ["", "7 4", "2 3", "10 3 2 3"];
  function curveStyle(lab, chs, mes) { return { color: COLORS[mes.indexOf(lab.method) % COLORS.length], dash: DASH[chs.indexOf(lab.channel) % DASH.length] }; }
  function curveKeyHTML(keys, labels, chs, mes) {
    return keys.map((k) => { const st = curveStyle(labels[k], chs, mes); return `<span class="mw-lg"><svg width="28" height="10" aria-hidden="true"><line x1="1" y1="5" x2="27" y2="5" stroke="${st.color}" stroke-width="2.2" stroke-dasharray="${st.dash}"/></svg>${esc(labels[k].method_label)} · ${esc(labels[k].channel_label)}</span>`; }).join("");
  }
  function fillFilters(selCh, selMe, labels) {
    const chs = [...new Set(Object.values(labels).map((l) => l.channel))], mes = [...new Set(Object.values(labels).map((l) => l.method))];
    const lab = (k, f) => (Object.values(labels).find((l) => l[f] === k) || {})[f + "_label"] || k;
    $(selCh).innerHTML = `<option value="All">All</option>` + chs.map((c) => `<option value="${esc(c)}">${esc(lab(c, "channel"))}</option>`).join("");
    $(selMe).innerHTML = `<option value="All">All</option>` + mes.map((c) => `<option value="${esc(c)}">${esc(lab(c, "method"))}</option>`).join("");
  }
  function visibleKeys(res, selCh, selMe) {
    const ch = $(selCh).value || "All", me = $(selMe).value || "All";
    return Object.keys(res.curves).filter((k) => (ch === "All" || res.labels[k].channel === ch) && (me === "All" || res.labels[k].method === me));
  }

  // ---------------------------------------------------------------- Learning Curve tab
  $("mw-lc-run").addEventListener("click", () => {
    if (!ensureData()) return;
    const p = collect(); if (!checkParams(p)) return;
    const n = data.n_samples, lmin = Math.max(2, +$("mw-lc-min").value), lmax = Math.min(+$("mw-lc-max").value, n - 1);
    if (lmin > lmax) { status(`Train size min (${lmin}) > max (${lmax}). Load more data or adjust the range.`, "err"); return; }
    const args = { p, lc: { min: lmin, max: lmax, repeats: +$("mw-lc-rep").value, seed: +$("mw-lc-seed").value } };
    log(`Learning curve started: train sizes ${lmin}–${lmax}, ${args.lc.repeats} repeats, seed ${args.lc.seed}; methods=${p.methods.join(", ")}; representations=${p.channels.join(", ")}; validation=${p.val_mode}`);
    status("Computing the learning curve …");
    lc = null; drawLC();
    startJob("lc", args, "lc");
  });
  function onLC(d) {
    lc = d;
    const s = (performance.now() - runStart) / 1000;
    log(`Learning curve finished in ${s.toFixed(1)} s: ${Object.keys(d.curves).length} curves, train sizes ${d.train_sizes[0]}–${d.train_sizes[d.train_sizes.length - 1]}.`);
    status(`Learning curve finished in ${s.toFixed(1)} s.`, "ok");
    fillFilters("mw-lc-ch", "mw-lc-me", d.labels);
    drawLC();
  }
  function drawLC() {
    if ($("mw-p-lc").hidden) return;
    $("mw-dl-lc").hidden = !lc;
    if (!lc) { plot($("mw-lcplot"), { h: 340, empty: "Press “Compute learning curve”. It uses the methods, representations and validation of tab 3." }); $("mw-lcsel").hidden = true; $("mw-lc-key").innerHTML = ""; return; }
    const keys = visibleKeys(lc, "mw-lc-ch", "mw-lc-me"), band = $("mw-lc-band").checked;
    const chs = [...new Set(Object.values(lc.labels).map((l) => l.channel))], mes = [...new Set(Object.values(lc.labels).map((l) => l.method))];
    const x = lc.train_sizes, series = [];
    keys.forEach((k) => { const st = curveStyle(lc.labels[k], chs, mes), c = lc.curves[k];
      if (band) series.push({ x, y: c.mean, band: [c.q05, c.q95], color: st.color });
      series.push({ x, y: c.mean, color: st.color, dash: st.dash, width: 1.8, pts: true, line: true, r: 2.6 }); });
    plot($("mw-lcplot"), { h: 340, title: `Learning curve: external test ${lc.metric} (mean${band ? ", 5–95 % band" : ""}), ${lc.repeats} repeats`, xlab: "Training set size", ylab: `Test ${lc.metric}`, padX: true, ylog: $("mw-lc-logy").checked, zeroY: !$("mw-lc-logy").checked, series, intX: true });
    $("mw-lc-key").innerHTML = curveKeyHTML(keys, lc.labels, chs, mes);
    const skeys = keys.filter((k) => lc.selected[k] && lc.selected[k].mean.some((v) => v != null));
    $("mw-lcsel").hidden = !skeys.length;
    if (skeys.length) plot($("mw-lcsel"), { h: 260, title: "Selected k (latent variables) vs training set size, mean and 5–95 %", xlab: "Training set size", ylab: "k (LV)", padX: true, zeroY: true, intX: true,
      series: skeys.flatMap((k) => { const st = curveStyle(lc.labels[k], chs, mes), c = lc.selected[k]; return [{ x, y: c.mean, band: [c.q05, c.q95], color: st.color }, { x, y: c.mean, color: st.color, dash: st.dash, pts: true, line: true, r: 2.6 }]; }) });
  }
  ["mw-lc-band", "mw-lc-logy", "mw-lc-ch", "mw-lc-me"].forEach((id) => $(id).addEventListener("change", drawLC));
  $("mw-dl-lc").addEventListener("click", () => {
    if (!lc) return;
    const keys = Object.keys(lc.curves), head = ["Train size"];
    keys.forEach((k) => ["mean", "median", "q05", "q95"].forEach((s) => head.push(`${lc.labels[k].method_label} | ${lc.labels[k].channel_label} ${s}`)));
    download("learning_curve.csv", `# ${info ? info.version : ""}, browser version; data: ${spec ? spec.label : ""}; metric ${lc.metric}; repeats ${lc.repeats}; seed ${lc.seed}; validation ${lc.val_mode}\n` +
      csv([head, ...lc.train_sizes.map((t, i) => [t, ...keys.flatMap((k) => ["mean", "median", "q05", "q95"].map((s) => lc.curves[k][s][i]))])]));
  });

  // ---------------------------------------------------------------- Noise Robustness tab
  $("mw-nz-run").addEventListener("click", () => {
    if (!ensureData()) return;
    const p = collect(); if (!checkParams(p)) return;
    const nzp = { smin: +$("mw-nz-smin").value, smax: +$("mw-nz-smax").value, steps: +$("mw-nz-steps").value, repeats: +$("mw-nz-rep").value, seed: +$("mw-nz-seed").value, log: $("mw-nz-log").checked };
    if (!(nzp.smin > 0) || !(nzp.smax > nzp.smin)) { status("Need 0 < σ min < σ max.", "err"); return; }
    log(`Noise sweep started: σ ${nzp.smin}–${nzp.smax}, ${nzp.steps} steps (${nzp.log ? "log" : "linear"}), ${nzp.repeats} repeats, seed ${nzp.seed}; methods=${p.methods.join(", ")}; representations=${p.channels.join(", ")}; validation=${p.val_mode}`);
    status("Running the noise sweep …");
    nz = null; drawNoise();
    startJob("noise", { p, nz: nzp }, "noise");
  });
  function onNoise(d) {
    nz = d;
    const s = (performance.now() - runStart) / 1000;
    log(`Noise sweep finished in ${s.toFixed(1)} s. Estimated noise floor σ ≈ ${d.noise_floor == null ? "n/a" : d.noise_floor.toExponential(2)}.`);
    status(`Noise sweep finished in ${s.toFixed(1)} s.`, "ok");
    fillFilters("mw-nz-ch", "mw-nz-me", d.labels);
    drawNoise();
  }
  function drawNoise() {
    if ($("mw-p-noise").hidden) return;
    $("mw-dl-nz").hidden = !nz;
    if (!nz) { plot($("mw-nzplot"), { h: 340, empty: "Press “Run noise sweep”. It uses the methods, representations and validation of tab 3." }); $("mw-nz-key").innerHTML = ""; return; }
    const keys = visibleKeys(nz, "mw-nz-ch", "mw-nz-me"), band = $("mw-nz-band").checked;
    const chs = [...new Set(Object.values(nz.labels).map((l) => l.channel))], mes = [...new Set(Object.values(nz.labels).map((l) => l.method))];
    const x = nz.sigmas, series = [];
    keys.forEach((k) => { const st = curveStyle(nz.labels[k], chs, mes), c = nz.curves[k];
      if (band) series.push({ x, y: c.mean, band: [c.q05, c.q95], color: st.color });
      series.push({ x, y: c.mean, color: st.color, dash: st.dash, width: 1.8, pts: true, line: true, r: 2.6 });
      if ($("mw-nz-clean").checked && c.clean != null) series.push({ x: [x[0], x[x.length - 1]], y: [c.clean, c.clean], color: st.color, dash: "1 4", width: 1.2 }); });
    const vlines = $("mw-nz-floor").checked && nz.noise_floor > 0 ? [{ x: nz.noise_floor, label: "noise floor" }] : [];
    plot($("mw-nzplot"), { h: 340, title: `LOO MAE vs added noise σ (mean${band ? ", 5–95 % band" : ""}), ${nz.repeats} repeats${$("mw-nz-clean").checked ? "; dotted: σ = 0" : ""}`, xlab: "Added noise σ (Re and Im)", ylab: "LOO MAE", xlog: nz.log_scale, ylog: $("mw-nz-logy").checked, zeroY: !$("mw-nz-logy").checked, series, vlines });
    $("mw-nz-key").innerHTML = curveKeyHTML(keys, nz.labels, chs, mes) + (nz.noise_floor != null ? `<span class="mw-lg">Estimated noise floor of the data: σ ≈ ${nz.noise_floor.toExponential(2)}</span>` : "");
  }
  ["mw-nz-band", "mw-nz-logy", "mw-nz-floor", "mw-nz-clean", "mw-nz-ch", "mw-nz-me"].forEach((id) => $(id).addEventListener("change", drawNoise));
  $("mw-dl-nz").addEventListener("click", () => {
    if (!nz) return;
    const keys = Object.keys(nz.curves), head = ["sigma"];
    keys.forEach((k) => ["mean", "median", "q05", "q95"].forEach((s) => head.push(`${nz.labels[k].method_label} | ${nz.labels[k].channel_label} ${s}`)));
    download("noise_robustness.csv", `# ${info ? info.version : ""}, browser version; data: ${spec ? spec.label : ""}; repeats ${nz.repeats}; noise floor ${nz.noise_floor}\n# clean (sigma=0) LOO MAE: ${keys.map((k) => `${nz.labels[k].method_label} | ${nz.labels[k].channel_label} = ${nz.curves[k].clean}`).join("; ")}\n` +
      csv([head, ...nz.sigmas.map((sg, i) => [sg, ...keys.flatMap((k) => ["mean", "median", "q05", "q95"].map((s) => nz.curves[k][s][i]))])]));
  });

  // ---------------------------------------------------------------- files made by the desktop export code (Excel, NPZ, ZIP)
  const MIME = { xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", npz: "application/octet-stream", zip: "application/zip", csv: "text/csv" };
  function onFile(d) {
    busy = false; setRunning(false);
    if (!d.name) { status("Nothing to save: select PCR or PLS results.", "err"); return; }
    const name = d.as || d.name;
    dlBlob(name, new Blob([d.bytes], { type: MIME[name.split(".").pop()] || "application/octet-stream" }));
    log(`Saved ${name}`);
    status(`Saved ${name}.`, "ok");
  }
  function fileJob(cmd, args, what) {
    if (!ready) { status("The workbench is still starting …"); return; }
    if (busy) { status("Please wait for the current calculation to finish, or press Stop."); return; }
    status(what + " …");
    busy = true; job = cmd; setRunning(true);
    worker.postMessage({ cmd, args });
  }
  if ($("mw-dl-xlsx")) {
    $("mw-dl-xlsx").addEventListener("click", () => { if (results.length) fileJob("export", { fmt: "xlsx" }, "Writing the Excel file (the first time loads the Excel writer)"); });
    $("mw-dl-npz").addEventListener("click", () => { if (results.length) fileJob("export", { fmt: "npz" }, "Writing the NPZ archive"); });
    $("mw-dl-pxlsx").addEventListener("click", () => { if (pred) fileJob("predxlsx", { as: `predictions_${pred.model.stem}.xlsx` }, "Writing the Excel file"); });
  }

  // ---------------------------------------------------------------- Display tab (desktop: Display)
  const DCOL = ["#5cc8ff", "#ff6b3d", "#6fdc8c", "#f4e04d", "#8a7dff", "#ff4d8a", "#ffb340", "#3cc7ff", "#c7e86f", "#e08cff", "#9ad1ff", "#ffc48a"];
  const dcol = (i) => DCOL[i % DCOL.length];
  let dChecked = [], decomp = {}, decompWait = false;
  function dPopulate() {
    if (!$("mw-p-display")) return;
    dChecked = results.map(() => true); decomp = {};
    const chs = [...new Set(results.map((r) => r.channel))], mes = [...new Set(results.map((r) => r.method))];
    const lab = (k, f) => (results.find((r) => r[f] === k) || {})[f + "_label"] || k;
    $("mw-d-ch").innerHTML = `<option value="All">All</option>` + chs.map((c) => `<option value="${esc(c)}">${esc(lab(c, "channel"))}</option>`).join("");
    $("mw-d-me").innerHTML = `<option value="All">All</option>` + mes.map((c) => `<option value="${esc(c)}">${esc(lab(c, "method"))}</option>`).join("");
    $("mw-d-list").innerHTML = results.length ? results.map((r, i) => `<label data-di="${i}" style="color:${dcol(i)}"><input type="checkbox" data-dchk="${i}" checked> ${esc(r.channel)} / ${esc(r.method)}${r.k > 1 ? " k=" + r.k : ""}  LOO=${r.loo_mae == null ? "n/a" : r.loo_mae.toFixed(5)}</label>`).join("") : `<p class="note">Run the workbench first (tab 4).</p>`;
    dRefresh();
  }
  function dVisible(r) { const ch = $("mw-d-ch").value, me = $("mw-d-me").value; return (ch === "All" || r.channel === ch) && (me === "All" || r.method === me); }
  function dSelected() { return results.map((r, i) => i).filter((i) => dChecked[i] && dVisible(results[i])); }
  function dRefresh() { root.querySelectorAll("[data-di]").forEach((l) => { l.hidden = !dVisible(results[+l.dataset.di]); }); drawDisplay(); }
  function drawDisplay() {
    if (!$("mw-p-display") || $("mw-p-display").hidden) return;
    const grid = $("mw-d-grid"), type = $("mw-d-type").selectedIndex, sel = dSelected();
    grid.innerHTML = "";
    const mk = (span) => { const s = document.createElementNS(SVGNS, "svg"); s.setAttribute("class", "mw-fig"); s.setAttribute("viewBox", "0 0 640 300"); grid.appendChild(s); return s; };
    if (!results.length || !sel.length) { grid.style.gridTemplateColumns = "1fr"; plot(mk(), { h: 300, empty: results.length ? "No results selected." : "Run the workbench, then select results above." }); return; }
    if (type === 0 || type === 3) {               // one plot: comparison bar, or MAE vs k / LV
      grid.style.gridTemplateColumns = "1fr";
      if (type === 0) {
        const rs = sel.map((i) => results[i]);
        const hasMC = rs.every((r) => r.mc_mean != null);
        const ys = rs.map((r) => (hasMC ? r.mc_mean : r.loo_mae));
        const series = [{ bars: true, x: rs.map((_, i) => i), y: ys, colors: sel.map(dcol), err: hasMC ? rs.map((r) => r.mc_sd) : null }];
        if (hasMC) series.push({ x: rs.map((_, i) => i), y: rs.map((r) => r.loo_mae), pts: true, marker: "d", color: "#e7eaf0" });
        plot(mk(), { h: 360, title: hasMC ? "MC mean MAE comparison (± 1σ); ◇ LOO MAE" : "LOO MAE comparison", ylab: hasMC ? "MC mean MAE" : "LOO MAE", zeroY: true, xlim: [-0.6, rs.length - 0.4], xticklabels: rs.map((r) => `${r.method}\n${r.channel}`), series });
      } else {
        const series = [], allx = new Set();
        sel.forEach((i) => { const r = results[i]; const ok = (r.lv_path || []).filter((p) => p[1] != null).sort((a, b) => a[0] - b[0]); if (!ok.length) return;
          ok.forEach((p) => allx.add(p[0]));
          series.push({ x: ok.map((p) => p[0]), y: ok.map((p) => p[1]), color: dcol(i), pts: true, line: true, r: 3 });
          const b = ok.reduce((a, p) => (p[1] < a[1] ? p : a)); series.push({ x: [b[0]], y: [b[1]], pts: true, color: dcol(i), r: 7, marker: "star" }); });
        plot(mk(), { h: 360, title: "LOO MAE versus k / LV  (larger dot: best)", xlab: "# latent variables LV", ylab: "LOO MAE", padX: true, intX: true, series, empty: "Only for PLS and PCR results" });
      }
      return;
    }
    const cols = Math.max(1, Math.min(6, +$("mw-d-cols").value || 2, sel.length));
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    if (type >= 4) {                               // scree / loadings need the full-data decomposition
      const need = sel.filter((i) => !(String(i) in decomp));
      if (need.length) {
        if (!decompWait && !busy) { decompWait = true; busy = true; job = "decomp"; worker.postMessage({ cmd: "decomp", args: { indices: need } }); }
        plot(mk(), { h: 300, empty: "Computing the decomposition …" }); return;
      }
    }
    sel.forEach((i) => {
      const r = results[i], lbl = `${r.channel} / ${r.method}`, svg = mk();
      if (type === 1) {
        if (!r.pred || !data) { plot(svg, { empty: "No prediction data", title: lbl }); return; }
        const C = data.compositions;
        plot(svg, { h: 300, diag: true, title: `${lbl} · LOO MAE=${r.loo_mae == null ? "n/a" : r.loo_mae.toFixed(5)}`, xlab: "True", ylab: "Predicted",
          series: r.names.map((nm, j) => ({ x: C.map((row) => row[j]), y: r.pred.map((row) => row[j]), pts: true, marker: j ? "o" : "", r: j ? 5 : 3.5, color: COLORS[j % COLORS.length] })),
          legend: r.names.map((n, j) => [n, COLORS[j % COLORS.length], j ? "o" : ""]) });
      } else if (type === 2) {
        if (!r.coef) { plot(svg, { empty: "No coef data", title: lbl }); return; }
        plot(svg, { h: 300, title: lbl, xrev: $("mw-xrev").checked, xlab: "Wavenumber / cm⁻¹", ylab: "Coefficient", hline: 0,
          series: r.names.map((n, j) => ({ x: r.coef_nu, y: r.coef.map((row) => row[j]), color: COLORS[j % COLORS.length], width: 1 })), legend: r.names.map((n, j) => [n, COLORS[j % COLORS.length]]) });
      } else {
        const d = decomp[String(i)];
        if (!d) { plot(svg, { empty: "PCR / PLS only (or data unavailable)", title: lbl }); return; }
        if (type === 4) {
          let series, xlab = "component", ylab = "expl. var.", legend = null;
          if (d.kind === "pcr" && d.mode === "reim") { const n = Math.min(8, Math.max(d.ratio_re.length, d.ratio_im.length)), ix = [...Array(n).keys()];
            series = [{ bars: true, bw: 0.4, x: ix.map((k) => k + 0.8), y: d.ratio_re.slice(0, n), color: "#5cc8ff" }, { bars: true, bw: 0.4, x: ix.map((k) => k + 1.2), y: d.ratio_im.slice(0, n), color: "#ff6b3d" }]; legend = [["Re", "#5cc8ff"], ["Im", "#ff6b3d"]]; }
          else if (d.kind === "pcr") { const n = Math.min(8, d.ratio.length); series = [{ bars: true, bw: 0.8, x: [...Array(n).keys()].map((k) => k + 1), y: d.ratio.slice(0, n), color: "#5cc8ff" }]; }
          else { const n = d.yvar.length, ix = [...Array(n).keys()]; xlab = "LV"; ylab = "var.";
            series = [{ bars: true, bw: 0.4, x: ix.map((k) => k + 0.8), y: d.xvar, color: "#5cc8ff" }, { bars: true, bw: 0.4, x: ix.map((k) => k + 1.2), y: d.yvar, color: "#6fdc8c" }]; legend = [["X", "#5cc8ff"], ["Y", "#6fdc8c"]]; }
          const nmax = Math.max(...series.map((s) => s.x.length));
          plot(svg, { h: 300, title: lbl, xlab, ylab, ylim: [0, 1.02], xlim: [0.4, nmax + 0.6], intX: true, series, legend });
        } else {
          const C2 = ["#5cc8ff", "#ff6b3d", "#6fdc8c"], series = [];
          d.load_re.forEach((v, k) => { series.push({ x: d.x, y: v, color: C2[k], width: 1 }); if (d.load_im) series.push({ x: d.x, y: d.load_im[k], color: C2[k], width: 1, dash: "2 3" }); });
          plot(svg, { h: 300, title: lbl + (d.load_im ? "  (dotted: Im)" : ""), xrev: d.x_is_nu && $("mw-xrev").checked, xlab: d.x_is_nu ? "Wavenumber / cm⁻¹" : "index", ylab: d.kind === "pcr" ? "loading" : "weight", hline: 0, series,
            legend: d.load_re.map((_, k) => [(d.kind === "pcr" ? "PC" : "LV") + (k + 1), C2[k]]) });
        }
      }
    });
  }
  function onDecomp(d) { busy = false; decompWait = false; job = null; Object.assign(decomp, d); drawDisplay(); }
  if ($("mw-p-display")) {
    ["mw-d-ch", "mw-d-me"].forEach((id) => $(id).addEventListener("change", dRefresh));
    ["mw-d-type", "mw-d-cols"].forEach((id) => $(id).addEventListener("change", drawDisplay));
    $("mw-d-list").addEventListener("change", (e) => { const c = e.target.closest("[data-dchk]"); if (c) { dChecked[+c.dataset.dchk] = c.checked; drawDisplay(); } });
    $("mw-d-all").addEventListener("click", () => { results.forEach((r, i) => { if (dVisible(r)) dChecked[i] = true; }); root.querySelectorAll("[data-dchk]").forEach((c) => { c.checked = dChecked[+c.dataset.dchk]; }); drawDisplay(); });
    $("mw-d-none").addEventListener("click", () => { results.forEach((r, i) => { if (dVisible(r)) dChecked[i] = false; }); root.querySelectorAll("[data-dchk]").forEach((c) => { c.checked = dChecked[+c.dataset.dchk]; }); drawDisplay(); });
    $("mw-d-csv").addEventListener("click", () => { const sel = dSelected(); if (sel.length) fileJob("decompzip", { indices: sel }, "Writing the decomposition CSV files"); });
    // figure export: the plots of the grid in one SVG, with the page colours written in
    function figureSVG() {
      const svgs = [...$("mw-d-grid").querySelectorAll("svg")]; if (!svgs.length) return null;
      const cols = $("mw-d-grid").style.gridTemplateColumns.startsWith("repeat") ? +$("mw-d-grid").style.gridTemplateColumns.match(/\d+/)[0] : 1;
      const vb = svgs.map((s) => s.getAttribute("viewBox").split(" ").map(Number));
      const cw = Math.max(...vb.map((v) => v[2])), rows = Math.ceil(svgs.length / cols), rh = [];
      for (let r = 0; r < rows; r++) rh.push(Math.max(...vb.slice(r * cols, r * cols + cols).map((v) => v[3])));
      const W = cw * cols, H = rh.reduce((a, b) => a + b, 0), cs = getComputedStyle(root);
      const v = (n) => cs.getPropertyValue(n).trim();
      const css = `text{font-family:${v("--f-body") || "sans-serif"}}.tick,.key{fill:${v("--ink-soft")};font-size:11px}.lab{fill:${v("--ink-soft")};font-size:12px}.ttl{fill:${v("--ink")};font-size:12.5px;font-weight:500}.ax{stroke:${v("--muted")}}.grid{stroke:${v("--rule")};stroke-width:.7}.diag{stroke:${v("--muted")};stroke-dasharray:5 4}`;
      let y = 0, body = "";
      svgs.forEach((s, i) => { const r = Math.floor(i / cols), c = i % cols; if (c === 0 && i) y += rh[r - 1];
        body += `<svg x="${c * cw}" y="${y}" width="${vb[i][2]}" height="${vb[i][3]}" viewBox="${vb[i].join(" ")}">${s.innerHTML}</svg>`; });
      return { W, H, text: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><style>${css}</style><rect width="100%" height="100%" fill="${v("--bg") || "#0b0e13"}"/>${body}</svg>` };
    }
    $("mw-d-svg").addEventListener("click", () => { const f = figureSVG(); if (f) dlBlob("results_display.svg", new Blob([f.text], { type: "image/svg+xml" })); });
    $("mw-d-png").addEventListener("click", () => {
      const f = figureSVG(); if (!f) return;
      const img = new Image(), url = URL.createObjectURL(new Blob([f.text], { type: "image/svg+xml" }));
      img.onload = () => { const k = 2, c = document.createElement("canvas"); c.width = f.W * k; c.height = f.H * k; const g = c.getContext("2d"); g.scale(k, k); g.drawImage(img, 0, 0); URL.revokeObjectURL(url); c.toBlob((b) => dlBlob("results_display.png", b), "image/png"); };
      img.src = url;
    });
  }

  // ---------------------------------------------------------------- start
  $("mw-start").addEventListener("click", () => { status("Starting …"); startWorker(); });
  compModeChanged();
  renderTable();
  renderModels();
  showTab("data");
})();
