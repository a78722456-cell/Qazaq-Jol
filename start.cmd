@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title Qazaq Jol
call start-qazaq-jol.cmd
exit /b %errorlevel%
