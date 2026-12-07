# Pendências

Itens em aberto, não verificados ou de risco. Ao fechar um item, mover o resultado para `DECISOES.md` e apagar daqui.

## Bloqueiam a fase 0

### P1 — Repositório git
- Pasta ainda não é repositório. `.gitignore` já criado. Usuário executa `git init` e o primeiro commit.
- Depois: criar repositório no GitHub e ligar o remoto (necessário para F0.6).

## Técnicas

### P2 — 3MF com várias peças nos fatiadores
- Fontes encontradas são antigas ou não oficiais. Testar em Cura, PrusaSlicer e OrcaSlicer antes de planejar a exportação 3MF.

### P4 — CSP com `'wasm-unsafe-eval'` em `<meta>`
- Não achei exemplo confirmado com Manifold. A fase 0 (F0.5) prova.

### P5 — Última versão do Three.js e das ferramentas
- Versões anotadas em D7 e D11 são de 2026-12-06. Conferir de novo ao iniciar a fase 0.

## Físicas (gerador de referência)

### P3 — Protótipo não testado em bancada
- Não validado: percurso dos cordões, atrito das roldanas impressas, folga dos rasgos, colagem dos passadores, medidas reais do forro e do perfil U.
- Roteiro em `LEIA-ME.md`, seção "Antes de comprar e imprimir tudo".
- A fase 4 da aplicação web deveria esperar por isso: senão portamos geometria que vai mudar.

### P6 — Orientação do vão assumida
- 2330 de largura x 1440 de altura x 160 de profundidade. Nunca confirmado explicitamente pelo usuário.

### P7 — Como os cordões são operados
- Assumido: usuário abre a janela e alcança os cordões pelo lado de dentro do batente esquerdo. Tipo de janela não informado.

### P8 — Forro sem reserva
- 20 lâminas = 10 réguas = 1 caixa exata. Erro de corte exige segunda caixa.

### P9 — Estimativas estruturais
- Flechas calculadas como viga biapoiada, sem fluência do PVC. Cabo calculado com tensão constante. Valores servem para comparar opções, não como garantia.

## Produto

### P10 — Público da aplicação
- Uso próprio ou publicação para terceiros. Não decidido. Se publicar: avisos de vento, ancoragem e peso precisam de destaque, e os termos do GitHub Pages restringem uso comercial.
