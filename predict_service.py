# predict_service.py
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import pandas as pd
import joblib
from io import BytesIO
import os
import numpy as np
import logging

log = logging.getLogger("predict_service")
log.setLevel(logging.INFO)

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# artifact paths
MODEL_PATH = os.path.join("models", "pipeline.joblib")
KMEANS_PATH = os.path.join("models", "kmeans.joblib")
SAMPLE_PATH = os.path.join("models", "sample_train.csv")

# attempt to load artifacts at startup
pipeline = None
kmeans = None
model_loaded = False
kmeans_loaded = False

try:
    if os.path.exists(MODEL_PATH):
        pipeline = joblib.load(MODEL_PATH)
        model_loaded = True
        log.info("Loaded pipeline from %s", MODEL_PATH)
    else:
        log.warning("Model file not found at %s. Predictions will fallback to summary-only.", MODEL_PATH)
except Exception as e:
    log.exception("Failed to load pipeline: %s", e)

try:
    if os.path.exists(KMEANS_PATH):
        kmeans = joblib.load(KMEANS_PATH)
        kmeans_loaded = True
        log.info("Loaded kmeans from %s", KMEANS_PATH)
    else:
        log.warning("KMeans file not found at %s. Persona assignment will fallback.", KMEANS_PATH)
except Exception as e:
    log.exception("Failed to load kmeans: %s", e)

# expected numeric columns (case-insensitive matching)
EXPECTED = ["comprehension", "attention", "focus", "retention", "engagement_time"]

def compute_basic_analysis(df, numeric_cols):
    """Return summary stats (mean, median, std) and simple persona-like buckets by attention/engagement."""
    stats = {}
    for c in numeric_cols:
        vals = pd.to_numeric(df[c], errors="coerce").dropna()
        stats[c] = {
            "mean": float(vals.mean()) if not vals.empty else None,
            "median": float(vals.median()) if not vals.empty else None,
            "std": float(vals.std()) if not vals.empty else None,
            "min": float(vals.min()) if not vals.empty else None,
            "max": float(vals.max()) if not vals.empty else None,
        }

    # simple persona-like buckets if personas not available:
    # - low-engagement: engagement_time <= 33 percentile
    # - consistent: middle
    # - high-performer: engagement_time >= 66 percentile
    persona_buckets = {}
    if "engagement_time" in numeric_cols:
        et = pd.to_numeric(df["engagement_time"], errors="coerce").fillna(0)
        p33 = float(np.percentile(et, 33)) if len(et) else 0
        p66 = float(np.percentile(et, 66)) if len(et) else 0
        def persona_from_et(x):
            if x <= p33:
                return 0
            if x >= p66:
                return 1
            return 2
        df["_fallback_persona"] = et.apply(persona_from_et)
        for p in sorted(df["_fallback_persona"].unique()):
            sel = df[df["_fallback_persona"] == p]
            persona_buckets[int(p)] = {
                "n": int(len(sel)),
                "avg_predicted": None  # unknown
            }
    return {"stats": stats, "persona_buckets": persona_buckets}

@app.post("/predict")
async def predict_csv(file: UploadFile = File(...)):
    content = await file.read()
    try:
        df = pd.read_csv(BytesIO(content))
    except Exception as e:
        return JSONResponse({"error": f"Could not parse CSV: {e}"}, status_code=400)

    # lowercase mapping
    cols_map = {c.lower(): c for c in df.columns}
    missing = [c for c in EXPECTED if c not in cols_map]
    if missing:
        # still return a helpful message and preview of columns
        return JSONResponse({
            "error": f"Missing required columns: {missing}. Provide columns: {EXPECTED}",
            "available_columns": list(df.columns),
            "n": len(df),
            "preview": df.head(20).to_dict(orient="records")
        }, status_code=400)

    # extract numeric dataframe X
    X = df[[cols_map[c] for c in EXPECTED]].apply(pd.to_numeric, errors="coerce")

    result = {"n": len(df), "preview": df.head(200).to_dict(orient="records"), "analysis": {}, "warning": None}

    # If pipeline exists -> predict
    if model_loaded and pipeline is not None:
        try:
            preds = pipeline.predict(X.fillna(0)).round(2)
            result["preview"] = df.copy().head(200).to_dict(orient="records")
            # attach predicted_score to returned preview (only up to 200 rows)
            preview_df = df.copy().head(200)
            preview_df["predicted_score"] = preds[: len(preview_df)]
            result["preview"] = preview_df.to_dict(orient="records")
            result["has_predictions"] = True
            result["analysis"]["predicted_summary"] = {
                "pred_mean": float(np.mean(preds)),
                "pred_median": float(np.median(preds)),
                "pred_std": float(np.std(preds)),
            }
        except Exception as e:
            log.exception("Prediction failed: %s", e)
            result["warning"] = f"Prediction failed: {e}. Returning basic analysis."
            result["has_predictions"] = False
    else:
        result["has_predictions"] = False
        result["warning"] = "Model file not loaded. Returning basic analysis."

    # handle personas: try kmeans + scaler, else fallback simple buckets
    if kmeans_loaded and kmeans is not None:
        try:
            # if pipeline has scaler, use it to transform X
            scaler = None
            if model_loaded and pipeline is not None:
                scaler = pipeline.named_steps.get("scaler", None)
            if scaler is not None:
                X_scaled = scaler.transform(X.fillna(0))
            else:
                X_scaled = X.fillna(0).values
            personas = kmeans.predict(X_scaled)
            df_out = df.copy()
            df_out["persona"] = personas
            # add persona counts
            persona_counts = {}
            for p in sorted(set(personas)):
                sel = df_out[df_out["persona"] == p]
                persona_counts[int(p)] = {"n": int(len(sel))}
                # avg predicted if predictions exist and length matches
                if result.get("has_predictions") and len(sel) > 0:
                    persona_counts[int(p)]["avg_predicted"] = float(np.mean(pipeline.predict(sel[[cols_map[c] for c in EXPECTED]].fillna(0))))
                else:
                    persona_counts[int(p)]["avg_predicted"] = None
            result["analysis"]["persona_buckets"] = persona_counts
            result["persona_available"] = True
        except Exception as e:
            log.exception("KMeans persona assignment failed: %s", e)
            # fallback
            result["analysis"].update(compute_basic_analysis(df, EXPECTED))
            result["persona_available"] = False
            if not result.get("warning"):
                result["warning"] = "Persona (kmeans) could not be assigned; using fallback buckets."
    else:
        # fallback analysis if no kmeans
        result["analysis"].update(compute_basic_analysis(df, EXPECTED))
        result["persona_available"] = False
        if not result.get("warning"):
            result["warning"] = "KMeans model missing; using fallback persona buckets."

    # Always return gentle helpful response (200) — errors reported in 'warning' or 'error' fields
    return JSONResponse(result)

@app.get("/predict-sample")
def predict_sample():
    if not os.path.exists(SAMPLE_PATH):
        return JSONResponse({"error": "sample_train.csv not found on server. Run train_model.py"}, status_code=404)
    df = pd.read_csv(SAMPLE_PATH)
    return {"n": len(df), "preview": df.head(1000).to_dict(orient="records")}
