"""Persistent JSON-RPC stdio worker bridging NOVA COMMAND Express backend to Python ML & WhatsApp engine."""

from __future__ import annotations

import json
import sys
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

load_dotenv(BASE_DIR / ".env")

from src.machine_health import generate_nominal_telemetry
from src.monitor_pipeline import FactoryMonitorPipeline


def handle_request(pipeline: FactoryMonitorPipeline, req: dict) -> dict:
    action = req.get("action")
    payload = req.get("payload") or {}

    if action == "overview":
        baselines = pipeline.machine_analyzer.baselines
        return {
            "model_name": pipeline.machine_analyzer.bundle.get("model_name"),
            "model_metrics": pipeline.machine_analyzer.bundle.get("metrics"),
            "material_model_name": pipeline.material_classifier.bundle.get("model_name"),
            "material_metrics": pipeline.material_classifier.bundle.get("metrics"),
            "baselines": baselines,
            "nominal_telemetry": generate_nominal_telemetry(baselines),
            "general_materials": pipeline.material_classifier.classify_general_raw_materials(),
            "alert_config": {
                "provider": pipeline.alerter.provider,
                "manager_whatsapp_number": pipeline.alerter.manager_number,
                "cooldown_seconds": pipeline.alerter.debouncer.cooldown_seconds,
                "escalation_delta_pct": pipeline.alerter.debouncer.escalation_delta_pct,
                "active_cooldowns": pipeline.alerter.debouncer.snapshot(),
                "recent_alerts": pipeline.alerter.read_history(limit=25),
            },
        }

    if action == "evaluate_machine":
        machine_id = str(payload.get("machine_id") or "M-004")
        sensor_reading = payload.get("sensor_reading") or {}
        material = payload.get("material")
        timestamp = payload.get("timestamp")
        return pipeline.evaluate_machine_event(
            machine_id=machine_id,
            sensor_reading=sensor_reading,
            material=material,
            timestamp=float(timestamp) if timestamp is not None else None,
        )

    if action == "classify_material":
        return pipeline.material_classifier.classify_one(payload)

    if action == "general_materials":
        return {"materials": pipeline.material_classifier.classify_general_raw_materials()}

    if action == "alert_status":
        limit = int(payload.get("limit", 25))
        return {
            "provider": pipeline.alerter.provider,
            "manager_whatsapp_number": pipeline.alerter.manager_number,
            "cooldown_seconds": pipeline.alerter.debouncer.cooldown_seconds,
            "escalation_delta_pct": pipeline.alerter.debouncer.escalation_delta_pct,
            "active_cooldowns": pipeline.alerter.debouncer.snapshot(),
            "recent_alerts": pipeline.alerter.read_history(limit=limit),
        }

    if action == "reset_cooldown":
        machine_id = payload.get("machine_id")
        key = f"{machine_id}:SENSOR_ANOMALY" if machine_id else None
        pipeline.alerter.debouncer.reset(key)
        return {"status": "reset", "scope": key or "all"}

    raise ValueError(f"Unsupported ML worker action: {action!r}")


def main() -> None:
    pipeline = FactoryMonitorPipeline()
    sys.stdout.write(json.dumps({"ready": True}) + "\n")
    sys.stdout.flush()

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            data = handle_request(pipeline, req)
            resp = {"id": req_id, "ok": True, "data": data}
        except Exception as exc:  # noqa: BLE001
            resp = {"id": req_id, "ok": False, "error": str(exc)}
        sys.stdout.write(json.dumps(resp) + "\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
