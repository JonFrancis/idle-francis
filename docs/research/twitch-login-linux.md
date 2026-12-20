# Login da Twitch no Ubuntu Server: pesquisa e caminhos viáveis

Data: 10 de dezembro de 2026
Escopo: revisar o fluxo atual do Idle Francis, as tentativas já feitas no Ubuntu Server e as alternativas oficiais. Não fiz novo envio de credenciais nem repeti uma tentativa de login.

## O que o Idle Francis já faz

No Linux, **Entrar** abre o Chrome oficial em um perfil temporário isolado por conta. O app usa o pipe privado de DevTools do próprio processo para detectar a sessão, lê somente os cookies `auth-token` e `unique_id`, importa-os para a partição local da conta no mesmo servidor e apaga o perfil temporário. Não abre uma porta de depuração na rede nem desativa o sandbox.

O código local e o código da release ativa no Ubuntu têm o mesmo SHA-256 (`9c0cc4f66ff558762139b1c226962da16e5d985dfdbde80dc734f2ce71969c52`). O serviço `idle-francis.service` está ativo. O arquivo de diagnóstico seguro, que registra somente status e código numérico, foi atualizado pela última vez em 9 de dezembro e não contém uma nova tentativa desta investigação.

## Evidências acumuladas no servidor

- O login direto da Twitch no Chrome oficial 159.0.8154.58, iniciado pelo app, mostrou novamente o aviso de navegador não suportado; a captura limitada registrou HTTP 400 e código 5025. Não guardou URL, corpo, cookies, cabeçalhos ou credenciais.
- Chrome normal sem pipe de depuração na Xvfb e Chrome normal em Xorg com NVIDIA real mostraram o mesmo aviso. Portanto, nem o pipe de depuração, nem Xvfb, nem a ausência de GPU explicam o problema sozinhos.
- Uma tentativa de login pelo Firefox no Ubuntu também mostrou o aviso. Chrome e Firefox normais funcionam em Windows e Linux desktop, segundo o proprietário, inclusive na mesma rede doméstica e sem VPN/proxy.
- O login Device Code foi concluído e validou um token OAuth; contudo, esse token retornou HTTP 401 na consulta GraphQL privada `currentUser` usada pelo módulo. Trocar o Client ID ou o formato do cabeçalho não resolveu. Esse fluxo não criou a sessão web Twitch necessária ao caminho atual.
- Esses testes já separam a integração do app de fatores do host. Um novo app no mesmo Ubuntu repetiria o host e a rede, sem uma hipótese nova para explicar ou corrigir o 5025.

Os detalhes dos testes, incluindo a tentativa separada de login social pelo Google e os limites das capturas, estão em [twitch-ubuntu-login-investigation.md](twitch-ubuntu-login-investigation.md) e na seção da [issue #29 em MVP_VALIDATION.md](../MVP_VALIDATION.md).

## O que a documentação oficial esclarece

- A Twitch suporta oficialmente as duas versões mais recentes de Chrome e Firefox no navegador desktop, sem excluir Linux. Para falhas nesses navegadores, recomenda desativar extensões, limpar dados, reiniciar, conferir software que redireciona a conexão e testar outro dispositivo/rede; se persistir, orienta contatar o suporte com navegador, versão, sistema, passos, captura e erros de console. [Twitch — Supported Browsers](https://help.twitch.tv/s/article/supported-browsers?language=en_US)
- A Twitch oferece OAuth PKCE para aplicativos desktop públicos e Device Code para dispositivos como consoles. Esses fluxos retornam tokens para APIs com os escopos autorizados. Eles não são documentados como forma de criar o cookie `auth-token` do site ou de autorizar o GraphQL privado usado pelo módulo. O Device Code já foi tentado no projeto e não resolveu a sessão de navegador. [Twitch Developers — OAuth tokens](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth)
- A RFC 8252 recomenda navegador externo para autorização OAuth de aplicativos nativos e permite que provedores rejeitem webviews embutidas. Isso é relevante para OAuth de um app; não explica sozinho este caso, porque o Chrome e Firefox externos do Ubuntu também já foram testados e recusados. [IETF — RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html)
- A documentação pública não identifica o motivo interno do código 5025 nem publica uma correção para este host. Um relato no fórum de desenvolvedores associa o código a `integrity failed`, mas não é uma explicação oficial nem prova de qual sinal a Twitch rejeitou. [Relato no fórum de desenvolvedores](https://discuss.dev.twitch.com/t/user-login-flow-https-passport-twitch-tv-integrity-400-with-erc-2025/41026)
- A API pública de Channel Points documenta funções para recompensas e resgates do broadcaster, não uma API para ler o saldo de espectador. As Diretrizes da Comunidade da Twitch também proíbem trapacear o sistema de recompensas, citando Channel Points e Drops. [Channel Points API](https://dev.twitch.tv/docs/api/reference/channel-points) · [Diretrizes da Comunidade](https://safety.twitch.tv/s/article/Community-Guidelines)

## Decisão técnica e próximo passo

Não encontrei uma implementação de código, OAuth ou mudança de navegador que tenha evidência para criar uma sessão web aceita pela Twitch neste host. PKCE/Device Code pode autenticar um cliente para APIs documentadas, mas não substitui o cookie de sessão. O navegador externo e o navegador normal já foram exercitados; não há motivo comprovado para implantar outro app ou repetir o mesmo login.

Não alterar User-Agent, imitar sinais de integridade, usar endpoints privados ou transferir cookies de outro computador é uma solução oficial ou estável. As evidências disponíveis não justificam um novo release do Idle Francis. Manter a issue #29 aberta e pedir à Twitch, pelo [formulário oficial de suporte](https://help.twitch.tv/s/contactsupport?language=en_US), que identifique a configuração suportada para Chrome/Linux neste host. Usar a captura anterior, cobrindo qualquer dado pessoal, e pedir diagnóstico para o código 5025. Retomar a implementação se o suporte apontar uma configuração concreta ou se aparecer uma hipótese nova que mude uma variável não testada.
