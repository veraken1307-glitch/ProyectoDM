"""
Router de autenticación — versión corregida.
Cambios:
  - Correo de verificación incluye link con datos precargados
  - Validación de edad mínima 15, no negativa
  - Código de verificación más robusto
"""
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.activity import record_activity
from ..core.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token,
    decode_token, generate_verification_code,
)
from ..core.dependencies import get_current_user
from ..core.config import settings
from ..models.models import User, VerificationCode
from ..schemas.schemas import (
    RegisterRequest, VerifyEmailRequest, LoginRequest,
    TokenResponse, RefreshRequest, UserPublic, MessageResponse,
    ForgotPasswordRequest, ResetPasswordRequest,
)
from ..services.email_service import (
    send_verification_email, send_welcome_email, send_password_reset_email,
)

router = APIRouter(prefix="/auth", tags=["Autenticación"])

VERIFICATION_CODE_TTL_MINUTES = 15


@router.post("/register", response_model=MessageResponse, status_code=201)
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    # Validar edad
    if body.age is not None:
        if body.age < 15:
            raise HTTPException(status_code=400, detail="Debes tener al menos 15 años para registrarte.")
        if body.age < 0:
            raise HTTPException(status_code=400, detail="La edad no puede ser negativa.")

    normalized_email = str(body.email).strip().lower()
    if db.query(User).filter(User.username == body.username).first():
        raise HTTPException(status_code=400, detail="El nombre de usuario ya está en uso.")
    if db.query(User).filter(func.lower(User.email) == normalized_email).first():
        raise HTTPException(status_code=400, detail="El correo ya está registrado.")

    user = User(
        username=body.username,
        email=normalized_email,
        hashed_password=hash_password(body.password),
        age=body.age,
        gender=body.gender,
        city=body.city,
        country=body.country,
        is_verified=bool(settings.LOCAL_MODE),  # local: no hay correo que verificar
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    if settings.LOCAL_MODE:
        return {"message": "Cuenta creada. Ya puedes iniciar sesión (modo local, sin verificación de correo).",
                "verified": True}

    code = generate_verification_code()
    verif = VerificationCode(
        user_id=user.id,
        code=code,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=VERIFICATION_CODE_TTL_MINUTES),
    )
    db.add(verif)
    db.commit()

    # Construir link con datos precargados para no tener que reingresarlos
    import urllib.parse
    params = urllib.parse.urlencode({
        "email": user.email,
        "username": user.username,
        "code": code,
    })
    verify_link = f"{settings.FRONTEND_URL}/verify?{params}"

    try:
        send_verification_email(
            to=user.email,
            username=user.username,
            code=code,
            verify_link=verify_link,
        )
    except Exception as exc:
        print(f"[DEV] Código: {code} | Link: {verify_link} | Error SMTP: {exc}")

    return {"message": f"Cuenta creada. Revisa tu correo {user.email} para verificar tu cuenta."}


@router.post("/verify-email", response_model=MessageResponse)
def verify_email(body: VerifyEmailRequest, db: Session = Depends(get_db)):
    normalized_email = str(body.email).strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Correo no encontrado.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="La cuenta ya está verificada.")

    verif = (
        db.query(VerificationCode)
        .filter(
            VerificationCode.user_id == user.id,
            VerificationCode.code == body.code.strip(),
            VerificationCode.used == False,
        )
        .order_by(VerificationCode.expires_at.desc())
        .first()
    )

    if not verif:
        raise HTTPException(status_code=400, detail="Código inválido o expirado.")

    now = datetime.now(timezone.utc)
    expires = verif.expires_at.replace(tzinfo=timezone.utc) if verif.expires_at.tzinfo is None else verif.expires_at
    if now > expires:
        raise HTTPException(status_code=400, detail="Código inválido o expirado.")

    verif.used = True
    user.is_verified = True
    db.commit()

    try:
        send_welcome_email(to=user.email, username=user.username)
    except Exception:
        pass

    return {"message": "¡Cuenta verificada exitosamente! Ya puedes iniciar sesión."}


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == body.username).first()
    if not user or not verify_password(body.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario o contraseña incorrectos.")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Cuenta desactivada.")
    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Debes verificar tu correo electrónico primero.")

    client_ip = request.client.host if request.client else None
    record_activity(db, user.id, "login", "Inicio de sesión exitoso", client_ip)

    token_data = {"sub": str(user.id)}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(body: RefreshRequest, db: Session = Depends(get_db)):
    payload = decode_token(body.refresh_token)
    if payload is None or payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Refresh token inválido o expirado.")
    user = db.query(User).filter(User.id == int(payload["sub"])).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Usuario no encontrado.")
    token_data = {"sub": str(user.id)}
    return TokenResponse(
        access_token=create_access_token(token_data),
        refresh_token=create_refresh_token(token_data),
    )


@router.get("/me", response_model=UserPublic)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


from pydantic import BaseModel as _BaseModel

class ResendRequest(_BaseModel):
    email: str


@router.post("/resend-verification", response_model=MessageResponse)
def resend_verification(body: ResendRequest, db: Session = Depends(get_db)):
    normalized_email = str(body.email).strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="No existe una cuenta con ese correo.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="La cuenta ya está verificada.")

    db.query(VerificationCode).filter(
        VerificationCode.user_id == user.id,
        VerificationCode.used == False,
    ).delete()
    db.commit()

    code = generate_verification_code()
    verif = VerificationCode(
        user_id=user.id,
        code=code,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=VERIFICATION_CODE_TTL_MINUTES),
    )
    db.add(verif)
    db.commit()

    import urllib.parse
    params = urllib.parse.urlencode({ "email": user.email, "username": user.username, "code": code })
    verify_link = f"{settings.FRONTEND_URL}/verify?{params}"

    try:
        send_verification_email(to=user.email, username=user.username, code=code, verify_link=verify_link)
    except Exception as exc:
        print(f"[DEV] Código: {code} | Error: {exc}")
        if not settings.LOCAL_MODE:
            raise HTTPException(
                status_code=502,
                detail="No se pudo enviar el correo de verificación. Revisa la configuración de Brevo.",
            )

    masked = user.email[:2] + "***" + user.email[user.email.index("@"):]
    return {"message": f"Código reenviado a {masked}."}


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)):
    normalized_email = str(body.email).strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="No existe una cuenta con ese correo.")
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Cuenta desactivada.")

    db.query(VerificationCode).filter(
        VerificationCode.user_id == user.id,
        VerificationCode.used == False,
    ).delete()
    db.commit()

    code = generate_verification_code()
    verif = VerificationCode(
        user_id=user.id,
        code=code,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=VERIFICATION_CODE_TTL_MINUTES),
    )
    db.add(verif)
    db.commit()

    try:
        send_password_reset_email(to=user.email, username=user.username, code=code)
    except Exception as exc:
        print(f"[DEV] Código reset: {code} | Error: {exc}")
        if not settings.LOCAL_MODE:
            raise HTTPException(
                status_code=502,
                detail="No se pudo enviar el correo de recuperación. Revisa la configuración de Brevo.",
            )

    if settings.LOCAL_MODE:
        return {"message": "Modo local: el código se muestra en la consola del backend."}
    masked = user.email[:2] + "***" + user.email[user.email.index("@"):]
    return {"message": f"Código enviado a {masked}. Revisa tu correo."}


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    normalized_email = str(body.email).strip().lower()
    user = db.query(User).filter(func.lower(User.email) == normalized_email).first()
    if not user:
        raise HTTPException(status_code=404, detail="Correo no encontrado.")

    verif = (
        db.query(VerificationCode)
        .filter(
            VerificationCode.user_id == user.id,
            VerificationCode.code == body.code.strip(),
            VerificationCode.used == False,
        )
        .order_by(VerificationCode.expires_at.desc())
        .first()
    )
    if not verif:
        raise HTTPException(status_code=400, detail="Código inválido.")

    now = datetime.now(timezone.utc)
    expires = verif.expires_at.replace(tzinfo=timezone.utc) if verif.expires_at.tzinfo is None else verif.expires_at
    if now > expires:
        raise HTTPException(status_code=400, detail="El código ha expirado.")

    verif.used = True
    user.hashed_password = hash_password(body.new_password)
    db.commit()
    record_activity(db, user.id, "password_reset", "Contraseña restablecida mediante código de correo")
    return {"message": "Contraseña restablecida. Ya puedes iniciar sesión."}
