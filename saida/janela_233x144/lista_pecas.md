# Persiana `janela_233x144`

Vao: 2330 x 1440 x 160 mm (largura x altura x profundidade), lamina inteira com 3 cabo(s) guia

## Resumo

- Laminas: 20, tiras de forro de 100 x 8 mm cortadas com 2249 mm
- Estacoes por lamina: 5 (cordoes de espacamento e de elevacao), 3 delas com cabo guia; apoios contra o vento a cada 576 mm
- Passo entre laminas: 66.51 mm
- Inclinacao: de 0 (aberta, horizontal) a 70 graus (fechada, sobreposicao de 27.5 mm)
- Sol direto: totalmente barrado a partir de 42 graus de inclinacao
- Passagem de ar aberta: 56.5 mm livres por passo (85% do passo); ver `preview_corte_aberta.png`
- Guias: perfil U de aluminio 11 x 22 x 1 mm, 4 suportes impressos por lado; pino com 0.50 mm de folga por lado
- Travessa: 11 segmento(s) de 205.5 mm
- Recolhida: pilha de 206 mm; do topo do vao ate a base da pilha 318 mm (22.1% da altura)
- Fresta sob a lamina inferior, baixada e fechada: cerca de 18 mm
- Profundidade ocupada: 120 mm (laminas girando, travessa e orelhas de fixacao)
- Ajuste de largura do vao: de 2321 a 2334 mm, pelos parafusos de pressao
- Dilatacao prevista da lamina: 6.5 mm entre frio e sol pleno; montar em temperatura amena deixando 4.8 mm entre cada ponteira e a boca do perfil U
- Flecha estimada da lamina: 0.7 mm por peso proprio (aberta), 8.2 mm por vento de 300 Pa (fechada); sem fluencia
- Cabo guia com 500 N de tensao: cede cerca de 84 mm no meio da altura com vento de 300 Pa e laminas fechadas; a lamina acompanha
- Carga permanente dos cabos na verga e no peitoril: 1500 N no total
- Peso estimado da cortina: 9.0 kg; puxada para recolher: cerca de 12 kgf direto, 7 kgf com moitao 2:1

## Custo estimado

- Forro de PVC: 1 caixa(s) a R$ 240.00 = R$ 240.00
- Perfil U de aluminio: 1 barra(s) a R$ 54.58 = R$ 54.58
- Filamento: 2.32 kg a R$ 70.00 por kg = R$ 162.25
- **Forro + perfil + filamento: R$ 456.83**
- Fora desta soma: cabos e ancoragens, vareta do eixo, reforco da lamina inferior, cordoes, parafusos, cola, tinta e frete

## Forro de PVC: compra e corte

- Comprar 10 regua(s) de 200 mm x 3000 mm x 8 mm (1 caixa(s) de 10)
- Cortar cada regua em 1 pedaco(s) de 2249 mm; sobra 748 mm por regua
- Cortar cada pedaco no comprimento em 2 tira(s) de 100 mm de largura, tirando o macho e a aba de pregar
- A borda cortada fica aberta: fechar com arremate em U de forro de 8 mm (cerca de 45 m) ou com fita de aluminio
- Rendimento: 2 laminas por regua; sobram 0 laminas de reserva
- Medir a regua comprada: se largura ou espessura da tira forem diferentes de 100 x 8 mm, ajustar `lamina.largura` e `lamina.espessura` e gerar de novo
- Posicao dos passadores em cada tira, medida da ponta esquerda da tira ate a fenda dos cordoes: 118, 533, 1109, 1686, 2131 mm
- Com cada passador colado, abrir os rasgos nas duas cascas do forro usando as placas como gabarito
- Pintura (opcional, so cor clara): 9.0 m2 somando as duas faces

## Filamento

- Pecas: 2.11 kg (casca de 1.2 mm, preenchimento 20%)
- Perda prevista (10%: brim, purga, falhas): 0.21 kg
- **Total estimado: 2.32 kg**
- Estimativa geometrica; o fatiador da o valor exato por peca

## Avisos

- com vento de 300 Pa e laminas fechadas cada cabo cede cerca de 84 mm no meio da altura: recolher a persiana antes de vento forte
- puxada estimada de 12 kgf para recolher a cortina de 9.0 kg: montar um moitao 2:1 nos cordoes de elevacao (ver ferragens) para cair pela metade

## Pecas impressas

| Arquivo | Qtd | Tamanho na mesa (mm) | Massa unitaria (g) | Massa total (g) | Observacao |
|---|---|---|---|---|---|
| `ponteira.stl` | 40 | 102 x 10 x 27 | 5.1 | 206 | boca do bolso na mesa, pino para cima; colar na tira |
| `passador.stl` | 100 | 111 x 10 x 26 | 3.9 | 389 | anel na mesa; enfiar na tira antes das ponteiras e colar em cada estacao |
| `suporte_guia.stl` | 8 | 44 x 47 x 16 | 12.2 | 97 | abraca o perfil U; base na mesa |
| `travessa_1.stl` | 1 | 216 x 120 x 48 | 132.9 | 133 | ponta esquerda, saida dos cordoes; 1 estacao(oes); posicao 1 a partir da esquerda |
| `travessa_2.stl` | 6 | 206 x 93 x 48 | 101.1 | 607 | posicao 2, 4, 5, 7, 8, 10 a partir da esquerda |
| `travessa_3.stl` | 1 | 206 x 120 x 48 | 119.1 | 119 | 1 estacao(oes); posicao 3 a partir da esquerda |
| `travessa_4.stl` | 1 | 206 x 120 x 48 | 119.1 | 119 | 1 estacao(oes); posicao 6 a partir da esquerda |
| `travessa_5.stl` | 1 | 206 x 120 x 48 | 119.1 | 119 | 1 estacao(oes); posicao 9 a partir da esquerda |
| `travessa_6.stl` | 1 | 216 x 120 x 48 | 133.6 | 134 | ponta direita; 1 estacao(oes); posicao 11 a partir da esquerda |
| `emenda_travessa.stl` | 10 | 40 x 60 x 8 | 7.3 | 73 | colar no fundo, por dentro da emenda |
| `tambor.stl` | 6 | 39 x 39 x 18 | 8.7 | 52 | 1 por estacao e 1 de comando |
| `roldana.stl` | 6 | 14 x 14 x 8 | 1.0 | 6 | 1 por estacao e 1 de saida; imprimir deitada |
| `sapata.stl` | 16 | 25 x 25 x 3 | 1.8 | 29 | entre parafuso de pressao e parede |
| `cunho.stl` | 2 | 64 x 20 x 14 | 9.1 | 18 | um para os cordoes de elevacao, um para o de inclinacao |
| `teste_suporte.stl` | 1 | 22 x 47 x 16 | 6.4 | 6 | teste de porca e de encaixe do perfil U |

## Ferragens

- 1 barra(s) de perfil U de aluminio 11 x 22 x 1 mm; cortar 2 pedacos de 1438 mm (guias)
- 8 parafusos autoatarraxantes 3,5 x 9,5 mm cabeca panela (perfil U nos suportes, pelo fundo do canal; furar o perfil com broca de 3,5 mm)
- 16 parafusos sem cabeca (allen) M6 x 16 inox, e 16 porcas M6
- 16 parafusos de 5 mm cabeca panela, comprimento >= 47 mm, com buchas (suportes da guia)
- 22 parafusos de 5 x 50 mm cabeca panela com buchas (orelhas da travessa na verga)
- 2 parafusos autoatarraxantes 4 x 16 mm inox (linguas da travessa; furar as abas do perfil U com 4,5 mm)
- 1 vareta lisa de aluminio de 8 mm com 2249 mm (eixo de inclinacao)
- 6 parafusos autoatarraxantes 3,5 x 9,5 mm (trava dos tambores no eixo)
- 5 parafusos autoatarraxantes 3 x 16 mm e 1 de 3 x 20 mm (eixos das roldanas)
- 1 perfil de reforco de cerca de 0.12 kg/m e 13 mm de altura, com 2215 mm, colado sob a lamina inferior perto da borda interna, fora da linha dos cabos (cantoneira de aluminio: leve e rigida)
- 3 cabo(s) de aco inox de 2 mm com 2140 mm cada
- 9 chumbadores metalicos com olhal M6 (por cabo: 1 na verga, 2 no peitoril). Bucha de plastico nao serve: a carga e permanente e de arrancamento
- 3 esticador(es) gancho-olhal M5, deitado(s) no peitoril: o cabo desce, passa pelo olhal do pe e segue rente ao peitoril ate o esticador, preso ao segundo olhal
- 12 grampos (clips) para cabo de 2 mm e 6 sapatilhas
- 4 parafusos 4 x 30 mm com buchas (2 cunhos)
- Cordao de poliester trancado de 1.5 mm: 22 m (espacamento e comando)
- Cordao de poliester trancado de 3 mm: 24 m (elevacao); 5 arruelas para os nos sob a lamina inferior
- Moitao 2:1: 2 roldanas pequenas de varal com olhal e 1 mosquetao; juntar os cordoes de elevacao numa argola e puxar por um cordao unico que passa pela roldana presa na argola
- Cola: cianoacrilato ou epoxi para ponteiras, passadores e emendas; cianoacrilato para travar os cordoes nas fendas
