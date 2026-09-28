"""
Dependencia de FastAPI para proteger rutas.
Extrae y valida el JWT del header Authorization: Bearer <token>
y devuelve el usuario activo y verificado.
"""
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import decode_token
from ..models.models import User

bearer_scheme = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    1. Extrae el token del header.
    2. Decodifica y valida la firma y expiración.
    3. Obtiene el usuario de la BD.
    4. Verifica que la cuenta esté activa y verificada.
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido o expirado.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    payload = decode_token(credentials.credentials)
    if payload is None or payload.get("type") != "access":
        raise credentials_exception

    user_id: int = payload.get("sub")
    if user_id is None:
        raise credentials_exception

    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception

    if not user.is_active:
        raise HTTPException(status_code=400, detail="Cuenta desactivada.")

    if not user.is_verified:
        raise HTTPException(status_code=403, detail="Correo no verificado.")

    return user
