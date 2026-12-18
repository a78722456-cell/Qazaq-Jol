@echo off
setlocal
cd /d "%~dp0"
set "CARGO_TARGET_DIR=target\asr"
set "SOYLE_PORT=8767"
set "ASR_MODEL=gigaam"
set "ASR_DEVICE=auto"
set "SOYLE_COURSE=standard"
call start-classic.cmd
