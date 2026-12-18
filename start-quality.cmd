@echo off
setlocal
cd /d "%~dp0"
set "CARGO_TARGET_DIR=target\quality"
set "SOYLE_PORT=8768"
set "ASR_MODEL=gigaam-large"
set "ASR_DEVICE=auto"
set "SOYLE_COURSE=standard"
call start-classic.cmd
