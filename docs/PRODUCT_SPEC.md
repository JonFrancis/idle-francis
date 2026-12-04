# Idle Francis — especificação do produto

## Objetivo

Aplicativo pessoal para Windows e Ubuntu que organiza jogos idle em grupos, mantém contas isoladas em execução e oferece um modo econômico para sessões em segundo plano. O MVP inclui jogos, controle remoto do Ubuntu e a integração desejada de Twitch e Kick, sujeita à verificação dos métodos permitidos pelas plataformas.

## MVP: jogos

- Cada grupo representa um jogo, guarda uma URL e pode conter várias contas.
- Cada conta tem cookies e armazenamento próprios na instalação local.
- É possível manter sessões de vários jogos ativas ao mesmo tempo. Alternar grupo muda a sessão visível; as outras sessões habilitadas continuam conectadas em modo econômico.
- Há um modo econômico global para sites desconhecidos e ajustes específicos apenas quando confirmados para um jogo.
- Windows e Ubuntu mantêm configurações, logins e sessões independentes.
- No Windows, o processo do Idle Francis permanece ativo e mantém as sessões em execução quando a janela não está visível. A forma de ocultar/restaurar a janela será definida na interação do app.
- A restauração é uma opção global da instalação: ligada, abre todas as contas cadastradas em todos os grupos; desligada, não abre nenhuma automaticamente. A inicialização com o sistema é uma opção separada.
- Um painel remoto controla somente o Ubuntu, acessível pela rede privada gratuita Tailscale e sem serviço exposto publicamente. No MVP, o celular precisa oferecer ao menos uma tela de consulta do estado das sessões no servidor, sem controle completo; o formato final dessa tela será decidido com o proprietário.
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
8. Consultar pelo celular se os jogos do Ubuntu estão rodando, sem depender de uma interface completa de controle.
9. Deixar o Idle Francis do Windows ativo em segundo plano para preservar as sessões mesmo sem a janela visível.

## MVP: Twitch e Kick — viabilidade pendente

O proprietário voltou a incluir Twitch e Kick no critério de uso do aplicativo em 4 de dezembro de 2026. Ele deseja contas pessoais logadas, reprodução econômica em segundo plano, acompanhamento de pontos, bônus, prioridade de canais assinados e rodízio automático, com comportamento semelhante ao Idleterino. Esta é a necessidade de produto, ainda não uma implementação aprovada.

As [pesquisas da Twitch](research/twitch-regras-e-referencia.md) e da [Kick](research/kick-regras-e-referencia.md) mostram limites importantes: a Kick proíbe bots para acumular pontos e manipulação artificial de visualizações; não foi encontrada autorização oficial para copiar reprodução oculta, rodízio de coleta e resgate automático. A viabilidade e o desenho de cada recurso precisam ser resolvidos antes da implementação. Se o comportamento exigido não puder ser oferecido por meios permitidos, o requisito permanece aberto e o MVP completo não deve ser declarado pronto.

## Pós-MVP: extensões

Instalação e gerenciamento de extensões ficam para depois do MVP.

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
- No Windows, ocultar ou minimizar a janela não encerra o processo nem as sessões de jogo; encerrar o aplicativo explicitamente encerra as sessões.
- Com restauração habilitada, a instalação retoma todas as contas cadastradas e mostra falhas em vez de reportar uma sessão inativa como ativa. Não há seleção de restauração por conta.
- O painel remoto controla somente Ubuntu, fica acessível apenas pela rede Tailscale configurada e não sincroniza credenciais.
- No celular, uma visualização privada e simples mostra o estado das sessões do Ubuntu; não exige controle completo dos jogos.
- Twitch e Kick têm uma solução revisada e validada com o proprietário para reprodução, estado e recompensas dentro dos métodos permitidos pelas plataformas; os requisitos de automação ainda dependem dessa revisão.

## Validação

- Testar regras e persistência do catálogo, isolamento por conta, foco de grupo, modos econômicos e coordenação de sessões.
- Executar testes, typecheck e build em Windows e Linux.
- Validar os fluxos de jogo real somente com a conta do usuário e sem pedir senhas ou códigos no chat.
- Medir uso de recursos em modo normal e econômico no hardware disponível.
- Não incluir a correção do driver da GPU Ubuntu neste MVP.
