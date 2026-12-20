# Twitch e Kick no Idle Francis

## Escopo aprovado

O proprietário quer manter a experiência atual do Idleterino em suas contas pessoais: reprodução econômica oculta, até quatro contas por plataforma, pontos e bônus, prioridade de assinaturas, rodízio e resgate automático configurável. Ele aceitou o risco de sanções das plataformas em 7 de dezembro de 2026. A decisão não representa autorização da Twitch ou Kick.

## Referência técnica

Os módulos `platforms/twitch.js` e `platforms/kick.js` foram incorporados a partir de `ViinniSantoos/idleterino` no commit `885fe7631d175d0ac1f22ada7cbe8995329e205c` (licença MIT em `src/vendor/idleterino/LICENSE`). Removemos apenas o import não usado de `electron-updater`. As configurações e partições de sessão dos canais ficam no diretório de dados local de cada instalação do Idle Francis, separadas das contas de jogo.

## Integração

`IdleterinoChannels` inicializa os módulos, mantém até quatro contas por plataforma e os conecta à janela de canais. O botão **Twitch e Kick** da interface principal abre essa janela. Ela permite login na própria página da plataforma, seleção de canais, favoritos, quantidade de lives, qualidade baixa, rodízio, alvo de bônus, automações de resgate e teste de simultaneidade. Fechar a janela oculta o controle sem interromper as sessões.

## Validação mínima e acompanhamento

Compilação, pacote Windows, inicialização com perfis temporários e a tela de canais com dados fictícios passaram. A release `channels-20261207-01` foi implantada no Ubuntu pelo fluxo de `docs/UBUNTU.md`; serviço, health e 7/7 estados de sessão passaram. Prints de uso real registraram Twitch +496 e Kick +140 nos canais visíveis. Em 7 de dezembro, o proprietário confirmou que o mínimo necessário das duas plataformas está atendido; por esse aceite, as issues #7 e #8 foram concluídas. Cinco saldos Kick finais seguem sem leitura e bônus, prioridade efetiva, limite máximo e uma semana de funcionamento contínuo não foram verificados separadamente. O proprietário acompanhará por conta própria uma semana de uso; esse período não é pré-requisito para avançar. A validação geral #11 e o reboot completo do Ubuntu #9 foram concluídos em 7 de dezembro; as prioridades pós-MVP podem avançar.
