# Views persistentes para as contas de jogo

## Decisão

Cada conta de jogo usa um `WebContentsView` dentro da janela principal do Electron, com uma partição persistente exclusiva (`persist:idle-francis-<account-id>`). Ao trocar de grupo ou conta, o app remove a view do layout e reduz o trabalho em segundo plano sem destruir o `webContents`.

## Motivo

O usuário precisa manter várias contas conectadas e alternar a conta visível sem deixar várias janelas de jogo abertas. Uma partição por conta isola cookies e armazenamento de login. Remover a view do layout preserva a sessão de rede enquanto o modo econômico pode aplicar throttling genérico.

## Consequências

- As sessões pertencem ao computador local e continuam independentes entre Windows e Ubuntu.
- A janela do jogo não é um `iframe` embutido no renderer; o processo principal controla a URL, a partição e a vida útil do conteúdo.
- Uma view não selecionada continua conectada, mas pode ter timers e renderização limitados.
- A inicialização em Ubuntu sem servidor gráfico ainda precisa de uma decisão e validação próprias; esta ADR cobre a experiência desktop.
