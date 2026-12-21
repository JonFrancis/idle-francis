# Idle Francis

Este glossário define a linguagem do produto para organizar jogos idle, contas e recompensas de canais no Windows e no Ubuntu.

## Jogos e contas

**Jogo**:
Um jogo idle cadastrado no Idle Francis com seu próprio endereço e suas contas.
_Evitar_: título, site (ao falar do jogo cadastrado)

**Grupo de jogo**:
A entrada de um único jogo, que contém o endereço dele e suas contas; não é uma coleção de jogos diferentes.
_Evitar_: deck, grupo de vários jogos

**Conta de jogo**:
Um login de um jogo, com progresso e sessão separados das outras contas do mesmo grupo.
_Evitar_: perfil (exceto quando se tratar de um conceito do próprio jogo)

**Sessão de jogo**:
O estado conectado e em execução de uma conta de jogo em um computador.
_Evitar_: aba (ao falar da conta em execução)

**Integração de jogo**:
O suporte específico que permite ao Idle Francis entender e aplicar os ajustes e limites confirmados de um jogo. Uma integração não implica autorização para automatizar ações dentro do jogo.
_Evitar_: suporte genérico (quando houver ajuste específico do jogo)

**Extensão de jogo**:
Um complemento de navegador vinculado a um grupo de jogo e disponível nas sessões das contas desse grupo.
_Evitar_: extensão global

No Grand Line IdleVerse, a integração mantém grupos e sessões isoladas e, com a economia global ligada, seleciona **Modo Light** quando a sessão perde o foco. A entrada automática em **Jogar** fica ativa para todas as contas e só age quando a sessão já está autenticada.

**Automação de jogo**:
Uma ação dentro de um jogo executada pelo Idle Francis para uma conta de jogo. Cada automação precisa ser estudada para o jogo correspondente e define as contas, o gatilho e o controle próprios; uma integração não implica autorização para executar ações.
_Evitar_: modo econômico (quando se trata de uma ação no jogo), integração (quando se trata de automação)

**Critério compartilhado de Hunt por conta**:
A preferência de uma conta PokéIdle, compartilhada entre Windows e Ubuntu, que define se ela fica manual ou troca para a Hunt liberada de maior XP, para a de maior XP em Outland ou para a de maior ouro por hora.
_Evitar_: checkbox de Hunt (ao falar da escolha entre critérios)

**Verificação diária de Hunt**:
A abertura temporária das sessões dos jogos atribuídos a cada computador às 18h de São Paulo, para permitir que a automação reavalie a Hunt com os dados atualizados do jogo.

## Execução das sessões

**Computador de execução**:
O computador onde uma sessão está rodando: Windows ou Ubuntu.
_Evitar_: servidor (ao falar do computador Windows)

**Computador do jogo**:
O computador de execução atribuído a um grupo de jogo. Jogos diferentes podem ficar em computadores diferentes; cada instalação mantém seus próprios grupos, contas, autenticação e armazenamento.
_Evitar_: computador ativo (ao indicar onde um jogo específico roda)

**Computador padrão**:
O computador definido pela ação global, usado como padrão para jogos sem uma atribuição individual. A ação global move os jogos correspondentes para esse computador.
_Evitar_: computador do jogo (quando se refere à configuração global)

**Troca de computador do jogo**:
Operação confirmada que encerra e confirma as contas daquele jogo na origem antes de o destino abrir as contas locais correspondentes. Se um computador ou a autoridade Ubuntu estiver indisponível, a troca fica pendente e não inicia o jogo no destino.
_Evitar_: transferência de sessão (cookies e autenticação continuam locais)

**Troca global de computador**:
Operação que transfere os jogos correspondentes um por vez para o mesmo computador, confirmando a parada de cada jogo antes de iniciar suas contas no destino.
_Evitar_: computador ativo (ao falar de atribuições individuais)

**Configuração local**:
Os ajustes específicos de uma instalação, como inicialização e restauração. A biblioteca de jogos e contas é compartilhada entre Windows e Ubuntu.
_Evitar_: configuração sincronizada

**Modo econômico**:
Uma forma de manter uma sessão em execução usando menos recursos. Pode reduzir o trabalho geral do navegador ou aplicar os ajustes próprios do jogo.
_Evitar_: parada, congelada (quando a sessão continua conectada)

**Economia global**:
Ajuste que reduz o trabalho do navegador nas sessões sem foco e aciona os modos de segundo plano confirmados para cada jogo. Ao desligá-la, o app para de aplicar novos modos automaticamente; um modo já selecionado dentro do jogo permanece.
_Evitar_: pausa geral dos jogos

**Energia do jogo**:
Controle que encerra as sessões de todas as contas de um jogo no computador atribuído e mantém o jogo desligado até que seja ligado novamente.
_Evitar_: economia global (as sessões continuam abertas no modo econômico)

**Painel do Ubuntu**:
A tela remota que mostra e controla as sessões em execução no Ubuntu.
_Evitar_: painel do Windows

## Recompensas de canais

**Canal acompanhado**:
Um canal da Twitch ou Kick cuja live está em execução para obter suas recompensas de visualização.
_Evitar_: live (ao falar do canal selecionado)

**Bônus de canal**:
Uma recompensa disponibilizada pela Twitch ou Kick durante o acompanhamento de um canal.
_Evitar_: pontos (ao falar de um bônus que ainda precisa ser coletado)

**Rodízio de canais**:
A troca entre canais acompanhados para priorizar um bônus próximo ou mais vantajoso.
_Evitar_: troca aleatória de canais
