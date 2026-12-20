# Restaurar a autenticação do Grand Line usando o keystore do sistema

**Status:** aceita em 6 de dezembro de 2026.

## Contexto

O Grand Line IdleVerse mantém `gla.token` em `sessionStorage`, vinculado à view. Ao reiniciar o Idle Francis, a nova view não recebe esse token e a conta volta à tela pública. O usuário confirmou que precisa de restauração automática após reiniciar o aplicativo. A issue #17 exige armazenamento seguro e rejeita `basic_text`.

## Decisão

No Ubuntu, o Idle Francis mantém o token em um arquivo separado por conta, criptografado pelo `safeStorage` assíncrono do Electron com o provedor GNOME Secret Service. O token só é injetado no `sessionStorage` antes dos scripts do jogo, para a origem HTTPS exata do Grand Line e para a conta correspondente. Logout detectado, remoção da conta ou mudança do grupo para outro jogo apagam o token salvo. Se o backend seguro não estiver disponível, a restauração fica desativada e o login manual continua disponível.

O GNOME Keyring é desbloqueado automaticamente por um serviço de usuário do systemd antes do Idle Francis. O segredo de desbloqueio é aleatório e entregue ao serviço como uma credencial temporária criptografada do systemd; não fica em texto simples em arquivo, argumento de processo ou log. Este servidor não tem TPM, então a credencial usa a chave host do systemd, mantida no disco e acessível a root. Isso atende à exigência de inicialização sem intervenção, mas não protege contra acesso root nem contra leitura offline do disco.

## Alternativas consideradas

- **Manter o login manual após reinício:** preserva a escolha desktop do jogo, mas não atende à necessidade confirmada pelo usuário.
- **Gravar o token em texto simples ou usar `basic_text`:** rejeitado porque não protege o token em repouso.
- **Esperar suporte de login persistente do próprio jogo:** opção preferível se oferecida pelo jogo; não resolve a necessidade atual.
- **Desbloquear o keyring com senha após cada boot:** oferece uma barreira adicional, mas não atende ao requisito de restauração automática.

## Consequências

- A restauração depende do GNOME Keyring estar disponível e desbloqueado; o aplicativo não grava tokens quando o provedor selecionado é `basic_text`.
- O token permanece um segredo de sessão do jogo. A criptografia reduz exposição em arquivos comuns, mas o modelo automático deste servidor não protege contra root, acesso físico ou acesso offline ao disco.
- A validação precisa distinguir testes técnicos de confirmação real: uma view `running` não prova que a conta foi autenticada ou restaurada.
- A configuração e a unidade systemd são preparadas pelo assistente `scripts/ubuntu/prepare-grand-line-keystore.sh`.
