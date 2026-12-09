# Validação do MVP de jogos

## Avisos de bônus e imagem das notificações — issue #26 — 9 de dezembro de 2026

**Implementação:** Twitch e Kick deixam `notifyBonus` desligado mesmo quando uma instalação existente ainda salva essa preferência como ligada. O controle IPC também não consegue reativá-la. As notificações de canal que continuarem ativas não definem a imagem do Idleterino.

**Validação técnica:** `node --check` passou nos módulos Twitch e Kick; `npm run package:windows -- --preview=channel-notifications-20261209` compilou e gerou o pacote Windows. O atalho do Menu Iniciar aponta para `release/channel-notifications-20261209/Idle Francis-win32-x64/IdleFrancis.exe`; o pacote anterior foi preservado. Nenhum dado de usuário foi alterado.

**Confirmação de uso real:** pendente. Depois de abrir o pacote atualizado, observar uma recompensa de canal tornar-se resgatável e confirmar que nenhum aviso de bônus aparece. Os avisos restantes ainda precisam de conferência visual para confirmar que não exibem a imagem do Idleterino.

## Automação nativa — resgate diário do Passe grátis — issue #19 — 8 de dezembro de 2026

**Implementação:** o Idle Francis agenda a execução diária para 16h30 de Brasília (`America/Sao_Paulo`), inclusive no Ubuntu que está configurado em UTC. Não há botão nem preferência por conta: todas as contas PokéIdle são incluídas automaticamente. No computador ativo, a automação usa a interface normal do jogo e clica somente em `#ps-resgatar` quando o botão está disponível e não é VIP. Ela não usa endpoints, não compra, não gasta gemas e deixa intacta uma janela de outro painel aberta pela pessoa. Se abrir o Passe na conta que está em exibição, mantém o painel aberto para que o primeiro teste possa ser observado. Um marcador local por sessão impede nova tentativa no mesmo dia.

**Limite operacional:** a tentativa ocorre nas sessões PokéIdle que já estão abertas e carregadas no computador ativo; a automação não abre contas paradas nem inicia sessões em outro computador. Uma tentativa técnica não comprova autenticação nem o crédito do prêmio.

**Validação técnica:** `npm run typecheck`, `node --check src/renderer/renderer.js` e `git diff --check` passaram. O pacote Windows `release/pass-claim-20261208/Idle Francis-win32-x64` foi gerado; os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. O app não estava aberto durante a troca, e os dados locais ficam fora do pacote.

No Ubuntu, a release `/home/jonfrancis/idle-francis/releases/pass-claim-20261208` foi implantada. Passaram 44/44 testes, typecheck, os três cenários de carregamento e três de encerramento do Electron. O serviço ficou ativo e habilitado, `/health` retornou `ready` e `check-panel.py` passou. A sessão ativa está no Ubuntu, cujo sistema usa UTC; o agendador converte explicitamente para 16h30 de Brasília.

**Uso real confirmado:** em 8 de dezembro, o proprietário confirmou que o Passe foi resgatado nas quatro contas. Isso confirma o crédito real; não altera o limite operacional de atuar somente nas sessões já abertas no computador ativo.

## Automação nativa — Hunt de melhor XP — issue #19 — 8 de dezembro de 2026

**Implementação:** cada conta PokéIdle começa com a troca automática ligada. O controle individual é um checkbox compacto, sem texto, ao lado do botão `/hunt` da Barra Hunt dentro da página do jogo; ele não ocupa uma linha no cartão da conta. A preferência é salva por conta. A automação usa o cálculo atualizado da extensão com a ordem **XP do Pokémon**, limitada às Hunts liberadas para o nível atual. Quando a Hunt atual não é a melhor, seleciona a região e a Hunt pela interface normal do mapa/lista. Age em cada sessão já aberta, com os dados da própria conta; exige que a Barra Hunt esteja ativa no grupo. Se outro modal estiver aberto, aguarda. Não troca durante atividades especiais nem enquanto o controle oficial de saída do combate estiver bloqueado. Também respeita o bloqueio de troca de Hunt comunicado pelo jogo. Só encerra a tentativa quando a conta confirma a Hunt de destino; se o jogo rejeitar a seleção e o mapa continuar aberto, tenta novamente até seis vezes e então fecha o mapa e reavalia depois.

**Validação técnica:** `npm run typecheck`, `node --check src/renderer/renderer.js`, `git diff --check` e a compilação sintática dos scripts injetados passaram. O pacote Windows `release/hunt-xp-toggle-20261208/Idle Francis-win32-x64` foi gerado, e os atalhos da Área de Trabalho e do Menu Iniciar foram atualizados; o processo Windows estava fechado e os dados locais ficam fora do pacote. No Ubuntu, `/home/jonfrancis/idle-francis/releases/hunt-xp-toggle-20261208` passou por 44/44 testes, typecheck, três cenários de carregamento e três de encerramento do Electron. `idle-francis.service` está ativo e habilitado, `/health` retorna `ready`, `check-panel.py` passou e `current` aponta para essa release.

**Correção visual — 8 de dezembro:** a moldura dourada da Barra Hunt e o checkbox nativo ainda visível estavam formando dois quadrados sobrepostos. O input agora fica visualmente oculto e o `✓` é desenhado dentro de um único quadrado da Barra Hunt. O pacote Windows `release/hunt-xp-toggle-fix-20261208/Idle Francis-win32-x64` foi gerado; os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. No Ubuntu, `/home/jonfrancis/idle-francis/releases/hunt-xp-toggle-fix-20261208` passou novamente por 44/44 testes, typecheck, três cenários de carregamento e três de encerramento do Electron. O serviço ficou ativo e habilitado, `/health` respondeu `ready`, `check-panel.py` passou após o deploy e `current` aponta para essa release. Uma conferência visual da sessão JotaGames mostrou um único quadrado com `✓` ao lado de `/hunt`; naquela conferência, não cliquei no controle para preservar a preferência. Em 9 de dezembro, o proprietário confirmou que validou a automação e que está tudo certo; não informou a conta nem os passos do teste.

**Correção da troca parada no mapa — 8 de dezembro:** a falha acontecia porque a seleção por linha podia ser recusada durante o intervalo de troca do jogo. O código tratava o clique na linha como se tivesse sido aceito, deixava de acompanhar o mapa e nunca confirmava que a Hunt mudou. Agora a automação aguarda o prazo `trocaLivreEm` quando conhecido, mantém o mapa sob seu controle e repete seleções recusadas; encerra após seis tentativas e aguarda antes de reavaliar. Um teste com relógio e DOM simulados reproduz a rejeição da primeira seleção com o mapa ainda aberto e confirma uma segunda tentativa que troca para a Hunt recomendada. Outro teste confirma que o mapa não abre antes do prazo de troca.

**Validação técnica da correção:** `npm test` passou (46/46), `npm run typecheck` passou e o pacote Windows `release/hunt-xp-retry-20261208/Idle Francis-win32-x64` foi gerado. O atalho da Área de Trabalho aponta para ele; sessões que já estavam abertas continuam executando o pacote anterior até o próximo fechamento e abertura normal. No Ubuntu, `/home/jonfrancis/idle-francis/releases/hunt-xp-retry-20261208` passou 46/46 testes, typecheck, três cenários de carregamento e três de encerramento do Electron. O serviço está ativo e habilitado, `/health` respondeu `ready`, o caminho `current` aponta para a release e `check-panel.py` passou depois do deploy.

**Validação de uso real confirmada — 9 de dezembro:** o proprietário informou que já validou a troca de Hunt e que está tudo certo. Não especificou a conta nem os passos do teste; este registro se limita à confirmação recebida.

## Extensões por grupo — issue #12 — ação do Cockpit Rotom em 8 de dezembro de 2026

**Implementação:** o botão **Configurações** reúne opções gerais, computador ativo, inicialização e extensões. A extensão é configurada por grupo e carregada nas sessões persistentes isoladas de cada conta. Os grupos PokéIdle existentes e novos vêm com duas extensões da Chrome Web Store pré-selecionadas: [/hunt for PokeIdle](https://chromewebstore.google.com/detail/hunt-for-pokeidle/mhnplloljgchpfpcpbhmcokmnefodjnh) e [Rotom Sniper](https://chromewebstore.google.com/detail/rotom-sniper-assistente-p/olccbpdjdkbfgondiiaicmlifhbcggmk). Um único botão **Rotom Sniper** na barra de contas abre o Cockpit para a conta em foco, usando a sessão isolada dela. A lista de contas se ajusta em linhas, sem rolagem horizontal, e não exibe mais o seletor individual de modo PokéIdle; o botão de economia global permanece. A página de /hunt identifica o complemento como feito por fãs, não oficial. Pacotes da loja são baixados do serviço HTTPS da Google, têm o ID conferido e ficam no armazenamento local da instalação. Grupos de outros jogos não recebem esses dois complementos.

**Formatos por plataforma:**

| Formato | Windows | Ubuntu |
| --- | --- | --- |
| Pasta descompactada | Importável pela seleção de pasta; mantida localmente | Suportado pelo mesmo importador quando a pasta estiver acessível ao usuário da instalação |
| ZIP | Importável e extraído para o perfil do Idle Francis | Suportado pelo extrator incluído na release Linux; o ZIP precisa estar disponível no computador Ubuntu |
| CRX | Importável após validação do cabeçalho e da chave pública/ID | Suportado pelo mesmo validador; o arquivo precisa estar disponível no computador Ubuntu |

Lista, arquivos, armazenamento e permissões continuam locais por instalação e isolados por conta. Instalar no Windows não copia o complemento para Ubuntu, nem transfere autenticação. Em Ubuntu headless, a pessoa precisa disponibilizar o pacote no host; o painel remoto não copia arquivos de extensão.

**Compatibilidade conhecida:** Electron implementa apenas parte das APIs do Chrome. A ação da barra do Chrome do Rotom usa `chrome.windows` para abrir o Cockpit, então o Idle Francis oferece esse controle na conta em vez de uma barra de extensões. O Rotom também declara `storage`, `tabs` e um service worker de Manifest V3; o suporte parcial a `tabs` e a falta de suporte a service workers de fundo continuam como limitações conhecidas ([documentação do Electron](https://www.electronjs.org/docs/latest/api/extensions/)). Falhas de carregamento ficam visíveis e não impedem a sessão do jogo de abrir. Os pacotes CWS foram selecionados pelo proprietário; isso não significa que o autor do jogo os publique ou endosse.

**Validação técnica — 8 de dezembro de 2026:** `npm test` passou com 44/44 testes, `npm run typecheck` e build passaram localmente e na release Ubuntu preparada. `test:game-load` passou nos três cenários e `test:game-shutdown` nos três cenários no X virtual. A correção de ZIP DEFLATE com `/usr/bin/unzip` continua coberta pelo teste de regressão. A build Windows `release/rotom-cockpit-20261208/Idle Francis-win32-x64` foi gerada, e os atalhos da Área de Trabalho e do Menu Iniciar apontam para ela. O processo Windows que já estava aberto continua usando a build anterior; ele precisa ser fechado normalmente e reaberto para mostrar o novo botão.

A release Ubuntu `/home/jonfrancis/idle-francis/releases/rotom-cockpit-20261208` foi implantada pelo fluxo documentado depois que o painel ficou desconectado. `idle-francis.service` está ativo e habilitado, `/health` respondeu `ready`, `current` aponta para a nova release, e `check-panel.py` passou antes e depois do deploy.

**Smoke test do Cockpit:** em um perfil temporário Electron, o pacote Rotom v1.5.10 abriu `cockpit.html`; `chrome.tabs.query` também encontrou outra página de teste na mesma sessão. Isso valida a abertura da interface e o compartilhamento da sessão entre páginas, mas não a interação com uma página real do PokéIdle.

**Confirmação do proprietário — 8 de dezembro de 2026:** depois da atualização e do uso do Rotom, o proprietário confirmou: “tudo certo e confirmado”. A issue #12 foi concluída com essa confirmação. Não foram registrados número de contas ou duração do teste.

### Ajustes da faixa de contas — 8 de dezembro de 2026

A barra agora mostra um único botão **Rotom Sniper**, que abre o Cockpit para a sessão PokéIdle em foco. O seletor manual Ultra/Economia/Otimizado/Cena saiu dos cartões; a economia global continua no topo. Os cartões se ajustam em linhas, sem rolagem horizontal.

`npm test` passou com 44/44 testes, `npm run typecheck`, `npm run build` e `npm run package:windows -- --preview=rotom-toolbar-20261208` passaram. Os atalhos da Área de Trabalho e do Menu Iniciar apontam para `release/rotom-toolbar-20261208/Idle Francis-win32-x64`. Na verificação final não havia processo Idle Francis aberto; a próxima abertura carrega essa versão.

A release Ubuntu `/home/jonfrancis/idle-francis/releases/rotom-toolbar-20261208` foi implantada pelo fluxo documentado depois que o visualizador desconectou. Na release, `npm test` passou (44/44), o typecheck passou, e os três cenários `test:game-load` e os três `test:game-shutdown` passaram no X virtual. O serviço está ativo e habilitado, `/health` respondeu `ready`, `current` aponta para essa release, e `check-panel.py` passou antes e depois do deploy.

## Controle do computador ativo — issue #20 — implantado e exercitado em 7 de dezembro de 2026

O serviço existente do Ubuntu mantém a autoridade única em `host-control.json`; Windows e painel privado consultam e atualizam o mesmo estado pelo Tailscale HTTPS. A troca passa por `stopping` e `starting`, e o destino só inicia depois da confirmação de parada da origem. Falta de conexão bloqueia novos inícios; se o destino estiver offline, a troca fica pendente. Uma troca explícita inicia todas as contas do destino, sem alterar a preferência aplicada em uma inicialização normal.

Grupos, logins, cookies e dados de jogo continuam locais em cada computador. O Windows também usa cofre cifrado local do Grand Line. As instalações Windows atuais e novas iniciam ocultas no login por padrão; a configuração antiga é migrada uma vez e pode ser desligada pelo usuário.

**Validação técnica local:** `npm test` passou (42/42), `npm run typecheck`, `node --check src/renderer/renderer.js`, `node --check src/panel/panel.js` e `git diff --check` passaram. `npm run package:windows -- --preview=host-control-20261207` gerou `release/host-control-20261207/Idle Francis-win32-x64`. O atalho da Área de Trabalho e a entrada de login do Windows apontam para esse pacote com `--background`.

**Deploy Ubuntu:** `/home/jonfrancis/idle-francis/releases/host-control-20261207-01` foi aplicada pelo `scripts/ubuntu/deploy-release.sh`. O script passou os 42 testes, typecheck, três cenários `test:game-load` e três `test:game-shutdown`; o serviço permaneceu ativo e habilitado, `/health` retornou `ready` e `scripts/ubuntu/check-panel.py` passou, incluindo HTTPS privado, navegação entre origens, WebSocket/VNC e retorno ao segundo plano. O deploy encerrou com `Deployment healthy`.

**Troca real de ida e volta:** antes da troca, o painel mostrava Ubuntu ativo e 6/6 sessões locais `running`. No perfil Windows instalado havia apenas `Conta Teste`, em `https://example.com/`, sem contas PokéIdle. A interface Windows solicitou Ubuntu → Windows; o painel confirmou `activeHost=windows`, as seis sessões Ubuntu paradas e sem falhas, e o app Windows exibiu a conta de teste. A volta Windows → Ubuntu foi solicitada pela mesma rota autenticada de controle do painel. Depois, o serviço confirmou `activeHost=ubuntu`, 6/6 sessões `running`, zero falhas e nenhum visualizador; a interface Windows atualizada mostrou Ubuntu ativo e `Conta Teste` parada. A execução foi uma troca real do protocolo, mas não usou credenciais Windows de jogos.

**Limite da evidência técnica:** a página de exemplo aberta não confirmou autenticação ou progresso do jogo. Em 7 de dezembro, depois da implantação, o proprietário confirmou que validou o funcionamento e que estava tudo certo, incluindo o comportamento após a restauração. A issue #20 foi encerrada com essa confirmação; ela não foi inferida do estado `running`.

## Modos econômicos por jogo — issue #21 — ajuste implantado em 8 de dezembro de 2026

**PokéIdle — falha reproduzida e corrigida:** a interface esconde a view selecionada quando um diálogo está aberto ou a área do jogo sai da tela. `GameSessionManager` ainda a considerava visível nesse estado, então não habilitava throttling nem aplicava o modo por conta. O teste direcionado em `test/game-session-manager.test.ts` falhou antes da correção (`throttled` permaneceu `false`) e passou depois: a conta oculta recebe o modo configurado e continua aberta; ao voltar à tela, o modo permanece definido.

O bundle público atual do PokéIdle ainda usa `cfg-otimizado`, `cfg-economia` e `cfg-ultra`, portanto o mapeamento dessas flags foi mantido. Elas continuam restritas ao PokéIdle e às contas sob economia em segundo plano. [Jogo oficial](https://pokeidle.io/app) · [bundle atual](https://pokeidle.io/app.js?v=1.528.12).

**Grand Line IdleVerse:** a economia genérica do navegador é aplicada às sessões ocultas. A página oficial confirma que a tripulação continua caçando offline e informa que jogar online rende mais, mas as fontes públicas consultadas não documentam um ajuste próprio de economia. Nenhuma preferência interna do jogo é alterada pelo app. [Fonte oficial](https://grandline.idleverse.online/).

**Validação técnica e deploy:** os 43 testes, typecheck e `npm run test:pokeidle-focus` passaram. A release Ubuntu `/home/jonfrancis/idle-francis/releases/issue21-economy-20261208` passou também os três cenários `test:game-load`, os três `test:game-shutdown`, health `/health` e `scripts/ubuntu/check-panel.py`. Depois do deploy, a API privada confirmou Ubuntu ativo, visualização fechada, três grupos e 6/6 páginas em `running`. Isso confirma restauração das páginas, não login nem progresso. O pacote Windows `release/economy-occlusion-20261208/Idle Francis-win32-x64` passou a checagem de foco do `app.asar`; o atalho da Área de Trabalho aponta para ele. A instância Windows já aberta permaneceu intacta e só receberá o código após a próxima abertura completa.

**Valor Idle:** adiado pelo proprietário porque o jogo está offline. Não foi alterado nem validado nesta etapa.

**Próximo passo:** confirmar o comportamento econômico com uma conta PokéIdle real após reabrir o Idle Francis no Windows; retomar a configuração do Valor Idle quando o jogo voltar. A issue #21 permanece aberta para essas validações.

## Validação geral — issue #11 — concluída em 7 de dezembro de 2026

O proprietário confirmou que validou todos os critérios da validação geral em Windows e Ubuntu e considera o MVP aprovado. A confirmação cobre a validação integrada descrita na issue #11; os registros técnicos e de uso real por componente permanecem nas seções abaixo. Não foram fornecidos números adicionais nesta confirmação. Se surgir algum bug durante o uso, ele será acompanhado como uma tarefa posterior e não impede o início de uso do MVP.

## Reboot completo do Ubuntu — issue #9 — concluído em 7 de dezembro de 2026

**Validação técnica do boot:** após o reboot feito pelo proprietário, a checagem por SSH encontrou `idle-francis.service` ativo e habilitado, `idle-francis-keyring-unlock.service` ativo e o endpoint local `/health` em `ready`. O painel foi aberto pelo proprietário.

**Uso real confirmado pelo proprietário:** todas as sessões PokéIdle voltaram como estavam antes do reboot. A conta Grand Line continuou autenticada, sem exigir novo login, mas abriu na tela anterior à entrada no jogo. O proprietário clicou manualmente em **Jogar** para entrar.

**Limite de escopo:** a inicialização do Ubuntu, o serviço e a restauração das sessões foram confirmados e a #9 está concluída. Clicar automaticamente em **Jogar** é uma ação dentro do Grand Line, separada da restauração da sessão. A solicitação ficou registrada na #19 para estudar as regras e a autorização aplicável e exigir ativação explícita por conta antes de qualquer implementação. Os termos oficiais proíbem automação externa não autorizada.

## Twitch e Kick — issues #7 e #8 — mínimo aceito para o MVP em 7 de dezembro de 2026

**Decisão de produto:** o proprietário aprovou reproduzir a experiência atual do Idleterino em suas contas pessoais e aceitou o risco de sanções das plataformas. A decisão não constitui autorização da Twitch ou Kick.

**Implementação local:** os módulos Twitch e Kick do Idleterino foram incorporados a partir do commit `885fe7631d175d0ac1f22ada7cbe8995329e205c`, com a licença MIT preservada. O Idle Francis inicializa até quatro contas por plataforma, cada uma com configuração e partição de sessão próprias, e oferece uma janela de controle para login, canais, favoritos, lives simultâneas, qualidade baixa, rodízio, alvos e resgates automáticos. Os dados continuam locais por computador. O plano e a origem dos módulos estão em [TWITCH_KICK_IMPLEMENTATION.md](TWITCH_KICK_IMPLEMENTATION.md).

**Validação técnica local:** `npm run typecheck`, `npm run build` e `npm test` passaram (33 testes existentes). A sintaxe dos módulos e da nova interface passou em `node --check`; `git diff --check` passou. `npm run package:windows -- --preview=channels-preview` gerou o pacote. O executável do pacote foi iniciado com perfil temporário e janela oculta; continuou ativo após oito segundos e criou `twitch.json` e `kick.json` nesse perfil, mostrando que ambos os módulos carregaram. Esse ensaio não usou logins ou dados reais e não verificou a interface visual, crédito de pontos ou reprodução de lives.

**Quatro contas e pacote Windows:** um segundo perfil temporário, com quatro contas por plataforma e acompanhamento desligado, iniciou o pacote sem sair e criou oito arquivos de configuração separados (`twitch.json`, `twitch-2.json` até `twitch-4.json`, e os equivalentes Kick). O atalho **Idle Francis** da Área de Trabalho do Windows foi atualizado e verificado apontando para `release/channels-preview/Idle Francis-win32-x64/IdleFrancis.exe`. Nenhuma sessão ou login do perfil Windows em uso foi acessado nesse ensaio.

**Interface com dados fictícios:** `npx electron scripts/check-channels-ui.cjs` passou. A janela oculta carregou a tela de canais, exibiu estado, controles e um canal fictício e alternou de Twitch para Kick. O ensaio não abriu páginas das plataformas nem utilizou contas reais.

**Implantação Ubuntu — 7 de dezembro:** `channels-20261207-01` foi implantada pelo `scripts/ubuntu/deploy-release.sh` depois de `npm ci --ignore-scripts` e instalação do Electron da release. O script passou os 33 testes, typecheck, os três cenários reais de carregamento e os três de encerramento, trocou a release e confirmou health. Depois, `idle-francis.service` estava ativo e habilitado, `/health` retornou `ready`, e os arquivos locais `twitch.json` e `kick.json` existiam. Pelo HTTPS privado do painel, as sete sessões de jogos estavam `running` e a visualização estava fechada. Esses estados não confirmam login, reprodução de lives, pontos ou progresso dos jogos.

**Validação real em Windows — 7 de dezembro:** nos prints enviados pelo proprietário após a janela de 30 minutos, as contas da Twitch e da Kick apareciam conectadas e o painel indicava duas lives acompanhadas por plataforma. Na Twitch, os 17 saldos passaram de 197.622 para 198.118 (**+496 pontos**): Guaxilol1 +220 e FaturetoSL +276. Na Kick, 12 dos 17 canais aparecem nos prints; Biscoitao e dersin2k ganharam +70 cada, e o subtotal observado passou de 9.170 para 9.310 (**+140**). Os cinco canais Kick sem saldo final nos prints são clovaobengalalol, AxT, Yulla, FaturetoSL e cogu. O horário exato da captura final não aparece nas imagens. A comparação completa por canal e a leitura do código de prioridade estão em [TWITCH_KICK_GAINS_2026-12-07.md](TWITCH_KICK_GAINS_2026-12-07.md). Os prints confirmam login exibido e crédito de pontos durante o uso; não demonstram o instante simultâneo de cada crédito nem confirmam o limite máximo de lives.

**Aceite do proprietário — 7 de dezembro:** o proprietário confirmou que o mínimo necessário de Twitch e Kick está atendido. A amostra real do Windows registrou +496 na Twitch (17 canais) e +140 na Kick nos 12 canais visíveis. Os cinco saldos Kick sem leitura final continuam desconhecidos; o proprietário aceitou essa lacuna para o mínimo atual e confirmou que não há observação semanal pendente para fechar o MVP. As issues #7/#8 estão concluídas e não exigem acompanhamento adicional para o aceite atual.

### Login Twitch recusado no Ubuntu — issue #25

**Evidência recebida:** a captura enviada pelo proprietário em 9 de dezembro mostra a tela **Iniciar sessão na Twitch** com o aviso **“O teu navegador não é suportado atualmente. Usa um navegador recomendado ou sabe mais aqui.”** O proprietário esclareceu que o problema acontece somente no Ubuntu.

**Diagnóstico controlado — 9 de dezembro:** após o envio do login no Ubuntu, a captura temporária registrou somente que houve um `POST` para `passport.twitch.tv`, o status HTTP **400** e o código numérico **5025**. O detector local confirmou que o aviso de navegador não suportado apareceu em seguida. A captura não guardou caminho da URL, usuário, senha, cookies, cabeçalhos ou conteúdo de resposta. Naquela tentativa diagnóstica, o login ainda não foi concluído.

**Interpretação:** o código público da Twitch já remove o identificador Electron do User-Agent e usa a identificação Chrome do Chromium embutido; isso não evitou o código 5025. A lista oficial de navegadores desktop suportados não inclui Electron. Um relato no [fórum de desenvolvedores da Twitch](https://discuss.dev.twitch.com/t/user-login-flow-https-passport-twitch-tv-integrity-400-with-erc-2025/41026) associa esse código a `integrity failed`; como a captura local não guardou o caminho nem o corpo, não foi possível afirmar qual etapa interna da Twitch respondeu.

**Implementação técnica — 9 de dezembro:** o app `Idle Francis` foi registrado na Twitch sem criar Client Secret. No Linux, o botão de login agora usa o fluxo oficial Device Code no navegador do sistema; o caminho de login do Windows continua igual. O app não solicita escopos de chat, e-mail ou canais. O refresh token fica criptografado pelo GNOME Secret Service, em arquivo privado por conta. O ID público foi configurado em `panel.env` (modo 600) no Ubuntu.

**Implantação — 9 de dezembro:** a release `/home/jonfrancis/idle-francis/releases/twitch-device-login-20261209-01` foi aplicada pelo `scripts/ubuntu/deploy-release.sh`. O script passou 49 testes, typecheck, três cenários de carga e três de encerramento do Electron. `idle-francis.service` ficou ativo e habilitado, `/health` retornou `ready`, o Client ID está no ambiente do processo e o serviço do keyring está ativo. Uma chamada de Device Code à Twitch respondeu HTTP 200; a primeira consulta do token respondeu HTTP 400 `authorization_pending`, como esperado antes de uma autorização. Essa verificação confirma a aceitação do fluxo, não autentica a conta.

**Validação de uso real — 9 de dezembro:** o proprietário concluiu o login pelo código de dispositivo. A conta não apareceu até atualizar a visualização remota; depois da atualização, o proprietário confirmou que ela apareceu conectada no app. Isso confirma que o aviso de navegador incompatível foi contornado e o login real funciona no Ubuntu. Nenhuma senha ou código foi solicitado no chat.

**Resultado e limite:** os critérios da issue #25 para o login foram atendidos, e a issue foi concluída. Esta confirmação cobre a autenticação visível; crédito de pontos, consultas GraphQL privadas e demais recursos Twitch não foram medidos nesta validação.

**Substituído pelo login em navegador — issue #28 — 9 de dezembro:** o fluxo Device Code e sua interface de endereço/código foram substituídos pela sessão web local descrita na issue #29. A antiga validação de mostrar/cancelar um código não se aplica mais; a issue #28 foi encerrada como substituída.

### Conta Twitch sem dados de canais — HTTP 401 — issue #29

**Sintoma relatado:** a conta 1 aparece como “Conectado como conta”, mas todas as linhas de canais mostram HTTP 401, inclusive canais que estão ao vivo.

**Reprodução controlada no Ubuntu:** uma captura temporária sem tokens, cookies, nomes de usuário ou cabeçalhos confirmou `/oauth2/validate` HTTP 200 e Helix `/helix/users` HTTP 200; a consulta GraphQL `currentUser` retornou HTTP 401 com `Authorization: OAuth`, tanto com o Client ID registrado do app quanto com o Client ID web antigo. `Bearer` com o Client ID web retornou HTTP 200, mas sem `currentUser` ou saldo privado; a consulta pública sem autenticação funcionou apenas com o Client ID web.

**Diagnóstico:** o Device Code autoriza o User Access Token para as APIs oficiais, mas esse token não autentica o GraphQL privado usado para os canais e pontos. Trocar somente o Client ID ou o formato do cabeçalho não corrige. A autenticação mostrada pela UI não confirma a consulta de canais.

**Tentativa real do Firefox — 9 de dezembro:** a release `twitch-firefox-login-20261209-01` abriu o Firefox no painel remoto, mas a Twitch mostrou novamente “O teu navegador não é suportado atualmente” depois que o proprietário enviou o login. A captura confirma que o Firefox/Linux foi rejeitado; não confirma qual regra interna da Twitch causou a rejeição. O proprietário não digitou senha ou código durante estas tentativas.

**Correção implantada:** o login no Ubuntu abre o Chrome oficial em uma janela visível e perfil temporário separado por conta. O app consulta somente `auth-token` e `unique_id` pelo pipe privado do próprio Chrome, sem abrir porta de depuração, e remove o perfil temporário ao terminar. O sandbox do Chrome permanece habilitado. O pacote oficial `google-chrome-stable` 159.0.8154.58-1 foi instalado; o auxiliar `/opt/google/chrome/chrome-sandbox` pertence a root e está no modo 4755.

**Validação técnica e implantação — 9 de dezembro:** `node --check` passou nos dois arquivos alterados, `npm test` passou (49/49), `npm run typecheck` passou e `git diff --check` não encontrou problemas. A release `/home/jonfrancis/idle-francis/releases/twitch-chrome-login-9976c95` passou o deploy: 49 testes, typecheck, três cenários de carga e três de encerramento do Electron. `idle-francis.service` está ativo e habilitado, `/health` retorna `ready`, e `current` aponta para essa release.

**Validação de uso real pendente:** no painel Ubuntu, o proprietário precisa abrir **Twitch e Kick**, selecionar Twitch e a conta 1, clicar em **Entrar** e completar o login na janela oficial do Chrome. A senha e qualquer código devem ser digitados somente na Twitch. O aceite final exige que o nome correto apareça e os canais carreguem sem HTTP 401. O cadastro de desenvolvedor existente permanece intacto; esta rota de sessão web não exige que o proprietário crie um cadastro por conta. A API oficial Helix de Channel Points documenta recompensas e resgates de broadcasters, mas não o saldo do espectador. Se a sessão web não autenticar a consulta, a alternativa suportada é limitar Helix a dados públicos. Não usar Client IDs de terceiros. A issue #29 continua aberta até a validação real.

### Atualização da lista de canais

Os módulos da Twitch e da Kick consultam a lista de parceiros no início e a cada seis horas. A sincronização agora acompanha entradas e saídas, preserva canais adicionados manualmente e respeita canais removidos pelo usuário. Os canais oficiais de recompensas do PokéIdle continuam sendo reconciliados com a lista que o próprio jogo fornece durante a sessão. Uma revisão semanal foi agendada para segunda-feira às 9h (horário de Brasília), para conferir mudanças nas fontes públicas e registrar atualizações relevantes. O build e o pacote Windows separado `release/weekly-channel-list/Idle Francis-win32-x64` foram gerados com sucesso. O aplicativo que já estava aberto não foi substituído e essa alteração ainda não foi validada com contas reais; ela é adicional ao mínimo aceito em #7/#8 e não reabre essas issues nem bloqueia o MVP.

## T4 — Integração do PokéIdle (#5)

**Implementação:** modos Cena, Otimizado, Economia e Ultra são configuráveis por conta; cada conta usa armazenamento próprio; o app limita quatro contas locais entre grupos e lembra que os limites publicados também incluem contas e dispositivos externos. O estado mostrado é o da sessão/página, não uma confirmação automática de login ou progresso.

**Validação técnica já registrada:** `npm run test:account-storage` passou no Windows e no Ubuntu com contas fictícias, verificando isolamento e persistência. `npm run test:pokeidle-focus` passou no código atual e no pacote Windows atualizado. Os detalhes estão nas seções de isolamento e do pacote Windows abaixo; esses comandos não foram executados novamente nesta atualização.

**Uso real confirmado:** no Ubuntu, alternar entre duas contas manteve Ultra Economia sem recarga visível, e o painel continuou mostrando 7/7 sessões abertas. O proprietário confirmou o resultado do pacote Windows e que o progresso continuou durante a observação noturna.

**Resultado e pendências:** os critérios da integração foram atendidos. O limite de contas é imposto por instalação e não consegue somar automaticamente os usos no outro computador ou fora do Idle Francis; a interface informa essa limitação. A próxima issue aprovada na sequência é T5, Grand Line IdleVerse (#6).

## Consulta móvel do Ubuntu — issue #15 — 6 de dezembro de 2026

**Formato escolhido pelo proprietário:** C, “atenção primeiro”. O painel lista sessões paradas ou com falha no início, separa estados em transição e mostra as páginas abertas depois. Cada linha identifica conta e grupo. Uma nota explica que página aberta não confirma login nem progresso.

**Implementação:** o painel mantém atualização automática a cada cinco segundos, mostra o horário da última atualização e mantém a conexão privada do Tailscale existente. Em largura de celular, esconde o botão de abrir o controle remoto para deixar a consulta de estado como fluxo principal. O Chrome Android recebe um manifesto instalável com nome, abertura em janela independente e ícones PNG 192×192 e 512×512; a identidade Tailscale continua obrigatória.

**Validação técnica:** em 6 de dezembro, o deploy `mobile-install-20261206-05` passou por `npm test` (30 testes), typecheck e cenários Electron de carregamento e encerramento; os builds correspondentes também passaram. `check-panel.py` verificou pelo HTTPS privado a navegação inicial, o manifesto, os dois ícones e o WebSocket/VNC, além do retorno ao modo econômico. O serviço ficou ativo/habilitado e `/health` retornou `ready`.

**Confirmação de uso real:** o proprietário abriu o painel no Chrome Android, instalou o atalho na tela inicial, confirmou que o ícone abre o painel e aprovou o resultado. A configuração Tailscale do celular estava correta; o bloqueio vinha da regra que recusava a navegação inicial vinda do link em outro app. Foi permitido apenas `GET /` como documento principal, mantendo a identidade exigida e os bloqueios para chamadas cross-site e iframes. Página aberta continua sem comprovar login ou progresso.

## Painel remoto do Ubuntu — issue #10 — checagem de 7 de dezembro de 2026

**Acesso privado e serviço:** do Windows, o endpoint HTTPS privado do painel respondeu; o status mostrou três grupos, 7/7 sessões `running` e nenhuma `failed`. No Ubuntu, `idle-francis.service` estava ativo e habilitado, e `/health` retornou `ready`. O Tailscale Serve indicou o painel como `tailnet only`, encaminhado para `127.0.0.1:43178`; o backend rejeitou `/api/status` sem identidade (`403`). Os listeners do painel, VNC e noVNC ficaram restritos a loopback (`127.0.0.1`; VNC também em `::1`).

**Roteiro interativo:** depois que as visualizações foram fechadas, `python3 ~/idle-francis/current/scripts/ubuntu/check-panel.py` passou. O roteiro validou HTTPS privado, navegação inicial, manifesto, ícones PNG, handshake WebSocket, saudação VNC e retorno automático ao segundo plano após a desconexão. A primeira tentativa parou na precondição porque ainda havia uma visualização ativa; não abriu o canal VNC. A tentativa aprovada não enviou teclado nem mouse e não alterou conta ou configuração.

**Confirmação de uso real:** o proprietário confirmou que o texto `aAAaa!@` apareceu corretamente no campo de nome do grupo pela visualização remota; o diálogo foi cancelado sem salvar grupo. As validações reais anteriores em #5/#6 também registram alternância entre contas PokéIdle e uso do painel para inspecionar contas Grand Line. O teste de teclado não acessou jogos, credenciais ou progresso.

**Resultado:** #10 concluída. Status, acesso privado, abertura/alternância pela interface remota e entrada real pelo teclado foram confirmados. Encerrar sessões individuais permanece fora do escopo aprovado. Twitch/Kick (#7/#8) e validação geral (#11) foram aceitas pelo proprietário. O reboot completo (#9) foi concluído depois desta validação; a entrada automática no Grand Line ficou separada para avaliação na #19. O painel e o estado `running` não comprovam autenticação ou progresso dos jogos.

## T5 — Integração do Grand Line IdleVerse (#6) — 6 de dezembro de 2026

**Reentrada:** depois da inicialização recente do serviço, a conta selecionada abriu a página inicial pública do Grand Line, sem autenticação. O proprietário fez o login pelo fluxo normal do jogo; nenhuma senha ou código foi lido ou registrado. A perda de autenticação ao recriar a sessão após reiniciar o aplicativo continua separada na issue #17.

**Reprodução após reinício do serviço — 6 de dezembro de 2026:** reiniciei somente `idle-francis.service`, sem reiniciar o Ubuntu. O serviço voltou ativo e habilitado, e `/health` retornou `ready`. O painel recuperou 7/7 páginas abertas e nenhuma sessão parada ou com falha. Ao abrir a visualização remota, a página selecionada do Grand Line mostrou a tela pública com **JOGAR AGORA** e **CRIAR CONTA GRÁTIS**, sem a conta autenticada. Isso reproduz a perda de login descrita na #17: a página é restaurada, mas a autenticação não. Não li nem digitei credenciais durante esta reprodução.

**Uso real no Ubuntu:** o painel mostrava as duas contas Grand Line abertas, economia global ligada, 7/7 páginas abertas e nenhuma sessão parada ou com falha. A tela do jogo confirmou uma conta autenticada no nível 96. Fechei a visualização remota para devolver as sessões ao segundo plano e à economia genérica. Após cerca de um minuto, o painel ainda mostrava 7/7 páginas e zero falhas; ao reabrir a visualização, a mesma conta continuava autenticada. O indicador `Abates/h` mudou de 646 para 647, mas é uma taxa, não um total acumulado; esta amostra curta não serve sozinha como prova de progresso acumulado. Fechei a visualização novamente ao terminar.

**Resultado e limites:** a amostra confirma login real mantido enquanto a visualização do aplicativo fica fechada, com os outros grupos ainda abertos. Ela durou cerca de um minuto e não demonstra progresso acumulado por si só. A confirmação de progresso durante a noite feita pelo proprietário em 4–5 de dezembro permanece registrada na seção de observação noturna acima. Havia exatamente duas contas Grand Line configuradas nesta instalação, sem cadastrar conta nova. Os termos publicados limitam o uso a duas contas por pessoa e por IP e proíbem automação externa não autorizada ([regras consultadas](research/grand-line-idleverse.md)); a instalação aplica o limite local, e o uso externo continua sob contagem manual do proprietário. Não foi automatizada nenhuma ação do jogo nem aplicado modo específico: a economia do Idle Francis foi genérica.

**Próximo passo:** #6 concluída. A recuperação da autenticação após reinício foi concluída separadamente na #17. Twitch/Kick (#7/#8) e painel (#10) estão aceitos; a próxima etapa é a validação geral #11, seguida do reboot completo #9.

### Segundo plano e bandeja do Windows — implementação técnica de 4 de dezembro de 2026

O Windows minimiza a janela normalmente e coloca as sessões em segundo plano. Fechar a janela a oculta na bandeja, sem destruir a view ou encerrar o processo. Clique no ícone ou escolha **Abrir Idle Francis** para voltar; **Sair** no menu encerra o app e as sessões. A interface explica esse comportamento junto às opções de inicialização. A saída por fechamento do Windows ou reinício do computador continua permitida.

`npm run test:window-background` passou no Windows usando um perfil temporário. Além dos eventos nativos de minimizar/restaurar/fechar e do carregamento do ícone, agora cobre o ciclo fechar para a bandeja → reabrir → selecionar conta. A primeira versão desse teste falhou: `GameSessionManager` ficava em `stopped` porque `bindGameViewLifetime` descartava as sessões mesmo quando o evento `close` havia sido cancelado. A correção descarta as sessões somente quando a janela realmente fecha. O teste corrigido confirma que a sessão permanece `running` e que a seleção funciona após reabrir.

O proprietário testou o pacote Windows em 4 de dezembro: o processo ficou aberto em segundo plano, mas, ao reabrir, não era possível clicar nas contas. A causa foi reproduzida no teste técnico. `npm run test:game-shutdown` passou nos três cenários, `npm test` passou com 29 testes e `npm run typecheck` passou.

Gerei `release/background-reopen-fixed-20261204/Idle Francis-win32-x64/IdleFrancis.exe` e atualizei o atalho **Idle Francis** para esse pacote. Na confirmação posterior, o proprietário informou que está tudo certo e aprovou o resultado. Não foram registrados número de contas ou duração do teste. A issue #16 foi encerrada.

## Observação noturna — 4 para 5 de dezembro de 2026

O usuário deixou as sessões de jogos já abertas no Ubuntu durante a noite. Antes de encerrar o uso, confirmou que alternar entre os grupos mantinha as sessões rodando. Ao retornar, conferir se cada jogo continua autenticado e com progresso, além de verificar estados, logs e consumo sem confundir página aberta com jogo conectado. Não reiniciar o serviço antes dessa conferência.

Com a economia global ligada, selecionar uma conta PokéIdle parece carregar a página novamente. A causa provável no código é a mudança entre os modos do jogo ao entrar e sair de foco: `applyPokeIdleMode` altera as flags no `localStorage` e executa `location.reload()` quando há mudança. A reprodução, o impacto no progresso e uma correção precisam ser verificados depois da observação noturna. Também ficam para depois dela o reboot completo do Ubuntu e a decisão sobre o login do Grand Line após reinício.

O proprietário incluiu no MVP uma visualização simples pelo celular para verificar o estado dos jogos no servidor Ubuntu. O formato e a validação no aparelho serão discutidos depois da observação noturna.

O usuário confirmou que comparou os prints e que o progresso continuou durante a noite. A comparação visual foi concluída, sem números adicionais registrados aqui. Ainda falta verificar o funcionamento contínuo do Windows em segundo plano. O comportamento esperado do MVP foi atualizado: processo e sessões permanecem ativos no Windows mesmo quando a janela não está visível; a interação para ocultar, restaurar e encerrar será definida.

### Modos econômicos por jogo — deploy 4 de dezembro

A release `modefix-20261204-01` foi implantada no Ubuntu. Passaram 24 testes, typecheck e os cenários de carregamento e encerramento do Electron. Serviço ativo/habilitado e health `/health` pronto. Na visualização real, alternar entre duas contas PokéIdle com economia global ligada manteve **Modo Ultra Economia** ao selecionar a conta, sem recarga visível; o modo continuou ativo. Depois fechei a visualização, que deixou 7/7 sessões abertas no painel.

O app antes enviava `scene` para a conta em foco. Agora só aplica o modo econômico quando a conta fica em segundo plano e não troca para modo normal ao voltar. A alteração foi verificada no Ubuntu. A checagem do Windows abaixo identificou que o atalho ainda apontava para um pacote anterior.

#### Conta PokéIdle no Windows — pacote atualizado em 4 de dezembro

O atalho **Idle Francis** apontava para `release/account-status/Idle Francis-win32-x64/IdleFrancis.exe`, gerado em 3 de dezembro. O código empacotado definia o modo como `scene` sempre que a conta ficava visível. Ao voltar para uma conta já em `ultra`, o jogo alterava as flags do `localStorage` e executava `location.reload()`.

Reprodução mínima com duas contas: `node scripts/check-pokeidle-focus.cjs 'release/account-status/Idle Francis-win32-x64/resources/app.asar'` falhou com a transição `ultra` → `scene` na conta selecionada. `npm run test:pokeidle-focus` passou no código atual; o mesmo comando contra o `app.asar` de `release/pokeidle-focus-fixed-20261204/Idle Francis-win32-x64/` também passou. O pacote inclui o ícone da bandeja e o atalho foi atualizado para ele; depois o atalho recebeu também a correção de reabertura descrita acima. Os pacotes anteriores foram mantidos para reversão.

O proprietário confirmou que o resultado do PokéIdle está correto após abrir o pacote atualizado; a issue #14 foi fechada. O teste de segundo plano que veio em seguida encontrou a falha de reabertura, acompanhada separadamente na issue #16.

Antes da checagem específica do Windows acima, o usuário já havia confirmado uma validação do PokéIdle sem informar plataforma ou passos.

Na mesma inspeção visual, Grand Line mostrou **Modo Light** e Valor Idle mostrou **Modo economia**. Não foi implantada automação própria para alternar esses modos; ambos já estavam ativos nas páginas do jogo. Após o reinício, Grand Line abriu sem autenticação. Valor Idle mostrou **“Conectado como JonFrancis”** na tela inicial junto ao botão **Entrar**, então a conta parece autenticada; tocar em Entrar leva ao jogo e não significa novo login. PokéIdle voltou autenticado. O estado `running` do painel, por si só, não garante progresso ou autenticação.

### Reentrada do Valor Idle — deploy 4 de dezembro

A primeira release `valor-reentry-20261204-01` tentou clicar no botão da tela inicial somente quando uma conta conectada e as opções de login confirmavam a sessão autenticada. No primeiro teste, o clique não ocorreu: o jogo renderizava o botão como `ENTRAR` e a tela podia aparecer depois do evento de carregamento.

No primeiro teste de reinício do serviço, a conta foi restaurada e mostrou **“Conectado como JonFrancis”**, mas continuou na tela inicial. A automação foi corrigida para ignorar capitalização e aguardar a tela autenticada aparecer depois do carregamento da página, tentando por até 30 segundos. Ela só clica em um botão visível cujo texto seja exatamente `Entrar`, independentemente de maiúsculas ou minúsculas.

A release `valor-reentry-retry-20261204-01` foi implantada. Passaram 28 testes, typecheck e os cenários Electron de carregamento e encerramento. No segundo reinício do serviço, o painel confirmou a restauração de **7/7 contas**, com Valor Idle **1/1 rodando**. A visualização noVNC apresentou um erro de identidade após o reinício e foi fechada; portanto, o estado do painel confirma a sessão restaurada no coordenador, mas a tela final dentro do jogo não pôde ser confirmada visualmente neste teste. O serviço ficou ativo e a visualização fechada devolveu as contas ao modo econômico.

Depois, o proprietário confirmou que validou o Valor Idle e que está tudo certo. O uso continua em segundo plano, com a visualização remota fechada.

## Ubuntu — 3 de dezembro de 2026

O usuário confirmou a abertura do aplicativo pelo painel privado, a correção de Caps Lock, o login real de uma conta Grand Line IdleVerse e progresso normal ao conferir a conta novamente após a amostra em segundo plano. Essa confirmação é manual e limitada ao período observado. Os testes técnicos do bootstrap e da conexão remota estão descritos em [UBUNTU.md](UBUNTU.md).

### Amostra de consumo com uma conta

Medições de 15 segundos, com três intervalos de cinco segundos, pelo cgroup completo de `idle-francis.service`: Electron, Xvfb, x11vnc e websockify. CPU calculada pela diferença de `CPUUsageNSec` dividida pelo tempo decorrido; RAM por `MemoryCurrent`. As duas amostras mantiveram uma conta em estado `running`, sem falha reportada, com economia global ligada.

| Estado | CPU média (% de um núcleo) | Memória observada |
| --- | ---: | ---: |
| Visualização fechada, segundo plano | 1,5% | 582–585 MiB |
| Visualização aberta, conta exibida | 97,9% | 624–642 MiB |

Uma amostra intermediária com transição de visualização fechada para aberta foi descartada da comparação estável. O uso exibido não é porcentagem do processador inteiro: o servidor tem quatro núcleos. A medição inclui o custo da transmissão remota, portanto não isola o trabalho do próprio jogo.

O resultado mostra redução de CPU durante a amostra em segundo plano. Não demonstra progresso contínuo, estabilidade prolongada, comportamento com várias contas, consumo no Windows nem todos os modos econômicos. O estado `running` significa página carregada, sem verificar automaticamente o login ou o progresso. Não foram capturados campos, credenciais ou conteúdo da tela.

### Estado das verificações — atualizado em 7 de dezembro

A lista anterior registrava perguntas abertas em 3 de dezembro. As verificações por componente, a validação geral #11 e o reboot completo do Ubuntu #9 foram concluídos; o proprietário confirma que validou os critérios gerais em Windows e Ubuntu. A observação semanal de Twitch/Kick foi retirada do plano de fechamento. A entrada automática do Grand Line, que então permanecia como estudo pós-MVP na #19, foi implementada e implantada em 8 de dezembro; a validação correspondente está registrada abaixo.

### Isolamento e persistência em Windows e Ubuntu

`npm run test:account-storage` passou nos dois sistemas usando o gerenciador e a fábrica de views reais. O teste usa três contas fictícias do mesmo site local, distribuídas entre dois grupos, e um perfil temporário. Confere que cookies persistentes, localStorage e IndexedDB não são compartilhados entre contas. Depois encerra normalmente o Electron e abre um processo novo, em ordem inversa, verificando que cada conta recupera seus próprios dados. Também alterna grupos e remove as views da tela sem encerrar as sessões.

Não são feitas gravações forçadas de cookies ou armazenamento exclusivas do teste: a persistência usa o encerramento normal do Electron. O teste não acessa credenciais reais e não reinicia a instalação em uso. Ele confirma a persistência dos mecanismos de armazenamento, sem garantir que um jogo/provedor nunca expire ou revogue o login.

### Restauração com a conta real no Ubuntu

Após o usuário habilitar a restauração global, foi confirmado pelo painel que a opção estava ligada e havia uma conta em execução. Reiniciado somente `idle-francis.service`, a nova execução do serviço reabriu a mesma conta cadastrada: uma conta em `running`, nenhuma em `failed`, com a preferência preservada. Nenhum dado de autenticação foi lido e nenhuma preferência foi alterada por esse teste.

O teste verifica o reinício do aplicativo, sem reiniciar o Ubuntu nem os outros serviços. O usuário confirmou que o Grand Line voltou **deslogado**. Em contraste, confirmou que Ctrl+R na conta aberta mantém o login. A análise do código público do jogo e dos nomes das chaves presentes na partição mostrou que ele guarda o token em `sessionStorage`, próprio da aba; a nova view após reinício não recebe esse token. O diagnóstico e os limites de uma possível correção estão em [grand-line-login-restoration.md](research/grand-line-login-restoration.md).

### Preparação e implantação da restauração automática

O proprietário confirmou que precisa de restauração automática após reiniciar o aplicativo. O código local usa `safeStorage` assíncrono do Electron com GNOME Secret Service, rejeita o backend `basic_text` e limita o token por conta e à origem HTTPS exata do jogo. O assistente administrativo `scripts/ubuntu/prepare-grand-line-keystore.sh` instala e configura o desbloqueio do keyring antes do serviço do app. Como o servidor não tem TPM, a chave host do systemd está no disco e acessível a root; a configuração automática não protege contra root ou leitura offline do disco.

**Validação técnica e implantação — 7 de dezembro:** o proprietário executou o assistente pelo SSH. GNOME Keyring e `org.freedesktop.secrets` estão ativos; `idle-francis-keyring-unlock.service` está habilitado e ativo, e o drop-in ordena o Idle Francis depois do desbloqueio. A credencial cifrada está em modo 600. Implantei `/home/jonfrancis/idle-francis/releases/grand-line-keystore-76b913d`; os 33 testes, typecheck e os seis cenários do Electron real (três de carregamento e três de fechamento) passaram. O serviço ficou ativo, `/health` retornou `ready` e o painel exibiu 7/7 páginas sem falhas.

**Validação real após novo login — 7 de dezembro:** o proprietário autenticou as duas contas pelo fluxo normal na release nova. Reiniciei somente `idle-francis.service`; o serviço voltou ativo, `/health` retornou `ready`, e o painel mostrou 7/7 páginas abertas sem falhas. Na visualização do jogo, mAin carregou o personagem no nível 97 após o reinício. A tela de JaoFrango abriu na página pública e depois mostrou “FORA DE CAÇADA”, 0 XP e 0 berries; essa observação isolada não confirmou a autenticação. Em seguida, o proprietário verificou manualmente e confirmou que **as duas contas estavam logadas após o reinício**. O estado de página aberta no painel não prova autenticação. Nenhum token foi lido ou registrado. O Ubuntu não foi reiniciado.

**Resultado:** a restauração após reiniciar o aplicativo foi confirmada pelo proprietário para as duas contas; a issue #17 está concluída. O reboot completo do sistema permanece adiado até #10 e #11.

### Modos econômicos por jogo — deploy 8 de dezembro

O primeiro pacote desta alteração reaplicava o modo do PokéIdle também no foco. Isso podia recarregar a página ao voltar ao jogo e foi substituído pelo ajuste descrito abaixo. O Grand Line seleciona a opção exata **Modo Light** quando a economia global está ligada e a sessão perde o foco. A seleção fica limitada ao modo de desempenho; o app não automatiza caça, combate, melhorias ou navegação.

A interface explica que a economia global reduz o trabalho do navegador nas sessões sem foco, mantém o modo salvo de cada conta PokéIdle e seleciona **Modo Light** ao ocultar uma sessão Grand Line. Desligar o botão interrompe o throttling e novas seleções automáticas, sem reverter modos que já ficaram selecionados dentro do jogo.

**Validação técnica:** `npm run typecheck` e a criação do pacote Windows `release/background-modes-20261208/Idle Francis-win32-x64/` passaram. O atalho da área de trabalho aponta para esse pacote. A release Ubuntu `/home/jonfrancis/idle-francis/releases/issue21-lightmode-20261208` passou 43 testes, typecheck e os cenários Electron reais de carregamento e fechamento. O serviço voltou ativo/habilitado, `/health` retornou `ready`, e `check-panel.py` confirmou HTTPS privado, VNC e retorno ao segundo plano depois da desconexão.

**Confirmação do proprietário:** em 8 de dezembro, o proprietário confirmou visualmente que o comportamento esperado da economia está correto. A confirmação não especifica plataforma ou conta e não comprova autenticação, progresso ou medição de desempenho. A issue #21 foi concluída com esse registro; Valor Idle continua adiado enquanto estiver offline.

**Limite registrado:** os [termos do Grand Line](https://grandline.idleverse.online/termos.html) proíbem automação externa não autorizada e não esclarecem especificamente a troca automática dessa opção de desempenho. A implementação segue a solicitação do proprietário e não executa ações de jogo; uma autorização do operador do jogo não foi registrada. Valor Idle não foi alterado e continua adiado porque está offline.

### Correção da recarga ao voltar ao foco — 8 de dezembro

O modo do PokéIdle agora só é aplicado enquanto a sessão está fora do primeiro plano e a economia global está ligada. Ao voltar ao jogo, o app não reaplica o modo nem recarrega a página. O modo selecionado continua no jogo; se a página carregar enquanto ainda estiver em segundo plano, o app limita a uma recarga para aplicar as flags e não repete a correção no carregamento causado por ela.

O teste de foco atualizado confirma que uma conta visível não recebe modo automático, recebe o modo configurado ao sair de foco e mantém esse estado ao ser selecionada novamente. `npm run test:pokeidle-focus` e `npm run typecheck` passaram. O pacote Windows `release/focus-economy-20261208/Idle Francis-win32-x64/` foi criado e o atalho atualizado, mas os processos Windows ainda usam `release/host-control-20261207/` até o app ser fechado e reaberto.

O deploy Ubuntu ficou pendente enquanto a API mostrava um visualizador conectado. Depois que o proprietário fechou a visualização, implantei `/home/jonfrancis/idle-francis/releases/issue21-focus-only-20261208`. Passaram 43 testes, typecheck e os cenários Electron de carregamento e fechamento; o serviço ficou ativo/habilitado, `/health` retornou `ready`, e `check-panel.py` confirmou HTTPS privado, VNC e retorno ao segundo plano.

**Confirmação do proprietário:** em 8 de dezembro, o proprietário confirmou visualmente que o comportamento esperado da economia está correto. A confirmação não especifica plataforma ou conta e não comprova autenticação, progresso ou medição de desempenho. O pacote Windows e o deploy Ubuntu permanecem registrados acima.

### Entrada automática no Grand Line após restaurar sessão — deploy 8 de dezembro

O usuário autorizou prosseguir ciente do risco dos termos oficiais, que proíbem automação externa não autorizada. Essa aceitação do proprietário foi registrada; não há autorização expressa do operador do jogo. A preferência é por conta e começa desligada em contas existentes sem valor salvo e em contas novas.

Quando ativada, a automação só tenta entrar na origem HTTPS exata `grandline.idleverse.online`, se `sessionStorage` contiver o token restaurado `gla.token`, o formulário `.auth-card` não estiver visível e houver exatamente um controle visível, habilitado e com texto normalizado exatamente igual a **Jogar**. Aceita um botão ou um link interno para `/play/index.html`; ignora links externos, **Jogar agora**, login e cadastro. A tentativa é limitada a 60 verificações de 500 ms após o carregamento; ao desligar a opção, o temporizador é cancelado.

**Validação técnica:** `npm run typecheck`, `node --check src/renderer/renderer.js`, `git diff --check` e validação de sintaxe/caminho autenticado do script injetado passaram. No Ubuntu, a release `/home/jonfrancis/idle-francis/releases/grand-line-entry-20261208` passou `npm test` (46/46), typecheck, três cenários de carregamento e três de encerramento do Electron. `idle-francis.service` ficou ativo e habilitado, `/health` retornou `ready`, `current` aponta para a release e `check-panel.py` passou. No Windows, o pacote está em `release/grand-line-entry-20261208/Idle Francis-win32-x64/IdleFrancis.exe` e o atalho da Área de Trabalho aponta para ele. Os processos que já estavam abertos continuam usando `release/hunt-xp-retry-20261208` até o encerramento normal e a reabertura do aplicativo.

**Estado na captura inicial, antes da correção:** em 8 de dezembro, o proprietário confirmou por captura que as opções estavam marcadas nas duas contas. A sessão mostrada continuava na página inicial pública, antes de entrar no jogo. A instalação e a saúde do painel não demonstravam que o jogo aceitaria o clique. A autorização do operador continua sem registro; o proprietário decidiu prosseguir aceitando esse risco.

#### Correção do clique em Jogar — 8 de dezembro

O teste do proprietário mostrou a página inicial pública do Grand Line com **JOGAR** visível e as duas preferências marcadas. O botão do cabeçalho é um link `<a href="/play/index.html">`; a implementação anterior procurava somente `button` e `[role="button"]`, então não encontrava o alvo. O novo seletor também reconhece esse link, mas só quando o destino permanece na origem oficial e o caminho é `/play/index.html`, o texto é exatamente **Jogar** e não há formulário de autenticação visível.

**Reprodução e correção:** o teste focado falhou antes da alteração com `expected true, got false` no link interno e passou depois (3/3), cobrindo o link exato, a tela de autenticação e um link externo. `npm run typecheck`, `node --check src/renderer/renderer.js` e `git diff --check` passaram. O deploy Ubuntu `/home/jonfrancis/idle-francis/releases/grand-line-entry-link-20261208` passou 49/49 testes, typecheck e seis cenários Electron; o serviço ficou ativo/habilitado, `/health` retornou `ready`, `current` aponta para a release e `check-panel.py` passou.

O pacote Windows está em `release/grand-line-entry-link-20261208/Idle Francis-win32-x64/IdleFrancis.exe`; os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. As sessões Windows já abertas continuam na release anterior até serem encerradas e reabertas normalmente. Naquele momento, a confirmação real do clique com uma sessão restaurada ainda estava pendente.

#### Confirmação de uso real — 9 de dezembro

Depois da correção, o proprietário confirmou no chat que a automação funcionou. Não informou a conta usada nem detalhes adicionais do teste; o registro limita-se à confirmação recebida. O aceite do risco dos termos permanece distinto de qualquer autorização do operador do jogo.

### RAM por conta e plataforma — pacote local de teste, 9 de dezembro

**Correção do indicador:** o total antigo da Twitch/Kick somava todos os working sets de `app.getAppMetrics()`, incluindo jogos, GPU e interface. Agora os jogos são associados ao PID do processo de renderização de cada `WebContentsView`; o total ao lado do grupo soma somente as contas daquele jogo que estão abertas. A linha de status de cada cartão mostra a conta individual. Os cartões mantêm a altura e a linha já existentes.

**Twitch e Kick:** cada módulo agora mede os PIDs das janelas que ele próprio cria, incluindo API, espectadores ocultos, loja e janelas temporárias. Os botões de plataforma somam suas contas; os botões de conta e o painel mostram o valor individual. Assim, zero lives pode aparecer junto de RAM usada pela janela API, sem atribuir a essa plataforma a memória dos jogos. As opções de acompanhamento não foram alteradas.

Os valores são a soma do working set residente dos renderizadores associados, em MiB (com apresentação compacta em GiB acima de 1024 MiB). Páginas compartilhadas pelo Chromium podem aparecer em mais de um processo; GPU e outros processos compartilhados não são atribuídos a uma conta. Esta mudança corrige a leitura e não reduz, por si só, a RAM consumida.

**Validação técnica:** `npm run typecheck`, `node --check` nos quatro arquivos JavaScript alterados e `git diff --check` passaram. O pacote Windows foi criado em `release/ram-metrics-20261209/Idle Francis-win32-x64/`.

**Conferência visual da build — 9 de dezembro:** a primeira abertura pelo seletor do Windows apontou para o pacote antigo; depois de encerrar a instância, o executável do pacote novo foi iniciado pelo caminho completo e a janela confirmou o `app.asar` de `ram-metrics-20261209`. A lista exibiu as quatro contas PokéIdle em execução com aproximadamente 991 MiB (1,0 GiB) e as duas Grand Line com aproximadamente 1,1 GiB. Os cartões mostraram cerca de 234–271 MiB por conta nessa amostra; o valor varia entre atualizações. Twitch e Kick exibiram 0 MiB em cada plataforma e conta porque ambas estão globalmente desativadas e não mantêm janelas de acompanhamento. Nenhuma opção foi alterada.

Os testes automatizados não foram executados. A conferência de uso real pelo proprietário ainda está pendente. A investigação de pausas na Hunt e de oportunidades de reduzir memória continua na issue #30; esta entrega melhora a atribuição dos números, sem reduzir a RAM consumida.
