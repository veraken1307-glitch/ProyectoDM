
"""
Configuración central de la aplicación.
Lee todas las variables desde el archivo .env
"""
from pydantic_settings import BaseSettings
from pathlib import Path


# Formatos de Office que siempre se aceptan
# (además de ALLOWED_EXTENSIONS del .env)
OFFICE_EXTENSIONS = {"docx", "xlsx", "pptx", "csv", "doc", "xls", "ppt"}


class Settings(BaseSettings):
    # App
    APP_NAME: str = "Baúl Privado"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    FRONTEND_URL: str = "http://localhost:5173"
    EXTRA_CORS_ORIGINS: str = ""

    # Modo local: sin correo ni servicios externos.
    LOCAL_MODE: bool = True

    # Base de datos
    DATABASE_URL: str = "sqlite:///./baul_privado.db"

    # JWT
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Cifrado de archivos (Fernet)
    ENCRYPTION_KEY: str

    # Correo electrónico
    EMAIL_FROM: str = ""
    BREVO_EMAIL_FROM: str = ""
    RESEND_EMAIL_FROM: str = ""
    BREVO_API_KEY: str = ""
    RESEND_API_KEY: str = ""

    # SMTP (configuración alternativa)
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""

    # Almacenamiento
    STORAGE_BACKEND: str = "local"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_ROLE_KEY: str = ""
    SUPABASE_STORAGE_BUCKET: str = "baul-files"
    SUPABASE_AVATAR_BUCKET: str = "baul-avatars"
    UPLOAD_DIR: str = "uploads"
    MAX_FILE_SIZE_MB: int = 100
    ALLOWED_EXTENSIONS: str = "jpg,jpeg,png,gif,webp,mp4,mov,avi,mp3,wav,m4a,ogg,pdf,docx,xlsx,txt,md"

    class Config:
        env_file = ".env"
        case_sensitive = True

    @property
    def cors_origins(self) -> list:
        base = [
            self.FRONTEND_URL,
            "http://localhost:5173",
            "http://127.0.0.1:5173"
        ]
        return base + [
            o.strip()
            for o in self.EXTRA_CORS_ORIGINS.split(",")
            if o.strip()
        ]

    @property
    def upload_path(self) -> Path:
        return Path(self.UPLOAD_DIR)

    @property
    def avatar_path(self) -> Path:
        return self.upload_path / "avatars"

    @property
    def allowed_extensions_set(self) -> set:
        base = {
            e.strip().lower()
            for e in self.ALLOWED_EXTENSIONS.split(",")
            if e.strip()
        }
        return base | OFFICE_EXTENSIONS

    @property
    def max_file_size_bytes(self) -> int:
        return self.MAX_FILE_SIZE_MB * 1024 * 1024


settings = Settings()
