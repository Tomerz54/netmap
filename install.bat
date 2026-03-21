@echo off
cd /d "%~dp0"
title NetMap - Installation

echo Checking requirements...

where python >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python not found. Install from https://python.org
    pause
    exit
)

where nmap >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Nmap not found. Install from https://nmap.org/download.html
    pause
    exit
)

echo Setting up backend...
cd backend
python -m venv venv
call venv\Scripts\activate.bat
pip install greenlet --only-binary :all:
pip install -r requirements.txt
echo.
echo ========================================
echo      Installation Complete!
echo ========================================
echo.
echo Now right click start.bat
echo and select Run as administrator
echo.
pause
