"""Urgency-aware WhatsApp manager alerting with thread-safe alert cooldown / debouncing."""

from __future__ import annotations

import json
import os
import threading
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable
from urllib.parse import quote_plus

import requests

DEFAULT_MANAGER_WHATSAPP_NUMBER = "whatsapp:+917047813773"

URGENCY_RANK: dict[str, int] = {
    "NONE": 0,
    "MODERATE": 1,
    "HIGH": 2,
    "CRITICAL": 3,
}


def normalize_whatsapp_number(number: str | None) -> str:
    """Normalize a phone number into 'whatsapp:+<digits>' format."""
    raw = (number or DEFAULT_MANAGER_WHATSAPP_NUMBER).strip()
    digits = "".join(ch for ch in raw if ch.isdigit())
    if not digits:
        digits = "917047813773"
    return f"whatsapp:+{digits}"


def digits_only(number: str) -> str:
    return "".join(ch for ch in number if ch.isdigit())


@dataclass
class CooldownRecord:
    last_sent_ts: float
    last_urgency: str
    last_max_deviation_pct: float
    suppressed_count: int = 0
    last_suppressed_ts: float | None = None


def determine_alert_urgency(
    health_report: dict[str, Any],
    material_tier: str | None = None,
) -> dict[str, Any]:
    """Compute manager alert urgency from sensor % increases, ML failure prob, and material priority."""
    risky_factors: list[dict[str, Any]] = health_report.get("risky_factor_increases", [])
    failure_prob = float(health_report.get("failure_probability", 0.0))
    ml_pred = bool(health_report.get("ml_predicted_failure", False))
    max_dev = float(health_report.get("max_deviation_pct", 0.0))

    max_risk_dev = max((abs(float(item["deviation_pct"])) for item in risky_factors), default=0.0)
    effective_dev = max(max_risk_dev, max_dev if not health_report.get("is_optimal", True) else 0.0)

    if health_report.get("is_optimal", True) and not ml_pred and max_risk_dev < 8.0:
        base_urgency = "NONE"
    elif failure_prob >= 0.70 or effective_dev >= 22.0 or len(risky_factors) >= 3:
        base_urgency = "CRITICAL"
    elif ml_pred or failure_prob >= 0.45 or effective_dev >= 14.0 or len(risky_factors) >= 2:
        base_urgency = "HIGH"
    else:
        base_urgency = "MODERATE"

    escalated_by_material = False
    final_urgency = base_urgency
    if material_tier == "HIGHLY_IMPORTANT" and base_urgency in ("MODERATE", "HIGH"):
        final_urgency = "HIGH" if base_urgency == "MODERATE" else "CRITICAL"
        escalated_by_material = True

    return {
        "urgency": final_urgency,
        "base_urgency": base_urgency,
        "escalated_by_material_priority": escalated_by_material,
        "material_tier": material_tier,
        "effective_deviation_pct": round(effective_dev, 2),
        "failure_probability": round(failure_prob, 4),
    }


def format_whatsapp_message(
    machine_id: str,
    urgency: str,
    health_report: dict[str, Any],
    material_info: dict[str, Any] | None = None,
    suppressed_prior_count: int = 0,
) -> str:
    """Format a concise, actionable WhatsApp message for the factory manager."""
    urgency_badge = {
        "CRITICAL": "[CRITICAL - IMMEDIATE ACTION]",
        "HIGH": "[HIGH URGENCY]",
        "MODERATE": "[MODERATE WARNING]",
    }.get(urgency, "[FACTORY ALERT]")

    lines = [
        f"{urgency_badge} Machine {machine_id}",
        f"Condition: {health_report.get('condition_status')} | ML Failure Risk: {health_report.get('failure_probability', 0.0) * 100:.1f}%",
        f"Overall Deviation: {health_report.get('overall_deviation_pct', 0.0):.2f}% (Max: {health_report.get('max_deviation_pct', 0.0):.2f}%)",
    ]

    if material_info:
        lines.append(
            f"Material Line: {material_info.get('material_name')} ({material_info.get('importance_tier')})"
        )

    risky = health_report.get("risky_factor_increases") or health_report.get("top_deviated_factors", [])[:3]
    if risky:
        lines.append("Deviated Factors:")
        for item in risky[:4]:
            sign = "+" if float(item["deviation_pct"]) >= 0 else ""
            lines.append(
                f"- {item['factor']}: {item['observed']} vs optimal {item['optimal_mean']} ({sign}{item['deviation_pct']}%)"
            )

    if suppressed_prior_count > 0:
        lines.append(f"Note: {suppressed_prior_count} duplicate alert(s) were debounced during prior cooldown.")

    if urgency == "CRITICAL":
        lines.append("Action: Inspect machine immediately, verify cooling/lubrication, and protect production line.")
    elif urgency == "HIGH":
        lines.append("Action: Dispatch maintenance technician within 15 minutes to inspect elevated sensors.")
    else:
        lines.append("Action: Monitor trend closely and schedule preventive check.")

    return "\n".join(lines)


class AlertDebouncer:
    """Per-machine alert cooldown manager to prevent alert fatigue during sustained spikes."""

    def __init__(
        self,
        cooldown_seconds: float = 600.0,
        escalation_delta_pct: float = 15.0,
        state_file: str | Path | None = None,
        now_fn: Callable[[], float] | None = None,
    ) -> None:
        self.cooldown_seconds = max(0.0, float(cooldown_seconds))
        self.escalation_delta_pct = max(0.0, float(escalation_delta_pct))
        self.state_file = Path(state_file) if state_file else None
        self._now_fn = now_fn or time.time
        self._lock = threading.Lock()
        self._state: dict[str, CooldownRecord] = {}
        self._load_state()

    def _load_state(self) -> None:
        if not self.state_file or not self.state_file.exists():
            return
        try:
            raw = json.loads(self.state_file.read_text(encoding="utf-8"))
            for key, rec in raw.items():
                self._state[key] = CooldownRecord(**rec)
        except (json.JSONDecodeError, TypeError, KeyError):
            self._state = {}

    def _save_state(self) -> None:
        if not self.state_file:
            return
        self.state_file.parent.mkdir(parents=True, exist_ok=True)
        serializable = {key: asdict(rec) for key, rec in self._state.items()}
        self.state_file.write_text(json.dumps(serializable, indent=2), encoding="utf-8")

    def should_send(
        self,
        alert_key: str,
        urgency: str,
        max_deviation_pct: float,
        timestamp: float | None = None,
    ) -> dict[str, Any]:
        """Determine whether an alert should fire or be suppressed by cooldown/debouncing."""
        now = float(self._now_fn() if timestamp is None else timestamp)
        if URGENCY_RANK.get(urgency, 0) <= 0:
            return {
                "send": False,
                "reason": "OPTIMAL_NO_ALERT",
                "suppressed_count": 0,
                "cooldown_remaining_seconds": 0.0,
            }

        with self._lock:
            rec = self._state.get(alert_key)
            if rec is None:
                self._state[alert_key] = CooldownRecord(
                    last_sent_ts=now,
                    last_urgency=urgency,
                    last_max_deviation_pct=max_deviation_pct,
                    suppressed_count=0,
                )
                self._save_state()
                return {
                    "send": True,
                    "reason": "FIRST_ALERT",
                    "prior_suppressed_count": 0,
                    "cooldown_remaining_seconds": self.cooldown_seconds,
                }

            elapsed = now - rec.last_sent_ts
            if elapsed >= self.cooldown_seconds:
                prior_suppressed = rec.suppressed_count
                self._state[alert_key] = CooldownRecord(
                    last_sent_ts=now,
                    last_urgency=urgency,
                    last_max_deviation_pct=max_deviation_pct,
                    suppressed_count=0,
                )
                self._save_state()
                return {
                    "send": True,
                    "reason": "COOLDOWN_EXPIRED",
                    "prior_suppressed_count": prior_suppressed,
                    "cooldown_remaining_seconds": self.cooldown_seconds,
                }

            urgency_jumped = URGENCY_RANK.get(urgency, 0) > URGENCY_RANK.get(rec.last_urgency, 0)
            dev_jumped = (max_deviation_pct - rec.last_max_deviation_pct) >= self.escalation_delta_pct
            if urgency_jumped and dev_jumped:
                prior_suppressed = rec.suppressed_count
                self._state[alert_key] = CooldownRecord(
                    last_sent_ts=now,
                    last_urgency=urgency,
                    last_max_deviation_pct=max_deviation_pct,
                    suppressed_count=0,
                )
                self._save_state()
                return {
                    "send": True,
                    "reason": "SEVERITY_ESCALATION_OVERRIDE",
                    "prior_suppressed_count": prior_suppressed,
                    "cooldown_remaining_seconds": self.cooldown_seconds,
                }

            rec.suppressed_count += 1
            rec.last_suppressed_ts = now
            self._save_state()
            return {
                "send": False,
                "reason": "COOLDOWN_ACTIVE_DEBOUNCED",
                "suppressed_count": rec.suppressed_count,
                "cooldown_remaining_seconds": round(max(0.0, self.cooldown_seconds - elapsed), 2),
            }

    def snapshot(self) -> dict[str, dict[str, Any]]:
        with self._lock:
            return {key: asdict(rec) for key, rec in self._state.items()}

    def reset(self, alert_key: str | None = None) -> None:
        with self._lock:
            if alert_key is None:
                self._state.clear()
            else:
                self._state.pop(alert_key, None)
            self._save_state()


class WhatsAppManagerAlerter:
    """Sends automated urgency-based WhatsApp alerts to the factory manager with cooldown debouncing."""

    def __init__(
        self,
        provider: str | None = None,
        manager_number: str | None = None,
        cooldown_seconds: float | None = None,
        escalation_delta_pct: float | None = None,
        state_file: str | Path | None = None,
        audit_log_file: str | Path | None = None,
        now_fn: Callable[[], float] | None = None,
    ) -> None:
        self.provider = (provider or os.getenv("WHATSAPP_PROVIDER", "mock")).strip().lower()
        self.manager_number = normalize_whatsapp_number(
            manager_number or os.getenv("MANAGER_WHATSAPP_NUMBER", DEFAULT_MANAGER_WHATSAPP_NUMBER)
        )
        cooldown = (
            float(cooldown_seconds)
            if cooldown_seconds is not None
            else float(os.getenv("ALERT_COOLDOWN_SECONDS", "600"))
        )
        esc_delta = (
            float(escalation_delta_pct)
            if escalation_delta_pct is not None
            else float(os.getenv("ALERT_ESCALATION_DELTA_PCT", "15.0"))
        )
        self.audit_log_file = Path(
            audit_log_file or os.getenv("ALERT_AUDIT_LOG", "logs/whatsapp_alerts.jsonl")
        )
        self.debouncer = AlertDebouncer(
            cooldown_seconds=cooldown,
            escalation_delta_pct=esc_delta,
            state_file=state_file,
            now_fn=now_fn,
        )

    def _build_wa_me_url(self, body: str) -> str:
        return f"https://wa.me/{digits_only(self.manager_number)}?text={quote_plus(body)}"

    def _append_audit_log(
        self,
        provider: str,
        status: str,
        machine_id: str,
        urgency: str,
        body: str,
        extra: dict[str, Any] | None = None,
    ) -> None:
        self.audit_log_file.parent.mkdir(parents=True, exist_ok=True)
        entry = {
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "provider": provider,
            "status": status,
            "to": self.manager_number,
            "machine_id": machine_id,
            "urgency": urgency,
            "message": body,
            "wa_me_url": self._build_wa_me_url(body),
        }
        if extra:
            entry.update(extra)
        with self.audit_log_file.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry) + "\n")

    def _dispatch_twilio(self, body: str, urgency: str, machine_id: str) -> dict[str, Any]:
        sid = os.getenv("TWILIO_ACCOUNT_SID", "")
        token = os.getenv("TWILIO_AUTH_TOKEN", "")
        from_num = normalize_whatsapp_number(os.getenv("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886"))
        if not sid or not token:
            raise RuntimeError("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN must be set for twilio provider.")

        url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
        resp = requests.post(
            url,
            auth=(sid, token),
            data={"From": from_num, "To": self.manager_number, "Body": body},
            timeout=15,
        )
        resp.raise_for_status()
        payload = resp.json()
        self._append_audit_log("twilio", "sent", machine_id, urgency, body, {"sid": payload.get("sid")})
        return {
            "provider": "twilio",
            "status": "sent",
            "to": self.manager_number,
            "sid": payload.get("sid"),
            "wa_me_url": self._build_wa_me_url(body),
        }

    def _dispatch_meta(self, body: str, urgency: str, machine_id: str) -> dict[str, Any]:
        token = os.getenv("META_WHATSAPP_TOKEN", "")
        phone_id = os.getenv("META_WHATSAPP_PHONE_ID", "")
        if not token or not phone_id:
            raise RuntimeError("META_WHATSAPP_TOKEN and META_WHATSAPP_PHONE_ID must be set for meta provider.")

        to_clean = digits_only(self.manager_number)
        url = f"https://graph.facebook.com/v20.0/{phone_id}/messages"
        resp = requests.post(
            url,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={
                "messaging_product": "whatsapp",
                "to": to_clean,
                "type": "text",
                "text": {"body": body},
            },
            timeout=15,
        )
        resp.raise_for_status()
        payload = resp.json()
        self._append_audit_log("meta", "sent", machine_id, urgency, body)
        return {
            "provider": "meta",
            "status": "sent",
            "to": self.manager_number,
            "response": payload,
            "wa_me_url": self._build_wa_me_url(body),
        }

    def _dispatch_callmebot(self, body: str, urgency: str, machine_id: str) -> dict[str, Any]:
        apikey = os.getenv("CALLMEBOT_API_KEY", "")
        if not apikey:
            raise RuntimeError("CALLMEBOT_API_KEY must be set for callmebot provider.")

        phone = digits_only(self.manager_number)
        resp = requests.get(
            "https://api.callmebot.com/whatsapp.php",
            params={"phone": phone, "text": body, "apikey": apikey},
            timeout=15,
        )
        resp.raise_for_status()
        self._append_audit_log("callmebot", "sent", machine_id, urgency, body)
        return {
            "provider": "callmebot",
            "status": "sent",
            "to": self.manager_number,
            "wa_me_url": self._build_wa_me_url(body),
        }

    def _dispatch_mock(self, body: str, urgency: str, machine_id: str) -> dict[str, Any]:
        self._append_audit_log("mock", "logged_mock_whatsapp", machine_id, urgency, body)
        return {
            "provider": "mock",
            "status": "logged_mock_whatsapp",
            "to": self.manager_number,
            "wa_me_url": self._build_wa_me_url(body),
        }

    def read_history(self, limit: int = 30) -> list[dict[str, Any]]:
        if not self.audit_log_file.exists():
            return []
        lines = [line.strip() for line in self.audit_log_file.read_text(encoding="utf-8").splitlines() if line.strip()]
        entries = []
        for line in lines[-limit:]:
            try:
                entries.append(json.loads(line))
            except json.JSONDecodeError:
                continue
        return list(reversed(entries))

    def evaluate_and_notify(
        self,
        machine_id: str,
        health_report: dict[str, Any],
        material_info: dict[str, Any] | None = None,
        timestamp: float | None = None,
    ) -> dict[str, Any]:
        """Evaluate sensor deviations & ML output, enforce cooldown, and dispatch WhatsApp alert if needed."""
        material_tier = material_info.get("importance_tier") if material_info else None
        urgency_info = determine_alert_urgency(health_report, material_tier=material_tier)
        urgency = urgency_info["urgency"]

        if urgency == "NONE":
            return {
                "alert_triggered": False,
                "sent": False,
                "debounced": False,
                "reason": "MACHINE_OPTIMAL",
                "urgency": urgency,
                "urgency_details": urgency_info,
                "manager_number": self.manager_number,
                "message": None,
            }

        alert_key = f"{machine_id}:SENSOR_ANOMALY"
        gate = self.debouncer.should_send(
            alert_key=alert_key,
            urgency=urgency,
            max_deviation_pct=float(health_report.get("max_deviation_pct", 0.0)),
            timestamp=timestamp,
        )

        if not gate["send"]:
            return {
                "alert_triggered": True,
                "sent": False,
                "debounced": True,
                "reason": gate["reason"],
                "suppressed_count": gate["suppressed_count"],
                "cooldown_remaining_seconds": gate["cooldown_remaining_seconds"],
                "urgency": urgency,
                "urgency_details": urgency_info,
                "manager_number": self.manager_number,
                "message": None,
            }

        message = format_whatsapp_message(
            machine_id=machine_id,
            urgency=urgency,
            health_report=health_report,
            material_info=material_info,
            suppressed_prior_count=int(gate.get("prior_suppressed_count", 0)),
        )

        if self.provider == "twilio":
            delivery = self._dispatch_twilio(message, urgency=urgency, machine_id=machine_id)
        elif self.provider == "meta":
            delivery = self._dispatch_meta(message, urgency=urgency, machine_id=machine_id)
        elif self.provider == "callmebot":
            delivery = self._dispatch_callmebot(message, urgency=urgency, machine_id=machine_id)
        else:
            delivery = self._dispatch_mock(message, urgency=urgency, machine_id=machine_id)

        return {
            "alert_triggered": True,
            "sent": True,
            "debounced": False,
            "reason": gate["reason"],
            "cooldown_remaining_seconds": gate["cooldown_remaining_seconds"],
            "urgency": urgency,
            "urgency_details": urgency_info,
            "manager_number": self.manager_number,
            "delivery": delivery,
            "message": message,
        }
