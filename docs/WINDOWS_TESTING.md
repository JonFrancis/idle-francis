# Teste da versão Windows

## Abrir

O executável fica em `release/Idle Francis-win32-x64/IdleFrancis.exe`. Abra esse arquivo mantendo a pasta completa ao redor dele. Não precisa instalar Node para usar o executável. Minimizar ou fechar a janela mantém o processo e as sessões; ao fechar, o app fica na bandeja e coloca as sessões em modo econômico. Clique no ícone da bandeja para reabrir. Para encerrar o app e as sessões, abra o menu do ícone e escolha **Sair**.

Configurações e cookies ficam no diretório local `userData` do Electron, fora do pacote. Atualizar o executável não deve apagar esses dados. Para testes técnicos separados, `IDLE_FRANCIS_DATA_DIR` permite definir um diretório de dados próprio antes de abrir o app. Não habilitar inicialização automática em um perfil temporário.

## Twitch e Kick

No pacote `release/channels-preview/Idle Francis-win32-x64/`, abra o aplicativo pelo atalho **Idle Francis** e clique em **Twitch e Kick** na barra lateral. A janela de canais pode ser fechada sem interromper as sessões. Faça login na página da própria plataforma, sem informar senha no chat. Cada plataforma permite até quatro contas locais com canais e preferências separados. Confira ao vivo o saldo antes e depois de assistir, o estado das lives, bônus, rodízio e quantas lives realmente creditam pontos; um player aberto não comprova crédito. A checagem técnica com dados fictícios é `npx electron scripts/check-channels-ui.cjs`.

## Teste com contas reais

1. Antes de abrir uma conta no Idle Francis, encerre a sessão dessa mesma conta no outro aplicativo. Confira os limites contando todas as contas e dispositivos: quatro no PokéIdle e duas no Grand Line IdleVerse, além das regras por rede/IP.
2. Crie um grupo PokéIdle com `https://pokeidle.io/` e um grupo Grand Line IdleVerse com `https://grandline.idleverse.online/play/index.html`.
3. Adicione nomes para identificar suas contas dentro de cada grupo. Faça login somente na página do próprio jogo/provedor. Senhas e códigos não devem ser enviados no chat.
4. Confirme que abrir uma segunda conta apresenta sua própria sessão, sem substituir o login da primeira.
5. Alterne entre os grupos e entre contas abertas. A conta selecionada deve ficar verde e mostrar **Em exibição**. A lista de jogos mostra quantas contas têm páginas abertas, como **2/4 rodando**, inclusive para os outros grupos. Volte depois de alguns minutos e confira o progresso no próprio jogo. **Página aberta** confirma carregamento, sem garantir autenticação, conexão contínua ou progresso.
6. Com **Modo econômico global** ligado, confira a explicação abaixo do botão. No PokéIdle, selecione o modo desejado em **Economia em segundo plano** e confira se ele continua aplicado quando voltar à conta. Alterar o modo pode recarregar a página. No Grand Line, confirme que **Modo Light** é selecionado ao sair da sessão; essa opção só muda o modo de desempenho e não automatiza ações de jogo. Ao desligar a economia, não há novas seleções automáticas; modos já selecionados no jogo permanecem.
7. Para testar restauração global, habilite **Restaurar todas as contas**. Feche e abra novamente e confirme que todas as contas de todos os grupos reabrem. Desabilite a opção e confirme que nenhuma abre automaticamente. **Iniciar com o sistema** é outra opção e não é necessária para esse teste.

## Checagem técnica feita em 3 de dezembro de 2026

O comando `npm run test:game-load` executa três cenários no Electron real com janela oculta, perfil temporário e páginas de teste locais: navegação substituída, cancelamento sem página substituta e erro de rede. Ele cobre a regressão de `ERR_ABORTED (-3)` em `account:start`. O carregamento só termina como aberto após a página final terminar; falhas continuam sendo reportadas. `node node_modules/electron/cli.js scripts/check-game-load.cjs --live` é uma checagem opcional da entrada pública do PokéIdle, sem autenticar contas.

O comando `npm run test:game-shutdown` cobre o fechamento com várias contas carregadas, o fechamento durante o carregamento e a destruição direta da janela. A lista de sessões é liberada antes de destruir as views, impedindo que o callback de uma conta tente exibir outra durante a saída. Operações atrasadas em views destruídas são ignoradas, e uma nova abertura é recusada após o encerramento do gerenciador.

O comando `npm run test:window-background` usa um perfil temporário para verificar a carga do ícone da bandeja e os eventos nativos de minimizar, restaurar, fechar e reabrir no Windows. Também confirma que a sessão continua selecionável depois que um fechamento para a bandeja é cancelado. O teste não abre um jogo real; a confirmação de uso com uma conta real continua pendente.

O comando `npm run test:pokeidle-focus` verifica que selecionar uma conta PokéIdle que já estava em segundo plano não redefine seu modo para `scene`. Também aceita o caminho de `resources/app.asar` como argumento para conferir uma versão empacotada. A confirmação manual da reabertura e da seleção de contas no pacote Windows está registrada em [MVP_VALIDATION.md](MVP_VALIDATION.md).

- 20 testes de regras, persistência, isolamento, restauração e concorrência passaram no Windows e WSL/Linux, além de typecheck e build.
- O pacote Windows foi gerado e sua estrutura foi inspecionada: inclui o processo principal, preload e renderer, sem dependências de desenvolvimento ou dados de usuário.
- Em um diretório de dados separado, o executável foi aberto e testado visualmente: cancelar formulário, criar grupo/conta, renomear conta, carregar uma página pública dentro do app, exibir diálogos com a página aberta, restaurar duas sessões marcadas e alternar seus grupos.
- O teste detectou e corrigiu a exibição da página do grupo anterior após criar um grupo vazio. A correção foi conferida criando outro grupo com duas sessões abertas.
- Nenhuma conta real foi autenticada nessa checagem. Progresso de jogos, autenticação real, uso de recursos e funcionamento prolongado continuam pendentes de validação.
- O serviço e o painel privado do Ubuntu foram implantados e verificados tecnicamente; consulte [UBUNTU.md](UBUNTU.md). A validação visual pelo Windows e com contas reais ainda está pendente.
