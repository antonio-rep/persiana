# Persiana externa paramétrica (lâminas inteiras de forro de PVC)

Gera, a partir das medidas do vão, os STL das peças de união e a lista de compra e corte de uma persiana externa que sobe, desce e inclina. Cada lâmina é uma tira de forro de PVC que atravessa o vão inteiro. As guias laterais são perfil U de alumínio do varejo. Cabos de aço tensionados seguram as lâminas contra o vento no meio do vão. A impressora faz ponteiras, passadores, suportes, travessa e miudezas.

## Uso

1. Copie `config.json` (um arquivo por janela) e ajuste `nome` e `vao`.
2. Rode:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --factory-startup --python-exit-code 1 --python "C:\Users\pcname\persiana-3d\gerar.py" -- "C:\Users\pcname\persiana-3d\config.json"
```

3. Resultado em `saida/<nome>/`:
   - `stl/` — uma peça por arquivo, já na orientação de impressão
   - `lista_pecas.md` — resumo, custo, compra e corte do forro, filamento, peças, ferragens e avisos
   - `montagem.blend` — montagem animada: quadro 1 fechada, 41 aberta, 161 recolhida
   - `preview_*.png` — as mesmas posições, dois detalhes da travessa e dois cortes do perfil

Medidas em milímetros. O script recusa valores fora dos limites e avisa quando lâmina ou cabo cedem demais. Cada geração apaga os STL e previews anteriores da mesma pasta.

## Limites deste projeto

**Vento.** O cabo guia segura a lâmina, mas cede no meio da altura. A lista traz a flecha estimada para `vento.pressao_pa`. Com vento forte previsto, recolha a persiana: lâmina baixada e fechada em temporal pode rasgar os rasgos do forro.

**Ancoragem dos cabos.** Cada cabo puxa a verga para baixo e o peitoril para cima com `cabo.tensao_n`, o tempo todo. Use chumbador metálico com olhal em concreto ou alvenaria maciça. Bucha de plástico, reboco, bloco vazado e o perfil da esquadria não servem.

**Peso para recolher.** A cortina inteira sobe de uma vez. A lista traz a puxada estimada; acima de 6 kgf ela pede um moitão 2:1 nos cordões de elevação.

**Não validado em bancada.** Geometria conferida (malhas estanques, peças cabem na mesa, animação sem cruzamentos visíveis). Percurso dos cordões, atrito das roldanas e folga dos rasgos ainda dependem de teste físico.

## Antes de comprar e imprimir tudo

1. Compre uma régua de forro e meça largura útil e espessura reais. Ajuste `lamina.largura` e `lamina.espessura` e gere de novo.
2. Meça o perfil U com paquímetro (largura, altura e parede) e ajuste `guia.perfil_*`. O pino da ponteira deve ter de 0,3 a 0,6 mm de folga por lado no canal.
3. Imprima uma `ponteira.stl`, um `passador.stl`, uma `roldana.stl` e o `teste_suporte.stl`. Confira: a tira entra no bolso da ponteira e no passador, o pino corre no perfil U, a porca entra no rebaixo, o perfil U entra no suporte. Se algo ficar apertado ou frouxo, ajuste `folgas.encaixe`.
4. Monte duas lâminas com um cabo e um trecho de travessa antes de imprimir as cem peças pequenas.

## Como funciona

- **Lâminas**: tiras de forro de PVC com o comprimento do vão. Cada ponta recebe uma ponteira colada: luva que fecha os alvéolos, com um pino redondo no eixo.
- **Guias**: perfil U de alumínio com a boca para o centro do vão. O pino corre dentro dele: a lâmina sobe, desce e gira, mas a ponta não balança. Suportes impressos abraçam o perfil e levam parafusos de pressão (porca embutida e sapata, ajustam a folga contra a parede) e furos oblongos para os parafusos de parede.
- **Dilatação**: o PVC cresce com o calor. O pino tem folga axial dentro do perfil U; a lista informa quanto deixar entre a ponteira e a boca do perfil na montagem.
- **Estações**: pontos ao longo da lâmina onde ela é sustentada. Há uma perto de cada ponta e uma em cada cabo. Em cada estação um passador é colado na tira: anel com uma orelha por borda e duas placas com rasgos.
- **Cordões de espaçamento**: dois por estação, um em cada orelha do passador, presos nas fendas e travados com cianoacrilato. Definem o passo e a inclinação. No topo passam pelos olhais do espalhador da travessa e entram pelas janelas das paredes até o tambor: o externo chega por baixo, o interno por cima.
- **Tambores e eixo**: um tambor por estação no mesmo eixo. Girar o eixo sobe uma borda e desce a outra, inclinando todas as lâminas. Um tambor extra, de comando, tem um cordão cujas duas pontas saem pela parede interna da travessa: puxar uma fecha, puxar a outra abre.
- **Cabos guia**: cabo de aço inox do chumbador da verga ao do peitoril, atravessando a travessa e os rasgos de todas as lâminas. O rasgo de cima e o de baixo ficam defasados, de modo que o cabo encosta nas duas faces tanto com a lâmina aberta quanto fechada; em ângulos intermediários sobra alguns milímetros de folga. O esticador fica deitado no peitoril, para não bloquear a lâmina inferior.
- **Cordões de elevação**: um por estação. Passam pelos rasgos de todas as lâminas, com nó e arruela sob a inferior. Na travessa cada um vira numa roldana e segue pelo corredor interno até a roldana de saída, na ponta esquerda, de onde todos descem juntos rente ao batente, pelo lado de dentro da guia. Levante com as lâminas abertas (horizontais).
- **Travessa**: calha em segmentos colados com emendas internas. Cada segmento tem duas orelhas parafusadas na verga. As línguas das pontas entram nos perfis U.
- **Reforço da lâmina inferior**: cantoneira de alumínio colada sob ela, perto da borda interna e fora da linha dos cabos. Mantém a lâmina reta entre os cordões de elevação.

## Parâmetros que mais mudam o resultado

| Campo | Efeito |
|---|---|
| `vao.cabos` | Mais cabos: lâmina cede menos com vento e peso; mais ancoragens, passadores e furos no forro |
| `cabo.tensao_n` | Mais tensão: cabo cede menos; mais carga permanente na verga e no peitoril |
| `lamina.largura`, `lamina.espessura` | Medidas reais da tira de forro; definem ponteira, passador, passo e profundidade ocupada |
| `lamina.angulo_fechada_graus`, `sobreposicao_min` | Definem o passo e o quanto fecha; sobreposição maior barra o sol com menos inclinação |
| `lamina.dilatacao_mm_m_c`, `variacao_temperatura_c` | Definem a folga axial do pino e a largura dos rasgos |
| `lamina.regua_*`, `reguas_por_caixa`, `preco_caixa` | Medidas e preço do forro, usados na lista de compra e no custo |
| `lamina.casca_mm`, `massa_kg_m2`, `modulo_elasticidade_mpa` | Base das estimativas de flecha e peso |
| `ponteira.pino_*` | Diâmetro deve casar com o canal do perfil U; comprimento cobre a dilatação |
| `guia.perfil_*`, `barra_comprimento`, `preco_barra` | Medidas e preço do perfil U comprado |
| `guia.suporte_*`, `fixacao.*` | Suporte de parede do perfil U e faixa de ajuste de largura |
| `barra_inferior.lastro_*` | Peso por metro e altura do reforço da lâmina inferior |
| `impressora.comprimento_max_peca` | Comprimento máximo de cada segmento da travessa |
| `material.preco_kg`, `impressora.casca_mm`, `preenchimento_percentual`, `perda_percentual` | Base da estimativa de filamento e custo |
