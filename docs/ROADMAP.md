# Roadmap do Idle Francis

## Estado atual do MVP e das issues

A auditoria da especificação não encontrou requisito do MVP original pendente. A validação integrada da issue #11 foi aceita pelo proprietário, e o reboot completo do Ubuntu da #9 foi concluído. A especificação atual também registra que Twitch/Kick foram removidos do escopo do produto conforme a #37.

A única issue mantida aberta é #36 (validação de notificações móveis). A #30, sobre consumo de RAM, foi fechada a pedido do proprietário; esse fechamento encerra o acompanhamento sem afirmar que o consumo foi reduzido. As demais issues abertas foram encerradas: #1, #22, #32, #38, #40 e #41 como concluídas; #13, #19, #34 e #39 como não planejadas. Fechar uma issue de validação manual não equivale a afirmar que aquela interação foi testada em uso real.

## Áudio individual por conta — #43

Implementado, instalado no Windows e Ubuntu e aprovado pelo proprietário. Cada conta mostra um botão de áudio de 21 px junto ao nome. O mute usa `WebContents.setAudioMuted` e a preferência fica local por instalação, inclusive após recarregar a página ou reiniciar o Idle Francis. Os testes e o typecheck passaram. Issue fechada a pedido do proprietário.

## Modo Light do Grand Line em segundo plano — #44

Implementado, instalado no Windows e Ubuntu e aprovado pelo proprietário. A automação continua observando as mudanças na interface do jogo enquanto a conta está em segundo plano, cobrindo controles montados tarde e seleções que sejam recriadas. Testes de carregamento tardio, foco e cancelamento passaram. Issue fechada a pedido do proprietário.

## Ultra Economia do PokéIdle — #40

A correção da recarga após troca rápida de foco foi implantada no Windows e no Ubuntu. Os testes passaram e o proprietário confirmou o resultado em uso. A tarefa está concluída.

## Correção da regressão de Twitch/Kick — #37

A integração removida voltou na integração da `main` usada na atualização da Hunt. A correção remove os controles, o processo de canais e os módulos incorporados, com teste de regressão. A validação de implantação está registrada em [MVP_VALIDATION.md](MVP_VALIDATION.md). As seções históricas abaixo sobre canais registram o escopo anterior à remoção.

## Hunt por conta e verificação diária — #19

Cada conta PokéIdle tem seu próprio critério, compartilhado entre Windows e Ubuntu pelo nome de sincronização. Às 18h de São Paulo, cada computador abre os jogos atribuídos a ele e mantém as sessões por cinco minutos para permitir a reavaliação. Sessões abertas pela verificação são encerradas ao final; sessões já abertas continuam. Jogos desligados explicitamente permanecem desligados.

Implementação e validação técnica concluídas. Falta confirmar em uso real uma troca após a mudança diária do tipo mais forte. A abertura depende de o app estar em execução e conectado ao controle compartilhado.

- **#34 — painel móvel:** status exibido uma vez no resumo de cada conta, com indicador colorido junto ao nome. A revisão visual no Chrome Android continua pendente.

## Energia por jogo — #39

O botão de energia ao lado de **Executar em** está publicado no Windows e no painel Ubuntu. Desligar fecha as contas do jogo no computador atribuído e mantém o jogo desligado após a restauração automática. Ligar reabre as contas locais daquele jogo. Os demais jogos continuam como estavam. A validação técnica passou. Falta confirmar a parada e a retomada com uma conta real pelo proprietário.

## MVP: jogos e plataformas de vídeo

- Gerenciar um grupo por jogo, com uma URL por grupo e várias contas isoladas.
- Manter sessões de jogos ativos ao alternar grupos e oferecer economia genérica, além dos modos específicos confirmados.
- Incluir PokéIdle e Grand Line IdleVerse respeitando os limites publicados.
- Rodar no Windows e Ubuntu, com configurações locais independentes.
- Manter o processo do Idle Francis e as sessões ativos no Windows quando a janela estiver oculta. A falha de seleção após reabrir foi corrigida; a checagem técnica passou e o proprietário aprovou o resultado do pacote atualizado (#16, concluída).
- PokéIdle no Windows: o proprietário confirmou que a recarga ao voltar para uma conta foi corrigida após atualizar o atalho (#14).
- Restaurar as contas no Ubuntu quando a restauração global estiver ligada, nenhuma quando desligada, e controlá-las por um painel privado no Tailscale.
- Oferecer no celular acesso privado e instalável ao Painel do Ubuntu. Até a futura tela inicial, o painel abre diretamente o aplicativo remoto. **#15:** instalação e abertura do atalho no Chrome Android foram confirmadas.
- **Grand Line IdleVerse (#6):** a validação real foi concluída no Ubuntu em 6 de dezembro. Uma conta autenticada permaneceu conectada após cerca de um minuto em segundo plano; o painel continuou com 7/7 páginas abertas e nenhuma falha. O indicador `Abates/h` passou de 646 para 647, uma taxa e não um total acumulado; a confirmação de progresso noturno continua sendo a confirmação manual anterior do proprietário. Na issue #17, o keyring foi provisionado, a release do vault foi implantada e os testes técnicos passaram em 7 de dezembro. Após reiniciar o serviço, mAin apareceu no nível 97 e o proprietário confirmou manualmente as duas contas logadas. No reboot completo de 7 de dezembro (#9), as sessões PokéIdle retornaram e o Grand Line permaneceu autenticado; foi necessário clicar manualmente em **Jogar**. A entrada automática foi implementada e implantada em 8 de dezembro como parte da #19; depois da correção do link **Jogar**, o proprietário confirmou que funcionou em uso real em 9 de dezembro. O proprietário aceita o risco dos termos, mas não há autorização do operador registrada. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md).

- **Implementação técnica concluída — #38: computador de execução por jogo.** Cada jogo pode ser movido entre Windows e Ubuntu no app e no painel móvel; a ação global continua. O Ubuntu recebeu a release `game-host-per-title-20261214-01` com 64/64 testes, typecheck, cenários de carga e encerramento e checagem do painel aprovados. O estado real confirmou Grand Line no Windows e os demais jogos no Ubuntu. A issue permanece aberta até o proprietário conferir login e progresso do Grand Line no Windows; evidência e limites em [MVP_VALIDATION.md](MVP_VALIDATION.md).

## Progresso das issues do MVP de jogos

- **Concluída — #5, T4: Integração do PokéIdle.** Modos por conta, limite local, sessões isoladas e validações técnicas e de uso real estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A restauração da autenticação do Grand Line após reiniciar o aplicativo foi concluída separadamente na #17.
- **Concluída — #15: Acesso móvel ao Painel do Ubuntu.** Instalação pelo Chrome Android e abertura do atalho foram confirmadas pelo proprietário; a tela atual é acompanhada pela issue #35.
- **Concluída — #6, T5: Integração do Grand Line IdleVerse.** Duas contas permanecem no limite local publicado; o isolamento e limite técnicos, a economia genérica e a amostra real de autenticação em segundo plano estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A confirmação noturna de progresso é anterior e manual.
- **Concluída — #17: Restauração do login do Grand Line.** O proprietário confirmou as duas contas logadas após reiniciar o serviço do aplicativo.
- **Concluída — #10: Painel remoto do Ubuntu.** Em 7 de dezembro, acesso HTTPS privado, identidade e limite de rede passaram; `check-panel.py` validou manifesto, ícones, WebSocket/VNC e retorno ao segundo plano. O proprietário confirmou a abertura da janela e a entrada correta pelo teclado; as validações #5/#6 já registram alternância de contas pela instalação Ubuntu. O encerramento individual de sessões permanece fora do escopo aprovado. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Concluída — #11: Validação geral do MVP.** Em 7 de dezembro, o proprietário confirmou que validou os critérios previstos em Windows e Ubuntu e considera o conjunto aprovado. Se surgir algum bug durante o uso, ele será acompanhado depois da abertura do MVP. Registro em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Concluídas — #7 Twitch e #8 Kick.** O proprietário confirmou que não há observação semanal pendente para o MVP. Os saldos sem leitura final em cinco canais Kick foram aceitos para o mínimo atual. A revisão semanal das fontes de canais segue agendada. Uma atualização de reconciliação de parceiros foi gerada em pacote Windows separado e ainda não foi validada com contas reais; ela é adicional ao mínimo aceito e não reabre #7/#8.
- **Concluída — #9: reboot completo do Ubuntu.** Em 7 de dezembro, o proprietário confirmou que todas as sessões PokéIdle voltaram como estavam e que a conta Grand Line permaneceu autenticada, embora tenha precisado clicar em **Jogar** para entrar. Após o boot, `idle-francis.service` estava ativo e habilitado, o serviço do keyring ativo e `/health` retornou `ready`; o proprietário abriu o painel. Naquele registro, o clique automático seguia para avaliação na #19; a implementação foi concluída depois, em 8 de dezembro. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md).

## Twitch e Kick no MVP: mínimo concluído

O proprietário confirmou que Twitch e Kick fazem parte do MVP e aceitou o mínimo atual para começar a usar o aplicativo. O escopo escolhido reproduz a experiência atual do Idleterino em suas contas pessoais; essa decisão define o escopo do produto. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

Em 7 de dezembro, o proprietário aceitou o risco de sanções das plataformas. Essa decisão não constitui autorização da Twitch ou Kick. As issues #7 e #8 foram concluídas após os registros reais descritos em [MVP_VALIDATION.md](MVP_VALIDATION.md). Não há observação adicional de uma semana pendente para fechar o MVP.

**Correção em acompanhamento — #26, T18: avisos de bônus e imagem das notificações.** A disponibilidade de bônus não gera mais notificações no pacote Windows atualizado, e os avisos de canal não incluem mais a imagem do Idleterino. A confirmação visual com uma recompensa real ainda está pendente; o registro técnico está em [MVP_VALIDATION.md](MVP_VALIDATION.md).

Em 9 de dezembro, o proprietário confirmou que não usa mais o Idleterino independente no Ubuntu. O aplicativo, o desktop XFCE/xrdp, os resíduos de 41 pacotes, os dados pessoais, os scripts antigos e a conta Linux dedicada foram removidos. As dependências compartilhadas foram preservadas e os módulos Twitch/Kick continuam incorporados ao Idle Francis. O serviço próprio permaneceu ativo, `/health` retornou `ready` e o Tailscale Serve manteve o encaminhamento privado. A última execução de `check-panel.py` foi interrompida pelo pré-requisito de haver um visualizador conectado, que foi mantido ativo; a execução anterior passou após a primeira remoção. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md) e na [issue #27](https://github.com/JonFrancis/idle-francis/issues/27).

## Depois do MVP — prioridades por ordem

Com o reboot confirmado e a #9 concluída, estas são as prioridades pós-MVP.

1. **Concluída — login Twitch inicial no Ubuntu (#25):** o Device Code foi implantado em 9 de dezembro e o proprietário confirmou a autenticação real, sem alterar o login do Windows. A confirmação cobriu só OAuth; a consulta dos canais exigiu a correção separada em #29. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
2. **Encerrada como substituída — código de login Twitch (#28):** a sessão web local da issue #29 substitui endereço/código Device Code e remove o problema de janela externa invisível. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
3. **Em investigação — autenticação e canais Twitch HTTP 401 (#29):** Chrome/Firefox em Windows e Linux desktop funcionam, segundo o proprietário, na mesma rede e sem VPN/proxy. No servidor, Chrome 159 no app, fora dele na Xvfb e em Xorg com NVIDIA real repetiu o aviso; a captura registrou HTTP 400/5025. A revisão de 10 de dezembro confirmou que o código de login implantado já usa Chrome externo e que PKCE/Device Code não cria uma sessão web. Não há correção publicada pela Twitch para este 5025 nem hipótese local nova que sustente outro release. Próximo passo: pedir diagnóstico da Twitch com as evidências redigidas; não repetir a mesma tentativa até receber uma orientação ou surgir uma hipótese que mude uma variável não testada. Um app separado no mesmo host não isola a causa. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md), [investigação inicial](research/twitch-ubuntu-login-investigation.md) e [revisão de caminhos oficiais](research/twitch-login-linux.md).
4. **Concluída — extensões por grupo #12:** um botão **Rotom Sniper** abre o Cockpit da sessão PokéIdle em foco. Os cartões se ajustam sem rolagem horizontal; o seletor individual de modo foi removido e a economia global permanece. O proprietário confirmou o resultado. A implementação e validação estão em [MVP_VALIDATION.md](MVP_VALIDATION.md).
5. **Concluída — modos econômicos #21:** o ajuste de foco foi implantado no Ubuntu e no pacote Windows; PokéIdle recebe o modo salvo em segundo plano e Grand Line seleciona **Modo Light**. O proprietário confirmou visualmente o comportamento esperado. No Valor Idle, o modo é escolhido dentro do próprio jogo.
6. **Interface — #22, #23, #32 e #33:** o resumo do Valor Idle foi implementado e validado no Windows; mostra ícones e quantidades dos cinco tipos de baú em uma faixa e retrato e nível por linha para cada herói ativo, com a tipografia padrão. O proprietário autorizou a publicação em `main`. O resumo do PokéIdle (#33) foi aprovado e concluído; a revisão visual do Grand Line (#32) continua pendente. Estudar separadamente uma apresentação melhor para as abas Twitch.

**Em andamento — #34 — menu móvel do Ubuntu:** a tela instalável continua mostrando o resumo das contas Ubuntu, economia, RAM e configurações, sem incorporar a área de trabalho. O botão **Retomar no Ubuntu** solicita a troca coordenada e reabre todas as contas; falta a revisão do proprietário no celular.

**Encerrada como substituída — #35 — abrir o painel diretamente no aplicativo:** o proprietário confirmou que a tela móvel atual deve permanecer como menu de resumo; a retomada remota das contas fica acompanhada na #34. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).

**Restaurada, instalada e publicada — #36 — notificações móveis:** o commit `143320e` removeu os módulos Web Push depois da implementação anterior. O código foi restaurado em `ec458a0` e publicado em `main` com o registro de implantação `b35bd95`. A release `mobile-notification-test-20261224-01` está ativa e saudável; 101/101 testes, typecheck, build e `check-panel.py` passaram. O proprietário confirmou que o teste móvel funcionou; a confirmação de eventos reais de jogo continua pendente. Consulte [MVP_VALIDATION.md](MVP_VALIDATION.md) e a [ADR 0006](adr/0006-notificacoes-moveis-via-web-push.md).

**Concluída — #31: home de referência e navegação em jogo e Configurações.** O proprietário aprovou a home responsiva e gostou da repetição dos menus superior e lateral na tela de jogo. A tela agora remove o status “Runtime local”; renomear conta começa com duplo clique no nome; a lixeira de grupo aparece somente na home, junto de **Abrir**; e o botão superior vira **Adicionar conta** no jogo, avisando ao clicar se o limite foi atingido. **Editar grupo** aparece num lápis junto da lixeira na linha do jogo, somente na home. Um único item lateral mostra **Início** na biblioteca e o nome do jogo na tela de jogo, sem entradas repetidas; o cabeçalho não repete o nome. Os destaques usam borda e fundo roxos, sem a barra amarela. No cabeçalho cabem até quatro contas sem rolagem em janelas largas; o cartão selecionado mantém o destaque e os outros só recebem contorno ao passar o mouse. Em janelas estreitas a barra horizontal permanece. Ao abrir um jogo, a lateral mantém posição e largura alinhadas com a home. O fundo quadriculado agora é fixo na raiz do documento e aparece atrás da lateral e das áreas de navegação em todas as telas. Os cartões de conta mostram um quadrado verde quando estão abertos, amarelo durante transição e vermelho quando parados ou com falha; a linha inferior fica dedicada à RAM. A primeira conta continua selecionada como padrão, sem sessão ser aberta automaticamente. A entrada automática em **Jogar** fica ativa para contas Grand Line existentes e novas e só clica após autenticação, na origem e botão esperados; o aviso sobre os termos permanece. O pacote `release/game-simplified-header-20261210/Idle Francis-win32-x64/IdleFrancis.exe` foi gerado, e os atalhos do Desktop/Menu Iniciar apontam para ele. A prévia usa perfil isolado com dois jogos e seis contas, sem cookies/tokens e com restauração desligada; nenhuma sessão real foi encerrada. O build, `node --check` e `git diff --check` passaram; testes automatizados não foram executados. O proprietário aprovou a tela de Configurações em 10 de dezembro; o commit `bc1550b` foi publicado em `main` e a issue #31 foi encerrada. Naquele momento, o nível (#22), o redesign Twitch (#23) e a investigação de memória (#30) eram acompanhamentos separados; #30 foi fechada depois a pedido do proprietário. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md) e [issue #31](https://github.com/JonFrancis/idle-francis/issues/31).

**Configurações e cabeçalho compartilhado — concluído.** Configurações usa a marcação e as regras normais do cabeçalho da home; a classe compacta da tela de jogo não altera essa barra. A lateral permaneceu como aprovada, e o contorno de foco adicional foi removido. O pacote final `release/settings-home-header-copy-20261210/Idle Francis-win32-x64/IdleFrancis.exe` foi publicado em `main`; a issue #31 foi encerrada após aprovação visual do proprietário.

**Encerrada a pedido — #30: consumo de RAM no Windows.** As amostras e a pesquisa já realizadas ficam como referência em [MVP_VALIDATION.md](MVP_VALIDATION.md) e [pesquisa do Idleterino](research/idleterino-memory-reduction.md). O proprietário fechou a issue sem pedir uma mudança no consumo ou validar uma correção; o fechamento não significa que a RAM foi reduzida.
**Twitch — evidência complementar da #30:** os módulos estão desabilitados globalmente nesta instalação; cada um dos dois perfis ainda salva `lowQuality=true` e `maxWatchers=2`, mas isso não indica reprodução ativa. Se os dois perfis forem ligados, o limite salvo permite até quatro players ocultos. A opção de qualidade seleciona a menor variante do manifesto HLS quando disponível, mas não há uma medição atual de resolução ou RAM por player. Próximo passo: medir um player e depois dois, validando `videoHeight` e ganho real de pontos antes de testar throttling. Registro em [MVP_VALIDATION.md](MVP_VALIDATION.md).

7. **Concluída — #33: resumo por conta do PokéIdle.** O proprietário aprovou a apresentação atual. A implementação está em `main` e incluída nas instalações atuais do Ubuntu e do Windows; a validação da implementação está em [MVP_VALIDATION.md](MVP_VALIDATION.md).
8. **Exportar/importar estrutura — #13:** manter como melhoria separada das extensões e automações, sem transferir logins ou sessões.

**Automações nativas (#19):** a troca automática da Hunt mantém critérios por conta: Nenhum (manual), XP, Outland e Ouro. A preferência do Passe PokéIdle voltou a ser configurável em **Configurações → Automações**. O código sincroniza o controle Ubuntu e Windows; o registro preservado está ativo às **20:00 de Brasília**, e instalações sem preferência começam às 16:00. O resgate só atua nas sessões PokéIdle abertas no computador atribuído e tenta apenas o prêmio grátis pela interface normal. O serviço Ubuntu está saudável; o pacote Windows foi instalado no caminho canônico, os hashes conferidos, o backup anterior preservado e o atalho da Área de Trabalho atualizado. O novo processo foi iniciado no Windows. O proprietário cancelou a automação do Baú Diário do Grand Line em 10 de dezembro, após duas rodadas sem confirmar coleta. O código e o agendamento foram removidos; não haverá execução às 00h05. A entrada automática do Grand Line foi confirmada em uso real em 9 de dezembro; as outras ideias permanecem no backlog.

### #20 — Controle do computador ativo

Implementação, testes, deploy e troca Ubuntu → Windows → Ubuntu estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). O teste técnico de ida e volta usou uma conta Windows fictícia em `example.com`; depois da implantação, o proprietário confirmou que validou o funcionamento, incluindo a restauração. Uma regressão foi corrigida: se o Windows fica offline, o Ubuntu conclui a parada depois de 12 segundos sem heartbeat, sem dispensar confirmação enquanto o agente responde. Validação técnica passou; deploy e confirmação no celular pendentes.

### #21 — Modos econômicos por jogo — concluída

- **PokéIdle:** o modo salvo é aplicado ao sair de foco e não é reaplicado ao voltar, evitando recarga em primeiro plano. Deploy Ubuntu e pacote Windows concluídos; o proprietário confirmou visualmente o comportamento esperado.
- **Grand Line IdleVerse:** com economia global ligada, a sessão oculta seleciona a opção visível **Modo Light**. O proprietário confirmou visualmente o comportamento esperado. Os termos proíbem automação externa não autorizada e não esclarecem especificamente essa alteração de desempenho.
- **Valor Idle:** pendente. O proprietário adiou a validação porque o jogo está offline; retomar quando voltar.

### Automações nativas por jogo — ideias registradas (#19)

**Concluída: #12 — extensões por grupo de jogo.** A tela Configurações oferece abas para opções gerais, computador ativo e extensões. As duas listagens escolhidas pelo proprietário são pré-selecionadas nos grupos PokéIdle; extensões importadas de pasta, ZIP ou CRX podem ser associadas a grupos. Um único botão **Rotom Sniper** na barra de contas abre o Cockpit na sessão em foco. O seletor manual de modo saiu dos cartões, que agora se ajustam em linhas sem rolagem horizontal; a economia global continua visível. O Cockpit abriu em teste isolado e o proprietário confirmou que está tudo certo após a entrega. A listagem de /hunt identifica o complemento como feito por fãs, não oficial.

As extensões específicas do Grand Line que estavam na #24 foram incorporadas a esta lista como automações dentro do Idle Francis. A #24 foi encerrada como duplicata depois da consolidação. Nenhuma extensão do Grand Line será criada como parte dessas ideias.

#### PokéIdle

- **Resgate diário gratuito do Passe — configurável:** a aba **Configurações → Automações** liga ou desliga o resgate e escolhe o horário de Brasília. O Ubuntu guarda a preferência compartilhada; o cliente Windows lê e grava pelo controle privado. O horário ativo salvo é **20:00**; novas instalações começam ligadas às **16:00**. A rotina só atua em sessões PokéIdle abertas no computador atribuído e resgata o prêmio grátis pela interface normal. Ubuntu e Windows estão atualizados; o app Windows foi reiniciado. Detalhes em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Troca automática da Hunt:** implantada inicialmente em 8 de dezembro de 2026; em 10 de dezembro, o checkbox virou seletor por conta com **Nenhum (manual)**, **XP**, **Outland** e **Ouro**. XP escolhe a maior XP entre as Hunts liberadas; Outland limita esse ranking às Hunts liberadas daquela região; Ouro usa o ranking de ouro. Contas novas começam em XP e a preferência legada desligada migra para manual. A automação usa a interface normal do mapa, respeita os bloqueios de combate e de intervalo entre Hunts, confirma a Hunt de destino e repete seleções recusadas até seis vezes. No Ubuntu, ficaram salvos `JonFrancis=XP`, `JonFrango=XP`, `JotaGames=XP` e `LitteJaum=Outland`; após o reinício, o serviço ficou saudável e o painel mostrou 6/6 páginas abertas. O pacote Windows foi gerado e os atalhos atualizados; processos Windows já abertos só usarão essa versão depois de reabrir o app. A autenticação e uma troca real com os critérios novos ainda não foram confirmadas; a confirmação do proprietário em 9 de dezembro se refere à versão anterior.
- **Atualizações do jogo — A fazer, sem prioridade atual:** verificar diariamente no fim do dia se há notas oficiais novas do PokéIdle e mostrar um resumo das mudanças e dos possíveis efeitos no Idle Francis. As atualizações costumam sair perto do meio-dia; horário exato e local do resumo ficam a definir. Retomar somente quando o proprietário recolocar a ideia como prioridade.
- **Abrir baús — A fazer, sem prioridade atual:** estudar a abertura automática dos baús que hoje exigem ação manual, identificando tipos, escolhas e condições antes de automatizar. Retomar somente quando o proprietário recolocar a ideia como prioridade.

#### Grand Line IdleVerse

- **Entrada após restaurar a sessão (#19) — corrigida e reimplantada em 8 de dezembro; confirmada em uso real em 9 de dezembro:** em todas as contas Grand Line, clica no único botão ou link interno visível com o texto exato **Jogar**, no caminho `/play/index.html`, somente na origem HTTPS oficial, com token `gla.token` restaurado e sem formulário de autenticação visível. Ignora **Jogar agora**, links externos, login e cadastro. A opção individual foi removida em 10 de dezembro: contas existentes foram migradas para ativa, novas contas e contas adicionadas a grupos Grand Line já ficam ativas. O proprietário confirmou que funcionou e aceita o risco dos termos; os termos continuam proibindo automação externa não autorizada e não há autorização expressa do operador registrada.
- **Baú Diário do Grand Line — cancelado em 10 de dezembro de 2026:** duas rodadas de dez tentativas não confirmaram coleta nas contas mAin e JaoFrango. O proprietário pediu a reversão do código e cancelou a automação. Nenhuma tentativa futura está agendada. O registro está em [MVP_VALIDATION.md](MVP_VALIDATION.md) e na [issue #19](https://github.com/JonFrancis/idle-francis/issues/19).
- **Outros baús — A fazer, sem prioridade atual:** identificar quais estão disponíveis, se pertencem à mochila, a missões ou a personagem, e quais têm custo ou escolha. Estudar somente se o proprietário voltar a priorizar a ideia.
- **Abrir todos os bancos — A fazer, sem prioridade atual:** estudar a automação da interface e as condições de abertura.
- **Abrir o Passe — A fazer, sem prioridade atual:** estudar o fluxo e confirmar se exige escolha, recurso ou gasto.
- **Renovar a expedição — A fazer, sem prioridade atual:** retirar o personagem que está na expedição e colocar esse mesmo personagem de volta; definir gatilho e confirmar regras antes de qualquer ação.

As ideias do Grand Line foram registradas em 8 de dezembro de 2026. Bancos, Passe e renovação de expedição continuam sem estudo, implementação ou validação e ficam sem prioridade atual. Não há outras ideias candidatas registradas; o proprietário as adicionará ao backlog quando quiser.

#### Valor Idle

Nenhuma automação nova definida. A entrada após restaurar uma sessão autenticada já foi tratada separadamente na #18. O resumo da home foi validado no Windows com uma sessão real; a implementação e a evidência visual estão em [MVP_VALIDATION.md](MVP_VALIDATION.md).

- **Automação das recompensas da guilda — próxima tarefa:** mapear o fluxo e as recompensas disponíveis dentro do Valor Idle, identificar condições, custos e escolhas, e automatizar apenas ações seguras que não gastem recursos nem escolham prêmios sem confirmação. Verificar disponibilidade quando o jogo estiver online e acompanhar cada resultado por conta.

#### Outros jogos

Adicionar uma seção para cada jogo identificado no catálogo do proprietário quando houver uma ideia para estudar.

### #22 — Nível da conta PokéIdle

Mostrar o nível abaixo do nome da conta sem sair do Ultra Economia nem recarregar a sessão.

### #23 — Abas Twitch

Rever a apresentação visual das abas de Twitch e deixar claro quais canais acompanhados têm lives em execução em segundo plano, distinguindo-os dos canais apenas configurados ou selecionados. A direção visual fica para estudo e revisão do proprietário antes de implementar mudanças.

### #13 — Exportar e importar a estrutura de jogos

Exportar/importar grupos, URLs e nomes das contas sem copiar cookies, tokens, senhas ou sessões autenticadas. Cada instalação mantém suas preferências e seus logins independentes.

### #33 — Resumo por conta do PokéIdle

O refinamento está publicado em `main` (commit `6cec00b`) e incluído nas versões atuais dos dois computadores. No Ubuntu, está incluído na release `game-small-window-layout-20261223-01`, ativa e saudável, com as sete sessões restauradas. No Windows, o executável canônico foi atualizado e o atalho da Área de Trabalho aponta para ele; o pacote anterior foi preservado em backup. O resumo mantém nome e nível na primeira linha, quadrado verde/vermelho, Pokémon/sprite e tempo na segunda, estoque combinado com alerta vermelho abaixo de 1.000 na terceira, e os demais dados abaixo. O proprietário aprovou o resultado e a issue foi encerrada. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).

### #42 — Responsividade do jogo em janelas pequenas

Corrigido o desalinhamento entre o cabeçalho de contas (110 px em janelas de até 1536 px) e a área do jogo, que começava a 66 px. Como a view do jogo é uma `WebContentsView` nativa sobre o renderer, ela podia cobrir a faixa inferior do cabeçalho e receber os cliques destinados às contas. A altura responsiva agora é uma variável compartilhada na raiz do documento, e a área do jogo começa abaixo do cabeçalho. O teste de regressão confirma os offsets compartilhados de 66/110 px e que altura e margem do jogo usam essa mesma variável. A release Ubuntu `game-small-window-layout-20261223-01` está ativa e saudável; 7/7 sessões voltaram, quatro Hunts estão marcadas como `hunting` e `check-panel.py` passou. No Windows, o executável canônico foi atualizado e o atalho da Área de Trabalho confirmado para esse caminho. A instalação anterior está em backup e o app ficou fechado. Falta a revisão visual do proprietário em uma janela pequena. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).

### #32 — Resumo por conta do Grand Line

O resumo mostra o nível e o estado de caça do HUD, mais as missões diárias que o jogo já mantém montadas na página. Em andamento conserva progresso e status; concluída mostra só um check verde e omite a contagem; recompensa disponível para resgate recebe um alerta visual. Quando todas estão concluídas e todas as recompensas foram coletadas, os cartões são substituídos pela mensagem **Todas as missões estão completas.** Essa regra foi implementada em conjunto com #33 na branch `feat/grandline-pokeidle-summaries` e instalada nos dois computadores. Ubuntu está saudável; Windows foi instalado com backup da versão anterior. A revisão visual em sessão real continua pendente. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).

## Versionamento

A versão de referência é 1.0.0. Atualizações de manutenção incrementam o último número (1.0.1, 1.0.2 e assim por diante). A versão 2.0.0 fica reservada para uma nova versão principal. O cabeçalho consulta a versão do aplicativo Electron.

## Estado da versão em execução

Em 2026-12-20, a main foi sincronizada com o código ativo no Ubuntu. A validação automatizada está registrada em MVP_VALIDATION.md. A validação visual no Windows continua pendente.

## Sincronização da biblioteca

Implementada a sincronização periódica de jogos, contas e preferências entre Windows e Ubuntu. A validação técnica cobre associação de identificadores, criação nos dois sentidos, conflitos, remoções e acesso privado. A versão 1.1.0 foi ativada nos dois sistemas e a importação inicial foi confirmada. A criação nos dois sentidos passou em teste automatizado com serviços simulados. Cookies e credenciais continuam locais.

## Automações PokéIdle em andamento

### #47 — Recompensa Diária do Grand Line — em validação

Automação separada do Passe PokéIdle, programada inicialmente para 01:00 no horário de Brasília. O horário e o liga/desliga ficam em **Configurações → Automações** e são compartilhados entre computadores. O fluxo usa a aba **Recompensa Diária**; ao receber fragmentos, passa por **Escolher quem recebe → Escolher depois**, sem selecionar personagem. O resumo avisa quando algum resgate não for confirmado e só encerra a validação após sete dias completos com todas as contas confirmadas.

### #45 — Priorizar Hunts de XP durante eventos ativos — concluída

Em evento ativo que dê ao menos 50% de XP ao treinador ou ao Pokémon, a Hunt usa temporariamente o critério de maior XP. O seletor mostra **XP (evento)**. Se a pessoa escolher outra opção, uma confirmação avisa que a troca pode render menos XP e que a prioridade ficará pausada até o fim do evento; cancelar conserva o XP, confirmar salva a opção e deixa a escolha funcionar. Um evento XP posterior volta a ativar a prioridade.

**Validação técnica:** 106/106 testes, typecheck e build passaram. O deploy também passou três cenários de carregamento e três de encerramento do Electron. A release Ubuntu `pokeidle-event-xp-20261224-04` está ativa e saudável; o serviço está ativo e habilitado, `/health` retornou `ready` e `check-panel.py` passou. As sete sessões locais estavam paradas e atribuídas ao Windows.

**Windows:** instalado em `C:\Users\targi\AppData\Local\Programs\Idle Francis\IdleFrancis.exe`. O SHA-256 de `resources/app.asar` é `da823b212458781da2a79e99a1cef9779fcb8c05f5af7f29357e51064c6966db`; o executável Electron permaneceu em `ca3b8729557b766e1819e16ed66904fbf674860c4765b829cb8370284908841b`, e o módulo nativo confere com `221df9d435e7ebba8cd04c4c64fc31f6a5697d6b60274c3187dd69df219852e1`. O app abriu na sessão interativa. A preferência local de restauração foi mantida; o controle por jogo confirmou os três grupos e a abertura de sete contas. A verificação pós-instalação encontrou 17 processos, 13 renderizadores e nenhum comando pendente. O backup anterior está em `resources/app.asar.backup-pokeidle-event-xp-warning-final-20261224-150217`. A chave de manutenção persistente está autorizada e o alias do servidor é `idle-francis-windows`.

**Validação real:** o proprietário confirmou em 24 de dezembro de 2026 que validou no jogo a prioridade de XP e o aviso ao escolher outro critério. A issue #45 foi encerrada após a confirmação.
