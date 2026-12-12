"""
Pipeline penelitian: Sistem Peringatan Dini Banjir Jawa Barat Berbasis AI
Data: Saputra dkk. (2026), Mendeley Data, doi:10.17632/d7j3s64vvr.3
      + kelembapan tanah harian Open-Meteo (ambil_kelembapan_tanah.py)

Urutan mengikuti Metode di proposal:
  1. Pengumpulan data
  2. Pemrosesan data (stasiun missing > 30% dibuang, fitur, split per tahun)
  3. Random Forest vs XGBoost (pembobotan kelas, tuning TimeSeriesSplit),
     presisi / recall / F1 / PR-AUC, uji McNemar
  4. Model terpilih disimpan (.joblib) untuk website

Pakai:
  pip install pandas numpy scikit-learn xgboost scipy matplotlib joblib openpyxl
  python pipeline_banjir_jabar.py --data-dir "<folder hasil unzip Mendeley>" \
         --soil kelembapan_tanah_openmeteo.csv --out hasil
"""
import argparse
import json
import os

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.stats import binomtest, chi2
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (average_precision_score, confusion_matrix,
                             f1_score, precision_recall_curve,
                             precision_score, recall_score)
from sklearn.model_selection import ParameterGrid, TimeSeriesSplit
from xgboost import XGBClassifier

MISSING_MAX = 0.30
TRAIN_YEARS, VAL_YEAR, TEST_YEAR = [2020, 2021, 2022, 2023], 2024, 2025
SEEDS = [0, 1, 2, 3, 4]
N_SPLITS_CV = 4
RAIN_FEATS = ["ch_h0", "ch_h1", "ch_h2", "ch_h3", "akum_3", "akum_7", "akum_30"]
RF_GRID = {"n_estimators": [300], "max_depth": [6, 10, None],
           "min_samples_leaf": [5, 20, 50], "max_features": ["sqrt"]}
XGB_GRID = {"n_estimators": [200, 500], "max_depth": [3, 5],
            "learning_rate": [0.03, 0.1], "subsample": [0.8],
            "colsample_bytree": [0.8], "min_child_weight": [1, 10]}

# nama kab/kota di file kejadian banjir -> nama di metadata stasiun
EVENT2META = {
    "Bandung": "Kab. Bandung", "Bandung_City": "Kota Bandung", "Banjar_City": "Kota Banjar",
    "Bekasi": "Kab. Bekasi", "Bekasi_City": "Kota Bekasi", "Bogor": "Kab. Bogor",
    "Bogor_City": "Kota Bogor", "Ciamis": "Kab. Ciamis", "Cianjur": "Kab. Cianjur",
    "Cimahi_City": "Kota Cimahi", "Cirebon": "Kab. Cirebon", "Cirebon_City": "Kota Cirebon",
    "Depok_City": "Kota Depok", "Garut": "Kab. Garut", "Indramayu": "Kab. Indramayu",
    "Karawang": "Kab. Karawang", "Kuningan": "Kab. Kuningan", "Majalengka": "Kab. Majalengka",
    "Pangandaran": "Kab. Pangandaran", "Purwakarta": "Kab. Purwakarta", "Subang": "Kab. Subang",
    "Sukabumi": "Kab. Sukabumi", "Sukabumi_City": "Kota Sukabumi", "Sumedang": "Kab. Sumedang",
    "Tasikmalaya": "Kab. Tasikmalaya", "Tasikmalaya_City": "Kota Tasikmalaya",
    "West_Bandung": "Kab. Bandung Barat",
}


def P(d, f):
    return os.path.join(d, f)


# ------------------------------------------------------------------ 1-2
def load_and_build(data_dir, soil_csv):
    info = {}
    R = pd.read_excel(P(data_dir, "01_Data-Ch-Jabar-2020-2025.xlsx"), sheet_name="DATA")
    R = R.set_index("Date")
    R.index = pd.to_datetime(R.index)
    R.columns = R.columns.astype(str).str.strip()
    raw = R.copy()
    R = R.apply(pd.to_numeric, errors="coerce")       # sel berkode "R" -> NaN
    info["sel_non_angka_jadi_nan"] = int((raw.notna() & R.isna()).sum().sum())
    info["jumlah_hari"] = int(len(R))

    M = pd.read_excel(P(data_dir, "02_West_Java_Rainfall_Station_Metadata_Lengkap.xlsx"))
    M["Rainfall_station"] = M["Rainfall_station"].astype(str).str.strip()
    # satu nama di metadata beda dengan header matriks (keduanya Kab. Sumedang)
    M.loc[M.Rainfall_station == "BPBD Sumedang Selatan", "Rainfall_station"] = "Buah Dua"
    assert set(R.columns) == set(M.Rainfall_station), "nama stasiun tidak cocok"
    M = M.set_index("Rainfall_station")

    miss = R.isna().mean()
    keep = miss[miss <= MISSING_MAX].index
    drop = miss[miss > MISSING_MAX]
    info["stasiun_total"] = int(R.shape[1])
    info["stasiun_dibuang"] = {s: {"kab": M.loc[s, "District"], "missing_persen": round(v * 100, 2)}
                               for s, v in drop.sort_values(ascending=False).items()}
    info["stasiun_dipakai"] = int(len(keep))
    info["missing_total_sebelum_persen"] = round(float(R.isna().values.mean() * 100), 2)
    info["missing_total_sesudah_persen"] = round(float(R[keep].isna().values.mean() * 100), 2)
    R = R[keep]

    kab_of = M.loc[keep, "District"]
    kab_rain = R.T.groupby(kab_of).mean().T           # rata-rata stasiun tersedia per kab
    kab_rain.index.name = "tanggal"
    kab_list = list(kab_rain.columns)
    info["kab_tanpa_stasiun_valid"] = sorted(set(M.District) - set(kab_list))
    info["jumlah_kab_dipakai"] = len(kab_list)
    info["stasiun_per_kab"] = kab_of.value_counts().sort_index().to_dict()
    elev = M.loc[keep].groupby("District")["Elev ( m )"].mean()

    # label banjir
    E = pd.read_excel(P(data_dir, "03_Data-Event_Banjir-2020-2025.xlsx"))
    E["tanggal"] = pd.to_datetime(E["Event_Date"].astype(str).str[:10])
    E["kab"] = E["District/City"].map(EVENT2META)
    assert E.kab.notna().all()
    info["kejadian_banjir_total"] = int(len(E))
    info["kejadian_per_tahun"] = E.tanggal.dt.year.value_counts().sort_index().to_dict()
    info["kejadian_per_kab_top10"] = E.kab.value_counts().head(10).to_dict()
    lab = E.drop_duplicates(["kab", "tanggal"])[["kab", "tanggal"]].assign(banjir=1)
    info["kab_hari_banjir_semua_27"] = int(len(lab))
    info["kejadian_hilang_krn_kab_tanpa_stasiun"] = int(E.kab.isin(info["kab_tanpa_stasiun_valid"]).sum())

    df = kab_rain.reset_index().melt(id_vars="tanggal", var_name="kab", value_name="ch")
    df = df.merge(lab, on=["kab", "tanggal"], how="left").fillna({"banjir": 0})
    df["banjir"] = df.banjir.astype(int)
    df = df.sort_values(["kab", "tanggal"]).reset_index(drop=True)
    g = df.groupby("kab")["ch"]
    df["ch_h0"] = df.ch
    for k in (1, 2, 3):
        df[f"ch_h{k}"] = g.shift(k)
    for w in (3, 7, 30):
        df[f"akum_{w}"] = g.transform(lambda s, w=w: s.rolling(w, min_periods=w).sum())
    df["elevasi"] = df.kab.map(elev)
    df["bulan"] = df.tanggal.dt.month
    df["tahun"] = df.tanggal.dt.year

    feats = RAIN_FEATS.copy()
    if soil_csv:
        sm = pd.read_csv(soil_csv, parse_dates=["tanggal"])[["tanggal", "kab", "kelembapan_tanah"]]
        df = df.merge(sm, on=["kab", "tanggal"], how="left")
        info["kelembapan_tanah_kosong_baris"] = int(df.kelembapan_tanah.isna().sum())
        feats.append("kelembapan_tanah")
    feats += ["elevasi", "bulan"]

    info["baris_kab_hari_awal"] = int(len(df))
    info["hari_banjir_awal"] = int(df.banjir.sum())
    info["proporsi_banjir_awal_persen"] = round(float(df.banjir.mean() * 100), 3)
    n0, b0 = len(df), df.banjir.sum()
    df = df.dropna(subset=feats).reset_index(drop=True)
    info["baris_dibuang_nan"] = int(n0 - len(df))
    info["hari_banjir_dibuang_nan"] = int(b0 - df.banjir.sum())
    info["baris_final"] = int(len(df))
    info["hari_banjir_final"] = int(df.banjir.sum())
    info["proporsi_banjir_final_persen"] = round(float(df.banjir.mean() * 100), 3)
    info["banjir_per_bulan"] = df.groupby("bulan").banjir.sum().astype(int).to_dict()
    desc = df.groupby("banjir")[feats].agg(["mean", "std"]).round(3)
    info["fitur_mean_std_per_kelas"] = {f: {"tidak_banjir": [desc.loc[0, (f, "mean")], desc.loc[0, (f, "std")]],
                                            "banjir": [desc.loc[1, (f, "mean")], desc.loc[1, (f, "std")]]}
                                        for f in feats}
    return df, feats, info


# ------------------------------------------------------------------ 3
def make_model(name, params, pw, seed):
    if name == "Random Forest":
        return RandomForestClassifier(class_weight="balanced", n_jobs=-1, random_state=seed, **params)
    return XGBClassifier(scale_pos_weight=pw, eval_metric="aucpr", n_jobs=-1,
                         random_state=seed, tree_method="hist", **params)


def tune(name, grid, X, y, pw):
    tss = TimeSeriesSplit(n_splits=N_SPLITS_CV)
    best = (None, -1.0, None)
    log = []
    for params in ParameterGrid(grid):
        sc = []
        for tr, va in tss.split(X):
            m = make_model(name, params, pw, 0).fit(X.iloc[tr], y.iloc[tr])
            sc.append(average_precision_score(y.iloc[va], m.predict_proba(X.iloc[va])[:, 1]))
        log.append({**params, "pr_auc_cv_mean": float(np.mean(sc)), "pr_auc_cv_std": float(np.std(sc, ddof=1))})
        if np.mean(sc) > best[1]:
            best = (params, float(np.mean(sc)), float(np.std(sc, ddof=1)))
    return best, log


def threshold_f1(y, p):
    pr, rc, th = precision_recall_curve(y, p)
    f1 = 2 * pr * rc / np.clip(pr + rc, 1e-12, None)
    return float(th[int(np.nanargmax(f1[:-1]))])


def evaluate(y, p, thr):
    yh = (p >= thr).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, yh, labels=[0, 1]).ravel()
    return {"presisi": float(precision_score(y, yh, zero_division=0)),
            "recall": float(recall_score(y, yh, zero_division=0)),
            "f1": float(f1_score(y, yh, zero_division=0)),
            "pr_auc": float(average_precision_score(y, p)),
            "akurasi": float((tp + tn) / len(y)),
            "tp": int(tp), "fp": int(fp), "fn": int(fn), "tn": int(tn)}


def mcnemar(y, a, b):
    ca, cb = a == y, b == y
    n01, n10 = int(np.sum(ca & ~cb)), int(np.sum(~ca & cb))
    out = {"rf_benar_xgb_salah": n01, "rf_salah_xgb_benar": n10}
    if n01 + n10 < 25:
        out.update(metode="exact binomial", statistik=None,
                   p_value=float(binomtest(min(n01, n10), n01 + n10, 0.5).pvalue) if n01 + n10 else 1.0)
    else:
        s = (abs(n01 - n10) - 1) ** 2 / (n01 + n10)
        out.update(metode="chi-square, koreksi kontinuitas", statistik=float(s), p_value=float(chi2.sf(s, 1)))
    return out


def run(a):
    os.makedirs(a.out, exist_ok=True)
    df, feats, info = load_and_build(a.data_dir, a.soil)
    info["fitur"] = feats
    df.to_csv(P(a.out, "dataset_fitur.csv"), index=False)

    df = df.sort_values(["tanggal", "kab"]).reset_index(drop=True)
    tr, va, te = df[df.tahun.isin(TRAIN_YEARS)], df[df.tahun == VAL_YEAR], df[df.tahun == TEST_YEAR]
    info["split"] = {k: {"periode": per, "baris": int(len(d)), "hari_banjir": int(d.banjir.sum()),
                         "persen": round(float(d.banjir.mean() * 100), 2)}
                     for k, per, d in (("latih", "2020-2023", tr), ("validasi", "2024", va), ("uji", "2025", te))}
    pw = float((tr.banjir == 0).sum() / (tr.banjir == 1).sum())
    info["scale_pos_weight_xgb"] = round(pw, 3)

    res, pred, prob, models, pred_seed = {}, {}, {}, {}, {}
    for name, grid in (("Random Forest", RF_GRID), ("XGBoost", XGB_GRID)):
        (params, cvm, cvs), log = tune(name, grid, tr[feats], tr.banjir, pw)
        pd.DataFrame(log).to_csv(P(a.out, f"tuning_{name.replace(' ', '_')}.csv"), index=False)
        seeds = []
        for s in SEEDS:
            m = make_model(name, params, pw, s).fit(tr[feats], tr.banjir)
            pv = m.predict_proba(va[feats])[:, 1]
            thr = threshold_f1(va.banjir, pv)
            pt = m.predict_proba(te[feats])[:, 1]
            seeds.append({"ambang": thr, "val": evaluate(va.banjir, pv, thr), "uji": evaluate(te.banjir, pt, thr),
                          "uji_ambang_0_5": evaluate(te.banjir, pt, 0.5)})
            pred_seed.setdefault(name, []).append((pt >= thr).astype(int))
            if s == SEEDS[0]:
                models[name], prob[name], pred[name] = (m, thr), pt, (pt >= thr).astype(int)
        ms = lambda key, part: {"mean": float(np.mean([x[part][key] for x in seeds])),
                                "std": float(np.std([x[part][key] for x in seeds], ddof=1))}
        imp = pd.Series(models[name][0].feature_importances_, index=feats).sort_values(ascending=False)
        res[name] = {
            "param_terbaik": params, "cv_pr_auc_mean": cvm, "cv_pr_auc_std": cvs,
            "ambang": {"mean": float(np.mean([x["ambang"] for x in seeds])),
                       "std": float(np.std([x["ambang"] for x in seeds], ddof=1))},
            "validasi": {k: ms(k, "val") for k in ("presisi", "recall", "f1", "pr_auc")},
            "uji": {k: ms(k, "uji") for k in ("presisi", "recall", "f1", "pr_auc", "akurasi", "tp", "fp", "fn")},
            "uji_ambang_0_5": {k: ms(k, "uji_ambang_0_5") for k in ("presisi", "recall", "f1", "akurasi", "tp", "fp", "fn")},
            "uji_seed0": seeds[0]["uji"], "ambang_seed0": seeds[0]["ambang"],
            "feature_importance_seed0": imp.round(4).to_dict()}
    info["model"] = res
    info["pr_auc_baseline_acak_uji"] = float(te.banjir.mean())
    info["mcnemar_seed0"] = mcnemar(te.banjir.values, pred["Random Forest"], pred["XGBoost"])
    info["mcnemar_per_seed"] = [mcnemar(te.banjir.values, a_, b_)
                                for a_, b_ in zip(pred_seed["Random Forest"], pred_seed["XGBoost"])]

    # per kab di data uji (model terpilih)
    # Model dipilih dari PR-AUC data validasi 2024. Data uji 2025 hanya untuk evaluasi akhir dan uji McNemar.
    best = max(res, key=lambda n: res[n]["validasi"]["pr_auc"]["mean"])
    info["model_terpilih"] = best
    t2 = te.assign(p=pred[best])
    info["uji_per_kab_model_terpilih"] = t2.groupby("kab").apply(
        lambda d: pd.Series({"hari_banjir": int(d.banjir.sum()),
                             "terdeteksi": int(((d.p == 1) & (d.banjir == 1)).sum()),
                             "alarm_palsu": int(((d.p == 1) & (d.banjir == 0)).sum())}),
        include_groups=False).astype(int).to_dict("index")

    joblib.dump({"model": models[best][0], "ambang": models[best][1], "fitur": feats,
                 "elevasi_kab": df.groupby("kab").elevasi.first().to_dict()},
                P(a.out, "model_terpilih.joblib"))

    # grafik
    plt.rcParams.update({"font.family": "serif", "font.size": 10})
    from matplotlib.ticker import FuncFormatter
    koma = FuncFormatter(lambda v, _: f"{v:g}".replace(".", ","))
    fk = lambda v: f"{v:.3f}".replace(".", ",")
    plt.figure(figsize=(6, 4.2))
    for n, p in prob.items():
        pr_, rc_, _ = precision_recall_curve(te.banjir, p)
        plt.plot(rc_, pr_, label=f"{n} (PR-AUC = {fk(average_precision_score(te.banjir, p))})")
    plt.axhline(te.banjir.mean(), ls="--", c="gray", label=f"Tebakan acak ({fk(te.banjir.mean())})")
    plt.xlabel("Recall"); plt.ylabel("Presisi"); plt.xlim(0, 1); plt.ylim(0, 1); plt.legend()
    plt.gca().xaxis.set_major_formatter(koma); plt.gca().yaxis.set_major_formatter(koma)
    plt.tight_layout(); plt.savefig(P(a.out, "gambar_kurva_pr.png"), dpi=300); plt.close()

    lab = {"ch_h0": "CH hari ini", "ch_h1": "CH h-1", "ch_h2": "CH h-2", "ch_h3": "CH h-3",
           "akum_3": "Akumulasi 3 hari", "akum_7": "Akumulasi 7 hari", "akum_30": "Akumulasi 30 hari",
           "kelembapan_tanah": "Kelembapan tanah", "elevasi": "Elevasi rata-rata", "bulan": "Bulan"}
    fig, ax = plt.subplots(1, 2, figsize=(9, 3.8), sharey=False)
    for axx, n in zip(ax, res):
        s = pd.Series(res[n]["feature_importance_seed0"]).sort_values()
        axx.barh([lab[i] for i in s.index], s.values, color="#4C72B0")
        axx.set_title(n); axx.set_xlabel("Tingkat kepentingan fitur"); axx.xaxis.set_major_formatter(koma)
    plt.tight_layout(); plt.savefig(P(a.out, "gambar_kepentingan_fitur.png"), dpi=300); plt.close()

    with open(P(a.out, "results.json"), "w") as f:
        json.dump(info, f, indent=2, ensure_ascii=False,
                  default=lambda o: o.item() if hasattr(o, "item") else str(o))
    print(json.dumps(info, indent=1, ensure_ascii=False, default=str))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", required=True)
    ap.add_argument("--soil", default=None)
    ap.add_argument("--out", default="hasil")
    run(ap.parse_args())
