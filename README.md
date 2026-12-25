# 🎮 Idle Francis

**Seus jogos idle organizados, suas contas separadas e suas sessões em execução.**

Aplicativo pessoal para Windows e Ubuntu que reúne jogos de navegador em uma única interface. Cada jogo tem seu grupo e suas contas, e alternar entre eles mantém as outras sessões abertas em segundo plano.

O objetivo é facilitar o uso diário de vários jogos idle, com mais espaço para jogar, controle do consumo e acesso remoto a uma instalação Ubuntu que pode ficar ligada sem monitor.

> 🚧 **Em desenvolvimento — MVP.** O aplicativo já roda no Windows e no Ubuntu. A integração Twitch/Kick foi removida do Idle Francis.

## O que ele faz

- **Um grupo por jogo:** cadastre a URL uma vez e organize as contas daquele jogo.
- **Contas isoladas:** cada conta mantém seus próprios cookies e armazenamento local.
- **Sessões persistentes:** trocar de grupo ou conta não fecha as páginas dos outros jogos.
- **Economia em segundo plano:** reduz o trabalho das páginas que não estão em exibição, com modos específicos para PokéIdle.
- **Interface compacta:** selecione a conta pelo próprio cartão, veja a conta em exibição e acompanhe quantas estão rodando em cada jogo.
- **Restauração global opcional:** reabra todas as contas ao iniciar ou mantenha todas fechadas.
- **Painel privado do Ubuntu:** acompanhe o estado das contas e abra a interface remota pelo navegador usando Tailscale.
- **Consulta pelo celular:** veja se as sessões do Ubuntu estão rodando, sem controles completos de jogo.


O app tem integrações para **PokéIdle** e **Grand Line IdleVerse**, além do cadastro de outros jogos por URL. As integrações respeitam os limites locais conhecidos; os limites de contas usados em outros aplicativos e computadores continuam sendo responsabilidade de quem joga. Consulte as [pesquisas dos jogos](docs/research/).

## Windows e Ubuntu, cada um do seu jeito

No **Windows**, o aplicativo funciona como uma janela desktop para jogar e alternar contas. Minimizar ou fechar a janela mantém o processo e as sessões ativos; ao fechar, o app fica na bandeja. Use o ícone para reabrir e o menu **Sair** para encerrar o aplicativo e as sessões.

No **Ubuntu Server**, o mesmo núcleo roda em um display virtual. O painel permite visualizar e controlar essa instalação pelo navegador. Fechar a visualização mantém os jogos em segundo plano.

**A biblioteca é sincronizada:** jogos, contas e preferências são compartilhados pelo serviço privado do Ubuntu. A primeira conexão incorpora a biblioteca existente nas duas instalações. Logins, cookies e senhas permanecem locais; uma conta nova pode exigir login em cada computador. O painel controla somente o Ubuntu.

## Inspecionar visualmente o Ubuntu

Confirme o host com `hostname -f` e consulte o estado do painel antes de mexer na interface. O Idle Francis usa Xvfb `:99`, x11vnc local na porta `5909`, websockify/noVNC na porta `6089` e o painel privado em HTTPS na porta `8443` pelo Tailscale Serve. Abra o [visualizador VNC do Idle Francis](https://jonfrancisserver.tail74b2f3.ts.net:8443/desktop/vnc.html?path=%2Fdesktop%2Fwebsockify&autoconnect=true&resize=remote) em um dispositivo ligado à tailnet autorizada.

O painel esconde a janela do app sem um visualizador conectado; uma captura direta do Xvfb pode ficar preta quando `viewing` for `false`. Confira a tela antes de cada ação e depois confirme o estado resultante. `running` confirma apenas uma sessão em execução, não login nem atividade no jogo. Mover um jogo para outro computador afeta todas as contas daquele jogo. Uma janela modal pode bloquear cliques; use Escape para fechar uma janela identificada e não use Enter sem reconhecer o diálogo.

Se MagicDNS não resolver no servidor, leia somente `IDLE_FRANCIS_PANEL_ORIGIN` de `config/panel.env`, pegue o IPv4 local com `tailscale ip -4` e use `curl --resolve "$host:8443:$ip" "$origin/api/status"`, preservando o hostname HTTPS. Não imprima `panel.env` inteiro: contém configurações restritas. `scripts/ubuntu/check-panel.py` requer que não exista visualizador e não controla a interface; não o execute durante uma inspeção interativa. O roteiro operacional completo fica em [docs/UBUNTU.md](docs/UBUNTU.md).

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

A integração Twitch/Kick foi removida do produto conforme a issue #37. Veja o [roadmap](docs/ROADMAP.md) e acompanhe as tarefas nas [GitHub Issues](https://github.com/JonFrancis/idle-francis/issues).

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

## Roadmap visual

Acompanhe o [roadmap visual do Idle Francis](https://jonfrancis.github.io/idle-francis/) ou consulte o [documento completo](docs/ROADMAP.md). A página carrega as GitHub Issues ao abrir, agrupa o trabalho por etapa e permite expandir cada item para ver o escopo e o status.
