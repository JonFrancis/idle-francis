# Idle Francis

Aplicativo pessoal para manter vários jogos idle organizados no Windows e no Ubuntu. O MVP foca nos jogos; Twitch e Kick ficam no roadmap para uma fase posterior.

## Desenvolvimento

Requer Node.js 24 ou posterior.

```powershell
npm ci
npm start
```

Use `npm test` para executar os testes e `npm run typecheck` para verificar os tipos.

O MVP será entregue por etapas. Ele inclui grupos de jogos, contas isoladas, modos econômicos conhecidos e restauração/painel para o Ubuntu. Consulte o [roadmap](docs/ROADMAP.md) para o que ficou para depois.

## Versão Windows para testes

Execute `npm run package:windows` para gerar `release/Idle Francis-win32-x64/IdleFrancis.exe`. Mantenha a pasta inteira ao mover o app. O pacote inclui Electron e dispensa Node instalado para abrir o executável.

O [roteiro de teste no Windows](docs/WINDOWS_TESTING.md) descreve os fluxos prontos e o que ainda depende de validação com jogos reais. A [operação no Ubuntu](docs/UBUNTU.md) documenta o serviço e o painel privado já implantados.
