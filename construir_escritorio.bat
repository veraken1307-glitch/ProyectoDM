
@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ===== Baul Privado: construir app de escritorio =====
echo.

set "PY_CMD="

where py >nul 2>nul
if not errorlevel 1 (
    py -3.11 -c "import sys" >nul 2>nul
    if not errorlevel 1 set "PY_CMD=py -3.11"
)

if not defined PY_CMD (
    where py >nul 2>nul
    if not errorlevel 1 (
        py -3.12 -c "import sys" >nul 2>nul
        if not errorlevel 1 set "PY_CMD=py -3.12"
    )
)

if not defined PY_CMD (
    where py >nul 2>nul
    if not errorlevel 1 (
        py -3 -c "import sys" >nul 2>nul
        if not errorlevel 1 set "PY_CMD=py -3"
    )
)

if not defined PY_CMD (
    where python >nul 2>nul
    if not errorlevel 1 (
        python -c "import sys" >nul 2>nul
        if not errorlevel 1 set "PY_CMD=python"
    )
)

if not defined PY_CMD (
    echo ERROR: Python no esta instalado o no esta en el PATH.
    goto :error
)

where node >nul 2>nul
if errorlevel 1 (
    echo ERROR: Node.js no esta instalado o no esta en el PATH.
    goto :error
)

echo [1/4] Compilando el frontend...
pushd "%~dp0frontend"
if errorlevel 1 goto :error

call npm.cmd install
if errorlevel 1 goto :error

call npx.cmd vite build --mode desktop
if errorlevel 1 goto :error
popd

echo.
echo [2/4] Empaquetando el backend con PyInstaller...
pushd "%~dp0backend"
if errorlevel 1 goto :error

if exist ".venv-build\Scripts\python.exe" (
    ".venv-build\Scripts\python.exe" -c "import sys" >nul 2>nul
    if errorlevel 1 rmdir /s /q ".venv-build"
)

if not exist ".venv-build\Scripts\python.exe" (
    %PY_CMD% -m venv ".venv-build"
    if errorlevel 1 goto :error
)

".venv-build\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 goto :error

".venv-build\Scripts\python.exe" -m pip install -r requirements.txt pyinstaller
if errorlevel 1 goto :error

".venv-build\Scripts\pyinstaller.exe" --noconfirm --clean --name baul-backend --onedir --console --collect-submodules uvicorn --collect-submodules passlib.handlers --collect-submodules sqlalchemy.dialects.sqlite --hidden-import websockets --hidden-import email_validator --hidden-import multipart --hidden-import aiofiles run_server.py
if errorlevel 1 goto :error
popd

echo.
echo [3/4] Instalando Electron...
pushd "%~dp0desktop"
if errorlevel 1 goto :error

call npm.cmd install
if errorlevel 1 goto :error

echo.
echo [4/4] Creando el instalador...
call npm.cmd run dist
if errorlevel 1 goto :error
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
