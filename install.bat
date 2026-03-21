@echo off
cd /d "%~dp0"
title NetMap - Installation

echo ========================================
echo         NetMap - Installation
echo ========================================
echo.
echo This will automatically install everything
echo needed to run NetMap.
echo.
pause

echo Installing prerequisites...
echo.

echo Installing Python...
winget install -e --id Python.Python.3.11 --silent
echo.

echo Installing Nmap...
winget install -e --id Nmap.Nmap --silent
echo.

echo Installing Npcap...
winget install -e --id Npcap.Npcap --silent
echo.

echo Installing Node.js...
winget install -e --id OpenJS.NodeJS --silent
echo.

echo Refreshing PATH...
call refreshenv >nul 2>&1

echo Setting up Python backend...
cd backend
python -m venv venv
call venv\Scripts\activate.bat
pip install -r requirements.txt
echo Backend ready!
echo.

echo Building frontend...
cd ..\frontend
npm install
npm run build
if not exist ..\backend\static mkdir ..\backend\static
robocopy dist ..\backend\static /E /NFL /NDL /NJH /NJS >nul
robocopy public\icons ..\backend\static\icons /E /NFL /NDL /NJH /NJS >nul
echo Frontend ready!
echo.

echo ========================================
echo      Installation Complete!
echo ========================================
echo.
echo To start NetMap:
echo  1. Right click start.bat
echo  2. Select "Run as administrator"
echo  3. Your browser opens automatically
echo.
pause