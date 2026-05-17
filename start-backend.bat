@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installing backend dependencies...
  call npm install
  if errorlevel 1 (
    echo Backend dependencies could not be installed.
    pause
    exit /b 1
  )
)
echo Starting Maa Kali backend on http://localhost:3000
npm run dev
