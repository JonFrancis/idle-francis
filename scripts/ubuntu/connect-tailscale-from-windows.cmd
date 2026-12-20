@echo off
title Conectar Idle Francis ao Tailscale
ssh -t eduterino-server "bash /home/jonfrancis/idle-francis/setup/connect-tailscale.sh"
if errorlevel 1 (
  echo.
  echo A conexao nao foi concluida. Avise no chat.
  pause
)
