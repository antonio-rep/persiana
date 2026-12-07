# Estado

Atualizado em: 2026-12-06

## Onde estamos

- **Gerador Python/Blender:** funcionando na versão barra inteira + cabos. Duas configs geram com 0 falhas de malha. Não validado em bancada.
- **Aplicação web:** projeto criado em `web/` (Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Node 24.23.0). Só o esqueleto; nenhuma lógica portada.
- **Fase atual:** 0 (prova técnica). F0.1 concluída.

## Tarefa em andamento

### F0.2 Manifold em Web Worker, mesma origem — EM ANDAMENTO (iniciada em 2026-12-06)
Critério de pronto: teste em Node cria sólidos com Manifold e confere volume; na página, um Web Worker carrega o Manifold e devolve o volume de um sólido; todas as requisições de rede são da mesma origem, em `dev` e no build.
Arquivos: `web/package.json`, `web/package-lock.json`, `web/src/geometria/manifold.ts`, `web/src/geometria/manifold.test.ts`, `web/src/geometria/worker.ts`, `web/src/geometria/protocolo.ts`, `web/src/main.ts`
- [ ] instalar `manifold-3d` (versão exata) e auditar
- [ ] ler como `manifold.js` carrega o WASM (`locateFile`, referências a unpkg)
- [ ] `manifold.ts`: carregamento único, com URL do WASM da mesma origem
- [ ] teste em Node: cubo, diferença, volume, liberação de memória
- [ ] worker + protocolo de mensagens + `main.ts` mostrando o resultado
- [ ] conferir no navegador (dev e build): resultado na tela, rede só da mesma origem, console limpo
- [ ] marcar F0.2 em `PLANO.md`, registrar achados em `DECISOES.md`

<!-- Modelo para usar ao iniciar um ciclo:

## Tarefa em andamento

### F0.1 <título> — EM ANDAMENTO (iniciada em AAAA-MM-DD)
Critério de pronto: <o que precisa ser verdade>
Arquivos: <quais serão tocados>
- [ ] passo 1
- [ ] passo 2
-->

## Próximo passo

F0.2 em `docs/PLANO.md`: instalar `manifold-3d` (versão exata; conferir a última, era 3.5.5), carregar em Web Worker com `manifold.js` e `manifold.wasm` servidos da mesma origem (tratar `locateFile`, ver D6), e provar com um cubo: teste em Node mais mensagem do worker na página.

Em paralelo, do usuário: iniciar o repositório git e o primeiro commit (P1). Incluir `web/` no `git add`.

## Bloqueios

- Pasta ainda não é repositório git (não impede F0.2 a F0.5; impede F0.6).

## Últimos ciclos

| Data | Tarefa | Resultado |
|---|---|---|
| 2026-12-06 | Gerador: barra inteira + cabos | `gerar.py` reescrito; janela 233x144: 2,32 kg de filamento, R$ 456,90 (forro + perfil + filamento) |
| 2026-12-06 | Pesquisa de pilha e hospedagem | Decisões D5 a D12 |
| 2026-12-06 | Estrutura de rastreabilidade | `CLAUDE.md` e `docs/` criados |
| 2026-12-06 | F0.1 projeto web | `npm test` 2/2, `npm run tipos` sem erro (e acusa erro proposital), `npm run build` gera `dist/`, página abre sem erro no console; `npm audit` 0 vulnerabilidades |
