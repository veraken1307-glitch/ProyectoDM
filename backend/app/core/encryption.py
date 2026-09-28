"""
Servicio de cifrado de archivos con Fernet (AES-128-CBC + HMAC-SHA256).
Cada archivo se cifra antes de guardarse en disco
y se descifra al descargarse.
"""
from cryptography.fernet import Fernet, InvalidToken
from .config import settings


def get_fernet() -> Fernet:
    """Instancia Fernet con la clave del .env."""
    return Fernet(settings.ENCRYPTION_KEY.encode())


def encrypt_file(data: bytes) -> bytes:
    """
    Cifra los bytes de un archivo.
    Devuelve los bytes cifrados listos para guardar en disco.
    """
    return get_fernet().encrypt(data)


def decrypt_file(encrypted_data: bytes) -> bytes:
    """
    Descifra los bytes de un archivo previamente cifrado.
    Lanza InvalidToken si los datos fueron alterados o la clave es incorrecta.
    """
    try:
        return get_fernet().decrypt(encrypted_data)
    except InvalidToken as e:
        raise ValueError("No se pudo descifrar el archivo: token inválido.") from e
