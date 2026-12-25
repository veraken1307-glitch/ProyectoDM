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
if exist "%LO_PATH%" (
  set "BAUL_LIBREOFFICE_PATH=%LO_PATH%"
) else (
  set "BAUL_LIBREOFFICE_PATH="
)

cd /d "%~dp0backend"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -c "import uvicorn, fastapi" >nul 2>nul
  if errorlevel 1 (
    ".venv\Scripts\python.exe" -c "import sys" >nul 2>nul
    if errorlevel 1 rmdir /s /q ".venv"
  )
)
if not exist ".venv\Scripts\python.exe" (
  %PY_CMD% -m venv ".venv" || goto :error
)
".venv\Scripts\python.exe" -c "import uvicorn, fastapi, cryptography, jose, passlib, sqlalchemy, pydantic_settings" >nul 2>nul
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install --upgrade pip || goto :error
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto :error
)

if not exist ".env" (
  ".venv\Scripts\python.exe" -c "import secrets; from cryptography.fernet import Fernet; txt=open('.env.example',encoding='utf-8').read(); txt=txt.replace('SECRET_KEY=cambia_esto','SECRET_KEY='+secrets.token_hex(32)).replace('ENCRYPTION_KEY=cambia_esto','ENCRYPTION_KEY='+Fernet.generate_key().decode()); open('.env','w',encoding='utf-8').write(txt)" || goto :error
)

start "Backend - Baul Privado" cmd /k "cd /d ""%~dp0backend"" && "".venv\Scripts\python.exe"" -m uvicorn main:app --host 127.0.0.1 --port 8000"

cd /d "%~dp0frontend"
if not exist "node_modules\vite\dist\node\cli.js" (
  call npm.cmd install || goto :error
)
if not exist ".env" (
  > ".env" echo VITE_API_URL=http://127.0.0.1:8000
)

start "Frontend - Baul Privado" cmd /k "cd /d ""%~dp0frontend"" && npm.cmd run dev"

timeout /t 6 >nul
start "" "http://localhost:5173"
exit /b 0

:error
echo ERROR: fallo la preparacion del entorno. Revisa el mensaje de arriba.
pause
exit /b 1
