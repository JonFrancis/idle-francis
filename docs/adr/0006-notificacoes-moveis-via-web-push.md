# Notificações móveis via Web Push

**Status:** aceita em 11 de dezembro de 2026.

## Contexto

O proprietário quer receber no celular avisos de Hunt parada e eventos de jogo enquanto o painel móvel estiver fechado. O painel já é uma PWA acessada por HTTPS privado no Tailscale, e o serviço Ubuntu permanece ativo sem o celular conectado.

## Decisão

O serviço Ubuntu monitora as sessões Ubuntu e envia Web Push diretamente para as subscriptions autorizadas pela PWA. A inscrição e a remoção são feitas em Configurações no celular, após a permissão explícita do navegador. O cliente Windows não consulta nem envia eventos de notificações.

PokéIdle e Grand Line reportam o estado da Hunt a cada cinco segundos. Um aviso de inatividade exige cinco minutos contínuos em um estado conhecido sem Hunt; a medição reinicia quando a Hunt retorna ou o resumo fica desatualizado. No PokéIdle, contagens já existentes servem de baseline ao abrir uma sessão; só aumentos posteriores de shinies capturados e drops raros geram aviso. O estado de voto é consultado na página autenticada de cada conta PokéIdle, pelo endpoint de consulta do próprio jogo. Só o resultado booleano chega ao processo principal; token algum é enviado ao painel ou à subscription.

O serviço gera e guarda as chaves VAPID e as subscriptions em `userData/mobile-notifications/push-state.json`, no armazenamento local do Ubuntu, com diretório `0700` e arquivo `0600`. Assinaturas expiradas são removidas. O service worker mostra o aviso e abre o painel ao tocar nele.

## Consequências

- Os avisos dependem de permissão de notificações e de uma subscription ativa no celular; a revisão de entrega real requer confirmação do proprietário.
- O Ubuntu precisa de saída HTTPS para os serviços de push do navegador. Nenhum servidor de aplicação adicional é introduzido.
- Reinicializar o serviço mantém a chave e as subscriptions locais, sem copiar credenciais entre computadores.
- Alertas de contadores não são emitidos para eventos anteriores ao primeiro resumo de cada sessão.

## Alternativas consideradas

- **Usar somente polling do celular:** rejeitada porque o navegador precisaria manter o painel aberto e conectado.
- **Transferir cookies ou tokens de jogo ao serviço de push:** rejeitada; a leitura de voto ocorre dentro da sessão da conta e somente o estado de disponibilidade é reportado.
- **Monitorar o cliente Windows:** rejeitada pelo escopo aprovado; somente as sessões Ubuntu geram estes avisos.
