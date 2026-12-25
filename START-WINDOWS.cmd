@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 or newer first. & pause & exit /b 1)
echo Open http://localhost:3000 after the server starts.
echo Use fictional data only. Keep this terminal open.
node server\index.mjs
pause
