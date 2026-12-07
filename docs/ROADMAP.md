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
- **Grand Line IdleVerse (#6):** a validação real foi concluída no Ubuntu em 6 de dezembro. Uma conta autenticada permaneceu conectada após cerca de um minuto em segundo plano; o painel continuou com 7/7 páginas abertas e nenhuma falha. O indicador `Abates/h` passou de 646 para 647, uma taxa e não um total acumulado; a confirmação de progresso noturno continua sendo a confirmação manual anterior do proprietário. Reiniciar somente `idle-francis.service` restaurou as 7/7 páginas, mas a visualização do Grand Line voltou à tela pública sem login; evidência registrada em [MVP_VALIDATION.md](MVP_VALIDATION.md) e acompanhada na #17. A implementação local da restauração segura passou nos testes locais; o assistente está no Ubuntu, mas ainda falta executá-lo, implantar a release e confirmar com a conta real. O reboot completo do Ubuntu (#9) segue para o fim da sequência.

## Progresso das issues do MVP de jogos

- **Concluída — #5, T4: Integração do PokéIdle.** Modos por conta, limite local, sessões isoladas e validações técnicas e de uso real estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A autenticação do Grand Line após reinício continua separada na issue #17 e depende de um keystore seguro no Ubuntu.
- **Concluída — #15: Consulta móvel do estado no Ubuntu.** Formato C aprovado; instalação pelo Chrome Android e abertura do atalho confirmadas pelo proprietário. Testes técnicos e verificações HTTPS privadas passaram.
- **Concluída — #6, T5: Integração do Grand Line IdleVerse.** Duas contas permanecem no limite local publicado; o isolamento e limite técnicos, a economia genérica e a amostra real de autenticação em segundo plano estão registrados em [MVP_VALIDATION.md](MVP_VALIDATION.md). A confirmação noturna de progresso é anterior e manual; a perda de login ao recriar a sessão após reiniciar o aplicativo continua separada na #17.
- **Próximas etapas — #10 e #11.** Finalizar a validação do painel privado (#10) e concluir a validação geral do MVP (#11); Twitch/Kick (#7 e #8) continuam dependências abertas da #11.
- **Última tarefa operacional da sequência — #9: reboot completo do Ubuntu.** O reinício do serviço do app já foi validado: as páginas voltaram 7/7, mas a tela real do Grand Line ficou deslogada, conforme a #17. Ainda falta confirmar o boot do sistema e o retorno de serviço, painel e sessões. A pedido do proprietário, o reboot foi adiado e só deve acontecer depois de #10 e #11. A issue #17 agora tem implementação local aprovada para armazenar/restaurar o token via GNOME Keyring; ainda faltam provisionamento, implantação e validação real. O boot completo continua condicionado à sequência de #10 e #11.

## Twitch e Kick no MVP: pesquisa e decisão pendentes

O proprietário voltou a considerar Twitch e Kick essenciais para começar a usar o aplicativo. O objetivo inclui reprodução econômica, pontos, bônus, prioridade de assinaturas e rodízio, tomando o Idleterino como referência de experiência. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

Antes de implementar, definir quais partes podem usar interfaces autorizadas e quais exigiriam recursos não permitidos ou não documentados. A Kick proíbe bots para acumular pontos e manipulação de visualizações; não prometer cópia da reprodução oculta, rotação ou coleta automática do Idleterino sem resolver esse impedimento. Não presumir limites de lives simultâneas ou acesso a saldo de espectador por APIs privadas. O MVP completo permanece aberto enquanto o requisito de produto e a viabilidade não estiverem conciliados.

## Depois do MVP: extensões

Instalação e gerenciamento de extensões continuam no roadmap, após o fluxo principal de jogos e controle do Ubuntu.

## Depois do MVP: copiar a estrutura dos jogos

Exportar/importar grupos, URLs e nomes das contas para evitar recadastro. Cada instalação mantém suas preferências e seus logins independentes; a transferência não inclui cookies, tokens, senhas ou sessões autenticadas. Por enquanto, o login é feito separadamente em Windows e Ubuntu.
