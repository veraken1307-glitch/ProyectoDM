import mimetypes
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Optional

from ..core.config import settings


def is_supabase_storage() -> bool:
    return (settings.STORAGE_BACKEND or "local").strip().lower() == "supabase"


def _supabase_headers(content_type: Optional[str] = None, upsert: bool = False) -> dict:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError("SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY no están configuradas.")
    headers = {
        "apikey": settings.SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}",
    }
    if content_type:
        headers["Content-Type"] = content_type
    if upsert:
        headers["x-upsert"] = "true"
    return headers


def _object_url(bucket: str, object_path: str) -> str:
    base = settings.SUPABASE_URL.rstrip("/")
    encoded_path = urllib.parse.quote(object_path.lstrip("/"), safe="/")
    return f"{base}/storage/v1/object/{urllib.parse.quote(bucket, safe='')}/{encoded_path}"


def _supabase_upload(bucket: str, object_path: str, data: bytes, content_type: str = "application/octet-stream") -> None:
    req = urllib.request.Request(
        _object_url(bucket, object_path),
        data=data,
        headers=_supabase_headers(content_type=content_type, upsert=True),
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            resp.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Error subiendo a Supabase Storage ({e.code}): {detail}") from e


def _supabase_download(bucket: str, object_path: str) -> Optional[bytes]:
    req = urllib.request.Request(
        _object_url(bucket, object_path),
        headers=_supabase_headers(),
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.read()
    except urllib.error.HTTPError as e:
        if e.code in (400, 404):
            return None
        detail = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Error leyendo de Supabase Storage ({e.code}): {detail}") from e


def _supabase_delete(bucket: str, object_path: str) -> None:
    req = urllib.request.Request(
        _object_url(bucket, object_path),
        headers=_supabase_headers(),
        method="DELETE",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            resp.read()
    except urllib.error.HTTPError as e:
        if e.code in (400, 404):
            return
        detail = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Error eliminando de Supabase Storage ({e.code}): {detail}") from e


def _local_file_path(user_id: int, stored_name: str) -> Path:
    return settings.upload_path / str(user_id) / Path(stored_name).name


def save_encrypted_file(user_id: int, stored_name: str, data: bytes) -> None:
    safe_name = Path(stored_name).name
    if is_supabase_storage():
        _supabase_upload(settings.SUPABASE_STORAGE_BUCKET, f"{user_id}/{safe_name}", data)
        return
    folder = settings.upload_path / str(user_id)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / safe_name).write_bytes(data)


def read_encrypted_file(user_id: int, stored_name: str) -> Optional[bytes]:
    safe_name = Path(stored_name).name
    if is_supabase_storage():
        return _supabase_download(settings.SUPABASE_STORAGE_BUCKET, f"{user_id}/{safe_name}")
    file_path = _local_file_path(user_id, safe_name)
    if not file_path.is_file():
        return None
    return file_path.read_bytes()


def delete_encrypted_file(user_id: int, stored_name: str) -> None:
    safe_name = Path(stored_name).name
    if is_supabase_storage():
        _supabase_delete(settings.SUPABASE_STORAGE_BUCKET, f"{user_id}/{safe_name}")
        return
    file_path = _local_file_path(user_id, safe_name)
    if file_path.is_file():
        file_path.unlink()


def save_avatar(filename: str, data: bytes, content_type: str = "image/png") -> str:
    safe_name = Path(filename).name
    if is_supabase_storage():
        _supabase_upload(settings.SUPABASE_AVATAR_BUCKET, safe_name, data, content_type=content_type)
        return f"avatars/{safe_name}"
    settings.avatar_path.mkdir(parents=True, exist_ok=True)
    (settings.avatar_path / safe_name).write_bytes(data)
    return f"avatars/{safe_name}"


def read_avatar(avatar_path: str) -> Optional[tuple[bytes, str]]:
    if not avatar_path:
        return None
    safe_name = Path(avatar_path).name
    mime = mimetypes.guess_type(safe_name)[0] or "application/octet-stream"
    if is_supabase_storage():
        data = _supabase_download(settings.SUPABASE_AVATAR_BUCKET, safe_name)
        return (data, mime) if data is not None else None
    file_path = settings.avatar_path / safe_name
    if not file_path.is_file():
        return None
    return (file_path.read_bytes(), mime)


def delete_avatar(avatar_path: str) -> None:
    if not avatar_path:
        return
    safe_name = Path(avatar_path).name
    if is_supabase_storage():
        _supabase_delete(settings.SUPABASE_AVATAR_BUCKET, safe_name)
        return
    file_path = settings.avatar_path / safe_name
    if file_path.is_file():
        file_path.unlink()
