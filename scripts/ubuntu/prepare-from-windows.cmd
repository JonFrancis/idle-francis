@echo off
title Preparar Idle Francis no Ubuntu
echo Este assistente conecta ao seu Ubuntu domestico por SSH.
echo A senha administrativa sera solicitada somente pelo sudo no servidor.
echo.
ssh -t eduterino-server "bash /home/jonfrancis/idle-francis/setup/prepare-host.sh"
if errorlevel 1 (
  echo.
  echo A preparacao nao foi concluida. Avise no chat.
  pause
)
