"""
Router público para enlaces temporales compartidos.
No requiere autenticación JWT para permitir descarga externa protegida.
"""
from datetime import datetime, timezone as tz
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core.encryption import decrypt_file
from ..core.security import verify_password
from ..models.models import File as FileModel, SharedLink, FileCategory
from ..schemas.schemas import PublicShareInfo, PublicDownloadRequest

router = APIRouter(prefix="/public/share", tags=["Compartidos Públicos"])


def _user_upload_dir(user_id: int) -> Path:
    return settings.upload_path / str(user_id)


@router.get("/{token}", response_model=PublicShareInfo)
def get_share_info(token: str, db: Session = Depends(get_db)):
    share = db.query(SharedLink).filter(SharedLink.token == token).first()
    if not share:
        raise HTTPException(status_code=404, detail="El enlace no existe o ha sido revocado.")

    db_file = db.query(FileModel).filter(FileModel.id == share.file_id).first()
    if not db_file or db_file.deleted_at:
        raise HTTPException(status_code=404, detail="El archivo ya no está disponible.")

    now = datetime.now(tz.utc)
    exp = share.expires_at.replace(tzinfo=tz.utc) if share.expires_at.tzinfo is None else share.expires_at
    is_expired = exp < now

    return PublicShareInfo(
        token=share.token,
        file_name=db_file.original_name,
        category=db_file.category.value if hasattr(db_file.category, "value") else str(db_file.category),
        size_bytes=db_file.size_bytes or 0,
        expires_at=share.expires_at,
        is_expired=is_expired,
        requires_password=bool(share.password_hash),
    )


@router.post("/{token}/download")
def download_shared_file(
    token: str,
    body: PublicDownloadRequest = PublicDownloadRequest(),
    db: Session = Depends(get_db),
):
    share = db.query(SharedLink).filter(SharedLink.token == token).first()
    if not share:
        raise HTTPException(status_code=404, detail="El enlace no existe o ha sido revocado.")

    now = datetime.now(tz.utc)
    exp = share.expires_at.replace(tzinfo=tz.utc) if share.expires_at.tzinfo is None else share.expires_at
    if exp < now:
        raise HTTPException(status_code=410, detail="Este enlace ha caducado.")

    if share.password_hash:
        if not body.password or not verify_password(body.password, share.password_hash):
            raise HTTPException(status_code=401, detail="Contraseña de acceso incorrecta.")

    db_file = db.query(FileModel).filter(FileModel.id == share.file_id).first()
    if not db_file or db_file.deleted_at:
        raise HTTPException(status_code=404, detail="El archivo ya no está disponible.")

    # Incrementar contador de descargas
    share.download_count += 1
    db.commit()

    # Si es una nota en texto
    if db_file.category == FileCategory.note:
        content_bytes = (db_file.note_content or "").encode("utf-8")
        filename = db_file.original_name
        if not filename.endswith((".txt", ".md")):
            filename = f"{filename}.txt"
        return Response(
            content=content_bytes,
            media_type="text/plain; charset=utf-8",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "Access-Control-Allow-Origin": "*",
            },
        )

    file_path = _user_upload_dir(db_file.owner_id) / db_file.stored_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="El archivo físico no se encuentra en el servidor.")

    try:
        encrypted_data = file_path.read_bytes()
        plain_data = decrypt_file(encrypted_data)
    except Exception:
        raise HTTPException(status_code=500, detail="Error al descifrar el archivo.")

    return Response(
        content=plain_data,
        media_type=db_file.mime_type or "application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{db_file.original_name}"',
            "Access-Control-Allow-Origin": "*",
        },
    )
