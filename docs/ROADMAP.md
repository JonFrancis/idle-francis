# Roadmap do Idle Francis

## MVP: jogos e plataformas de vídeo

- Gerenciar um grupo por jogo, com uma URL por grupo e várias contas isoladas.
- Manter sessões de jogos ativos ao alternar grupos e oferecer economia genérica, além dos modos específicos confirmados.
- Incluir PokéIdle e Grand Line IdleVerse respeitando os limites publicados.
- Rodar no Windows e Ubuntu, com configurações locais independentes.
- Manter o processo do Idle Francis e as sessões ativos no Windows quando a janela estiver oculta. A falha de seleção após reabrir foi corrigida; a checagem técnica passou e o proprietário aprovou o resultado do pacote atualizado (#16, concluída).
- PokéIdle no Windows: o proprietário confirmou que a recarga ao voltar para uma conta foi corrigida após atualizar o atalho (#14).
- Restaurar todas as contas no Ubuntu quando a restauração global estiver ligada, nenhuma quando desligada, e controlá-las por um painel privado no Tailscale.
- Oferecer no celular uma consulta simples do estado dos jogos no Ubuntu, usando acesso privado; decidir o formato da tela com o proprietário.
- Conferir as sessões reais após uma noite de execução, testar o reboot completo do Ubuntu e decidir como tratar o login do Grand Line após reinício.

## Twitch e Kick no MVP: pesquisa e decisão pendentes

O proprietário voltou a considerar Twitch e Kick essenciais para começar a usar o aplicativo. O objetivo inclui reprodução econômica, pontos, bônus, prioridade de assinaturas e rodízio, tomando o Idleterino como referência de experiência. Veja as pesquisas com fontes oficiais:

- [Regras e referência da Twitch](research/twitch-regras-e-referencia.md)
- [Regras e referência da Kick](research/kick-regras-e-referencia.md)

Antes de implementar, definir quais partes podem usar interfaces autorizadas e quais exigiriam recursos não permitidos ou não documentados. A Kick proíbe bots para acumular pontos e manipulação de visualizações; não prometer cópia da reprodução oculta, rotação ou coleta automática do Idleterino sem resolver esse impedimento. Não presumir limites de lives simultâneas ou acesso a saldo de espectador por APIs privadas. O MVP completo permanece aberto enquanto o requisito de produto e a viabilidade não estiverem conciliados.

## Depois do MVP: extensões

Instalação e gerenciamento de extensões continuam no roadmap, após o fluxo principal de jogos e controle do Ubuntu.

## Depois do MVP: copiar a estrutura dos jogos

Exportar/importar grupos, URLs e nomes das contas para evitar recadastro. Cada instalação mantém suas preferências e seus logins independentes; a transferência não inclui cookies, tokens, senhas ou sessões autenticadas. Por enquanto, o login é feito separadamente em Windows e Ubuntu.
