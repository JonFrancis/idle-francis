# Sincronização da biblioteca entre computadores

O Ubuntu mantém a biblioteca compartilhada. O Windows consulta o serviço privado pelo Tailscale e sincroniza jogos, contas e suas preferências periodicamente.

Na primeira conexão, jogos são associados pelo endereço e contas pelo nome dentro do jogo. Identificadores locais são preservados para manter as partições do navegador. Jogos e contas exclusivos de qualquer instalação são incorporados à biblioteca compartilhada, respeitando os limites de cada integração.

As alterações seguintes usam a última biblioteca sincronizada como referência. Alterações incompatíveis interrompem a sincronização e aparecem na interface. Remoções e mudanças de endereço de contas com sessões abertas aguardam o encerramento dessas sessões.

Cookies, senhas, tokens e armazenamento do navegador permanecem locais. Cada instalação pode solicitar login para uma conta recém-cadastrada. A sincronização de metadados não transfere progresso mantido exclusivamente pelo jogo ou pelo navegador.

Esta decisão substitui a parte da ADR 0001 e da ADR 0006 que mantém grupos e contas independentes. A coordenação de execução por jogo continua conforme a ADR 0006.
