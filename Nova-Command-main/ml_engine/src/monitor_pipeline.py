"""Unified factory monitoring pipeline combining machine health ML, material priority ML, and WhatsApp alerts."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from src.machine_health import MachineHealthAnalyzer
from src.material_classifier import MaterialImportanceClassifier
from src.whatsapp_alerter import WhatsAppManagerAlerter

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_MACHINE_MODEL = BASE_DIR / "models" / "machine_health_model.joblib"
DEFAULT_MATERIAL_MODEL = BASE_DIR / "models" / "material_importance_model.joblib"
DEFAULT_STATE_FILE = BASE_DIR / "logs" / "alert_cooldown_state.json"
DEFAULT_AUDIT_LOG = BASE_DIR / "logs" / "whatsapp_alerts.jsonl"


class FactoryMonitorPipeline:
    """End-to-end evaluator for factory telemetry, raw material priority, and debounced manager alerts."""

    def __init__(
        self,
        machine_model_path: str | Path = DEFAULT_MACHINE_MODEL,
        material_model_path: str | Path = DEFAULT_MATERIAL_MODEL,
        alerter: WhatsAppManagerAlerter | None = None,
    ) -> None:
        self.machine_analyzer = MachineHealthAnalyzer(machine_model_path)
        self.material_classifier = MaterialImportanceClassifier(material_model_path)
        self.alerter = alerter or WhatsAppManagerAlerter(
            state_file=DEFAULT_STATE_FILE,
            audit_log_file=DEFAULT_AUDIT_LOG,
        )

    def evaluate_machine_event(
        self,
        machine_id: str,
        sensor_reading: dict[str, float],
        material: dict[str, Any] | None = None,
        timestamp: float | None = None,
    ) -> dict[str, Any]:
        """Analyze telemetry, classify associated material, and trigger debounced WhatsApp alert if needed."""
        health = self.machine_analyzer.analyze(sensor_reading, machine_id=machine_id)
        material_result = self.material_classifier.classify_one(material) if material else None
        alert_result = self.alerter.evaluate_and_notify(
            machine_id=machine_id,
            health_report=health,
            material_info=material_result,
            timestamp=timestamp,
        )
        return {
            "machine_id": machine_id,
            "machine_health": health,
            "material_classification": material_result,
            "whatsapp_alert": alert_result,
        }
