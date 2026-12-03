# Execução no Ubuntu Server

O computador de destino é o servidor doméstico identificado por SSH como `jonfrancisserver`, usuário `jonfrancis`, Ubuntu 26.04.1. O alias SSH local é `eduterino-server`; confira a identificação e o endereço atual antes de publicar. A cópia Windows deve ser preservada durante a implantação.

## Dados e pré-requisitos

- Código, Node, dependências e os dados ativos do Electron ficam no SSD. O app usa o diretório `userData` do Electron, independente da instalação Windows.
- Backups de dados podem ser colocados em `/srv/storage/idle-francis/` somente após confirmar a montagem e o espaço do HDD; não redirecionar os dados ativos do app para esse disco.
- Requer Node.js 24 ou superior, as bibliotecas de execução do Electron e os pacotes Ubuntu `xvfb` e `xauth`. Não executar Electron como root nem desabilitar seu sandbox.
- O modo de servidor usa um display virtual Xvfb. Ele permite executar o navegador sem monitor; não garante, por si só, menor consumo nem corrige o driver de vídeo. Meça o consumo com as contas reais.
- O usuário do serviço precisa ter `Linger=yes` para que o serviço de usuário inicie com o sistema sem login interativo. A preparação requer autenticação administrativa local para instalar pacotes e habilitar linger.

## Preparação e implantação

1. Conectar por SSH e confirmar `hostname`, versão do Ubuntu, espaço no SSD, diretório de destino e ausência de uma instalação existente que precise ser preservada.
2. Instalar Node 24+, `xvfb`, `xauth` e as bibliotecas exigidas pela versão do Electron. Habilitar linger para o usuário de execução. Fornecer a senha somente no prompt administrativo seguro; nunca no chat ou em arquivo versionado.
3. Copiar o checkout aprovado para um diretório de releases no SSD, preservando `userData`, cookies, configurações, segredos e backups existentes. Executar `npm ci` e `npm run build` no servidor.
4. Iniciar manualmente com `xvfb-run -a node_modules/.bin/electron .` para verificar dependências e logs. O painel remoto do Ubuntu pertence ao ticket T9 e ainda não está disponível neste corte.
5. Após configurar jogos e contas no Ubuntu, habilitar **Restaurar todas as contas** para reabrir todas ao iniciar o app. Se estiver desligada, nenhuma conta abre automaticamente. Esta opção é independente de **Iniciar com o sistema** e da configuração do Windows.
6. Ativar **Iniciar com o sistema** apenas depois da preparação. O app gera `~/.config/systemd/user/idle-francis.service`, recarrega o systemd de usuário e habilita o serviço. O serviço usa Xvfb e `IDLE_FRANCIS_BACKGROUND=1` para manter todas as sessões restauradas escondidas em economia.
7. Validar o serviço, logs e restauração com uma URL de teste antes das contas reais. Confirmar persistência após reinicialização antes de encerrar qualquer cópia usada no Windows.

## Operação

O serviço pode ser inspecionado com `systemctl --user status idle-francis.service` e `journalctl --user -u idle-francis.service`. Desligar a inicialização automática impede o próximo boot automático; não fecha a instância atual. Parar o serviço fecha as sessões dessa instância.

O estado **Página aberta** informa que o carregamento da página terminou; não comprova login, conexão contínua nem progresso do jogo. Uma falha de carregamento fica no status local e não impede a restauração das demais contas marcadas. Este corte não implementa tentativas periódicas de reconexão de páginas que falharam.

## Situação verificada em 3 de dezembro de 2026

SSH está acessível e há espaço no SSD. Node, Xvfb e a configuração de linger ainda precisam ser preparados. Docker está instalado, mas este usuário não tem acesso ao socket; `sudo` exige autenticação interativa. Nenhum serviço Idle Francis foi instalado ou habilitado no servidor. Testes e builds em WSL não substituem essa validação real.
