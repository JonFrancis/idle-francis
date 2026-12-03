# Roadmap do Idle Francis

## MVP: jogos

- Gerenciar um grupo por jogo, com uma URL por grupo e várias contas isoladas.
- Manter sessões de jogos ativos ao alternar grupos e oferecer economia genérica, além dos modos específicos confirmados.
- Incluir PokéIdle e Grand Line IdleVerse respeitando os limites publicados.
- Rodar no Windows e Ubuntu, com configurações locais independentes.
- Restaurar todas as contas no Ubuntu quando a restauração global estiver ligada, nenhuma quando desligada, e controlá-las por um painel privado no Tailscale.

## Depois do MVP: Twitch e Kick

O usuário quer retomar depois as integrações de Twitch e Kick. Os fluxos que envolvem reprodução oculta para acumular pontos, rotação automática e resgate automático ficam fora do MVP enquanto não houver autorização explícita das plataformas. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

O trabalho futuro pode começar pelas capacidades oficiais autorizadas, como login OAuth registrado e abertura manual dos sites/player oficiais. Não presumir limites de lives simultâneas ou acesso a saldo de espectador por APIs privadas.

## Depois do MVP: extensões

Instalação e gerenciamento de extensões continuam no roadmap, após o fluxo principal de jogos e controle do Ubuntu.

## Depois do MVP: copiar a estrutura dos jogos

Exportar/importar grupos, URLs e nomes das contas para evitar recadastro. Cada instalação mantém suas preferências e seus logins independentes; a transferência não inclui cookies, tokens, senhas ou sessões autenticadas. Por enquanto, o login é feito separadamente em Windows e Ubuntu.
