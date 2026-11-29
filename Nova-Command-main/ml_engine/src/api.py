"""FastAPI service & Web Dashboard for Factory Machine Health, Material Importance ML, and Debounced WhatsApp Alerts."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from src.machine_health import generate_nominal_telemetry
from src.monitor_pipeline import FactoryMonitorPipeline

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_INDEX = Path(__file__).resolve().parent / "static" / "index.html"

load_dotenv(BASE_DIR / ".env")

app = FastAPI(
    title="Codeblaze Smart Factory IIoT & Material Priority API",
    version="1.1.0",
    description=(
        "Predicts machine optimal condition & percentage sensor deviations, classifies factory raw materials "
        "by importance tier, and dispatches automated urgency-tiered WhatsApp manager alerts with cooldown debouncing."
    ),
)


class MaterialInput(BaseModel):
    material_name: str = Field(..., json_schema_extra={"example": "Silicon"})
    category: str = Field(default="General", json_schema_extra={"example": "Semiconductors"})
    purpose_description: str = Field(
        ...,
        json_schema_extra={
            "example": "semiconductor chips wafer fabrication solar panels high priority electronics"
        },
    )
    purpose_score: float = Field(..., ge=0.0, le=10.0, json_schema_extra={"example": 10.0})
    market_demand_score: float = Field(..., ge=0.0, le=10.0, json_schema_extra={"example": 10.0})
    production_volume_tons: float = Field(..., ge=0.0, json_schema_extra={"example": 450.0})
    importance_index: float = Field(..., ge=0.0, le=10.0, json_schema_extra={"example": 10.0})
    downstream_lines: int = Field(default=5, ge=0, json_schema_extra={"example": 18})


class MachineEvaluationRequest(BaseModel):
    machine_id: str = Field(default="MACHINE-01", json_schema_extra={"example": "CNC-SILICON-01"})
    sensor_reading: dict[str, float]
    material: MaterialInput | None = None
    timestamp: float | None = Field(
        default=None,
        description="Optional UNIX timestamp in seconds (useful for deterministic cooldown testing).",
    )


@lru_cache(maxsize=1)
def get_pipeline() -> FactoryMonitorPipeline:
    return FactoryMonitorPipeline()


@app.get("/", include_in_schema=False)
def serve_dashboard() -> FileResponse:
    if not STATIC_INDEX.exists():
        raise HTTPException(status_code=404, detail="Dashboard HTML not found.")
    return FileResponse(STATIC_INDEX)


@app.get("/health")
def health_check() -> dict[str, Any]:
    pipeline = get_pipeline()
    return {
        "status": "ok",
        "team": "codeblaze",
        "whatsapp_provider": pipeline.alerter.provider,
        "manager_whatsapp_number": pipeline.alerter.manager_number,
        "cooldown_seconds": pipeline.alerter.debouncer.cooldown_seconds,
    }


@app.get("/machine/baselines")
def get_machine_baselines() -> dict[str, Any]:
    pipeline = get_pipeline()
    baselines = pipeline.machine_analyzer.baselines
    return {
        "baselines": baselines,
        "nominal_telemetry": generate_nominal_telemetry(baselines),
        "model_name": pipeline.machine_analyzer.bundle.get("model_name"),
        "metrics": pipeline.machine_analyzer.bundle.get("metrics"),
    }


@app.post("/predict/machine")
def predict_machine_condition(payload: MachineEvaluationRequest) -> dict[str, Any]:
    pipeline = get_pipeline()
    try:
        return pipeline.machine_analyzer.analyze(payload.sensor_reading, machine_id=payload.machine_id)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/predict/material")
def classify_material(material: MaterialInput) -> dict[str, Any]:
    pipeline = get_pipeline()
    return pipeline.material_classifier.classify_one(material.model_dump())


@app.get("/materials/general")
def classify_general_raw_materials() -> dict[str, Any]:
    pipeline = get_pipeline()
    return {"materials": pipeline.material_classifier.classify_general_raw_materials()}


@app.post("/monitor/evaluate")
def monitor_and_alert(payload: MachineEvaluationRequest) -> dict[str, Any]:
    pipeline = get_pipeline()
    mat_dict = payload.material.model_dump() if payload.material else None
    try:
        return pipeline.evaluate_machine_event(
            machine_id=payload.machine_id,
            sensor_reading=payload.sensor_reading,
            material=mat_dict,
            timestamp=payload.timestamp,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/alerts/status")
def get_alert_status(limit: int = 20) -> dict[str, Any]:
    pipeline = get_pipeline()
    return {
        "provider": pipeline.alerter.provider,
        "manager_whatsapp_number": pipeline.alerter.manager_number,
        "cooldown_seconds": pipeline.alerter.debouncer.cooldown_seconds,
        "active_cooldowns": pipeline.alerter.debouncer.snapshot(),
        "recent_alerts": pipeline.alerter.read_history(limit=limit),
    }


@app.post("/alerts/reset")
def reset_alert_cooldown(machine_id: str | None = None) -> dict[str, str]:
    pipeline = get_pipeline()
    key = f"{machine_id}:SENSOR_ANOMALY" if machine_id else None
    pipeline.alerter.debouncer.reset(key)
    return {"status": "reset", "scope": key or "all"}
