# Controle do computador de execução por jogo

**Status:** aceita em 14 de dezembro de 2026.

## Contexto

A coordenação anterior escolhia um único computador para todos os jogos. O proprietário precisa mover somente um jogo entre Windows e Ubuntu, mantendo os outros no computador atual, e ainda precisa de uma ação global para mover todos.

As bibliotecas locais não compartilham IDs de grupos nem de contas. A inspeção das instalações confirmou que os jogos correspondentes compartilham a integração e a URL, enquanto os IDs locais são diferentes.

## Decisão

O serviço privado no Ubuntu continua sendo a autoridade única. Ele persiste o computador padrão, as atribuições por jogo e uma transição pendente. A identidade compartilhada de cada jogo usa o ID da integração; jogos sem integração usam origem e caminho normalizados da URL. IDs locais de grupo e de conta não são enviados entre computadores.

Cada jogo pode ser atribuído ao Windows ou ao Ubuntu de forma independente. A troca individual tem duas fases: o computador de origem encerra e confirma as contas daquele jogo; só então o destino abre as contas locais correspondentes. Se um computador ou a autoridade estiver indisponível, a troca permanece pendente e o destino não inicia o jogo. A configuração local, os logins, os cookies e o armazenamento permanecem em cada instalação.

A ação global permanece disponível. Ela confirma e transfere os jogos em sequência, um de cada vez. A operação exige que cada jogo esteja cadastrado no destino; jogos sem correspondência impedem a ação global. O estado `host-control.json` existente é migrado mantendo o computador escolhido como padrão.

O início manual e a restauração normal obedecem à atribuição de cada jogo. Uma transferência explicitamente solicitada inicia as contas locais do jogo no destino mesmo quando a restauração normal está desligada.

## Alternativas consideradas

- **Continuar exigindo um computador único para todos os jogos:** rejeitada porque impede mover somente o jogo que o proprietário quer usar.
- **Associar instalações pelos IDs locais de grupos ou contas:** rejeitada porque os IDs são independentes e diferentes entre Windows e Ubuntu.
- **Copiar sessões autenticadas entre computadores:** rejeitada porque mistura armazenamento local e transfere cookies ou tokens.
- **Iniciar no destino sem confirmação da origem:** rejeitada porque pode deixar o mesmo jogo ativo nos dois computadores.

## Consequências

- O estado compartilhado pode conter jogos atribuídos a computadores diferentes.
- Uma troca individual bloqueia novas sessões daquele jogo até confirmar a parada e a inicialização; os demais jogos continuam disponíveis.
- O computador escolhido como destino precisa ter o jogo correspondente cadastrado. IDs e nomes de contas continuam locais e não precisam coincidir.
- Uma troca global pode ficar parcialmente concluída se um computador falhar durante a sequência. Cada jogo continua protegido pela confirmação em duas fases, e a autoridade mantém o próximo passo pendente.
- Uma página `running` continua confirmando somente o carregamento. Login e progresso precisam de validação de uso real.
