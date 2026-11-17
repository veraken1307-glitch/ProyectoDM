"""
Arranque del backend para la app de escritorio.

Lo usan tanto Electron (en desarrollo) como el ejecutable creado con PyInstaller.
Host y puerto llegan por variables de entorno (BAUL_HOST / BAUL_PORT).
"""
import os
import sys

# En Windows, con la salida redirigida, Python usaría cp1252 y los emojis
# de los print() (por ejemplo "✅") provocarían un UnicodeEncodeError.
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

import uvicorn  # noqa: E402


def main() -> None:
    host = os.environ.get("BAUL_HOST", "127.0.0.1")
    port = int(os.environ.get("BAUL_PORT", "8000"))

    # Se importa el objeto app directamente: la forma "main:app" (texto)
    # no funciona dentro de un ejecutable de PyInstaller.
    from main import app

    uvicorn.run(app, host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
