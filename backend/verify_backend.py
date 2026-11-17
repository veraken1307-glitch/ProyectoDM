"""Script de verificación del backend - Plan de Mejoras."""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

errors = []

print("=== Verificando imports del backend ===\n")

# Modelos
try:
    from app.models.models import User, File, SharedLink, ActivityLog
    print("✅ Modelos: User, File, SharedLink, ActivityLog")
except Exception as e:
    errors.append(f"❌ Modelos: {e}")
    print(f"❌ Modelos: {e}")

# Schemas
try:
    from app.schemas.schemas import (
        FileRenameRequest, BatchActionRequest,
        CreateShareRequest, ShareResponse, PublicShareInfo, PublicDownloadRequest,
        ActivityLogResponse
    )
    print("✅ Schemas nuevos: FileRenameRequest, BatchActionRequest, CreateShareRequest, etc.")
except Exception as e:
    errors.append(f"❌ Schemas: {e}")
    print(f"❌ Schemas: {e}")

# Core activity
try:
    from app.core.activity import record_activity
    print("✅ Core: record_activity")
except Exception as e:
    errors.append(f"❌ Core activity: {e}")
    print(f"❌ Core activity: {e}")

# Routers
for router_name in ["files", "auth", "users", "public_share"]:
    try:
        mod = __import__(f"app.routers.{router_name}", fromlist=[router_name])
        print(f"✅ Router: {router_name}")
    except Exception as e:
        errors.append(f"❌ Router {router_name}: {e}")
        print(f"❌ Router {router_name}: {e}")

# Main app
try:
    import main
    print("✅ main.py importado correctamente")
except Exception as e:
    errors.append(f"❌ main.py: {e}")
    print(f"❌ main.py: {e}")

# Verificar endpoints registrados
try:
    routes = [r.path for r in main.app.routes]
    new_routes = [
        "/public/share/{token}",
        "/public/share/{token}/download",
    ]
    for route in new_routes:
        if route in routes:
            print(f"✅ Ruta registrada: {route}")
        else:
            errors.append(f"⚠️  Ruta NO encontrada: {route}")
            print(f"⚠️  Ruta NO encontrada: {route}")
except Exception as e:
    print(f"⚠️  No se pudieron verificar rutas: {e}")

print(f"\n{'='*40}")
if errors:
    print(f"❌ {len(errors)} error(es) encontrado(s):")
    for e in errors:
        print(f"   {e}")
    sys.exit(1)
else:
    print("✅ Todos los checks pasaron. Backend OK.")
    sys.exit(0)
