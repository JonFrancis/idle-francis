# Kick: Channel Points, Daily Rewards e referência de implementação

**Verificado em:** 3 de dezembro de 2026  
**Escopo:** pesquisa para o ticket T7 do Idle Francis. Esta nota distingue regras oficiais, documentação de desenvolvedor e observações do código do Idleterino.

## Regras e comportamento publicados pela Kick

- **Channel Points:** o guia oficial diz que pontos são acumulados automaticamente enquanto a pessoa está logada e assistindo a uma live que tenha o recurso habilitado: 10 pontos a cada 5 minutos; uma assinatura no canal dobra a taxa para 20 pontos a cada 5 minutos. O saldo e resgates são próprios de cada canal. Não há no guia bônus periódico de Channel Points que precise de clique para coletar. A Kick diz que screen mirroring e picture-in-picture não contam para pontos. [Guia para espectadores](https://help.kick.com/en/articles/10709188-guide-to-channel-points) · [Termos de Channel Points](https://kick.com/channel-points-terms-and-conditions)
- **Daily Rewards:** é um recurso separado de Channel Points. A ajuda oficial diz que a Kick acumula o tempo diário automaticamente; após uma hora de conteúdo, a pessoa precisa abrir a janela e tocar em **Claim** para obter o prêmio diário. O contador pode somar conteúdo visto ao longo do dia. A recompensa é reiniciada às 00:00 UTC. [Daily Rewards](https://help.kick.com/en/articles/15715119-daily-rewards-on-kick)
- **Bots, watch time e pontos:** os termos de Channel Points proíbem expressamente “artificially boosting watch time or using bots to accumulate Points” e permitem suspender acesso/cancelar pontos se a Kick entender que houve uso de bots ou meios artificiais para aumentar watch time ou acumular pontos. Os Termos de Serviço também proíbem sistemas automatizados para acessar o serviço, acesso por meios não fornecidos/autorizados, contorno de limites e carga desproporcional. [Termos de Channel Points, seções 7 e 9](https://kick.com/channel-points-terms-and-conditions) · [Termos de Serviço, seção 1.4](https://kick.com/terms-of-service)
- **Reprodução escondida e views:** as diretrizes proíbem bots, manipulação de engajamento e ferramentas de terceiros que inflem artificialmente views, seguidores ou interações. O acordo de desenvolvedor é mais explícito para embeds: pode desativar autoplay quando o player está escondido/obscurecido ou colocado ali principalmente para inflar contagem de espectadores. [Diretrizes da comunidade, Integridade e autenticidade](https://kick.com/community-guidelines) · [Acordo de desenvolvedor Kick, Schedule 1 — embeddable experiences](https://dev.kick.com/terms-of-service)
- **Implicação para o Idle Francis:** reproduzir lives em janelas ocultas, silenciadas e em baixa qualidade para ganhar pontos automaticamente, girá-las entre canais para manter a coleta, ou clicar automaticamente em recompensas é incompatível com os termos publicados sobre bots/watch time automatizado ou, no mínimo, não tem autorização documentada. O recurso Daily Rewards exige um clique consciente e não há orientação oficial permitindo que um terceiro o execute. Não implementar farm automático de pontos, reprodução invisível ou rodízio automático na Kick sem autorização escrita da plataforma. A reprodução manual de um canal escolhido pelo usuário, dentro do player oficial e sem automação de engajamento, é um escopo diferente.
- **Concorrência:** não encontrei um limite oficial numérico de lives que acumulem Channel Points simultaneamente. Isso não torna múltiplas reproduções automáticas aceitáveis: a proibição de bots para acumular pontos continua valendo independentemente do limite.
- **OAuth e API:** a Kick publica OAuth 2.1 com autorização do usuário, `state` e PKCE S256. A documentação do fluxo de código também requer `client_secret` na troca do código. Usar a página oficial para login sem pedir a senha no Idle Francis é viável em princípio, mas exige app registrado na Kick e um plano seguro para o segredo; não embutir um secret distribuível no aplicativo. [OAuth 2.1 — documentação oficial](https://docs.kick.com/getting-started/generating-tokens-oauth2-flow) · [Criar app no Kick Dev](https://dev.kick.com/)
- **API de pontos:** não encontrei nas APIs/documentação oficiais uma operação para ler o saldo de Channel Points de espectador. O Idle Francis não deve consultar endpoints `/api/v2` privados do site como substituto: o acordo de desenvolvedor restringe o uso a materiais documentados e proíbe derivar ou usar materiais não documentados sem autorização da Kick. [Documentação da API](https://docs.kick.com/) · [Acordo de desenvolvedor Kick](https://dev.kick.com/terms-of-service)

## Observações do código público do Idleterino

O [repositório público do Idleterino](https://github.com/ViinniSantoos/idleterino) está sob MIT. A leitura foi somente de código, sem executá-lo e sem autenticar conta. O arquivo [`platforms/kick.js`](https://github.com/ViinniSantoos/idleterino/blob/main/platforms/kick.js) mostra:

- Uma sessão persistente da Kick, com a pessoa entrando no site; a integração lê cookies da sessão. O fluxo não usa OAuth 2.1 documentado da Kick.
- Duas lives como padrão, com número configurável até 30. O comentário do código diz que um teste próprio com 12 lives em 30/10/2026 contou pontos de apenas aproximadamente duas lives; isso é relato de teste do projeto, não limite publicado pela Kick.
- Players reais em janelas ocultas e silenciadas, com qualidade mínima de 160p obtida interceptando e reescrevendo playlists `.m3u8`. O código esconde a janela no Linux e a deixa transparente no Windows.
- Consulta dos saldos, estado de assinatura e dados de canal via rotas internas como `/api/v2/channels/{slug}/points` e `/me`; o próprio comentário chama o endpoint de pontos de não documentado. Não é API autorizada pelas páginas públicas de documentação.
- Rodízio automático por metas de bônus, saldo e estado de assinatura. Canais assinados entram primeiro e ficam ativos; o código observa o benefício de 2× que a Kick documenta para assinantes.
- Não encontrei uma rotina de auto-claim no módulo Kick. A rotina de bônus avisa quando o saldo permite resgatar e abre a loja/chat para a pessoa agir.

Essas observações explicam o comportamento do Idleterino, mas não são evidência de permissão pela Kick. Não copiar o acesso a rotas internas, a reescrita da playlist, a reprodução escondida para pontos ou o rodízio de coleta. Qualquer reutilização substancial do código precisa preservar os avisos e as condições da licença MIT.

## Decisões recomendadas para T7

1. Não incluir reprodução escondida/automática, rodízio de canais ou automação para acumular Channel Points; a política publicada proíbe bots para ganhar pontos.
2. Não clicar automaticamente em **Claim** de Daily Rewards; pedir autorização escrita antes de transformar esse passo da interface em automação.
3. Se houver integração Kick, limitar o escopo inicial ao login oficial OAuth 2.1 com app registrado e à abertura manual do canal no player oficial. Não ler saldo com endpoints privados.
4. Não prometer contagem simultânea: não há limite numérico oficial publicado para Channel Points, mas isso não autoriza automação de múltiplos players.

## Fontes primárias

- [Termos de Serviço da Kick](https://kick.com/terms-of-service)
- [Diretrizes da comunidade](https://kick.com/community-guidelines)
- [Channel Points — termos e condições](https://kick.com/channel-points-terms-and-conditions)
- [Channel Points — guia para espectadores](https://help.kick.com/en/articles/10709188-guide-to-channel-points)
- [Daily Rewards — ajuda oficial](https://help.kick.com/en/articles/15715119-daily-rewards-on-kick)
- [Kick Developer Agreement e termos de API](https://dev.kick.com/terms-of-service)
- [OAuth 2.1 da Kick](https://docs.kick.com/getting-started/generating-tokens-oauth2-flow)
- [Kick Developer Docs](https://docs.kick.com/)
- [Idleterino — integração Kick](https://github.com/ViinniSantoos/idleterino/blob/main/platforms/kick.js)
- [Idleterino — licença MIT](https://github.com/ViinniSantoos/idleterino/blob/main/LICENSE)
