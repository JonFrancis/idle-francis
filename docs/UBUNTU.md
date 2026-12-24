# Execução no Ubuntu Server

Destino: `jonfrancisserver`, usuário `jonfrancis`, Ubuntu 26.04.1, alias SSH `eduterino-server`. Confirme `hostname` e `hostname -I` ao conectar, sem assumir um IP fixo. Preserve a cópia Windows e os dados do Idle Francis.

## Remoção do Idleterino independente — 9 de dezembro de 2026

A pedido do proprietário, a instalação independente do Idleterino 0.3.44, o desktop XFCE e o acesso remoto `xrdp`/`xorgxrdp` usados para operá-la foram removidos. Também foram apagados o autostart, o perfil `~/.config/Idleterino` (cerca de 387 MB), uma cópia em `~/.local/opt/Idleterino-0.3.32` (278 MB), as preferências XFCE, três scripts antigos de suporte e a conta Linux dedicada `idleterino` com seu diretório pessoal vazio. Não foi encontrado repositório APT, pacote `.deb` em cache ou cadastro de inicialização remanescente com esse nome.

Uma remoção direcionada adicional purgou 41 pacotes restantes do desktop e de suporte, incluindo bibliotecas XFCE, temas, integração de menus, `dbus-x11`, ferramentas X11 e dependências de compilador. Não foi executado `apt autoremove` de forma ampla. Foram mantidos como instalação manual `libnotify4`, `xdg-utils`, `libpulse-mainloop-glib0`, `libflac12t64` e `libllvm20`, que podem ser compartilhados com o Idle Francis ou o navegador.

Essa limpeza não inclui o visualizador remoto do Idle Francis: `idle-francis.service` continua ativo no display Xvfb `:99`, com x11vnc em `127.0.0.1:5909`, noVNC/websockify em `127.0.0.1:6089` e painel em `127.0.0.1:43178`. Após a remoção final, `/health` retornou `ready` e o Tailscale Serve manteve o painel HTTPS privado encaminhado para `127.0.0.1:43178`. `check-panel.py` foi iniciado, mas parou com segurança porque já havia um visualizador conectado (`viewing=true`); não desconectou nem interrompeu o usuário. O script havia passado após a primeira remoção, antes da limpeza adicional de pacotes. A integração incorporada Twitch/Kick também foi removida na correção da regressão da #37. Registro operacional: [issue #27](https://github.com/JonFrancis/idle-francis/issues/27).

## Organização

- SSD: `~/idle-francis/releases/<versao>` para código e dependências; `current` aponta para a release ativa.
- SSD: `~/idle-francis/data` para configurações, contas, cookies e armazenamento ativo. Não copiar cookies do Windows.
- SSD: `~/idle-francis/runtime/node-v24.19.0-linux-x64` para Node local.
- Configuração restrita: `~/idle-francis/config/panel.env` (600). Contém origem HTTPS, proprietário Tailscale, portas e `IDLE_FRANCIS_DATA_DIR`.
- Backups podem ir para `/srv/storage/idle-francis/` após confirmar montagem/espaço; nenhum arquivo foi colocado no HDD nesta implantação. Dados importantes também precisam de uma cópia fora do servidor.

## Serviço e acesso privado

O Electron roda como usuário normal em um display dedicado Xvfb. x11vnc usa apenas loopback na porta 5909; websockify/noVNC usa `127.0.0.1:6089`. O backend do painel usa `127.0.0.1:43178`. Nenhuma dessas portas deve escutar na LAN.

Tailscale Serve publica o painel somente na rede privada por HTTPS na porta 8443, sem Funnel. O backend aceita apenas a identidade exata do proprietário no cabeçalho inserido pelo Serve e verifica Host/Origin. Processos locais do usuário são parte da fronteira de confiança. O acesso exige Tailscale conectado no dispositivo cliente com a conta autorizada.

O painel móvel mostra o resumo das contas e as configurações do Ubuntu, sem incorporar a área de trabalho remota. Cada jogo tem botões para escolher Ubuntu ou Windows; a troca encerra e confirma somente as contas daquele jogo antes de abri-las no destino. **Configurações** mantém os botões globais para mover todos os jogos em sequência e mostra o modo econômico global. **Retomar no Ubuntu** recarrega as sessões abertas e inicia as paradas quando todos os jogos estão atribuídos ao Ubuntu. A ação não copia logins do navegador do celular: usa as partições de conta salvas no Ubuntu e uma sessão invalidada pelo jogo ainda pode pedir autenticação. A biblioteca de jogos, contas e preferências por conta é sincronizada com o Windows pelo painel privado. Logins e cookies permanecem locais.

O modo de servidor não garante menor consumo por si só. Meça com os jogos reais; Xvfb não corrige o driver da GPU. Sem uma visualização conectada, as views ficam escondidas e recebem a economia de segundo plano. Os modos próprios do PokéIdle continuam configuráveis por conta.

## Acesso SSH persistente ao Windows

O servidor usa o alias `idle-francis-windows` para o PCZIN na tailnet, com o usuário Windows `targi` e a chave privada local `~/.ssh/idle-francis-windows-maintenance` (modo `600`). O proprietário autorizou a chave pública no OpenSSH do PCZIN em 24 de dezembro de 2026. Use `ssh idle-francis-windows` ou `scp <arquivo> idle-francis-windows:C:/Users/targi/Downloads/`; nunca copie nem imprima a chave privada. Um lançamento feito diretamente pela sessão SSH pode encerrar junto com a sessão remota; use uma tarefa interativa do Windows para deixar o app aberto na sessão do console.

Quando uma atualização também precisar deixar os jogos abertos no Windows, verifique as contas depois do lançamento interativo. **Restaurar todas as contas** pode estar desligado; nesse caso, use o controle de energia por jogo para reiniciar os grupos atribuídos ao Windows e confirme que as operações terminaram. Preserve a preferência de restauração e não trate o app aberto como confirmação de contas abertas.

## Preparação administrativa

Os assistentes `scripts/ubuntu/prepare-host.sh` e `connect-tailscale.sh` são executados pelo usuário, inclusive sudo e login. Instalados: Xvfb, xauth, x11vnc, noVNC, websockify e Tailscale. Linger habilitado para o serviço iniciar sem login interativo. Não fornecer senhas no chat.

Para a restauração automática da autenticação do Grand Line, copie `scripts/ubuntu/prepare-grand-line-keystore.sh` para `~/idle-francis/admin/` e execute no servidor por `ssh -t eduterino-server bash ~/idle-francis/admin/prepare-grand-line-keystore.sh`. O assistente instala GNOME Keyring com sudo digitado diretamente no terminal SSH, cria uma credencial de desbloqueio aleatória protegida pelo systemd e ordena o serviço de desbloqueio antes de `idle-francis.service`. Ele não reinicia o aplicativo; implante a release que contém o suporte ao `safeStorage` depois de concluir a configuração. Como o servidor não tem TPM, a chave host do systemd fica no disco e é acessível a root: esse modo automático não protege contra root ou leitura offline do disco. A configuração e os limites estão registrados em [ADR 0003](adr/0003-restauracao-do-grand-line-com-keystore.md).

`install-node.sh` instala Node com checksum oficial. Para esta CPU, o extrator nativo do instalador do Electron abortou com `Illegal instruction`. Use `install-electron.cjs`, que baixa o mesmo arquivo fixado, verifica os checksums do pacote Electron e extrai com `/usr/bin/unzip`.

O sandbox do Electron é obrigatório. O auxiliar oficial 45.6.0 foi verificado e instalado pelo usuário em `/usr/local/lib/idle-francis/chrome-sandbox-45.6.0`, proprietário root, modo 4755. Cada release usa um link para esse arquivo. Não executar Electron como root nem usar `--no-sandbox`. Atualizar Electron pode exigir um novo auxiliar e autorização administrativa; não reutilizar silenciosamente outra versão. `prepare-sandbox.sh` é específico para a release/hash preparados nesta implantação.

## Implantação de alterações

1. Criar uma release nova no SSD, sem reutilizar diretório em execução. Copiar somente `package.json`, lockfile, tsconfigs, `src`, `scripts` e `test`; nunca dados, `.env`, `.git`, `node_modules` Windows ou pacotes Windows.
2. No diretório novo, usar o Node local no PATH, executar `npm ci --ignore-scripts` e `node scripts/ubuntu/install-electron.cjs`. O build e os testes não dependem do postinstall do esbuild.
3. Executar por SSH `bash <release>/scripts/ubuntu/deploy-release.sh <release>`. Ele valida destino, auxiliar do sandbox, testes, tipos e cenários reais do Electron antes de trocar `current`.
4. O script preserva configurações existentes, acrescenta o caminho de dados ao ambiente, gera o serviço de usuário e faz a troca por link. Só cria preferências se o arquivo ainda não existir. Habilita o serviço, reinicia e exige health positivo. Em falha, restaura a unidade e a release anteriores quando existirem.
5. Verificar `systemctl --user is-active idle-francis.service`, `is-enabled`, logs, portas e `python3 ~/idle-francis/current/scripts/ubuntu/check-panel.py`. O último teste exige nenhum visualizador conectado; verifica HTTPS, identidade real pelo Serve, saudação VNC e retorno ao segundo plano sem enviar teclado/mouse.

### Notificações móveis

O serviço Ubuntu envia Web Push para o celular inscrito pela tela **Configurações** do painel. A chave VAPID e as subscriptions ficam em `~/idle-francis/data/mobile-notifications/push-state.json`; o diretório tem modo `700` e o arquivo modo `600`. O usuário pode remover a subscription pelo mesmo botão no celular. O serviço descarta endpoints que responderem como expirados e precisa de saída HTTPS para o serviço de push do navegador. Só as sessões Ubuntu são monitoradas; o cliente Windows não gera estes avisos. O painel precisa de HTTPS e de um navegador com suporte a service worker e Push API. A confirmação de uso real depende de conceder a permissão e receber um evento no aparelho.

O serviço usa `Restart=always`, porque deve retornar após uma saída inesperada ou fechamento da janela. Para parar de propósito, use `systemctl --user stop idle-francis.service`. Desligar **Iniciar com o sistema** desabilita o próximo boot, mantendo a instância atual. A opção **Restaurar todas as contas** é independente: ligada abre todas as contas cadastradas; desligada não abre nenhuma. Não há seleção de restauração por conta.

## Operação e validação

Use `journalctl --user -u idle-francis.service` para logs. **Página aberta/Rodando** confirma carregamento, sem comprovar login, conexão contínua ou progresso. Falhas de carregamento ficam no estado local; não há reconexão periódica automática. O token Grand Line só é restaurado quando Electron `safeStorage` seleciona `gnome_libsecret` e confirma que a criptografia assíncrona funciona; sem isso, o app mantém o login manual.

Verificado em 3 de dezembro de 2026 no servidor real:

- 23 testes, typecheck e build aprovados; seis cenários do Electron real aprovados (carregamento substituído, cancelamento, rede, fechamento carregado, durante carga e destruição).
- Serviço habilitado, ativo, `Linger=yes`, health positivo após reinício do serviço.
- HTTPS privado com a identidade real do Serve; acesso sem identidade retorna 403.
- WebSocket e saudação VNC, ativação da visualização e retorno ao segundo plano após desconectar.
- Portas internas restritas ao loopback. Sem jogos/contas cadastrados neste teste, consumo aproximado do serviço: 148 MiB; não é uma medida de consumo com jogos.

Ainda pendentes: inspeção visual no navegador do usuário, autenticação/progresso com contas reais, consumo prolongado e restauração real após reboot completo do Ubuntu. O servidor não foi reiniciado nesta implantação.

### Correção da conexão do visualizador

O primeiro teste de protocolo usava o endpoint correto diretamente e não detectava um erro na URL produzida pelo botão. A opção relativa `path=desktop/websockify` era resolvida pelo noVNC como `/desktop/desktop/websockify`. O painel agora fornece o caminho absoluto `/desktop/websockify`.

O teste de regressão executa o handler real do botão e verifica a resolução da URL. O teste HTTPS do servidor também deriva o endpoint da URL do painel. Os 24 testes e a conexão privada passaram após a correção. A inspeção visual pelo usuário continua necessária.

### Retomar contas pelo painel móvel

O botão **Retomar no Ubuntu**, na home móvel, confirma a operação antes de agir. Se Windows estiver ativo, solicita a troca coordenada para Ubuntu; depois da confirmação de parada do Windows, a restauração abre as contas da configuração local Ubuntu. Se Ubuntu já estiver ativo, recarrega as sessões abertas e inicia as contas paradas. A operação pode interromper ações não salvas. O login feito em outra aba do celular não é copiado. Recarregar reabre as páginas, mas não cria uma autenticação se o próprio jogo invalidou a sessão.

### Validação da inicialização completa

O usuário confirmou que a janela do aplicativo apareceu no painel após a correção. `npm run test:ubuntu-startup` verifica o bootstrap real do Electron no Ubuntu com perfil temporário, três grupos e quatro contas fictícias em páginas locais. Ele abre três contas e reporta a quarta como falha, continuando a restauração; com a opção desligada não solicita nenhuma página; ao iniciar de novo com a opção ligada, restaura novamente. O teste não modifica a instalação em uso, não visita jogos públicos e não envia teclado/mouse.

Esse fluxo passou no servidor real. Ele verifica reinício do aplicativo, não reboot do sistema operacional. Continuam pendentes login/progresso, consumo com contas reais e persistência após reboot completo.

### Caps Lock no controle remoto

O visualizador envia o caractere com a caixa escolhida pelo navegador. O x11vnc usa `-skip_lockkeys` junto com `-xkb` para evitar aplicar o Caps Lock uma segunda vez no X11. Antes desse ajuste, `aAAaa!@` chegava como `aaaAa!@`.

Teste: `IDLE_FRANCIS_KEYBOARD_TEST=1 xvfb-run -a python3 scripts/ubuntu/check-keyboard.py`. Ele cria um display isolado e usa as opções do launcher real para enviar letras com Caps Lock ligado/desligado, Shift com Caps Lock e símbolos. Confere os caracteres recebidos por uma janela de teste X11. Não acessa a tela, os campos nem as credenciais do usuário.
