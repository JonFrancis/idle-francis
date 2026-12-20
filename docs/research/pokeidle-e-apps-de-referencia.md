# Pesquisa: PokéIdle, Idleterino e IdleDeck

**Dados gerais verificados em:** 3 de dezembro de 2026
**Termos do PokéIdle rechecados em:** 8 de dezembro de 2026
**Objetivo:** registrar regras atuais do PokéIdle e referências de implementação para o Idle Francis.

## PokéIdle

O site oficial descreve o PokéIdle como um MMO de navegador que continua caçando enquanto a aba fica aberta. A página de dúvidas também diz que o progresso não roda com o jogo fechado. Portanto, uma sessão em segundo plano precisa manter a página e sua conexão ativas; descarregar ou fechar a sessão interrompe a caça. [Site oficial](https://pokeidle.io/)

Os [termos oficiais, seção 5](https://pokeidle.io/terms) foram rechecados em 8 de dezembro de 2026. Eles permitem automação, inclusive a extensão de automação do próprio PokéIdle, desde que siga as regras do jogo, não explore falhas, não contorne limites e não sobrecarregue o servidor. O resgate diário grátis do Passe usa a interface normal, clica uma vez por conta e não compra nada. Os mesmos termos estabelecem:

- Até **4 contas por pessoa**, considerando todas as redes e dispositivos.
- Até **4 contas criadas por rede** e até **4 contas conectadas simultaneamente por rede**.
- É proibido criar conta ou jogar através de **VPN, VPS ou proxy**.

O Idle Francis pode limitar a quatro as contas de PokéIdle cadastradas numa instalação, mas isso não contabiliza contas usadas fora dela nem coordena as instalações Windows e Ubuntu. A interface deve lembrar a pessoa de contar essas outras contas e respeitar também o limite simultâneo da rede. Esse limite não deve ser tratado como permissão para operar quatro contas em cada computador.

O servidor Ubuntu deste projeto fica na rede doméstica do usuário. O Tailscale é previsto para acessar o painel, não para encaminhar o tráfego do jogo por um exit node. Os termos do jogo ainda são a referência final para decidir se uma conexão específica é permitida; o app não deve mascarar a origem nem contornar bloqueios.

## Idleterino

O [repositório público](https://github.com/ViinniSantoos/idleterino) informa licença **MIT** e publica o arquivo [`LICENSE`](https://github.com/ViinniSantoos/idleterino/blob/main/LICENSE). O README descreve quatro modos por conta (Cena, Otimizado, Economia e Ultra), sessões separadas, e limite de quatro contas de PokéIdle. [`pokeidle.js`](https://github.com/ViinniSantoos/idleterino/blob/main/pokeidle.js) mostra estes padrões de implementação:

- Cria uma sessão persistente por conta (`persist:poke-<id>`) e uma `WebContentsView` própria.
- Anexa à janela principal somente a view escolhida; remove as outras da árvore visual sem destruir seus web contents, para as páginas continuarem conectadas.
- Para os modos do PokéIdle, grava preferências no `localStorage` do próprio jogo (`cfg-otimizado`, `cfg-economia`, `cfg-ultra`) antes ou durante o carregamento.
- Pode aplicar Ultra às contas em segundo plano quando a opção correspondente está ativa.

Esses nomes de chaves e comportamentos são observações do código do Idleterino, não uma API pública documentada pelo PokéIdle. Devem ficar isolados na integração do jogo e ser validados novamente se o jogo mudar. O comentário do código que menciona uma redução de memória medida é relato do projeto, não benchmark reproduzido nesta pesquisa.

A licença MIT permite reutilização sob suas condições, incluindo a preservação do aviso de copyright e do texto da licença ao distribuir cópias substanciais do código. A implementação atual do Idle Francis foi escrita separadamente; esta nota registra a referência de arquitetura e comportamento.

## IdleDeck

O site e os termos oficiais descrevem o IdleDeck como um programa para Windows, oferecido como produto da Macedo TI Ltda. O site documenta uso gratuito e também um VIP pago que remove anúncios do app. [Site oficial](https://idledeck.com.br/) · [Termos oficiais](https://idledeck.com.br/termos)

Nas páginas oficiais consultadas não há link para um repositório de código nem indicação de uma licença de código aberto. Uma busca por repositórios públicos também não encontrou um repositório oficial do produto; apareceram projetos homônimos sem relação. Isso não prova que nenhum código esteja publicado em outro lugar, mas não há evidência pública suficiente para reutilizar código do IdleDeck. O Idle Francis deve reproduzir os conceitos observáveis — grupos de jogo, sessões isoladas e foco por grupo — sem copiar código proprietário.

## Fontes primárias

- [PokéIdle — site oficial](https://pokeidle.io/)
- [PokéIdle — termos oficiais](https://pokeidle.io/terms)
- [Idleterino — repositório](https://github.com/ViinniSantoos/idleterino)
- [Idleterino — README](https://github.com/ViinniSantoos/idleterino/blob/main/README.md)
- [Idleterino — `pokeidle.js`](https://github.com/ViinniSantoos/idleterino/blob/main/pokeidle.js)
- [Idleterino — licença MIT](https://github.com/ViinniSantoos/idleterino/blob/main/LICENSE)
- [IdleDeck — site oficial](https://idledeck.com.br/)
- [IdleDeck — termos oficiais](https://idledeck.com.br/termos)
