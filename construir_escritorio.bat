@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul || (
  echo ERROR: Node.js no esta instalado o no esta en el PATH.
  pause
  exit /b 1
)

echo [1/3] Compilando el frontend para Railway...
cd frontend
call npm.cmd install || goto :error
call npx.cmd vite build --mode desktop || goto :error

echo [2/3] Instalando Electron...
cd ..\desktop
call npm.cmd install || goto :error

echo [3/3] Creando el instalador...
call npm.cmd run dist || goto :error

echo LISTO: desktop\release\BaulPrivado-Setup-1.0.0.exe
pause
exit /b 0

:error
echo ERROR: algo fallo en el paso anterior. Revisa el mensaje de arriba.
pause
exit /b 1
