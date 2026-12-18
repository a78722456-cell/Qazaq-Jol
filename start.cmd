@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Follow the installation steps in README.md
  pause
  exit /b 1
)
if not defined CARGO_TARGET_DIR set "CARGO_TARGET_DIR=target"
cargo build --locked --release --bin soyle
if errorlevel 1 (
  echo If an earlier copy of Soyle is running, close it before restarting.
  pause
  exit /b 1
)
"%CARGO_TARGET_DIR%\release\soyle.exe"
if errorlevel 1 pause
