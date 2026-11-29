"""
NOVA COMMAND — Optional Python FastAPI Energy ML Microservice
Implements scikit-learn IsolationForest Anomaly Detection & Ridge Regression Time-Series Forecasting.
Mount endpoint URL via ENERGY_ML_ENDPOINT in server environment when running standalone Python ML service.
"""

from typing import List, Optional
import numpy as np
from fastapi import FastAPI
from pydantic import BaseModel
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import Ridge

app = FastAPI(title="NOVA COMMAND Energy ML Service", version="1.0.0")


class EnergyRecordInput(BaseModel):
    id: str
    timestamp: str
    machineId: str
    department: str
    energyKwh: float
    operatingHours: float
    productionOutput: float
    tariffInrPerKwh: Optional[float] = 8.5


class EnergyAnalyzeRequest(BaseModel):
    records: List[EnergyRecordInput]
    horizonDays: int = 14


@app.get("/health")
def health():
    return {"status": "ok", "engine": "scikit-learn IsolationForest + Ridge Regression"}


@app.post("/analyze")
def analyze_energy(payload: EnergyAnalyzeRequest):
    records = payload.records
    if len(records) < 4:
        return {"anomalies": [], "forecasts": [], "model": "scikit-learn (insufficient samples)"}

    # Feature matrix: [energyKwh, energyPerHour, kwhPerUnit, operatingHours]
    features = []
    for r in records:
        kwh_per_hr = r.energyKwh / max(0.5, r.operatingHours)
        kwh_per_unit = r.energyKwh / max(1.0, r.productionOutput)
        features.append([r.energyKwh, kwh_per_hr, kwh_per_unit, r.operatingHours])

    X = np.array(features, dtype=float)
    iso = IsolationForest(contamination=0.08, random_state=42, n_estimators=100)
    preds = iso.fit_predict(X)
    raw_scores = -iso.score_samples(X)  # higher => more anomalous

    min_s, max_s = float(np.min(raw_scores)), float(np.max(raw_scores))
    span = max(1e-6, max_s - min_s)

    anomalies = []
    for idx, r in enumerate(records):
        norm_score = round(float((raw_scores[idx] - min_s) / span) * 100.0, 1)
        if preds[idx] == -1 and norm_score >= 60.0:
            anomalies.append({
                "recordId": r.id,
                "machineId": r.machineId,
                "department": r.department,
                "timestamp": r.timestamp,
                "energyKwh": r.energyKwh,
                "anomalyScore": norm_score,
            })

    # Daily aggregate Ridge trend forecast
    daily_map = {}
    for r in records:
        day = r.timestamp[:10]
        daily_map[day] = daily_map.get(day, 0.0) + r.energyKwh
    sorted_days = sorted(daily_map.keys())
    y = np.array([daily_map[d] for d in sorted_days], dtype=float)
    t = np.arange(len(y), dtype=float).reshape(-1, 1)

    model = Ridge(alpha=1.0)
    model.fit(t, y)
    future_t = np.arange(len(y), len(y) + payload.horizonDays, dtype=float).reshape(-1, 1)
    future_preds = np.maximum(0.0, model.predict(future_t))

    return {
        "model": "Python FastAPI · IsolationForest + Ridge Regression",
        "anomalies": anomalies,
        "dailyForecastKwh": [round(float(v), 2) for v in future_preds],
    }
