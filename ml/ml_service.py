"""
Carbon Twin — Python ML Service
FastAPI microservice for advanced ML predictions:
  - Linear Regression (baseline)
  - ARIMA time series
  - Feature engineering
  - Model evaluation
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict
import numpy as np
from datetime import datetime, timedelta
import json

app = FastAPI(title="Carbon Twin ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Schemas ──────────────────────────────────────────────────────────────────

class DailyEmission(BaseModel):
    date: str
    value: float

class PredictionRequest(BaseModel):
    daily_values: List[DailyEmission]
    horizon: int = 30
    model: str = "linear"  # linear | arima | ensemble

class ActivityLog(BaseModel):
    category: str
    type: str
    amount: float
    emission: float
    date: str

class TwinBuildRequest(BaseModel):
    logs: List[ActivityLog]

class WhatIfRequest(BaseModel):
    daily_values: List[DailyEmission]
    adjustments: Dict[str, float]  # category -> % change
    horizon: int = 30


# ── ML Utilities ──────────────────────────────────────────────────────────────

def linear_regression(x: np.ndarray, y: np.ndarray):
    """Ordinary Least Squares linear regression."""
    n = len(x)
    if n < 2:
        return 0.0, float(y[0]) if len(y) else 0.0
    sx, sy = x.sum(), y.sum()
    sxy = (x * y).sum()
    sx2 = (x ** 2).sum()
    denom = n * sx2 - sx ** 2
    slope = (n * sxy - sx * sy) / denom if denom != 0 else 0.0
    intercept = (sy - slope * sx) / n
    return float(slope), float(intercept)


def arima_simple(values: np.ndarray, p=2, d=1, q=1, steps=30):
    """
    Simplified ARIMA(p,d,q) implementation without statsmodels.
    Uses differencing + AR coefficients estimated via OLS.
    """
    if len(values) < p + d + 2:
        # Fall back to linear
        x = np.arange(len(values), dtype=float)
        slope, intercept = linear_regression(x, values)
        n = len(values)
        return [max(0.0, slope * (n + i) + intercept) for i in range(steps)]

    # Differencing
    diff = np.diff(values, n=d)

    # Fit AR(p) on differenced series
    if len(diff) <= p:
        p = max(1, len(diff) - 1)

    X = np.array([diff[i: i + p] for i in range(len(diff) - p)])
    y = diff[p:]

    if len(X) == 0 or len(y) == 0:
        x = np.arange(len(values), dtype=float)
        slope, intercept = linear_regression(x, values)
        n = len(values)
        return [max(0.0, slope * (n + i) + intercept) for i in range(steps)]

    # Pseudo-inverse solution
    try:
        coeffs = np.linalg.lstsq(X, y, rcond=None)[0]
    except np.linalg.LinAlgError:
        coeffs = np.zeros(p)

    # Forecast
    history = list(diff.copy())
    forecasts_diff = []
    for _ in range(steps):
        window = np.array(history[-p:])
        pred = float(np.dot(coeffs, window))
        forecasts_diff.append(pred)
        history.append(pred)

    # Undifference
    result = []
    last_val = values[-1]
    for fd in forecasts_diff:
        last_val = last_val + fd
        result.append(max(0.0, float(last_val)))

    return result


def calc_metrics(actual: np.ndarray, predicted: np.ndarray) -> dict:
    """Calculate MAE, RMSE, MAPE."""
    if len(actual) == 0:
        return {"mae": None, "rmse": None, "mape": None}
    n = len(actual)
    mae  = float(np.mean(np.abs(actual - predicted)))
    rmse = float(np.sqrt(np.mean((actual - predicted) ** 2)))
    with np.errstate(divide="ignore", invalid="ignore"):
        mape = float(np.mean(np.abs((actual - predicted) / np.where(actual == 0, 1, actual))) * 100)
    return {"mae": round(mae, 4), "rmse": round(rmse, 4), "mape": round(mape, 2)}


def feature_engineer(logs: List[ActivityLog]) -> dict:
    """Extract features for ML model."""
    if not logs:
        return {}

    by_cat = {}
    for log in logs:
        by_cat.setdefault(log.category, []).append(log.emission)

    features = {}
    for cat, vals in by_cat.items():
        arr = np.array(vals)
        features[cat] = {
            "total": round(float(arr.sum()), 3),
            "mean":  round(float(arr.mean()), 3),
            "std":   round(float(arr.std()), 3) if len(arr) > 1 else 0.0,
            "min":   round(float(arr.min()), 3),
            "max":   round(float(arr.max()), 3),
            "count": len(vals),
            "pct_total": 0.0,  # filled below
        }

    grand_total = sum(v["total"] for v in features.values()) or 1
    for cat in features:
        features[cat]["pct_total"] = round(features[cat]["total"] / grand_total * 100, 1)

    return features


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/ml/health")
def health():
    return {"status": "ok", "service": "carbon-twin-ml", "version": "1.0.0"}


@app.post("/ml/predict")
def predict(req: PredictionRequest):
    """Predict future daily emissions using specified model."""
    if len(req.daily_values) < 2:
        raise HTTPException(422, "Need at least 2 data points")

    values = np.array([d.value for d in req.daily_values], dtype=float)
    x = np.arange(len(values), dtype=float)

    # ── Linear Regression ──
    slope, intercept = linear_regression(x, values)
    n = len(values)
    linear_preds = [
        max(0.0, round(slope * (n + i) + intercept, 3))
        for i in range(req.horizon)
    ]

    # Fitted values for metrics
    fitted = [round(slope * i + intercept, 3) for i in range(n)]
    lr_metrics = calc_metrics(values, np.array(fitted))

    # ── ARIMA ──
    arima_preds = arima_simple(values, p=2, d=1, q=0, steps=req.horizon)
    arima_preds = [round(v, 3) for v in arima_preds]

    # ── Ensemble (average of linear + ARIMA) ──
    ensemble_preds = [
        round((l + a) / 2, 3)
        for l, a in zip(linear_preds, arima_preds)
    ]

    model_map = {
        "linear":   linear_preds,
        "arima":    arima_preds,
        "ensemble": ensemble_preds,
    }
    chosen = model_map.get(req.model, linear_preds)

    avg_pred = float(np.mean(chosen))
    trend_slope = slope

    # Build date labels
    last_date = datetime.strptime(req.daily_values[-1].date, "%Y-%m-%d")
    pred_dates = [
        (last_date + timedelta(days=i + 1)).strftime("%Y-%m-%d")
        for i in range(req.horizon)
    ]

    predictions = [
        {"day": i + 1, "date": d, "value": v, "predicted": True}
        for i, (d, v) in enumerate(zip(pred_dates, chosen))
    ]

    return {
        "model":          req.model,
        "predictions":    predictions,
        "summary": {
            "weekly_forecast":  round(avg_pred * 7, 2),
            "monthly_forecast": round(avg_pred * 30, 2),
            "yearly_forecast":  round(avg_pred * 365, 2),
            "avg_daily_pred":   round(avg_pred, 3),
            "trend": "rising" if trend_slope > 0.05 else "falling" if trend_slope < -0.05 else "stable",
            "slope": round(trend_slope, 5),
        },
        "linear_metrics":  lr_metrics,
        "all_predictions": {
            "linear":   linear_preds,
            "arima":    arima_preds,
            "ensemble": ensemble_preds,
        },
    }


@app.post("/ml/feature-engineer")
def extract_features(req: TwinBuildRequest):
    """Extract ML features from activity logs."""
    features = feature_engineer(req.logs)

    # Additional time-based features
    dates = sorted(set(log.date for log in req.logs))
    n_days = len(dates)

    # Weekly pattern
    day_of_week = {}
    for log in req.logs:
        try:
            dow = datetime.strptime(log.date, "%Y-%m-%d").strftime("%A")
            day_of_week.setdefault(dow, []).append(log.emission)
        except ValueError:
            pass

    weekly_avg = {
        dow: round(float(np.mean(vals)), 3)
        for dow, vals in day_of_week.items()
    }

    return {
        "category_features": features,
        "temporal_features": {
            "n_days":      n_days,
            "n_logs":      len(req.logs),
            "weekly_avg":  weekly_avg,
            "data_density": round(len(req.logs) / max(n_days, 1), 2),
        },
    }


@app.post("/ml/evaluate")
def evaluate_models(req: PredictionRequest):
    """Compare model performance using walk-forward validation."""
    if len(req.daily_values) < 10:
        raise HTTPException(422, "Need at least 10 data points for evaluation")

    values = np.array([d.value for d in req.daily_values], dtype=float)

    # Train/test split (80/20)
    split = max(5, int(len(values) * 0.8))
    train, test = values[:split], values[split:]

    # Linear on train
    x_train = np.arange(split, dtype=float)
    slope, intercept = linear_regression(x_train, train)
    lr_test_preds = np.array([max(0, slope * (split + i) + intercept) for i in range(len(test))])

    # ARIMA on train
    arima_test_preds = np.array(arima_simple(train, steps=len(test)))[:len(test)]

    lr_metrics    = calc_metrics(test, lr_test_preds)
    arima_metrics = calc_metrics(test, arima_test_preds)

    # Pick winner
    winner = "linear" if (lr_metrics["rmse"] or 999) <= (arima_metrics["rmse"] or 999) else "arima"

    return {
        "train_size":     split,
        "test_size":      len(test),
        "linear":         lr_metrics,
        "arima":          arima_metrics,
        "recommended_model": winner,
        "test_actuals":   [round(float(v), 3) for v in test],
        "linear_preds":   [round(float(v), 3) for v in lr_test_preds],
        "arima_preds":    [round(float(v), 3) for v in arima_test_preds],
    }


@app.post("/ml/whatif")
def whatif_predict(req: WhatIfRequest):
    """What-if scenario: adjust category weights and repredict."""
    if len(req.daily_values) < 2:
        raise HTTPException(422, "Need at least 2 data points")

    values = np.array([d.value for d in req.daily_values], dtype=float)

    # Compute category contribution (simplified: uniform scaling)
    total_adj = sum(req.adjustments.values()) / max(len(req.adjustments), 1)
    scale = max(0.0, 1 + total_adj / 100)
    adjusted_values = values * scale

    # Refit on adjusted
    x = np.arange(len(adjusted_values), dtype=float)
    slope, intercept = linear_regression(x, adjusted_values)
    n = len(adjusted_values)

    preds = [max(0.0, round(slope * (n + i) + intercept, 3)) for i in range(req.horizon)]
    avg_pred = float(np.mean(preds))

    orig_avg = float(values.mean())
    saving   = orig_avg - avg_pred

    return {
        "adjusted_predictions": preds,
        "summary": {
            "original_daily_avg":  round(orig_avg, 3),
            "simulated_daily_avg": round(avg_pred, 3),
            "daily_saving":        round(saving, 3),
            "saving_pct":          round(saving / orig_avg * 100 if orig_avg > 0 else 0, 1),
            "yearly_impact_kg":    round(saving * 365, 1),
        },
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("ml_service:app", host="0.0.0.0", port=8000, reload=True)
