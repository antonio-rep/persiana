# Estado

Atualizado em: 2026-12-06

## Onde estamos

- **Gerador Python/Blender:** funcionando na versão barra inteira + cabos. Duas configs geram com 0 falhas de malha. Não validado em bancada.
- **Aplicação web:** projeto criado em `web/` (Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Node 24.23.0). Manifold 3.5.5 em Web Worker gera a ponteira (igual à referência), o Three.js 0.187.0 mostra em 3D a página exporta STL binário e o build sai com CSP restritiva. Fase 1 iniciada: tipo `Config`, `LIMITES`, validação e partes 1 a 3 de 4 de `calcular()` portados (142 de 159 campos); a página já envia a configuração e o worker valida, calcula e gera a ponteira.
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

F1.6 em `docs/PLANO.md`: parte 4 (última) de `calcular()` (gerar.py, linhas 365 a 421): cortina recolhida (`subida`, `pilha`, `obstrucao`), compra do forro (`pedacos`, `tiras`, `reguas`, `caixas`, `custo_forro`; erro "a regua de forro e menor que a lamina"), estimativas estruturais (`vao_peso`, `vao_vento`, `flecha_peso`, `flecha_vento`), cabo (`flecha_cabo`), peso e puxada (`massa_lamina`, `massa_cortina`, `forca_puxar`; usa a constante `RENDIMENTO_ROLDANA` do topo do gerar.py) e profundidade (`prof`). Faltam 17 campos, 1 erro e 6 avisos. Sugestão de arquivo: `calculo/estimativas.ts` (ou dois: `compra.ts` e `estimativas.ts`). Cuidados: `int(a // b)` com `divisaoInteira` de `calculo/python.ts`; mensagens com `fixo` (`:.1f`, `:.0f`); o aviso do cabo usa `:g` (ainda não portado: precisa de função nova em `python.ts` com amostras do Python); o aviso de profundidade imprime `g.D` com `str()` (int ou float do JSON); avisos saem em ordem e são comparados em ordem. Mesmo roteiro: códigos em `calculo/erros.ts`, padrões em `ERROS_PORTADOS`/`AVISOS_PORTADOS`, casos em `DIRIGIDOS`, regenerar a referência, contagem de campos = 159.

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
| 2026-12-06 | F1.3 `calcular()` parte 1 | 294 testes; 53 campos de `g` iguais ao Python em 70 casos gerados pelo próprio `calcular()` fora do Blender; ponteira da página usa medidas calculadas (D30) |
| 2026-12-06 | F1.4 `calcular()` parte 2 | 313 testes; guia, suporte, fixação, travessa: 111 campos iguais ao Python em 86 casos; 12 erros e 1 aviso cobertos (D30) |
| 2026-12-06 | F1.5 `calcular()` parte 3 | 383 testes; largura, estações, altura, suportes, segmentos: 142 campos iguais ao Python em 101 casos; 21 erros com código, 2 deles sem config válida que os alcance (testados direto); `fixo` e `divisaoInteira` iguais ao Python (D30) |
