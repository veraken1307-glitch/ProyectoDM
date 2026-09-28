# Baúl Privado — modo 100 % local

Todo corre en tu computador; no se conecta a ningún servicio externo.

## Arrancar
- **Windows:** doble clic en `iniciar_local.bat`
- **Linux/Mac:** `./iniciar_local.sh`

La primera vez instala dependencias (necesita internet solo para eso). Luego abre http://localhost:5173

Manual:
```
cd backend  && python -m venv .venv && .venv\Scripts\activate && pip install -r requirements.txt && uvicorn main:app --host 127.0.0.1 --port 8000
cd frontend && npm install && npm run dev
```

## Qué cambió respecto a la versión en la nube
| Antes | Ahora |
|---|---|
| API en Railway (`frontend/.env`) | `http://127.0.0.1:8000` |
| MySQL | SQLite (`backend/baul_privado.db`, se crea sola) |
| Correo por Brevo/Gmail para verificar | Cuenta verificada al registrarse; los códigos de cerrar/eliminar cuenta salen en la consola del backend |
| Avatares en Supabase | Disco: `backend/uploads/avatars/` |
| ngrok / Vercel | Eliminados (CORS solo `localhost:5173`) |
| STUN de Google en llamadas | Sin servidores externos (funciona en el mismo equipo/red local) |
| Google Fonts / emojis por CDN | Fuentes y emojis locales |

`LOCAL_MODE=True` en `backend/.env` controla esto. Los archivos subidos se cifran en `backend/uploads/`.

## Notas
- Los datos anteriores estaban en MySQL/Railway: la BD SQLite empieza vacía.
- Si cambias `ENCRYPTION_KEY`, los archivos ya subidos dejan de poder abrirse.
- Datos de ejemplo (opcional): `cd backend && python seed.py`
