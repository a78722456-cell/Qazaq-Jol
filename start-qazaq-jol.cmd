@echo off
setlocal
cd /d "%~dp0"
if not exist "target\quality\release\soyle.exe" (
  cargo build --locked --release --bin soyle --target-dir target\quality
  if errorlevel 1 exit /b 1
)
".venv\Scripts\python.exe" -X utf8 local_atlas.py
if errorlevel 1 pause
