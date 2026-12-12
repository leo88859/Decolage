@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installation des dependances...
  call npm install
)
start "C'est qui - serveur" cmd /k node server.js
timeout /t 2 /nobreak >nul
start "" http://localhost:3333/animateur
start "" http://localhost:3333/
