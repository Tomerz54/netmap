@echo off
cd /d "%~dp0\backend"
call venv\Scripts\activate.bat
timeout /t 2 /nobreak >nul
start "" "http://localhost:8000"
venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000
pause