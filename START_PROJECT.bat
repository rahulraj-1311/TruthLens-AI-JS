@echo off
setlocal
cd /d "%~dp0"
echo TruthLens AI - JavaScript edition
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is missing. Install Node.js 24, then launch this file again.
  pause
  exit /b 1
)
node -e "if(Number(process.versions.node.split('.')[0])<24) process.exit(1)"
if errorlevel 1 (
  echo Node.js 24 or newer is required. Install Node.js 24 LTS.
  pause
  exit /b 1
)
if not exist "package.json" (
  echo Extract all project files first.
  pause
  exit /b 1
)
if not exist "node_modules\.bin\vite.cmd" (
  echo Installing JavaScript packages. Internet is required the first time...
  call npm.cmd ci
  if errorlevel 1 (
    echo Installation failed. Check the error above.
    pause
    exit /b 1
  )
)
echo Starting project. Open http://127.0.0.1:4173 after the ready message.
call npm.cmd start
echo TruthLens stopped.
pause
