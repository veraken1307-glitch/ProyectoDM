# 🔒 Baúl Privado — Backend

API REST construida con **FastAPI + SQLAlchemy + JWT + cifrado AES**.

---

## Estructura del proyecto

```
baul_privado/
├── main.py                        # Punto de entrada FastAPI
├── requirements.txt
├── .env.example                   # Variables de entorno (copia a .env)
├── app/
│   ├── core/
│   │   ├── config.py              # Settings desde .env
│   │   ├── database.py            # Motor SQLAlchemy y get_db
│   │   ├── security.py            # bcrypt, JWT, códigos de verificación
│   │   ├── encryption.py          # Cifrado Fernet (AES) para archivos
│   │   └── dependencies.py        # get_current_user (proteger rutas)
│   ├── models/
│   │   └── models.py              # User, File, QuickAccess, VerificationCode
│   ├── schemas/
│   │   └── schemas.py             # Pydantic: requests y responses
│   ├── routers/
│   │   ├── auth.py                # /auth — registro, verificación, login
│   │   ├── users.py               # /users — perfil, contraseña, storage
│   │   └── files.py               # /files — subida, descarga, notas, acceso rápido
│   └── services/
│       └── email_service.py       # Envío de correos SMTP
├── uploads/                       # Archivos cifrados (se crea automáticamente)
└── tests/
    └── test_api.py
```

---

## Instalación rápida

```bash
# 1. Clonar / copiar el proyecto
cd baul_privado

# 2. Crear entorno virtual
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

# 3. Instalar dependencias
pip install -r requirements.txt

# 4. Configurar variables de entorno
cp .env.example .env
# Edita .env con tus claves (lee las instrucciones dentro)

# 5. Generar claves seguras
python -c "import secrets; print(secrets.token_hex(32))"         # → SECRET_KEY
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"  # → ENCRYPTION_KEY

# 6. Iniciar servidor
uvicorn main:app --reload --port 8000
```

Abre **http://localhost:8000/docs** para ver la documentación interactiva (Swagger UI).

---

## Endpoints principales

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/auth/register` | Crear cuenta (envía código al correo) |
| POST | `/auth/verify-email` | Verificar cuenta con código |
| POST | `/auth/login` | Iniciar sesión → JWT |
| POST | `/auth/refresh` | Renovar access token |
| GET  | `/auth/me` | Perfil del usuario autenticado |
| PUT  | `/users/me` | Actualizar perfil y preferencias |
| POST | `/users/me/password` | Cambiar contraseña |
| GET  | `/users/me/storage` | Estadísticas de almacenamiento |
| POST | `/files/upload` | Subir archivo (cifrado AES en disco) |
| GET  | `/files` | Listar archivos (`?category=image&search=foto`) |
| GET  | `/files/{id}/download` | Descargar archivo (descifrado al vuelo) |
| DELETE | `/files/{id}` | Eliminar archivo |
| POST | `/files/notes` | Crear nota de texto |
| PUT  | `/files/notes/{id}` | Editar nota |
| POST | `/files/{id}/quick` | Añadir/quitar del acceso rápido |
| GET  | `/files/quick` | Listar acceso rápido |

---

## Seguridad implementada

- **Contraseñas**: hash bcrypt con salt automático
- **Sesiones**: JWT firmado con HS256 (access 60 min + refresh 7 días)
- **Archivos**: cifrado Fernet (AES-128-CBC + HMAC-SHA256) antes de guardar en disco
- **Verificación**: código de 6 dígitos con TTL de 15 minutos
- **Acceso**: cada archivo solo es accesible por su propietario
- **CORS**: configurado para el frontend en `.env`

---

## Tests

```bash
pytest tests/ -v
```

---

## Migrar a MySQL (producción)

1. Cambia en `.env`:
   ```
   DATABASE_URL=mysql+pymysql://usuario:contraseña@localhost:3306/baul_privado
   ```
2. Instala el driver:
   ```bash
   pip install pymysql
   ```
3. Crea la BD en MySQL:
   ```sql
   CREATE DATABASE baul_privado CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
4. El servidor creará las tablas automáticamente al iniciar.
