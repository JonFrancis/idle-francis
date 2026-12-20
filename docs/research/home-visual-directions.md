# Direções visuais para a home do Idle Francis

**Verificado em:** 9 de dezembro de 2026  
**Escopo:** estudar linguagem visual e composição para uma home genérica de jogos. A lista atual de jogos não deve pautar esta etapa. O proprietário rejeitou os primeiros três protótipos por parecerem genéricos, quadrados, cheios de caixas, com degradês e tipografia/paleta desagradáveis; pediu roxo mais forte e pixel art intencional.

## Síntese da pesquisa

A home pode parecer própria sem trocar todas as regras de legibilidade por uma fonte pixelada ou por caixas decorativas. A documentação da Material Design recomenda usar uma tipografia mais expressiva em títulos curtos e manter fontes legíveis para textos que precisam ser lidos por mais tempo; a Apple também recomenda limitar o número de famílias tipográficas e preservar uma hierarquia que continue funcionando quando o texto aumenta. [Material Design 3 — tipografia](https://m3.material.io/styles/typography/applying-type) · [Apple HIG — tipografia](https://developer.apple.com/design/human-interface-guidelines/typography)

Caixas não são necessárias para separar tudo. A Apple recomenda alinhamento, recuo, espaço em branco, formas e linhas divisórias para comunicar agrupamento. Para informações textuais organizadas, uma lista ou tabela costuma ser mais fácil de percorrer; uma coleção de imagens faz sentido quando as imagens, de fato, variam e são o conteúdo principal. [Apple HIG — layout](https://developer.apple.com/design/human-interface-guidelines/layout) · [Apple HIG — listas e tabelas](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables)

A paleta pode começar em um roxo saturado, mas o contraste depende da diferença de luminosidade entre texto e fundo, não apenas da diferença de matiz. O WCAG 2.2 pede contraste de pelo menos 4,5:1 para texto comum e 3:1 para texto grande. Para manter o roxo marcante e legível, vale usar o roxo como um grande campo sólido ou cor de identidade, com texto claro suficientemente contrastante; reservar verde para um significado consistente, como sessão ativa ou foco. Não usar cor sozinha para comunicar estado: acompanhar a cor por texto, forma ou símbolo. [W3C — contraste mínimo](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) · [Apple HIG — cor](https://developer.apple.com/design/human-interface-guidelines/color)

Para o pixel art, a oportunidade é criar uma assinatura visual reconhecível, em vez de repetir pequenos quadrados por toda a interface: uma única cena, mascote, emblema ou sprite maior pode dar o tom à página. A conferência GDC tem um estudo conduzido pelo designer principal de interface de Metaphor: ReFantazio sobre como definir uma identidade visual própria para a interface e como essa identidade se relaciona com o jogo. É uma referência de processo, não um modelo a copiar. [GDC Vault — identidade visual de Metaphor: ReFantazio](https://gdcvault.com/play/1035332/From-Persona-to-Metaphor-ReFantazio)

## Técnicas para experimentar

As opções abaixo são composições, não novas telas aprovadas. Todas podem usar dados inventados e continuar independentes da biblioteca atual.

### 1. Tela de título

- Um campo grande de roxo sólido ocupa a maior parte da página.
- O nome Idle Francis e o convite para continuar usam uma tipografia de título própria, com bastante presença.
- Uma única ilustração pixel art funciona como assinatura visual; sem vários enfeites repetidos.
- Os jogos aparecem como opções textuais com bastante espaço entre eles. A seleção é marcada por uma faixa curta, sublinhado ou cursor pixelado, sem caixas por jogo.
- No celular, o menu vira uma lista vertical; a tela consulta o estado e deixa as ações de jogo fora dali.

**Sensação:** abrir um jogo, não um painel administrativo. Boa opção se a prioridade for personalidade e um início marcante.

### 2. Seleção de fases

- Os jogos formam uma lista de títulos em tamanho grande, como opções de um menu de videogame.
- Uma opção selecionada ganha destaque por posição, cor e marcador; as demais continuam visíveis sem serem cercadas por cards.
- No desktop, os detalhes da opção selecionada podem aparecer ao lado. No celular, aparecem abaixo da linha selecionada ou em outra tela de consulta.
- Contadores e estados entram alinhados ao nome, em texto breve. O conteúdo final fica para outra etapa.

**Sensação:** navegação familiar e rápida. Boa opção se a biblioteca crescer e for importante encontrar qualquer jogo sem rolar entre várias caixas.

### 3. Pôster editorial

- A composição usa um título grande e um jogo em destaque como se fossem partes de um cartaz.
- O alinhamento pode ser assimétrico: nome em um lado, uma arte pixelada ou recorte gráfico único no outro.
- Os outros jogos aparecem como nomes em tamanhos e posições bem definidos, sem repetir o mesmo retângulo.
- Uma família tipográfica expressiva pode aparecer no título e nos nomes dos jogos; status e explicações continuam em uma fonte simples para leitura.

**Sensação:** visual autoral, com uma capa própria. Boa opção se o mais importante for fugir da aparência de dashboard pronto. Precisa de uma regra que acomode nomes longos e muitos jogos.

### 4. Placar sem moldura

- A página usa uma coluna de linhas claras, com um separador fino apenas quando necessário.
- Nome do jogo, estado e resumo aparecem em uma leitura contínua; o roxo identifica o foco e o verde identifica uma sessão ativa.
- Um marcador pixelado pequeno pode acompanhar o estado, junto do texto, sem depender só da cor.
- É a opção mais compacta. Em telas estreitas, dados secundários podem passar para a linha de baixo.

**Sensação:** rápida para consultar e com pouco ornamento. Boa opção se houver muitos jogos e o conteúdo dos cards virar mais importante que a arte.

## Direção após o retorno do proprietário

O proprietário prefere **Seleção de fases** (seleção de jogos), combinada com composição assimétrica. A tela não deve abrir como título institucional: omitir o nome grande do Idle Francis e a descrição genérica que repetem algo que o proprietário já conhece. O roxo forte e sólido segue como âncora. Uma peça pixel art pode ser testada como foco único, mas a composição precisa funcionar também sem ela. Evitar caixas repetidas, degradês e ornamentos sem função.

Três prévias comparáveis estão em `src/renderer/home-prototype.html` na worktree local `codex/home-phase-prototype`: lista lateral com arte; pôster editorial assimétrico com arte; composição tipográfica aberta sem arte. Elas usam apenas jogos e dados fictícios, sem fixar campos definitivos. A prévia móvel foi observada a 390 px e não apresentou rolagem horizontal.

Família tipográfica, tom exato de roxo, contraste final, tamanho da arte e dados dos jogos ainda aguardam escolha do proprietário. A próxima etapa é escolher ou combinar as composições e então definir os dados que cada jogo precisa mostrar.

## Critérios para qualquer proposta

- O texto normal deve continuar confortável no celular; fonte pixelada é candidata apenas a título curto ou detalhe, não a listas e métricas. [Material Design 3 — tipografia](https://m3.material.io/styles/typography/applying-type)
- Texto comum precisa de contraste de 4,5:1; texto grande precisa de 3:1. [W3C — WCAG 2.2, 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)
- Estados não dependem apenas de verde/roxo: incluir palavra, forma ou símbolo. [Apple HIG — cor](https://developer.apple.com/design/human-interface-guidelines/color)
- A disposição móvel deve preservar a mesma hierarquia, com listas ou linhas reorganizadas quando faltarem colunas. [Apple HIG — layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- Não usar os jogos atualmente cadastrados como tema, nome, mascote ou fonte de dados para escolher a linguagem visual.
