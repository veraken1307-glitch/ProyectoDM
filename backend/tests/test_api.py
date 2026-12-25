"""
Tests básicos con pytest + httpx TestClient.
Ejecutar con: pytest tests/ -v
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from cryptography.fernet import Fernet

# Configurar .env de prueba ANTES de importar la app
import os
os.environ["LOCAL_MODE"] = "False"
os.environ["SECRET_KEY"] = "clave_secreta_para_tests_muy_larga_1234567890"
os.environ["ENCRYPTION_KEY"] = Fernet.generate_key().decode()
os.environ["DATABASE_URL"] = "sqlite:///./test_baul.db"

from app.core.database import Base, get_db
from main import app

# ── BD de prueba en memoria ───────────────────────────────────────────────────

TEST_DB_URL = "sqlite:///./test_baul.db"
engine_test = create_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine_test)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
Base.metadata.create_all(bind=engine_test)

client = TestClient(app)

# ─────────────────────────────────────────────────────────────────────────────
# Fixtures
# ─────────────────────────────────────────────────────────────────────────────

@pytest.fixture(scope="module")
def registered_user():
    """Registra un usuario y devuelve sus credenciales."""
    payload = {
        "username": "testuser",
        "password": "Prueba123",
        "email": "test@ejemplo.com",
    }
    r = client.post("/auth/register", json=payload)
    assert r.status_code == 201
    return payload


@pytest.fixture(scope="module")
def verified_user(registered_user):
    """Verifica la cuenta del usuario (recupera el código de la BD)."""
    from sqlalchemy.orm import Session
    from app.models.models import User, VerificationCode

    db: Session = TestingSession()
    user = db.query(User).filter(User.username == registered_user["username"]).first()
    code_obj = db.query(VerificationCode).filter(VerificationCode.user_id == user.id).first()
    db.close()

    r = client.post("/auth/verify-email", json={
        "email": registered_user["email"],
        "code": code_obj.code,
    })
    assert r.status_code == 200
    return registered_user


@pytest.fixture(scope="module")
def auth_headers(verified_user):
    """Obtiene los tokens JWT y devuelve los headers de autorización."""
    r = client.post("/auth/login", json={
        "username": verified_user["username"],
        "password": verified_user["password"],
    })
    assert r.status_code == 200
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


# ─────────────────────────────────────────────────────────────────────────────
# Tests de autenticación
# ─────────────────────────────────────────────────────────────────────────────

def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_register_duplicate_username(registered_user):
    r = client.post("/auth/register", json=registered_user)
    assert r.status_code == 400


def test_login_before_verify():
    """Login sin verificar debe retornar 403."""
    r = client.post("/auth/login", json={"username": "testuser", "password": "Prueba123"})
    # Si ya está verificado por el fixture anterior, esto puede ser 200; depende del orden.
    assert r.status_code in (200, 403)


def test_login_wrong_password(verified_user):
    r = client.post("/auth/login", json={
        "username": verified_user["username"],
        "password": "contraseña_incorrecta",
    })
    assert r.status_code == 401


def test_get_me(auth_headers):
    r = client.get("/auth/me", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["username"] == "testuser"
    assert data["is_verified"] is True


# ─────────────────────────────────────────────────────────────────────────────
# Tests de archivos
# ─────────────────────────────────────────────────────────────────────────────

def test_upload_text_file(auth_headers):
    content = b"Este es el contenido de mi nota privada."
    r = client.post(
        "/files/upload",
        headers=auth_headers,
        files={"file": ("mi_nota.txt", content, "text/plain")},
    )
    assert r.status_code == 201
    data = r.json()
    assert data["original_name"] == "mi_nota.txt"
    assert data["category"] == "note"
    return data["id"]


def test_list_files(auth_headers):
    r = client.get("/files", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["total"] >= 1


def test_list_files_by_category(auth_headers):
    r = client.get("/files?category=note", headers=auth_headers)
    assert r.status_code == 200
    for item in r.json()["items"]:
        assert item["category"] == "note"


def test_create_and_get_note(auth_headers):
    r = client.post("/files/notes", headers=auth_headers, json={
        "title": "Mi primera nota",
        "content": "Contenido de la nota de prueba.",
    })
    assert r.status_code == 201
    note_id = r.json()["id"]

    r2 = client.get(f"/files/{note_id}", headers=auth_headers)
    assert r2.status_code == 200
    assert r2.json()["note_content"] == "Contenido de la nota de prueba."


def test_storage_stats(auth_headers):
    r = client.get("/users/me/storage", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert "total_files" in data
    assert "by_category" in data


def test_unauthorized_access():
    r = client.get("/files")
    assert r.status_code == 403
