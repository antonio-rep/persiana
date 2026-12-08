# Plano da aplicação web

Aplicação estática, 100% no cliente, que recebe as medidas do vão, mostra a persiana em 3D e exporta STL das peças e lista de compra. Decisões e motivos em `DECISOES.md`.

Marcar `[x]` só com teste automático passando (ou critério da fase 0 conferido).

## Fase 0 — Prova técnica

Objetivo: eliminar os riscos de infraestrutura antes de portar qualquer lógica.

- [x] F0.1 Projeto Vite + TypeScript; Vitest rodando um teste trivial (2026-12-06)
- [x] F0.2 Manifold carregado em Web Worker, `manifold.js` e `manifold.wasm` servidos da mesma origem (tratar `locateFile`) (2026-12-06)
- [x] F0.3 Uma peça real (ponteira) gerada no Manifold e mostrada no Three.js (2026-12-06)
- [x] F0.4 Exportar essa peça em STL binário; conferir que é estanque (2026-12-06)
- [x] F0.5 CSP por `<meta>`: `'self'` + `'wasm-unsafe-eval'`; console sem violação (2026-12-06; limite no worker, ver D25 e P12)
- [ ] F0.6 Publicar no GitHub Pages por Actions (ações fixadas por SHA, permissões mínimas, `base` ajustado)

Pronto quando: página publicada mostra a ponteira, exporta STL estanque e não registra violação de CSP.

## Fase 1 — Núcleo de cálculo

Objetivo: `config → medidas, avisos, custo`, em TypeScript puro, sem tela nem malha.

- [x] F1.1 Tipos da config e tabela de limites (porta de `LIMITES`) (2026-12-06)
- [x] F1.2 Validação da config (porta de `carregar_config`), com mensagens de erro (2026-12-06)
- [x] F1.3 `calcular()`: lâmina, cordões, ponteira, passador (2026-12-06; linhas 144-205 do gerar.py)
- [x] F1.4 `calcular()`: guia, suporte, fixação, travessa (linhas 207-287 do gerar.py) (2026-12-06)
- [x] F1.5 `calcular()`: largura, estações, altura, suportes, segmentos da travessa (linhas 289-363 do gerar.py) (2026-12-06)
- [x] F1.6 `calcular()`: recolhida, forro, estimativas estruturais, cabo, força de puxada, avisos (linhas 365-421 do gerar.py) (2026-12-06)
- [x] F1.7 Testes de equivalência: `config.json` e `config_janela_233x144.json` contra os números de `saida/*/lista_pecas.md` (2026-12-06)

Pronto quando: os dois casos batem com o Python dentro de 0,01 mm / 0,01 kg.

## Fase 2 — Interface sem 3D

- [x] F2.1 Formulário por seção, gerado a partir da tabela de limites (2026-12-06)
- [x] F2.2 Erros e avisos ao vivo (2026-12-06)
- [x] F2.3 Painel de resumo e custo (2026-12-06)
- [x] F2.4 Salvar e abrir projeto (`.json` e `localStorage`); entrada tratada como não confiável (2026-12-06)

Pronto quando: dá para configurar uma janela e ler resumo, avisos e custo sem 3D.

## Fase 3 — Montagem simplificada

- [x] F3.1 Cena Three.js com câmera orbital (2026-12-06)
- [x] F3.2 Lâminas, guias, travessa e cabos como caixas instanciadas (2026-12-06)
- [x] F3.3 Animação fechada / aberta / recolhida (2026-12-06)
- [x] F3.4 Corte transversal (2026-12-06)
- [x] F3.5 Cordões de elevação e de espaçamento na montagem e no corte, com legenda (2026-12-06)
- [x] F3.6 Medir a atualização da montagem na maior persiana que os limites aceitam (critério da fase) (2026-12-07)

Pronto quando: mexer num campo atualiza a montagem sem travar a tela.

## Fase 4 — Peças reais

Depende do protótipo físico (ver `PENDENCIAS.md`, P3).

- [x] F4.1 Primitivas (prisma, cilindro, revolução, oblongo) sobre Manifold, com liberação de memória (2026-12-07)
- [x] F4.2 Ponteira (2026-12-07)
- [x] F4.3 Passador (inclui `faixa_rasgo`) (2026-12-07)
- [x] F4.4 Roldana, tambor, sapata, cunho (2026-12-07)
- [x] F4.5 Suporte da guia (2026-12-07)
- [x] F4.6 Travessa (pontas, estações, orelhas) e emenda (2026-12-07)
- [x] F4.7 Teste por peça: estanque; volume e caixa envolvente dentro de tolerância do STL do Blender (2026-12-07)
- [x] (2026-12-07) F4.8 Gabarito de corte do forro (peça nova, não existe no `gerar.py`): bloco de uns 150 mm que desliza pela régua, com batente na borda e fenda de estilete (cerca de 0,7 mm) a `lamina.largura` do batente. Antes do código, decidir e registrar em `docs/DECISOES.md`: corte das duas cascas do forro oco (virar a régua ou lâmina passante), linha de corte sobre nervura, segunda tira quando a régua não tem o dobro da largura, e a sequência de cortes: a lista de peças manda tirar o macho e a aba de pregar, então são três cortes por régua e a borda de fábrica não serve de referência final para as duas tiras. Sem STL do Blender para comparar: teste próprio (estanque, cabe na mesa, distância batente-fenda igual a `lamina.largura`)
- [x] (2026-12-07) F4.9 Gabarito de passo dos cordões de espaçamento (peça nova, não existe no `gerar.py`): pente com assentos para a orelha do passador a cada `g.passo`, que segura lâminas vizinhas na distância certa enquanto o cordão é travado na fenda com cianoacrilato. Quantos assentos couberem em `impressora.comprimento_max_peca` (mínimo 2); o último assento encaixa na lâmina já colada para seguir adiante sem remarcar. Antes do código, decidir e registrar em `docs/DECISOES.md`: forma do assento a partir da orelha do passador (F4.3), um pente por cordão ou um que pegue as duas orelhas, folga do assento, como conter o erro acumulado ao longo das `g.n_lam` lâminas. Teste próprio: estanque, cabe na mesa, distância entre assentos igual a `g.passo`
- [x] (2026-12-07) F4.10 Gabarito de posição dos passadores (peça nova, não existe no `gerar.py`): batente de ponta da tira e berços que seguram o passador no lugar e no esquadro durante a colagem, parafusados numa tábua; as posições (ponta esquerda da tira até a fenda dos cordões, as mesmas da lista de corte) são medidas uma vez e repetidas em todas as tiras. O batente de ponta serve também para conferir o comprimento de corte `g.Lf`. Antes do código, decidir e registrar em `docs/DECISOES.md`: berço aberto para tirar a tira com o passador colado, fixação na tábua, como marcar a posição de cada berço (texto em relevo com a cota ou só a lista). Teste próprio: estanque, cabe na mesa, assento compatível com a largura externa do passador
- [x] (2026-12-07) F4.11 Guia de furação do perfil U (peça nova, não existe no `gerar.py`): bloco que encaixa no perfil com furo-guia centrado no canal, para os furos de 3,5 mm do fundo (suportes) e de 4,5 mm das abas (línguas da travessa). Antes do código, decidir e registrar em `docs/DECISOES.md`: um bloco para os dois furos ou dois blocos, desgaste do furo-guia impresso (bucha metálica ou só puncionar e furar fora do bloco). Teste próprio: estanque, furo no centro de `g.canal_larg`, encaixe com `folgas.encaixe`
- [x] (2026-12-07) F4.11b Corrigir no `gerar.py` e na aplicação a boca do perfil U, que era tomada em `x0 + canal` e fica em `x0 + u_alt` (P24, D54; pedido do usuário). Gerar de novo `saida/` e as referências dos testes. Teste: ponta da travessa a `tr_folga_ponta` e face da ponteira a `folga_p` da boca real
- [x] (2026-12-07) F4.12 Calço da folga de dilatação (peça nova, não existe no `gerar.py`): lâmina passa-não-passa com espessura `g.folga_p`, para ajustar os parafusos de pressão deixando a distância certa entre cada ponteira e a boca do perfil U. Vale só para montagem em temperatura amena, como diz a lista. Teste próprio: estanque, espessura igual a `g.folga_p`
- [ ] F4.13 (opcional, só se a ponteira de teste sair com o fundo caído ou o pino ceder) Chanfro de 45° nos cantos do teto do bolso da ponteira, para encurtar a ponte impressa sobre a cavidade (de `t + 2*folga` para cerca da metade) sem usar suporte; o bolso cresce a altura do chanfro para a tira continuar entrando `ponteira.bolso`. Antes: imprimir a ponteira atual sem suporte e forçar o pino com a tira colada; se o pino ceder, tentar primeiro aumentar `ponteira.fundo`, que não muda o desenho. Antes do código, decidir e registrar em `docs/DECISOES.md`: a peça deixa de ser igual ao `ponteira.stl` do Blender, então ou o `gerar.py` muda junto (referência congelada, só a pedido do usuário) ou o chanfro vira opção da aplicação web, desligada no teste de equivalência. Teste próprio: estanque, nenhuma face de teto horizontal mais larga que a ponte prevista, profundidade útil do bolso igual a `ponteira.bolso`

Pronto quando: todas as peças do gerador de referência saem da aplicação web com as mesmas medidas.

## Fase 5 — Exportação

- [x] (2026-12-07) F5.1 Verificação de mesa da impressora por peça
- [x] (2026-12-07) F5.2 Zip com STL (gravador próprio, sem fflate: D57)
- [x] (2026-12-07) F5.3 Lista de compra e corte em Markdown, igual à `lista_pecas.md`

Pronto quando: o zip de uma janela é equivalente à pasta `saida/<nome>/` do Python.

## Fase 6 — Acabamento

- [x] (2026-12-07) F6.1 Avisos de vento, ancoragem e peso visíveis na tela
- [x] (2026-12-07) F6.2 Uso em celular
- [x] (2026-12-07) F6.3 Funcionamento offline
- [x] (2026-12-07) F6.4 Link compartilhável (config no fragmento da URL, sem o nome do projeto: D62)

## Fase 7 — Motorização e automação

Escopo e arquitetura na D63. Dois motores (recolher e inclinar), 12 V, ESP32 com ESPHome, sem nuvem. Peças novas só na aplicação web (o `gerar.py` segue congelado). Nada aqui foi testado em bancada: cada tarefa registra em `PENDENCIAS.md` o que só o protótipo confirma.

- [x] (2026-12-07) F7.1 Dimensionamento na aplicação: torque, voltas e tempo do carretel de elevação a partir de `g.forca_puxar`; torque de inclinação; seção opcional `motor` na configuração; números e avisos no resumo
- [x] (2026-12-07) F7.2 Escolha dos motores e do acionamento com folha de dados conferida (`docs/MOTORIZACAO.md`): motorredutores, ponte H com limite de corrente, fonte, fusível, bitola
- [ ] F7.3 Carretel de elevação (uma canaleta por cordão) e suporte do motor de elevação na ponta da travessa
- [ ] F7.4 Acoplamento do eixo de inclinação, suporte do motor e came dos fins de curso
- [ ] F7.5 Fins de curso da elevação (em cima por chave, embaixo por contagem) e suportes
- [ ] F7.6 Esquema de ligação e lista de compra da motorização (entra na lista de peças do zip)
- [ ] F7.7 Firmware ESPHome em `automacao/`: duas cortinas (elevação e inclinação), botões físicos, limite de tempo e de corrente, segredos fora do repositório, configuração validada por teste
- [ ] F7.8 Vento: anemômetro, recolhimento automático no próprio ESP32 (sem depender de rede) e bloqueio de descida
- [ ] F7.9 Roteiro de comissionamento e ensaio (medir a puxada, ajustar limite de corrente, conferir fins de curso)

## Depois (não planejado em detalhe)

- Exportação 3MF com todas as peças (depende de P2).
- Motorização: guincho interno com rosca sem-fim, ESP32, fins de curso, sensor de vento.
