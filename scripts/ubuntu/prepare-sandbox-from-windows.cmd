@echo off
title Preparar sandbox do Idle Francis
ssh -t eduterino-server "bash /home/jonfrancis/idle-francis/setup/prepare-sandbox.sh"
if errorlevel 1 pause
