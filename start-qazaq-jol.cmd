@echo off
setlocal
cd /d "%~dp0" || exit /b 1
echo Qazaq Jol - http://127.0.0.1:8771/
if not exist ".venv\Scripts\python.exe" (
  echo Missing Python runtime. Extract the complete Windows ZIP or follow README.md for source setup.
  goto failed
)
if not exist "qazaq-jol\dist\index.html" (
  if not exist "qazaq-jol\node_modules" (
    call npm.cmd --prefix qazaq-jol ci
    if errorlevel 1 goto failed
  )
  call npm.cmd --prefix qazaq-jol run build
  if errorlevel 1 goto failed
)
if not exist "target\quality\release\soyle.exe" (
  cargo build --locked --release --bin soyle --target-dir target\quality
  if errorlevel 1 goto failed
)
if exist "VERSION.txt" set "HF_HUB_OFFLINE=1"
set "PYTHONDONTWRITEBYTECODE=1"
".venv\Scripts\python.exe" -X utf8 local_atlas.py --open
if errorlevel 1 goto failed
exit /b 0

:failed
echo Qazaq Jol did not start. See the error above.
pause
exit /b 1
