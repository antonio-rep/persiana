# Estado

Atualizado em: 2026-12-06

## Onde estamos

- **Gerador Python/Blender:** funcionando na versão barra inteira + cabos. Duas configs geram com 0 falhas de malha. Não validado em bancada.
- **Aplicação web:** projeto criado em `web/` (Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Node 24.23.0). Manifold 3.5.5 em Web Worker gera a ponteira (igual à referência), o Three.js 0.187.0 mostra em 3D a página exporta STL binário e o build sai com CSP restritiva. Fase 1 iniciada: tipo `Config`, tabela `LIMITES` e validação da configuração portados; `calcular()` ainda não.
- **Fase atual:** 1 (núcleo de cálculo). Fase 0: F0.1 a F0.5 concluídas; F0.6 aguardando usuário.

## Tarefa em andamento

### F0.6 Publicar no GitHub Pages por Actions — AGUARDANDO USUÁRIO (iniciada em 2026-12-06)
Critério de pronto: push em `main` dispara o workflow, que instala, testa, constrói e publica `web/dist`; site abre no endereço do GitHub Pages em subpasta, peça aparece, download funciona, console sem erro nem violação de CSP.
Arquivos: `.github/workflows/publicar.yml`, `docs/*`
- [x] decisão de hospedagem: GitHub Pages (usuário, 2026-12-06; D26)
- [x] levantar SHA das ações oficiais (última versão de cada)
- [x] escrever o workflow (permissões mínimas, ações por SHA, sem cache)
- [x] simular localmente os passos do job (`npm ci`, assinaturas, auditoria, testes, build) a partir de instalação limpa
- [x] commit local
- [ ] USUÁRIO: `git push -u origin main` (P1)
- [ ] USUÁRIO: no GitHub, Settings > Pages > Source = "GitHub Actions"
- [ ] conferir a execução do workflow e o site publicado (em subpasta)
- [ ] marcar F0.6 em `PLANO.md`, registrar em `DECISOES.md`, commit

<!-- Modelo para usar ao iniciar um ciclo:

## Tarefa em andamento

### F0.1 <título> — EM ANDAMENTO (iniciada em AAAA-MM-DD)
Critério de pronto: <o que precisa ser verdade>
Arquivos: <quais serão tocados>
- [ ] passo 1
- [ ] passo 2
-->

## Próximo passo

F1.3 em `docs/PLANO.md`: primeira parte de `calcular()` (gerar.py, linhas ~144 a ~210): lâmina, cordões, ponteira, passador. Criar `web/src/nucleo/calcular.ts` recebendo `Config` validada e devolvendo um objeto com os mesmos nomes de `g` do Python (anotar a correspondência). Erros e avisos do Python (`erro()`, `aviso()`) viram listas no resultado, não exceção nem `print`. Depois trocar `PONTEIRA_JANELA_233X144` por medidas vindas de `calcular()`. Valores de conferência: `saida/janela_233x144/lista_pecas.md` e as medidas da ponteira já provadas (tp = 10; hb_p = 13,2; wp = 51,1).

Atenção: `calcular()` tem ~280 linhas e dependências entre as partes; antes de começar, ler a função inteira e confirmar que o corte F1.3 a F1.6 do plano fecha (cada parte só usa o que as anteriores calculam).

F0.6 continua esperando o usuário: `git push -u origin main` e, no GitHub, Settings > Pages > Source = "GitHub Actions".

Do usuário: abrir `ponteira.stl` em um fatiador (P11).

## Bloqueios

- F0.6: envio ao GitHub (P1) e ligar Pages com fonte "GitHub Actions". Ambos do usuário.

## Últimos ciclos

| Data | Tarefa | Resultado |
|---|---|---|
| 2026-12-06 | Gerador: barra inteira + cabos | `gerar.py` reescrito; janela 233x144: 2,32 kg de filamento, R$ 456,90 (forro + perfil + filamento) |
| 2026-12-06 | Pesquisa de pilha e hospedagem | Decisões D5 a D12 |
| 2026-12-06 | Estrutura de rastreabilidade | `CLAUDE.md` e `docs/` criados |
| 2026-12-06 | F0.1 projeto web | `npm test` 2/2, `npm run tipos` sem erro (e acusa erro proposital), `npm run build` gera `dist/`, página abre sem erro no console; `npm audit` 0 vulnerabilidades |
| 2026-12-06 | Repositório git local | commits iniciais; remoto `origin` registrado; envio pendente (P1) |
| 2026-12-06 | F0.2 Manifold em worker | 34 testes; página em `dev` e build mostra volume 936 mm³ vindo do worker; só mesma origem; console limpo (D21) |
| 2026-12-06 | F0.3 ponteira em 3D | 72 testes; ponteira do Manifold igual ao STL de referência (volume difere 2e-6 mm³); página em `dev` e build mostra a peça e gira com o mouse; só mesma origem; console limpo (D22, D23) |
| 2026-12-06 | F0.4 exportar STL | 103 testes; ida e volta igual à referência; botão entrega `ponteira.stl` de 20 784 bytes em `dev` e build; falta abrir em fatiador (P11) (D24) |
| 2026-12-06 | F0.5 CSP em `<meta>` | 119 testes; build com CSP funciona sem violação e bloqueia `eval`, código em linha e origem externa; worker fica fora da política sem cabeçalho HTTP (D25, P12) |
| 2026-12-06 | F0.6 workflow (parcial) | hospedagem decidida (D26); `publicar.yml` escrito e simulado localmente (D27); falta push e ligar Pages |
| 2026-12-06 | F1.1 tipos e limites | 130 testes; `LIMITES` idêntica à do gerar.py (teste lê o Python); compilador exige limite para cada campo (D28) |
| 2026-12-06 | F1.2 validação da config | 211 testes; referências aceitas; todos os extremos dos 55 campos conferidos; entradas hostis recusadas sem efeito colateral (D29) |
