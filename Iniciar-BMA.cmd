@echo off
if not defined BMA_API_EXTENDED set "BMA_API_EXTENDED=true"
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Iniciar-BMA.ps1"
if errorlevel 1 pause
