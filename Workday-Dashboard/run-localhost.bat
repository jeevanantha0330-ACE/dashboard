@echo off
setlocal
cd /d "%~dp0"
echo Starting Workday Dashboard at http://localhost:3000
echo Keep this window open while using the dashboard. Press Ctrl+C to stop.
call npm start
pause
