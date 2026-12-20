@echo off
rem Toonari - stop the local AI (Ollama, ComfyUI, site) started by start-ai.bat
taskkill /f /im "ollama app.exe" >nul 2>&1
taskkill /f /im ollama.exe >nul 2>&1
rem ComfyUI and the site run on ComfyUI's own python: stop only that python
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | Where-Object { $_.CommandLine -match 'ComfyUI\\main.py|http.server 5173' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
if not "%1"=="quiet" (echo Toonari AI stopped. & timeout /t 3 >nul)
