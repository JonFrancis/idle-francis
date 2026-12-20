# Extensões isoladas por grupo de jogo

**Status:** aceita em 8 de dezembro de 2026.

As extensões pertencem ao grupo de jogo e são carregadas somente nas sessões persistentes das contas daquele grupo. A sessão já é isolada por conta, então cookies, permissões e dados da extensão também permanecem separados por conta e por instalação; isso preserva o login existente e evita compartilhar estado com outros grupos.

Os dois complementos enviados pelo proprietário são cadastrados pela Chrome Web Store e vêm pré-selecionados nos grupos PokéIdle existentes e novos. Outros complementos podem ser importados de uma pasta, ZIP ou CRX e escolhidos em cada grupo. O pacote da loja é obtido por HTTPS e seu ID é conferido com a chave pública do CRX antes de ser carregado; extensões locais permanecem no perfil local do Idle Francis.

Electron só oferece um subconjunto das APIs de extensões do Chrome. O app sinaliza incompatibilidades conhecidas no manifesto e erros de carregamento, mas não bloqueia a sessão do jogo quando uma extensão falha; a compatibilidade funcional precisa ser confirmada no uso real.

O app não tem a barra de extensões do Chrome. Ações da extensão que usam o ícone da barra precisam de um controle nativo no Idle Francis; um botão único na barra de contas abre o Cockpit do Rotom para a sessão que está em foco, na mesma partição persistente do jogo. Isso mantém o armazenamento isolado e permite que `chrome.tabs` encontre a página correspondente.

**Alternativas consideradas:** uma lista global de extensões foi rejeitada porque aplicaria permissões a jogos sem relação com o complemento. Compartilhar a mesma sessão por grupo foi rejeitado porque contas do mesmo grupo precisam manter autenticação e dados independentes.
