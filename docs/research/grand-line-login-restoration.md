# Grand Line: login perdido ao recriar a aba

**Atualização em 4 de dezembro de 2026.** O usuário esclareceu que o login persiste ao recarregar no navegador comum, mas falha nos aplicativos Idleterino e Idle Francis. A hipótese inicial de cookie de sessão era incompleta.

## Evidência direta do jogo

O pacote JavaScript público servido em `https://grandline.idleverse.online/assets/play-vuUrT3X4.js` define a chave `gla.token`. A função de leitura remove essa chave do `localStorage`, procura o token em `sessionStorage` e, se não o achar, tenta um resgate temporário de até 30 minutos pela chave `gla.volta` no `localStorage`. O fluxo de login grava o token em `sessionStorage` e o identificador da conta em `localStorage`. O módulo principal chama a gravação desse resgate ao sair da página, mas a função só o executa quando a interface está no modo celular e uma condição adicional é atendida.

Na partição da conta real atualmente logada no Ubuntu, uma inspeção **somente dos nomes das chaves** encontrou `gla.token` nos arquivos de Session Storage e `gla.account` nos arquivos de Local Storage; não encontrou `gla.volta`. A tabela de cookies persistentes tinha zero linhas. Nenhum valor, senha ou conteúdo do jogo foi lido.

O Electron cria um novo `WebContentsView` quando o aplicativo reinicia. O `sessionStorage` pertence à aba; a nova view não herda aquele token, embora a partição persistente conserve outros dados. Isso explica o logout após reinício. O teste anterior com cookie de sessão demonstrava um mecanismo possível, mas não o mecanismo observado neste jogo.

O usuário confirmou depois que **Ctrl+R na mesma conta mantém o login**. A perda que relatou ocorre ao fechar/reabrir o aplicativo ou recriar a conta, quando uma view nova substitui a aba anterior. Portanto, o teste de recarga normal não aponta para uma segunda falha.

Um teste com páginas locais no Electron real confirmou em Windows e Ubuntu que `sessionStorage` sobrevive a `webContents.reload()` na **mesma** view, consistente com o teste real do usuário.

## Limite de uma correção

O código público do jogo chama a gravação de `gla.volta` ao sair/esconder a página **somente no modo celular** (`dataset.tela === "celular"` e condição adicional). No desktop, o token fica no `sessionStorage` e uma nova view não herda a autenticação. Isso explica por que o navegador com a mesma aba aberta mantém o login ao atualizar, mas o aplicativo pode perdê-lo ao recriar a view. O usuário relata o mesmo no Idleterino.

O próprio jogo escolhe manter o token fora do armazenamento duradouro no desktop. Persisti-lo à força no Idle Francis mudaria essa decisão de segurança. Usar a recuperação `gla.volta` por conta própria também só cobriria até 30 minutos e divergiria do fluxo desktop. Uma solução completa e confiável exige suporte do jogo para autenticação persistente no desktop, ou uma decisão explícita de assumir o armazenamento seguro do token no aplicativo. O Idle Francis pode continuar mantendo a view viva entre alternâncias e em segundo plano, mas não prometer login após reinício enquanto esse limite existir.
