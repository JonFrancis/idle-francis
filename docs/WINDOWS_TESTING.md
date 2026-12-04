# Teste da versão Windows

## Abrir

O executável fica em `release/Idle Francis-win32-x64/IdleFrancis.exe`. Abra esse arquivo mantendo a pasta completa ao redor dele. Não precisa instalar Node para usar o executável. **Comportamento atual:** fechar a janela encerra as sessões. **Requisito do MVP:** manter o processo e as sessões ativos quando a janela não estiver visível, com uma forma clara de restaurar a janela e encerrar o aplicativo. Esse comportamento ainda precisa ser implementado e validado.

Configurações e cookies ficam no diretório local `userData` do Electron, fora do pacote. Atualizar o executável não deve apagar esses dados. Para testes técnicos separados, `IDLE_FRANCIS_DATA_DIR` permite definir um diretório de dados próprio antes de abrir o app. Não habilitar inicialização automática em um perfil temporário.

## Teste com contas reais

1. Antes de abrir uma conta no Idle Francis, encerre a sessão dessa mesma conta no outro aplicativo. Confira os limites contando todas as contas e dispositivos: quatro no PokéIdle e duas no Grand Line IdleVerse, além das regras por rede/IP.
2. Crie um grupo PokéIdle com `https://pokeidle.io/` e um grupo Grand Line IdleVerse com `https://grandline.idleverse.online/play/index.html`.
3. Adicione nomes para identificar suas contas dentro de cada grupo. Faça login somente na página do próprio jogo/provedor. Senhas e códigos não devem ser enviados no chat.
4. Confirme que abrir uma segunda conta apresenta sua própria sessão, sem substituir o login da primeira.
5. Alterne entre os grupos e entre contas abertas. A conta selecionada deve ficar verde e mostrar **Em exibição**. A lista de jogos mostra quantas contas têm páginas abertas, como **2/4 rodando**, inclusive para os outros grupos. Volte depois de alguns minutos e confira o progresso no próprio jogo. **Página aberta** confirma carregamento, sem garantir autenticação, conexão contínua ou progresso.
6. No PokéIdle, selecione o modo desejado em **Economia em segundo plano** e confira se ele é aplicado quando a conta perde o foco. A aplicação das preferências conhecidas pode recarregar a página. No Grand Line, o app usa apenas economia genérica, sem executar ações do jogo.
7. Para testar restauração global, habilite **Restaurar todas as contas**. Feche e abra novamente e confirme que todas as contas de todos os grupos reabrem. Desabilite a opção e confirme que nenhuma abre automaticamente. **Iniciar com o sistema** é outra opção e não é necessária para esse teste.

## Checagem técnica feita em 3 de dezembro de 2026

O comando `npm run test:game-load` executa três cenários no Electron real com janela oculta, perfil temporário e páginas de teste locais: navegação substituída, cancelamento sem página substituta e erro de rede. Ele cobre a regressão de `ERR_ABORTED (-3)` em `account:start`. O carregamento só termina como aberto após a página final terminar; falhas continuam sendo reportadas. `node node_modules/electron/cli.js scripts/check-game-load.cjs --live` é uma checagem opcional da entrada pública do PokéIdle, sem autenticar contas.

O comando `npm run test:game-shutdown` cobre o fechamento com várias contas carregadas, o fechamento durante o carregamento e a destruição direta da janela. A lista de sessões é liberada antes de destruir as views, impedindo que o callback de uma conta tente exibir outra durante a saída. Operações atrasadas em views destruídas são ignoradas, e uma nova abertura é recusada após o encerramento do gerenciador.

- 20 testes de regras, persistência, isolamento, restauração e concorrência passaram no Windows e WSL/Linux, além de typecheck e build.
- O pacote Windows foi gerado e sua estrutura foi inspecionada: inclui o processo principal, preload e renderer, sem dependências de desenvolvimento ou dados de usuário.
- Em um diretório de dados separado, o executável foi aberto e testado visualmente: cancelar formulário, criar grupo/conta, renomear conta, carregar uma página pública dentro do app, exibir diálogos com a página aberta, restaurar duas sessões marcadas e alternar seus grupos.
- O teste detectou e corrigiu a exibição da página do grupo anterior após criar um grupo vazio. A correção foi conferida criando outro grupo com duas sessões abertas.
- Nenhuma conta real foi autenticada nessa checagem. Progresso de jogos, autenticação real, uso de recursos e funcionamento prolongado continuam pendentes de validação.
- O serviço e o painel privado do Ubuntu foram implantados e verificados tecnicamente; consulte [UBUNTU.md](UBUNTU.md). A validação visual pelo Windows e com contas reais ainda está pendente.
