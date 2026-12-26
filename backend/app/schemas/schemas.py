from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, field_validator
from ..models.models import FileCategory


# ── AUTH ──────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    username:  str      = Field(..., min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_]+$")
    password:  str      = Field(..., min_length=8, max_length=128)
    email:     EmailStr
    first_name: Optional[str] = Field(None, max_length=100)
    last_name:  Optional[str] = Field(None, max_length=100)
    age:       Optional[int]  = Field(None, ge=15, le=120)
    gender:    Optional[str]  = Field(None, max_length=20)
    city:      Optional[str]  = Field(None, max_length=100)
    country:   Optional[str]  = Field(None, max_length=100)
    phone:     Optional[str]  = Field(None, max_length=20)
    recovery_email: Optional[EmailStr] = None

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v):
            raise ValueError("La contraseña debe contener al menos un número.")
        if not any(c.isalpha() for c in v):
            raise ValueError("La contraseña debe contener al menos una letra.")
        return v


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    code:  str = Field(..., min_length=6, max_length=6)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email:        EmailStr
    code:         str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not any(c.isdigit() for c in v):
            raise ValueError("La contraseña debe contener al menos un número.")
        if not any(c.isalpha() for c in v):
            raise ValueError("La contraseña debe contener al menos una letra.")
        return v


class LoginRequest(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token:  str
    refresh_token: str
    token_type:    str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


# ── USER ──────────────────────────────────────────────────────

class UserPublic(BaseModel):
    id:             int
    username:       str
    email:          str
    first_name:     Optional[str]
    last_name:      Optional[str]
    age:            Optional[int]
    gender:         Optional[str]
    city:           Optional[str]
    country:        Optional[str]
    phone:          Optional[str]
    recovery_email: Optional[str]
    avatar_path:    Optional[str]
    is_verified:    bool
    accent_color:   str
    theme:          str
    font_size:      Optional[str]
    sidebar_color:  Optional[str]
    language:       Optional[str]
    trash_days:     Optional[int]
    visible_en_busqueda: bool
    bio:            Optional[str]
    status:         Optional[str]
    social_links:   Optional[str]
    privacy_settings: Optional[str]
    created_at:     datetime

    class Config:
        from_attributes = True


class UserUpdateRequest(BaseModel):
    first_name:     Optional[str]      = Field(None, max_length=100)
    last_name:      Optional[str]      = Field(None, max_length=100)
    email:          Optional[EmailStr] = None
    age:            Optional[int]      = Field(None, ge=15, le=120)
    gender:         Optional[str]      = Field(None, max_length=20)
    city:           Optional[str]      = Field(None, max_length=100)
    country:        Optional[str]      = Field(None, max_length=100)
    phone:          Optional[str]      = Field(None, max_length=20)
    recovery_email: Optional[EmailStr] = None
    accent_color:   Optional[str]      = Field(None, max_length=20)
    theme:          Optional[str]      = Field(None, pattern=r"^(dark|light)$")
    font_size:      Optional[str]      = Field(None, pattern=r"^(small|medium|large)$")
    sidebar_color:  Optional[str]      = Field(None, max_length=20)
    language:       Optional[str]      = Field(None, max_length=10)
    trash_days:     Optional[int]      = Field(None, ge=1, le=30)
    visible_en_busqueda: Optional[bool]     = None
    bio:            Optional[str]           = Field(None, max_length=300)
    status:         Optional[str]           = Field(None, max_length=50)
    social_links:   Optional[str]           = Field(None, max_length=500)
    privacy_settings: Optional[str]        = Field(None, max_length=500)

    @field_validator("email", "recovery_email", mode="before")
    @classmethod
    def empty_email_to_none(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v.strip().lower() if isinstance(v, str) else v

    @field_validator("age", mode="before")
    @classmethod
    def empty_age_to_none(cls, v):
        if v == "" or v is None:
            return None
        return v


class UserProfilePublic(BaseModel):
    """Perfil público de un usuario — campos filtrados según privacidad."""
    id:           int
    username:     str
    first_name:   Optional[str]
    last_name:    Optional[str]
    avatar_path:  Optional[str]
    status:       Optional[str]
    bio:          Optional[str]
    social_links: Optional[str]
    email:        Optional[str]
    phone:        Optional[str]
    age:          Optional[int]
    gender:       Optional[str]
    city:         Optional[str]
    country:      Optional[str]
    is_friend:    bool = False

    class Config:
        from_attributes = True


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password:     str = Field(..., min_length=8)


# ── FILE ──────────────────────────────────────────────────────

class FileResponse(BaseModel):
    id:            int
    original_name: str
    category:      FileCategory
    mime_type:     Optional[str]
    size_bytes:    int
    is_quick:      bool
    note_content:  Optional[str]
    created_at:    datetime
    updated_at:    datetime

    class Config:
        from_attributes = True


class FileListResponse(BaseModel):
    total: int
    items: list[FileResponse]


class NoteCreateRequest(BaseModel):
    title:   str = Field(..., min_length=1, max_length=255)
    content: str = Field(..., min_length=1)


class NoteUpdateRequest(BaseModel):
    title:   Optional[str] = Field(None, max_length=255)
    content: Optional[str] = None


class StorageStats(BaseModel):
    total_files:  int
    total_bytes:  int
    by_category:  dict[str, int]


# ── QUICK ACCESS ──────────────────────────────────────────────

class QuickAccessResponse(BaseModel):
    id:       int
    file:     FileResponse
    added_at: datetime

    class Config:
        from_attributes = True


# ── GENERIC ───────────────────────────────────────────────────

class MessageResponse(BaseModel):
    message: str
    verified: Optional[bool] = None


# ── ACCOUNT ACTIONS ───────────────────────────────────────────

class AccountActionRequest(BaseModel):
    action: str  # "disable" | "delete"


class ConfirmAccountActionRequest(BaseModel):
    code: str = Field(..., min_length=6, max_length=6)


# ── FILE EXTENSIONS & BATCH ───────────────────────────────────

class FileRenameRequest(BaseModel):
    new_name: str = Field(..., min_length=1, max_length=255)


class BatchActionRequest(BaseModel):
    file_ids: list[int] = Field(..., min_length=1)
    action: str = Field(..., pattern=r"^(delete|quick_add|quick_remove)$")


# ── SHARED LINKS ──────────────────────────────────────────────

class CreateShareRequest(BaseModel):
    expires_in_hours: int = Field(24, ge=1, le=720)
    password: Optional[str] = Field(None, max_length=100)


class ShareResponse(BaseModel):
    id: int
    token: str
    file_id: int
    file_name: str
    expires_at: datetime
    download_count: int
    has_password: bool
    is_expired: bool
    created_at: datetime

    class Config:
        from_attributes = True


class PublicShareInfo(BaseModel):
    token: str
    file_name: str
    category: str
    size_bytes: int
    expires_at: datetime
    is_expired: bool
    requires_password: bool


class PublicDownloadRequest(BaseModel):
    password: Optional[str] = None


# ── AUDIT LOGS ────────────────────────────────────────────────

class ActivityLogResponse(BaseModel):
    id: int
    action: str
    description: str
    ip_address: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
