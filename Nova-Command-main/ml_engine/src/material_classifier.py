"""ML classifier for factory raw materials & manufactured items by purpose, production amount, and market importance."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

NUMERIC_MATERIAL_FEATURES: tuple[str, ...] = (
    "purpose_score",
    "market_demand_score",
    "production_volume_tons",
    "importance_index",
    "downstream_lines",
)
TEXT_MATERIAL_COLUMN = "purpose_description"
TARGET_COLUMN = "importance_tier"

IMPORTANCE_CLASSES: tuple[str, ...] = (
    "HIGHLY_IMPORTANT",
    "MODERATELY_IMPORTANT",
    "LOWER_IMPORTANT",
)

# General factory raw materials used for out-of-the-box classification & demos
GENERAL_FACTORY_RAW_MATERIALS: list[dict[str, Any]] = [
    {
        "material_name": "Silicon",
        "category": "Semiconductors & Solar",
        "purpose_description": "semiconductor chips wafer fabrication solar panels high priority electronics",
        "purpose_score": 10.0,
        "market_demand_score": 10.0,
        "production_volume_tons": 460.0,
        "importance_index": 10.0,
        "downstream_lines": 18,
    },
    {
        "material_name": "Lithium",
        "category": "Energy Storage",
        "purpose_description": "EV battery cells energy storage high demand strategic electronics",
        "purpose_score": 9.7,
        "market_demand_score": 9.8,
        "production_volume_tons": 390.0,
        "importance_index": 9.7,
        "downstream_lines": 14,
    },
    {
        "material_name": "Copper",
        "category": "Electrical & Industrial",
        "purpose_description": "electrical wiring motor windings power transformers PCB conductivity",
        "purpose_score": 9.3,
        "market_demand_score": 9.4,
        "production_volume_tons": 1250.0,
        "importance_index": 9.3,
        "downstream_lines": 16,
    },
    {
        "material_name": "Titanium Alloy",
        "category": "Aerospace & Precision",
        "purpose_description": "aerospace structural components precision turbine parts medical implants",
        "purpose_score": 9.4,
        "market_demand_score": 8.9,
        "production_volume_tons": 200.0,
        "importance_index": 9.2,
        "downstream_lines": 9,
    },
    {
        "material_name": "Mild Steel",
        "category": "Structural Metal",
        "purpose_description": "machine frames enclosures general automotive sheet fabrication",
        "purpose_score": 6.8,
        "market_demand_score": 7.3,
        "production_volume_tons": 3100.0,
        "importance_index": 6.6,
        "downstream_lines": 12,
    },
    {
        "material_name": "Industrial Aluminum",
        "category": "General Metal",
        "purpose_description": "machine housings heat sinks structural extrusions brackets",
        "purpose_score": 7.0,
        "market_demand_score": 7.4,
        "production_volume_tons": 1800.0,
        "importance_index": 6.8,
        "downstream_lines": 11,
    },
    {
        "material_name": "PVC & Polypropylene Plastics",
        "category": "Polymers",
        "purpose_description": "molded industrial casings electrical conduit pipe housings",
        "purpose_score": 6.1,
        "market_demand_score": 7.0,
        "production_volume_tons": 2200.0,
        "importance_index": 6.0,
        "downstream_lines": 8,
    },
    {
        "material_name": "Industrial Rubber",
        "category": "Elastomers",
        "purpose_description": "conveyor belts vibration mounts seals industrial gaskets",
        "purpose_score": 6.8,
        "market_demand_score": 6.9,
        "production_volume_tons": 950.0,
        "importance_index": 6.6,
        "downstream_lines": 9,
    },
    {
        "material_name": "Corrugated Cardboard",
        "category": "Packaging",
        "purpose_description": "shipping cartons outer packaging warehouse box protection",
        "purpose_score": 2.4,
        "market_demand_score": 4.1,
        "production_volume_tons": 2900.0,
        "importance_index": 2.3,
        "downstream_lines": 5,
    },
    {
        "material_name": "Wooden Pallets",
        "category": "Logistics",
        "purpose_description": "forklift handling warehouse pallet stacking transit support",
        "purpose_score": 2.1,
        "market_demand_score": 3.7,
        "production_volume_tons": 3000.0,
        "importance_index": 2.0,
        "downstream_lines": 4,
    },
    {
        "material_name": "Bulk Silica Sand & Gravel",
        "category": "Bulk Aggregate",
        "purpose_description": "concrete aggregate bulk civil fill foundry sand",
        "purpose_score": 2.2,
        "market_demand_score": 3.5,
        "production_volume_tons": 6500.0,
        "importance_index": 2.0,
        "downstream_lines": 2,
    },
    {
        "material_name": "Cotton Shop Rags",
        "category": "Consumables",
        "purpose_description": "workshop wipe down spill cleanup janitorial consumables",
        "purpose_score": 1.5,
        "market_demand_score": 2.4,
        "production_volume_tons": 400.0,
        "importance_index": 1.4,
        "downstream_lines": 2,
    },
]


def _build_preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        transformers=[
            (
                "purpose_tfidf",
                TfidfVectorizer(ngram_range=(1, 2), max_features=300, stop_words="english"),
                TEXT_MATERIAL_COLUMN,
            ),
            ("numeric", StandardScaler(), list(NUMERIC_MATERIAL_FEATURES)),
        ]
    )


def train_material_importance_model(
    catalog_csv_path: str | Path,
    model_out_path: str | Path,
    random_state: int = 42,
) -> dict[str, Any]:
    """Train and benchmark ML classifiers for material importance tiers and save the best."""
    catalog_csv_path = Path(catalog_csv_path)
    model_out_path = Path(model_out_path)
    model_out_path.parent.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(catalog_csv_path)
    required = set(NUMERIC_MATERIAL_FEATURES) | {TEXT_MATERIAL_COLUMN, TARGET_COLUMN}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Material catalog missing required columns: {sorted(missing)}")

    X = df[[TEXT_MATERIAL_COLUMN, *NUMERIC_MATERIAL_FEATURES]]
    y = df[TARGET_COLUMN].astype(str)

    candidates = [
        (
            "LogisticRegression_Multimodal",
            Pipeline(
                [
                    ("prep", _build_preprocessor()),
                    ("clf", LogisticRegression(C=2.0, max_iter=1000, class_weight="balanced", random_state=random_state)),
                ]
            ),
        ),
        (
            "RandomForest_Multimodal",
            Pipeline(
                [
                    ("prep", _build_preprocessor()),
                    (
                        "clf",
                        RandomForestClassifier(
                            n_estimators=200, max_depth=8, class_weight="balanced", random_state=random_state
                        ),
                    ),
                ]
            ),
        ),
    ]

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=random_state)
    leaderboard: list[dict[str, Any]] = []
    best_pipe = None
    best_metrics: dict[str, Any] | None = None

    for name, pipe in candidates:
        preds = cross_val_predict(pipe, X, y, cv=cv)
        acc = float(accuracy_score(y, preds))
        macro_f1 = float(f1_score(y, preds, average="macro"))
        metrics = {
            "model_name": name,
            "cv_accuracy": round(acc, 4),
            "cv_macro_f1": round(macro_f1, 4),
        }
        leaderboard.append(metrics)
        if best_metrics is None or macro_f1 > best_metrics["cv_macro_f1"]:
            best_metrics = metrics
            best_pipe = pipe

    assert best_pipe is not None and best_metrics is not None
    best_pipe.fit(X, y)

    bundle = {
        "model": best_pipe,
        "model_name": best_metrics["model_name"],
        "classes": list(best_pipe.classes_),
        "numeric_features": list(NUMERIC_MATERIAL_FEATURES),
        "text_column": TEXT_MATERIAL_COLUMN,
        "metrics": best_metrics,
        "leaderboard": leaderboard,
        "catalog_size": int(len(df)),
    }
    joblib.dump(bundle, model_out_path)
    return bundle


class MaterialImportanceClassifier:
    """Predicts whether factory items/raw materials are HIGHLY, MODERATELY, or LOWER important."""

    def __init__(self, model_path: str | Path) -> None:
        self.model_path = Path(model_path)
        self.bundle = joblib.load(self.model_path)
        self.model: Pipeline = self.bundle["model"]
        self.classes: list[str] = list(self.bundle["classes"])

    def classify_one(self, item: dict[str, Any]) -> dict[str, Any]:
        return self.classify_batch([item])[0]

    def classify_batch(self, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        if not items:
            return []

        rows = []
        for item in items:
            rows.append(
                {
                    TEXT_MATERIAL_COLUMN: str(item.get("purpose_description", "")),
                    "purpose_score": float(item.get("purpose_score", 5.0)),
                    "market_demand_score": float(item.get("market_demand_score", 5.0)),
                    "production_volume_tons": float(item.get("production_volume_tons", 500.0)),
                    "importance_index": float(item.get("importance_index", 5.0)),
                    "downstream_lines": float(item.get("downstream_lines", 5.0)),
                }
            )
        X = pd.DataFrame(rows)
        preds = self.model.predict(X)
        probs = self.model.predict_proba(X)

        results: list[dict[str, Any]] = []
        for idx, item in enumerate(items):
            prob_map = {cls: round(float(probs[idx, c_idx]), 4) for c_idx, cls in enumerate(self.classes)}
            tier = str(preds[idx])
            results.append(
                {
                    "material_name": item.get("material_name", f"Material-{idx + 1}"),
                    "category": item.get("category", "General"),
                    "importance_tier": tier,
                    "confidence": round(float(np.max(probs[idx])), 4),
                    "class_probabilities": prob_map,
                    "inputs": {
                        "purpose_description": rows[idx][TEXT_MATERIAL_COLUMN],
                        "purpose_score": rows[idx]["purpose_score"],
                        "market_demand_score": rows[idx]["market_demand_score"],
                        "production_volume_tons": rows[idx]["production_volume_tons"],
                        "importance_index": rows[idx]["importance_index"],
                        "downstream_lines": rows[idx]["downstream_lines"],
                    },
                }
            )
        return results

    def classify_general_raw_materials(self) -> list[dict[str, Any]]:
        """Classify standard general factory raw materials (Silicon, Copper, Steel, Cardboard, etc.)."""
        return self.classify_batch(GENERAL_FACTORY_RAW_MATERIALS)
