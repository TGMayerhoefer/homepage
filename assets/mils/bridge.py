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
