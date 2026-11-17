"""
Servicio auxiliar para registrar eventos en la bitácora de auditoría (ActivityLog).
"""
from datetime import datetime, timezone
from typing import Optional
from sqlalchemy.orm import Session
from ..models.models import ActivityLog


def record_activity(
    db: Session,
    user_id: int,
    action: str,
    description: str,
    ip_address: Optional[str] = None
) -> None:
    try:
        entry = ActivityLog(
            user_id=user_id,
            action=action,
            description=description,
            ip_address=ip_address,
            created_at=datetime.now(timezone.utc)
        )
        db.add(entry)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"[ActivityLog] Error al registrar evento '{action}': {e}")
