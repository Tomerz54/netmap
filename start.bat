@echo off
cd /d "%~dp0\backend"
call venv\Scripts\activate.bat
start "" "http://localhost:8000"
uvicorn main:app --host 0.0.0.0 --port 8000
pause