# Grand Line IdleVerse: regras para integração

**Verificado em:** 8 de dezembro de 2026

**Endereço oficial do jogo:** <https://grandline.idleverse.online/play/index.html>

## Regras relevantes

Os [termos oficiais](https://grandline.idleverse.online/termos.html), versão publicada em 4 de novembro de 2026, limitam cada pessoa a duas contas e limitam a duas contas por endereço IP. Os termos proíbem contornar isso com VPN, proxy, troca de IP ou outro recurso. Também proíbem automação externa não autorizada; as automações oferecidas pelo próprio jogo seguem as regras. A versão vigente foi verificada novamente em 8 de dezembro e mantém essa proibição.

O requisito de selecionar **Modo Light** foi informado pelo proprietário em 8 de dezembro de 2026. A documentação pública consultada não esclarece se a troca automática de uma configuração visual é permitida; o modo solicitado não controla progressão nem executa ações de jogo, mas os termos acima continuam se aplicando.

O [site oficial](https://grandline.idleverse.online/) informa que a tripulação continua caçando com o jogo fechado e que o ganho offline tem limite de horas. A entrada automática após restaurar uma sessão foi implementada na #19 em 8 de dezembro de 2026. O proprietário declarou ciência e aceitação do risco dos termos para prosseguir; isso não equivale a autorização do operador, que continua sem registro. A opção fica desligada por padrão e pode ser ativada individualmente. Uma sessão aberta pode melhorar o ritmo segundo a página oficial, mas o app não promete esse ganho.

## Decisões para o Idle Francis

- Reconhecer `grandline.idleverse.online` como integração conhecida.
- Permitir no máximo duas contas cadastradas nesta instalação, agregadas entre grupos. Isso não coordena instalações Windows/Linux nem detecta contas externas; a interface lembra o usuário de contar todas as contas e respeitar o limite por IP.
- Usar o modo econômico genérico do Chromium quando a sessão estiver escondida.
- Requisito confirmado pelo proprietário em 8 de dezembro de 2026: com a economia global ligada, selecionar a opção **Modo Light** quando a sessão Grand Line perde o foco. Essa configuração não automatiza caça, combate, melhorias ou navegação.
- Requisito do proprietário implementado e corrigido em 8 de dezembro de 2026: após restaurar uma sessão autenticada, pode clicar em **Jogar**. A captura do teste revelou que o alvo é um link `<a href="/play/index.html">`, não um botão HTML. O proprietário aceita o risco dos termos para prosseguir; autorização do operador não foi registrada. A opção é individual por conta e começa desligada. A implementação exige a origem HTTPS exata, token restaurado, formulário de autenticação ausente, texto exato e destino interno `/play/index.html`; nunca clica em **Jogar agora**, links externos, login ou cadastro. Em 9 de dezembro, o proprietário confirmou no uso real que a automação funcionou.
- Permitir o fluxo HTTPS de login do Google usado pelo site, sem armazenar ou pedir senhas no Idle Francis.
- Não usar VPN, proxy ou rotação de IP. Antes de habilitar qualquer automação, considerar os termos oficiais e a ausência de autorização expressa do operador; a aceitação de risco pelo proprietário não substitui essa autorização.

## Fontes primárias

- [Termos oficiais — seção Multiconta e Conduta](https://grandline.idleverse.online/termos.html)
- [Site oficial — progresso offline e FAQ](https://grandline.idleverse.online/)
- [Jogar — URL oficial](https://grandline.idleverse.online/play/index.html)
- [Wiki oficial — rotina diária e horário da Recompensa Diária](https://grandline.idleverse.online/wiki/guias/seu-primeiro-dia/index.html)

## Recompensa Diária — fluxo de coleta

O guia oficial diz que **Recompensa Diária → Rota do Mês** oferece um prêmio por dia, que o dia não resgatado se perde e que a recompensa vira à meia-noite de Brasília. A leitura do cliente oficial em 10 de dezembro de 2026 confirmou o fluxo da interface: `.gla-rota-texto` descreve o prêmio atual; **Abrir · Dia N** abre a cena `.gla-rota-r`; `.gla-rota-r-bau` inicia a abertura; e a interface então mostra os itens e o botão final **Coletar**, ou pede uma escolha quando há fragmentos. A coleta automática pode prosseguir somente com o prêmio de berries esperado, pode abrir o baú e confirmar **Coletar**, e deve parar se aparecer custo ou escolha.

- [Cliente oficial do jogo — bundle principal atual](https://grandline.idleverse.online/assets/main-BsCsBdSA.js)
- [Wiki oficial — rotina diária, recompensa e virada](https://grandline.idleverse.online/wiki/guias/seu-primeiro-dia/index.html)
