# Critério de Hunt por conta e verificação diária

O controle compartilhado no Ubuntu guarda um critério de Hunt por conta PokéIdle. O Windows recebe os valores pelo controle privado e envia alterações à mesma autoridade. Cookies, contas e demais preferências permanecem locais.

O vínculo usa o nome de sincronização da conta, que por padrão é seu nome local, sem diferença de maiúsculas ou espaços nas pontas. Ao editar a conta, é possível informar um nome de sincronização diferente. Nomes duplicados na mesma instalação não são sincronizados. O valor inicial de cada conta vem de sua preferência local existente. Quando já há um valor compartilhado, ele prevalece sobre a cópia local.

Às 18h de São Paulo, cada instalação verifica os jogos atribuídos a ela. Sessões em segundo plano recebem temporariamente modo cena no PokéIdle e deixam de sofrer redução de trabalho do navegador durante a verificação. Após cinco minutos, a economia volta a seguir as preferências; sessões abertas pela verificação são encerradas, salvo quando a pessoa as abriu manualmente nesse intervalo.

O agendador registra a tentativa por data e recupera uma execução perdida se o app iniciar depois das 18h no mesmo dia. Jogos desligados explicitamente são respeitados. A janela de cinco minutos permite uma tentativa, mas o jogo pode exigir login ou impor um intervalo maior entre trocas.
