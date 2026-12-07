# Pendências

Itens em aberto, não verificados ou de risco. Ao fechar um item, mover o resultado para `DECISOES.md` e apagar daqui.

## Bloqueiam a fase 0

### P1 — Envio ao GitHub
- Repositório local criado (ramo `main`), remoto `origin` = `git@github.com:antonio-rep/persiana.git`.
- `git push` pelo Claude falhou em 2026-12-06: `Permission denied (publickey)` com o ssh do Git; com o `ssh.exe` do Windows, `agent refused operation` na chave `antonio-rep`. Usuário precisa enviar pelo próprio terminal ou destravar a chave no agente.
- Necessário para F0.6. Depois do push: no GitHub, Settings > Pages > Source = "GitHub Actions" (sem isso o job `publicar` falha).

## Técnicas

### P2 — 3MF com várias peças nos fatiadores
- Fontes encontradas são antigas ou não oficiais. Testar em Cura, PrusaSlicer e OrcaSlicer antes de planejar a exportação 3MF.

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

### P11 — Abrir o STL exportado em um fatiador
- `ponteira.stl` baixado pela página ainda não foi aberto em Cura, PrusaSlicer ou OrcaSlicer. Os testes provam formato, volume e malha fechada, não o comportamento do fatiador.
- Conferir: abre sem aviso de reparo, 102,2 x 10 x 27,2 mm, pousada no centro da mesa com o pino para cima.

### P12 — CSP sem cabeçalho HTTP: worker e `frame-ancestors` descobertos
- No GitHub Pages a CSP só existe em `<meta>`: não cobre o Web Worker nem impede a página de ser embutida em `<iframe>` (D25).
- Decidido em 2026-12-06: GitHub Pages, limites aceitos (D26). Rever se a aplicação passar a guardar dados ou carregar configuração por endereço.
- Revisto na F2.4 (D36): a aplicação passou a guardar o projeto no `localStorage` (só medidas e nome; lido como entrada não confiável). Limites continuam aceitos. Rever de novo se passar a carregar configuração por endereço.
- Testar a aplicação com a CSP em Firefox e Safari (só o Chromium foi conferido).
- Conferir que o download grava o arquivo em disco com a CSP ativa (junto com P11).

### P13 — Camada de DOM da interface sem teste automático
- `web/src/interface/formulario.ts` (e o que vier na fase 2) só é conferido à mão no navegador; os testes cobrem as regras, não a criação de elementos (D32).
- Vale também para `web/src/cena/cena.ts` (câmera, botões de vista, teclado; D37) e para a ligação de projeto em `main.ts` (D36).
- Decidir na fase 6: teste em navegador de verdade (modo navegador do Vitest ou Playwright) ou manter conferência manual com roteiro escrito.

### P14 — Mensagens do núcleo com nome técnico e ponto decimal — RESOLVIDO (2026-12-06)
- O núcleo devolve código e números; a interface monta o texto com os termos do formulário e vírgula (D34).

### P15 — Animação do `montagem.blend` suavizada (defeito do gerar.py)
- As chaves de animação gravadas pelo gerar.py saem em BEZIER: a linha `bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"` não tem efeito na execução em segundo plano. Entre as chaves as lâminas se cruzam (janela 233x144, quadro 121: lâmina de baixo em 862,7 mm, sexta em 853,7 mm). Afeta `preview_3_meia_altura.png` e quem abrir o `.blend` para ver a animação; não afeta STL nem lista de peças.
- Conserto provável no gerar.py: depois de inserir as chaves, pôr `interpolation = "LINEAR"` em cada `keyframe_point` das curvas. Não feito: o gerar.py é referência congelada (alterar só a pedido do usuário).
- A aplicação web não depende disso: segue a lei de `altura()` e é conferida contra os valores das chaves (D39).

### P16 — Cordões não aparecem na montagem nem no corte — FECHADA em 2026-12-06 (F3.5, D41)
- A montagem simplificada (e o `montagem.blend` do gerar.py) desenha só o cabo guia de aço, que é fixo entre verga e peitoril e não se move ao recolher. Os cordões de elevação (um por estação, que recolhem a cortina) e os de espaçamento (dois por estação) não são desenhados.
- Usuário estranhou, em 2026-12-06, o "cabo" não recolher junto com as lâminas: sem os cordões na tela, o cabo guia parece ser o de elevação.
- A decidir com o usuário: desenhar os cordões (elevação encurtando ao recolher; espaçamento dobrando entre lâminas empilhadas) ou só nomear o cabo guia na tela (legenda de cores). Desenhar vai além da referência: não há objeto no `montagem.blend` para conferir, a prova teria de ser contra `g` (`y_cord`, `dx_cord`, `r_cord`).
