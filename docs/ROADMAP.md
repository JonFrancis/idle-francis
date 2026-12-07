# Roadmap do Idle Francis

## MVP: jogos e plataformas de vídeo

- Gerenciar um grupo por jogo, com uma URL por grupo e várias contas isoladas.
- Manter sessões de jogos ativos ao alternar grupos e oferecer economia genérica, além dos modos específicos confirmados.
- Incluir PokéIdle e Grand Line IdleVerse respeitando os limites publicados.
- Rodar no Windows e Ubuntu, com configurações locais independentes.
- Manter o processo do Idle Francis e as sessões ativos no Windows quando a janela estiver oculta. A falha de seleção após reabrir foi corrigida; a checagem técnica passou e o proprietário aprovou o resultado do pacote atualizado (#16, concluída).
- PokéIdle no Windows: o proprietário confirmou que a recarga ao voltar para uma conta foi corrigida após atualizar o atalho (#14).
- Restaurar todas as contas no Ubuntu quando a restauração global estiver ligada, nenhuma quando desligada, e controlá-las por um painel privado no Tailscale.
- Oferecer no celular uma consulta simples do estado dos jogos no Ubuntu, usando acesso privado. **Concluído (#15):** formato C aprovado e legível no aparelho; painel instalado e aberto pelo atalho da tela inicial.
- **Grand Line IdleVerse (#6):** a validação real foi concluída no Ubuntu em 6 de dezembro. Uma conta autenticada permaneceu conectada após cerca de um minuto em segundo plano; o painel continuou com 7/7 páginas abertas e nenhuma falha. O indicador `Abates/h` passou de 646 para 647, uma taxa e não um total acumulado; a confirmação de progresso noturno continua sendo a confirmação manual anterior do proprietário. Na issue #17, o keyring foi provisionado, a release do vault foi implantada e os testes técnicos passaram em 7 de dezembro. Após reiniciar o serviço, mAin apareceu no nível 97 e o proprietário confirmou manualmente as duas contas logadas. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md). O reboot completo do Ubuntu (#9) segue para o fim da sequência.

## Progresso das issues do MVP de jogos

- **Concluída — #5, T4: Integração do PokéIdle.** Modos por conta, limite local, sessões isoladas e validações técnicas e de uso real estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A restauração da autenticação do Grand Line após reiniciar o aplicativo foi concluída separadamente na #17.
- **Concluída — #15: Consulta móvel do estado no Ubuntu.** Formato C aprovado; instalação pelo Chrome Android e abertura do atalho confirmadas pelo proprietário. Testes técnicos e verificações HTTPS privadas passaram.
- **Concluída — #6, T5: Integração do Grand Line IdleVerse.** Duas contas permanecem no limite local publicado; o isolamento e limite técnicos, a economia genérica e a amostra real de autenticação em segundo plano estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A confirmação noturna de progresso é anterior e manual.
- **Concluída — #17: Restauração do login do Grand Line.** O proprietário confirmou as duas contas logadas após reiniciar o serviço do aplicativo.
- **Concluída — #10: Painel remoto do Ubuntu.** Em 7 de dezembro, acesso HTTPS privado, identidade e limite de rede passaram; `check-panel.py` validou manifesto, ícones, WebSocket/VNC e retorno ao segundo plano. O proprietário confirmou a abertura da janela e a entrada correta pelo teclado; as validações #5/#6 já registram alternância de contas pela instalação Ubuntu. O encerramento individual de sessões permanece fora do escopo aprovado. Evidências em [MVP_VALIDATION.md](MVP_VALIDATION.md).
- **Próximas etapas — #7, #8 e #11.** O proprietário aprovou em 7 de dezembro a experiência atual do Idleterino para Twitch e Kick, aceitando o risco de sanções. A integração técnica foi empacotada no Windows e implantada no Ubuntu na release `channels-20261207-01`; compilação, 33 testes e verificações do serviço passaram. Prints de uso real confirmaram as contas conectadas e créditos de pontos no Windows: Twitch +496 em 17 canais; Kick +140 nos 12 canais mostrados, com cinco saldos finais ainda faltando. As issues #7/#8 seguem abertas para completar esses saldos e validar bônus, prioridade de assinaturas, rodízio, qualidade e limite de simultaneidade; o uso no Ubuntu também falta. O app consulta parceiros a cada seis horas e canais oficiais conforme os dados do PokéIdle; uma revisão semanal das fontes está agendada para acompanhar entradas e saídas. O pacote local com reconciliação de saídas está pronto, mas aguarda abertura e validação real; a sessão já aberta continua na versão anterior. Evidência em [MVP_VALIDATION.md](MVP_VALIDATION.md). Depois vem a validação geral #11; o reboot completo do Ubuntu (#9) continua para depois de #11.
- **Última tarefa operacional da sequência — #9: reboot completo do Ubuntu.** O reboot completo ainda falta confirmar e só deve ocorrer depois da validação geral #11. A restauração das duas contas Grand Line após reiniciar somente o aplicativo foi confirmada pelo proprietário. O boot completo continua condicionado à conclusão de #11.

## Twitch e Kick no MVP: integração e validação pendentes

O proprietário voltou a considerar Twitch e Kick essenciais para começar a usar o aplicativo. O objetivo inclui reprodução econômica, pontos, bônus, prioridade de assinaturas e rodízio, tomando o Idleterino como referência de experiência. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

Em 7 de dezembro, o proprietário escolheu reproduzir o comportamento atual do Idleterino em suas contas pessoais e aceitou o risco de sanções das plataformas. Essa decisão define o escopo de produto, sem conceder autorização da Twitch ou Kick. Os módulos de referência foram integrados localmente; o resultado técnico e as validações ainda necessárias estão em [TWITCH_KICK_IMPLEMENTATION.md](TWITCH_KICK_IMPLEMENTATION.md) e [MVP_VALIDATION.md](MVP_VALIDATION.md). Não presumir limites de lives que creditam pontos: medir com as contas reais. O MVP completo permanece aberto até as integrações e a validação geral serem confirmadas.

## Depois do MVP: extensões

Instalação e gerenciamento de extensões continuam no roadmap, após o fluxo principal de jogos e controle do Ubuntu.

## Depois do MVP: copiar a estrutura dos jogos

Exportar/importar grupos, URLs e nomes das contas para evitar recadastro. Cada instalação mantém suas preferências e seus logins independentes; a transferência não inclui cookies, tokens, senhas ou sessões autenticadas. Por enquanto, o login é feito separadamente em Windows e Ubuntu.
