# Twitch: pontos, Drops e referência de implementação

**Verificado em:** 3 de dezembro de 2026  
**Escopo:** pesquisa para o ticket T6 do Idle Francis. Esta nota separa o que a Twitch publica do que foi observado no Idleterino.

## Regras e comportamento publicados pela Twitch

- **Channel Points:** a Twitch informa que pontos de visualização são acumulados automaticamente quando a pessoa está autenticada e assiste ao canal. Bônus periódicos podem exigir um clique explícito para resgate. A Twitch também informa que os pontos são próprios de cada canal e que assinaturas aumentam o multiplicador de pontos de visualização: Tier 1 = 1,2×, Tier 2 = 1,4× e Tier 3 = 2×. Esses multiplicadores justificam priorizar canais em que a conta já é assinante, mas não são a mesma coisa que progresso de Drops. [Guia oficial para espectadores](https://help.twitch.tv/s/article/viewer-channel-point-guide?language=en_US)
- **Drops:** campanhas podem exigir tempo assistido e mostrar um aviso para resgatar o prêmio. A Twitch diz explicitamente que o progresso de Drops só conta em **um canal por vez**; abrir outros canais não acelera o Drop. Isso não documenta um limite geral de simultaneidade para Channel Points. [Como funcionam os Drops](https://help.twitch.tv/s/article/mission-based-drops?language=en_US)
- **Streams de squad:** a FAQ informa que os pontos são ganhos na transmissão principal. Não encontrei nas fontes oficiais consultadas um limite universal de quantas lives independentes podem render Channel Points ao mesmo tempo. A incerteza precisa ser resolvida com validação autorizada em uma conta real antes de anunciar qualquer limite ou ganho esperado. [FAQ oficial de Channel Points](https://help.twitch.tv/s/article/channel-points-faq)
- **Automação de recompensas:** as diretrizes proíbem “cheat” nos sistemas de recompensas, dando Drops e Channel Points como exemplos. A documentação descreve o bônus periódico como “click-to-claim”, mas não esclarece se um app de espectador pode clicar automaticamente em nome do usuário. Portanto, não há base oficial suficiente para afirmar que essa automação é permitida; manter resgate manual até obter confirmação da Twitch é a opção conservadora. [Diretrizes da comunidade](https://safety.twitch.tv/s/article/Community-Guidelines)
- **Login de app desktop:** a Twitch oferece fluxos oficiais para clientes públicos. A documentação recomenda Authorization Code com PKCE para apps desktop e outros clientes que não conseguem manter segredo com segurança; o login e a autorização ocorrem em uma página da Twitch. O Idle Francis deve usar um Client ID próprio registrado como app público, validar `state`, pedir o menor escopo necessário e nunca pedir nem armazenar a senha da Twitch. Não reutilizar o Client ID interno usado pelo site da Twitch ou copiado por terceiros. [Obter tokens OAuth](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/) · [Registrar um app](https://dev.twitch.tv/docs/authentication/register-app/)
- **API pública:** a documentação Helix de Channel Points cobre recompensas e resgates criados pelo broadcaster, não fornece uma API documentada para o saldo de Channel Points de um espectador. Os endpoints oficiais de Drops destinam-se ao fluxo de campanhas e entitlements de desenvolvedores/jogos. Evitar depender de GraphQL interno do site, de Client IDs de terceiros ou de respostas privadas não documentadas. [API de Channel Points](https://dev.twitch.tv/docs/api/reference/channel-points) · [Twitch Drops para desenvolvedores](https://dev.twitch.tv/docs/drops)

## Observações do código público do Idleterino

O [repositório público](https://github.com/ViinniSantoos/idleterino) tem licença MIT. A leitura foi feita sem executar o código nem autenticar contas. O arquivo [`platforms/twitch.js`](https://github.com/ViinniSantoos/idleterino/blob/main/platforms/twitch.js) mostra:

- Uma sessão persistente de navegador para a Twitch, com login feito pelo usuário na página da própria Twitch.
- Player separado por canal, com vídeo mudo e janelas ocultas. O padrão do módulo é duas lives, e o número é configurável.
- Um caminho de “baixa qualidade” que intercepta respostas `.m3u8` e reescreve a playlist para selecionar a variante de menor banda. Isso é detalhe interno do player, não API pública nem garantia de compatibilidade.
- Consulta de estado por GraphQL interno da Twitch, leitura do cookie `auth-token` e identificação da assinatura e de bônus disponíveis. Essa interface não é a Helix pública.
- Fila que abre chat oculto e chama `button.click()` no bônus de Channel Points. O código também tem uma rotina de teste local que aumenta o número de lives para medir o saldo de pontos. São comportamentos observados, não confirmação de que a Twitch autoriza essa automação ou simultaneidade.
- Rodízio que prioriza canais assinados e usa pontos/recompensas observados para escolher entre canais. A preferência do usuário é coerente com os multiplicadores oficiais de Channel Points, mas os dados e o algoritmo vêm da API interna.

As condições MIT precisam ser respeitadas se houver reutilização substancial de código, incluindo aviso de copyright e texto da licença. Para o Idle Francis, tratar o Idleterino como referência de arquitetura e UX; não copiar a integração interna de GraphQL, o Client ID do site, a modificação de playlists ou a automação de resgate como se fossem APIs suportadas.

## Decisões recomendadas para T6

1. Fazer login com OAuth oficial de app público e PKCE.
2. Usar a página oficial da Twitch para reprodução; oferecer qualidade baixa apenas por controles suportados pelo player, se houver. Não forçar qualidade reescrevendo playlists sem documentação oficial.
3. Mostrar progresso/pontos observados na interface da Twitch ou por método documentado; não alegar leitura via API oficial do saldo do espectador.
4. Não automatizar o clique de bônus até a Twitch esclarecer que a ação é permitida. Se for aprovado, incluir uma opção para desligar e registrar claramente que os bônus foram resgatados.
5. Tornar o número de lives configurável, mas não afirmar que duas (ou mais) contam: Drops têm regra oficial de uma por vez; Channel Points precisam de validação específica com o usuário e seguem proibida qualquer manipulação artificial de engajamento ou fraude de recompensas.

## Fontes primárias

- [Guia oficial para espectadores — Channel Points](https://help.twitch.tv/s/article/viewer-channel-point-guide?language=en_US)
- [FAQ oficial — Channel Points](https://help.twitch.tv/s/article/channel-points-faq)
- [Ajuda oficial — Drops](https://help.twitch.tv/s/article/mission-based-drops?language=en_US)
- [Diretrizes oficiais da comunidade](https://safety.twitch.tv/s/article/Community-Guidelines)
- [Autenticação OAuth oficial](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/)
- [Registro de app na Twitch](https://dev.twitch.tv/docs/authentication/register-app/)
- [API oficial de Channel Points](https://dev.twitch.tv/docs/api/reference/channel-points)
- [Drops para desenvolvedores](https://dev.twitch.tv/docs/drops)
- [Idleterino — código de integração Twitch](https://github.com/ViinniSantoos/idleterino/blob/main/platforms/twitch.js)
- [Idleterino — licença MIT](https://github.com/ViinniSantoos/idleterino/blob/main/LICENSE)
