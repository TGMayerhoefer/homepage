/* MILS Calibration Workbench, browser version: calculation worker.
   Loads the self-hosted Pyodide runtime, numpy and scipy, the unchanged
   spectral_workbench calculation modules (engine.zip) and bridge.py.
   Nothing leaves the visitor's computer: files are read locally and passed in here. */
"use strict";
const BASE = new URL("./", self.location.href).href;     // .../assets/mils/
let py = null, bridge = null;

function post(type, data) { self.postMessage({ type, data }); }

const CDN = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";

async function init(ver, engine) {
  post("status", "Loading the Python runtime …");
  // Live site: self-hosted runtime. Preview builds (engine "files"): the same Pyodide release from its CDN.
  const PY = engine === "files" ? CDN : BASE + "../pyodide/";
  importScripts(PY + "pyodide.js");
  py = await loadPyodide({ indexURL: PY });
  post("status", "Loading numpy and scipy …");
  await py.loadPackage(["numpy", "scipy"], { messageCallback: () => {} });
  post("status", "Loading the workbench modules …");
  const br = await fetch(BASE + "bridge.py?v=" + ver).then(r => r.text());
  if (engine === "files") {
    // the same modules as engine.zip, as individual .py files listed in engine/manifest.json
    const list = await fetch(BASE + "engine/manifest.json?v=" + ver).then(r => r.json());
    const texts = await Promise.all(list.map(f => fetch(BASE + "engine/" + f + "?v=" + ver).then(r => { if (!r.ok) throw new Error(f + ": " + r.status); return r.text(); })));
    list.forEach((f, i) => {
      const parts = ("/eng/" + f).split("/"); let d = "";
      for (const part of parts.slice(1, -1)) { d += "/" + part; try { py.FS.mkdir(d); } catch (e) { /* exists */ } }
      py.FS.writeFile("/eng/" + f, texts[i]);
    });
  } else {
    const zip = await fetch(BASE + "engine.zip?v=" + ver).then(r => r.arrayBuffer());
    py.FS.writeFile("/engine.zip", new Uint8Array(zip));
    py.runPython("import zipfile; zipfile.ZipFile('/engine.zip').extractall('/eng')");
  }
  try { py.FS.mkdir("/data"); } catch (e) { /* exists */ }
  py.FS.writeFile("/bridge.py", br);
  py.runPython("import sys; sys.path.insert(0, '/'); import bridge");
  bridge = py.pyimport("bridge");
  post("ready", JSON.parse(bridge.info()));
}

const WHEELS = ["openpyxl-3.1.5-py2.py3-none-any.whl", "et_xmlfile-2.0.0-py3-none-any.whl"];
let wheelsDone = false;
async function wheels() {     // openpyxl for Excel files, loaded on first use (pure Python, not part of Pyodide)
  if (wheelsDone) return;
  try { py.FS.mkdir("/wheels"); } catch (e) { /* exists */ }
  for (const w of WHEELS) {
    const b = await fetch(BASE + "wheels/" + w).then((r) => { if (!r.ok) throw new Error(w + ": " + r.status); return r.arrayBuffer(); });
    py.FS.writeFile("/wheels/" + w, new Uint8Array(b));
  }
  wheelsDone = true;
}

function pyErr(e) {
  const s = String(e && e.message || e);
  const lines = s.trim().split("\n");
  return { short: lines[lines.length - 1], full: s };
}

self.onmessage = async (ev) => {
  const { cmd, args } = ev.data;
  try {
    if (cmd === "init") { await init(args.ver, args.engine); return; }
    if (cmd === "load") {
      py.FS.writeFile("/data/" + args.specName, new Uint8Array(args.spec));
      if (args.compName) py.FS.writeFile("/data/" + args.compName, new Uint8Array(args.comp));
      const out = bridge.load(args.specName, args.compName || null, args.nuMin, args.nuMax, args.dNu, args.dataMode, args.kk, !!args.auto);
      post("loaded", JSON.parse(out));
      return;
    }
    const cb = (kind, payload) => post(kind, JSON.parse(payload));
    if (cmd === "run") {
      const out = bridge.run(JSON.stringify(args), cb);
      post("done", JSON.parse(out));
      return;
    }
    if (cmd === "save") {          // fit the selected result on all samples and keep it as a model (JSON + NPZ)
      const out = JSON.parse(bridge.save_model_mem(args.index, args.stem));
      const json = py.FS.readFile(out.json, { encoding: "utf8" });
      const npz = py.FS.readFile(out.npz);
      post("saved", { stem: args.stem, meta: out.meta, json, npz: npz.buffer });
      return;
    }
    if (cmd === "predict") {       // the model files travel with each request, so a restart loses nothing
      try { py.FS.mkdir("/models"); } catch (e) { /* exists */ }
      py.FS.writeFile("/models/" + args.stem + ".json", args.json);
      py.FS.writeFile("/models/" + args.stem + ".npz", new Uint8Array(args.npz));
      py.FS.writeFile("/data/" + args.specName, new Uint8Array(args.spec));
      post("predicted", JSON.parse(bridge.predict(args.stem, args.specName, args.post)));
      return;
    }
    if (cmd === "modelmeta") {
      try { py.FS.mkdir("/models"); } catch (e) { /* exists */ }
      py.FS.writeFile("/models/" + args.stem + ".json", args.json);
      post("modelmeta", { stem: args.stem, meta: JSON.parse(bridge.model_meta(args.stem)) });
      return;
    }
    if (cmd === "export" || cmd === "predxlsx" || cmd === "decompzip") {   // files made by the desktop export code
      if ((cmd === "export" && args.fmt === "xlsx") || cmd === "predxlsx") await wheels();
      const path = cmd === "export" ? bridge.export_results(args.fmt)
        : cmd === "predxlsx" ? bridge.export_predictions_xlsx() : bridge.decomposition_zip(JSON.stringify(args.indices));
      if (!path) { post("file", { name: null }); return; }
      const bytes = py.FS.readFile(path);
      post("file", { name: path.split("/").pop(), bytes: bytes.buffer, as: args.as || null });
      return;
    }
    if (cmd === "decomp") {
      post("decomp", JSON.parse(bridge.decomposition(JSON.stringify(args.indices))));
      return;
    }
    if (cmd === "lc") {
      post("lcdone", JSON.parse(bridge.learning_curve(JSON.stringify(args.p), JSON.stringify(args.lc), cb)));
      return;
    }
    if (cmd === "noise") {
      post("noisedone", JSON.parse(bridge.noise(JSON.stringify(args.p), JSON.stringify(args.nz), cb)));
      return;
    }
  } catch (e) {
    post("error", { cmd, ...pyErr(e) });
  }
};
