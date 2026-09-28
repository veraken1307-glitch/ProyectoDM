"""
Router de archivos — versión corregida.
Cambios:
  - Subida de múltiples archivos sin errores
  - Descarga correcta con headers CORS
  - Visualización inline para imágenes/audio/video
"""
import uuid
from pathlib import Path
from typing import Optional, List

from datetime import datetime, timezone as tz
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.orm import Session

from ..core.config import settings
from ..core.database import get_db
from ..core.dependencies import get_current_user
from ..core.encryption import encrypt_file, decrypt_file
from ..models.models import File as FileModel, FileCategory, QuickAccess, User
from ..schemas.schemas import (
    FileResponse, FileListResponse, NoteCreateRequest,
    NoteUpdateRequest, QuickAccessResponse, MessageResponse,
)

router = APIRouter(prefix="/files", tags=["Archivos"])

EXTENSION_TO_CATEGORY = {
    "jpg": FileCategory.image,  "jpeg": FileCategory.image,
    "png": FileCategory.image,  "gif":  FileCategory.image,
    "webp": FileCategory.image,
    "mp4": FileCategory.video,  "mov": FileCategory.video,  "avi": FileCategory.video,
    "mp3": FileCategory.audio,  "wav": FileCategory.audio,
    "m4a": FileCategory.audio,  "ogg": FileCategory.audio,
    "pdf": FileCategory.document, "docx": FileCategory.document,
    "xlsx": FileCategory.document,
    "txt": FileCategory.note,   "md": FileCategory.note,
}

INLINE_MIME = {
    "image/jpeg", "image/png", "image/gif", "image/webp",
    "audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg",
    "video/mp4", "video/quicktime",
    "application/pdf", "text/plain",
}


def _user_upload_dir(user_id: int) -> Path:
    folder = settings.upload_path / str(user_id)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def _get_file_or_404(file_id: int, user_id: int, db: Session) -> FileModel:
    f = db.query(FileModel).filter(
        FileModel.id == file_id,
        FileModel.owner_id == user_id,
    ).first()
    if not f:
        raise HTTPException(status_code=404, detail="Archivo no encontrado.")
    return f


# ── Subida única ──────────────────────────────────────────────

async def _save_file(file: UploadFile, category: Optional[str], user_id: int, db: Session) -> FileModel:
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in settings.allowed_extensions_set:
        raise HTTPException(status_code=400, detail=f"Extensión .{ext} no permitida.")

    content = await file.read()
    if len(content) > settings.max_file_size_bytes:
        raise HTTPException(status_code=413, detail=f"El archivo supera el límite de {settings.MAX_FILE_SIZE_MB} MB.")

    if category and category in [c.value for c in FileCategory]:
        cat = FileCategory(category)
    else:
        cat = EXTENSION_TO_CATEGORY.get(ext, FileCategory.document)

    encrypted = encrypt_file(content)
    stored_name = f"{uuid.uuid4().hex}.enc"
    file_path = _user_upload_dir(user_id) / stored_name
    file_path.write_bytes(encrypted)

    db_file = FileModel(
        owner_id=user_id,
        original_name=file.filename,
        stored_name=stored_name,
        category=cat,
        mime_type=file.content_type,
        size_bytes=len(content),
        is_encrypted=True,
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)
    return db_file


@router.post("/upload", response_model=FileResponse, status_code=201)
async def upload_file(
    file: UploadFile = File(...),
    category: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await _save_file(file, category, current_user.id, db)


# ── Subida múltiple ───────────────────────────────────────────

@router.post("/upload-multiple", response_model=List[FileResponse], status_code=201)
async def upload_multiple(
    files: List[UploadFile] = File(...),
    category: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Sube múltiples archivos en una sola llamada. Continúa aunque alguno falle."""
    results = []
    errors = []
    for f in files:
        try:
            saved = await _save_file(f, category, current_user.id, db)
            results.append(saved)
        except HTTPException as e:
            errors.append({"file": f.filename, "error": e.detail})
        except Exception as e:
            errors.append({"file": f.filename, "error": str(e)})

    if not results and errors:
        raise HTTPException(status_code=400, detail=errors)

    return results


# ── Listar ────────────────────────────────────────────────────

@router.get("", response_model=FileListResponse)
def list_files(
    category: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(FileModel).filter(
        FileModel.owner_id == current_user.id,
        FileModel.deleted_at == None,  # excluir archivos en papelera
    )
    if category:
        try:
            query = query.filter(FileModel.category == FileCategory(category))
        except ValueError:
            raise HTTPException(status_code=400, detail="Categoría inválida.")
    if search:
        query = query.filter(FileModel.original_name.ilike(f"%{search}%"))

    total = query.count()
    items = query.order_by(FileModel.created_at.desc()).offset(skip).limit(limit).all()
    return FileListResponse(total=total, items=items)

# ── Metadatos ─────────────────────────────────────────────────

@router.get("/quick", response_model=list[QuickAccessResponse])
def get_quick_access(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(QuickAccess)
        .filter(QuickAccess.user_id == current_user.id)
        .order_by(QuickAccess.added_at.desc())
        .all()
    )

# ── Papelera ───────────────────────────────────────────────── 

from datetime import datetime, timezone as tz


@router.get("/trash", response_model=FileListResponse)
def list_trash(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Lista archivos en la papelera del usuario."""
    items = (
        db.query(FileModel)
        .filter(
            FileModel.owner_id == current_user.id,
            FileModel.deleted_at != None,
        )
        .order_by(FileModel.deleted_at.desc())
        .all()
    )
    return FileListResponse(total=len(items), items=items)


@router.post("/{file_id}/restore", response_model=MessageResponse)
def restore_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Restaura un archivo desde la papelera."""
    f = db.query(FileModel).filter(
        FileModel.id == file_id,
        FileModel.owner_id == current_user.id,
        FileModel.deleted_at != None,
    ).first()
    if not f:
        raise HTTPException(status_code=404, detail="Archivo no encontrado en la papelera.")
    f.deleted_at = None
    db.commit()
    return {"message": f"'{f.original_name}' restaurado correctamente."}


@router.delete("/{file_id}/permanent", response_model=MessageResponse)
def delete_permanent(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Elimina definitivamente un archivo de la papelera."""
    f = db.query(FileModel).filter(
        FileModel.id == file_id,
        FileModel.owner_id == current_user.id,
        FileModel.deleted_at != None,
    ).first()
    if not f:
        raise HTTPException(status_code=404, detail="Archivo no encontrado en la papelera.")

    # Borrar archivo físico
    if f.stored_name:
        file_path = _user_upload_dir(current_user.id) / f.stored_name
        if file_path.exists():
            file_path.unlink()

    db.delete(f)
    db.commit()
    return {"message": f"'{f.original_name}' eliminado definitivamente."}

# ── Visualización inline ──────────────────────────────────────

@router.get("/{file_id}/view")
def view_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db_file = _get_file_or_404(file_id, current_user.id, db)
    file_path = _user_upload_dir(current_user.id) / db_file.stored_name

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Archivo físico no encontrado.")

    encrypted_data = file_path.read_bytes()
    try:
        plain_data = decrypt_file(encrypted_data)
    except ValueError:
        raise HTTPException(status_code=500, detail="Error al descifrar el archivo.")

    mime = db_file.mime_type or "application/octet-stream"
    disposition = "inline" if mime in INLINE_MIME else "attachment"

    return Response(
        content=plain_data,
        media_type=mime,
        headers={
            "Content-Disposition": f'{disposition}; filename="{db_file.original_name}"',
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "private, max-age=3600",
        },
    )

@router.get("/{file_id}", response_model=FileResponse)
def get_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _get_file_or_404(file_id, current_user.id, db)


# ── Descarga ──────────────────────────────────────────────────

@router.get("/{file_id}/download")
def download_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db_file = _get_file_or_404(file_id, current_user.id, db)
    file_path = _user_upload_dir(current_user.id) / db_file.stored_name

    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Archivo físico no encontrado.")

    encrypted_data = file_path.read_bytes()
    try:
        plain_data = decrypt_file(encrypted_data)
    except ValueError:
        raise HTTPException(status_code=500, detail="Error al descifrar el archivo.")

    return Response(
        content=plain_data,
        media_type=db_file.mime_type or "application/octet-stream",
        headers={
            "Content-Disposition": f'attachment; filename="{db_file.original_name}"',
            "Access-Control-Allow-Origin": "*",
        },
    )


# ── Eliminar (mover a papelera) ───────────────────────────────

@router.delete("/{file_id}", response_model=MessageResponse)
def delete_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Mueve el archivo a la papelera (soft delete). No lo elimina físicamente."""
    from datetime import datetime, timezone
    db_file = _get_file_or_404(file_id, current_user.id, db)
    db_file.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": f"'{db_file.original_name}' movido a la papelera."}


# ── Notas ─────────────────────────────────────────────────────

@router.post("/notes", response_model=FileResponse, status_code=201)
def create_note(
    body: NoteCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = FileModel(
        owner_id=current_user.id,
        original_name=body.title,
        stored_name="",
        category=FileCategory.note,
        size_bytes=len(body.content.encode()),
        note_content=body.content,
        is_encrypted=False,
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.put("/notes/{file_id}", response_model=FileResponse)
def update_note(
    file_id: int,
    body: NoteUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    note = _get_file_or_404(file_id, current_user.id, db)
    if note.category != FileCategory.note:
        raise HTTPException(status_code=400, detail="Este archivo no es una nota.")
    if body.title is not None:
        note.original_name = body.title
    if body.content is not None:
        note.note_content = body.content
        note.size_bytes = len(body.content.encode())
    db.commit()
    db.refresh(note)
    return note

# ── Acceso rápido ─────────────────────────────────────────────

@router.post("/{file_id}/quick", response_model=MessageResponse)
def toggle_quick_access(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    _get_file_or_404(file_id, current_user.id, db)
    existing = db.query(QuickAccess).filter(
        QuickAccess.user_id == current_user.id,
        QuickAccess.file_id == file_id,
    ).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"message": "Eliminado del acceso rápido."}
    else:
        qa = QuickAccess(user_id=current_user.id, file_id=file_id)
        db.add(qa)
        db.commit()
        return {"message": "Añadido al acceso rápido."}
 
