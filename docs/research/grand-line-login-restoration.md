# Grand Line: login perdido ao recriar a aba

**Atualização em 4 de dezembro de 2026.** O usuário esclareceu que o login persiste ao recarregar no navegador comum, mas falha nos aplicativos Idleterino e Idle Francis. A hipótese inicial de cookie de sessão era incompleta.

## Evidência direta do jogo

O pacote JavaScript público servido em `https://grandline.idleverse.online/assets/play-vuUrT3X4.js` define a chave `gla.token`. A função de leitura remove essa chave do `localStorage`, procura o token em `sessionStorage` e, se não o achar, tenta um resgate temporário de até 30 minutos pela chave `gla.volta` no `localStorage`. O fluxo de login grava o token em `sessionStorage` e o identificador da conta em `localStorage`. Não há chamada à função de gravação do resgate temporário no módulo principal analisado.

Na partição da conta real atualmente logada no Ubuntu, uma inspeção **somente dos nomes das chaves** encontrou `gla.token` nos arquivos de Session Storage e `gla.account` nos arquivos de Local Storage; não encontrou `gla.volta`. A tabela de cookies persistentes tinha zero linhas. Nenhum valor, senha ou conteúdo do jogo foi lido.

O Electron cria um novo `WebContentsView` quando o aplicativo reinicia. O `sessionStorage` pertence à aba; a nova view não herda aquele token, embora a partição persistente conserve outros dados. Isso explica o logout após reinício. O teste anterior com cookie de sessão demonstrava um mecanismo possível, mas não o mecanismo observado neste jogo.

Ainda é necessário distinguir se “recarregar” significa Ctrl+R na mesma view ou fechar/reabrir a conta. Se Ctrl+R desloga, há uma segunda falha: a mesma aba deveria manter `sessionStorage` durante uma recarga normal. Nesse caso, investigar troca de view, navegação ou resposta 401 do servidor.

Um teste com páginas locais no Electron real confirmou em Windows e Ubuntu que `sessionStorage` sobrevive a `webContents.reload()` na **mesma** view. Isso ainda não reproduz a lógica de autenticação do Grand Line nem prova o comportamento do atalho de teclado no painel.

## Limite de uma correção

O próprio jogo escolhe manter o token fora do armazenamento duradouro. Persisti-lo à força no Idle Francis mudaria essa decisão de segurança. O resgate `gla.volta` dura 30 minutos e pode não cobrir reinícios longos ou reboot. Antes de implementar algo, confirmar qual ação causa o logout e se o fluxo de resgate do jogo é usado intencionalmente.
