@echo off
setlocal
cd /d "%~dp0"
set "CARGO_TARGET_DIR=target\quality"
set "SOYLE_PORT=8769"
set "ASR_MODEL=gigaam-large"
set "ASR_DEVICE=auto"
set "SOYLE_COURSE=demo"
call start-classic.cmd
