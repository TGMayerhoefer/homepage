"""Browser glue for the MILS Calibration Workbench web version.

The calculation modules (spectral_workbench/*) run unchanged. This file only
1. lets them import in Pyodide, which has no processes (serial executor shim),
2. turns uploaded file bytes into the same FusionDataSet the desktop program builds,
3. calls WorkbenchRunner exactly as the desktop Run button does,
4. converts results to plain JSON for the page.
"""
import sys, types, json, math, time
import concurrent.futures as _cf
from concurrent.futures import Future, Executor


class SerialExecutor(Executor):
    """Stand-in for Process/ThreadPoolExecutor: runs each job at once, in order."""
    def __init__(self, *a, **k):
        pass

    def submit(self, fn, *args, **kwargs):
        f = Future()
        try:
            f.set_result(fn(*args, **kwargs))
        except BaseException as e:  # noqa: BLE001
            f.set_exception(e)
        return f

    def shutdown(self, wait=True, *, cancel_futures=False):
        pass


_m = types.ModuleType("concurrent.futures.process")
_m.ProcessPoolExecutor = SerialExecutor
_m.BrokenProcessPool = RuntimeError
sys.modules["concurrent.futures.process"] = _m
_cf.ProcessPoolExecutor = SerialExecutor
import concurrent.futures.thread as _t  # noqa: E402
_t.ThreadPoolExecutor = SerialExecutor
_cf.ThreadPoolExecutor = SerialExecutor

sys.path.insert(0, "/eng")

# learning_curve.py imports a module that v0.40.20 does not ship; an empty stand-in
# lets that import succeed. None of the shipped methods uses it.
try:
    import spectral_workbench.methods.sparse_qcls  # noqa: F401
except ImportError:
    _sq = types.ModuleType("spectral_workbench.methods.sparse_qcls")
    exec("class _SparseQCLSBase:\n    pass\n", _sq.__dict__)
    sys.modules[_sq.__name__] = _sq

import numpy as np  # noqa: E402

# Correction of the per-component error (Thomas asked for it, 2026-12-08). In v0.40.20,
# wb_models.score_per_component compares C_true[:, j] (shape n) with C_pred[:, j:j+1]
# (shape n x 1); NumPy broadcasts this to an n x n table of all sample pairs, so the
# value is not the error of component j. Only the per-component values change; overall
# LOO/MC errors, predictions and coefficients use score_overall and are not affected.
# build.py sets this to True for the pages that carry the fix.
FIX_PER_COMP = True
if FIX_PER_COMP:
    import spectral_workbench.wb_models as _wm

    def _score_per_component(C_true, C_pred, metric="MAE"):
        C_true = np.asarray(C_true, dtype=float)
        C_pred = np.asarray(C_pred, dtype=float)
        return np.array([_wm.score_overall(C_true[:, j], C_pred[:, j], metric)
                         for j in range(C_true.shape[1])])
    _wm.score_per_component = _score_per_component
    import spectral_workbench.parallel as _par
    import spectral_workbench.methods.base as _mb
    _par.score_per_component = _score_per_component
    _mb.score_per_component = _score_per_component

from spectral_workbench.io_utils import build_fusion_dataset, load_spectral_table  # noqa: E402
from spectral_workbench.wb_models import (  # noqa: E402
    WorkbenchParams, PostProcessing, ValidationMode, APP_VERSION)
from spectral_workbench.runner import WorkbenchRunner  # noqa: E402
from spectral_workbench.methods import METHOD_REGISTRY  # noqa: E402
from spectral_workbench.representations import CHANNEL_REGISTRY  # noqa: E402

STATE = {"fds": None, "names": None, "results": [], "raw": []}


def _f(x):
    try:
        x = float(x)
    except (TypeError, ValueError):
        return None
    return x if math.isfinite(x) else None


def _arr(a, decim=None):
    if a is None:
        return None
    a = np.asarray(a, dtype=float)
    if decim and a.ndim >= 1 and a.shape[0] > decim:
        step = int(math.ceil(a.shape[0] / decim))
        a = a[::step]
    return [[_f(v) for v in row] for row in a.tolist()] if a.ndim == 2 else [_f(v) for v in a.tolist()]


def info():
    return json.dumps({
        "version": APP_VERSION,
        "channels": [[k, c.label, bool(c.needs_raman)] for k, c in CHANNEL_REGISTRY.items()],
        "methods": [[k, m.label] for k, m in METHOD_REGISTRY.items()],
        "post": [p.value for p in PostProcessing],
        "val_modes": [v.value for v in ValidationMode],
    })


def load(spec_name, comp_name, nu_min, nu_max, d_nu, data_mode, kk_offset, auto_range=False):
    """Files were written to /data/ by the worker. Mirrors MainWindow._load_data.

    auto_range mirrors _browse_ir: a newly chosen file sets the range fields to the
    file's range, shown (and used) with one decimal like the desktop spin boxes."""
    if auto_range:
        nu_raw, _ = load_spectral_table("/data/" + spec_name)
        nu_min, nu_max = round(float(nu_raw.min()), 1), round(float(nu_raw.max()), 1)
    fds, names = build_fusion_dataset(
        ir_path="/data/" + spec_name,
        nu_min=float(nu_min), nu_max=float(nu_max), d_nu=float(d_nu),
        ir_data_mode=data_mode, ir_kk_offset=float(kk_offset),
        comp_path=("/data/" + comp_name) if comp_name else None,
    )
    STATE.update(fds=fds, names=names, results=[], raw=[])
    nu = fds.ir.nu
    X = fds.ir.spectra
    step = max(1, int(math.ceil(nu.size / 1200)))  # thinned copy, for drawing only
    return json.dumps({
        "file": spec_name,
        "n_samples": int(fds.n_samples),
        "n_components": int(fds.n_components),
        "names": list(names),
        "nu_first": float(nu[0]), "nu_last": float(nu[-1]),
        "d_nu": float(nu[1] - nu[0]), "n_points": int(nu.size),
        "nu_min": float(nu_min), "nu_max": float(nu_max),
        "raw_range": [float(fds.ir.nu_raw.min()), float(fds.ir.nu_raw.max())],
        "compositions": _arr(fds.compositions),
        "plot": {"nu": _arr(nu[::step]), "re": _arr(X.real[:, ::step]), "im": _arr(X.imag[:, ::step])},
    })


def run(p_json, progress):
    """Mirrors MainWindow._collect_params + _run_clicked (single clean dataset)."""
    fds = STATE["fds"]
    if fds is None:
        raise ValueError("Load data first.")
    p = json.loads(p_json)
    params = _params(p)
    out, raw = [], []
    names = STATE["names"]

    def on_result(r):
        d = _result_json(r, names)
        out.append(d)
        raw.append(r)
        progress("result", json.dumps(d))

    def on_err(tb):
        raise RuntimeError(tb)

    t0 = time.perf_counter()
    WorkbenchRunner(fds, params).run(
        lambda msg, cur, tot: progress("progress", json.dumps([msg, cur, tot])),
        on_result, lambda rs: None, on_err)
    STATE["results"] = out
    STATE["raw"] = raw
    STATE["params"] = p
    return json.dumps({"n": len(out), "seconds": time.perf_counter() - t0})


def _params(p):
    """Mirrors MainWindow._collect_params."""
    pp = next((x for x in PostProcessing if x.value == p["post"]), PostProcessing.RAW)
    return WorkbenchParams(
        channel_names=list(p["channels"]),
        transform_names=["none"],
        method_names=list(p["methods"]),
        post_processing=pp,
        metric=p["metric"],
        apply_ec=bool(p["ec"]),
        validation_mode=p["val_mode"],
        mc_splits=int(p["mc_splits"]),
        mc_train_size=int(p["mc_train"]),
        mc_seed=int(p["mc_seed"]),
        inner_mc_splits=int(p["inner_splits"]),
        inner_mc_seed=int(p["inner_seed"]),
        n_workers=1,
        preprocessing=[],
        data_mode=p["data_mode"],
        method_params={mn: {"n_lv": int(p["max_lv"])} for mn in ["pls1", "pls2", "pcr_complex"]},
    )


def _result_json(r, names):
    lab = CHANNEL_REGISTRY[r.channel_name].label if r.channel_name in CHANNEL_REGISTRY else r.channel_name
    mlab = METHOD_REGISTRY[r.method_name].label if r.method_name in METHOD_REGISTRY else r.method_name
    return {
        "channel": r.channel_name, "channel_label": lab,
        "method": r.method_name, "method_label": " ".join(mlab.split()),
        "k": int(r.k) if r.k is not None else None, "k_summary": r.k_summary or "",
        "ec": bool(r.ec_applied),
        "loo_mae": _f(r.loo_mae), "loo_rmse": _f(r.loo_rmse), "loo_r2": _f(r.loo_r2),
        "closure_mae": _f(r.closure_mae),
        "mc_mean": _f(r.mc_mean_mae), "mc_sd": _f(r.mc_sd_mae),
        "mc_q05": _f(r.mc_q05_mae), "mc_q95": _f(r.mc_q95_mae),
        "mc_scores": [_f(v) for v in (r.mc_split_scores or [])],
        "status": r.status, "seconds": _f(r.wall_seconds),
        "pred": _arr(r.pred_matrix),
        "mc_pred_mean": _arr(r.mc_sample_mean), "mc_pred_sd": _arr(r.mc_sample_sd),
        "coef": _arr(r.coef_matrix, decim=2400), "coef_nu": _arr(r.nu_axis, decim=2400),
        "lv_path": [[int(a), _f(b)] for a, b in (r.lv_loo_path or [])],
        "names": list(names),
    }


# ------------------------------------------------------------------ Predict tab

def save_model_mem(index, stem):
    """Mirrors MainWindow._save_selected_model: writes /models/<stem>.json + .npz."""
    from spectral_workbench.model_io import save_model, load_model_meta
    import os
    os.makedirs("/models", exist_ok=True)
    r = STATE["raw"][int(index)]
    params = _params(STATE["params"])
    me_p = params.method_params.get(r.method_name, {})
    me_p["nu"] = STATE["fds"].ir.nu
    me_p["n_lv"] = r.k
    json_path, npz_path = save_model(r, STATE["fds"], me_p, "/models/" + stem + ".json")
    meta = load_model_meta(json_path)
    meta["component_names"] = list(STATE["names"])
    return json.dumps({"stem": stem, "json": json_path, "npz": npz_path, "meta": meta})


def model_meta(stem):
    from spectral_workbench.model_io import load_model_meta
    return json.dumps(load_model_meta("/models/" + stem + ".json"))


def predict(stem, spec_name, post):
    """Mirrors MainWindow._run_prediction."""
    from spectral_workbench.model_io import load_model_meta, predict_from_model
    json_path = "/models/" + stem + ".json"
    meta = load_model_meta(json_path)
    fds_new, _ = build_fusion_dataset(
        ir_path="/data/" + spec_name,
        nu_min=meta["nu_min"], nu_max=meta["nu_max"], d_nu=meta["d_nu"],
        comp_path=None,
    )
    X_new = fds_new.ir.spectra
    nu_new = fds_new.ir.nu
    C_pred = predict_from_model(json_path, X_new, nu_new, post.lower())
    STATE["pred"] = C_pred
    return json.dumps({"pred": _arr(C_pred), "meta": meta,
                       "n_samples": int(C_pred.shape[0])})


# ------------------------------------------------------------ Learning Curve tab

def _key(k):
    return "|".join(k)


def learning_curve(p_json, lc_json, progress):
    """Mirrors MainWindow._run_lc."""
    from spectral_workbench.learning_curve import compute_learning_curve
    fds = STATE["fds"]
    if fds is None:
        raise ValueError("Load data first.")
    params = _params(json.loads(p_json))
    lc = json.loads(lc_json)
    n = fds.n_samples
    lc_min = max(2, int(lc["min"]))
    lc_max = min(int(lc["max"]), n - 1)
    if lc_min > lc_max:
        raise ValueError(f"Train size min ({lc_min}) > max ({lc_max}). "
                         "Load more data or adjust the range.")
    t0 = time.perf_counter()
    r = compute_learning_curve(
        fds=fds, params=params, train_min=lc_min, train_max=lc_max,
        repeats=int(lc["repeats"]), seed=int(lc["seed"]),
        progress_callback=lambda pct, msg: progress("progress", json.dumps([msg, pct, 100])),
    )
    return json.dumps({
        "train_sizes": [int(v) for v in r["train_sizes"]],
        "curves": {_key(k): {s: _arr(v[s]) for s in ("mean", "median", "q05", "q95")}
                   for k, v in r["curves"].items()},
        "selected": {_key(k): {**{s: _arr(v[s]) for s in ("mean", "median", "q05", "q95")},
                               "raw": v["raw"]}
                     for k, v in r["selected_n"].items()},
        "labels": _labels(r["curves"].keys()),
        "repeats": r["repeats"], "seed": r["seed"], "metric": r["metric"],
        "val_mode": r["val_mode"], "seconds": time.perf_counter() - t0,
    })


def _labels(keys):
    out = {}
    for me, ch, tr in keys:
        cl = CHANNEL_REGISTRY[ch].label if ch in CHANNEL_REGISTRY else ch
        ml = METHOD_REGISTRY[me].label if me in METHOD_REGISTRY else me
        out[_key((me, ch, tr))] = {"method": me, "channel": ch,
                                   "method_label": " ".join(ml.split()), "channel_label": cl}
    return out


# --------------------------------------------------------- Noise Robustness tab

def noise(p_json, nz_json, progress):
    """Mirrors MainWindow._run_noise."""
    from spectral_workbench.noise_robustness import compute_noise_robustness
    fds = STATE["fds"]
    if fds is None:
        raise ValueError("Load data first.")
    params = _params(json.loads(p_json))
    nz = json.loads(nz_json)
    s_min, s_max = float(nz["smin"]), float(nz["smax"])
    if s_min <= 0 or s_max <= s_min:
        raise ValueError("Need 0 < σ min < σ max.")
    t0 = time.perf_counter()
    r = compute_noise_robustness(
        fds=fds, params=params, sigma_min=s_min, sigma_max=s_max,
        n_steps=int(nz["steps"]), log_scale=bool(nz["log"]),
        repeats=int(nz["repeats"]), seed=int(nz["seed"]),
        progress_callback=lambda pct, msg: progress("progress", json.dumps([msg, pct, 100])),
    )
    return json.dumps({
        "sigmas": _arr(r["sigmas"]),
        "noise_floor": _f(r["noise_floor"]),
        "curves": {_key(k): {**{s: _arr(v[s]) for s in ("mean", "median", "q05", "q95")},
                             "clean": _f(v["clean_mae"])}
                   for k, v in r["curves"].items()},
        "labels": _labels(r["curves"].keys()),
        "repeats": r["repeats"], "log_scale": r["log_scale"],
        "seconds": time.perf_counter() - t0,
    })


# ------------------------------------------------------------- Excel / NPZ export

def _ensure_openpyxl():
    """openpyxl is not part of Pyodide; the worker supplies its two pure-Python
    wheels (openpyxl 3.1.5, et_xmlfile 2.0.0) in /wheels on first use."""
    try:
        import openpyxl  # noqa: F401
        return
    except ImportError:
        pass
    import os, zipfile
    os.makedirs("/pylib", exist_ok=True)
    for f in sorted(os.listdir("/wheels")):
        if f.endswith(".whl"):
            zipfile.ZipFile("/wheels/" + f).extractall("/pylib")
    if "/pylib" not in sys.path:
        sys.path.insert(0, "/pylib")
    import importlib
    importlib.invalidate_caches()
    import openpyxl  # noqa: F401


def export_results(fmt):
    """Mirrors MainWindow._export_results (export.py: export_excel / export_npz / export_csv)."""
    import os
    from spectral_workbench.export import export_csv, export_excel, export_npz
    os.makedirs("/out", exist_ok=True)
    path = "/out/spectral_workbench_results." + fmt
    if fmt == "xlsx":
        _ensure_openpyxl()
        export_excel(STATE["raw"], path, STATE["names"])
    elif fmt == "npz":
        export_npz(STATE["raw"], path)
    else:
        export_csv(STATE["raw"], path)
    return path


def export_predictions_xlsx():
    """Mirrors MainWindow._export_predictions(xlsx): pandas DataFrame with columns
    Comp1.. and index named 'sample', written with to_excel (pandas' layout:
    bold bordered header, index in column A)."""
    import os
    _ensure_openpyxl()
    from openpyxl import Workbook
    from openpyxl.styles import Font, Border, Side, Alignment
    C = STATE["pred"]
    wb = Workbook()
    ws = wb.active
    ws.title = "Sheet1"
    thin = Side(style="thin")
    head = ["sample"] + [f"Comp{i+1}" for i in range(C.shape[1])]
    for j, h in enumerate(head, 1):
        c = ws.cell(row=1, column=j, value=h)
        c.font = Font(bold=True)
        c.border = Border(left=thin, right=thin, top=thin, bottom=thin)
        c.alignment = Alignment(horizontal="center", vertical="top")
    for i in range(C.shape[0]):
        c = ws.cell(row=i + 2, column=1, value=i)
        c.font = Font(bold=True)
        c.border = Border(left=thin, right=thin, top=thin, bottom=thin)
        for j in range(C.shape[1]):
            ws.cell(row=i + 2, column=j + 2, value=float(C[i, j]))
    os.makedirs("/out", exist_ok=True)
    wb.save("/out/predictions.xlsx")
    return "/out/predictions.xlsx"


# ------------------------------------------------------------------ Display tab

def _decomp_kind(r):
    """Mirrors MainWindow._decomp_kind."""
    m = (getattr(r, "method_name", "") or "").lower()
    if m.startswith("pls"):
        return "pls", None
    if m.startswith("pcr"):
        mode = "reim" if ("reim" in m or "re/im" in m or "re_im" in m) else "complex"
        return "pcr", mode
    return None, None


def _decomp_data(r):
    """Mirrors MainWindow._decomp_channel_matrix + _disp_decomp_data."""
    from spectral_workbench.algorithms.decomposition_diag import pca_diagnostics, pls_diagnostics
    kind, mode = _decomp_kind(r)
    if kind is None:
        return None
    fds = STATE["fds"]
    cn = getattr(r, "channel_name", None)
    if fds is None or cn not in CHANNEL_REGISTRY:
        return None
    try:
        X, nu = CHANNEL_REGISTRY[cn].transform(fds, None)
        X, nu = np.asarray(X), np.asarray(nu)
    except Exception:
        return None
    k = max(1, int(getattr(r, "k", 0) or 4))
    try:
        if kind == "pcr":
            d = pca_diagnostics(np.asarray(X), k, mode=mode)
            d["kind"] = "pcr"; d["nu"] = nu
            return d
        C = fds.compositions
        d = pls_diagnostics(np.asarray(X), np.asarray(C)[:, 0], k)
        d["kind"] = "pls"; d["nu"] = nu
        return d
    except Exception:
        return None


def decomposition(indices_json):
    """Scree and loadings/weights of the selected PCR/PLS rows, for drawing."""
    out = {}
    for i in json.loads(indices_json):
        d = _decomp_data(STATE["raw"][int(i)])
        if d is None:
            out[str(i)] = None
            continue
        e = {"kind": d["kind"]}
        if d["kind"] == "pcr":
            e["mode"] = d["mode"]
            if d["mode"] == "reim":
                e["ratio_re"] = _arr(d["explained_variance_ratio_re"])
                e["ratio_im"] = _arr(d["explained_variance_ratio_im"])
            else:
                e["ratio"] = _arr(d["explained_variance_ratio"])
            M = np.asarray(d["loadings"])
        else:
            e["xvar"] = _arr(d["x_variance_ratio"])
            e["yvar"] = _arr(d["y_variance_ratio"])
            M = np.asarray(d["weights"])
        nu = d.get("nu")
        use_nu = nu is not None and M.ndim == 2 and len(nu) == M.shape[1]
        M2 = M[:2] if M.ndim == 2 else np.zeros((0, 0))
        step = max(1, int(math.ceil((M2.shape[1] if M2.ndim == 2 else 1) / 2400)))
        e["x"] = _arr((np.asarray(nu) if use_nu else np.arange(M2.shape[1] if M2.ndim == 2 else 0))[::step])
        e["x_is_nu"] = bool(use_nu)
        e["load_re"] = [_arr(np.real(v)[::step]) for v in M2]
        e["load_im"] = [_arr(np.imag(v)[::step]) for v in M2] if np.iscomplexobj(M2) else None
        out[str(i)] = e
    return json.dumps(out)


def decomposition_zip(indices_json):
    """Mirrors MainWindow._disp_export_decomp_csv; the CSV files go into one ZIP
    instead of a chosen folder."""
    import os, zipfile
    os.makedirs("/out/decomp", exist_ok=True)
    for f in os.listdir("/out/decomp"):
        os.remove("/out/decomp/" + f)
    saved = []
    for i in json.loads(indices_json):
        r = STATE["raw"][int(i)]
        d = _decomp_data(r)
        if d is None:
            continue
        base = f"{r.channel_name}_{r.method_name}".replace(" ", "_")
        if d["kind"] == "pcr":
            if d["mode"] == "reim":
                var = np.column_stack([
                    np.arange(1, len(d["explained_variance_ratio_re"]) + 1),
                    d["explained_variance_ratio_re"],
                    d["explained_variance_ratio_im"]])
                vhdr = "component,explained_variance_re,explained_variance_im"
            else:
                evr = d["explained_variance_ratio"]
                var = np.column_stack([np.arange(1, len(evr) + 1), evr,
                                       d["cumulative_variance"]])
                vhdr = "component,explained_variance,cumulative_variance"
            L = np.asarray(d["loadings"])
            nu = d.get("nu")
            xcol = (np.asarray(nu) if nu is not None and len(nu) == L.shape[1]
                    else np.arange(L.shape[1]))
            if np.iscomplexobj(L):
                lod = np.column_stack([xcol] +
                    [f for i2 in range(L.shape[0])
                     for f in (np.real(L[i2]), np.imag(L[i2]))])
                lhdr = "wavenumber," + ",".join(
                    f"PC{i2+1}_re,PC{i2+1}_im" for i2 in range(L.shape[0]))
            else:
                lod = np.column_stack([xcol, L.T])
                lhdr = "wavenumber," + ",".join(
                    f"PC{i2+1}" for i2 in range(L.shape[0]))
        else:
            xv = d["x_variance_ratio"]; yv = d["y_variance_ratio"]
            var = np.column_stack([np.arange(1, len(yv) + 1), xv, yv,
                                   d["cumulative_y_variance"]])
            vhdr = "latent_variable,x_variance,y_variance,cumulative_y_variance"
            W = np.asarray(d["weights"]); nu = d.get("nu")
            xcol = (np.asarray(nu) if nu is not None and len(nu) == W.shape[1]
                    else np.arange(W.shape[1]))
            if np.iscomplexobj(W):
                lod = np.column_stack([xcol] +
                    [f for i2 in range(W.shape[0])
                     for f in (np.real(W[i2]), np.imag(W[i2]))])
                lhdr = "wavenumber," + ",".join(
                    f"LV{i2+1}_re,LV{i2+1}_im" for i2 in range(W.shape[0]))
            else:
                lod = np.column_stack([xcol, W.T])
                lhdr = "wavenumber," + ",".join(
                    f"LV{i2+1}" for i2 in range(W.shape[0]))
        np.savetxt(f"/out/decomp/{base}_variance.csv", var, delimiter=",", header=vhdr, comments="")
        np.savetxt(f"/out/decomp/{base}_loadings.csv", np.real(lod), delimiter=",", header=lhdr, comments="")
        saved += [f"{base}_variance.csv", f"{base}_loadings.csv"]
    if not saved:
        return ""
    with zipfile.ZipFile("/out/decomposition_csv.zip", "w", zipfile.ZIP_DEFLATED) as z:
        for f in saved:
            z.write("/out/decomp/" + f, f)
    return "/out/decomposition_csv.zip"
