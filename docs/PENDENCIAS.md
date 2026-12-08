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

### P17 — Estações intermediárias sem cabo guia (proposta do usuário, 2026-12-06)
- **Motivo:** o usuário não quer cabo à vista no vão aberto nem furar verga e peitoril. Proposta: deixar o vento por conta das guias em U e pôr estações no meio (passador + cordões de espaçamento e de elevação) sem cabo guia, só para a lâmina não embarrigar com o próprio peso.
- **O que os números da aplicação dizem** (janela 233x144, 300 Pa, 500 N por cabo; simulado no build em 2026-12-06):

  | Cabos | Estações | Apoio a cada | Flecha por peso (aberta) | Flecha por vento (fechada) | Cabo cede |
  |---|---|---|---|---|---|
  | 0 | 2 | 2264 mm | 107,7 mm | 1944,6 mm | — |
  | 1 | 3 | 1132 mm | 7,1 mm | 121,3 mm | 168 mm |
  | 2 | 4 | 769 mm | 2,3 mm | 25,8 mm | 112 mm |
  | 3 | 5 | 576 mm | 0,7 mm | 8,2 mm | 84 mm |

- **Peso próprio:** a proposta vale. Quem sustenta a lâmina é a estação, não o cabo; a flecha por peso depende só do número de estações.
- **Vento só com guia em U:** não segura com as lâminas fechadas. A estimativa de 1,9 m significa que a lâmina não resiste; conta grosseira (não validada): com uns 110 mm de flecha o pino sai do perfil U, o que a estimativa linear põe perto de 17 Pa (vento de uns 20 km/h). Abertas ou recolhidas, o vento pega a lâmina de quina e a guia basta. Dividir o vão em dois não resolve (flecha cai 16 vezes, ainda cerca de 120 mm).
- **Caminhos:** (1) estações sem cabo mais regra de uso "com vento, abrir ou recolher" (aceita o risco de rajada com a persiana fechada); (2) estações sem cabo mais lâmina reforçada (barra ou tubo de alumínio nos alvéolos; recalcular peso e flecha); (3) um cabo guia no centro mais estações extras sem cabo.
- **O que muda:** hoje estações intermediárias = número de cabos. Precisa de campo novo (estações intermediárias sem cabo) no gerar.py e na aplicação; avisos de vento e de peso passam a depender de coisas diferentes; listas e referências dos testes regeradas. O gerar.py é referência congelada: só com pedido explícito do usuário. **Aguardando decisão do usuário** (caminho e autorização).
- Descartado na conversa, com motivo: cordão de elevação ou de espaçamento no papel de cabo guia (presos só em cima, tensão de 9 a 18 N contra 500 N do cabo; ancorá-los e esticá-los impede recolher e inclinar).

### P18 — Âncora do cabo guia colada no peitoril, sem furar (proposta do usuário, 2026-12-06)
- **Proposta:** em vez de dois chumbadores no peitoril por cabo, uma peça impressa colada, já com o apoio do cabo.
- **Pontos a resolver antes de adotar:**
  - Carga permanente de 500 N por cabo para cima, mais o vento. Cola em tração e descascamento sob carga contínua, sol e água é o ponto fraco. Ordem de grandeza genérica (não é de ficha técnica): adesivo flexível de construção em 0,05 a 0,1 MPa sob carga permanente pede 50 a 100 cm² de base por cabo. Epóxi permite menos área, mas depende do substrato (tinta e pedra polida soltam antes da cola).
  - Peça única com desvio e esticador: as forças horizontais se fecham dentro dela e a cola vê só os 500 N para cima; o cabo deve sair pelo centro da base, para não fazer alavanca.
  - Plástico sob carga contínua cede: PETG ou ASA (PLA não), camadas orientadas para a carga não separá-las, cabo preso em metal (olhal com porca e arruela embutida).
- **Variante recomendada:** barra chata ou cantoneira de alumínio colada ao longo do peitoril, de guia a guia, com os cabos enganchados nela. Área de cola perto de 450 cm² (2264 x 20 mm); com 3 cabos (1500 N) a tensão na cola fica perto de 0,03 MPa. As pontas podem travar nos suportes das guias.
- **Ensaio antes de confiar:** colar, curar pelo tempo do fabricante e carregar com 2 vezes a tensão por alguns dias. Nada validado em bancada.
- **O que muda:** peça ou barra nova no gerar.py (peças, ferragens, texto de instalação) e depois na aplicação. Referência congelada: só com pedido explícito do usuário. **Aguardando decisão do usuário** (peça por cabo ou barra; adesivo).

### P19 — Travessa com malha aberta em algumas configurações (defeito do gerar.py, 2026-12-07) — RESOLVIDA em 2026-12-07 (F4.11b, D54)
- Ao gerar a referência de peças (D44), o `construir(g)` do gerar.py deixou um segmento de travessa com 3 arestas abertas em 5 das 19 configurações: `travessa_3` (cordões de 2,2 e 4 mm com cabo de 3,5 mm; e perfil U de 16 x 30), `travessa_5` (cordões de 1 e 2 mm com cabo de 1,2 mm), `travessa_1` (sem cabo) e `travessa_6` (peça de até 380 mm). Nas duas janelas de referência não acontece. Rodando o gerar.py nessas configurações, o `exportar` contaria a peça como falha de malha.
- Causa não investigada. Suspeita: booleana do Blender com faces coplanares ou quase tangentes num dos cortes da travessa. Investigar na F4.6, com a peça portada para o Manifold ao lado.
- Efeito na aplicação web: nenhum até a F4.6. Lá, essas 5 peças não servem de referência de medida (o teste exige malha fechada no Blender antes de comparar); as outras variações e os STL de `saida/` servem.
- O gerar.py não foi alterado (referência congelada; mudar só a pedido do usuário).
- F4.6b (2026-12-07): portada para o Manifold, a travessa fecha nesses 5 casos e difere em volume da peça aberta do Blender em menos de 1e-3 relativo. O defeito é do lado do Blender; a causa lá continua sem investigar. Na aplicação apareceu outro artefato, de outra natureza (aba de área zero nas pontas), resolvido na extração da malha (D48).
- F4.7 (2026-12-07): medido caso a caso (D49). Nos 5 segmentos a peça da aplicação e a do Blender diferem em 7e-8 a 1,4e-7 de volume e menos de 4e-8 de área: o defeito do Blender é de costura, sem área, e a forma está certa. Passaram a valer como referência de medida. Continua em aberto só para o gerar.py: nessas configurações o `exportar` dele contaria a peça como falha de malha; causa não investigada.
- F4.11b (2026-12-07): com a correção da boca do perfil U o defeito apareceu na `travessa_3` da janela real. Causa sondada dentro do Blender, booleana por booleana: a exata descarta um triângulo quase degenerado (área de cerca de 1e-6 mm²) na face de baixo da calha, logo depois do furo do cordão de elevação. O `gerar.py` passou a fechar furos de malha com área menor que 0,001 mm² (`fechar_costuras`, D54). Nenhuma peça das 19 variações chega aberta. Não investigado: por que a booleana do Blender descarta o triângulo.

### P20 — Gabarito de corte do forro: medidas estimadas, sem teste físico (F4.8, 2026-12-07)
- Estimativas da D50 que só a bancada confirma: largura da fenda de 0,8 mm (lâmina de estilete de 0,5 mm; fenda impressa costuma sair mais estreita que o desenho), placa de 6 mm como guia da lâmina, batente 0,5 mm mais curto que o forro, comprimento de 150 mm, apara padrão de 15 mm.
- A aplicação não sabe onde ficam as nervuras do forro: se uma linha de corte cair sobre nervura, o estilete não passa. Hoje é aviso na página; o usuário confere no forro e ajusta a apara ou `lamina.largura`.
- A soma da apara com as tiras não é conferida contra a largura real da régua (a largura nominal de 200 mm não inclui macho nem aba, e o perfil real não está na configuração).
- Para fechar: imprimir o gabarito, cortar uma régua (riscar, virar, riscar), medir as tiras. Se a lâmina não entrar ou folgar, a largura da fenda vira campo ou muda a constante.

### P21 — Gabarito de passo dos cordões: medidas estimadas, sem teste físico (F4.9, 2026-12-07)
- Estimativas da D51: pente de 5 mm de espessura, lombada de 8 mm, dentes entrando `passador.orelha` + 4 mm, folga do assento igual a `folgas.encaixe`. Decididas sem consulta ao usuário (ele pediu para seguir sem perguntas); rever se ele preferir outra forma.
- O pente não tem batente ao longo da lâmina: depende de o montador encostá-lo ao lado da fenda do cordão sem cobri-la.
- Não se sabe se o anel do passador aguenta o pente encaixado enquanto a cola do cordão cura, nem se a folga do assento deixa a lâmina cair de lado.
- Para fechar: imprimir dois pentes e montar três ou quatro lâminas; medir o passo real e a soma.

### P22 — Gabarito de posição dos passadores: medidas estimadas, sem teste físico (F4.10, 2026-12-07)
- Estimativas da D52: base de 3 mm, paredes de 4 mm, abas de 16 mm com oblongo de 4,5 x 10,5 mm, folga dos bolsos e das guias igual a `folgas.encaixe`. Decididas sem consulta ao usuário (ele pediu para seguir sem perguntas); rever se ele preferir outra forma.
- O berço segura o passador só pelas orelhas (`passador.orelha`, 3,5 a 12 mm; a parede pega 1 mm a menos). Não se sabe se isso basta para o esquadro com a orelha no mínimo.
- O berço não impede passador ao contrário (placas dos rasgos para o lado do batente): depende do lembrete.
- A altura do apoio do batente supõe a tira centrada na luva do passador; com a tira encostada embaixo a diferença é `folgas.encaixe`.
- A posição de cada berço depende de quem mede na tábua; a aplicação só dá as cotas.
- Para fechar: imprimir dois batentes e os berços de uma janela, montar na tábua, colar uma tira e conferir as posições contra as estações da travessa.

### P23 — Guia de furação do perfil U: medidas estimadas, sem teste físico (F4.11, 2026-12-07)
- Estimativas da D53: placa de 8 mm, paredes de 4 mm, furo-guia de 3,3 mm para broca de 3 mm, folga da sela igual a `folgas.encaixe`. Decididas sem consulta ao usuário (ele pediu para seguir sem perguntas); rever se ele preferir outra forma.
- Furo pequeno impresso costuma sair menor que o desenhado: pode ser preciso passar a broca de 3 mm à mão antes do primeiro uso. Não se sabe quantos furos o plástico aguenta antes de alargar.
- A posição do furo das abas supõe a travessa montada a `tr_folga_ponta` (0,5 mm) da boca do perfil; ver P24.
- A posição ao longo da guia do furo do fundo depende do risco feito pelo montador; a aplicação só dá as cotas.
- Para fechar: imprimir as duas, furar um retalho de perfil e conferir com paquímetro o centro do furo do fundo e as duas cotas do furo das abas.

### P24 — `gerar.py`: boca do perfil U calculada sem a parede do fundo (achado na F4.11, 2026-12-07) — RESOLVIDA em 2026-12-07 (F4.11b, D54)
- `g.x0` é a face das costas do perfil U (`afast + g_fundo`) e o perfil é desenhado de `x0` a `x0 + u_alt` (`perfil_u(g.u_larg, g.u_alt, g.u_par, g.u_par)`, e a montagem). Mas a face da ponteira (`g.xe = x0 + canal + folga_p`) e a ponta da travessa (`g.xtr0 = x0 + canal + tr_folga_ponta`) tomam a boca em `x0 + canal`, com `canal = u_alt - u_par`. A boca real fica `u_par` mais para dentro do vão.
- Efeito na janela padrão (`u_par` = 1): a ponta da travessa (33,5) passa 0,5 mm da boca do perfil (34), em cada lado; a calha da travessa é mais larga que o perfil, então ela bateria nas abas. Com `perfil_parede` de 1,5 mm, 1 mm por lado; no máximo aceito (3 mm), 2,5 mm. A distância da ponteira à boca fica `folga_p - u_par` (3,8 mm em vez de 4,8), e no calor sobra 0,5 mm em vez de 1,5.
- Não conferido no Blender (sem medir interseção na `montagem.blend`); a conclusão vem da leitura do código e dos números de `g`. A aplicação web repete o `gerar.py` de propósito, então tem o mesmo comportamento.
- Na prática o afastamento das guias é ajustável (sapatas e parafusos de pressão), então o montador pode absorver 1 mm; mas a folga de dilatação declarada na lista não é a real.
- Decisão do usuário: corrigir no `gerar.py` (referência congelada: `Lp`, `Lt`, `xe`, `xtr0` e tudo que sai deles mudam, e as referências dos testes têm de ser geradas de novo) ou aceitar e documentar. Afeta a F4.12 (calço da folga de dilatação): o calço com espessura `g.folga_p` deixaria a ponteira a `folga_p` da boca real, e o `gerar.py` conta com `folga_p - u_par`.
- Resolvida (2026-12-07): o usuário mandou corrigir o `gerar.py`. Boca em `g.boca = x0 + u_alt`; folgas conferidas em teste no cálculo e na montagem. Os números acima são os de antes da correção.

### P25 — Calço da folga de dilatação: medidas estimadas, sem teste físico (F4.12, 2026-12-07)
- Estimativas da D55: dentes de 5 mm, cabo de 40 mm, 0,5 mm de folga de cada lado do pino na fenda. Decididas sem consulta ao usuário (ele pediu para seguir sem perguntas); rever se ele preferir outra forma.
- A espessura impressa sai em múltiplos da altura de camada: com camada de 0,2 mm, um calço de 4,76 mm sai com 4,8 mm. O lembrete manda conferir com paquímetro.
- A folga certa vale na temperatura média; a aplicação não sabe a temperatura do dia da montagem.
- Não se sabe se há acesso para enfiar o calço com a lâmina montada em todas as inclinações; pensado para a lâmina aberta, entrando por cima.
- Para fechar: imprimir dois, medir a espessura, montar uma lâmina e ajustar os parafusos de pressão com eles.

### P26 — Zip de todas as peças: clique e arquivo baixado não conferidos (F5.2, 2026-12-07)
- O gravador de zip e o coletor têm teste, e um zip de teste abre no Python e no Info-ZIP. O caminho dentro da página (clicar em "Baixar tudo (zip)", progresso, download) não foi exercitado: o teste no navegador não baixa arquivo.
- Conferir (usuário): clicar no botão com a janela padrão; o zip `janela_233x144.zip` abre no Explorador do Windows, tem `stl/` com 15 arquivos e `gabaritos/` com 7; um STL de cada pasta abre no fatiador. Desde a F5.3 o zip também traz `lista_pecas.md` na raiz: abre como texto, com a seção dos gabaritos no fim.
- Conferir também: mudar um campo do formulário durante a geração cancela o pacote com aviso.

### P27 — Lista do zip cita imagem e passo que só existem no `gerar.py` (F5.3, 2026-12-07)
- `lista_pecas.md` do zip é o texto do `gerar.py` (D58): manda ver `preview_corte_aberta.png`, que o zip não traz, e "gerar de novo" ao mudar a régua. Sem acento.
- Decidir (usuário): manter igual ao `gerar.py`, ou a aplicação ganhar uma lista própria com acentos e sem essas referências.

### P28 — Celular de verdade não testado (F6.2, 2026-12-07)
- A F6.2 foi medida no painel do navegador do computador, com a tela emulada a 375 x 812. Não testado: aparelho real, Safari do iPhone e Chrome do Android, teclado virtual sobre os campos, rotação, girar o 3D com o dedo (e rolar a página ao lado dele), tempo de gerar as peças e de montar o zip, download do zip no celular.
- Conferir (usuário), depois de publicar (F0.6): abrir o endereço do GitHub Pages no celular e passar por esses pontos.

### P29 — Offline: o que só o endereço publicado e outros navegadores confirmam (F6.3, 2026-12-07)
- Conferido só no Chromium do painel, em `localhost:4173`, na raiz. Não conferido: a troca de versão de verdade (publicar um build novo com abas da versão antiga abertas e ver a nova assumir depois de fechá-las); o GitHub Pages em subpasta (`usuario.github.io/persiana-3d/`: escopo, caminhos relativos, redirecionamento de `/persiana-3d` para `/persiana-3d/`); Firefox e Safari; celular.
- O desligamento de emergência está escrito e testado fora do navegador (D66). Não conferido: em navegador real, no Pages, pelo botão "Run workflow" com a entrada ligada, nem a volta ao service worker normal depois. Ensaiar uma vez depois de publicar, antes de precisar.
- A página não avisa que já funciona sem internet nem que há versão nova esperando.
- Conferir (usuário), depois de publicar (F0.6): abrir o endereço, recarregar uma vez, pôr o aparelho em modo avião e recarregar; a página deve abrir e gerar peça.

### P30 — Link compartilhável: o que só o uso de verdade confirma (F6.4, 2026-12-07)
- O botão "Copiar link" foi conferido com a área de transferência trocada por uma de teste. Não conferido: a cópia de verdade (permissão do navegador, Firefox, Safari, celular).
- Não conferido: o link depois de passar por aplicativo de mensagem ou e-mail. O formato usa `;` e `=` no fragmento; se algum programa cortar o link no `;` ou trocar por `%3B`, a página recusa ("incompleto ou foi alterado") em vez de abrir pela metade. Se acontecer na prática, trocar o separador pede versão 2 do formato.
- Não conferido no GitHub Pages em subpasta (o link sai de `location.href`, então deve acompanhar o endereço).
- Quem abre um link e muda uma medida substitui o projeto que tinha guardado no navegador, com aviso na linha de estado mas sem confirmação. Se incomodar, a saída é perguntar antes ou guardar o anterior.
- Troca de versão do formato invalida os links antigos (D62). Não há leitura de versões anteriores.
- Conferir (usuário), depois de publicar: mudar largura e altura, clicar em "Copiar link", colar numa conversa, abrir pelo celular e ver as mesmas medidas com o nome `projeto_compartilhado`.

### P31 — Motorização: contas sem medida (F7.1, 2026-12-07)
- A puxada de recolher (`g.forca_puxar`) é estimativa com rendimento suposto de roldana impressa. Medir com balança de mão no protótipo, puxando todos os cordões de elevação juntos até a pilha fechar; pôr o valor medido no lugar da estimativa antes de comprar motor.
- O torque de inclinação parte de um desequilíbrio suposto (centro de massa a 10% da largura da tira) e 50% de atrito. Medir no eixo dos tambores com dinamômetro ou braço e peso.
- Cordão em várias camadas na canaleta: o raio efetivo real depende de como o cordão assenta; canaletas que empilham diferente fazem um lado da cortina subir mais que o outro. Conferir no protótipo; se acontecer, canaleta mais larga com uma camada só (carretel mais comprido) ou guia do cordão na entrada.
- Padrões da seção `motor` são provisórios (não são de motor escolhido): F7.2.
- A margem de 1,5 é escolha de projeto. Torque nominal de anúncio costuma ser otimista e cai com tensão baixa na ponta do cabo.

### P32 — Motores escolhidos sem folha de dados de fabricante (F7.2, 2026-12-07)
- Torque nominal e de travamento, corrente de travamento, forma e comprimento do eixo, furação e massa dos dois motores: conferir na peça comprada. As tabelas publicadas se contradizem.
- Torque que cada motor faz no limite de corrente escolhido (2 A e 1 A): não há curva publicada. Medir na bancada; o de recolher não pode passar de 70 kgf·cm (limite anunciado da caixa) nem do que a travessa aguenta.
- Autotravamento da rosca sem fim: só afirmação de vendedor. Ensaiar com a cortina pendurada e sem energia.
- Sem grau de proteção contra água em nenhum dos dois: precisam de caixa.
- Decidido pelo usuário: cordão único com motor na lateral do vão (D68). Em aberto por causa disso: caixa do motor exposta à chuva; cordão único e argola como ponto único de falha (se romper, a cortina inteira cai); entrada do cordão num carretel de 70 mm de largura (o cordão precisa se distribuir: distância à roldana ou guia); altura exata da caixa para a argola não chegar à roldana nem ao carretel.
- Projeto guardado no navegador antes da D67/D68 mantém os valores antigos da seção `motor` (são tratados como escolha do usuário): quem abriu a página nesse intervalo vê "não serve" até corrigir os campos à mão. Só afetou a máquina de desenvolvimento (aplicação não publicada); lá os campos foram corrigidos pela sessão.

### P33 — Riscos levantados ao escrever o roteiro de comissionamento (F7.9, 2026-12-07)
Do rascunho de `docs/COMISSIONAMENTO.md` (agente). Cada um pede decisão em tarefa da fase 7; nenhum está resolvido.
- **Fim de curso de cima só pelo firmware.** Se o firmware travar com o motor subindo, só o limite de corrente fica entre o motor e a travessa. Avaliar na F7.5/F7.6 a chave de cima cortando o motor por hardware (em série com o motor, com diodo em paralelo para permitir descer).
- **Obstáculo na descida não aparece na corrente.** A cortina desce por peso; pousando em algo, o motor segue soltando cordão, que sai da canaleta, e depois a cortina cai o que sobrou. A D63 não prevê detecção de cordão frouxo (F7.5).
- **Um limite de corrente único** tem de passar do pico do fim da subida; embaixo, com a cortina leve, sobra quase toda a força contra um obstáculo. Pode pedir limite no firmware que varia com a altura (F7.7).
- **Força que o rasgo do forro aguenta não foi medida**: sem ela, o ensaio de obstáculo só diz "não estalou".
- **Contagem perdida em queda de energia.** Desenrolar até o fim inverte o enrolamento e "descer" passa a subir sem fim de curso. Precisa de referência na chave de cima ao religar e de voltas de reserva no carretel (F7.5, F7.7).
- **Autotravamento sob vibração do vento**: só ensaio longo diz.
- **Recolher com as lâminas fechadas**: o `LEIA-ME.md` manda levantar com as lâminas abertas; o firmware precisa garantir a ordem (F7.7).
- **A página não tem campo para a puxada medida** (P31): hoje a conversão é à mão.
- **Critérios do roteiro são provisórios, sem medida nem norma**: 30% de puxada a mais, 5 mm de desnível, pico até 70% do limite, tempo até 30% acima, queda de tensão de 5%, 2 voltas de reserva, 20 ciclos, fusível a 1,25 vez.
- O roteiro foi escrito antes da D67: os campos `A DEFINIR NA F7.2` ainda não foram preenchidos com os valores de `docs/MOTORIZACAO.md`.

### P34 — Acoplamento e came: o que só a impressão e a bancada confirmam (D69, 2026-12-07)
- Folga de 0,3 mm nos furos e encaixe do D no eixo real do motor; porca M4 no rasgo de 7,4 x 3,6 mm e a ponte do rasgo de baixo; teto em cone do furo do motor.
- Se os parafusos seguram a vareta lisa de alumínio com 1 N·m sem escorregar (provável: limar um plano na vareta sob cada parafuso). Parafuso sem cabeça M4 x 8.
- Resistência entre camadas (5 MPa é regra prática) e desgaste do D com as reversões.
- Curso de 3 mm e pista de 6 mm contra a microchave que for comprada; quanto o motor passa do ponto depois de a chave abrir (contra os 30° de topo).
- Com vareta de 12 mm o ressalto chega a 17,35 mm de raio e sobra 0,65 mm no vão da travessa.
- Motor, came e suporte das chaves ainda não têm lugar desenhado na travessa (F7.4).

### P35 — Firmware não validado (D70, 2026-12-07)
- `esphome config automacao/persiana.yaml` nunca rodou. Instalar o ESPHome (pacote Python, traz muitas dependências) é decisão a registrar; alternativa: o usuário roda na máquina dele ou no complemento do Home Assistant.
- Itens marcados `# CONFERIR` no arquivo (13 marcas com os `A DEFINIR`): atualização cifrada sem chave própria, classes das cortinas, endereço I2C vindo de substituição, substituições valendo dentro do pacote, versão mínima.
- **Os bloqueios (vento, falha, sem referência) dependem de um comportamento do componente `feedback` lido no código do ramo de desenvolvimento**, que não está na documentação: sensor de obstáculo já ligado recusa o comando. Se a versão instalada for diferente, os bloqueios não recusam. Primeiro ponto a exercitar na bancada.
- Comando recusado com a cortina andando no sentido oposto não a para.
- Sem os dois INA219 ligados nenhum motor anda: não dá para testar por partes.
- Chaves normalmente fechadas cobrem fio rompido, não fio em curto com o terra.
- Não há detecção de motor ligado sem corrente (fio solto) nem de cordão frouxo na descida (P33).
- Limiares de vento e fator do anemômetro sem conta nem folha de dados (F7.8).
- `automacao/LEIA-ME.md` e `docs/COMISSIONAMENTO.md` foram escritos antes da D67/D68: citam valores provisórios em alguns pontos.
