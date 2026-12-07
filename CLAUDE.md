# Persiana 3D

Gerador paramétrico de persiana externa com lâminas inteiras de forro de PVC. Hoje existe em Python + Blender (`gerar.py`). Em desenvolvimento: aplicação web estática, 100% no cliente, que faz o mesmo com visualização 3D.

## Antes de qualquer coisa

1. Ler `docs/ESTADO.md`. Ele diz a fase, o que está em andamento e o próximo passo.
2. Se houver tarefa marcada EM ANDAMENTO, conferir a realidade antes de continuar:
   - `git status` e `git diff --stat` (o que mudou e não foi fechado)
   - rodar os testes (o que funciona de fato)
3. Só então ler código. Não varrer o projeto para descobrir progresso.

## Regras de rastreabilidade

- **Marcar antes de começar.** Primeira ação de um ciclo: gravar em `docs/ESTADO.md` a tarefa como EM ANDAMENTO, com passos e critério de pronto.
- **Ponto de controle por passo.** Ao fim de cada passo, marcar `[x]` na lista da tarefa em `docs/ESTADO.md`. Editar só a linha, não reescrever o arquivo.
- **Passos pequenos e fecháveis.** Cada passo termina com código que compila e teste que roda. Nunca deixar vários arquivos pela metade.
- **Pronto = teste passando.** Tarefa só é marcada como concluída em `docs/PLANO.md` com teste automático que prova.
- **Decisão tomada = registrada na hora** em `docs/DECISOES.md`, antes do código, com motivo e alternativas descartadas.
- **Dúvida ou item não verificado** vai para `docs/PENDENCIAS.md`.
- **Tarefa grande demais para uma sessão** é dividida antes de começar. Em sessão longa, fechar o passo atual e gravar estado em vez de iniciar outro.
- **Um ciclo, uma tarefa do plano, um commit local.** Ao fechar a tarefa (testes passando, documentos atualizados), fazer `git add` dos arquivos da tarefa e `git commit` com mensagem que começa pelo código (ex.: `F1.3 portar calcular()`). Autorizado pelo usuário só neste projeto (D16). `git push` só quando o usuário pedir na conversa. Nunca pull request, nunca reescrever histórico, nunca atribuição a Claude/Anthropic.

## Não mexer

- `gerar.py`, `config.json`, `config_janela_233x144.json` e `saida/`: referência congelada. Os testes da aplicação web comparam resultados contra eles. Alterar só a pedido explícito do usuário, e registrar em `docs/DECISOES.md`.

## Mapa

| Caminho | O que é |
|---|---|
| `gerar.py` | Gerador de referência (Blender 5.1, headless) |
| `config*.json` | Configurações de exemplo e da janela real |
| `saida/<nome>/` | STL, `lista_pecas.md`, `montagem.blend`, previews |
| `ver.py` | Abre a montagem no Blender com cores e vista enquadrada |
| `LEIA-ME.md` | Uso do gerador e explicação do mecanismo |
| `web/` | Aplicação web (fase 0) |
| `.github/workflows/publicar.yml` | Testa, constrói e publica `web/dist` no GitHub Pages |
| `docs/ESTADO.md` | Onde estamos e próximo passo |
| `docs/PLANO.md` | Fases e tarefas da aplicação web |
| `docs/DECISOES.md` | Decisões com motivo e fontes |
| `docs/PENDENCIAS.md` | Itens em aberto e riscos |

## Comandos

Gerar com o Blender:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --python-exit-code 1 --python "C:\Users\pcname\persiana-3d\gerar.py" -- "C:\Users\pcname\persiana-3d\config_janela_233x144.json"
```

Aplicação web, sempre dentro de `web/` (exige Node >= 22.12; em uso: 24.23.0 pelo nvm-windows):

```powershell
cd C:\Users\pcname\persiana-3d\web
npm ci          # instala exatamente o que esta no package-lock.json
npm test        # Vitest, uma passada
npm run tipos   # verificacao de tipos: aplicacao (sem tipos do Node) e testes
npm run build   # tipos + build de producao em web/dist
npm run dev     # servidor de desenvolvimento
```

Preview no painel do navegador, configurações em `C:\Users\pcname\.claude\launch.json`: `persiana-web` (dev, porta 5173) e `persiana-web-build` (serve `web/dist`, porta 4173; rodar `npm run build` antes).

`web/.npmrc` desliga scripts de instalação de dependências (`ignore-scripts=true`). Se um pacote novo precisar de script de instalação, avaliar e registrar em `docs/DECISOES.md` antes de liberar.

Referência de cálculo dos testes (rodar de novo se o `gerar.py` mudar; o teste acusa pelo hash):

```powershell
python C:\Users\pcname\persiana-3d\web\teste\gerar_referencia_calculo.py
```

Referência da montagem dos testes (rodar de novo se `saida/*/montagem.blend` mudar; abre os `.blend` sem gravar):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --disable-autoexec --python-exit-code 1 --python "C:\Users\pcname\persiana-3d\web\teste\gerar_referencia_montagem.py"
```

Referência das primitivas dos testes (rodar de novo se o `gerar.py` mudar; executa as funções dele dentro do Blender, sem alterá-lo; o teste acusa pelo hash):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --disable-autoexec --python-exit-code 1 --python "C:\Users\pcname\persiana-3d\web\teste\gerar_referencia_primitivas.py"
```

Referência das peças dos testes (rodar de novo se o `gerar.py` mudar; roda o `calcular()` e o `construir(g)` dele dentro do Blender em configurações variadas, sem alterá-lo; cerca de 1 minuto; o teste acusa pelo hash):

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --disable-autoexec --python-exit-code 1 --python "C:\Users\pcname\persiana-3d\web\teste\gerar_referencia_pecas.py"
```

## Prioridades

Segurança > desempenho > manutenção. Aplicação web sem backend, sem login, sem coleta, sem script de terceiros; dependências mínimas e com versão fixada.
