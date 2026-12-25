@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "PY_CMD="
where py >nul 2>nul && py -3.11 -c "import sys" >nul 2>nul && set "PY_CMD=py -3.11"
if not defined PY_CMD where py >nul 2>nul && py -3.12 -c "import sys" >nul 2>nul && set "PY_CMD=py -3.12"
if not defined PY_CMD where py >nul 2>nul && py -3 -c "import sys" >nul 2>nul && set "PY_CMD=py -3"
if not defined PY_CMD where python >nul 2>nul && python -c "import sys" >nul 2>nul && set "PY_CMD=python"
if not defined PY_CMD (
  echo ERROR: Python no esta instalado o no esta en el PATH.
  pause
  exit /b 1
)

where node >nul 2>nul || (
  echo ERROR: Node.js no esta instalado o no esta en el PATH.
  pause
  exit /b 1
)

set "LO_PATH=%~dp0tools\LibreOfficePortable\App\libreoffice\program\soffice.com"
if not exist "%LO_PATH%" (
  echo ERROR: No se encontro LibreOffice Portable en:
  echo   %LO_PATH%
  pause
  exit /b 1
)

if not exist "%~dp0desktop\main.js" (
  echo ERROR: Falta desktop\main.js
  pause
  exit /b 1
)

if not exist "%~dp0desktop\package.json" (
  echo ERROR: Falta desktop\package.json
  pause
  exit /b 1
)

echo [1/4] Compilando el frontend...
pushd "%~dp0frontend"
call npm.cmd install || goto :error
call npx.cmd vite build --mode desktop || goto :error
popd

echo [2/4] Empaquetando el backend con PyInstaller...
pushd "%~dp0backend"
if exist ".venv-build\Scripts\python.exe" (
  ".venv-build\Scripts\python.exe" -c "import sys" >nul 2>nul
  if errorlevel 1 rmdir /s /q ".venv-build"
)
if not exist ".venv-build\Scripts\python.exe" (
  %PY_CMD% -m venv ".venv-build" || goto :error
)
".venv-build\Scripts\python.exe" -m pip install --upgrade pip || goto :error
".venv-build\Scripts\python.exe" -m pip install -r requirements.txt pyinstaller || goto :error
".venv-build\Scripts\pyinstaller.exe" --noconfirm --clean --name baul-backend --onedir --console --collect-submodules uvicorn --collect-submodules passlib.handlers --collect-submodules sqlalchemy.dialects.sqlite --hidden-import websockets --hidden-import email_validator --hidden-import multipart --hidden-import aiofiles run_server.py || goto :error
popd

echo [3/4] Instalando Electron...
pushd "%~dp0desktop"
if not exist "node_modules\electron-builder" (
  if exist "package-lock.json" (
    call npm.cmd ci --prefer-offline || goto :net_error
  ) else (
    call npm.cmd install --prefer-offline || goto :net_error
  )
)

echo [4/4] Creando el instalador...
call npm.cmd run dist || goto :error
popd

echo LISTO: desktop\release\BaulPrivado-Setup-1.0.0.exe
pause
exit /b 0

:net_error
popd
echo ERROR: no se pudo conectar a registry.npmjs.org para descargar Electron.
echo Revisa tu conexion a internet o DNS y vuelve a ejecutar el .bat.
pause
exit /b 1

:error
echo ERROR: algo fallo en el paso anterior. Revisa el mensaje de arriba.
pause
exit /b 1
