@echo off
REM Preview the dashboard on this computer before publishing (needs Python)
cd /d "%~dp0"
start "" http://localhost:8000
python -m http.server 8000
