# Roadmap do Idle Francis

## MVP: jogos e plataformas de vídeo

- Gerenciar um grupo por jogo, com uma URL por grupo e várias contas isoladas.
- Manter sessões de jogos ativos ao alternar grupos e oferecer economia genérica, além dos modos específicos confirmados.
- Incluir PokéIdle e Grand Line IdleVerse respeitando os limites publicados.
- Rodar no Windows e Ubuntu, com configurações locais independentes.
- Manter o processo do Idle Francis e as sessões ativos no Windows quando a janela estiver oculta. A falha de seleção após reabrir foi corrigida; a checagem técnica passou e o proprietário aprovou o resultado do pacote atualizado (#16, concluída).
- PokéIdle no Windows: o proprietário confirmou que a recarga ao voltar para uma conta foi corrigida após atualizar o atalho (#14).
- Restaurar as contas no Ubuntu quando a restauração global estiver ligada, nenhuma quando desligada, e controlá-las por um painel privado no Tailscale.
- Oferecer no celular uma consulta simples do estado dos jogos no Ubuntu, usando acesso privado. **Concluído (#15):** formato C aprovado e legível no aparelho; painel instalado e aberto pelo atalho da tela inicial.
- **Grand Line IdleVerse (#6):** a validação real foi concluída no Ubuntu em 6 de dezembro. Uma conta autenticada permaneceu conectada após cerca de um minuto em segundo plano; o painel continuou com 7/7 páginas abertas e nenhuma falha. O indicador `Abates/h` passou de 646 para 647, uma taxa e não um total acumulado; a confirmação de progresso noturno continua sendo a confirmação manual anterior do proprietário. Na issue #17, o keyring foi provisionado, a release do vault foi implantada e os testes técnicos passaram em 7 de dezembro. Após reiniciar o serviço, mAin apareceu no nível 97 e o proprietário confirmou manualmente as duas contas logadas. No reboot completo de 7 de dezembro (#9), as sessões PokéIdle retornaram e o Grand Line permaneceu autenticado; foi necessário clicar manualmente em **Jogar**. A entrada automática foi implementada e implantada em 8 de dezembro como parte da #19; depois da correção do link **Jogar**, o proprietário confirmou que funcionou em uso real em 9 de dezembro. O proprietário aceita o risco dos termos, mas não há autorização do operador registrada. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md).

## Progresso das issues do MVP de jogos

- **Concluída — #5, T4: Integração do PokéIdle.** Modos por conta, limite local, sessões isoladas e validações técnicas e de uso real estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A restauração da autenticação do Grand Line após reiniciar o aplicativo foi concluída separadamente na #17.
- **Concluída — #15: Consulta móvel do estado no Ubuntu.** Formato C aprovado; instalação pelo Chrome Android e abertura do atalho confirmadas pelo proprietário. Testes técnicos e verificações HTTPS privadas passaram.
- **Concluída — #6, T5: Integração do Grand Line IdleVerse.** Duas contas permanecem no limite local publicado; o isolamento e limite técnicos, a economia genérica e a amostra real de autenticação em segundo plano estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A confirmação noturna de progresso é anterior e manual.
- **Concluída — #17: Restauração do login do Grand Line.** O proprietário confirmou as duas contas logadas após reiniciar o serviço do aplicativo.
- **Concluída — #10: Painel remoto do Ubuntu.** Em 7 de dezembro, acesso HTTPS privado, identidade e limite de rede passaram; `check-panel.py` validou manifesto, ícones, WebSocket/VNC e retorno ao segundo plano. O proprietário confirmou a abertura da janela e a entrada correta pelo teclado; as validações #5/#6 já registram alternância de contas pela instalação Ubuntu. O encerramento individual de sessões permanece fora do escopo aprovado. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Concluída — #11: Validação geral do MVP.** Em 7 de dezembro, o proprietário confirmou que validou os critérios previstos em Windows e Ubuntu e considera o conjunto aprovado. Se surgir algum bug durante o uso, ele será acompanhado depois da abertura do MVP. Registro em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Concluídas — #7 Twitch e #8 Kick.** O proprietário confirmou que não há observação semanal pendente para o MVP. Os saldos sem leitura final em cinco canais Kick foram aceitos para o mínimo atual. A revisão semanal das fontes de canais segue agendada. Uma atualização de reconciliação de parceiros foi gerada em pacote Windows separado e ainda não foi validada com contas reais; ela é adicional ao mínimo aceito e não reabre #7/#8.
- **Concluída — #9: reboot completo do Ubuntu.** Em 7 de dezembro, o proprietário confirmou que todas as sessões PokéIdle voltaram como estavam e que a conta Grand Line permaneceu autenticada, embora tenha precisado clicar em **Jogar** para entrar. Após o boot, `idle-francis.service` estava ativo e habilitado, o serviço do keyring ativo e `/health` retornou `ready`; o proprietário abriu o painel. Naquele registro, o clique automático seguia para avaliação na #19; a implementação foi concluída depois, em 8 de dezembro. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md).

## Twitch e Kick no MVP: mínimo concluído

O proprietário confirmou que Twitch e Kick fazem parte do MVP e aceitou o mínimo atual para começar a usar o aplicativo. O escopo escolhido reproduz a experiência atual do Idleterino em suas contas pessoais; essa decisão define o escopo do produto. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

Em 7 de dezembro, o proprietário aceitou o risco de sanções das plataformas. Essa decisão não constitui autorização da Twitch ou Kick. As issues #7 e #8 foram concluídas após os registros reais descritos em [MVP_VALIDATION.md](MVP_VALIDATION.md). Não há observação adicional de uma semana pendente para fechar o MVP.

**Correção em acompanhamento — #26, T18: avisos de bônus e imagem das notificações.** A disponibilidade de bônus não gera mais notificações no pacote Windows atualizado, e os avisos de canal não incluem mais a imagem do Idleterino. A confirmação visual com uma recompensa real ainda está pendente; o registro técnico está em [MVP_VALIDATION.md](MVP_VALIDATION.md).


## Depois do MVP — prioridades por ordem

Com o reboot confirmado e a #9 concluída, estas são as prioridades pós-MVP.

1. **Concluída — login Twitch inicial no Ubuntu (#25):** o Device Code foi implantado em 9 de dezembro e o proprietário confirmou a autenticação real, sem alterar o login do Windows. A confirmação cobriu só OAuth; a consulta dos canais exigiu a correção separada em #29. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
2. **Encerrada como substituída — código de login Twitch (#28):** a sessão web local da issue #29 substitui endereço/código Device Code e remove o problema de janela externa invisível. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
3. **Em correção — autenticação e canais Twitch HTTP 401 (#29):** a Twitch rejeitou o Firefox do Ubuntu com “O teu navegador não é suportado atualmente”. O código está sendo trocado para o Chrome oficial, em perfil temporário e com sandbox habilitado; o pacote está preparado e aguarda instalação administrativa no Ubuntu. Depois serão feitos deploy e teste real, confirmando o nome e canais sem HTTP 401. O cadastro de desenvolvedor permanece intacto. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
4. **Concluída — extensões por grupo #12:** um botão **Rotom Sniper** abre o Cockpit da sessão PokéIdle em foco. Os cartões se ajustam sem rolagem horizontal; o seletor individual de modo foi removido e a economia global permanece. O proprietário confirmou o resultado. A implementação e validação estão em [MVP_VALIDATION.md](MVP_VALIDATION.md).
5. **Concluída — modos econômicos #21:** o ajuste de foco foi implantado no Ubuntu e no pacote Windows; PokéIdle recebe o modo salvo em segundo plano e Grand Line seleciona **Modo Light**. O proprietário confirmou visualmente o comportamento esperado. Valor Idle fica adiado até voltar a ficar online.
6. **Interface — #22 e #23:** exibir o nível da conta PokéIdle abaixo do nome e estudar uma apresentação melhor para as abas Twitch.
7. **Exportar/importar estrutura — #13:** manter como melhoria separada das extensões e automações, sem transferir logins ou sessões.

**Automações nativas — sem prioridade atual (#19):** o Passe diário grátis foi confirmado nas quatro contas; a entrada automática do Grand Line foi confirmada em uso real pelo proprietário em 9 de dezembro; e o proprietário confirmou que já validou a Hunt e está tudo certo. As outras ideias já registradas ficam no backlog, sem prioridade; o proprietário adicionará novas ideias quando quiser.

### #20 — Controle do computador ativo

Concluída em 7 de dezembro. Implementação, testes, deploy e troca Ubuntu → Windows → Ubuntu estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). O teste técnico de ida e volta usou uma conta Windows fictícia em `example.com`; depois da implantação, o proprietário confirmou que validou o funcionamento e que estava tudo certo, incluindo o comportamento após restauração. A issue #20 foi encerrada com essa confirmação.

### #21 — Modos econômicos por jogo — concluída

- **PokéIdle:** o modo salvo é aplicado ao sair de foco e não é reaplicado ao voltar, evitando recarga em primeiro plano. Deploy Ubuntu e pacote Windows concluídos; o proprietário confirmou visualmente o comportamento esperado.
- **Grand Line IdleVerse:** com economia global ligada, a sessão oculta seleciona a opção visível **Modo Light**. O proprietário confirmou visualmente o comportamento esperado. Os termos proíbem automação externa não autorizada e não esclarecem especificamente essa alteração de desempenho.
- **Valor Idle:** pendente. O proprietário adiou a validação porque o jogo está offline; retomar quando voltar.

### Automações nativas por jogo — backlog sem prioridade atual (#19)

**Concluída: #12 — extensões por grupo de jogo.** A tela Configurações oferece abas para opções gerais, computador ativo e extensões. As duas listagens escolhidas pelo proprietário são pré-selecionadas nos grupos PokéIdle; extensões importadas de pasta, ZIP ou CRX podem ser associadas a grupos. Um único botão **Rotom Sniper** na barra de contas abre o Cockpit na sessão em foco. O seletor manual de modo saiu dos cartões, que agora se ajustam em linhas sem rolagem horizontal; a economia global continua visível. O Cockpit abriu em teste isolado e o proprietário confirmou que está tudo certo após a entrega. A listagem de /hunt identifica o complemento como feito por fãs, não oficial.

As extensões específicas do Grand Line que estavam na #24 foram incorporadas a esta lista como automações dentro do Idle Francis. A #24 foi encerrada como duplicata depois da consolidação. Nenhuma extensão do Grand Line será criada como parte dessas ideias.

#### PokéIdle

- **Resgate diário gratuito do Passe:** automação nativa do Idle Francis, ligada para todas as contas PokéIdle, sem botão ou ajuste de ativação. Executa às **16h30 de Brasília (`America/Sao_Paulo`)** nas sessões abertas do computador ativo e resgata somente o prêmio grátis pela interface normal. Em 8 de dezembro de 2026, o proprietário confirmou o crédito nas quatro contas.
- **Troca automática da Hunt:** implantada em 8 de dezembro de 2026. Começa ligada por conta PokéIdle e pode ser pausada individualmente; usa o cálculo de XP da Barra Hunt e a interface normal do mapa, respeitando os bloqueios de combate e de intervalo entre Hunts. A correção visual deixou um único quadrado com `✓` ao lado de `/hunt`. Após um teste revelar que uma seleção recusada deixava o mapa aberto sem nova tentativa, a automação passou a aguardar `trocaLivreEm`, confirmar a mudança e repetir seleções recusadas até seis vezes. A correção está nos pacotes Windows e Ubuntu. Em 9 de dezembro, o proprietário confirmou que já validou a Hunt e que está tudo certo; não especificou a conta nem os passos do teste.
- **Atualizações do jogo — A fazer, sem prioridade atual:** verificar diariamente no fim do dia se há notas oficiais novas do PokéIdle e mostrar um resumo das mudanças e dos possíveis efeitos no Idle Francis. As atualizações costumam sair perto do meio-dia; horário exato e local do resumo ficam a definir. Retomar somente quando o proprietário recolocar a ideia como prioridade.
- **Abrir baús — A fazer, sem prioridade atual:** estudar a abertura automática dos baús que hoje exigem ação manual, identificando tipos, escolhas e condições antes de automatizar. Retomar somente quando o proprietário recolocar a ideia como prioridade.

#### Grand Line IdleVerse

- **Entrada após restaurar a sessão (#19) — corrigida e reimplantada em 8 de dezembro; confirmada em uso real em 9 de dezembro:** quando ativada para uma conta, clica no único botão ou link interno visível com o texto exato **Jogar**, no caminho `/play/index.html`, somente na origem HTTPS oficial, com token `gla.token` restaurado e sem formulário de autenticação visível. Ignora **Jogar agora**, links externos, login e cadastro. A opção individual começa desligada. O proprietário confirmou que funcionou e aceita o risco dos termos; os termos continuam proibindo automação externa não autorizada e não há autorização expressa do operador registrada.
- **Abrir todos os bancos — A fazer, sem prioridade atual:** estudar a automação da interface e as condições de abertura.
- **Abrir o Passe — A fazer, sem prioridade atual:** estudar o fluxo e confirmar se exige escolha, recurso ou gasto.
- **Renovar a expedição — A fazer, sem prioridade atual:** retirar o personagem que está na expedição e colocar esse mesmo personagem de volta; definir gatilho e confirmar regras antes de qualquer ação.

As três ideias do Grand Line foram registradas em 8 de dezembro de 2026. Continuam sem estudo, implementação ou validação e ficam sem prioridade atual. Não há outras ideias candidatas registradas; o proprietário as adicionará ao backlog quando quiser.

#### Valor Idle

Nenhuma automação nova definida. A entrada após restaurar uma sessão autenticada já foi tratada separadamente na #18.

#### Outros jogos

Adicionar uma seção para cada jogo identificado no catálogo do proprietário quando houver uma ideia para estudar.

### #22 — Nível da conta PokéIdle

Mostrar o nível abaixo do nome da conta sem sair do Ultra Economia nem recarregar a sessão.

### #23 — Abas Twitch

Rever a apresentação visual das abas de Twitch e deixar claro quais canais acompanhados têm lives em execução em segundo plano, distinguindo-os dos canais apenas configurados ou selecionados. A direção visual fica para estudo e revisão do proprietário antes de implementar mudanças.

### #13 — Exportar e importar a estrutura de jogos

Exportar/importar grupos, URLs e nomes das contas sem copiar cookies, tokens, senhas ou sessões autenticadas. Cada instalação mantém suas preferências e seus logins independentes.
