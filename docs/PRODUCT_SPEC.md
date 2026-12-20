# Idle Francis — especificação do produto

## Objetivo

Aplicativo pessoal para Windows e Ubuntu que organiza jogos idle em grupos, mantém contas isoladas em execução e oferece um modo econômico para sessões em segundo plano. O MVP inclui jogos, controle remoto do Ubuntu e integrações de Twitch e Kick conforme a experiência atual do Idleterino aprovada pelo proprietário.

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
- Grand Line IdleVerse: limitar duas contas cadastradas localmente, agregado entre grupos. Os termos limitam duas contas por pessoa e por IP. Com a economia global ligada, sessões escondidas também selecionam **Modo Light**. A entrada após restauração pode clicar em **Jogar** com ativação individual; não automatiza login ou cadastro.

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

## MVP: Twitch e Kick — mínimo aceito em 7 de dezembro de 2026

O proprietário aprovou o mínimo atual de Twitch e Kick para começar a usar o aplicativo, aceitou a experiência atual do Idleterino em suas contas pessoais e o risco de sanções das plataformas. A decisão define o escopo do produto, sem constituir autorização das plataformas. As issues #7 e #8 e [MVP_VALIDATION.md](MVP_VALIDATION.md) registram o aceite e as evidências. Não há observação semanal pendente para fechar o MVP.

## Configurações

O botão **Configurações** reúne as opções gerais e de inicialização, a escolha do computador ativo e o gerenciamento de extensões. A aba **Extensões** permite escolher complementos por grupo de jogo; cada conta mantém sua sessão e seus dados de extensão isolados. Os dois complementos do PokéIdle enviados pelo proprietário vêm selecionados nos grupos PokéIdle existentes e novos. Outros complementos podem ser importados de uma pasta, ZIP ou CRX e associados a grupos.

## Pós-MVP: prioridades e automações nativas

O MVP foi concluído após o reboot completo registrado na #9 em 7 de dezembro de 2026. As tarefas abaixo seguem no pós-MVP.

1. **Prioridade de amanhã — 10 de dezembro — login da Twitch no Ubuntu (#25):** a página de login mostra que o navegador não é compatível. O proprietário confirmou que o problema acontece somente no Ubuntu; reproduzir, diagnosticar, corrigir e validar o login real sem alterar o fluxo do Windows.
2. **Concluída — extensões por grupo #12:** Configurações gerencia extensões por grupo, e um botão **Rotom Sniper** na barra de contas abre o Cockpit para a sessão PokéIdle em foco. A lista não rola horizontalmente, o seletor individual de modo foi removido e a economia global permanece. O proprietário confirmou o resultado em 8 de dezembro.
3. **Concluída — modos econômicos #21:** PokéIdle e Grand Line foram atualizados; o proprietário confirmou visualmente o comportamento esperado. No Valor Idle, o modo continua sendo escolhido dentro do próprio jogo.
4. **Interface — #22 e #23:** mostrar o nível da conta PokéIdle e estudar o visual das abas Twitch.
5. **Exportar/importar — #13:** transferir grupos, URLs e nomes sem transferir autenticação.

**Automações nativas (#19) ficam no backlog, sem prioridade atual.** O Passe diário foi confirmado nas quatro contas, a entrada automática do Grand Line foi confirmada em uso real e o proprietário confirmou em 9 de dezembro que já validou a troca de Hunt e está tudo certo. As demais ideias já registradas permanecem adiadas. Novas ideias serão incluídas quando o proprietário as trouxer.

### Coordenação dos computadores de execução (#20, #38)

- O serviço privado existente no Ubuntu mantém o computador padrão, as atribuições por jogo e a transição pendente. O painel móvel e o cliente Windows usam essa autoridade compartilhada.
- Cada cartão de jogo no app e no painel mostra Ubuntu ou Windows e permite mover somente aquele jogo. A origem precisa encerrar e confirmar as contas correspondentes antes de o destino iniciar as contas locais; os outros jogos permanecem onde estão.
- O pareamento entre computadores usa a integração do jogo ou sua URL normalizada, não os IDs locais de grupos ou contas. O destino precisa ter esse jogo cadastrado.
- Inícios manuais e restauração normal seguem a atribuição do jogo. Uma troca explicitamente solicitada inicia as contas locais no destino mesmo se `restoreGameSessions` estiver desligada.
- A ação global continua disponível e transfere os jogos correspondentes um por vez. Jogos sem cadastro correspondente no destino impedem a operação global.
- Se a origem não confirmar a parada ou o destino estiver offline, a troca permanece pendente e não inicia o jogo no destino. Falhas de rede não autorizam tomada de controle automática.
- As configurações, grupos, logins, cookies e tokens continuam locais em cada computador. O Grand Line usa um cofre local cifrado também no Windows; nenhum token é enviado ao outro computador.
- No Windows empacotado, iniciar com o login do usuário vem ativado por padrão e pode ser desligado na interface. O início ocorre oculto na bandeja.

### PokéIdle — automações previstas na #19

- Resgatar o Passe diário grátis automaticamente às 14h00 de Brasília (`America/Sao_Paulo`) em todas as contas PokéIdle, sem botão ou ajuste de ativação; usar a interface normal e não tocar em VIP, compras ou gemas.
- **Troca automática da Hunt:** começa ligada por conta PokéIdle e pode ser pausada individualmente por um checkbox compacto, sem rótulo, junto ao botão `/hunt` da Barra Hunt dentro do jogo. Usa o cálculo atual da extensão em modo XP, sem adotar o ranking de ouro ou shiny. Só age em sessões abertas quando a conta tem a Barra Hunt habilitada; espera o botão oficial de saída de combate ficar disponível e usa os controles normais do mapa. Deixa modais abertos pela pessoa intactos. Se a recomendação ou a confirmação da troca falhar, não repete cliques indefinidamente; aguarda uma mudança de estado antes de tentar de novo. Em 9 de dezembro, o proprietário confirmou que já validou a automação e que está tudo certo; não detalhou conta nem passos do teste.
- Verificar atualizações oficiais no fim de cada dia e mostrar um resumo; horário e local ficam a definir. **A fazer, sem prioridade atual.**
- Estudar abrir os baús que hoje exigem ação manual. **A fazer, sem prioridade atual.**

### Grand Line IdleVerse

Após restaurar uma sessão autenticada, o Idle Francis pode clicar em **Jogar** quando a opção estiver ligada para aquela conta. A implementação, implantada em 8 de dezembro (#19), só age na origem oficial com token restaurado, formulário de autenticação ausente e um único controle visível com o texto exato **Jogar**. A opção começa desligada e nunca automatiza login ou cadastro. O proprietário confirmou em uso real que funcionou e aceita o risco dos termos; autorização expressa do operador não está registrada. A economia global também seleciona **Modo Light** quando a sessão perde o foco.

Também estão na #19, como backlog sem prioridade atual: abrir todos os bancos, abrir o Passe e renovar a expedição recolocando o mesmo personagem. Essas ideias ainda precisam de estudo, escopo e confirmação das regras do jogo. Novas ideias só serão acrescentadas quando o proprietário as trouxer.

### Valor Idle

Nenhuma automação nova definida; a entrada no jogo após restaurar uma sessão autenticada está coberta pela #18. Na home, o resumo mostra os cinco tipos de baú com quantidade e ícone em uma única faixa, e cada herói da equipe ativa em uma linha com retrato e nível. Usa a mesma tipografia dos outros resumos e não acrescenta outras estatísticas. Se uma imagem do jogo não estiver disponível, a faixa mantém uma abreviação do tipo de baú.

### Outros jogos

Criar uma seção por jogo quando houver ideias específicas para estudar.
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
- Twitch e Kick atendem ao mínimo aceito pelo proprietário e registrado nas issues #7 e #8 e em `MVP_VALIDATION.md`. A decisão do proprietário não representa autorização das plataformas.

## Validação

- Testar regras e persistência do catálogo, isolamento por conta, foco de grupo, modos econômicos e coordenação de sessões.
- Executar testes, typecheck e build em Windows e Linux.
- Validar os fluxos de jogo real somente com a conta do usuário e sem pedir senhas ou códigos no chat.
- Medir uso de recursos em modo normal e econômico no hardware disponível.
- Não incluir a correção do driver da GPU Ubuntu neste MVP.
