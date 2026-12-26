"""
Router de usuarios — perfil extendido con avatar guardado en disco local.
"""
import uuid
import random
import string
from datetime import datetime, timezone, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from fastapi.responses import Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core.dependencies import get_current_user
from ..core.security import verify_password, hash_password
from ..core.activity import record_activity
from ..services.storage_service import save_avatar, read_avatar, delete_avatar
from ..models.models import User, File as FileModel, FileCategory, VerificationCode, ActivityLog
from ..schemas.schemas import (
    UserPublic, UserUpdateRequest,
    ChangePasswordRequest, StorageStats, MessageResponse,
    AccountActionRequest, ConfirmAccountActionRequest,
    ActivityLogResponse,
)

router = APIRouter(prefix="/users", tags=["Usuarios"])

ALLOWED_AVATAR = {"image/jpeg", "image/png", "image/webp", "image/gif"}


def _avatar_file(avatar_path: str) -> Path:
    """Ruta absoluta del avatar en disco local (dentro de uploads/avatars)."""
    return settings.avatar_path / Path(avatar_path).name


def _avatar_delete(avatar_path: str) -> None:
    try:
        delete_avatar(avatar_path)
    except Exception:
        pass


@router.get("/me", response_model=UserPublic)
def get_profile(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/me", response_model=UserPublic)
def update_profile(
    body: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = body.model_dump(exclude_unset=True)

    # No permitir dejar el correo principal en vacío/None
    if "email" in data and data["email"] is None:
        del data["email"]

    if "email" in data and data["email"] != current_user.email:
        if db.query(User).filter(func.lower(User.email) == data["email"].lower()).first():
            raise HTTPException(status_code=400, detail="Este correo ya está en uso.")

    for field, value in data.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/avatar", response_model=UserPublic)
async def upload_avatar(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Sube o reemplaza la foto de perfil (se guarda en uploads/avatars)."""
    if file.content_type not in ALLOWED_AVATAR:
        raise HTTPException(status_code=400, detail="Solo se permiten imágenes JPG, PNG, WEBP o GIF.")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="La imagen no puede superar 10 MB.")

    if current_user.avatar_path:
        _avatar_delete(current_user.avatar_path)

    ext = (file.filename or "img").rsplit(".", 1)[-1].lower()
    if ext not in {"jpg", "jpeg", "png", "webp", "gif"}:
        ext = "png"
    filename = f"{current_user.id}_{uuid.uuid4().hex[:8]}.{ext}"

    current_user.avatar_path = save_avatar(filename, content, content_type=file.content_type or "image/png")
    db.commit()
    db.refresh(current_user)
    return current_user


def _serve_avatar(avatar_path):
    if not avatar_path:
        raise HTTPException(status_code=404, detail="Sin avatar.")
    result = read_avatar(avatar_path)
    if result is None:
        raise HTTPException(status_code=404, detail="Avatar no disponible.")
    data, mime = result
    return Response(content=data, media_type=mime, headers={"Cache-Control": "private, max-age=3600"})


@router.get("/me/avatar")
def get_my_avatar(current_user: User = Depends(get_current_user)):
    """Devuelve el avatar del usuario actual desde el disco local."""
    return _serve_avatar(current_user.avatar_path)


@router.get("/{user_id}/avatar")
def get_user_avatar(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Devuelve el avatar de cualquier usuario desde el disco local."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Sin avatar.")
    return _serve_avatar(user.avatar_path)


@router.post("/me/password", response_model=MessageResponse)
def change_password(
    body: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(body.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Contraseña actual incorrecta.")
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="La nueva contraseña es demasiado corta.")
    current_user.hashed_password = hash_password(body.new_password)
    db.commit()
    record_activity(db, current_user.id, "password_change", "Contraseña de la cuenta actualizada exitosamente")
    return {"message": "Contraseña actualizada correctamente."}


@router.get("/me/storage", response_model=StorageStats)
def get_storage(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    total_files = db.query(func.count(FileModel.id)).filter(
        FileModel.owner_id == current_user.id,
        FileModel.deleted_at == None,
    ).scalar()
    total_bytes = db.query(func.sum(FileModel.size_bytes)).filter(
        FileModel.owner_id == current_user.id,
        FileModel.deleted_at == None,
    ).scalar() or 0

    by_category = {}
    for cat in FileCategory:
        cat_bytes = (
            db.query(func.sum(FileModel.size_bytes))
            .filter(
                FileModel.owner_id == current_user.id,
                FileModel.category == cat,
                FileModel.deleted_at == None,
            )
            .scalar() or 0
        )
        by_category[cat.value] = cat_bytes

    return StorageStats(total_files=total_files, total_bytes=total_bytes, by_category=by_category)


# ── Deshabilitar / eliminar cuenta ────────────────────────────

def _send_account_email(email: str, username: str, code: str, action: str):
    """Envía el correo con el código — se ejecuta en background."""
    try:
        from ..services.email_service import _send_security_email
        from ..core.config import settings as _s
        subject_map = {
            "disable": f"[{_s.APP_NAME}] Solicitud para deshabilitar tu cuenta",
            "delete":  f"[{_s.APP_NAME}] Solicitud para eliminar tu cuenta permanentemente",
        }
        action_label = "DESHABILITAR" if action == "disable" else "ELIMINAR PERMANENTEMENTE"
        warning = (
            "Puedes reactivarla en cualquier momento contactando soporte."
            if action == "disable" else
            "⚠️ Esta acción es <strong>irreversible</strong>. Se borrarán todos tus archivos y datos."
        )
        html = f"""
        <div style="font-family:sans-serif;max-width:520px;margin:auto;padding:32px;
                    border:1px solid #e5e5e5;border-radius:12px;background:#fafafa">
          <div style="text-align:center;margin-bottom:24px">
            <h2 style="color:#C9A84C;margin:0;font-size:24px">🔒 {_s.APP_NAME}</h2>
            <p style="color:#888;font-size:13px;margin:4px 0 0">Seguridad de cuenta</p>
          </div>
          <hr style="border:none;border-top:1px solid #eee;margin:0 0 24px">
          <p style="font-size:15px;color:#333">Hola <strong>{username}</strong>,</p>
          <p style="font-size:14px;color:#555;line-height:1.6">
            Recibimos una solicitud para <strong>{action_label}</strong> tu cuenta.<br>
            {warning}
          </p>
          <div style="text-align:center;margin:28px 0">
            <span style="font-size:38px;font-weight:700;letter-spacing:14px;
                         color:#1a1814;background:#f0ead6;padding:16px 28px;
                         border-radius:10px;display:inline-block">{code}</span>
          </div>
          <p style="font-size:13px;color:#888;text-align:center;line-height:1.6">
            El código expira en <strong>15 minutos</strong>.<br>
            Si no fuiste tú, ignora este mensaje y cambia tu contraseña.
          </p>
        </div>
        """
        _send_security_email(to=email, subject=subject_map[action], html_body=html)
    except Exception as e:
        print(f"[EMAIL] Error enviando código de cuenta: {e}")


@router.post("/me/request-account-action", response_model=MessageResponse)
def request_account_action(
    body: AccountActionRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Envía un código al correo del usuario para deshabilitar o eliminar su cuenta."""
    if body.action not in ("disable", "delete"):
        raise HTTPException(status_code=400, detail="Acción no válida. Usa 'disable' o 'delete'.")

    # Generar y guardar el código primero
    db.query(VerificationCode).filter(
        VerificationCode.user_id == current_user.id,
        VerificationCode.used == False,
    ).delete()
    db.commit()

    code = "".join(random.choices(string.digits, k=6))
    expires = datetime.now(timezone.utc) + timedelta(minutes=15)
    db.add(VerificationCode(user_id=current_user.id, code=code, expires_at=expires))
    db.commit()

    # Enviar el correo en background (no bloquea la respuesta)
    background_tasks.add_task(_send_account_email, current_user.email, current_user.username, code, body.action)

    if settings.LOCAL_MODE:
        return {"message": "Modo local: el código se muestra en la consola del backend. Válido por 15 minutos."}
    masked = current_user.email[:2] + "***" + current_user.email[current_user.email.index("@"):]
    return {"message": f"Código enviado a {masked}. Válido por 15 minutos."}


@router.post("/me/confirm-disable", response_model=MessageResponse)
def confirm_disable_account(
    body: ConfirmAccountActionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Confirma la deshabilitación de cuenta con el código recibido por correo."""
    now = datetime.now(timezone.utc)
    record = db.query(VerificationCode).filter(
        VerificationCode.user_id == current_user.id,
        VerificationCode.code == body.code,
        VerificationCode.used == False,
    ).first()

    if not record:
        raise HTTPException(status_code=400, detail="Código inválido.")
    expires = record.expires_at.replace(tzinfo=timezone.utc) if record.expires_at.tzinfo is None else record.expires_at
    if now > expires:
        raise HTTPException(status_code=400, detail="El código ha expirado.")

    record.used = True
    current_user.is_active = False
    db.commit()
    return {"message": "Cuenta deshabilitada. Puedes reactivarla contactando soporte."}


@router.post("/me/confirm-delete", response_model=MessageResponse)
def confirm_delete_account(
    body: ConfirmAccountActionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Confirma la eliminación permanente de la cuenta con el código recibido por correo."""
    now = datetime.now(timezone.utc)
    record = db.query(VerificationCode).filter(
        VerificationCode.user_id == current_user.id,
        VerificationCode.code == body.code,
        VerificationCode.used == False,
    ).first()

    if not record:
        raise HTTPException(status_code=400, detail="Código inválido.")
    expires = record.expires_at.replace(tzinfo=timezone.utc) if record.expires_at.tzinfo is None else record.expires_at
    if now > expires:
        raise HTTPException(status_code=400, detail="El código ha expirado.")

    # Eliminar avatar del disco si existe
    if current_user.avatar_path:
        _avatar_delete(current_user.avatar_path)

    # La cascada del modelo elimina archivos, amistades, mensajes, participaciones, etc.
    db.delete(current_user)
    db.commit()
    return {"message": "Cuenta eliminada permanentemente."}


# ── Historial de actividad (Auditoría) ───────────────────────────

@router.get("/me/activity", response_model=list[ActivityLogResponse])
def get_my_activity(
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Devuelve los eventos recientes de auditoría de la cuenta."""
    logs = (
        db.query(ActivityLog)
        .filter(ActivityLog.user_id == current_user.id)
        .order_by(ActivityLog.created_at.desc())
        .limit(limit)
        .all()
    )
    return logs


@router.delete("/me/activity", response_model=MessageResponse)
def clear_my_activity(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Limpia el historial de actividad del usuario."""
    db.query(ActivityLog).filter(ActivityLog.user_id == current_user.id).delete()
    db.commit()
    return {"message": "Historial de actividad vaciado."}
