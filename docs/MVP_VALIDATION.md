# Validação do MVP de jogos

## Ubuntu — 3 de dezembro de 2026

O usuário confirmou a abertura do aplicativo pelo painel privado, a correção de Caps Lock, o login real de uma conta Grand Line IdleVerse e progresso normal ao conferir a conta novamente após a amostra em segundo plano. Essa confirmação é manual e limitada ao período observado. Os testes técnicos do bootstrap e da conexão remota estão descritos em [UBUNTU.md](UBUNTU.md).

### Amostra de consumo com uma conta

Medições de 15 segundos, com três intervalos de cinco segundos, pelo cgroup completo de `idle-francis.service`: Electron, Xvfb, x11vnc e websockify. CPU calculada pela diferença de `CPUUsageNSec` dividida pelo tempo decorrido; RAM por `MemoryCurrent`. As duas amostras mantiveram uma conta em estado `running`, sem falha reportada, com economia global ligada.

| Estado | CPU média (% de um núcleo) | Memória observada |
| --- | ---: | ---: |
| Visualização fechada, segundo plano | 1,5% | 582–585 MiB |
| Visualização aberta, conta exibida | 97,9% | 624–642 MiB |

Uma amostra intermediária com transição de visualização fechada para aberta foi descartada da comparação estável. O uso exibido não é porcentagem do processador inteiro: o servidor tem quatro núcleos. A medição inclui o custo da transmissão remota, portanto não isola o trabalho do próprio jogo.

O resultado mostra redução de CPU durante a amostra em segundo plano. Não demonstra progresso contínuo, estabilidade prolongada, comportamento com várias contas, consumo no Windows nem todos os modos econômicos. O estado `running` significa página carregada, sem verificar automaticamente o login ou o progresso. Não foram capturados campos, credenciais ou conteúdo da tela.

### Próximas verificações

- Observar conexão e progresso por um período prolongado; a primeira conferência manual de progresso foi aprovada.
- Testar PokéIdle e isolamento com contas reais, respeitando os limites entre todos os dispositivos.
- Medir com a quantidade de contas realmente usada e comparar com o Windows.
- Habilitar restauração global se desejada e verificar os logins após reiniciar o aplicativo em um momento combinado. A preferência estava desligada nesta amostra e foi preservada.
- Testar o reboot completo do servidor em momento combinado; isso ainda não foi feito.
