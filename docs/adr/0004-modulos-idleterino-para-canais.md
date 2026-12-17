# Módulos do Idleterino para Twitch e Kick

**Status:** substituída pela remoção da integração Twitch/Kick em dezembro de 2026. Mantida como registro histórico.

## Contexto

O proprietário quer no Idle Francis a experiência atual do Idleterino para Twitch e Kick em suas contas pessoais. Os métodos de reprodução oculta e automação de recompensas entram em conflito com termos publicados ou dependem de interfaces não documentadas. O proprietário aceitou o risco de sanções das plataformas. Essa decisão não concede autorização das plataformas.

## Decisão

Incorporar os módulos Twitch e Kick do Idleterino, fixados no commit `885fe7631d175d0ac1f22ada7cbe8995329e205c`, preservando o aviso MIT. Um adaptador do Idle Francis inicializa os módulos, mantém configurações e partições locais por conta, e expõe controles em uma janela própria. As contas dos jogos continuam em suas partições existentes. Validar crédito de pontos e comportamento real separadamente dos estados técnicos das páginas.

## Alternativas consideradas

- Aguardar autorização escrita das plataformas antes da implementação: não atende à escolha explícita do proprietário de avançar agora.
- Oferecer somente reprodução manual: não atende ao comportamento solicitado.
- Reimplementar as integrações do zero: aumenta o trabalho e as diferenças funcionais em relação à referência escolhida.

## Consequências

- Os módulos dependem de páginas e interfaces internas das plataformas; mudanças externas podem interromper funções sem mudança no Idle Francis.
- A política de reprodução de vídeos do Electron precisa ser considerada junto ao modo econômico dos jogos.
- A validação real exige as contas do proprietário, sem registrar senhas, tokens ou conteúdo privado.
