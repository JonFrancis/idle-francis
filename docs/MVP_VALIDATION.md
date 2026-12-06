# Validação do MVP de jogos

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

### Próximas verificações

- Observar conexão e progresso por um período prolongado; a primeira conferência manual de progresso foi aprovada.
- O usuário confirmou que já testou o PokéIdle com sucesso; ainda falta verificar seus modos econômicos e o isolamento com várias contas reais, respeitando os limites entre todos os dispositivos.
- Medir com a quantidade de contas realmente usada e comparar com o Windows.
- Investigar uma forma autorizada de recuperar o login do Grand Line após reiniciar o aplicativo. A preferência estava desligada durante a medição de consumo; depois o usuário a habilitou.
- Testar o reboot completo do servidor em momento combinado; isso ainda não foi feito.

### Isolamento e persistência em Windows e Ubuntu

`npm run test:account-storage` passou nos dois sistemas usando o gerenciador e a fábrica de views reais. O teste usa três contas fictícias do mesmo site local, distribuídas entre dois grupos, e um perfil temporário. Confere que cookies persistentes, localStorage e IndexedDB não são compartilhados entre contas. Depois encerra normalmente o Electron e abre um processo novo, em ordem inversa, verificando que cada conta recupera seus próprios dados. Também alterna grupos e remove as views da tela sem encerrar as sessões.

Não são feitas gravações forçadas de cookies ou armazenamento exclusivas do teste: a persistência usa o encerramento normal do Electron. O teste não acessa credenciais reais e não reinicia a instalação em uso. Ele confirma a persistência dos mecanismos de armazenamento, sem garantir que um jogo/provedor nunca expire ou revogue o login.

### Restauração com a conta real no Ubuntu

Após o usuário habilitar a restauração global, foi confirmado pelo painel que a opção estava ligada e havia uma conta em execução. Reiniciado somente `idle-francis.service`, a nova execução do serviço reabriu a mesma conta cadastrada: uma conta em `running`, nenhuma em `failed`, com a preferência preservada. Nenhum dado de autenticação foi lido e nenhuma preferência foi alterada por esse teste.

O teste verifica o reinício do aplicativo, sem reiniciar o Ubuntu nem os outros serviços. O usuário confirmou que o Grand Line voltou **deslogado**. Em contraste, confirmou que Ctrl+R na conta aberta mantém o login. A análise do código público do jogo e dos nomes das chaves presentes na partição mostrou que ele guarda o token em `sessionStorage`, próprio da aba; a nova view após reinício não recebe esse token. O diagnóstico e os limites de uma possível correção estão em [grand-line-login-restoration.md](research/grand-line-login-restoration.md).
