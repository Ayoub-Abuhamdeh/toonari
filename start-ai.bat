@echo off
rem =========================================================
rem  Toonari - start the local AI on this PC (owner only)
rem  1. Ollama   (text)      http://127.0.0.1:11434
rem  2. ComfyUI  (pictures)  http://127.0.0.1:8188
rem  3. Toonari site         http://localhost:5173
rem  Keep this file in the Toonari folder. See SETUP-AI.md.
rem =========================================================

rem --- where ComfyUI is: next to this folder (setup-ai), or in the user folder ---
set "COMFY=%~dp0..\ComfyUI_windows_portable"
if not exist "%COMFY%\python_embeded\python.exe" set "COMFY=%USERPROFILE%\ComfyUI_windows_portable"
set "SITE=http://localhost:5173"

rem --- 1. Ollama: allow the Toonari page to call it, then (re)start it ---
setx OLLAMA_ORIGINS "%SITE%,http://127.0.0.1:5173" >nul
set "OLLAMA_ORIGINS=%SITE%,http://127.0.0.1:5173"
taskkill /f /im "ollama app.exe" >nul 2>&1
taskkill /f /im ollama.exe >nul 2>&1
timeout /t 2 /nobreak >nul
start "Toonari AI - Ollama" /min ollama serve

rem --- 2. ComfyUI (skip if not installed yet) ---
if exist "%COMFY%\python_embeded\python.exe" (
  start "Toonari AI - ComfyUI" /min "%COMFY%\python_embeded\python.exe" -s "%COMFY%\ComfyUI\main.py" --windows-standalone-build --enable-cors-header %SITE% --lowvram
) else (
  echo ComfyUI not found at %COMFY% - pictures stay off. Text still works.
)

rem --- 3. the Toonari site from this folder ---
set "PY=python"
if exist "%COMFY%\python_embeded\python.exe" set "PY=%COMFY%\python_embeded\python.exe"
start "Toonari site" /min /d "%~dp0" "%PY%" -m http.server 5173

rem --- open the Studio once things are up ---
timeout /t 6 /nobreak >nul
start "" "%SITE%/#studio"
echo.
echo Toonari AI is starting. ComfyUI needs about 30 seconds the first time.
echo Close the three minimized windows to stop everything.
timeout /t 8 >nul
