# Grand Line IdleVerse: regras para integração

**Verificado em:** 8 de dezembro de 2026

**Endereço oficial do jogo:** <https://grandline.idleverse.online/play/index.html>

## Regras relevantes

Os [termos oficiais](https://grandline.idleverse.online/termos.html), versão publicada em 4 de novembro de 2026, limitam cada pessoa a duas contas e limitam a duas contas por endereço IP. Os termos proíbem contornar isso com VPN, proxy, troca de IP ou outro recurso. Também proíbem automação externa não autorizada; as automações oferecidas pelo próprio jogo seguem as regras. A versão vigente foi verificada novamente em 8 de dezembro e mantém essa proibição.

O requisito de selecionar **Modo Light** foi informado pelo proprietário em 8 de dezembro de 2026. A documentação pública consultada não esclarece se a troca automática de uma configuração visual é permitida; o modo solicitado não controla progressão nem executa ações de jogo, mas os termos acima continuam se aplicando.

O [site oficial](https://grandline.idleverse.online/) informa que a tripulação continua caçando com o jogo fechado e que o ganho offline tem limite de horas. A integração do Idle Francis mantém grupos e sessões; qualquer automação de ação dentro do jogo, incluindo clicar em **Jogar**, fica pendente de autorização expressa do operador. Não há autorização registrada até esta revisão. Uma sessão aberta pode melhorar o ritmo segundo a página oficial, mas o app não promete esse ganho nem altera o comportamento do jogo.

## Decisões para o Idle Francis

- Reconhecer `grandline.idleverse.online` como integração conhecida.
- Permitir no máximo duas contas cadastradas nesta instalação, agregadas entre grupos. Isso não coordena instalações Windows/Linux nem detecta contas externas; a interface lembra o usuário de contar todas as contas e respeitar o limite por IP.
- Usar o modo econômico genérico do Chromium quando a sessão estiver escondida.
- Requisito confirmado pelo proprietário em 8 de dezembro de 2026: com a economia global ligada, selecionar a opção **Modo Light** quando a sessão Grand Line perde o foco. A seleção altera somente a opção de desempenho exibida pelo jogo; não automatiza caça, combate, melhorias ou navegação.
- Solicitação do proprietário em 8 de dezembro de 2026: após restaurar uma sessão já autenticada, clicar em **Jogar**. Status: aguardando autorização expressa do operador, conforme os termos; se autorizada, o controle será explícito e individual por conta e só acionará o botão de entrada da tela autenticada.
- Permitir o fluxo HTTPS de login do Google usado pelo site, sem armazenar ou pedir senhas no Idle Francis.
- Não usar VPN, proxy ou rotação de IP. Não implementar automações externas de ações do jogo sem autorização expressa do operador.

## Fontes primárias

- [Termos oficiais — seção Multiconta e Conduta](https://grandline.idleverse.online/termos.html)
- [Site oficial — progresso offline e FAQ](https://grandline.idleverse.online/)
- [Jogar — URL oficial](https://grandline.idleverse.online/play/index.html)
