@echo off
rem =========================================================
rem  Toonari - start the local AI on this PC (owner only)
rem  1. Ollama   (text)      http://127.0.0.1:11434
rem  2. ComfyUI  (pictures)  http://127.0.0.1:8188
rem  3. Toonari site         http://localhost:5173
rem  All three run HIDDEN (no console windows to click by mistake:
rem  a click in a console pauses it). Logs: ai-logs\ next to this folder.
rem  Stop everything: stop-ai.bat. See SETUP-AI.md.
rem =========================================================

rem --- where ComfyUI is: next to this folder (setup-ai), or in the user folder ---
set "COMFY=%~dp0..\ComfyUI_windows_portable"
if not exist "%COMFY%\python_embeded\python.exe" set "COMFY=%USERPROFILE%\ComfyUI_windows_portable"
for %%I in ("%COMFY%") do set "COMFY=%%~fI"
for %%I in ("%~dp0..\ai-logs") do set "LOGS=%%~fI"
if not exist "%LOGS%" mkdir "%LOGS%"
set "SITE=http://localhost:5173"
set "PY=python"
if exist "%COMFY%\python_embeded\python.exe" set "PY=%COMFY%\python_embeded\python.exe"
set "OLLAMA=ollama"
if exist "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" set "OLLAMA=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"

echo Stopping old copies...
call "%~dp0stop-ai.bat" quiet

rem --- 1. Ollama: allow the Toonari page to call it ---
setx OLLAMA_ORIGINS "%SITE%,http://127.0.0.1:5173" >nul
set "OLLAMA_ORIGINS=%SITE%,http://127.0.0.1:5173"
echo Starting Ollama - text...
powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -FilePath '%OLLAMA%' -ArgumentList 'serve' -RedirectStandardOutput '%LOGS%\ollama.log' -RedirectStandardError '%LOGS%\ollama-err.log'"

rem --- 2. ComfyUI ---
if exist "%COMFY%\python_embeded\python.exe" (
  echo Starting ComfyUI - pictures...
  powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -WorkingDirectory '%COMFY%' -FilePath '%PY%' -ArgumentList '-s','ComfyUI\main.py','--windows-standalone-build','--enable-cors-header','%SITE%','--lowvram' -RedirectStandardOutput '%LOGS%\comfyui.log' -RedirectStandardError '%LOGS%\comfyui-err.log'"
) else (
  echo ComfyUI not found at %COMFY% - pictures stay off. Text still works.
)

rem --- 3. the Toonari site from this folder ---
echo Starting the Toonari site...
powershell -NoProfile -Command "Start-Process -WindowStyle Hidden -WorkingDirectory '%~dp0.' -FilePath '%PY%' -ArgumentList '-m','http.server','5173' -RedirectStandardOutput '%LOGS%\site.log' -RedirectStandardError '%LOGS%\site-err.log'"

timeout /t 6 /nobreak >nul
start "" "%SITE%/#studio"
echo.
echo Toonari AI is running in the background. ComfyUI needs about 30-60 seconds.
echo To stop it: double-click stop-ai.bat (or "Stop Toonari AI" on the Desktop).
timeout /t 8 >nul
