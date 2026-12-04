# Grand Line: sessão deslogada após reiniciar

**Observado em 4 de dezembro de 2026.** A página do Grand Line reabriu após `systemctl --user restart idle-francis.service`, mas o usuário encontrou a conta deslogada. O status `running` confirma apenas o carregamento da página.

## Evidências

- A conta usa uma partição Electron `persist:` separada. O teste `npm run test:account-storage` preserva cookies com validade, localStorage e IndexedDB entre processos no Windows e Ubuntu.
- Em uma variação local do teste, um cookie **de sessão** (sem Max-Age/Expires) desapareceu no novo processo, embora localStorage e IndexedDB tenham sido preservados. Isso reproduz a classe do sintoma, sem provar que o jogo usa esse cookie.
- Após o reinício no Ubuntu, a tabela de cookies persistidos da partição daquela conta tinha zero linhas. A inspeção leu apenas a contagem, sem nomes ou valores.
- O serviço usa `KillMode=control-group`; o systemd envia SIGTERM ao grupo no reinício. O launcher também termina o Electron ao sair. Isso pode interromper a gravação pendente de dados persistentes. Ainda não foi demonstrado que foi a causa desta perda de login.
- O Idleterino também perde esse login às vezes, segundo o usuário. Isso aumenta a plausibilidade de uma política ou expiração do próprio jogo, mas não a prova.

A [documentação de cookies do Electron](https://www.electronjs.org/docs/latest/api/cookies) afirma que cookies de sessão não são retidos entre sessões. A [documentação do systemd](https://www.freedesktop.org/software/systemd/man/256/systemd.kill.html) descreve o envio de SIGTERM ao grupo com `KillMode=control-group`.

## Próximo teste decisivo

Comparar recarregar a página enquanto ainda está logado com reiniciar o aplicativo. Se recarregar já desloga, o problema está no estado temporário da página ou na validação do servidor. Se apenas reiniciar desloga, identificar **somente o tipo e a validade** dos cookies antes do reinício e comparar com o armazenamento após, sem expor seus valores. Uma eventual mudança de encerramento deve ser testada separadamente com cookies persistentes; ela não tornará um cookie de sessão persistente por si só. Não alterar prazo de tokens do jogo sem confirmar seu fluxo de autenticação e os efeitos na segurança.
