# Baúl Privado

## Requerimientos Funcionales

| ID | Requerimiento |
|---|---|
| RF-01 | Registro de usuario, validación de edad mínima (15 años) y verificación de correo por código de 6 dígitos (TTL 15 min) o modo local. |
| RF-02 | Inicio de sesión con JWT (access token 60 min + refresh token 7 días) y renovación de sesión. |
| RF-03 | Gestión de perfil extendido, avatar, preferencias visuales (tema, color de acento, idioma, tamaño de fuente) y cambio de contraseña. |
| RF-04 | Deshabilitación y eliminación permanente de cuenta con código de confirmación. |
| RF-05 | Subida individual y múltiple de archivos con cifrado Fernet (AES-128-CBC + HMAC-SHA256) y clasificación automática por categoría (imagen, video, audio, documento, nota). |
| RF-06 | Descarga, vista previa inline, renombrado y acciones por lote de archivos. |
| RF-07 | Creación y edición de notas de texto plano / Markdown. |
| RF-08 | Acceso rápido (marcadores) para archivos frecuentes. |
| RF-09 | Papelera con restauración y eliminación permanente de archivos. |
| RF-10 | Enlaces temporales compartidos con expiración y contraseña opcional, accesibles sin iniciar sesión. |
| RF-11 | Búsqueda de usuarios, solicitudes de amistad, grupos, mensajería directa/grupal, envío de archivos en chat y preferencias de conversación. |
| RF-12 | Estadísticas de almacenamiento por categoría e historial de auditoría de actividad. |

## Requerimientos No Funcionales

| ID | Requerimiento |
|---|---|
| RNF-01 | Seguridad: hash `bcrypt` para contraseñas, JWT HS256, cifrado Fernet para archivos en disco y verificación de propietario en cada recurso. |
| RNF-02 | Privacidad: CORS restringido a orígenes configurados y control de visibilidad de usuario en búsquedas. |
| RNF-03 | Portabilidad: SQLite en modo local/escritorio y PostgreSQL (Supabase) / MySQL en producción mediante `DATABASE_URL`. |
| RNF-04 | Empaquetado: ejecutable de escritorio Windows (`.exe` NSIS) y Linux (`AppImage`) con backend embebido. |
| RNF-05 | Rendimiento: límite configurable por archivo (`MAX_FILE_SIZE_MB`, por defecto 100 MB) y envío de correos en segundo plano. |
| RNF-06 | Mantenibilidad: API REST documentada automáticamente en `/docs` (Swagger UI) y `/redoc`, con migraciones Alembic. |

## Metodología (Kanban)

| Por hacer | En progreso | En revisión | Hecho |
|---|---|---|---|
| Capturas de pantalla para el informe | | | Autenticación JWT + bcrypt + verificación por correo |
| | | | Recuperación de contraseña y reenvío de código |
| | | | CRUD de archivos cifrados, notas, acceso rápido y papelera |
| | | | Sistema social: amigos, grupos, mensajería y preferencias |
| | | | Enlaces compartidos temporales con contraseña |
| | | | Historial de actividad (auditoría) |
| | | | Capa de almacenamiento centralizada (local y Supabase Storage) |
| | | | Vista previa DOCX a PDF con LibreOffice (escritorio y Railway) |
| | | | Empaquetado de escritorio (Electron + PyInstaller) |
| | | | Despliegue en Vercel, Railway, Supabase, Brevo y Resend |

## Arquitectura del Sistema

```mermaid
flowchart LR
    subgraph Clientes
        WEB["Aplicación Web (React + Vite)<br/>Vercel"]
        DESK["Aplicación de Escritorio (Electron)<br/>Windows / Linux"]
    end

    subgraph Backend
        API["API REST (FastAPI + SQLAlchemy)<br/>Railway / PyInstaller local"]
        FS["Almacenamiento cifrado<br/>uploads/ (Fernet)"]
    end

    subgraph Datos y Correo
        DB[("Base de Datos<br/>Supabase (PostgreSQL) / SQLite")]
        MAIL["Servicio de Correo<br/>Resend / Brevo"]
    end

    WEB -->|HTTPS + JWT| API
    DESK -->|HTTP 127.0.0.1:18765 + JWT| API
    API --> DB
    API --> FS
    API --> MAIL
```

## Modelo de Base de Datos

```mermaid
erDiagram
    users ||--o{ verification_codes : tiene
    users ||--o{ files : posee
    users ||--o{ quick_access : marca
    files ||--o{ quick_access : referenciado
    users ||--o{ friendships : envia_recibe
    users ||--o{ groups : crea
    groups ||--o{ group_members : contiene
    users ||--o{ group_members : participa
    groups ||--o{ conversations : asocia
    conversations ||--o{ conversation_participants : incluye
    users ||--o{ conversation_participants : participa
    conversations ||--o{ messages : almacena
    users ||--o{ messages : envia
    files ||--o{ messages : adjunto
    users ||--o{ chat_preferences : configura
    conversations ||--o{ chat_preferences : aplica
    files ||--o{ shared_links : comparte
    users ||--o{ shared_links : genera
    users ||--o{ activity_logs : registra

    users {
        int id PK
        string username UK
        string email UK
        string hashed_password
        bool is_verified
        bool is_active
        bool visible_en_busqueda
        string theme
        string accent_color
        int trash_days
    }
    files {
        int id PK
        int owner_id FK
        string original_name
        string stored_name
        enum category
        string mime_type
        bigint size_bytes
        text note_content
        bool is_encrypted
        bool is_quick
        datetime deleted_at
    }
    shared_links {
        int id PK
        string token UK
        int file_id FK
        int user_id FK
        datetime expires_at
        int download_count
        string password_hash
    }
    activity_logs {
        int id PK
        int user_id FK
        string action
        string description
        string ip_address
        datetime created_at
    }
```

Tablas adicionales en `backend/app/models/models.py`: `verification_codes`, `quick_access`, `friendships`, `groups`, `group_members`, `conversations`, `conversation_participants`, `messages`, `chat_preferences`.

## Listado de Endpoints de la API

### Estado
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/` | Información general y estado de la API |
| GET | `/health` | Verificación de disponibilidad |

### Autenticación (`/auth`)
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/register` | Registrar usuario |
| POST | `/auth/verify-email` | Verificar cuenta con código |
| POST | `/auth/login` | Iniciar sesión (retorna JWT access/refresh) |
| POST | `/auth/refresh` | Renovar access token |
| GET | `/auth/me` | Datos del usuario autenticado |
| POST | `/auth/resend-verification` | Reenviar código de verificación |
| POST | `/auth/forgot-password` | Solicitar código para restablecer contraseña |
| POST | `/auth/reset-password` | Restablecer contraseña con código |

### Usuarios (`/users`)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/users/me` | Obtener perfil propio |
| PUT | `/users/me` | Actualizar perfil y preferencias |
| POST | `/users/me/avatar` | Subir avatar |
| GET | `/users/me/avatar` | Obtener avatar propio |
| GET | `/users/{user_id}/avatar` | Obtener avatar de usuario |
| POST | `/users/me/password` | Cambiar contraseña |
| GET | `/users/me/storage` | Estadísticas de almacenamiento |
| POST | `/users/me/request-account-action` | Solicitar código para deshabilitar/eliminar cuenta |
| POST | `/users/me/confirm-disable` | Confirmar deshabilitación de cuenta |
| POST | `/users/me/confirm-delete` | Confirmar eliminación permanente de cuenta |
| GET | `/users/me/activity` | Obtener historial de actividad |
| DELETE | `/users/me/activity` | Limpiar historial de actividad |

### Archivos (`/files`)
| Método | Ruta | Descripción |
|---|---|---|
| POST | `/files/upload` | Subir archivo cifrado |
| POST | `/files/upload-multiple` | Subir múltiples archivos |
| GET | `/files` | Listar archivos (filtros: `category`, `search`, paginación) |
| GET | `/files/quick` | Listar acceso rápido |
| GET | `/files/trash` | Listar archivos en papelera |
| POST | `/files/{file_id}/restore` | Restaurar archivo de papelera |
| DELETE | `/files/{file_id}/permanent` | Eliminar archivo definitivamente |
| GET | `/files/{file_id}/view` | Visualizar archivo inline |
| GET | `/files/{file_id}/preview-pdf` | Convertir y previsualizar DOCX como PDF con LibreOffice |
| GET | `/files/{file_id}` | Obtener metadatos de archivo |
| GET | `/files/{file_id}/download` | Descargar archivo descifrado |
| DELETE | `/files/{file_id}` | Mover archivo a papelera |
| POST | `/files/notes` | Crear nota |
| PUT | `/files/notes/{file_id}` | Editar nota |
| POST | `/files/{file_id}/quick` | Agregar/quitar de acceso rápido |
| PATCH | `/files/{file_id}/rename` | Renombrar archivo |
| POST | `/files/batch` | Acciones por lote |
| POST | `/files/{file_id}/share` | Crear enlace compartido temporal |
| GET | `/files/{file_id}/shares` | Listar enlaces compartidos de un archivo |
| DELETE | `/files/shares/{share_id}` | Revocar enlace compartido |

### Compartidos Públicos (`/public/share`)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/public/share/{token}` | Consultar información del archivo compartido |
| POST | `/public/share/{token}/download` | Descargar archivo compartido (valida expiración y contraseña) |

### Social (`/social`)
| Método | Ruta | Descripción |
|---|---|---|
| GET | `/social/users/search` | Buscar usuarios |
| GET | `/social/users/{user_id}/profile` | Ver perfil público de usuario |
| GET | `/social/friends` | Listar amigos |
| GET | `/social/friends/requests` | Listar solicitudes pendientes |
| POST | `/social/friends/request` | Enviar solicitud de amistad |
| PUT | `/social/friends/{fid}/accept` | Aceptar solicitud |
| PUT | `/social/friends/{fid}/reject` | Rechazar solicitud |
| DELETE | `/social/friends/{fid}` | Eliminar amistad |
| GET | `/social/groups` | Listar grupos |
| POST | `/social/groups` | Crear grupo |
| POST | `/social/groups/{gid}/members` | Agregar miembro a grupo |
| GET | `/social/conversations` | Listar conversaciones |
| POST | `/social/conversations` | Crear/obtener conversación |
| GET | `/social/conversations/{cid}/messages` | Listar mensajes |
| POST | `/social/conversations/{cid}/messages` | Enviar mensaje |
| POST | `/social/conversations/{cid}/upload` | Enviar archivo en conversación |
| GET | `/social/messages/{mid}/file` | Descargar archivo de mensaje |
| DELETE | `/social/messages/{mid}` | Eliminar mensaje |
| GET | `/social/conversations/{cid}/preferences` | Obtener preferencias de chat |
| PUT | `/social/conversations/{cid}/preferences` | Actualizar preferencias de chat |
| GET | `/social/conversations/{cid}/nickname/{user_id}` | Obtener apodo en conversación |

## Aplicaciones

- **Web (`frontend/`)**: SPA en React 19 + Vite 8 + Zustand + React Router 7 + Axios. Rutas: `/login`, `/verify`, `/share/:token`, `/dashboard` (`quick`, `images`, `videos`, `audio`, `docs`, `notes`, `trash`, `messages`, `settings`). Incluye previsualización de Office (`docx`, `xlsx`, `pptx`) y reproductor de audio. Desplegable en Vercel (`frontend/vercel.json`).
- **Escritorio (`desktop/`)**: Electron + PyInstaller. Empaqueta el frontend (`mode desktop`, `HashRouter`, rutas relativas) y el backend (`baul-backend.exe` en `127.0.0.1:18765`). Genera claves persistentes en `keys.json` y almacena BD SQLite y archivos cifrados en la carpeta de datos del usuario. Instalador: `desktop/release/BaulPrivado-Setup-1.0.0.exe`.
- **API (`backend/`)**: FastAPI + SQLAlchemy + Alembic. Desplegable en Railway (`backend/Procfile`) con PostgreSQL en Supabase (`psycopg2-binary`) y correo transaccional mediante Resend o Brevo.

## Seguridad Aplicada

- Contraseñas con hash `bcrypt` (`passlib`).
- Autenticación JWT HS256 con access y refresh tokens separados por `type`.
- Cifrado simétrico Fernet (AES-128-CBC + HMAC-SHA256) para archivos almacenados en disco.
- Validación de propietario en endpoints privados de archivos, papelera y enlaces compartidos.
- Enlaces compartidos con expiración temporal y contraseña opcional con hash `bcrypt`.
- Códigos numéricos de 6 dígitos con TTL de 15 minutos para verificación y acciones sensibles de cuenta.
- Auditoría en `activity_logs` para inicios de sesión, cambios de contraseña y operaciones de archivos.
- CORS configurado por variables de entorno (`FRONTEND_URL`, `EXTRA_CORS_ORIGINS`).

## Pruebas

- `backend/tests/test_api.py`: pruebas con `pytest` y `TestClient` (salud, registro duplicado, login, `/auth/me`, subida/listado/filtrado de archivos, notas, estadísticas y acceso no autorizado).
- `backend/tests/verify_features.py`: flujo integral de notas, renombrado, enlace compartido con contraseña y acciones por lote.
- Ejecución: `cd backend && pytest tests/ -v`.

## Despliegue y Empaquetado

- **Local**: `iniciar_local.bat` (Windows) o `iniciar_local.sh` (Linux/macOS).
- **Escritorio**: `construir_escritorio.bat` o `construir_escritorio.sh`.
- **Web (Vercel)**: https://proyecto-dm-jfpz.vercel.app (Root Directory `frontend`, Build Command `npm run build`, Output Directory `dist`, variable `VITE_API_URL`).
- **Backend (Railway)**: https://proyectodm-production.up.railway.app (Root Directory `backend`, `Dockerfile` con LibreOffice + fuentes, `Procfile` de respaldo, variables en `backend/.env.example`).
- **Base de datos y Storage (Supabase)**: PostgreSQL (`DATABASE_URL`) y buckets privados `baul-files` y `baul-avatars` (`STORAGE_BACKEND=supabase`).
- **Correo transaccional**: orden automático `Gmail SMTP → Brevo → Resend`.

## Conclusiones, Recomendaciones y Autoría

- **Conclusiones**: Desarrollé una solución multiplataforma (web y escritorio) con almacenamiento cifrado, gestión social, enlaces temporales, vista previa de documentos con LibreOffice y auditoría sobre una API REST unificada desplegada en la nube.
- **Recomendaciones**: Mantener HTTPS en producción, respaldar periódicamente `ENCRYPTION_KEY` y la base de datos, y rotar periódicamente las claves API externas.
- **Autoría**: Proyecto desarrollado en su totalidad por **Kenner Miguel Vera Alvarado** (arquitectura, backend, frontend, empaquetado de escritorio, seguridad, pruebas y despliegue).

## Anexos

- **Repositorio GitHub**: https://github.com/veraken1307-glitch/ProyectoDM
- **Aplicación Web**: https://proyecto-dm-jfpz.vercel.app
- **API Backend**: https://proyectodm-production.up.railway.app (`/docs` para Swagger UI)
- **Manual de usuario breve**:
  1. Abrir la app web o instalar `BaulPrivado-Setup-1.0.0.exe`.
  2. Registrar una cuenta (mínimo 15 años). En producción, confirmar el código de 6 dígitos enviado al correo.
  3. Iniciar sesión y acceder al panel principal (`/dashboard`).
  4. Subir archivos o crear notas desde la categoría correspondiente; marcar favoritos en **Acceso rápido**.
  5. Para compartir externamente, generar un enlace temporal con expiración y contraseña opcional desde el archivo.
  6. Gestionar archivos eliminados en **Papelera** (restaurar o eliminar definitivamente).
  7. Usar **Mensajes** para agregar amigos, crear grupos y compartir archivos en chat.
  8. Personalizar tema, perfil, contraseña y revisar actividad desde **Configuración**.
