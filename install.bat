@echo off
cd /d "%~dp0"
title NetMap - Installation

echo Installing NetMap...

echo Setting up Python backend...
cd backend
python -m venv venv
call venv\Scripts\activate.bat
pip install -r requirements.txt

echo Building frontend...
cd ..\frontend
npm install
npm run build
if not exist ..\backend\static mkdir ..\backend\static
robocopy dist ..\backend\static /E /NFL /NDL /NJH /NJS >nul
robocopy public\icons ..\backend\static\icons /E /NFL /NDL /NJH /NJS >nul

echo.
echo Installation complete! Run start.bat to launch NetMap.
pause