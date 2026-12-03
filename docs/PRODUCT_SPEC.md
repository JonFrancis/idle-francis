# Idle Francis — especificação do produto

## Objetivo

Aplicativo pessoal para Windows e Ubuntu que organiza jogos idle em grupos, mantém contas isoladas em execução e oferece um modo econômico para sessões em segundo plano. O MVP foca nos jogos e no controle remoto do Ubuntu.

## MVP: jogos

- Cada grupo representa um jogo, guarda uma URL e pode conter várias contas.
- Cada conta tem cookies e armazenamento próprios na instalação local.
- É possível manter sessões de vários jogos ativas ao mesmo tempo. Alternar grupo muda a sessão visível; as outras sessões habilitadas continuam conectadas em modo econômico.
- Há um modo econômico global para sites desconhecidos e ajustes específicos apenas quando confirmados para um jogo.
- Windows e Ubuntu mantêm configurações, logins e sessões independentes.
- A restauração é uma opção global da instalação: ligada, abre todas as contas cadastradas em todos os grupos; desligada, não abre nenhuma automaticamente. A inicialização com o sistema é uma opção separada.
- Um painel remoto controla somente o Ubuntu, acessível pela rede privada gratuita Tailscale e sem serviço exposto publicamente. Um app de celular fica para depois.
- PokéIdle: suportar os modos conhecidos do jogo e limitar quatro contas cadastradas localmente. Os termos contam todas as contas da pessoa e impõem limites por rede; a instalação não coordena contas externas nem os dados do Windows e Ubuntu.
- Grand Line IdleVerse: limitar duas contas cadastradas localmente, agregado entre grupos. Os termos limitam duas contas por pessoa e por IP. O app gerencia grupos e sessões, sem automatizar ações do jogo; sessões escondidas usam apenas o modo econômico genérico.

## Histórias de usuário do MVP

1. Cadastrar um jogo uma vez e adicionar várias contas dentro do mesmo grupo.
2. Alternar entre grupos sem encerrar as sessões de outros jogos.
3. Escolher qual conta do grupo fica visível e ver se cada sessão está aberta.
4. Aplicar economia global e configurações específicas somente nos jogos que as suportam.
5. Usar cada computador com configuração e login locais, sem sincronizar cookies entre Windows e Ubuntu.
6. Habilitar uma restauração global para reabrir todas as contas cadastradas ao iniciar o app, ou desabilitá-la para abrir as contas manualmente.
7. Consultar e controlar as sessões do Ubuntu remotamente pela rede Tailscale.

## Pós-MVP: Twitch, Kick e extensões

Twitch e Kick continuam no roadmap, mas não bloqueiam o MVP de jogos. A ideia original de reprodução em segundo plano, pontos, bônus, prioridade e rodízio precisa ser reavaliada contra as regras oficiais atuais antes de qualquer implementação. As pesquisas estão em [Twitch](research/twitch-regras-e-referencia.md) e [Kick](research/kick-regras-e-referencia.md).

Instalação e gerenciamento de extensões também ficam para depois do MVP dos jogos.

## Decisões técnicas e de produto

- Um grupo por jogo; uma URL por grupo; uma sessão persistente e isolada por conta.
- A configuração local pertence à instalação onde foi criada. Windows e Ubuntu não sincronizam contas nem autenticação.
- O coordenador de execução local é a fronteira entre interface e sessões.
- Sessões escondidas permanecem ativas; economia genérica controla o trabalho do navegador e integrações podem aplicar modos específicos confirmados.
- O app não deve contornar regras de jogo, limites de conta, login, verificações antiabuso ou controles de plataforma.
- O servidor Ubuntu permanece na rede doméstica; Tailscale é apenas para acessar o painel e não roteia o tráfego dos jogos.

## Critérios de aceitação

- Um grupo guarda uma URL e várias contas com armazenamento separado.
- Criar, renomear e remover grupos e contas persiste na instalação local.
- Abrir contas de grupos distintos e alternar entre elas mantém as sessões habilitadas em execução no modo econômico.
- O limite do PokéIdle é imposto entre grupos locais e a interface lembra contas usadas fora da instalação.
- O limite do Grand Line IdleVerse é imposto entre grupos locais e a interface mostra a regra por pessoa/IP.
- Jogos sem integração conhecida continuam utilizáveis com o modo econômico genérico, sem atribuir ao jogo opções que ele não tem.
- Windows e Ubuntu usam diretórios locais separados para dados e cookies.
- Com restauração habilitada, a instalação retoma todas as contas cadastradas e mostra falhas em vez de reportar uma sessão inativa como ativa. Não há seleção de restauração por conta.
- O painel remoto controla somente Ubuntu, fica acessível apenas pela rede Tailscale configurada e não sincroniza credenciais.

## Validação

- Testar regras e persistência do catálogo, isolamento por conta, foco de grupo, modos econômicos e coordenação de sessões.
- Executar testes, typecheck e build em Windows e Linux.
- Validar os fluxos de jogo real somente com a conta do usuário e sem pedir senhas ou códigos no chat.
- Medir uso de recursos em modo normal e econômico no hardware disponível.
- Não incluir a correção do driver da GPU Ubuntu neste MVP.
