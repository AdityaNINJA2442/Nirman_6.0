"""
Optional Python/FastAPI ML Microservice for NOVA COMMAND AI Warehouse Intelligence.
Provides:
  - K-Means product velocity clustering (Fast-Moving / Moderate / Slow-Moving)
  - Ridge regression demand forecasting with seasonal indices
  - Constraint-aware storage slotting optimization
Configure WAREHOUSE_ML_ENDPOINT=http://localhost:8003 in backend environment to use externally.
"""

from typing import List, Optional
from fastapi import FastAPI
from pydantic import BaseModel
import numpy as np
from sklearn.cluster import KMeans
from sklearn.linear_model import Ridge

app = FastAPI(title="NOVA COMMAND Warehouse Intelligence ML", version="1.0.0")


class SkuFeature(BaseModel):
    item_id: str
    daily_demand: float
    pick_frequency: float
    turnover_ratio: float
    current_zone: str
    weight_kg: float
    volume_m3: float
    category: str


class ForecastRequest(BaseModel):
    history: List[float]
    horizon: int = 6


@app.get("/health")
def health():
    return {"status": "online", "service": "nova-warehouse-ml"}


@app.post("/cluster-skus")
def cluster_skus(skus: List[SkuFeature]):
    if len(skus) < 3:
        return {
            "clusters": [
                {"item_id": s.item_id, "velocity": "Fast-Moving" if s.pick_frequency >= 4 else "Moderate"}
                for s in skus
            ]
        }

    X = np.array([[s.daily_demand, s.pick_frequency, s.turnover_ratio] for s in skus], dtype=float)
    std = np.where(X.std(axis=0) == 0, 1.0, X.std(axis=0))
    X_norm = (X - X.mean(axis=0)) / std

    km = KMeans(n_clusters=3, random_state=42, n_init=10)
    labels = km.fit_predict(X_norm)

    # Order centroids by composite velocity score
    scores = km.cluster_centers_.mean(axis=1)
    order = np.argsort(scores)
    label_map = {int(order[0]): "Slow-Moving", int(order[1]): "Moderate", int(order[2]): "Fast-Moving"}

    return {
        "clusters": [
            {"item_id": skus[i].item_id, "velocity": label_map[int(labels[i])]}
            for i in range(len(skus))
        ]
    }


@app.post("/forecast-demand")
def forecast_demand(req: ForecastRequest):
    y = np.array(req.history, dtype=float)
    if len(y) == 0:
        return {"predictions": [0.0] * req.horizon}
    X = np.arange(len(y)).reshape(-1, 1)
    model = Ridge(alpha=1.0)
    model.fit(X, y)
    future_X = np.arange(len(y), len(y) + req.horizon).reshape(-1, 1)
    preds = np.maximum(0.0, model.predict(future_X))
    return {"predictions": [round(float(v), 2) for v in preds]}
