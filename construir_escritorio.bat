@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo ===== Baul Privado: construir app de escritorio =====

echo.
echo [1/4] Compilando el frontend...
pushd frontend
call npm install || goto :error
call npx vite build --mode desktop || goto :error
popd

echo.
echo [2/4] Empaquetando el backend con PyInstaller...
pushd backend
if not exist .venv-build (
  py -3 -m venv .venv-build 2>nul || python -m venv .venv-build
)
call .venv-build\Scripts\activate.bat
python -m pip install --upgrade pip
python -m pip install -r requirements.txt pyinstaller || goto :error
pyinstaller --noconfirm --clean --name baul-backend --onedir --console --collect-submodules uvicorn --collect-submodules passlib.handlers --collect-submodules sqlalchemy.dialects.sqlite --hidden-import websockets --hidden-import email_validator --hidden-import multipart --hidden-import aiofiles run_server.py || goto :error
call deactivate
popd

echo.
echo [3/4] Instalando Electron...
pushd desktop || goto :error
call npm install || goto :error

echo.
echo [4/4] Creando el instalador...
call npm run dist || goto :error
popd

echo.
echo LISTO: desktop\release\BaulPrivado-Setup-1.0.0.exe
pause
exit /b 0

:error
echo.
echo ERROR: algo fallo en el paso anterior. Revisa el mensaje de arriba.
pause
exit /b 1
