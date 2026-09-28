"""
Punto de entrada principal de Baúl Privado.
Crea la app FastAPI, configura CORS, crea las tablas y registra los routers.
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base
from app.routers import auth, users, files
from app.routers import social
from app.routers import signaling


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    settings.avatar_path.mkdir(parents=True, exist_ok=True)
    print(f"✅ {settings.APP_NAME} v{settings.APP_VERSION} iniciado")
    print(f"   Modo local: {settings.LOCAL_MODE}")
    print(f"   Base de datos: {settings.DATABASE_URL}")
    print(f"   Directorio de uploads: {settings.upload_path.resolve()}")
    yield
    print("👋 Servidor detenido.")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="API REST para almacenamiento personal seguro.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(files.router)
app.include_router(social.router)
app.include_router(signaling.router)


@app.get("/", tags=["Estado"])
def root():
    return {"app": settings.APP_NAME, "version": settings.APP_VERSION, "status": "online", "docs": "/docs"}


@app.get("/health", tags=["Estado"])
def health():
    return {"status": "ok"}
