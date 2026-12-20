# Coordenação do computador ativo pelo serviço Ubuntu

**Status:** substituída pela [ADR 0006](0006-controle-do-computador-por-jogo.md) em 14 de dezembro de 2026.

## Contexto

O proprietário precisa escolher Windows ou Ubuntu como o único computador que abre sessões de jogo. As instalações mantêm grupos, autenticação e preferências independentes. O serviço e o painel privado do Ubuntu já existem e permanecem ativos mesmo quando as sessões de jogo são executadas no Windows.

## Decisão

O serviço existente no Ubuntu é a autoridade única. Ele persiste o computador ativo e a transição em `host-control.json`; o painel móvel solicita mudanças e o cliente Windows consulta e confirma a mesma transição pela origem privada HTTPS do Tailscale. O primeiro estado é Ubuntu.

Uma troca exige confirmação do usuário e tem duas fases. Primeiro, o computador atual encerra todas as views e confirma a parada. Só então a autoridade seleciona o destino e permite que ele abra todas as contas locais. A inicialização do destino não consulta `restoreGameSessions`; a preferência continua controlando somente uma inicialização normal sem troca pendente.

Se a origem não responder, a autoridade permanece aguardando a confirmação. Se o destino estiver offline depois que a origem parar, ele fica pendente e nenhuma sessão roda até que conecte. O Windows bloqueia novos inícios quando o estado do Ubuntu não foi confirmado recentemente. Não há tomada de controle automática.

Cada instalação mantém grupos, preferências, cookies, credenciais e armazenamento de jogo locais. O Windows cifra o token do Grand Line com `safeStorage` em seu próprio cofre, sem enviar o token ao Ubuntu. Instalações Windows empacotadas passam a iniciar ocultas no login do usuário por padrão; a migração é feita uma vez e a opção pode ser desligada depois.

## Alternativas consideradas

- **Manter um servidor adicional para coordenação:** rejeitada porque duplica a autoridade e exige outro serviço sempre ativo.
- **Transferir grupos, cookies ou tokens entre computadores:** rejeitada porque mistura os dados locais e amplia o escopo da troca.
- **Assumir o controle quando o computador atual está offline:** rejeitada porque não comprova que as sessões antigas pararam.
- **Usar apenas a preferência local de restauração durante uma troca:** rejeitada porque poderia deixar o destino selecionado sem abrir as contas que o usuário pediu para ativar.

## Consequências

- Se a autoridade ou o computador atual ficar indisponível, a troca pode permanecer pendente e as sessões podem ficar paradas até a conexão voltar.
- O início automático do Windows mantém o cliente disponível para confirmar transições pendentes; o usuário ainda pode desativá-lo.
- A implantação exige uma parada coordenada dos clientes antigos. Uma página `running` confirma estado técnico, mas não autenticação ou progresso do jogo.
- O teste real deve confirmar que cada conta preserva o login ao encerrar e reabrir views em sua própria instalação; nenhum token deve ser copiado entre computadores.
