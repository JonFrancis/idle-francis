## Agent skills

### Issue tracker

GitHub Issues is the project's issue tracker. Use the `gh` CLI for issue operations. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context project. Read the root `GLOSSARY.md` and relevant ADRs in `docs/adr/` before domain work. See `docs/agents/domain.md`.

### Roadmap vivo

Ao concluir cada tarefa do projeto, atualize o progresso do roadmap junto com a mudança:

1. Atualize a issue correspondente no GitHub com o resultado, a evidência, o que ainda falta e o próximo passo. Crie uma issue quando surgir uma nova tarefa que precise ser acompanhada.
2. Registre validações e resultados reais em `docs/MVP_VALIDATION.md`; mantenha `docs/ROADMAP.md` alinhado com as próximas fases, prioridades e bloqueios.
3. Separe implementação, validação técnica e confirmação de uso real. Uma página `running` não prova autenticação ou progresso de jogo.

O site em `site-roadmap/` busca as issues e os documentos do branch `main` ao abrir ou atualizar a página. Depois de sincronizar essas fontes com o GitHub, o conteúdo do site acompanha o estado novo automaticamente. Atualize e publique a fonte do Site quando mudar a ordem das prioridades, a apresentação ou as regras de status.

## Validação de interface neste projeto

Para verificar posição de botões, funcionamento da interface e fluxos do Idle Francis, priorize o Ubuntu Server via SSH e o painel privado. Evite assumir o controle da tela do Windows, pois o proprietário pode estar usando o computador. Validações locais de código, tipos e empacotamento continuam disponíveis sem interação com a tela. Registre separadamente o que foi validado no Ubuntu e o que ainda exige confirmação no Windows.

## Conexão SSH persistente ao Windows

O proprietário autorizou manutenção remota persistente do PCZIN pela tailnet. No servidor, use `ssh idle-francis-windows` e `scp <arquivo> idle-francis-windows:C:/Users/targi/Downloads/`. A chave privada fica apenas em `~/.ssh/idle-francis-windows-maintenance` com modo `600`; nunca a imprima nem transfira. O executável canônico fica em `C:\Users\targi\AppData\Local\Programs\Idle Francis\IdleFrancis.exe`.

Para reabrir o app na sessão interativa do Windows, use uma tarefa do Agendador com token interativo e remova a tarefa depois que o processo iniciar. Um `Start-Process` executado diretamente por SSH pode encerrar o app junto com a sessão remota. Feche processos do Windows somente quando o proprietário autorizar.

Quando o proprietário pedir que os jogos permaneçam abertos após uma atualização, confirme as sessões de cada jogo; o processo do Idle Francis sozinho não prova que as contas abriram. Se **Restaurar todas as contas** estiver desligado, abra os grupos atribuídos pelo controle de energia por jogo e verifique a confirmação do Windows. Preserve a preferência local de restauração.

## Visual direction for app interfaces

For the Idle Francis home and other app-wide visual refreshes, start from a game-selection menu with an asymmetric composition. Keep the user's content as the focus; omit a large app-name heading and generic product-description text. Leave room for a small symbol only if the owner asks for one.

Use a strong, solid purple as the visual anchor, open space and few containers. Avoid gradients and repeated card grids. Pixel art may be one intentional focal illustration; omit it when it makes the composition feel too square. Use fictional games during visual exploration so the screen does not depend on today's game library. The exact purple, typeface and card fields remain subject to owner review.
