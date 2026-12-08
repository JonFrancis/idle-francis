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
- **Grand Line IdleVerse (#6):** a validação real foi concluída no Ubuntu em 6 de dezembro. Uma conta autenticada permaneceu conectada após cerca de um minuto em segundo plano; o painel continuou com 7/7 páginas abertas e nenhuma falha. O indicador `Abates/h` passou de 646 para 647, uma taxa e não um total acumulado; a confirmação de progresso noturno continua sendo a confirmação manual anterior do proprietário. Na issue #17, o keyring foi provisionado, a release do vault foi implantada e os testes técnicos passaram em 7 de dezembro. Após reiniciar o serviço, mAin apareceu no nível 97 e o proprietário confirmou manualmente as duas contas logadas. No reboot completo de 7 de dezembro (#9), as sessões PokéIdle retornaram e o Grand Line permaneceu autenticado; foi necessário clicar manualmente em **Jogar**. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md). A entrada automática após restauração está separada na #19, sujeita às regras do jogo.

## Progresso das issues do MVP de jogos

- **Concluída — #5, T4: Integração do PokéIdle.** Modos por conta, limite local, sessões isoladas e validações técnicas e de uso real estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A restauração da autenticação do Grand Line após reiniciar o aplicativo foi concluída separadamente na #17.
- **Concluída — #15: Consulta móvel do estado no Ubuntu.** Formato C aprovado; instalação pelo Chrome Android e abertura do atalho confirmadas pelo proprietário. Testes técnicos e verificações HTTPS privadas passaram.
- **Concluída — #6, T5: Integração do Grand Line IdleVerse.** Duas contas permanecem no limite local publicado; o isolamento e limite técnicos, a economia genérica e a amostra real de autenticação em segundo plano estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A confirmação noturna de progresso é anterior e manual.
- **Concluída — #17: Restauração do login do Grand Line.** O proprietário confirmou as duas contas logadas após reiniciar o serviço do aplicativo.
- **Concluída — #10: Painel remoto do Ubuntu.** Em 7 de dezembro, acesso HTTPS privado, identidade e limite de rede passaram; `check-panel.py` validou manifesto, ícones, WebSocket/VNC e retorno ao segundo plano. O proprietário confirmou a abertura da janela e a entrada correta pelo teclado; as validações #5/#6 já registram alternância de contas pela instalação Ubuntu. O encerramento individual de sessões permanece fora do escopo aprovado. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Concluída — #11: Validação geral do MVP.** Em 7 de dezembro, o proprietário confirmou que validou os critérios previstos em Windows e Ubuntu e considera o conjunto aprovado. Se surgir algum bug durante o uso, ele será acompanhado depois da abertura do MVP. Registro em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Concluídas — #7 Twitch e #8 Kick.** O proprietário confirmou que não há observação semanal pendente para o MVP. Os saldos sem leitura final em cinco canais Kick foram aceitos para o mínimo atual. A revisão semanal das fontes de canais segue agendada. Uma atualização de reconciliação de parceiros foi gerada em pacote Windows separado e ainda não foi validada com contas reais; ela é adicional ao mínimo aceito e não reabre #7/#8.
- **Concluída — #9: reboot completo do Ubuntu.** Em 7 de dezembro, o proprietário confirmou que todas as sessões PokéIdle voltaram como estavam e que a conta Grand Line permaneceu autenticada, embora tenha precisado clicar em **Jogar** para entrar. Após o boot, `idle-francis.service` estava ativo e habilitado, o serviço do keyring ativo e `/health` retornou `ready`; o proprietário abriu o painel. O clique automático é uma ação do jogo e segue para avaliação na #19, sem bloquear o fechamento do MVP. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md).

## Twitch e Kick no MVP: mínimo concluído

O proprietário confirmou que Twitch e Kick fazem parte do MVP e aceitou o mínimo atual para começar a usar o aplicativo. O escopo escolhido reproduz a experiência atual do Idleterino em suas contas pessoais; essa decisão define o escopo do produto. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

Em 7 de dezembro, o proprietário aceitou o risco de sanções das plataformas. Essa decisão não constitui autorização da Twitch ou Kick. As issues #7 e #8 foram concluídas após os registros reais descritos em [MVP_VALIDATION.md](MVP_VALIDATION.md). Não há observação adicional de uma semana pendente para fechar o MVP.

## Depois do MVP — prioridades por ordem

Com o reboot confirmado e a #9 concluída, estas são as prioridades pós-MVP.

1. **Fase atual — extensões por grupo #12:** um botão **Rotom Sniper** na barra de contas abre o Cockpit da sessão PokéIdle em foco. A lista de contas se ajusta sem rolagem horizontal, e o seletor individual de modo saiu da interface; o botão de economia global permanece. O pacote Windows atualizado e seus atalhos estão prontos; a janela em execução ainda usa a versão anterior. A release Ubuntu anterior está saudável, e a release desta interface aguarda a desconexão do painel antes do deploy. Falta validar a mudança visual e testar o Cockpit numa conta real; evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md).
2. **Validação em aberto — #21:** o ajuste de foco está implantado no Ubuntu e no pacote Windows: PokéIdle só recebe o modo em segundo plano e Grand Line seleciona **Modo Light** ao perder foco. Faltam confirmação visual de uso real no Windows e dentro do jogo. Valor Idle fica adiado até voltar a ficar online.
3. **Mesma fase — automações nativas #19 e extensões específicas #24:** desenvolver as frentes em conjunto depois de validar o suporte geral de extensões por grupo.
3. **Melhorias de interface:** exibir o nível da conta PokéIdle abaixo do nome (#22) e estudar uma apresentação melhor para as abas Twitch (#23).
4. **Exportar/importar estrutura — #13:** manter como melhoria separada das extensões e automações, sem transferir logins ou sessões.

### #20 — Controle do computador ativo

Concluída em 7 de dezembro. Implementação, testes, deploy e troca Ubuntu → Windows → Ubuntu estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). O teste técnico de ida e volta usou uma conta Windows fictícia em `example.com`; depois da implantação, o proprietário confirmou que validou o funcionamento e que estava tudo certo, incluindo o comportamento após restauração. A issue #20 foi encerrada com essa confirmação.

### #21 — Modos econômicos por jogo

- **PokéIdle:** o modo escolhido é aplicado ao sair de foco e não é reaplicado ao voltar. Isso evita a recarga em primeiro plano. A release Ubuntu passou 43 testes, typecheck, carregamento/fechamento Electron e health/painel; o pacote Windows foi gerado e o atalho atualizado. Falta reabrir o app no Windows e confirmar em uso real.
- **Grand Line IdleVerse:** com economia global ligada, ao perder o foco a sessão seleciona a opção visível **Modo Light**. A release passou pelas verificações técnicas no Ubuntu; falta confirmar visualmente o estado dentro do jogo. Os termos proíbem automação externa não autorizada e não esclarecem especificamente essa alteração de desempenho.
- **Valor Idle:** pendente. O proprietário adiou a validação porque o jogo está offline; retomar quando voltar.

### Extensões e automações — mesma fase (#12, #19 e #24)

**Fase atual: #12 — extensões por grupo de jogo.** A tela Configurações oferece abas para opções gerais, computador ativo e extensões. As duas listagens escolhidas pelo proprietário são pré-selecionadas nos grupos PokéIdle; extensões importadas de pasta, ZIP ou CRX podem ser associadas a grupos. Um único botão **Rotom Sniper** na barra de contas abre o Cockpit na sessão em foco. O seletor manual de modo saiu dos cartões, que agora se ajustam em linhas sem rolagem horizontal; a economia global continua visível. O Cockpit abriu em teste isolado e encontrou outra página na mesma sessão; falta confirmar as funções dentro de uma conta real. O Ubuntu está saudável na release anterior; o deploy desta interface aguarda o painel ficar desconectado. A build Windows atualizada precisa ser aberta pelo atalho para mostrar a interface. A listagem de /hunt identifica o complemento como feito por fãs, não oficial.

Em seguida, desenvolver extensões específicas (#24) e automações dentro do Idle Francis (#19) na mesma fase pós-MVP. A automação nativa deve ter ativação própria por conta e não pode ser inferida apenas pela existência de uma integração.

#### PokéIdle

- **Resgate diário gratuito do Passe:** migrar para o Idle Francis o comportamento da extensão local já existente. A referência atual mantém ativação explícita por conta, agenda às 00:30 no horário local e resgata somente o Passe gratuito, sem VIP, compras ou gasto de gemas.
- **Troca automática da Hunt:** usar a recomendação da extensão Barra Hunt para identificar a Hunt de melhor XP e trocar a Hunt da conta automaticamente quando ativada. Estudar como confirmar que a recomendação está atualizada e pertence à conta certa.
- **Promoção semanal de Pokébolas:** avisar por conta se a compra de 1.000 Pokébolas da melhor qualidade por 5 diamantes azuis já foi feita naquela semana e mostrar quanto falta para a próxima elegibilidade. O escopo inicial é lembrete e contagem regressiva, sem compra automática; se o jogo não expuser a compra com segurança, permitir marcação manual.
- **Atualizações do jogo:** verificar diariamente no fim do dia se há notas oficiais novas do PokéIdle e mostrar um resumo das mudanças e dos possíveis efeitos no Idle Francis. As atualizações costumam sair perto do meio-dia; horário exato e local do resumo ficam a definir.
- **Abrir baús:** estudar a abertura automática dos baús que hoje exigem ação manual, identificando tipos, escolhas e condições antes de automatizar.

#### Grand Line IdleVerse

- **Entrada após restaurar a sessão (#19):** o proprietário solicitou retomar automaticamente o jogo, clicando em **Jogar** quando essa tela aparecer. Os termos oficiais proíbem automação externa não autorizada; verificar a autorização para essa ação e prever ativação explícita por conta antes de implementar. A integração atual mantém sessões e usa economia genérica.
- **Extensões específicas (#24):** ideias registradas em 8 de dezembro de 2026, ainda sem estudo, implementação ou validação:
  - Abrir todos os bancos do Grand Line.
  - Abrir o Passe do Grand Line.
  - Renovar a expedição automaticamente: retirar o personagem que está na expedição e colocar esse mesmo personagem de volta.

  Próximo passo: esclarecer o comportamento e os controles por conta, identificar extensões existentes ou necessárias e revisar as regras e interfaces do jogo. Coordenar com o suporte de extensões por grupo (#12) e, no caso da expedição, com o estudo de automações nativas (#19).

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
