@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Follow the installation steps in README.md
  pause
  exit /b 1
)
cargo build --locked --release --bin lab
if errorlevel 1 (
  pause
  exit /b 1
)
".venv\Scripts\python.exe" -I lab/launch.py
if errorlevel 1 pause
