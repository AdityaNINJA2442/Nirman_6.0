"""Machine optimal condition analysis, percentage deviation calculator, and predictive maintenance ML."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import (
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    HistGradientBoostingClassifier,
    RandomForestClassifier,
)
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

SENSOR_COLUMNS: tuple[str, ...] = (
    "temperature",
    "vibration",
    "pressure",
    "humidity",
    "rotation_speed",
    "voltage",
    "current",
    "oil_level",
    "load",
    "motor_temperature",
    "gearbox_temperature",
    "sound_level",
    "fan_speed",
    "reactive_power",
    "active_power",
)

# Sensors where an upward spike directly indicates overheating, overload, or mechanical stress
POSITIVE_RISK_SENSORS: frozenset[str] = frozenset(
    {
        "temperature",
        "vibration",
        "friction_coefficient",
        "pressure",
        "load",
        "motor_temperature",
        "gearbox_temperature",
        "sound_level",
        "current",
    }
)

NOMINAL_FRICTION_BASELINE = 0.0450
NOMINAL_FRICTION_RANGE = [0.0315, 0.0605]

# Sensors where a downward drop indicates degraded cooling, lubrication, or supply
NEGATIVE_RISK_SENSORS: frozenset[str] = frozenset({"fan_speed", "oil_level"})


@dataclass(frozen=True)
class SensorBaseline:
    optimal_mean: float
    optimal_median: float
    optimal_std: float
    optimal_p05: float
    optimal_p95: float


def build_feature_frame(df: pd.DataFrame) -> pd.DataFrame:
    """Build deterministic sensor + domain-engineered features from raw telemetry."""
    missing = [col for col in SENSOR_COLUMNS if col not in df.columns]
    if missing:
        raise ValueError(f"Missing required sensor columns: {missing}")

    features = df[list(SENSOR_COLUMNS)].astype(float).copy()
    features["temp_diff_motor"] = features["temperature"] - features["motor_temperature"]
    features["temp_diff_gearbox"] = features["temperature"] - features["gearbox_temperature"]
    features["apparent_power"] = (features["voltage"] * features["current"]) / 1000.0
    features["power_load_ratio"] = features["active_power"] / (features["load"] + 1e-6)
    features["cooling_efficiency"] = features["fan_speed"] / (features["temperature"] + 1e-6)
    features["vibration_load_index"] = features["vibration"] * features["load"]
    return features


def compute_optimal_baselines(df: pd.DataFrame, target_col: str = "machine_failure") -> dict[str, dict[str, float]]:
    """Compute optimal operating baselines from healthy (machine_failure == 0) rows."""
    healthy = df[df[target_col] == 0] if target_col in df.columns else df
    if healthy.empty:
        healthy = df

    baselines: dict[str, dict[str, float]] = {}
    for col in SENSOR_COLUMNS:
        series = healthy[col].astype(float)
        baselines[col] = {
            "optimal_mean": round(float(series.mean()), 4),
            "optimal_median": round(float(series.median()), 4),
            "optimal_std": round(float(series.std(ddof=1)), 4),
            "optimal_p05": round(float(series.quantile(0.05)), 4),
            "optimal_p95": round(float(series.quantile(0.95)), 4),
        }
    return baselines


def compute_friction_coefficient(
    reading: dict[str, float],
    baselines: dict[str, dict[str, float]],
) -> float:
    """Estimate tribological friction coefficient (mu_f) from vibration, load, oil level, and gearbox heat."""
    vib_ratio = max(0.1, float(reading.get("vibration", baselines["vibration"]["optimal_mean"]))) / max(
        1e-6, baselines["vibration"]["optimal_mean"]
    )
    load_ratio = max(0.1, float(reading.get("load", baselines["load"]["optimal_mean"]))) / max(
        1e-6, baselines["load"]["optimal_mean"]
    )
    oil_ratio = max(1.0, baselines["oil_level"]["optimal_mean"]) / max(
        1.0, float(reading.get("oil_level", baselines["oil_level"]["optimal_mean"]))
    )
    gear_ratio = max(1.0, float(reading.get("gearbox_temperature", baselines["gearbox_temperature"]["optimal_mean"]))) / max(
        1.0, baselines["gearbox_temperature"]["optimal_mean"]
    )
    mu_f = NOMINAL_FRICTION_BASELINE * vib_ratio * (load_ratio ** 0.35) * (oil_ratio ** 0.5) * (gear_ratio ** 0.25)
    return round(float(mu_f), 5)


def generate_nominal_telemetry(
    baselines: dict[str, dict[str, float]],
    temp_drift_pct: float = 0.16,
    friction_drift_pct: float = 0.18,
) -> dict[str, float]:
    """Generate realistic nominal telemetry with 0.1%-0.2% thermal & tribological micro-deviation."""
    reading = {col: round(float(stats["optimal_mean"]), 4) for col, stats in baselines.items()}
    # Apply realistic physical thermal and friction micro-drift (at least 0.1%-0.2%)
    reading["temperature"] = round(baselines["temperature"]["optimal_mean"] * (1.0 + temp_drift_pct / 100.0), 4)
    reading["motor_temperature"] = round(
        baselines["motor_temperature"]["optimal_mean"] * (1.0 + (temp_drift_pct * 0.9) / 100.0), 4
    )
    reading["gearbox_temperature"] = round(
        baselines["gearbox_temperature"]["optimal_mean"] * (1.0 + (temp_drift_pct * 0.8) / 100.0), 4
    )
    reading["vibration"] = round(
        baselines["vibration"]["optimal_mean"] * (1.0 + friction_drift_pct / 100.0), 5
    )
    return reading


def compute_factor_deviations(
    reading: dict[str, float],
    baselines: dict[str, dict[str, float]],
) -> dict[str, dict[str, Any]]:
    """Calculate signed and absolute percentage deviation for each sensor factor and derived friction."""
    deviations: dict[str, dict[str, Any]] = {}
    for col in SENSOR_COLUMNS:
        base = baselines[col]
        opt_mean = base["optimal_mean"]
        opt_low = base["optimal_p05"]
        opt_high = base["optimal_p95"]
        observed = float(reading.get(col, opt_mean))

        denom = opt_mean if abs(opt_mean) > 1e-9 else 1.0
        signed_pct = ((observed - opt_mean) / denom) * 100.0
        abs_pct = abs(signed_pct)
        in_band = opt_low <= observed <= opt_high

        if in_band:
            direction = "OPTIMAL"
        elif observed > opt_high:
            direction = "HIGH"
        else:
            direction = "LOW"

        deviations[col] = {
            "observed": round(observed, 4),
            "optimal_mean": opt_mean,
            "optimal_range": [opt_low, opt_high],
            "deviation_pct": round(signed_pct, 2),
            "abs_deviation_pct": round(abs_pct, 2),
            "in_optimal_band": bool(in_band),
            "direction": direction,
        }

    # Include derived tribological friction coefficient
    mu_obs = compute_friction_coefficient(reading, baselines)
    mu_signed_pct = ((mu_obs - NOMINAL_FRICTION_BASELINE) / NOMINAL_FRICTION_BASELINE) * 100.0
    mu_in_band = NOMINAL_FRICTION_RANGE[0] <= mu_obs <= NOMINAL_FRICTION_RANGE[1]
    deviations["friction_coefficient"] = {
        "observed": mu_obs,
        "optimal_mean": NOMINAL_FRICTION_BASELINE,
        "optimal_range": list(NOMINAL_FRICTION_RANGE),
        "deviation_pct": round(mu_signed_pct, 2),
        "abs_deviation_pct": round(abs(mu_signed_pct), 2),
        "in_optimal_band": bool(mu_in_band),
        "direction": "OPTIMAL" if mu_in_band else ("HIGH" if mu_obs > NOMINAL_FRICTION_RANGE[1] else "LOW"),
    }
    return deviations


def _find_best_threshold(y_true: np.ndarray, probs: np.ndarray) -> float:
    best_thr = 0.5
    best_f1 = -1.0
    for thr in np.linspace(0.25, 0.70, 19):
        preds = (probs >= thr).astype(int)
        score = f1_score(y_true, preds, zero_division=0)
        if score > best_f1:
            best_f1 = score
            best_thr = float(round(thr, 3))
    return best_thr


def train_machine_health_model(
    csv_path: str | Path,
    model_out_path: str | Path,
    random_state: int = 42,
) -> dict[str, Any]:
    """Train and benchmark predictive maintenance models on the IIoT dataset and save the best."""
    csv_path = Path(csv_path)
    model_out_path = Path(model_out_path)
    model_out_path.parent.mkdir(parents=True, exist_ok=True)

    df = pd.read_csv(csv_path)
    if "machine_failure" not in df.columns:
        raise ValueError("Dataset must contain 'machine_failure' target column.")

    baselines = compute_optimal_baselines(df)
    X_raw = df[list(SENSOR_COLUMNS)].astype(float)
    X_feat = build_feature_frame(df)
    y = df["machine_failure"].astype(int).to_numpy()

    candidates: list[tuple[str, pd.DataFrame, Any]] = [
        (
            "LogisticRegression_raw",
            X_raw,
            Pipeline(
                [
                    ("scaler", StandardScaler()),
                    ("clf", LogisticRegression(class_weight="balanced", max_iter=1000, random_state=random_state)),
                ]
            ),
        ),
        (
            "RandomForest_raw",
            X_raw,
            RandomForestClassifier(
                n_estimators=250, max_depth=8, class_weight="balanced", random_state=random_state
            ),
        ),
        (
            "ExtraTrees_raw",
            X_raw,
            ExtraTreesClassifier(
                n_estimators=250, max_depth=8, class_weight="balanced", random_state=random_state
            ),
        ),
        (
            "GradientBoosting_raw",
            X_raw,
            GradientBoostingClassifier(n_estimators=150, learning_rate=0.05, max_depth=3, random_state=random_state),
        ),
        (
            "HistGradientBoosting_raw",
            X_raw,
            HistGradientBoostingClassifier(
                max_iter=200,
                learning_rate=0.05,
                max_depth=4,
                l2_regularization=1.0,
                class_weight="balanced",
                random_state=random_state,
            ),
        ),
        (
            "HistGradientBoosting_engineered",
            X_feat,
            HistGradientBoostingClassifier(
                max_iter=200,
                learning_rate=0.05,
                max_depth=4,
                l2_regularization=1.0,
                class_weight="balanced",
                random_state=random_state,
            ),
        ),
    ]

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=random_state)
    leaderboard: list[dict[str, Any]] = []
    best_record: dict[str, Any] | None = None

    for name, X_data, estimator in candidates:
        oof_probs = cross_val_predict(estimator, X_data, y, cv=cv, method="predict_proba")[:, 1]
        roc_auc = float(roc_auc_score(y, oof_probs))
        opt_thr = _find_best_threshold(y, oof_probs)
        preds_opt = (oof_probs >= opt_thr).astype(int)
        metrics = {
            "model_name": name,
            "uses_engineered_features": name.endswith("_engineered"),
            "cv_roc_auc": round(roc_auc, 4),
            "optimal_threshold": opt_thr,
            "cv_accuracy_at_threshold": round(float(accuracy_score(y, preds_opt)), 4),
            "cv_precision_at_threshold": round(float(precision_score(y, preds_opt, zero_division=0)), 4),
            "cv_recall_at_threshold": round(float(recall_score(y, preds_opt, zero_division=0)), 4),
            "cv_f1_at_threshold": round(float(f1_score(y, preds_opt, zero_division=0)), 4),
        }
        leaderboard.append(metrics)
        if best_record is None or metrics["cv_roc_auc"] > best_record["metrics"]["cv_roc_auc"]:
            best_record = {
                "metrics": metrics,
                "estimator": estimator,
                "X_data": X_data,
                "feature_columns": list(X_data.columns),
            }

    assert best_record is not None
    best_estimator = best_record["estimator"]
    best_estimator.fit(best_record["X_data"], y)

    bundle = {
        "model": best_estimator,
        "model_name": best_record["metrics"]["model_name"],
        "uses_engineered_features": best_record["metrics"]["uses_engineered_features"],
        "feature_columns": best_record["feature_columns"],
        "sensor_columns": list(SENSOR_COLUMNS),
        "optimal_threshold": best_record["metrics"]["optimal_threshold"],
        "baselines": baselines,
        "metrics": best_record["metrics"],
        "leaderboard": sorted(leaderboard, key=lambda item: item["cv_roc_auc"], reverse=True),
        "dataset_rows": int(len(df)),
        "failure_rate": round(float(y.mean()), 4),
    }
    joblib.dump(bundle, model_out_path)
    return bundle


class MachineHealthAnalyzer:
    """Evaluates factory machine sensor telemetry for optimal condition, % deviations, and ML failure risk."""

    def __init__(self, model_path: str | Path) -> None:
        self.model_path = Path(model_path)
        self.bundle = joblib.load(self.model_path)
        self.model = self.bundle["model"]
        self.baselines: dict[str, dict[str, float]] = self.bundle["baselines"]
        self.optimal_threshold: float = float(self.bundle["optimal_threshold"])
        self.uses_engineered: bool = bool(self.bundle["uses_engineered_features"])
        self.feature_columns: list[str] = list(self.bundle["feature_columns"])

    def analyze(self, reading: dict[str, float], machine_id: str = "MACHINE-01") -> dict[str, Any]:
        """Predict failure probability, check optimal operating condition, and compute % deviations."""
        complete_reading: dict[str, float] = {}
        for col in SENSOR_COLUMNS:
            raw_val = reading.get(col)
            val = self.baselines[col]["optimal_mean"] if raw_val is None else float(raw_val)
            if not np.isfinite(val):
                raise ValueError(f"Sensor '{col}' must be a finite number, got {raw_val!r}.")
            complete_reading[col] = val

        row_df = pd.DataFrame([complete_reading])
        X_infer = build_feature_frame(row_df) if self.uses_engineered else row_df[list(SENSOR_COLUMNS)]
        X_infer = X_infer[self.feature_columns]

        failure_prob = float(self.model.predict_proba(X_infer)[0, 1])
        ml_predicted_failure = failure_prob >= self.optimal_threshold

        deviations = compute_factor_deviations(complete_reading, self.baselines)
        sorted_factors = sorted(
            deviations.items(),
            key=lambda kv: kv[1]["abs_deviation_pct"],
            reverse=True,
        )

        out_of_band = [
            {"factor": name, **stats}
            for name, stats in sorted_factors
            if not stats["in_optimal_band"]
        ]
        risky_increases = [
            {"factor": name, **stats}
            for name, stats in sorted_factors
            if (name in POSITIVE_RISK_SENSORS and stats["deviation_pct"] >= 8.0)
            or (name in NEGATIVE_RISK_SENSORS and stats["deviation_pct"] <= -8.0)
        ]

        overall_dev_pct = round(
            float(np.mean([stats["abs_deviation_pct"] for stats in deviations.values()])),
            2,
        )
        max_dev_pct = round(float(sorted_factors[0][1]["abs_deviation_pct"]), 2)

        # Optimal condition requires both ML health and bounded physical sensor deviations
        is_optimal = (not ml_predicted_failure) and (len(risky_increases) == 0) and (max_dev_pct < 12.0)

        if ml_predicted_failure or max_dev_pct >= 20.0 or failure_prob >= 0.70:
            condition_status = "CRITICAL"
        elif not is_optimal:
            condition_status = "SUBOPTIMAL"
        else:
            condition_status = "OPTIMAL"

        return {
            "machine_id": machine_id,
            "is_optimal": bool(is_optimal),
            "condition_status": condition_status,
            "failure_probability": round(failure_prob, 4),
            "ml_threshold": self.optimal_threshold,
            "ml_predicted_failure": bool(ml_predicted_failure),
            "overall_deviation_pct": overall_dev_pct,
            "max_deviation_pct": max_dev_pct,
            "out_of_band_count": len(out_of_band),
            "out_of_band_factors": out_of_band,
            "risky_factor_increases": risky_increases,
            "top_deviated_factors": [{"factor": k, **v} for k, v in sorted_factors[:5]],
            "factor_deviations": deviations,
        }
