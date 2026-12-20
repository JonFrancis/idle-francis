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
