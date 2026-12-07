# Estado

Atualizado em: 2026-12-06

## Onde estamos

- **Gerador Python/Blender:** funcionando na versão barra inteira + cabos. Duas configs geram com 0 falhas de malha. Não validado em bancada.
- **Aplicação web:** projeto criado em `web/` (Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Node 24.23.0). Manifold 3.5.5 carrega em Web Worker; nenhuma lógica da persiana portada.
- **Fase atual:** 0 (prova técnica). F0.1 e F0.2 concluídas.

## Tarefa em andamento

Nenhuma.

<!-- Modelo para usar ao iniciar um ciclo:

## Tarefa em andamento

### F0.1 <título> — EM ANDAMENTO (iniciada em AAAA-MM-DD)
Critério de pronto: <o que precisa ser verdade>
Arquivos: <quais serão tocados>
- [ ] passo 1
- [ ] passo 2
-->

## Próximo passo

F0.3 em `docs/PLANO.md`: gerar a ponteira no Manifold (portar de `gerar.py`, função `ponteira`), devolver a malha pelo worker e mostrar no Three.js (instalar `three`, versão exata; era 0.187.0). Conferir volume contra o STL de referência em `saida/`.

## Bloqueios

- Nenhum para F0.3 a F0.5. F0.6 depende do envio ao GitHub (P1: autenticação SSH falhou a partir do Claude).

## Últimos ciclos

| Data | Tarefa | Resultado |
|---|---|---|
| 2026-12-06 | Gerador: barra inteira + cabos | `gerar.py` reescrito; janela 233x144: 2,32 kg de filamento, R$ 456,90 (forro + perfil + filamento) |
| 2026-12-06 | Pesquisa de pilha e hospedagem | Decisões D5 a D12 |
| 2026-12-06 | Estrutura de rastreabilidade | `CLAUDE.md` e `docs/` criados |
| 2026-12-06 | F0.1 projeto web | `npm test` 2/2, `npm run tipos` sem erro (e acusa erro proposital), `npm run build` gera `dist/`, página abre sem erro no console; `npm audit` 0 vulnerabilidades |
| 2026-12-06 | Repositório git local | commits iniciais; remoto `origin` registrado; envio pendente (P1) |
| 2026-12-06 | F0.2 Manifold em worker | 34 testes; página em `dev` e build mostra volume 936 mm³ vindo do worker; só mesma origem; console limpo (D21) |
