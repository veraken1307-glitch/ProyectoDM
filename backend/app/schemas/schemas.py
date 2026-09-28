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
    trash_days:     Optional[int]      = Field(None, ge=1, le=7)
    visible_en_busqueda: Optional[bool]     = None
    bio:            Optional[str]           = Field(None, max_length=300)
    status:         Optional[str]           = Field(None, max_length=50)
    social_links:   Optional[str]           = Field(None, max_length=500)
    privacy_settings: Optional[str]        = Field(None, max_length=500)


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