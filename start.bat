@echo off
cd /d "%~dp0"
echo ASCII Studio - open http://localhost:8000 in your browser.
echo Press Ctrl+C to stop.
".venv\Scripts\python.exe" -m http.server 8000 --bind 127.0.0.1 --directory docs
if errorlevel 1 pause
