"""
seed.py — Pobla la base de datos con datos de prueba.

Crea:
  - 2 usuarios verificados (admin y usuario normal)
  - Archivos de ejemplo en cada categoría
  - Notas de texto
  - Entradas de acceso rápido

Uso:
  python seed.py

⚠️  Solo para desarrollo. No ejecutar en producción.
"""
import os
import sys
from datetime import datetime, timezone, timedelta

# Asegura que el proyecto esté en el path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Cargar .env antes de importar settings
from dotenv import load_dotenv
load_dotenv()

from app.core.database import SessionLocal, engine, Base
from app.core.security import hash_password
from app.models.models import User, File, FileCategory, QuickAccess, VerificationCode


# ── Colores de consola ────────────────────────────────────────────────────────

def ok(msg):  print(f"  ✅ {msg}")
def info(msg): print(f"  ℹ️  {msg}")
def warn(msg): print(f"  ⚠️  {msg}")


# ── Datos de prueba ───────────────────────────────────────────────────────────

USERS = [
    {
        "username": "admin",
        "email": "admin@baulprivado.com",
        "password": "Admin123",
        "age": 30,
        "gender": "Masculino",
        "city": "Bogotá",
        "country": "Colombia",
        "accent_color": "#C9A84C",
        "theme": "dark",
    },
    {
        "username": "carlos",
        "email": "carlos@ejemplo.com",
        "password": "Carlos123",
        "age": 25,
        "gender": "Masculino",
        "city": "Medellín",
        "country": "Colombia",
        "accent_color": "#378ADD",
        "theme": "dark",
    },
]

FILES_PER_USER = [
    # Imágenes
    {"original_name": "foto_vacaciones.jpg",   "stored_name": "demo_img_1.enc", "category": FileCategory.image,    "mime_type": "image/jpeg",      "size_bytes": 2_400_000},
    {"original_name": "cumpleaños_2024.png",   "stored_name": "demo_img_2.enc", "category": FileCategory.image,    "mime_type": "image/png",       "size_bytes": 5_100_000},
    {"original_name": "paisaje_montaña.jpg",   "stored_name": "demo_img_3.enc", "category": FileCategory.image,    "mime_type": "image/jpeg",      "size_bytes": 3_800_000},
    {"original_name": "familia_navidad.png",   "stored_name": "demo_img_4.enc", "category": FileCategory.image,    "mime_type": "image/png",       "size_bytes": 4_600_000},
    # Videos
    {"original_name": "video_familia.mp4",     "stored_name": "demo_vid_1.enc", "category": FileCategory.video,    "mime_type": "video/mp4",       "size_bytes": 245_000_000},
    {"original_name": "reunion_trabajo.mp4",   "stored_name": "demo_vid_2.enc", "category": FileCategory.video,    "mime_type": "video/mp4",       "size_bytes": 512_000_000},
    # Audios
    {"original_name": "cancion_favorita.mp3",  "stored_name": "demo_aud_1.enc", "category": FileCategory.audio,    "mime_type": "audio/mpeg",      "size_bytes": 8_700_000},
    {"original_name": "nota_voz_reunión.m4a",  "stored_name": "demo_aud_2.enc", "category": FileCategory.audio,    "mime_type": "audio/mp4",       "size_bytes": 1_200_000},
    {"original_name": "playlist_trabajo.mp3",  "stored_name": "demo_aud_3.enc", "category": FileCategory.audio,    "mime_type": "audio/mpeg",      "size_bytes": 15_000_000},
    # Documentos
    {"original_name": "contrato_2025.pdf",     "stored_name": "demo_doc_1.enc", "category": FileCategory.document, "mime_type": "application/pdf", "size_bytes": 1_200_000},
    {"original_name": "CV_actualizado.pdf",    "stored_name": "demo_doc_2.enc", "category": FileCategory.document, "mime_type": "application/pdf", "size_bytes": 520_000},
    {"original_name": "presupuesto_2025.xlsx", "stored_name": "demo_doc_3.enc", "category": FileCategory.document, "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "size_bytes": 320_000},
    # Notas
    {
        "original_name": "ideas_proyecto.txt",
        "stored_name": "",
        "category": FileCategory.note,
        "mime_type": "text/plain",
        "size_bytes": 420,
        "note_content": "Ideas para el proyecto:\n- Mejorar el sistema de búsqueda\n- Añadir papelera de reciclaje\n- Implementar compartir por enlace",
        "is_encrypted": False,
    },
    {
        "original_name": "recordatorios_semana.txt",
        "stored_name": "",
        "category": FileCategory.note,
        "mime_type": "text/plain",
        "size_bytes": 210,
        "note_content": "Recordatorios:\n- Pagar servicios el día 5\n- Reunión con cliente el miércoles\n- Renovar dominio del sitio web",
        "is_encrypted": False,
    },
]


# ── Script principal ──────────────────────────────────────────────────────────

def seed():
    print("\n🌱 Iniciando seed de la base de datos...\n")

    # Crear tablas si no existen
    Base.metadata.create_all(bind=engine)
    info("Tablas verificadas.")

    db = SessionLocal()
    now = datetime.now(timezone.utc)

    try:
        created_users = []

        for u_data in USERS:
            # Evitar duplicados
            existing = db.query(User).filter(User.username == u_data["username"]).first()
            if existing:
                warn(f"Usuario '{u_data['username']}' ya existe, se omite.")
                created_users.append(existing)
                continue

            user = User(
                username=u_data["username"],
                email=u_data["email"],
                hashed_password=hash_password(u_data["password"]),
                age=u_data["age"],
                gender=u_data["gender"],
                city=u_data["city"],
                country=u_data["country"],
                accent_color=u_data["accent_color"],
                theme=u_data["theme"],
                is_verified=True,   # ya verificados para poder hacer login directo
                is_active=True,
                created_at=now,
                updated_at=now,
            )
            db.add(user)
            db.flush()  # obtiene el ID sin hacer commit aún
            created_users.append(user)
            ok(f"Usuario creado: {user.username} / contraseña: {u_data['password']}")

        db.commit()

        # Archivos para cada usuario
        for user in created_users:
            existing_files = db.query(File).filter(File.owner_id == user.id).count()
            if existing_files > 0:
                warn(f"Usuario '{user.username}' ya tiene archivos, se omiten.")
                continue

            created_files = []
            for i, f_data in enumerate(FILES_PER_USER):
                file_obj = File(
                    owner_id=user.id,
                    original_name=f_data["original_name"],
                    stored_name=f_data.get("stored_name", ""),
                    category=f_data["category"],
                    mime_type=f_data.get("mime_type"),
                    size_bytes=f_data.get("size_bytes", 0),
                    note_content=f_data.get("note_content"),
                    is_encrypted=f_data.get("is_encrypted", True),
                    is_quick=False,
                    # Fechas escalonadas para simular actividad reciente
                    created_at=now - timedelta(days=i),
                    updated_at=now - timedelta(days=i),
                )
                db.add(file_obj)
                created_files.append(file_obj)

            db.flush()
            ok(f"  {len(created_files)} archivos creados para '{user.username}'")

            # Acceso rápido: primeros 4 archivos de este usuario
            for file_obj in created_files[:4]:
                qa = QuickAccess(
                    user_id=user.id,
                    file_id=file_obj.id,
                    added_at=now,
                )
                db.add(qa)

            ok(f"  Acceso rápido configurado para '{user.username}'")

        db.commit()

        # Resumen final
        total_users = db.query(User).count()
        total_files = db.query(File).count()
        total_qa    = db.query(QuickAccess).count()

        print(f"""
╔══════════════════════════════════════╗
║        Seed completado ✅             ║
╠══════════════════════════════════════╣
║  Usuarios:       {total_users:<20}║
║  Archivos:       {total_files:<20}║
║  Acceso rápido:  {total_qa:<20}║
╚══════════════════════════════════════╝

Credenciales de prueba:
  usuario: admin    contraseña: Admin123
  usuario: carlos   contraseña: Carlos123

Inicia el servidor:
  uvicorn main:app --reload

Documentación API:
  http://localhost:8000/docs
""")

    except Exception as e:
        db.rollback()
        print(f"\n❌ Error durante el seed: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed()
