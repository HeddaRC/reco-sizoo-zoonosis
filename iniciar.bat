@echo off
rem Arranca ReCo Sizoo con doble clic: instala lo necesario la primera vez y abre el navegador
title ReCo Sizoo
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Falta instalar Node.js. Descargalo de https://nodejs.org ^(version LTS^), instalalo y volve a abrir este archivo.
  echo.
  pause
  exit /b 1
)

node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)"
if errorlevel 1 (
  echo.
  echo  Esta version necesita Node.js 24 o superior. Instala la ultima version LTS desde https://nodejs.org
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Instalando dependencias, solo la primera vez. Necesita internet...
  call npm install
  if errorlevel 1 (
    pause
    exit /b 1
  )
)

rem La base es PostgreSQL (ver el README para crearla la primera vez); si esta vacia, el
rem servidor carga los datos de ejemplo solo al arrancar.

echo.
echo  ReCo Sizoo se esta iniciando. El navegador se abre solo en http://localhost:5173
echo  Para cerrar el sistema, cerra esta ventana.
echo.
start "" cmd /c "timeout /t 4 >nul & start http://localhost:5173"
call npm run dev
