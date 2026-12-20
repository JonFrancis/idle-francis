# 🎮 Idle Francis

**Seus jogos idle organizados, suas contas separadas e suas sessões em execução.**

Aplicativo pessoal para Windows e Ubuntu que reúne jogos de navegador em uma única interface. Cada jogo tem seu grupo e suas contas, e alternar entre eles mantém as outras sessões abertas em segundo plano.

O objetivo é facilitar o uso diário de vários jogos idle, com mais espaço para jogar, controle do consumo e acesso remoto a uma instalação Ubuntu que pode ficar ligada sem monitor.

> 🚧 **Em desenvolvimento — MVP.** O aplicativo já roda no Windows e no Ubuntu. A integração técnica de Twitch e Kick foi implantada; login, pontos e recompensas ainda precisam de validação nas contas reais.

## O que ele faz

- **Um grupo por jogo:** cadastre a URL uma vez e organize as contas daquele jogo.
- **Contas isoladas:** cada conta mantém seus próprios cookies e armazenamento local.
- **Sessões persistentes:** trocar de grupo ou conta não fecha as páginas dos outros jogos.
- **Economia em segundo plano:** reduz o trabalho das páginas que não estão em exibição, com modos específicos para PokéIdle.
- **Interface compacta:** selecione a conta pelo próprio cartão, veja a conta em exibição e acompanhe quantas estão rodando em cada jogo.
- **Restauração global opcional:** reabra todas as contas ao iniciar ou mantenha todas fechadas.
- **Painel privado do Ubuntu:** acompanhe o estado das contas e abra a interface remota pelo navegador usando Tailscale.
- **Consulta pelo celular:** veja se as sessões do Ubuntu estão rodando, sem controles completos de jogo.
- **Twitch e Kick:** o botão lateral abre os controles de canais, com contas separadas, reprodução econômica, rodízio e opções de recompensa.

O app tem integrações para **PokéIdle** e **Grand Line IdleVerse**, além do cadastro de outros jogos por URL. As integrações respeitam os limites locais conhecidos; os limites de contas usados em outros aplicativos e computadores continuam sendo responsabilidade de quem joga. Consulte as [pesquisas dos jogos](docs/research/).

## Windows e Ubuntu, cada um do seu jeito

No **Windows**, o aplicativo funciona como uma janela desktop para jogar e alternar contas. Minimizar ou fechar a janela mantém o processo e as sessões ativos; ao fechar, o app fica na bandeja. Use o ícone para reabrir e o menu **Sair** para encerrar o aplicativo e as sessões.

No **Ubuntu Server**, o mesmo núcleo roda em um display virtual. O painel permite visualizar e controlar essa instalação pelo navegador. Fechar a visualização mantém os jogos em segundo plano.

**As duas instalações são independentes:** grupos, preferências e logins ficam no respectivo computador. O login é feito separadamente em cada instalação; cookies e senhas não são sincronizados. O painel controla somente o Ubuntu.

## Tecnologias

| Tecnologia | Papel no projeto |
| --- | --- |
| **Electron** | Aplicativo desktop e páginas dos jogos em `WebContentsView`, com uma partição persistente por conta. |
| **TypeScript + Node.js** | Gerenciamento de grupos, sessões, preferências e serviço HTTP do painel. |
| **HTML, CSS e JavaScript** | Interface do aplicativo e painel web, sem framework de interface. |
| **Arquivos JSON locais** | Persistência de grupos e preferências, com gravação atômica. |
| **Xvfb + systemd** | Display virtual e serviço de usuário no Ubuntu sem monitor conectado. |
| **x11vnc + noVNC + websockify** | Visualização e controle remoto da interface Ubuntu no navegador. |
| **Tailscale Serve** | Acesso privado ao painel por HTTPS, sem publicação na internet aberta. |
| **Node Test Runner + tsx** | Testes de regras, persistência, concorrência e controle das sessões. |

O controle remoto usa a rede Tailscale para chegar ao painel. Os jogos continuam acessando seus sites a partir do computador onde estão executando.

## Executar em desenvolvimento

Requer **Node.js 24 ou posterior**, npm e Git. No Linux, também são necessárias as bibliotecas de execução do Electron.

```bash
git clone https://github.com/JonFrancis/idle-francis.git
cd idle-francis
npm ci
npm start
```

### Verificações

```bash
npm test                 # Regras, persistência e sessões
npm run typecheck        # Verificação de tipos
npm run build            # Compilação TypeScript
npm run test:game-load   # Carregamento no Electron real
npm run test:game-shutdown # Encerramento no Electron real
npm run test:account-storage # Isolamento e persistência após reiniciar
npx electron scripts/check-channels-ui.cjs # Tela de canais com dados fictícios
```

No Ubuntu com Xvfb, `npm run test:ubuntu-startup` verifica a restauração com perfil temporário e páginas de teste locais. O [guia do Ubuntu](docs/UBUNTU.md) também descreve os testes de conexão remota e teclado.

### Gerar a versão Windows

```bash
npm run package:windows
```

O executável fica em `release/Idle Francis-win32-x64/IdleFrancis.exe`. Mantenha a pasta inteira ao mover o aplicativo; ela inclui o Electron e dispensa Node instalado para abrir o pacote.

### Preparar o Ubuntu Server

Consulte o [guia de preparação, implantação e operação](docs/UBUNTU.md). Os scripts de infraestrutura deste repositório foram preparados para o servidor pessoal do projeto e precisam ser adaptados antes de usar outro ambiente. Não execute o Electron como root nem desative seu sandbox.

## Estrutura do projeto

```text
src/main/       Processo principal, integrações, sessões e painel HTTP
src/renderer/  Interface desktop
src/channels/  Controles de Twitch e Kick
src/vendor/    Módulos do Idleterino e licença MIT
src/panel/     Interface web do painel Ubuntu
scripts/       Empacotamento, implantação e verificações do Electron
test/          Testes automatizados
docs/          Especificação, decisões, pesquisas e validações
```

## Próximos passos

- Validar mais contas, isolamento, consumo e uso prolongado nos dois sistemas.
- Conferir a restauração após reiniciar o servidor completo.
- Adicionar exportação/importação da estrutura de jogos e contas, mantendo os logins locais.
- Desenvolver automações por jogo dentro do Idle Francis; acompanhe a issue [#19](https://github.com/JonFrancis/idle-francis/issues/19).

Twitch e Kick fazem parte do MVP; o proprietário aceitou o mínimo de uso real e as issues #7 e #8 foram concluídas. A validação geral do MVP continua na #11. Veja o [roadmap](docs/ROADMAP.md) e acompanhe as tarefas nas [GitHub Issues](https://github.com/JonFrancis/idle-francis/issues).

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Especificação](docs/PRODUCT_SPEC.md) | Objetivo, escopo e decisões do produto. |
| [Glossário](GLOSSARY.md) | Conceitos usados no projeto. |
| [Teste no Windows](docs/WINDOWS_TESTING.md) | Roteiro para conferir a versão desktop. |
| [Ubuntu Server](docs/UBUNTU.md) | Preparação, serviço, acesso privado e implantação. |
| [Validação do MVP](docs/MVP_VALIDATION.md) | Resultados observados e verificações pendentes. |
| [Decisões de arquitetura](docs/adr/) | Motivos das principais escolhas técnicas. |

## Referências

O projeto se inspira na experiência do [Idleterino](https://github.com/ViinniSantoos/idleterino) e na organização de grupos do [IdleDeck](https://idledeck.com.br/). A implementação foi escrita separadamente; as referências e suas condições de uso estão registradas na [pesquisa inicial](docs/research/pokeidle-e-apps-de-referencia.md).

Idle Francis é um projeto independente, sem vínculo oficial com os jogos ou produtos citados.
