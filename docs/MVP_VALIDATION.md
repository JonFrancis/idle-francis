# Validação do MVP de jogos

## Hunt por conta e foco do Windows — #19 e #40

O critério permanece individual por conta e sincronizado entre computadores pelo nome de sincronização. A migração remove o campo global obsoleto e preserva os critérios individuais.

A perda de foco da janela Windows aplica a economia às sessões visíveis, mantendo a visualização. O teste de regressão reproduziu a ausência de Ultra antes da correção. A atualização foi instalada no Windows e publicada no Ubuntu em 20 de dezembro de 2026. O serviço e o painel privado passaram na verificação. A confirmação do modo e do progresso com contas reais no Windows permanece pendente.

## Ultra Economia após troca de foco — #40 — 18 de dezembro de 2026

**Implementação:** a view conserva a necessidade de recarga quando a conta ganha foco durante a gravação das flags. Ao voltar ao segundo plano, a recarga pendente aplica o modo no jogo.

**Validação técnica:** a reprodução com a fábrica real e uma view simulada falhou antes da correção e passou depois. Os 74 testes e o typecheck passaram no Windows, e os 78 testes, typecheck e cenários Electron passaram no Ubuntu. Os testes de foco e segundo plano passaram no app.asar instalado no Windows. A release Ubuntu `pokeidle-ultra-20261218-01` está ativa, habilitada e com health `ready`.

**Uso real:** o proprietário confirmou que o resultado está correto após a atualização.

## Remoção da regressão Twitch/Kick — 17 de dezembro de 2026

A integração antiga voltou na atualização da Hunt porque ainda estava presente na `main` integrada. Foram removidos os botões, os handlers IPC, o adaptador e os módulos incorporados. O teste de regressão falhou antes da correção e passou depois. Typecheck, 78 testes e empacotamento Windows passaram.

A release `main-2a31a45` foi implantada no Ubuntu. O serviço está ativo e habilitado, `/health` retornou `ready`, os diretórios de canais estão ausentes e a checagem do painel passou. Os 78 testes e os seis cenários de carga e encerramento passaram no servidor. No Windows, o pacote instalado foi comparado por SHA256, reaberto pelo atalho existente e seus processos usam o executável esperado. O arquivo `app.asar` não contém os módulos de canais. Os dados locais foram preservados. A conferência visual pelo proprietário permanece pendente.

## Correção da sincronização por conta — 17 de dezembro de 2026

A primeira versão aplicava um único critério a todas as contas. A correção usa um critério por nome de sincronização e preserva os valores locais antigos na inicialização de cada vínculo. O proprietário confirmou um par de nomes locais diferentes como a mesma conta.

O vínculo confirmado foi configurado no Ubuntu. O controle recebeu quatro contas do Windows e preservou dois critérios XP e dois Outland. A release `main-f00c346` está ativa e habilitada, com health `ready` e painel aprovado. O Windows foi reaberto pelo atalho e o controle confirmou os dois computadores conectados.

Passaram 77 testes em ambos os ambientes, typecheck e build. O primeiro pacote Windows falhou ao iniciar por faltar `web-push`. O empacotamento foi corrigido para incluir as dependências de produção do lockfile e o pacote instalado passou a conectar. A troca efetiva de Hunt no jogo ainda precisa de confirmação de uso real.

## Hunt global e verificação diária — 17 de dezembro de 2026

**Implementação:** um único critério é persistido no controle Ubuntu e sincronizado com Windows. O agendador abre as sessões atribuídas às 18h de São Paulo, usa modo cena no PokéIdle durante cinco minutos e restaura a economia. Sessões abertas temporariamente são encerradas ao final, salvo abertura manual. Jogos desligados permanecem desligados.

**Validação técnica:** 73 testes passaram no Windows e Ubuntu, incluindo sincronização do critério, horário, persistência diária e modo cena. Typecheck e build aprovados. Os seis cenários Electron e o teste do painel privado passaram no Ubuntu. A release `hunt-global-20261217-01` está ativa e habilitada, com health `ready`. O pacote Windows foi instalado no destino existente do atalho e reaberto. Os dados locais foram preservados.

**Uso real pendente:** confirmar uma mudança efetiva de Hunt após as 18h com uma conta autenticada. A janela de cinco minutos pode terminar antes de um cooldown do jogo.

Na integração com a versão atual da `main`, passaram 76 testes, typecheck, build e verificações de sintaxe dos scripts de interface.

A revisão `629f56f` foi implantada no Ubuntu em `main-629f56f`. Passaram 74 testes no Linux, typecheck, os seis cenários Electron e `check-panel.py`. O serviço está ativo e habilitado e o health retornou `ready`.

## Energia por jogo — issue #39 — 17 de dezembro de 2026

**Implementação:** o botão de energia ao lado de Executar em desliga todas as contas do jogo no computador atribuído. O estado desligado é persistido no Ubuntu e impede a abertura automática. Ligar solicita a abertura das contas locais do jogo. A operação aguarda a confirmação do computador responsável.

**Validação técnica:** 73 testes passaram no Windows e no Ubuntu na revisão 4f9aa9a, incluindo parada seletiva, persistência, retomada e reversão de comandos pendentes. Typecheck, build, verificações de sintaxe e testes de carregamento e encerramento do Electron passaram. A release Ubuntu game-power-main-4f9aa9a está ativa e habilitada, com health ready e check-panel aprovado. O primeiro pacote Windows foi instalado no destino dos atalhos e os botões foram confirmados pela árvore de acessibilidade. A revisão 4f9aa9a ainda não foi instalada no Windows.

**Uso real:** falta o proprietário confirmar desligamento e retomada de um jogo com contas reais. A validação técnica não comprova autenticação ou progresso dentro do jogo.

## Hunt global e verificação diária — 17 de dezembro de 2026

**Implementação:** um único critério é persistido no controle Ubuntu e sincronizado com Windows. O agendador abre as sessões atribuídas às 18h de São Paulo, usa modo cena no PokéIdle durante cinco minutos e restaura a economia. Sessões abertas temporariamente são encerradas ao final, salvo abertura manual. Jogos desligados permanecem desligados.

**Validação técnica:** 73 testes passaram no Windows e Ubuntu, incluindo sincronização do critério, horário, persistência diária e modo cena. Typecheck e build aprovados. Os seis cenários Electron e o teste do painel privado passaram no Ubuntu. A release `hunt-global-20261217-01` está ativa e habilitada, com health `ready`. O pacote Windows foi instalado no destino existente do atalho e reaberto. Os dados locais foram preservados.

**Uso real pendente:** confirmar uma mudança efetiva de Hunt após as 18h com uma conta autenticada. A janela de cinco minutos pode terminar antes de um cooldown do jogo.

## Duração da Hunt PokéIdle — issue #33 — 17 de dezembro de 2026

Os resumos Windows e móvel mostram horas totais e minutos junto ao Pokémon durante a Hunt ativa, usando o cronômetro da sessão do jogo. Sem cronômetro disponível, a duração fica oculta. O tempo pode continuar após uma troca de Pokémon quando o jogo mantém o mesmo cronômetro.

A duração foi instalada no Windows e implantada no Ubuntu na release `pokeidle-hunt-duration-20261216-01`, com typecheck e testes aprovados. A comparação visual com o cronômetro em uma Hunt real permanece pendente.

## Status no painel móvel — issue #34 — 17 de dezembro de 2026

O painel móvel exibe o status uma vez no resumo abaixo do nome de cada conta. O indicador colorido permanece junto ao nome. A interface Windows permanece inalterada neste ajuste.

A release Ubuntu `mobile-account-status-20261216-01` foi verificada com serviço ativo e habilitado, health `ready` e `check-panel.py` aprovado. A conferência visual no Chrome Android continua pendente.

## Avisos de bônus e imagem das notificações — issue #26 — 9 de dezembro de 2026

**Implementação:** Twitch e Kick deixam `notifyBonus` desligado mesmo quando uma instalação existente ainda salva essa preferência como ligada. O controle IPC também não consegue reativá-la. As notificações de canal que continuarem ativas não definem a imagem do Idleterino.

**Validação técnica:** `node --check` passou nos módulos Twitch e Kick; `npm run package:windows -- --preview=channel-notifications-20261209` compilou e gerou o pacote Windows. O atalho do Menu Iniciar aponta para `release/channel-notifications-20261209/Idle Francis-win32-x64/IdleFrancis.exe`; o pacote anterior foi preservado. Nenhum dado de usuário foi alterado.

**Confirmação de uso real:** pendente. Depois de abrir o pacote atualizado, observar uma recompensa de canal tornar-se resgatável e confirmar que nenhum aviso de bônus aparece. Os avisos restantes ainda precisam de conferência visual para confirmar que não exibem a imagem do Idleterino.

## Automação nativa — resgate diário do Passe grátis — issue #19 — 8 de dezembro de 2026

**Implementação:** o Idle Francis agenda a execução diária para 16h30 de Brasília (`America/Sao_Paulo`), inclusive no Ubuntu que está configurado em UTC. Não há botão nem preferência por conta: todas as contas PokéIdle são incluídas automaticamente. No computador ativo, a automação usa a interface normal do jogo e clica somente em `#ps-resgatar` quando o botão está disponível e não é VIP. Ela não usa endpoints, não compra, não gasta gemas e deixa intacta uma janela de outro painel aberta pela pessoa. Se abrir o Passe na conta que está em exibição, mantém o painel aberto para que o primeiro teste possa ser observado. Um marcador local por sessão impede nova tentativa no mesmo dia.

**Limite operacional:** a tentativa ocorre nas sessões PokéIdle que já estão abertas e carregadas no computador ativo; a automação não abre contas paradas nem inicia sessões em outro computador. Uma tentativa técnica não comprova autenticação nem o crédito do prêmio.

**Validação técnica:** `npm run typecheck`, `node --check src/renderer/renderer.js` e `git diff --check` passaram. O pacote Windows `release/pass-claim-20261208/Idle Francis-win32-x64` foi gerado; os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. O app não estava aberto durante a troca, e os dados locais ficam fora do pacote.

No Ubuntu, a release `/home/jonfrancis/idle-francis/releases/pass-claim-20261208` foi implantada. Passaram 44/44 testes, typecheck, os três cenários de carregamento e três de encerramento do Electron. O serviço ficou ativo e habilitado, `/health` retornou `ready` e `check-panel.py` passou. A sessão ativa está no Ubuntu, cujo sistema usa UTC; o agendador converte explicitamente para o horário de Brasília.

**Uso real confirmado:** em 8 de dezembro, o proprietário confirmou que o Passe foi resgatado nas quatro contas. Isso confirma o crédito real; não altera o limite operacional de atuar somente nas sessões já abertas no computador ativo.

### Horário do Passe restaurado — issue #19 — 10 de dezembro de 2026

Por orientação do proprietário, o agendamento diário voltou a **16h30 de Brasília**, horário do código anterior ao ajuste de 10 de dezembro. O código de retries que havia sido criado para PokéIdle foi removido. `npm test` passou com 58/58 testes e `npm run typecheck` passou. A release Ubuntu `pokeidle-restore-1630-20261210-01` passou 58/58 testes, typecheck, três cenários de `test:game-load`, três de `test:game-shutdown` e `check-panel.py`; o serviço está ativo e `/health` responde `ready`.

**Execução real às 14h:** a leitura do armazenamento local encontrou o marcador `idle-francis:pokeidle:free-pass:last-attempt:v1` em 3 das 4 partições de contas PokéIdle. Pelo código, o marcador só é gravado depois que a automação encontra `#ps-resgatar` habilitado e não VIP, imediatamente antes do clique; isso confirma o envio do clique em três contas, mas não o crédito pelo jogo. Não havia resultado persistido que diferenciasse `claimed` de `claim-sent`, e a quarta partição não tinha o marcador. Portanto, o agendamento disparou, mas o crédito deste ciclo e o motivo da quarta conta não foram confirmados. A confirmação anterior do proprietário, em 8 de dezembro, de crédito nas quatro contas permanece como registro histórico. Manter a issue #19 aberta; o próximo passo é registrar o resultado por conta e confirmar o estado real do prêmio, incluindo a quarta sessão.

**Direcionamento corrigido — 10 de dezembro:** o proprietário confirmou que a coleta do Passe PokéIdle já está funcionando e informou que o Passe de hoje já foi recolhido. As oito rodadas experimentais do novo código retornaram `unavailable` nas quatro sessões, sem clique de resgate. A sequência foi cancelada pela restauração do código anterior. Naquele momento, a nova prioridade passou a ser o Baú Diário do Grand Line; após duas rodadas sem confirmar crédito, o proprietário também cancelou essa automação. O resultado está registrado ao final deste documento.

### Configuração compartilhada do Passe — 23 de dezembro de 2026

**Implementação:** Configurações ganhou a aba **Automações**, com controles para ativar/desativar o resgate e escolher o horário em Brasília. A preferência fica no registro de controle do Ubuntu; o Windows grava pela API privada e recebe mudanças pelo polling já usado para os critérios de Hunt. Os dois processos reagendam o timer quando o valor muda. A migração inicial mantém a automação ativa e usa 16h00, conforme o horário informado pelo proprietário. Cada computador continua limitado às contas PokéIdle atribuídas a ele e às sessões abertas disponíveis naquele computador.

**Validação técnica:** `tsc -p tsconfig.json --noEmit`, `tsc -p tsconfig.build.json`, `node --check src/renderer/renderer.js` e `git diff --check` passaram. Os testes focados passaram (22/22) e a release Ubuntu passou `npm test` (90/90), typecheck e três cenários `test:game-load` mais três `test:game-shutdown`. A release está preparada em `/home/jonfrancis/idle-francis/releases/pass-schedule-settings-20261223-01`. O pacote Windows foi gerado em `release/pass-schedule-settings-20261223/Idle Francis-win32-x64`; `asar list` confirmou a interface e o executável está presente. Para contornar o extrator nativo incompatível com a CPU, o empacotamento usou `/usr/bin/unzip` temporariamente e restaurou o módulo do packager.

**Deploy:** concluído nos dois computadores. No Ubuntu, `current` aponta para `pass-schedule-settings-20261223-01`; `idle-francis.service` do usuário está ativo e habilitado, e `/health` respondeu HTTP 200 após o restart. No Windows, o pacote foi instalado no diretório já usado pelo atalho da Área de Trabalho; os hashes de `IdleFrancis.exe` e `resources/app.asar` coincidem com a release gerada, e a instalação anterior foi preservada como `Idle Francis-previous-20261223-01`.

**Sincronização em uso real:** ainda precisa ser observada quando os aplicativos estiverem abertos nos dois computadores e uma alteração for feita em Configurações. Os testes automatizados cobrem escrita, polling e reagendamento nos dois clientes.

### Restauração do horário configurável — 23 de dezembro de 2026

**Causa:** a release posterior ativa no Ubuntu foi criada a partir de `main` sem a mudança de Configurações; ela substituiu a release de resgate configurável. A tela sumiu e o código voltou a usar o horário fixo, embora o controle privado no Ubuntu ainda guardasse `{ enabled: true, time: "20:00" }`.

**Correção:** o recurso foi restaurado e publicado em `main` no commit `49e2a7a`. Configurações mostra a opção de ativação e o horário de Brasília; o estado continua no controle privado do Ubuntu e sincroniza com o Windows por polling e gravação autenticada. O horário salvo de 20:00 foi preservado.

**Validação e Ubuntu:** `npm test` passou (94/94), `npm run typecheck`, `node --check src/renderer/renderer.js` e `git diff --check` passaram. O deploy passou novamente os testes, typecheck e os três cenários de carga e de encerramento do Electron. A release `/home/jonfrancis/idle-francis/releases/pass-schedule-settings-restored-20261223-01` está ativa, `idle-francis.service` está ativo/habilitado e `/health` respondeu `ready`. A leitura do estado após o reinício confirmou que o horário continua ativo às 20:00.

**Instalação Windows:** o pacote baseado no commit `49e2a7a` foi instalado no caminho canônico `C:\Users\targi\AppData\Local\Programs\Idle Francis`. SHA-256 confirmado: `9ef4a2a14f2db26b03c2e545ea2079fbaf40860c46d1ffb20d9bf33b2cc61256` para `IdleFrancis.exe` e `5f66c9345922d50387ef328710b092aad17eaf26bd7bb2c2c08aa7e93059d93c` para `resources/app.asar`. O atalho da Área de Trabalho aponta para o caminho canônico e a instalação anterior está preservada em `C:\Users\targi\AppData\Local\Programs\Idle Francis Backup before pass schedule 20261223`. O novo processo foi iniciado a partir do executável canônico; o perfil e os dados do app ficam fora da pasta substituída. A validação de uma alteração feita em um computador e observada no outro continua pendente.

## Automação nativa — troca automática da Hunt — issue #19 — 8 de dezembro de 2026

**Implementação atual:** cada conta PokéIdle salva um critério no seletor compacto ao lado de `/hunt` da Barra Hunt, sem ocupar uma linha no cartão da conta. **Nenhum (manual)** desliga a troca; **XP** escolhe a Hunt liberada com maior XP; **Outland** escolhe a Hunt de maior XP entre as Hunts liberadas de Outland; **Ouro** usa a ordem de maior ouro. Contas novas começam em XP. Na migração, o checkbox antigo desligado vira manual; ligado ou ausente vira XP. A automação usa a análise atualizada da extensão e a interface normal do mapa/lista. Exige que a Barra Hunt esteja ativa no grupo. Se outro modal estiver aberto, aguarda. Não troca durante atividades especiais nem enquanto o controle oficial de saída do combate estiver bloqueado. Também respeita o bloqueio de troca de Hunt comunicado pelo jogo. Só encerra a tentativa quando a conta confirma a Hunt de destino; se o jogo rejeitar a seleção e o mapa continuar aberto, tenta novamente até seis vezes e então fecha o mapa e reavalia depois.

**Validação técnica:** `npm run typecheck`, `node --check src/renderer/renderer.js`, `git diff --check` e a compilação sintática dos scripts injetados passaram. O pacote Windows `release/hunt-xp-toggle-20261208/Idle Francis-win32-x64` foi gerado, e os atalhos da Área de Trabalho e do Menu Iniciar foram atualizados; o processo Windows estava fechado e os dados locais ficam fora do pacote. No Ubuntu, `/home/jonfrancis/idle-francis/releases/hunt-xp-toggle-20261208` passou por 44/44 testes, typecheck, três cenários de carregamento e três de encerramento do Electron. `idle-francis.service` está ativo e habilitado, `/health` retorna `ready`, `check-panel.py` passou e `current` aponta para essa release.

**Correção visual — 8 de dezembro:** a moldura dourada da Barra Hunt e o checkbox nativo ainda visível estavam formando dois quadrados sobrepostos. O input agora fica visualmente oculto e o `✓` é desenhado dentro de um único quadrado da Barra Hunt. O pacote Windows `release/hunt-xp-toggle-fix-20261208/Idle Francis-win32-x64` foi gerado; os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. No Ubuntu, `/home/jonfrancis/idle-francis/releases/hunt-xp-toggle-fix-20261208` passou novamente por 44/44 testes, typecheck, três cenários de carregamento e três de encerramento do Electron. O serviço ficou ativo e habilitado, `/health` respondeu `ready`, `check-panel.py` passou após o deploy e `current` aponta para essa release. Uma conferência visual da sessão JotaGames mostrou um único quadrado com `✓` ao lado de `/hunt`; naquela conferência, não cliquei no controle para preservar a preferência. Em 9 de dezembro, o proprietário confirmou que validou a automação e que está tudo certo; não informou a conta nem os passos do teste.

**Correção da troca parada no mapa — 8 de dezembro:** a falha acontecia porque a seleção por linha podia ser recusada durante o intervalo de troca do jogo. O código tratava o clique na linha como se tivesse sido aceito, deixava de acompanhar o mapa e nunca confirmava que a Hunt mudou. Agora a automação aguarda o prazo `trocaLivreEm` quando conhecido, mantém o mapa sob seu controle e repete seleções recusadas; encerra após seis tentativas e aguarda antes de reavaliar. Um teste com relógio e DOM simulados reproduz a rejeição da primeira seleção com o mapa ainda aberto e confirma uma segunda tentativa que troca para a Hunt recomendada. Outro teste confirma que o mapa não abre antes do prazo de troca.

**Validação técnica da correção:** `npm test` passou (46/46), `npm run typecheck` passou e o pacote Windows `release/hunt-xp-retry-20261208/Idle Francis-win32-x64` foi gerado. O atalho da Área de Trabalho aponta para ele; sessões que já estavam abertas continuam executando o pacote anterior até o próximo fechamento e abertura normal. No Ubuntu, `/home/jonfrancis/idle-francis/releases/hunt-xp-retry-20261208` passou 46/46 testes, typecheck, três cenários de carregamento e três de encerramento do Electron. O serviço está ativo e habilitado, `/health` respondeu `ready`, o caminho `current` aponta para a release e `check-panel.py` passou depois do deploy.

**Validação de uso real confirmada — 9 de dezembro:** o proprietário informou que já validou a troca de Hunt e que está tudo certo. Não especificou a conta nem os passos do teste; este registro se limita à confirmação recebida.

**Implantação e configuração no Ubuntu — 10 de dezembro:** `npm test` passou com 62/62 testes, `npm run typecheck` e `git diff --check` passaram. A release `/home/jonfrancis/idle-francis/releases/hunt-criteria-20261210-01` passou os três cenários de carregamento e os três de encerramento do Electron; `check-panel.py` passou. Após aplicar as preferências e reiniciar, `idle-francis.service` ficou ativo/habilitado e `/health` retornou `ready`. As preferências persistidas são `JonFrancis=XP`, `JonFrango=XP`, `JotaGames=XP` e `LitteJaum=Outland`. O arquivo anterior `games.json` foi preservado em `/srv/storage/idle-francis/config-backups/games-20261210-232704.json`; o backup está no HDD identificado pelo modelo `ST1000LM048-2E71` e UUID `c36d5da7-6a1d-45e3-96fc-dbf3fdf02cc2`.

**Pacote Windows — 10 de dezembro:** `npm run package:windows -- --preview=hunt-criteria-20261210` gerou `release/hunt-criteria-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos da Área de Trabalho e do Menu Iniciar apontam para essa release. Sete processos já abertos continuam usando o pacote anterior; a versão nova será usada na próxima abertura, sem encerrar as sessões ativas. Os dados e logins ficam no perfil local do Electron, fora da pasta da release.

**Estado observado e limite:** depois do reinício, o painel mostrou 6/6 páginas abertas, incluindo as quatro contas PokéIdle. Esse painel informa carregamento de páginas, não autenticação ou progresso; a barra Hunt do jogo e uma troca real com os novos critérios ainda não foram confirmadas nesta versão. O teste de uso real de 9 de dezembro se refere à versão anterior da automação.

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

**Regressão corrigida:** ao pedir pelo painel uma troca Windows → Ubuntu com o Windows desligado, o estado podia ficar em `stopping` à espera de uma confirmação que nunca chegaria. O Ubuntu agora conclui a parada quando não recebe heartbeat do Windows há 12 segundos e continua a troca; enquanto o agente Windows responde dentro desse prazo, o protocolo ainda aguarda sua confirmação. Os testes direcionados de controle e energia passaram (13/13), assim como `tsc -p tsconfig.json --noEmit` e `git diff --check`. Deploy e confirmação no celular ainda pendentes.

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

**Reprodução real com Chrome oficial — 9 de dezembro:** o proprietário abriu **Twitch e Kick → Twitch → Conta 1 → Entrar** no painel Ubuntu. O app abriu `google-chrome-stable 159.0.8154.58`, e a página oficial carregou; depois do envio do e-mail, a Twitch mostrou novamente o aviso de navegador não suportado. A captura restrita registrou respostas de `passport.twitch.tv` com `status=400 code=5025` (além de respostas 200); não guardou caminho, corpo ou credenciais. Um tópico no fórum de desenvolvedores da Twitch associa o mesmo código a `integrity failed`, mas não é um diagnóstico oficial nem prova qual sinal foi rejeitado. O resultado torna improvável que a causa seja apenas uma versão antiga do navegador: o Chrome 159 foi promovido por Google ao canal estável para Linux em 8 de dezembro, e a Twitch declara suporte às duas versões mais recentes do Chrome.

**Comparação no Chrome normal — 9 de dezembro:** depois, o proprietário repetiu o login em Chrome normal no mesmo Ubuntu, iniciado fora do Idle Francis e sem `--remote-debugging-pipe`; a Twitch mostrou o mesmo aviso. Essa tentativa visual não teve captura HTTP, então não há código 5025 confirmado para ela. O resultado reduz a hipótese de que o pipe seja a causa única, mas os testes continuam compartilhando host Ubuntu, Xvfb e rota de rede.

**Comparação com desktops — 9 de dezembro:** o proprietário relata que Chrome e Firefox normais funcionam em Windows e Linux desktop. O Linux desktop usa a mesma rede doméstica do servidor; VPN/proxy não está ativo nos navegadores que funcionam. Portanto, não é necessário repetir os logins nesses dispositivos. O servidor usa rota IPv4 direta pelo roteador, sem exit node Tailscale, e `www.twitch.tv` responde HTTP 200 por IPv4; isso confirma só a conectividade básica.

**Checagem do host:** o DNS do Ubuntu usa o roteador doméstico; o Tailscale não fornece DNS nessa interface. `idle-francis.service` não tem sandbox de rede nem regras de endereço IP do systemd, e o relógio está sincronizado por NTP. Isso afasta configurações óbvias de proxy, DNS alternativo, isolamento de rede ou horário incorreto.

**Pista do ambiente gráfico:** o serviço atual executa em Xvfb `:99`, enquanto o servidor tem NVIDIA GTX 1050 Ti e driver 580.196.07. O Chromium interno registra WebGL 1/2 bloqueado; não há sessão Xorg ativa. Isso é uma hipótese testável, não um diagnóstico: a mensagem também ocorreu no Idleterino no servidor, e não foi confirmado se aquela sessão usava Xvfb.

**Teste com NVIDIA real — 9 de dezembro:** após iniciar uma unidade temporária isolada, o proprietário tentou no Chrome oficial 159 em Xorg `:100`, ligado à GTX 1050 Ti. O Chrome registrou que selecionou o adapter NVIDIA via Vulkan; o log do Xorg confirmou driver NVIDIA e DRI2. Mesmo assim, o proprietário viu novamente o aviso de navegador não suportado após enviar o e-mail. Essa tentativa não teve captura HTTP, então não atribuir a ela novo código 5025. A troca de Xvfb por GPU real não corrigiu o problema.

**Login social pelo Google — 9 de dezembro:** ao clicar **Continuar com Google** na tela Twitch aberta pelo app, o Google mostrou “Este navegador ou esta aplicação podem não ser seguros”. O app inicia o Chrome com `--remote-debugging-pipe` e controla a sessão para detectar o fim do login. A orientação oficial do Google diz que sign-ins podem ser bloqueados quando o browser é controlado por automação; isso explica provavelmente o botão Google nessa janela e não o erro 5025 do login Twitch direto. Não repetir o fluxo Google no Chrome controlado.

**Limpeza:** a janela e o perfil temporário do Chrome foram encerrados/apagados; a rota Tailscale de teste e os serviços VNC/websockify foram removidos. `idle-francis.service` permaneceu ativo. A unidade Xorg temporária tem expiração automática de 20 minutos; não altera o display `:99` nem as sessões de jogo.

**Próximo passo:** não repetir o login no Ubuntu até haver uma hipótese nova. A versão oficial do Chrome, o pipe de depuração, Xvfb e a ausência de GPU já foram afastados como causa única; account/network-wide block também é menos provável porque os desktops funcionam na mesma rede sem VPN. A causa interna da Twitch continua desconhecida. Abrir chamado no [suporte oficial da Twitch](https://help.twitch.tv/s/contactsupport?language=en_US) com versão, sistema, passos de reprodução e o código 5025 da captura anterior; ocultar o e-mail antes de anexar a captura. Um projeto separado no mesmo servidor não muda o host e não é recomendado. O Ubuntu Server permanece o alvo da correção. A pesquisa está em [twitch-ubuntu-login-investigation.md](research/twitch-ubuntu-login-investigation.md). A sessão da Conta 1 e os canais seguem pendentes; a issue #29 permanece aberta.

**Revisão de alternativas — 10 de dezembro:** conferi o fluxo implantado e comparei o hash de `src/vendor/idleterino/platforms/twitch.js` na release ativa com o arquivo local; ambos são `9c0cc4f66ff558762139b1c226962da16e5d985dfdbde80dc734f2ce71969c52`. `idle-francis.service` continua ativo. O log de captura, modo 600, registra apenas status e código numérico e não foi atualizado desde 9 de dezembro; não fiz uma nova tentativa autenticada.

**Resultado técnico:** o login do Linux já usa Chrome externo em perfil temporário e importa apenas os dois cookies Twitch necessários para a partição local. Firefox, Chrome sem o pipe, Xvfb e Xorg/NVIDIA também já foram tentados sem sucesso. A documentação da Twitch suporta as versões recentes de Chrome e Firefox sem restringir o sistema operacional, mas não oferece uma correção publicada para o 5025 neste caso. PKCE e Device Code fornecem tokens para APIs documentadas; não criam uma sessão web nem substituem a consulta privada que o módulo usa. Não encontrei mudança de código segura e fundamentada para implantar; nenhum release foi criado e o estado de contas/configuração não foi alterado.

**Próximo passo:** manter a #29 aberta e pedir à Twitch um diagnóstico oficial para Chrome/Linux neste host com a captura anterior redigida. Não repetir a mesma tentativa até haver uma hipótese nova ou orientação concreta do suporte. A análise consolidada está em [twitch-login-linux.md](research/twitch-login-linux.md); as diretrizes de recompensas da Twitch também limitam o uso de automação para Channel Points e Drops.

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

## Menu móvel com resumo das contas — issue #34 — 11 de dezembro de 2026

**Implementação:** o painel agora abre no menu com o fundo, a paleta e as fontes do menu principal. Lista os grupos e as contas locais do Ubuntu, resumos disponíveis por integração, estado da página e memória por conta. A faixa geral mostra contagem de páginas abertas, economia efetiva e RAM dos renderizadores do Ubuntu. Configurações mostra o computador ativo, permite a troca confirmada em duas etapas e repete os indicadores de economia e RAM. A tela móvel não incorpora a área de trabalho remota nem oferece ações para abrir contas. Quando Windows é o computador ativo, o painel continua mostrando somente os dados locais do Ubuntu.

**Validação visual local:** home e Configurações foram conferidas em uma moldura de celular de 390 × 844 px, com dados fictícios. As duas telas renderizaram com a navegação de entrada/volta, e a lista não oferece clique para abrir contas. A revisão do proprietário no atalho real do Chrome Android continua pendente.

**Validação técnica e deploy:** `npm run build`, `node --check src/panel/panel.js`, compilação de `check-panel.py` e `git diff --check` passaram. A release `/home/jonfrancis/idle-francis/releases/mobile-menu-20261211-01` passou 62/62 testes, typecheck, três cenários de `test:game-load` e três de `test:game-shutdown`; o deploy terminou como `Deployment healthy`. `check-panel.py` confirmou HTTPS privado, tela e assets móveis, manifesto e ícones, WebSocket/VNC privado e retorno ao segundo plano após desconexão. O serviço está ativo e habilitado, `/health` retorna `ready` e `current` aponta para a release nova.

**Estado real após o deploy:** computador ativo Windows; o snapshot móvel refere-se ao Ubuntu, com 3 grupos, 7 contas, 0 sessões abertas, 0 MiB de renderizadores e modo econômico efetivo ligado. `Página aberta` confirma somente que uma página carregou, sem provar login ou progresso. Em 11 de dezembro, o proprietário inicialmente pediu a abertura direta do aplicativo; após conferir a versão móvel já em uso, corrigiu a decisão: manter o menu e acrescentar uma ação de retomada. A #34 foi reaberta para acompanhar essa mudança; a #35 foi substituída.

## Menu móvel do Ubuntu com retomada de contas — issue #34 — 11 de dezembro de 2026

**Decisão do proprietário:** manter o painel móvel que já funciona no Tailscale: resumo das contas Ubuntu, estado de economia e RAM, e configurações para computador ativo. A página não incorpora a área de trabalho remota. O pedido atual é acrescentar um único botão para o Ubuntu assumir e reabrir/recarregar todas as contas.

**Implementação:** o botão **Retomar no Ubuntu** aparece na home móvel, junto do resumo das contas. Com Windows ativo, pede confirmação, solicita a parada coordenada e deixa o Ubuntu reabrir todas as contas após a confirmação. Com Ubuntu ativo, recarrega as sessões abertas e inicia as paradas. A página mostra o progresso e eventuais falhas. A operação pode interromper ações não salvas; o login feito em outra aba do celular não é transferido, e uma sessão Ubuntu invalidada pelo jogo pode pedir autenticação novamente. O acesso privado pelo Tailscale e o gateway VNC de loopback permanecem.

**Validação técnica e deploy:** a release `/home/jonfrancis/idle-francis/releases/mobile-reload-20261211-02` foi construída da versão ativa e implantada com sucesso. O fluxo passou 64/64 testes, typecheck, build, três cenários de `test:game-load` e três de `test:game-shutdown`; o deploy terminou como `Deployment healthy`. Depois da troca, o serviço estava ativo e habilitado, `/health` retornou `ready`, e as portas 43178, 6089 e 5909 permaneceram em loopback. `check-panel.py` confirmou o painel móvel e seus assets, o botão `reload-all-accounts`, o handler `/api/accounts/reload-all`, o manifesto e ícones, o gateway VNC privado e o retorno ao segundo plano. Na tela HTTPS aberta pelo navegador, a home manteve o resumo Ubuntu e exibiu **Retomar no Ubuntu**. A ação não foi acionada durante a validação para evitar encerrar sessões em uso.

**Uso real e próximo passo:** falta confirmar o botão no atalho real do celular e revisar o resultado após tocar nele. O deploy e os estados `running` não comprovam login ou progresso dos jogos. Manter a issue #34 aberta até essa revisão.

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

O usuário autorizou prosseguir ciente do risco dos termos oficiais, que proíbem automação externa não autorizada. Essa aceitação do proprietário foi registrada; não há autorização expressa do operador do jogo. Em 10 de dezembro, por pedido do proprietário, a preferência individual foi removida: todas as contas Grand Line existentes são migradas para ativa, e contas novas ou grupos convertidos para Grand Line também ficam ativas.

Em todas as contas Grand Line, a automação só tenta entrar na origem HTTPS exata `grandline.idleverse.online`, se `sessionStorage` contiver o token restaurado `gla.token`, o formulário `.auth-card` não estiver visível e houver exatamente um controle visível, habilitado e com texto normalizado exatamente igual a **Jogar**. Aceita um botão ou um link interno para `/play/index.html`; ignora links externos, **Jogar agora**, login e cadastro. A tentativa é limitada a 60 verificações de 500 ms após o carregamento; não há mais controle individual para desligar essa entrada na interface.

**Validação técnica:** `npm run typecheck`, `node --check src/renderer/renderer.js`, `git diff --check` e validação de sintaxe/caminho autenticado do script injetado passaram. No Ubuntu, a release `/home/jonfrancis/idle-francis/releases/grand-line-entry-20261208` passou `npm test` (46/46), typecheck, três cenários de carregamento e três de encerramento do Electron. `idle-francis.service` ficou ativo e habilitado, `/health` retornou `ready`, `current` aponta para a release e `check-panel.py` passou. No Windows, o pacote está em `release/grand-line-entry-20261208/Idle Francis-win32-x64/IdleFrancis.exe` e o atalho da Área de Trabalho aponta para ele. Os processos que já estavam abertos continuam usando `release/hunt-xp-retry-20261208` até o encerramento normal e a reabertura do aplicativo.

**Estado na captura inicial, antes da correção:** em 8 de dezembro, o proprietário confirmou por captura que as opções estavam marcadas nas duas contas. A sessão mostrada continuava na página inicial pública, antes de entrar no jogo. A instalação e a saúde do painel não demonstravam que o jogo aceitaria o clique. A autorização do operador continua sem registro; o proprietário decidiu prosseguir aceitando esse risco.

#### Correção do clique em Jogar — 8 de dezembro

O teste do proprietário mostrou a página inicial pública do Grand Line com **JOGAR** visível e as duas preferências marcadas. O botão do cabeçalho é um link `<a href="/play/index.html">`; a implementação anterior procurava somente `button` e `[role="button"]`, então não encontrava o alvo. O novo seletor também reconhece esse link, mas só quando o destino permanece na origem oficial e o caminho é `/play/index.html`, o texto é exatamente **Jogar** e não há formulário de autenticação visível.

**Reprodução e correção:** o teste focado falhou antes da alteração com `expected true, got false` no link interno e passou depois (3/3), cobrindo o link exato, a tela de autenticação e um link externo. `npm run typecheck`, `node --check src/renderer/renderer.js` e `git diff --check` passaram. O deploy Ubuntu `/home/jonfrancis/idle-francis/releases/grand-line-entry-link-20261208` passou 49/49 testes, typecheck e seis cenários Electron; o serviço ficou ativo/habilitado, `/health` retornou `ready`, `current` aponta para a release e `check-panel.py` passou.

O pacote Windows está em `release/grand-line-entry-link-20261208/Idle Francis-win32-x64/IdleFrancis.exe`; os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. As sessões Windows já abertas continuam na release anterior até serem encerradas e reabertas normalmente. Naquele momento, a confirmação real do clique com uma sessão restaurada ainda estava pendente.

#### Confirmação de uso real — 9 de dezembro

Depois da correção, o proprietário confirmou no chat que a automação funcionou. Não informou a conta usada nem detalhes adicionais do teste; o registro limita-se à confirmação recebida. O aceite do risco dos termos permanece distinto de qualquer autorização do operador do jogo.

## Remoção do Idleterino independente e do desktop legado — 9 de dezembro de 2026

**Pedido e confirmação do proprietário:** o proprietário informou que não usa mais a instalação independente do Idleterino no Ubuntu e pediu a remoção dela e do ambiente visual usado especificamente para acessá-la.

**Alteração operacional:** foram removidos o pacote Idleterino 0.3.44, os aplicativos centrais do XFCE e `xrdp`/`xorgxrdp`. Também foram apagados o autostart, o perfil `~/.config/Idleterino` (cerca de 387 MB), a cópia `~/.local/opt/Idleterino-0.3.32` (278 MB), as preferências XFCE, três scripts de suporte e a conta Linux dedicada `idleterino`, cujo diretório pessoal estava vazio. Não restaram repositório APT, pacote `.deb` em cache ou cadastro de inicialização. A simulação e o histórico do APT confirmaram a remoção direcionada de outros 41 pacotes antigos de XFCE, menus, X11 e compilador. Foram preservadas como instalação manual as dependências compartilhadas `libnotify4`, `xdg-utils`, `libpulse-mainloop-glib0`, `libflac12t64` e `libllvm20`.

**Validação técnica:** `dpkg-query` não encontrou os pacotes antigos; a conta e seu grupo foram removidos. `idle-francis.service` permaneceu ativo, `/health` retornou `ready`, o Tailscale Serve manteve o encaminhamento HTTPS privado e as portas 5909, 6089 e 43178 continuaram abertas em loopback. A execução final de `scripts/ubuntu/check-panel.py` parou no pré-requisito porque já havia um visualizador conectado (`viewing=true`); ela não desconectou nem alterou a sessão. O script havia passado após a primeira remoção, antes da purga adicional. A validação confirma a saúde operacional observada, não login ou progresso em jogos.

**Limite da limpeza:** não foi executado `apt autoremove` amplo; a simulação anterior listava 126 pacotes, inclusive utilitários sem relação direta com o desktop antigo. As pastas `src/vendor/idleterino` continuam no projeto porque atendem à integração Twitch/Kick do próprio Idle Francis. A issue [#27](https://github.com/JonFrancis/idle-francis/issues/27) registra o resultado operacional.

## Diagnóstico de consumo de RAM no Windows — 9 de dezembro de 2026

**Medição inicial:** com quatro contas PokéIdle e duas contas Grand Line em execução, a soma de `WorkingSet64` dos processos do Idle Francis ficou em 5,05–5,08 GB e a soma de `PrivateMemorySize64` em 4,23–4,26 GB durante seis amostras em 16 segundos. A soma de working sets pode contar memória compartilhada mais de uma vez, e memória privada comprometida não equivale à RAM física residente. A amostra posterior de `Private Working Set` abaixo é melhor para estimar RAM física privada. O Brave ficou em 3,35–3,43 GB de working set somado e 2,75–2,81 GB privado; além da mesma ressalva de soma, os workloads não são equivalentes.

**Distribuição observada:** 17 processos renderer somaram cerca de 4,11 GB de working set; o processo GPU, 0,65 GB; o processo principal, 0,24 GB. A amostra curta não mostrou crescimento, então não confirma vazamento. O CSV de FPS da AMD não identificou processo nem FPS (todas as amostras `N/A`) e não relaciona a pausa ao Idle Francis.

**Mapeamento por conta em amostra posterior:** um renderizador principal por conta somou 2,35 GB de working set e 2,07 GB privados (0,27–0,65 GB residentes por conta). Os 11 renderizadores restantes somaram 1,41 GB residentes e 0,58 GB privados. O total residente mudou entre as capturas, enquanto a soma privada dos renderizadores permaneceu perto de 2,65 GB; as linhas de comando não identificaram os 11 processos como processos de extensão, o que não exclui scripts de extensão nos renderizadores das contas.

**Fatores de arquitetura confirmados:** existe um `WebContentsView` por conta ativa, com uma partição persistente isolada por conta. Ao alternar, o app remove a view do layout e mantém o `WebContents`; parar a conta é que o fecha. Cada grupo PokéIdle recebe duas extensões por padrão, e o gerenciador carrega as extensões em cada sessão/partição. As quatro contas PokéIdle, portanto, carregam as duas extensões em quatro contextos. Isso é custo que cresce com as contas e extensões ativas, mas os tamanhos dos pacotes no disco não medem sua memória em execução.

**Candidato para a pausa na Hunt, ainda sem perfil:** a automação interna da Hunt instala uma `MutationObserver` em toda a árvore do documento em cada sessão PokéIdle; a cada lote de mutações, agenda uma verificação por `requestAnimationFrame`. A verificação mede layout e tenta posicionar o controle. Isso pode acrescentar trabalho quando a página do jogo atualiza o DOM, mas ainda não há perfil que demonstre que cause a pausa de um segundo ou explique o consumo de RAM.

O throttling em segundo plano limita timers/animações, mas não descarrega a memória da página. Isso explica a retenção observada, sem provar que ela cause a pausa. O tamanho da memória do processo principal continua pequeno frente aos renderizadores e GPU.

**Validação e próximo passo:** foi feita amostragem passiva de processos e revisão de código; não houve mudança de código nem teste funcional. O proprietário confirmou que as sessões do Windows precisam continuar progredindo em segundo plano; descarregar ou fechar os `WebContents` contraria o objetivo do app. A janela estava oculta na bandeja, então foi possível medir os processos ativos sem alterar as sessões. A issue [#30](https://github.com/JonFrancis/idle-francis/issues/30) acompanha a identificação e redução de overhead por conta, extensão e renderização sem interromper sessões.

### Janela oculta na bandeja — 9 de dezembro, 19:11

**Correção de estado:** fechar a janela do Windows esconde o Idle Francis na bandeja; não encerra o processo nem as sessões. A árvore de processos confirmou uma instância principal e as seis contas em execução. Portanto, a amostra abaixo foi feita enquanto o app já estava oculto, sem reabri-lo.

**RAM física privada e memória comprometida:** quatro capturas ao longo de 10 segundos encontraram 26 processos do Idle Francis, `Private Working Set` de 2,67–2,70 GB, soma do `Working Set` de 5,59–5,61 GB e `Private Bytes` de 4,91–4,94 GB. A soma do `Working Set` inclui páginas compartilhadas em vários processos e pode contar a mesma RAM mais de uma vez; o `Private Working Set` (cerca de 2,7 GB) é a medida mais útil aqui para RAM física privada. O número de processos variou em relação à amostra anterior, então as duas séries não são comparação controlada.

**Efeito de congelar páginas:** hoje, ao esconder a janela, o app já aplica throttling de timers/animações aos `WebContents` e mantém as sessões vivas. O estado congelado do Chromium para timers e callbacks de rede/JavaScript; o estado descartado é que remove a página da memória e exige recarga. Congelar pode reduzir atividade de CPU, mas não há base para esperar uma redução grande de RAM mantendo a lógica local do jogo ativa. Não foi aplicado congelamento.

**Próximo passo:** perfilar memória e tarefas longas com todas as sessões ativas; avaliar otimizações que preservem a execução em segundo plano.

### Twitch e Kick ocultas — verificação de memória, 9 de dezembro

**Comportamento no código:** não abrir a janela **Twitch e Kick** não desliga a coleta. Quando uma plataforma está habilitada, cada módulo pode manter uma janela API e até duas janelas ocultas por conta para canais ao vivo; essas janelas carregam Twitch/Kick de verdade e usam `backgroundThrottling: false` para continuar reproduzindo e contabilizar o acompanhamento. Fechar a janela de controle também a esconde, em vez de destruí-la. Desabilitar a plataforma chama `stop()`, que fecha os watchers e a janela API.

**Configuração encontrada:** `channels.json` atualmente marca Twitch e Kick como desabilitadas, com duas contas por plataforma. Os arquivos individuais ainda guardam `farming=true`, 17 canais e limite de dois watchers; essas preferências não iniciam as janelas enquanto o módulo global está desabilitado. O arquivo global foi gravado às 19:15:24, depois do início do processo às 18:18:52.

**Medição antes/depois no mesmo processo:** às 19:11, antes da gravação da configuração global, havia 26 processos (21 renderizadores), 2,67–2,70 GB de `Private Working Set` e 4,91–4,94 GB de `Private Bytes`. Às 19:20, com a configuração global desabilitada, havia 13 processos (8 renderizadores), 1,55–1,56 GB de `Private Working Set` e 3,21–3,22 GB de `Private Bytes`. Os mesmos seis renderizadores das contas de jogo continuaram ativos, com os mesmos PIDs; a maior parte da queda ocorreu entre renderizadores sem ID de conta. A queda de cerca de 1,1 GB de RAM privada residente e 1,7 GB de memória comprometida coincide com a desativação e indica que os módulos/visualizadores Twitch e Kick eram um grande contribuinte. As duas plataformas foram desligadas juntas e a configuração anterior não foi capturada, então a divisão por plataforma e a causalidade exata ainda não estão isoladas.

**Estado atual e implicação:** o app mantém os seis jogos rodando em segundo plano; Twitch e Kick estão desabilitadas globalmente. Se o usuário quiser voltar a farmar canais, fechar a janela de controle não basta para interromper os players ocultos; é preciso desligar o módulo da plataforma. A contribuição da janela local de controle que fica escondida na bandeja não foi medida separadamente.

### Indicador de memória na aba Twitch/Kick — correção de leitura, 9 de dezembro

**Captura do proprietário:** o painel mostra `0 lives acompanhadas · 3026 MiB no aplicativo`, enquanto `Acompanhar automaticamente` está marcado. A interface calcula esses dois valores separadamente: as lives são `s.channels.filter(c => c.watching).length`; `memoryMB` vem de `app.getAppMetrics()` somando os working sets de todos os processos Electron. O mesmo número global é mostrado em Twitch e Kick; não é RAM daquela plataforma nem da aba.

**Conferência no Windows:** a soma atual dos `Working Set` dos processos do Idle Francis foi 3005 MiB, praticamente o valor da captura. O `Private Working Set` somou 1585 MiB; `Private Bytes`, 3276 MiB. Seis renderizadores de contas de jogo responderam por cerca de 1929 MiB de `Working Set` (1228 MiB privados residentes). Assim, os ~3 GB mostrados não significam que Twitch/Kick estejam usando ~3 GB; o indicador inclui jogos, GPU, interface, processos de Chromium e memória compartilhada.

**Estado dos controles:** a caixa `Acompanhar automaticamente` exibe a preferência persistida `config.farming`, não a quantidade de viewers ativos. A configuração global `channels.json` está com Twitch e Kick desabilitadas; o adaptador para os módulos, enquanto os arquivos por conta preservam `farming=true`. Por isso a caixa pode continuar marcada com zero lives. `Conectado como ...` indica a sessão autenticada salva, não que exista uma live sendo acompanhada. O agente não alterou nem reativou esses controles.

### RAM por conta e plataforma — pacote local de teste, 9 de dezembro

**Correção do indicador:** o total antigo da Twitch/Kick somava todos os working sets de `app.getAppMetrics()`, incluindo jogos, GPU e interface. Agora os jogos são associados ao PID do processo de renderização de cada `WebContentsView`; o total ao lado do grupo soma somente as contas daquele jogo que estão abertas. A linha de status de cada cartão mostra a conta individual. Os cartões mantêm a altura e a linha já existentes.

**Twitch e Kick:** cada módulo agora mede os PIDs das janelas que ele próprio cria, incluindo API, espectadores ocultos, loja e janelas temporárias. Os botões de plataforma somam suas contas; os botões de conta e o painel mostram o valor individual. Assim, zero lives pode aparecer junto de RAM usada pela janela API, sem atribuir a essa plataforma a memória dos jogos. As opções de acompanhamento não foram alteradas.

Os valores são a soma do working set residente dos renderizadores associados, em MiB (com apresentação compacta em GiB acima de 1024 MiB). Páginas compartilhadas pelo Chromium podem aparecer em mais de um processo; GPU e outros processos compartilhados não são atribuídos a uma conta. Esta mudança corrige a leitura e não reduz, por si só, a RAM consumida.

**Validação técnica:** `npm run typecheck`, `node --check` nos quatro arquivos JavaScript alterados e `git diff --check` passaram. O pacote Windows foi criado em `release/ram-metrics-20261209/Idle Francis-win32-x64/`.

**Conferência visual da build — 9 de dezembro:** a primeira abertura pelo seletor do Windows apontou para o pacote antigo; depois de encerrar a instância, o executável do pacote novo foi iniciado pelo caminho completo e a janela confirmou o `app.asar` de `ram-metrics-20261209`. A lista exibiu as quatro contas PokéIdle em execução com aproximadamente 991 MiB (1,0 GiB) e as duas Grand Line com aproximadamente 1,1 GiB. Os cartões mostraram cerca de 234–271 MiB por conta nessa amostra; o valor varia entre atualizações. Twitch e Kick exibiram 0 MiB em cada plataforma e conta porque ambas estão globalmente desativadas e não mantêm janelas de acompanhamento. Nenhuma opção foi alterada.

Os testes automatizados não foram executados. A conferência de uso real pelo proprietário ainda está pendente. A investigação de pausas na Hunt e de oportunidades de reduzir memória continua na issue #30; esta entrega melhora a atribuição dos números, sem reduzir a RAM consumida.

### Pesquisa de congelamento e reabertura no Idleterino — issue #30 — 10 de dezembro de 2026

**Fontes:** leitura do branch `main` do [repositório público do Idleterino](https://github.com/ViinniSantoos/idleterino), sem executar o programa nem autenticar contas. A análise detalhada e as referências do Electron/Chromium estão em [idleterino-memory-reduction.md](research/idleterino-memory-reduction.md).

**“Congelar” é visual:** o Idleterino salva uma miniatura JPEG (no comando manual), remove a `WebContentsView` do layout e a recoloca ao descongelar. O mesmo `webContents` permanece vivo; esse código não suspende JavaScript, não encerra o renderer e não recarrega o jogo. A checagem de congelamento automático é opcional e desligada por padrão. O Idle Francis já remove views ocultas do layout e aplica throttling de timers/animações; a miniatura poderia reduzir composição visual, mas não há evidência de economia relevante de RAM.

**Alívio sem recarga:** a cada cinco minutos por padrão, o Idleterino pode simular pressão crítica de memória e pedir coleta de lixo a páginas estáveis em segundo plano. A rotina não mede um limite real de RAM e não recarrega as páginas. Comentários no código relatam reduções de heap em PokeIdle e em um player de vídeo, mas são medições do autor e não foram reproduzidas nesta análise.

**Reabertura por RAM:** uma opção separada, desligada por padrão, verifica a cada minuto o `workingSetSize` do renderer. Os limites configuráveis são 700, 900, 1200 ou 1500 MB; a conta precisa estar sem interação recente, respeitar dez minutos de cooldown e é reaberta uma por ciclo. A operação fecha o renderer e cria uma nova view na partição persistente da conta. Cookies e armazenamento persistente podem continuar, mas isso não preserva `sessionStorage` nem estado em memória ao criar uma view nova.

**Adequação ao Idle Francis:** a economia global já limita timers/animações em segundo plano e aciona modos específicos de PokéIdle e Grand Line. O requisito registrado na issue #30 é que todas as sessões continuem progredindo. Portanto, congelar callbacks ou reabrir automaticamente qualquer conta pode interromper caça, conexão ou estado não persistido. A pesquisa não comprova vazamento de memória nem que congelar reduza RAM. A reabertura automática precisa de validação por integração de jogo, inclusive autenticação e retomada de progresso, antes de ser habilitada.

**Próximo passo:** perfilar memória por renderer em uma carga estável. Como candidato inicial menos disruptivo, avaliar coleta de lixo nas sessões estáveis em segundo plano, medindo antes e depois sem fechar a view. O CDP documenta a notificação simulada de pressão como afetando processos, portanto é preciso confirmar o escopo antes de assumir que ela é isolada por conta. Manter a reabertura por limite como opção futura, desligada por padrão e condicionada à validação real de cada jogo. Nenhuma sessão foi congelada, recarregada ou encerrada nesta pesquisa; não houve mudança de código nem testes.

### Lives Twitch em segundo plano — issue #30 — 10 de dezembro de 2026

**Implementação examinada:** o ADR 0004 fixa os módulos do Idleterino no commit `885fe7631d175d0ac1f22ada7cbe8995329e205c`. Cada canal acompanhado usa um `BrowserWindow` próprio de 480×270, transparente, sem foco e fora da barra de tarefas. O áudio fica mudo; o modo padrão abre o player real da Twitch; `backgroundThrottling` fica desligado e `main.ts` adiciona `disable-background-media-suspend`. A live continua tocando, embora não apareça na tela. O player é recarregado a cada três horas para limitar o crescimento de memória observado nas páginas longas. Referências: [módulo Twitch](../src/vendor/idleterino/platforms/twitch.js#L148), [criação do player oculto](../src/vendor/idleterino/platforms/twitch.js#L1779) e [configuração do Electron](../src/main/main.ts#L60).

**Qualidade:** o padrão `lowQuality` é `true`, e os dois perfis locais da Twitch também salvam `true`. O módulo intercepta respostas HLS `.m3u8` e, quando há mais de uma variante de vídeo no manifesto mestre, conserva a de menor largura de banda; o comentário do código identifica o resultado esperado como 160p. Isso não comprova a resolução de uma reprodução específica: se o manifesto não tiver alternativas ou a interceptação falhar, o módulo deixa a resposta seguir. O estado interno lê `videoHeight`, mas a tela de canais não exibe esse valor. A qualidade baixa reduz o fluxo de vídeo; o player, a página da Twitch e o renderer continuam vivos.

**Concorrência:** `maxWatchers: 2` é um limite por perfil Twitch, não um limite global. A instalação tem dois perfis habilitados em configuração, cada um com limite salvo em 2. Se ambos forem habilitados, autenticados e tiverem canais elegíveis ao vivo, a configuração permite até quatro players ocultos simultâneos. O rodízio troca os canais dentro de cada perfil.

**Estado atual e limite da medição:** às 11:23 de 10 de dezembro, `channels.json` tinha Twitch e Kick globalmente desabilitadas. Os dois arquivos Twitch ainda salvavam `farming=true`, `lowQuality=true`, limite 2 e 17 canais; essas preferências ficam inativas enquanto a plataforma está desligada. Às 11:27, a árvore do processo tinha 24 processos, incluindo 19 renderizadores, com cerca de 3.787 MiB de `Private Working Set` no total (3.060 MiB nos renderizadores). Essa amostra é do Idle Francis inteiro e não mede um player: com os módulos de canal desabilitados, ela não serve para atribuir RAM à Twitch. Não foi possível verificar uma live real nem confirmar 160p na instalação atual.

**Próximo passo:** manter `lowQuality` ligado e medir com a Twitch habilitada em uma execução controlada: um perfil com um player; depois dois, mantendo a mesma carga do app. Registrar memória residente privada por processo, `videoHeight`, player tocando e ganho de pontos. Só então experimentar `backgroundThrottling=true` em um player; a documentação do Electron diz que esse ajuste afeta timers, animações e a Page Visibility API, sem prometer redução de RAM, então o crédito de pontos precisa continuar confirmado. Não alterei configurações nem habilitei lives para fazer essa medição.

## Estudo visual da home genérica — issue #31 — 9 de dezembro de 2026

**Direção escolhida para explorar:** o proprietário prefere seleção de jogos, composição assimétrica e um roxo mais forte. Não quer a convenção de tela de título com nome do aplicativo e descrição genérica, pois já conhece o próprio app. Uma peça pixel art pode ser o único foco visual, desde que não torne a composição quadrada; uma proposta também deve testar a ausência de arte.

**Protótipo:** três variações estão na worktree local `codex/home-phase-prototype`, em `src/renderer/home-prototype.html`, servidas em `http://127.0.0.1:4179/` pelo script `npm run prototype:home`. A página oferece A — seleção lateral com arte pixelada; B — pôster editorial assimétrico com arte; C — composição aberta assimétrica sem arte. Todas usam nomes, contas, níveis, estados e métricas fictícios; a prévia não consulta nem altera a biblioteca real e não decide os campos finais dos jogos. Nenhuma tela do app foi alterada.

**Conferência visual:** as três variações foram observadas em desktop a 1366 × 900 e em celular a 390 × 844. Nos três estados móveis, `document.documentElement.scrollWidth` mediu 375 px para viewport de 390 px, sem rolagem horizontal. A navegação entre propostas funciona. A prévia sugere uma home de consulta; não há ações de jogo ligadas aos dados fictícios.

**Limites naquele momento:** a conferência validava apenas o protótipo e suas dimensões, sem testar a home real nem dados de sessão, nível ou RAM. Nenhuma tela do app tinha sido alterada; a escolha da direção e a implementação continuavam pendentes. Em 9 de dezembro, o proprietário enviou a referência HTML e pediu que ela se tornasse a home. A pesquisa de referências está em [home-visual-directions.md](research/home-visual-directions.md).

**Histórico:** as três propostas anteriores foram rejeitadas por parecerem genéricas e quadradas, com excesso de caixas, degradês, fontes e cores que não agradaram. A worktree, branch e servidor daquelas prévias foram removidos sem alterar o app.

## Implementação da home a partir do HTML — issue #31 — 9 de dezembro de 2026

**Resultado:** a home do renderer agora apresenta a biblioteca real em linhas selecionáveis, com nome e integração do jogo, contas cadastradas, quais sessões têm a página aberta e RAM residente por jogo e conta. A busca filtra os jogos cadastrados; os botões para adicionar um jogo e abrir suas contas usam os fluxos existentes. A home abre ao iniciar sem selecionar automaticamente um grupo. O nome do app e o item **Início (Jogos)** retornam à biblioteca.

**Escopo visual:** o tratamento roxo/vinho, a hierarquia compacta, a barra de memória e os itens de conta são usados na home. Na tela de jogo, a barra superior e o menu lateral repetem a navegação da home; a lista de contas e o botão Rotom Sniper ocupam a faixa central do cabeçalho. Configurações e a janela Twitch/Kick mantêm o design anterior.

**Pacote Windows e atalhos:** `npm run package:windows -- --preview=home-review-20261209` concluiu o build e gerou `release/home-review-20261209/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar apontam para essa release. A preferência existente para iniciar com o Windows estava ligada; o registro de inicialização agora aponta para o novo executável com `--background`.

**Conferência visual do pacote:** abri o executável gerado com um perfil separado em `%TEMP%\idle-francis-home-review-package-20261209`. Esse perfil contém três jogos fictícios e nove contas de demonstração, sem cookies nem sessões reais; a restauração de sessões está desligada nele. A home do pacote abriu e exibiu as linhas de jogos, contas, busca, memória e navegação. O processo real que já estava usando a release `ram-metrics-20261209` permaneceu aberto; nenhuma sessão foi encerrada ou migrada.

**Validação técnica:** o build do pacote, `node --check src/renderer/renderer.js` e `git diff --check` passaram. Testes automatizados não foram executados. A conferência visual confirma a renderização do pacote com dados fictícios, não autenticação ou progresso de jogo.

**Próximo passo:** o proprietário pode revisar a janela de demonstração que está aberta. Para usar a nova versão com os dados reais, encerre a instância antiga normalmente quando puder interromper as sessões e reabra pelo atalho atualizado; os dados reais permanecem no perfil original. O nível da conta (#22), o redesign das abas Twitch (#23) e a investigação de RAM (#30) continuam sendo tarefas separadas.

### Correção de responsividade da home em tela cheia — issue #31 — 9 de dezembro de 2026

**Captura do proprietário:** em tela cheia, o trilho de navegação e a lista de jogos se sobrepunham, e a barra superior continuava limitada ao centro. A causa foi a ordem dos estilos: o CSS específico da home carregava antes das utilidades Tailwind, que voltavam a aplicar `max-w-7xl`; ao mesmo tempo, o deslocamento da lista permanecia ativo.

**Correção:** `home-tailwind.css` agora carrega antes de `home.css`. Em janelas largas, a barra superior e o trilho ocupam a largura disponível, os controles globais ficam à direita, e a lista fica centralizada sem invadir a navegação. A largura da lista acompanha o espaço restante entre o trilho e as bordas.

**Pacote Windows:** `npm run package:windows -- --preview=home-responsive-fixed-20261209` concluiu o build e gerou `release/home-responsive-fixed-20261209/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar e a entrada de inicialização do Windows apontam para esse executável.

**Validação técnica e limite:** `node --check src/renderer/renderer.js` e `git diff --check` passaram. O novo pacote foi iniciado com uma cópia isolada de `games.json`, sem cookies e com restauração de sessões desligada; as sessões da instalação normal não foram encerradas. A captura anterior foi usada para corrigir a causa, mas a conferência visual em tela cheia após a correção ainda depende da confirmação do proprietário.

### Menu da home na tela de jogo — issue #31 — 9 de dezembro de 2026

**Pedido do proprietário:** ao abrir um jogo, repetir o menu superior e o menu lateral roxo da home. Mostrar o nome do jogo, as contas e o botão Rotom Sniper na faixa entre a marca da home e os indicadores globais de RAM/economia. Manter **Editar grupo**, **Excluir grupo** e a ação de conta/limite no cabeçalho da área do jogo.

**Implementação:** a navegação lateral da home permanece visível junto do cabeçalho superior compartilhado; a antiga lateral do shell é substituída nesse modo. A lista de contas e o Rotom Sniper ficam no centro do cabeçalho, preservando seleção/abertura de conta, renomear, remover, entrada automática do Grand Line e a abertura do Cockpit para a conta em foco. Em janelas estreitas o cabeçalho usa duas linhas e o conteúdo do jogo começa abaixo dele. Configurações e Twitch/Kick não foram redesenhadas.

**Pacote Windows:** `npm run package:windows -- --preview=game-header-sidebar-20261209` concluiu o build e gerou `release/game-header-sidebar-20261209/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar apontam para esse executável.

**Prévia e validação técnica:** a prévia foi iniciada com cópia isolada dos dois jogos e seis contas do `games.json`, sem cookies nem tokens, com restauração de sessões e inicialização do Windows desligadas nesse perfil. As sessões da instalação normal não foram encerradas. `node --check src/renderer/renderer.js`, `git diff --check` e o build do pacote passaram; testes automatizados não foram executados. O proprietário parou a inspeção automatizada e pediu para revisar a prévia diretamente. A revisão visual da lateral e a confirmação do proprietário seguem pendentes.

**Próximo passo:** o proprietário deve conferir a janela da versão `game-header-sidebar-20261209` e dizer se a navegação e a faixa de ações ficaram no lugar esperado. Manter a issue aberta até essa revisão.

### Ações da home e do jogo — issue #31 — 9 de dezembro de 2026

**Ajustes pedidos:** remover o status “Runtime local” e suas indicações de Windows/economia; remover o lápis de renomeação, usando duplo clique no nome da conta para abrir o formulário atual; deixar a exclusão do grupo somente na home, com uma lixeira pequena junto de **Abrir**; e trocar o botão **Adicionar Jogo** para **Adicionar conta** na tela de jogo. O botão de adicionar conta permanece disponível; quando o limite aplicável já tiver sido atingido, ele mostra o aviso ao ser acionado. **Editar grupo** continua na faixa de ações do jogo.

**Pacote Windows:** `npm run package:windows -- --preview=game-header-actions-20261209` concluiu o build e gerou `release/game-header-actions-20261209/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar apontam para essa versão.

**Prévia e validação técnica:** a janela foi aberta com dois jogos e seis contas em perfil isolado, sem cookies/tokens, com restauração de sessões e inicialização desligadas nesse perfil. Nenhuma sessão real foi encerrada. `node --check src/renderer/renderer.js`, `git diff --check` e o build passaram; testes automatizados não foram executados. A revisão visual desta rodada está pendente com o proprietário.

**Próximo passo:** o proprietário deve abrir um jogo na prévia e conferir o botão **Adicionar conta**, as ações do grupo e a renomeação por duplo clique. Manter a issue aberta até confirmar.

### Seleção e edição pelo menu lateral — issue #31 — 9 de dezembro de 2026

**Ajustes pedidos:** mover **Editar grupo** do detalhe do jogo para um lápis junto de cada grupo nos menus laterais; marcar como ativo somente **Início (Jogos)** na biblioteca e o jogo escolhido no detalhe; e selecionar a primeira conta cadastrada como padrão quando o jogo ainda não tem uma conta em foco. O cartão da conta selecionada usa o mesmo destaque vinho/dourado da navegação. O nome da conta e o estado da sessão parada/aberta cresceram para aproveitar melhor o cabeçalho. Selecionar o jogo não inicia uma sessão automaticamente; abrir a conta continua sendo uma ação explícita.

**Pacote Windows:** `npm run package:windows -- --preview=game-sidebar-edits-20261209` concluiu o build e gerou `release/game-sidebar-edits-20261209/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar apontam para essa versão.

**Prévia e validação técnica:** a prévia foi aberta com dois jogos e seis contas num perfil isolado, sem cookies/tokens e sem restauração de sessões. `node --check src/renderer/renderer.js`, `git diff --check` e o build passaram; testes automatizados não foram executados. A conferência da seleção do jogo e da conta padrão ainda depende da revisão manual do proprietário.

**Próximo passo:** abrir um jogo pela lista lateral na janela da prévia e confirmar os destaques, o lápis e a leitura dos nomes/estados das contas. Manter a issue aberta até confirmar.

### Local atual, contas e ações na home — issue #31 — 10 de dezembro de 2026

**Correção pedida pelo proprietário:** o único item selecionado no menu lateral passa a identificar a tela atual: **Início** na biblioteca ou o nome do jogo na tela de jogo. Os jogos não aparecem também como links individuais na navegação, e não há um botão separado para voltar ao início. O logotipo continua levando à home.

**Ajustes entregues:** o cabeçalho de jogo mostra até quatro contas sem rolagem horizontal em janelas largas. O cartão selecionado mantém o destaque; os outros só mostram contorno e fundo ao passar o mouse. Os cartões ficaram mais baixos, com a barra de rolagem preservada para janelas estreitas. **Editar grupo** fica agora num lápis junto das ações **Abrir** e excluir na linha do jogo, somente na home; não aparece na lateral.

**Pacote Windows:** `npm run package:windows -- --preview=game-current-nav-20261210` gerou `release/game-current-nav-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar foram atualizados e verificados contra esse executável.

**Validação técnica:** o build, `node --check src/renderer/renderer.js` e `git diff --check` passaram. A prévia maximizada foi aberta com uma cópia isolada do `games.json` de demonstração (dois jogos e seis contas), sem cookies/tokens e com restauração de sessões desligada. Nenhuma sessão real foi encerrada. Testes automatizados não foram executados.

**Próximo passo:** o proprietário deve conferir visualmente o item de local atual, as quatro contas, o hover e as ações na home. A aceitação visual ainda está pendente; manter a issue aberta.

### Posição fixa e estado das contas — issue #31 — 10 de dezembro de 2026

**Novo ajuste pedido:** ao abrir um jogo, o menu lateral deve manter a mesma posição e largura da home, e o fundo deve continuar com a mesma aparência roxa. Nos cartões de conta, substituir o texto de sessão por um quadrado ao lado do nome: verde para sessão aberta, amarelo durante abertura/fechamento e vermelho para parada ou falha. A linha abaixo continua mostrando a RAM.

**Implementação:** o trilho usa o mesmo ponto de alinhamento e a mesma largura da navegação da home nos tamanhos de janela suportados. A camada e a área vazia do jogo ficaram transparentes para preservar o fundo da home. Os cartões mostram o indicador de estado junto ao nome e apenas a leitura de RAM na linha inferior; o estado permanece acessível no rótulo e na dica do quadrado.

**Pacote e validação técnica:** o pacote `release/game-current-nav-20261210/Idle Francis-win32-x64/IdleFrancis.exe` foi atualizado. O build, `node --check src/renderer/renderer.js` e `git diff --check` passaram. A prévia maximizada foi reaberta com dois jogos e seis contas num perfil isolado, sem cookies/tokens e com restauração desligada. Nenhuma sessão real foi encerrada; testes automatizados não foram executados.

**Próximo passo:** o proprietário deve conferir manualmente a posição da lateral, o fundo e as cores dos indicadores. A aceitação visual segue pendente; manter a issue aberta.

### Fundo quadriculado fixo em todas as telas — issue #31 — 10 de dezembro de 2026

**Correção pedida:** manter o fundo quadriculado roxo da home em todas as telas do app, inclusive atrás da navegação lateral e da seção **Streams & Drops** ao abrir um jogo.

**Implementação:** o fundo foi movido para a raiz do documento, com fixação à janela. A home, o shell e a lateral deixam o fundo global aparecer, em vez de pintarem outra camada sólida sobre ele.

**Pacote e validação técnica:** `npm run package:windows -- --preview=home-static-background-20261210` gerou `release/home-static-background-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar foram atualizados e verificados. Build, `node --check src/renderer/renderer.js` e `git diff --check` passaram. A prévia maximizada está aberta em perfil isolado, com dois jogos de demonstração e restauração de sessões desligada; nenhuma sessão real foi encerrada. Testes automatizados não foram executados.

**Próximo passo:** o proprietário deve confirmar visualmente que o quadriculado continua atrás da lateral e das áreas das demais telas. Manter a issue aberta até essa confirmação.

### Seleção simplificada e entrada do Grand Line — issue #31 — 10 de dezembro de 2026

**Ajustes pedidos:** remover a barra amarela da seleção, não repetir o nome do jogo no cabeçalho e retirar o controle individual **Entrar automaticamente após restaurar** dos cartões do Grand Line.

**Implementação:** o destaque selecionado conserva a borda e o fundo roxos, sem barra lateral amarela. O nome do jogo fica só no item de local atual da navegação. A entrada automática em **Jogar** fica ativa para contas Grand Line existentes e novas; a biblioteca migra contas salvas e também ativa a regra ao converter um grupo para Grand Line. O controle visual e o endpoint de alteração individual foram removidos. O clique continua condicionado a sessão autenticada, origem oficial e botão **Jogar** esperado. A integração mantém o aviso de termos.

**Termos do jogo:** os [termos oficiais do Grand Line](https://grandline.idleverse.online/termos.html) proíbem automação externa não autorizada. O código conserva as verificações de sessão já autenticada e botão exato; isso não representa confirmação de autorização pelo jogo.

**Pacote e validação técnica:** `npm run package:windows -- --preview=game-simplified-header-20261210` gerou `release/game-simplified-header-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e Menu Iniciar foram atualizados. Build, `node --check src/renderer/renderer.js` e `git diff --check` passaram. A prévia maximizada está aberta em perfil isolado com dois jogos e seis contas de demonstração e restauração desligada; nenhuma sessão real foi encerrada. Testes automatizados não foram executados.

**Próximo passo:** o proprietário deve confirmar visualmente a simplificação do cabeçalho e dos destaques. Manter a issue aberta até a revisão.

### Configurações com a moldura da home — issue #31 — 10 de dezembro de 2026

**Pedido:** reaproveitar em Configurações o fundo quadriculado, o cabeçalho, a navegação lateral e as fontes da home, mantendo as funções e os conteúdos atuais da tela.

**Implementação:** Configurações usa a mesma moldura fixa; o local atual da lateral passa a mostrar **Configurações**, e a linha duplicada do item de sistema some enquanto essa tela está aberta. Abas, cartões, campos e estados de extensão receberam as cores e a tipografia da home. **Adicionar Jogo** no cabeçalho continua abrindo o cadastro de jogo, mesmo se a tela tiver sido aberta a partir de um jogo selecionado. A última correção mantém a lateral aprovada e prende RAM, economia global e **Adicionar Jogo** no lado direito do cabeçalho, deixando a marca à esquerda.

**Pacote Windows:** `npm run package:windows -- --preview=settings-topbar-right-20261210` gerou `release/settings-topbar-right-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. Os atalhos do Desktop e do Menu Iniciar apontam para esse pacote.

**Validação técnica e visual:** build, `node --check src/renderer/renderer.js` e `git diff --check` passaram; testes automatizados não foram executados. A primeira prévia abriu em perfil isolado com apenas a estrutura de jogos copiada e restauração de sessões desligada. A captura da aba **Geral** confirmou fundo, lateral, cabeçalho e tipografia; ela também revelou o grupo de RAM/economia/Adicionar Jogo à esquerda, corrigido no pacote mais recente. Essa última versão não foi reaberta após o proprietário interromper a inspeção por computador; a janela já aberta ainda pode mostrar o pacote anterior. Nenhuma sessão real foi iniciada ou encerrada.

**Próximo passo:** reabrir pelo atalho atualizado e confirmar a posição dos itens no cabeçalho, além das abas **Computador ativo** e **Extensões**. Manter a issue aberta até essa revisão.

### Cópia literal do cabeçalho da home em Configurações — issue #31 — 10 de dezembro de 2026

**Correção pedida:** o cabeçalho de Configurações deve ser o mesmo da home, com a marca à esquerda e RAM, economia e **Adicionar Jogo** no lado direito. A lateral foi aprovada e permanece igual. Remover também o contorno extra que piscava ao mover o mouse.

**Implementação:** Configurações deixou de usar a classe compacta da tela de jogo. A mesma marcação e as regras normais do cabeçalho da home agora são usadas sem os ajustes responsivos extras de `header-only`; a lateral fixa foi mantida com a mesma posição. Removi a regra ampla de `:focus-visible` que acrescentava contornos aos controles de Configurações.

**Pacote e validação técnica:** `npm run package:windows -- --preview=settings-home-header-copy-20261210` gerou `release/settings-home-header-copy-20261210/Idle Francis-win32-x64/IdleFrancis.exe`, e os atalhos do Desktop e do Menu Iniciar foram atualizados. Build, `node --check src/renderer/renderer.js` e `git diff --check` passaram; testes automatizados não foram executados. O novo pacote aguarda reabertura e revisão visual do proprietário; a janela já aberta pode continuar carregando o pacote anterior.

**Aprovação:** em 10 de dezembro, o proprietário aprovou a tela e pediu que o trabalho fosse para `main`. O commit `bc1550b` foi publicado em `origin/main`; a issue #31 foi encerrada. Este registro substitui a pendência visual anterior.

**Próxima tarefa:** revisar visualmente os resumos do PokéIdle (#33) e do Grand Line (#32) durante sessões reais.

## Resumo por conta do PokéIdle — issue #33 — 10 de dezembro de 2026

**Definição aprovada pelo proprietário:** mostrar se a conta está caçando/ganhando XP ou parada/sem Hunt; quando parada, usar a duração que o próprio jogo exibe. Incluir nível do treinador, shinies vistos e capturados, drops raros da sessão e a melhor captura da Hunt atual. Captura shiny sempre fica acima de qualquer não shiny; entre capturas com o mesmo estado de shiny, usar a maior nota do jogo. O conteúdo de Grand Line continua sem decisão.

**Implementação:** o resumo é coletado em cada página PokéIdle a cada cinco segundos a partir do placar, da API da extensão e dos contadores/histórico locais da conta. O processo principal aceita somente eventos da janela da conta PokéIdle correspondente, sanitiza os campos e preserva a melhor captura durante recargas da mesma sessão. A home mostra o status por cor e os dados abaixo do nome da conta. Nenhuma tela interna do jogo ou resumo de outro jogo foi alterado. O nível (#22) foi incorporado ao cartão junto com estes dados.

**Deploy e validação Windows:** `npm run typecheck`, build/empacotamento canônico, `node --check src/renderer/renderer.js`, compilação sintática do script de coleta e `git diff --check` passaram. O executável atualizado está em `release/Idle Francis-win32-x64/IdleFrancis.exe`, e o atalho do Menu Iniciar aponta para ele. Quatro processos do pacote de prévia permanecem abertos; foram preservados, sem encerrar sessões. O commit `44fc293` foi publicado em `origin/main`.

**Deploy e validação Ubuntu:** a release `~/idle-francis/releases/pokeidle-summary-20261210-01` foi implantada pelo script documentado. Passaram 49/49 testes, typecheck e os cenários `test:game-load` e `test:game-shutdown`. `idle-francis.service` está ativo e habilitado, `/health` retornou `ready`, `check-panel.py` passou para HTTPS privado/WebSocket/VNC e o snapshot autenticado do painel reportou 6/6 sessões `running`, com `viewing=false`. Isso confirma páginas carregadas; não comprova login nem progresso do jogo. A configuração de restauração das seis contas foi preservada.

**Causa e correção do indicador:** a página podia informar uma Hunt ativa por `eu.huntSlug`, mas a coleta mantinha o estado como desconhecido quando `#eco-placar .eco-luz[data-estado]` faltava ou usava outro rótulo. Agora o rótulo é normalizado e uma Hunt identificada pela API aparece ativa, salvo quando o placar indica pausa/ausência de XP; estados explícitos de pausa, fora da Hunt e desconexão continuam distintos.

**Próximo passo:** o proprietário deve revisar o resumo com uma sessão real do PokéIdle e confirmar as cores/valores de Hunt ativa e parada/sem XP. Manter #33 aberta até essa confirmação. A implementação do resumo Grand Line e sua revisão visual seguem na #32.

**Acompanhamento Windows — 10 de dezembro:** após o proprietário reabrir o app e não encontrar o resumo, a inspeção confirmou que o processo ativo e o atalho da Área de Trabalho ainda apontavam para `release/settings-home-header-copy-20261210`, sem o código do resumo. O pacote canônico `release/Idle Francis-win32-x64` contém o resumo; o atalho do Menu Iniciar já apontava para ele, e o atalho da Área de Trabalho foi corrigido. A instância antiga foi preservada porque encerrar o app pode parar as sessões. **Falta:** quando puder encerrar as sessões, sair pelo ícone da bandeja e abrir pelo atalho corrigido; então revisar o resumo e validar seus valores em uma sessão real.

**Build Windows da correção — 10 de dezembro:** `npm run package:windows -- --preview=pokeidle-hunt-state-20261210` concluiu o build TypeScript e gerou `release/pokeidle-hunt-state-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. O marcador da nova regra foi localizado no `app.asar`; os atalhos da Área de Trabalho e do Menu Iniciar apontam para essa prévia. O processo ainda ativo está usando o pacote canônico anterior; ele não foi encerrado para preservar a Hunt e as sessões. Nenhuma suíte de testes foi executada nesta etapa.

**Deploy completo da correção — 10 de dezembro:** Ubuntu recebeu `~/idle-francis/releases/pokeidle-hunt-state-20261210-01`. O deploy passou 49/49 testes, typecheck e `test:game-load`/`test:game-shutdown`; `idle-francis.service` está ativo/habilitado, `/health` retornou `ready` e `check-panel.py` passou para HTTPS privado/WebSocket/VNC. No Windows, `npm run package:windows` gerou o pacote canônico `release/Idle Francis-win32-x64/IdleFrancis.exe`; o marcador da regra foi confirmado no `app.asar`, e os atalhos Desktop/Menu Iniciar foram atualizados para esse executável. A instância anterior foi encerrada e o app reaberto pelo pacote canônico. A home abriu com 0/4 contas PokéIdle em Hunt, então ainda falta validação visual com uma conta realmente caçando e outra parada/sem XP.

**Pokémon da Hunt ativa — 10 de dezembro:** a coleta agora associa `eu.huntSlug` ao Pokémon informado na lista `hunts` do evento `welcome` do próprio jogo. O catálogo da extensão fornece o `looktype`; o retrato pequeno é recortado do sprite servido pelo mesmo domínio do PokéIdle e enviado como PNG limitado/sanitizado ao resumo. A home mostra nome e imagem na mesma linha do estado da Hunt. O restante do resumo e os outros jogos não foram alterados.

**Validação técnica:** `npm test` passou com 52/52, `npm run typecheck`, `node --check src/renderer/renderer.js` e a compilação sintática do script injetado passaram. O pacote Windows de prévia foi gerado em `release/pokeidle-active-pokemon-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. Na conferência da janela Windows, o app antigo estava com 4/4 contas PokéIdle em Hunt e 6 sessões abertas; não reiniciei o processo nem interrompi as Hunts. A validação visual do novo pacote e do retrato em sessão real permanece pendente até uma reinicialização segura. Nenhum deploy Ubuntu ou commit foi feito nesta rodada.

## Resumo por conta do Grand Line — issue #32 — 10 de dezembro de 2026

**Definição aprovada pelo proprietário:** mostrar somente o nível da conta e se está caçando. Não incluir XP, dinheiro, abates ou outros detalhes. O status usa verde para caçando, vermelho para sem Hunt e amarelo enquanto o jogo ainda não informou o estado.

**Implementação:** cada página Grand Line lê o nível e o estado do HUD do jogo (`.gla-hud-level` e `.gla-hud-state`) a cada cinco segundos. O estado de caça vem do próprio HUD e não da página aberta nem da variação de XP/dinheiro/abates. A home mostra `Nv. N · Caçando` ou `Nv. N · Sem Hunt` por conta, e substitui o contador de páginas abertas por contas caçando. Nenhuma tela interna do jogo ou outro resumo foi alterado.

**Deploy e validação Ubuntu:** a release `~/idle-francis/releases/grandline-summary-20261210-test` foi implantada pelo script documentado. Passaram 56/56 testes, typecheck, `test:game-load` e `test:game-shutdown`. `idle-francis.service` está ativo e habilitado, `/health` retornou `ready`, e o snapshot autenticado confirmou host Ubuntu com 6/6 páginas abertas após a restauração. `check-panel.py` passou pelo HTTPS privado e handshake WebSocket/VNC sem enviar teclado ou mouse; a visualização retornou ao segundo plano e as 6 sessões continuaram abertas. A configuração de restauração permaneceu ligada. A revisão visual pelo proprietário ainda está pendente.

**Próximo passo:** o proprietário deve abrir a home pelo painel Ubuntu e conferir o nível e os estados de uma conta caçando e outra sem Hunt. Manter #32 aberta até essa confirmação.

### Ajuste do resumo de missões diárias — 22 de dezembro de 2026

**Pedido do proprietário:** reduzir o espaço ocupado pelas missões concluídas. Missões em andamento continuam mostrando nome, progresso e status. Missões concluídas mostram o nome e um check verde, sem números ou rótulo textual de conclusão; quando a recompensa ainda pode ser coletada, um alerta âmbar indica isso sem repetir a frase “recompensa pendente”.

**Implementação local:** a home e o Painel do Ubuntu renderizam os mesmos sinais. O ícone de conclusão e o alerta têm rótulos acessíveis. As expectativas do teste de resumo existente foram ajustadas.

**Deploy e validação Ubuntu — 22 de dezembro:** `npm test` passou com 87/87, `npm run typecheck` passou, e os três cenários de `test:game-load` e três de `test:game-shutdown` passaram. Depois que o proprietário fechou o visualizador, `check-panel.py` passou antes e depois da implantação. A release `/home/jonfrancis/idle-francis/releases/grandline-daily-missions-20261222-03` ficou ativa; `idle-francis.service` está ativo e habilitado, `/health` retornou `ready`, e o painel voltou ao segundo plano. `data` e `config` foram preservados. As releases anteriores foram removidas após a confirmação da nova release saudável.

**Atualização Windows — 22 de dezembro:** o código do commit `301ed71` foi empacotado no PCZIN com `npm ci` e `npm run package:windows` (Electron 45.6.0). O executável da versão 1.1.0 foi instalado em `C:\Users\targi\AppData\Local\Programs\Idle Francis\IdleFrancis.exe`; SHA-256 `D4C9575A5BA2B097940153A8D4C5A71C31EEA6660EFF3EB13E7970CAEAC204AB`. O atalho da Área de Trabalho continua apontando para esse caminho. A instalação anterior foi removida após conferir versão e hash; os dados do usuário fora da pasta de instalação não foram tocados.

**Próximo passo:** revisar em uma sessão real os estados em andamento, concluído e recompensa disponível. A revisão visual pelo proprietário continua pendente; manter #32 aberta até essa confirmação.

### Implementação conjunta dos resumos #32 e #33 — 23 de dezembro de 2026

**Grand Line:** quando a lista contém missões e todas estão completas com a recompensa coletada, a home e o Painel do Ubuntu substituem os cartões por **Todas as missões estão completas.** Se houver missão incompleta, estado desconhecido ou recompensa disponível, os dados existentes continuam visíveis.

**PokéIdle:** o nível aparece junto ao nome da conta. Ultra Balls e Golden Potions aparecem primeiro; Shiny usa `X/X` e some para contas com critério de Hunt Outland. A melhor captura mostra somente Pokémon e nota numérica. A seção de Drops raros aparece apenas para contas em Outland. A apresentação foi alinhada entre home e Painel do Ubuntu.

**Validação técnica:** `node_modules/.bin/tsx --test` passou com 89/89; typecheck, build TypeScript, sintaxe dos dois renderers e `git diff --check` passaram.

**Deploy:** a branch `feat/grandline-pokeidle-summaries` está instalada nos dois computadores. No Ubuntu, `current` aponta para `grandline-pokeidle-summaries-20261223-01`; o serviço está ativo e habilitado, `/health` respondeu HTTP 200 e `check-panel.py` passou após o restart. No Windows, o pacote foi instalado no caminho canônico e os hashes do executável e do `app.asar` coincidem com a release; a instalação anterior foi preservada para rollback. O aplicativo Windows permaneceu fechado.

**Próximo passo:** a revisão visual do resumo Grand Line continua na #32. O proprietário aprovou o resumo PokéIdle (#33), que foi encerrado; `running` não comprova autenticação nem progresso de Hunt.

### Confirmação da publicação dos resumos — 10 de dezembro de 2026

O código dos resumos está no commit `387ff3d` de `main`, já publicado em `origin/main`. Na primeira conferência, a release ativa era `~/idle-francis/releases/grandline-summary-20261210-test` e o SHA-256 de `src/main/games/grand-line-summary.ts` coincidia com o arquivo em `main`. Depois, a release `pokeidle-pass-1400-20261210-01` passou a ser a atual e contém os mesmos arquivos de resumo do PokéIdle e Grand Line que `main`. `idle-francis.service` está ativo e habilitado, `/health` responde `ready`, e a consulta autenticada confirmou o computador ativo Ubuntu com 6/6 sessões `running` e sem visualizador conectado. A configuração de computador ativo foi restaurada para Ubuntu após a checagem do pacote Windows.

No Windows, o executável canônico `release/Idle Francis-win32-x64/IdleFrancis.exe` existe, e os atalhos da Área de Trabalho e do Menu Iniciar apontam para ele. Não foi necessário gerar outro pacote nem repetir deploys; esta conferência não executou testes automatizados. A revisão visual do Grand Line e a confirmação de Hunt real continuam pendentes na #32.

## Cancelamento do Baú Diário do Grand Line — 10 de dezembro de 2026

O proprietário pediu para voltar o código ao estado anterior à tentativa e cancelou essa automação. As duas rodadas totalizaram 20 tentativas nas contas mAin e JaoFrango, sem confirmar crédito. O código do Baú Diário e seu agendador foram removidos; a release de cancelamento não fará nova tentativa à meia-noite. PokéIdle e a entrada automática do Grand Line permanecem fora deste cancelamento.

O estado persistido foi restaurado ao snapshot da primeira rodada, anterior à segunda tentativa. O backup criado durante a pausa da segunda rodada foi removido; o snapshot da primeira rodada permanece em `~/idle-francis/data/grand-line-daily-chest-schedule-20261210-batch1.json`. A issue #19 foi atualizada e permanece aberta para as outras automações registradas.

## Inicialização da release Windows da troca automática da Hunt — 10 de dezembro de 2026

**Sintoma e causa:** ao abrir a nova release pela Área de Trabalho, o processo novo encerrava com código 0 porque a versão anterior continuava executando em segundo plano e mantinha o bloqueio de instância única do Electron. A instância antiga não tinha janela principal visível; não houve evento de falha no log do Windows.

**Correção e validação:** com autorização do proprietário, encerrei a árvore dos sete processos da release antiga e abri `release/hunt-criteria-20261210/Idle Francis-win32-x64/IdleFrancis.exe`. O PID 30436 permaneceu respondendo, com janela visível intitulada **Idle Francis**. O atalho da Área de Trabalho e o do Menu Iniciar apontam para essa release. Esta verificação confirma a inicialização do app, não login ou progresso de Hunt.

**Próximo passo:** confirmar a preferência e uma troca real da Hunt no Windows quando uma conta estiver disponível para validação.

## Notificações móveis PokéIdle e Grand Line — issue #36 — 11 de dezembro de 2026

**Escopo aprovado:** monitorar somente as sessões Ubuntu. PokéIdle avisa após cinco minutos sem Hunt, captura de shiny confirmada, aumento da contagem de drop raro e voto disponível. Grand Line avisa somente após cinco minutos sem caçar. Desligar a troca automática de Hunt, por si só, não gera notificação. O app não vota automaticamente.

**Implementação:** o painel móvel permite inscrever/remover este celular em Configurações, mediante permissão do navegador. O Ubuntu monitora resumos das sessões e envia Web Push pelo service worker; a assinatura e a chave VAPID persistem no armazenamento Ubuntu restrito. Estados conhecidos sem Hunt precisam permanecer contínuos por cinco minutos; resumos desconhecidos ou desatualizados reiniciam essa medição. As contagens atuais de shinies capturados e drops viram baseline no início de cada sessão para não notificar acontecimentos anteriores. O voto é consultado a cada cinco minutos por `POST /idlehub/me` dentro da sessão autenticada do próprio PokéIdle; somente o estado booleano chega ao processo principal. A coleta de voto fica desligada no cliente Windows.

**Validação local:** `npm run typecheck`, `npm run build`, `node --check` para o script do painel e o service worker, compilação dos scripts de resumo gerados e `git diff --check` passaram. O carregamento CommonJS do `web-push` usado pelo Electron passou. Nenhum teste automatizado local foi executado antes do deploy.

**Deploy Ubuntu:** a release `~/idle-francis/releases/mobile-notifications-20261211-01` foi implantada pelo `scripts/ubuntu/deploy-release.sh`. Passaram os 64 testes (`npm test`), typecheck, os três cenários de `test:game-load` e os três de `test:game-shutdown`. `idle-francis.service` está ativo e habilitado, `/health` retornou `ready`, e `check-panel.py` passou pelo HTTPS privado, painel móvel, registro/configuração de push, service worker, WebSocket/VNC e retorno ao segundo plano, sem enviar teclado ou mouse. A chave e subscriptions ficam em `~/idle-francis/data/mobile-notifications/push-state.json`; o `stat` confirmou pasta `700` e arquivo `600`.

**Uso real ainda pendente:** o fluxo de permissão e a entrega de um evento ao celular não foram confirmados. O proprietário precisa abrir o painel no celular, entrar em **Configurações**, tocar em **Ativar neste celular** e conceder a permissão do navegador. Depois, confirmar o recebimento de uma notificação real. A página `running` não comprova Hunt, captura ou entrega de push.

## Restauração e teste de notificações móveis — issue #36 — 24 de dezembro de 2026

**Revisão da regressão:** o commit `143320e`, que sincronizou a versão do Ubuntu, removeu `mobile-push.ts`, `mobile-game-notifications.ts`, o service worker e as rotas/controles de inscrição. A `main` atual e a release Ubuntu `account-audio-gridline-light-20261224-01` não contêm esses componentes. Por isso, a documentação da implantação de 11 de dezembro descreve um estado histórico que deixou de estar instalado.

**Implementação e deploy Ubuntu:** o commit `ec458a0` na branch `fix/mobile-notification-test`, publicado em `main` com `b35bd95`, restaura o envio Web Push, a inscrição no painel e o monitoramento aprovado para PokéIdle e Grand Line. Configurações inclui **Enviar teste**, que envia a mensagem somente ao endpoint inscrito deste celular; não altera nem simula estado do jogo. O endpoint de teste exige a identidade do proprietário no Tailscale e limita novos pedidos a um por celular a cada 30 segundos. O resumo do Grand Line agora também emite atualizações periódicas no Ubuntu para o monitor conseguir verificar a continuidade dos cinco minutos sem Hunt.

**Validação local:** `npm test` passou com 101/101 testes; `npm run typecheck`, `npm run build`, `node --check` para o painel e service worker e `git diff --check` passaram. Os testes cobrem o envio somente ao endpoint informado, autorização, limite de repetição, atraso de cinco minutos e atualização periódica do resumo Grand Line.

**Validação do deploy:** a release `/home/jonfrancis/idle-francis/releases/mobile-notification-test-20261224-01` está ativa. `deploy-release.sh` passou os 101 testes, typecheck, três cenários de `test:game-load` e três de `test:game-shutdown`; `idle-francis.service` está ativo e habilitado, `/health` retornou `ready`, a configuração do painel confirmou `push_available=true` e `check-panel.py` passou no HTTPS privado e gateway VNC. O diretório de push está em modo `700` e o arquivo de estado em `600`, sem leitura do conteúdo. Antes do reinício, o painel reportou `viewing=false` e 0/7 sessões `running`; após o deploy, continua sem visualizador e saudável.

**Confirmação do proprietário:** o proprietário informou que o teste no celular funcionou. A entrega da mensagem sintética está confirmada; a chegada de avisos causados pelos eventos reais de Hunt, shiny, drop raro e voto ainda não foi observada. Manter a issue #36 aberta até validar esses eventos durante o uso.

## Resumo de baús e heróis do Valor Idle no Windows — 11 de dezembro de 2026

**Pedido do proprietário:** usar a mesma fonte dos outros resumos; mostrar todos os tipos de baú em uma faixa com imagem e quantidade; depois listar cada herói ativo em uma linha com imagem e nível.

**Implementação:** o resumo da home mostra Branco, Azul, Dourado, Vermelho e Masmorra juntos em uma linha, e cada herói da equipe ativa em uma linha separada com nível. O coletor usa imagens raster encontradas na própria página do Valor Idle quando disponíveis, valida e limita esses dados; a interface mantém abreviações de baú se uma imagem não estiver disponível. A tipografia herda a fonte padrão dos demais resumos. Nenhuma outra estatística ou ação do jogo foi incluída.

**Validação técnica e pacote Windows:** `npm run build`, os testes específicos do resumo Valor Idle e do estado de sessão e `git diff --check` passaram. O pacote `valoridle-summary-layout-20261211-02` foi gerado. SHA-256 do executável canônico instalado: `644E4F74E9BC0596932EA8F4587650EABDBF53BAA816D1AB161E15523216C7E4`.

**Instalação e confirmação visual:** o app Windows foi fechado, o executável usado pelo atalho da Área de Trabalho foi substituído e o app foi reaberto pelo mesmo atalho. Com uma sessão real do Valor Idle, a home mostrou a faixa de baús com ícones e quantidades e cinco linhas com retrato e nível. O arquivo de dados local `games.json` preservou o mesmo SHA-256 antes e depois da instalação. Em uma abertura anterior, a home mostrou o aviso de login até a sessão ser aberta novamente; após entrar na conta, o resumo apareceu. O proprietário autorizou a publicação deste layout em `main`.

**Falta e próximo passo:** nenhuma validação adicional do layout do Valor Idle foi identificada. A issue #32 permanece aberta para a revisão visual do Grand Line. O resumo PokéIdle da #33 foi aprovado e encerrado.

## Computador de execução por jogo — issue #38 — 14 de dezembro de 2026

**Pedido aprovado:** escolher Windows ou Ubuntu individualmente para cada jogo e manter a ação global para mover todos. As contas, autenticação e armazenamento permanecem locais em cada computador.

**Implementação e deploy Ubuntu:** os cartões do app e do painel móvel mostram a atribuição por jogo. A troca individual confirma a parada das contas na origem antes de iniciar as contas locais no destino. Inícios manuais e restauração seguem a atribuição, e a ação global transfere os jogos correspondentes em sequência. A release `game-host-per-title-20261214-01` passou 64/64 testes, typecheck, três cenários de carga, três de encerramento do Electron e `check-panel.py`; o serviço ficou ativo e `/health` retornou `ready`.

**Correção e pacote Windows:** após a primeira troca, o cliente rejeitou a resposta do Ubuntu porque aguardava a mudança do computador padrão durante uma transferência individual. A validação passou a aceitar a transição quando a atribuição e as chaves do jogo correspondem. A regressão do cliente, typecheck e build Windows passaram; o pacote corrigido foi instalado no caminho já usado pelos atalhos e aberto pelo atalho da Área de Trabalho.

**Validação da integração com `main` atual:** `npm test` passou com 68/68, incluindo testes novos de migração do estado anterior, transferência individual sem mover os outros jogos e troca global jogo a jogo após a confirmação de parada. `npm run typecheck`, `npm run build`, `node --check` nos scripts do app e painel, compilação sintática de `check-panel.py` e `git diff --check` passaram. Essa validação local não reinstala nem reimplanta o app já ativo.

**Estado real observado:** a coordenação terminou em `active`, sem transição pendente, computador padrão Ubuntu, Grand Line atribuído ao Windows e os demais jogos no Ubuntu. Os dois computadores registraram três jogos correspondentes. Esse estado comprova a transferência técnica, mas não autenticação nem progresso do Grand Line.

**Falta e próximo passo:** conferir a conta e o progresso do Grand Line no Windows. A issue #38 permanece aberta até essa revisão de uso real.

## Versão 1.0.0 e cabeçalho dinâmico

Na base atual da main, os 80 testes, o typecheck e o build passaram no Windows. A versão 1.0.0 foi validada visualmente no aplicativo Windows e a release do Ubuntu ficou ativa com health ready. Os testes da implantação anterior usaram a base local de 77 testes.

## Sincronização do servidor — 2026-12-20

Código da versão Ubuntu `ultra-focus-20261220-02` incorporado à main. TypeScript verificado, build concluído e 77 testes automatizados aprovados no Ubuntu. A interface Windows e o uso com contas reais exigem validação própria.

## Sincronização da biblioteca

Os testes automatizados validam a associação dos identificadores locais, a criação e remoção de contas, conflitos, limites e a autorização do endpoint privado. Os 84 testes passaram, incluindo um teste de criação nos dois sentidos com serviços simulados. A release 1.1.0 foi implantada no Ubuntu e o pacote Windows foi atualizado. A primeira sincronização real importou os três jogos e sete contas e confirmou os identificadores compartilhados. O painel privado respondeu e o serviço está habilitado com linger. O reboot completo e a autenticação em jogos reais seguem sem validação.

## Refinamento do resumo PokéIdle — issue #33 — 23 de dezembro de 2026

**Pedido:** manter nome e nível na primeira linha. Na segunda, remover o texto “Hunt ativa” e mostrar um quadrado verde quando a Hunt progride ou vermelho nos demais estados, seguido do sprite e nome do Pokémon e do tempo enquanto ativo. Abaixo, combinar Pokébolas e Poções; deixar a linha vermelha quando Ultra Balls ou Golden Potions estiverem abaixo de 1.000. Preservar Shiny, melhor captura e Drops raros abaixo dessa linha.

**Implementação:** a home e o Painel do Ubuntu usam a nova ordem. O sprite PNG embutido continua opcional e o CSP do painel agora permite imagens `data:`. As condições existentes de Shiny e Drops raros por Outland foram preservadas.

**Validação:** os testes específicos de resumo PokéIdle passaram (6/6), os testes do painel Ubuntu passaram (9/9), assim como `npm run typecheck`, `node --check` para os dois renderers e `git diff --check`. No deploy Ubuntu, `deploy-release.sh` passou 89/89 testes, typecheck, três cenários de carga e três de encerramento do Electron. `idle-francis.service` ficou ativo e habilitado; `current` aponta para a release abaixo, `/health` retornou `ready` e `check-panel.py` passou antes e depois da troca. A API do painel confirmou 7/7 sessões `running`, quatro estados PokéIdle `hunting` e nenhum visualizador conectado. Esses estados ainda não substituem a revisão visual do proprietário.

**Instalação Ubuntu:** `/home/jonfrancis/idle-francis/releases/pokeidle-summary-refinement-20261223-01` está ativa. A configuração existente, os dados e as preferências foram preservados; `restoreGameSessions=true` restaurou as sessões após o reinício.

**Instalação Windows:** o pacote foi construído no PCZIN e instalado lado a lado em `C:\Users\targi\AppData\Local\Programs\Idle Francis PokeIdle Preview\Idle Francis-win32-x64`. Os SHA-256 confirmados são `46AD65204DC615D009D1C50E20E01541843C797037C8FE29D576713586677F0A` para `IdleFrancis.exe` e `DA7A779A98550076FF1449C8F4BBA3EC63D88966135106F40A6B21DCF723711C` para `resources/app.asar`. A instância canônica já estava aberta na sessão interativa; quatro processos foram mantidos intactos. A prévia não foi lançada para não interromper as sessões em uso. Para testar, fechar a instância atual e executar o arquivo `IdleFrancis.exe` da pasta de prévia.

**Aprovação:** o proprietário aprovou a nova apresentação. A issue #33 foi encerrada; o código já estava publicado em `main` e instalado no Ubuntu e no Windows. A instalação Windows canônica mais recente e a release Ubuntu `game-small-window-layout-20261223-01` incluem essa implementação, então não foi necessário repetir build, deploy ou instalação. A aprovação não altera a observação técnica de que o estado `running` sozinho não comprova uma Hunt em progresso.

## Responsividade do jogo em janelas pequenas — issue #42 — 23 de dezembro de 2026

**Causa:** o cabeçalho de contas ocupa 110 px em janelas de até 1536 px. A variável que informa essa altura estava definida apenas no elemento `#home-screen`, mas a área do jogo é um elemento irmão e continuava usando o valor padrão de 66 px. A `WebContentsView` nativa começava acima do fim do cabeçalho e podia capturar cliques destinados à faixa de contas.

**Implementação:** a altura do cabeçalho passou a ser uma variável global compartilhada. Em janelas de até 1536 px, tanto o cabeçalho quanto a área do jogo usam 110 px; em telas maiores, ambos usam 66 px. A view do jogo fica abaixo da área de navegação de contas e o comportamento existente de resize continua usando os limites observados no DOM.

**Validação técnica:** teste de regressão CSS incluído na suíte; `node_modules/.bin/tsx --test test/*.test.ts` passou (90/90), `node_modules/.bin/tsc -p tsconfig.json --noEmit`, `node --check` dos renderers e `git diff --check` passaram.

**Implantação Ubuntu:** a release `/home/jonfrancis/idle-francis/releases/game-small-window-layout-20261223-01` foi implantada pelo fluxo documentado. `deploy-release.sh` passou 90/90 testes, typecheck, três cenários Electron de carga e três de encerramento. `idle-francis.service` está ativo e habilitado, `/health` retornou `ready`, e `check-panel.py` passou após a troca. O painel confirmou 7/7 sessões `running`, quatro Hunts `hunting`, economia global ligada e nenhum visualizador conectado. `restoreGameSessions=true` foi preservado. Esses estados confirmam restauração de páginas, não login nem progresso. A captura read-only não mostrou uma janela de jogo visível, então a interação real não foi verificada.

**Windows:** o app estava fechado antes da atualização. O código da `main` (`08f266b`) foi empacotado no PCZIN com Electron 45.6.0. O executável canônico agora está em `C:\Users\targi\AppData\Local\Programs\Idle Francis\IdleFrancis.exe`, e o atalho `C:\Users\targi\OneDrive\Desktop\Idle Francis - Windows.lnk` aponta para ele. SHA-256: `05CFF6EE4D855916F3ABD4A26043A5EAE3C3D49B25B782C1D78E8A0624A235D5` para o executável e `59CDCECA128AA6ADC136D9F935C79899EE283AC3DA5D18AE4081C4B12F054D9D` para `resources/app.asar`. A instalação anterior foi preservada em `C:\Users\targi\AppData\Local\Programs\Idle Francis Backup before 08f266b`. O app permaneceu fechado após a troca, sem encerrar sessões em execução.

**Próximo passo:** abrir o Idle Francis pelo atalho da Área de Trabalho e conferir os cliques em uma janela pequena. A issue #42 foi encerrada com a correção técnica publicada e instalada nos dois computadores; reabra se o desalinhamento continuar.

## Áudio individual por conta — issue #43

**Implementação:** cada cartão de conta ganhou um botão de 21 px ao lado do nome. O botão aplica o mute nativo ao `WebContents` completo, independente do jogo, e mantém o estado durante recargas da página. `mutedAccountIds` é salvo em `settings.json` local; contas novas começam com áudio ligado e os controles do Windows e do Ubuntu podem variar sem sincronização entre computadores.

**Validação técnica:** testes cobrem alternância independente por conta, aplicação ao abrir sessão e persistência após reiniciar a store. A suíte completa passou com 98/98 testes, o typecheck, `node --check src/renderer/renderer.js` e `git diff --check` também passaram.

**Confirmação do proprietário:** o app atualizado abriu no Windows e o proprietário disse que estava tudo certo e gostou do resultado; pediu o fechamento da issue #43. Não há registro separado de um teste de mute seguido de recarga da página.

## Modo Light do Grand Line em segundo plano — issue #44

**Implementação:** o seletor do Modo Light agora usa um `MutationObserver` e novas tentativas enquanto a automação está ligada. Assim, controles montados depois da transição para segundo plano e mudanças posteriores no seletor também recebem a seleção. Desligar a automação cancela o observer e qualquer tentativa pendente.

**Validação técnica:** testes cobrem controles que aparecem depois do primeiro intento, reativação após mudança do seletor, cancelamento ao voltar ao primeiro plano e envio do modo pela gerência de sessões. A suíte completa passou com 98/98 testes, o typecheck, `node --check src/renderer/renderer.js` e `git diff --check` também passaram.

**Confirmação do proprietário:** após a instalação nos dois ambientes, o proprietário disse que estava tudo certo e gostou do resultado; pediu o fechamento da issue #44. Não há registro separado de observação da conta Grand Line em segundo plano.

**Publicação e instalação:** commit `b020a7c` publicado em `main`. A release Ubuntu `/home/jonfrancis/idle-francis/releases/account-audio-gridline-light-20261224-01` está ativa; `idle-francis.service` está ativo, `/health` retornou `ready`, e `check-panel.py` passou. Os testes da implantação passaram (98/98), assim como o typecheck e os cenários de carga e encerramento do Electron. No Windows, o pacote foi instalado no caminho canônico `C:\Users\targi\AppData\Local\Programs\Idle Francis\IdleFrancis.exe`; o atalho da Área de Trabalho aponta para ele e o app abriu após a atualização. SHA-256: `ca3b8729557b766e1819e16ed66904fbf674860c4765b829cb8370284908841b` para `IdleFrancis.exe` e `541d353cec54544a2ef9c0a6ca1b728ce67ed425b7c0977c91e4dbcce48ce250` para `resources/app.asar`. A instalação anterior foi preservada em `C:\Users\targi\AppData\Local\Programs\Idle Francis Backup before b020a7c`. O proprietário aprovou o resultado e pediu o fechamento das issues #43 e #44; não há registro separado de validação de cada comportamento em sessão real.

## Auditoria do MVP e estado das issues

A comparação da especificação atual com a validação integrada não encontrou requisito do MVP original pendente. A issue #11 lista os critérios de Windows, Ubuntu, isolamento, economia, restauração e painel privado como concluídos e registra o aceite do proprietário. A issue #9 confirma o reboot completo do Ubuntu e a restauração das sessões. Twitch/Kick não fazem parte do escopo atual, pois a integração foi removida conforme a #37.

O proprietário pediu para manter aberta somente a issue #36 (notificações móveis) e depois autorizou o fechamento da #30 (RAM). A issue #1 foi encerrada como concluída; #22, #32, #38, #40 e #41 também foram encerradas como concluídas. #13, #19, #34 e #39 foram encerradas como não planejadas. Para estas últimas, o fechamento encerra o acompanhamento; não é evidência adicional de validação manual.

## Hunt por XP durante evento PokéIdle — issue #45 — 24 de dezembro de 2026

Quando o evento em andamento informa ao menos 50% de XP de treinador ou de Pokémon e ainda não expirou, a automação usa temporariamente o critério de maior XP. O seletor mostra **XP (evento)**. Ao escolher outro critério, uma confirmação avisa que a troca pode render menos XP e que a prioridade será pausada até o fim do evento atual. Cancelar mantém a prioridade; confirmar salva a escolha e permite que ela seja aplicada. Um evento XP posterior volta a ativar a prioridade. Isso também ativa a automação se a preferência salva estiver em manual.

**Validação técnica:** 106/106 testes passaram, incluindo cancelamento da confirmação, escolha confirmada durante o evento, persistência do critério e ativação em um evento posterior. `npm run typecheck`, `npm run build` e `git diff --check` passaram. O deploy também passou os três cenários de carregamento e os três de encerramento do Electron.

**Ubuntu:** a release `/home/jonfrancis/idle-francis/releases/pokeidle-event-xp-20261224-04` está ativa. O serviço está ativo e habilitado, `/health` retornou `ready` e `check-panel.py` aprovou HTTPS privado, painel, gateway VNC e retorno ao segundo plano. Antes e depois da troca, o painel não tinha visualizador conectado; as sete contas locais estavam paradas e atribuídas ao Windows.

**Windows:** instalado em `C:\Users\targi\AppData\Local\Programs\Idle Francis\IdleFrancis.exe`. O SHA-256 de `resources/app.asar` é `da823b212458781da2a79e99a1cef9779fcb8c05f5af7f29357e51064c6966db`; `IdleFrancis.exe` confere com o runtime 45.6.0 (`ca3b8729557b766e1819e16ed66904fbf674860c4765b829cb8370284908841b`) e o módulo nativo confere com `221df9d435e7ebba8cd04c4c64fc31f6a5697d6b60274c3187dd69df219852e1`. O pacote foi instalado com dependências de produção e o ASAR foi verificado antes e depois da cópia. O backup está em `resources/app.asar.backup-pokeidle-event-xp-warning-final-20261224-150217`. O app abriu na sessão interativa do Windows.

**Jogos após a atualização:** a preferência local de restauração de contas foi preservada. O controle por jogo do Windows confirmou a inicialização dos três grupos; os sete renderizadores de conta terminaram de abrir. A verificação encontrou 17 processos do Idle Francis, 13 renderizadores e nenhum comando de energia pendente.

**Conexão persistente:** o PCZIN autorizou uma chave OpenSSH permanente, mantida apenas no servidor em `~/.ssh/idle-francis-windows-maintenance`. O alias `idle-francis-windows` está configurado no SSH do servidor.

**Validação real:** em 24 de dezembro de 2026, o proprietário confirmou que validou no jogo a prioridade de XP e o aviso ao escolher outro critério. A issue #45 foi concluída após essa confirmação.

## Recompensa Diária Grand Line — issue #47 — acompanhamento iniciado após deploy

O fluxo real foi conferido na aba **Recompensa Diária** do jogo. A sequência de fragmentos mostrou **Escolher quem recebe** e **Escolher depois**; o baú foi guardado na mochila e a conta passou a mostrar **Coletado**. A automação usa essa opção de adiamento e não escolhe um personagem. A configuração compartilhada inicia em 01:00 Brasília e pode ser ajustada no menu **Configurações → Automações**.

A validação técnica cobre agendamento de fuso, resultado de sete dias, menu de horário e rota compartilhada. O acompanhamento real de sete dias começa na primeira execução após a instalação. Cada conta Grand Line precisa ter confirmação diária; sessão indisponível, falha ou confirmação ausente gera aviso. A semana só será marcada validada após sete datas de execução bem-sucedidas.
