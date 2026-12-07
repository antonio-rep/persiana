# Persiana `janela_exemplo`

Vao: 1200 x 1000 x 120 mm (largura x altura x profundidade), lamina inteira com 1 cabo(s) guia

## Resumo

- Laminas: 13, tiras de forro de 100 x 8 mm cortadas com 1122 mm
- Estacoes por lamina: 3 (cordoes de espacamento e de elevacao), 1 delas com cabo guia; apoios contra o vento a cada 566 mm
- Passo entre laminas: 68.64 mm
- Inclinacao: de 0 (aberta, horizontal) a 70 graus (fechada, sobreposicao de 25.3 mm)
- Sol direto: totalmente barrado a partir de 43 graus de inclinacao
- Passagem de ar aberta: 58.6 mm livres por passo (85% do passo); ver `preview_corte_aberta.png`
- Guias: perfil U de aluminio 11 x 22 x 1 mm, 3 suportes impressos por lado; pino com 0.50 mm de folga por lado
- Travessa: 5 segmento(s) de 226.2 mm
- Recolhida: pilha de 134 mm; do topo do vao ate a base da pilha 246 mm (24.6% da altura)
- Fresta sob a lamina inferior, baixada e fechada: cerca de 18 mm
- Profundidade ocupada: 120 mm (laminas girando, travessa e orelhas de fixacao)
- Ajuste de largura do vao: de 1191 a 1210 mm, pelos parafusos de pressao
- Dilatacao prevista da lamina: 3.4 mm entre frio e sol pleno; montar em temperatura amena deixando 3.2 mm entre cada ponteira e a boca do perfil U
- Flecha estimada da lamina: 0.3 mm por peso proprio (aberta), 7.8 mm por vento de 300 Pa (fechada); sem fluencia
- Cabo guia com 500 N de tensao: cede cerca de 40 mm no meio da altura com vento de 300 Pa e laminas fechadas; a lamina acompanha
- Carga permanente dos cabos na verga e no peitoril: 500 N no total
- Peso estimado da cortina: 3.2 kg; puxada para recolher: cerca de 4 kgf direto, 2 kgf com moitao 2:1

## Custo estimado

- Forro de PVC: 1 caixa(s) a R$ 240.00 = R$ 240.00
- Perfil U de aluminio: 1 barra(s) a R$ 54.58 = R$ 54.58
- Filamento: 1.21 kg a R$ 70.00 por kg = R$ 84.98
- **Forro + perfil + filamento: R$ 379.56**
- Fora desta soma: cabos e ancoragens, vareta do eixo, reforco da lamina inferior, cordoes, parafusos, cola, tinta e frete

## Forro de PVC: compra e corte

- Comprar 4 regua(s) de 200 mm x 3000 mm x 8 mm (1 caixa(s) de 10)
- Cortar cada regua em 2 pedaco(s) de 1122 mm; sobra 750 mm por regua
- Cortar cada pedaco no comprimento em 2 tira(s) de 100 mm de largura, tirando o macho e a aba de pregar
- A borda cortada fica aberta: fechar com arremate em U de forro de 8 mm (cerca de 15 m) ou com fita de aluminio
- Rendimento: 4 laminas por regua; sobram 3 laminas de reserva
- Medir a regua comprada: se largura ou espessura da tira forem diferentes de 100 x 8 mm, ajustar `lamina.largura` e `lamina.espessura` e gerar de novo
- Posicao dos passadores em cada tira, medida da ponta esquerda da tira ate a fenda dos cordoes: 118, 548, 1004 mm
- Com cada passador colado, abrir os rasgos nas duas cascas do forro usando as placas como gabarito
- Pintura (opcional, so cor clara): 2.9 m2 somando as duas faces

## Filamento

- Pecas: 1.10 kg (casca de 1.2 mm, preenchimento 20%)
- Perda prevista (10%: brim, purga, falhas): 0.11 kg
- **Total estimado: 1.21 kg**
- Estimativa geometrica; o fatiador da o valor exato por peca

## Avisos

- com vento de 300 Pa e laminas fechadas cada cabo cede cerca de 40 mm no meio da altura: recolher a persiana antes de vento forte

## Pecas impressas

| Arquivo | Qtd | Tamanho na mesa (mm) | Massa unitaria (g) | Massa total (g) | Observacao |
|---|---|---|---|---|---|
| `ponteira.stl` | 26 | 102 x 10 x 27 | 5.1 | 134 | boca do bolso na mesa, pino para cima; colar na tira |
| `passador.stl` | 39 | 111 x 10 x 23 | 3.8 | 147 | anel na mesa; enfiar na tira antes das ponteiras e colar em cada estacao |
| `suporte_guia.stl` | 6 | 44 x 47 x 16 | 12.2 | 73 | abraca o perfil U; base na mesa |
| `travessa_1.stl` | 1 | 236 x 120 x 48 | 142.6 | 143 | ponta esquerda, saida dos cordoes; 1 estacao(oes); posicao 1 a partir da esquerda |
| `travessa_2.stl` | 2 | 226 x 93 x 48 | 110.7 | 221 | posicao 2, 4 a partir da esquerda |
| `travessa_3.stl` | 1 | 226 x 120 x 48 | 128.8 | 129 | 1 estacao(oes); posicao 3 a partir da esquerda |
| `travessa_4.stl` | 1 | 236 x 120 x 48 | 143.3 | 143 | ponta direita; 1 estacao(oes); posicao 5 a partir da esquerda |
| `emenda_travessa.stl` | 4 | 40 x 60 x 8 | 7.3 | 29 | colar no fundo, por dentro da emenda |
| `tambor.stl` | 4 | 39 x 39 x 18 | 8.7 | 35 | 1 por estacao e 1 de comando |
| `roldana.stl` | 4 | 14 x 14 x 8 | 1.0 | 4 | 1 por estacao e 1 de saida; imprimir deitada |
| `sapata.stl` | 12 | 25 x 25 x 3 | 1.8 | 22 | entre parafuso de pressao e parede |
| `cunho.stl` | 2 | 64 x 20 x 14 | 9.1 | 18 | um para os cordoes de elevacao, um para o de inclinacao |
| `teste_suporte.stl` | 1 | 22 x 47 x 16 | 6.4 | 6 | teste de porca e de encaixe do perfil U |

## Ferragens

- 1 barra(s) de perfil U de aluminio 11 x 22 x 1 mm; cortar 2 pedacos de 998 mm (guias)
- 6 parafusos autoatarraxantes 3,5 x 9,5 mm cabeca panela (perfil U nos suportes, pelo fundo do canal; furar o perfil com broca de 3,5 mm)
- 12 parafusos sem cabeca (allen) M6 x 16 inox, e 12 porcas M6
- 12 parafusos de 5 mm cabeca panela, comprimento >= 47 mm, com buchas (suportes da guia)
- 10 parafusos de 5 x 50 mm cabeca panela com buchas (orelhas da travessa na verga)
- 2 parafusos autoatarraxantes 4 x 16 mm inox (linguas da travessa; furar as abas do perfil U com 4,5 mm)
- 1 vareta lisa de aluminio de 8 mm com 1119 mm (eixo de inclinacao)
- 4 parafusos autoatarraxantes 3,5 x 9,5 mm (trava dos tambores no eixo)
- 3 parafusos autoatarraxantes 3 x 16 mm e 1 de 3 x 20 mm (eixos das roldanas)
- 1 perfil de reforco de cerca de 0.12 kg/m e 13 mm de altura, com 1088 mm, colado sob a lamina inferior perto da borda interna, fora da linha dos cabos (cantoneira de aluminio: leve e rigida)
- 1 cabo(s) de aco inox de 2 mm com 1700 mm cada
- 3 chumbadores metalicos com olhal M6 (por cabo: 1 na verga, 2 no peitoril). Bucha de plastico nao serve: a carga e permanente e de arrancamento
- 1 esticador(es) gancho-olhal M5, deitado(s) no peitoril: o cabo desce, passa pelo olhal do pe e segue rente ao peitoril ate o esticador, preso ao segundo olhal
- 4 grampos (clips) para cabo de 2 mm e 2 sapatilhas
- 4 parafusos 4 x 30 mm com buchas (2 cunhos)
- Cordao de poliester trancado de 1.5 mm: 11 m (espacamento e comando)
- Cordao de poliester trancado de 3 mm: 10 m (elevacao); 3 arruelas para os nos sob a lamina inferior
- Cola: cianoacrilato ou epoxi para ponteiras, passadores e emendas; cianoacrilato para travar os cordoes nas fendas
