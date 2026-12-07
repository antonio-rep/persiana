# Estado

Atualizado em: 2026-12-06

## Onde estamos

- **Gerador Python/Blender:** funcionando na versão barra inteira + cabos. Duas configs geram com 0 falhas de malha. Não validado em bancada.
- **Aplicação web:** projeto criado em `web/` (Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Node 24.23.0). Manifold 3.5.5 em Web Worker gera a ponteira (igual à referência), o Three.js 0.187.0 mostra em 3D a página exporta STL binário e o build sai com CSP restritiva. `calcular()` ainda não portado.
- **Fase atual:** 0 (prova técnica). F0.1 a F0.5 concluídas.

## Tarefa em andamento

### F0.6 Publicar no GitHub Pages por Actions — EM ANDAMENTO (iniciada em 2026-12-06)
Critério de pronto: push em `main` dispara o workflow, que instala, testa, constrói e publica `web/dist`; site abre no endereço do GitHub Pages em subpasta, peça aparece, download funciona, console sem erro nem violação de CSP.
Arquivos: `.github/workflows/publicar.yml`, `docs/*`
- [x] decisão de hospedagem: GitHub Pages (usuário, 2026-12-06; D26)
- [x] levantar SHA das ações oficiais (última versão de cada)
- [x] escrever o workflow (permissões mínimas, ações por SHA, sem cache)
- [x] simular localmente os passos do job (`npm ci`, assinaturas, auditoria, testes, build) a partir de instalação limpa
- [ ] commit local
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

F0.6 está parada esperando o usuário: (1) `git push -u origin main`; (2) no GitHub, Settings > Pages > Source = "GitHub Actions". Depois: conferir a execução do workflow (aba Actions) e o site publicado, e fechar a tarefa.

Enquanto isso pode começar a fase 1: F1.1 em `docs/PLANO.md` (portar `LIMITES` e a validação de configuração de `gerar.py`). Ao iniciar, deixar F0.6 anotada como AGUARDANDO USUÁRIO em vez de EM ANDAMENTO.

Do usuário: abrir `ponteira.stl` em um fatiador (P11).

## Bloqueios

- F0.6: envio ao GitHub (P1) e ligar Pages com fonte "GitHub Actions". Ambos do usuário. F0.6 depende do envio ao GitHub (P1: autenticação SSH falhou a partir do Claude).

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
