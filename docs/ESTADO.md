# Estado

Atualizado em: 2026-12-07

## Onde estamos

- **Gerador Python/Blender:** funcionando na versão barra inteira + cabos. Duas configs geram com 0 falhas de malha. Não validado em bancada.
- **Aplicação web:** projeto criado em `web/` (Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2, Node 24.23.0). Manifold 3.5.5 em Web Worker gera a ponteira (igual à referência), o Three.js 0.187.0 mostra em 3D a página exporta STL binário e o build sai com CSP restritiva. Fase 1 iniciada: tipo `Config`, `LIMITES`, validação e `calcular()` inteiro portados (159 campos de `g`, 22 erros, 7 avisos, iguais ao Python; listas de peças do Blender reproduzidas linha a linha, menos filamento e tabela de peças); a página já envia a configuração e o worker valida, calcula e gera a ponteira.
- **Fase atual:** 4 (peças reais), iniciada sem o protótipo com autorização do usuário (D43). F4.6 concluída: travessa (um arquivo por grupo de segmentos iguais, `travessa_1` a `travessa_N`) e emenda iguais às do Blender nas 19 configurações e aos STL das duas janelas; o pedido ao worker leva o número do segmento; a caixa de seleção da página acompanha a configuração (15 peças na janela padrão); toda malha é limpa e conferida fechada antes de sair (`malhaParaImprimir`). Todas as peças do gerar.py estão portadas. F4.7 concluída: o conjunto de STL que a aplicação entrega para cada janela de referência é o mesmo de `saida/<nome>/stl/`, arquivo por arquivo (gerado, gravado e relido), e os testes de memória contam objetos vivos do Manifold em toda peça de toda variação (D49). Falta da fase 4: as peças novas, que não existem no gerar.py (F4.8 em diante). F4.5 concluída: suporte da guia e corpo de prova `teste_suporte` iguais aos do Blender nas 19 configurações e aos STL das duas janelas. F4.4 concluída: tambor, roldana, sapata e cunho. F4.3 concluída: passador (com `faixa_rasgo`) igual ao do Blender em 19 configurações e ao `passador.stl` das duas janelas; a página escolhe a peça mostrada e baixada (Ponteira ou Passador) e acusa como erro a recusa dos rasgos do passador. F4.2 concluída: ponteira igual à do Blender em 19 configurações variadas e ao `ponteira.stl` das duas janelas; referência de peças pelo Blender (`web/teste/referencia_pecas.json`, D44) já cobre todas as peças do gerar.py. F4.1 concluída: primitivas do gerar.py sobre o Manifold (`prisma` com referencial, `caixa`, `tronco`, `cilindro`, `torneado`, `oblongo`, `perfilU`, `unir` e `cortar` com lista), iguais às do Blender vértice a vértice. Fase 3 (montagem simplificada) concluída. F3.1 a F3.6 concluídas (critério da fase medido, D42): cordões de elevação e de espaçamento desenhados na montagem e no corte, com legenda de cores; botão Corte mostra a seção vertical pela estação do primeiro cabo guia, acompanhando a pose; botões Fechada, Aberta e Recolhida e cursor animam as lâminas (gira, depois sobe em pilha) sem mexer na câmera; câmera orbital com enquadramento justo, vistas por botão e teclado, aviso sem WebGL; o visor abre na persiana montada (caixas instanciadas, pose fechada, iguais aos objetos de `montagem.blend`) e alterna com a peça isolada. Fase 2 concluída (F2.1 a F2.4). Projeto salvo e aberto em `.json` (o mesmo arquivo serve ao gerar.py) e guardado no `localStorage`, sempre lido como entrada não confiável. Abaixo do visor, painel de resumo e custo em cinco grupos (29 itens), com os números das listas de referência; filamento fica "a calcular" até a fase 4. Formulário com nome e 55 campos em 14 seções, gerado de `LIMITES`; ao digitar, a página valida e calcula, mostra erro junto do campo e lista de erros e avisos com atalho para os campos, e gera a ponteira de novo. Fase 1 concluída (F1.1 a F1.7). Fase 0: F0.1 a F0.5 concluídas; F0.6 aguardando usuário.

## Tarefa em andamento

### F0.6 Publicar no GitHub Pages por Actions — AGUARDANDO USUÁRIO (iniciada em 2026-12-06)
Critério de pronto: push em `main` dispara o workflow, que instala, testa, constrói e publica `web/dist`; site abre no endereço do GitHub Pages em subpasta, peça aparece, download funciona, console sem erro nem violação de CSP.
Arquivos: `.github/workflows/publicar.yml`, `docs/*`
- [x] decisão de hospedagem: GitHub Pages (usuário, 2026-12-06; D26)
- [x] levantar SHA das ações oficiais (última versão de cada)
- [x] escrever o workflow (permissões mínimas, ações por SHA, sem cache)
- [x] simular localmente os passos do job (`npm ci`, assinaturas, auditoria, testes, build) a partir de instalação limpa
- [x] commit local
- [ ] USUÁRIO: `git push -u origin main` (P1)
- [ ] USUÁRIO: no GitHub, Settings > Pages > Source = "GitHub Actions"
- [ ] conferir a execução do workflow e o site publicado (em subpasta)
- [ ] marcar F0.6 em `PLANO.md`, registrar em `DECISOES.md`, commit

### F4.8 Gabarito de corte do forro — EM ANDAMENTO (iniciada em 2026-12-07)
Peça nova, sem referência no gerar.py. Critério de pronto: decisões de desenho registradas (D50); peça gerada pelo worker, estanque, cabe na mesa, distância batente-fenda igual a `lamina.largura`, nenhum objeto vivo; gabaritos separados das peças de referência nos testes; aparece na página; conferido no build com CSP.
Arquivos: `web/src/geometria/gabarito-corte.ts` e teste, `protocolo.ts`, `pecas.ts`, `segmentos.ts`, `web/src/interface/escolha-de-peca.ts`, `docs/*`
- [x] levantar: o que o gerar.py e a lista de peças dizem do corte (`g.tiras = regua_larg // c`; lista manda tirar macho e aba; config extra é ignorada pelo gerar.py)
- [x] USUÁRIO: decisões de desenho (2026-12-07): duas fendas (apara + largura), riscar e virar, nervura por aviso no texto
- [x] D50 registrada; tarefa dividida em três ciclos
- [x] F4.8a (1853 testes): seção opcional `gabaritos` na configuração (`apara_forro`, padrão 15): tipo, `LIMITES_DA_APLICACAO`, validação com padrão, salvar e abrir, formulário e rótulos; conferir que o gerar.py aceita o arquivo salvo; commit
- [x] F4.8b (1899 testes): `gabaritoDeCorte` sobre o Manifold, com teste próprio (estanque, cabe na mesa, distâncias batente-fenda, nenhum objeto vivo); commit
- [ ] F4.8c: lista de gabaritos à parte, protocolo, worker, página e aviso de nervura; build e navegador; `PLANO.md`; commit

<!-- Modelo para usar ao iniciar um ciclo:

## Tarefa em andamento

### F0.1 <título> — EM ANDAMENTO (iniciada em AAAA-MM-DD)
Critério de pronto: <o que precisa ser verdade>
Arquivos: <quais serão tocados>
- [ ] passo 1
- [ ] passo 2
-->

## Próximo passo

F4.8 em `docs/PLANO.md`: gabarito de corte do forro, primeira peça que não existe no `gerar.py`. Não há STL do Blender para comparar: antes do código, levar ao usuário e registrar em `docs/DECISOES.md` as escolhas que o plano lista (corte das duas cascas do forro oco, linha de corte sobre nervura, segunda tira, sequência de três cortes por régua) e o que muda na estrutura: peça nova entra em `PECAS`, em `construirPeca`, em `ROTULO_DA_PECA` e em `pecasDaConfiguracao` (D48), mas `saida.test.ts` e `segmentos.test.ts` exigem hoje que a lista da aplicação seja igual à do gerar.py; decidir como separar as peças de referência das peças só da aplicação (por exemplo uma lista à parte de gabaritos) antes de mexer. Teste próprio de cada peça nova: estanque (`malhaParaImprimir` já recusa malha aberta), cabe na mesa, medida funcional conferida, nenhum objeto vivo (`contarVivos`, `web/teste/vivos.ts`). Testes de memória (D49): usar `contarVivos` em peça nova; os de heap que ficaram (primitivas, ponteira, travessa) são rede de segurança. Suíte: 1842 testes em 15 s. Não conferido até aqui em nenhuma peça: botão Baixar STL com as peças novas (não baixei arquivo na máquina; o caminho gerar, gravar e reler é coberto por `saida.test.ts`), fatiador (P11), toque, Firefox e Safari. Continuam esperando decisão do usuário, sem bloquear: estações intermediárias sem cabo guia (P17) e âncora do cabo colada no peitoril (P18). Rever junto: câmera entra na peça no zoom mais próximo; `touch-action` do visor em tela estreita (D37).

F0.6 continua esperando o usuário: `git push -u origin main` e, no GitHub, Settings > Pages > Source = "GitHub Actions".

Do usuário: abrir em um fatiador os STL baixados da página, a começar pelo Teste do suporte, que é o primeiro a imprimir (P11).

## Bloqueios

- F0.6: envio ao GitHub (P1) e ligar Pages com fonte "GitHub Actions". Ambos do usuário.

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
| 2026-12-06 | F1.1 tipos e limites | 130 testes; `LIMITES` idêntica à do gerar.py (teste lê o Python); compilador exige limite para cada campo (D28) |
| 2026-12-06 | F1.2 validação da config | 211 testes; referências aceitas; todos os extremos dos 55 campos conferidos; entradas hostis recusadas sem efeito colateral (D29) |
| 2026-12-06 | F1.3 `calcular()` parte 1 | 294 testes; 53 campos de `g` iguais ao Python em 70 casos gerados pelo próprio `calcular()` fora do Blender; ponteira da página usa medidas calculadas (D30) |
| 2026-12-06 | F1.4 `calcular()` parte 2 | 313 testes; guia, suporte, fixação, travessa: 111 campos iguais ao Python em 86 casos; 12 erros e 1 aviso cobertos (D30) |
| 2026-12-06 | F1.5 `calcular()` parte 3 | 383 testes; largura, estações, altura, suportes, segmentos: 142 campos iguais ao Python em 101 casos; 21 erros com código, 2 deles sem config válida que os alcance (testados direto); `fixo` e `divisaoInteira` iguais ao Python (D30) |
| 2026-12-06 | F1.6 `calcular()` parte 4 | 431 testes; recolhida, forro, flechas, cabo, puxada, profundidade: 159 de 159 campos iguais ao Python em 115 casos; 22 erros e 7 avisos com código, avisos conferidos em ordem e número a número; formato `:g` igual ao Python; página do build segue gerando a ponteira (D30) |
| 2026-12-06 | F1.7 equivalência com as listas do Blender | 500 testes; `lista_pecas.md` das duas configs reproduzido linha a linha a partir do `g` da aplicação (texto exato; filamento e tabela de peças ficam para a fase 4); texto dos avisos igual ao Python nos casos de referência (D31). Fase 1 concluída |
| 2026-12-06 | F2.1 formulário | 538 testes; formulário com nome e 55 campos em 14 seções gerado de `LIMITES` e `ROTULOS` (o compilador exige rótulo para cada campo); leitura de número com vírgula ou ponto; conferido no build com CSP: editar gera peça nova, valor inválido vira mensagem, nenhum HTML vindo do usuário (D32, P13) |
| 2026-12-06 | F2.2 erros e avisos ao vivo | 552 testes; validação e cálculo na página a cada mudança; erro junto do campo com `aria-invalid`, contagem no título da seção, lista de erros e avisos com atalho para os campos; mapa código -> campos exigido pelo compilador e conferido contra os casos dirigidos; conferido no build com CSP (D33, P14) |
| 2026-12-06 | P14 mensagens com rótulos e vírgula | 729 testes; núcleo devolve código, números crus e mensagem; a interface monta o texto de 22 erros e 7 avisos com os termos do formulário e vírgula; mesmos números do Python em todos os casos de referência; conferido no build com CSP (D34) |
| 2026-12-06 | F2.3 painel de resumo e custo | 794 testes; 29 itens em 5 grupos montados de `g`, cada um com os mesmos números da linha correspondente dos dois `lista_pecas.md`; conferido no build com CSP: atualiza ao digitar, some com erro de validação ou de cálculo, tela estreita sem rolagem horizontal, console limpo (D35, P13) |
| 2026-12-06 | F2.4 salvar e abrir projeto | 860 testes; arquivo `.json` igual ao do gerar.py mais `esquema` (aberto pelo `carregar_config` e `calcular` do Python fora do Blender); abrir confere tamanho, UTF-8, JSON e validação, tudo ou nada; `localStorage` lido pelo mesmo caminho; conferido no build com CSP: salvar, abrir, 6 recusas sem mudar o formulário, conteúdo guardado adulterado, armazenamento cheio (D36, P13). Fase 2 concluída |
| 2026-12-06 | F3.1 câmera orbital | 935 testes; contas de câmera fora do DOM (enquadramento justo pelos 8 cantos, vistas, giro, limites); cena mantém direção e zoom ao trocar a peça; botões de vista e teclado; aviso sem WebGL com o resto da página funcionando; conferido no build com CSP (D37, P13) |
| 2026-12-06 | F3.2 montagem em caixas | 999 testes; `caixasDaMontagem(g, pose)` igual aos objetos de `montagem.blend` nas duas janelas e nas três poses (referência exportada do Blender sem alterar `saida/`); um `InstancedMesh` para a persiana inteira; botões Montagem/Peça; visor vazio com texto quando há erro; conferido no build com CSP (D38, P13) |
| 2026-12-06 | F3.3 animação das lâminas | 1037 testes; `poseEm(g, t)` igual às chaves de animação de todas as lâminas do `montagem.blend` nas duas janelas (inclusive a chave do encosto na pilha); lâminas não se cruzam em nenhum instante; volume fixo de enquadramento; conferido no build com CSP: recolher leva 4 s e para sozinho, cursor e novo botão interrompem, câmera fica onde o usuário deixou, pose mantida ao mudar campo, controle some com erro e no modo Peça, tela estreita sem rolagem horizontal (D39, P13, P15) |
| 2026-12-06 | F3.4 corte transversal | 1055 testes; `corteDaMontagem` corta as caixas da montagem por um plano X (retângulo girado, área e lados conferidos); nas duas janelas e nas três poses o corte tem uma tira e um passador por lâmina, um cabo e a travessa; volume fixo; modo Corte no visor com contorno, cada modo com a sua vista de câmera; conferido no build com CSP: corte acompanha cursor e animação, some com erro, zoom do corte não vaza para a montagem (D40, P13, P16) |
| 2026-12-06 | F3.5 cordões e legenda | 1104 testes; cordão de elevação por estação (encurta exatamente da subida ao recolher), descida junto ao batente, dois cordões de espaçamento por estação de fenda em fenda até o olhal da travessa, tudo conferido contra `g` nas duas janelas e em cinco poses; corte projeta os cordões da estação cortada; legenda com nome de cada cor ("Cabo guia (fixo)"); testes contra o Blender intactos; conferido no build com CSP (D41, P16 fechada) |
| 2026-12-07 | F3.6 medir atualização da montagem | 1107 testes; maior montagem aceita pelos limites: 254 lâminas, 8210 caixas (teto da cena: 50 000); contas de uma mudança de campo em 14 ms e de um quadro em 2 ms (Node); no build, pior caso: 9 a 31 ms de script e 2 a 6 ms de desenho por pose, sem tarefa longa ao mudar campo; janela de referência: cerca de 1 ms e 2 ms. Quadros por segundo não medidos (painel do navegador em segundo plano) (D42) |
| 2026-12-07 | F4.1 primitivas sobre Manifold | 1184 testes; 32 casos construídos pelo Blender com as funções do próprio gerar.py (sem alterá-lo): volume, área, caixa envolvente e vértices iguais, inclusive cilindro inclinado e empates de eixo (`Vector.orthogonal()` portado); contorno horário, que se cruza ou com ponto repetido tratado ou recusado; booleana com lista; memória do WASM estável em 400 peças e em 5000 falhas; ponteira do build segue igual (D43) |
| 2026-12-07 | F4.2 ponteira | 1207 testes; achado: as duas configs de referência têm as mesmas medidas de ponteira, então a segunda janela não provava nada; criada referência de peças pelo Blender (19 configurações, 278 peças, `construir(g)` do próprio gerar.py, sem alterá-lo); ponteira igual em todas: volume e área com erro relativo abaixo de 1e-4, caixa envolvente a menos de 0,0002 mm, malha fechada; e igual ao `ponteira.stl` das duas janelas; defeito do gerar.py anotado: travessa com arestas abertas em 5 variações (P19) (D44) |
| 2026-12-07 | F4.3 passador | 1318 testes; passador igual ao do Blender nas 19 variações (volume e área com erro relativo abaixo de 1e-4, caixa a menos de 0,0002 mm, malha fechada) e ao `passador.stl` das duas janelas; `faixa_rasgo` igual ao Python; a recusa "lâmina estreita demais para os rasgos" é atingível (5088 de 105 840 configurações aceitas pelo cálculo numa varredura) e virou erro no diagnóstico da página, com duas recusas confirmadas pelo gerar.py na referência; posição de impressão no caminho comum; caixa de seleção de peça; conferido no build com CSP: passador 3,06 cm³, 184 triângulos, console limpo (D45) |
| 2026-12-07 | F4.4 tambor, roldana, sapata, cunho | 1439 testes; as quatro peças iguais às do Blender nas 19 variações (tambor: 8 formas; sapata: 2; roldana e cunho: 1, não dependem da configuração) e aos STL das duas janelas (volume e área a menos de 0,02, caixa a menos de 0,00005 mm); volumes de roldana, sapata e cunho conferidos também por conta à mão com medidas fora do padrão; gênero: tambor 3, roldana 1, sapata 0, cunho 2; no build com CSP as seis peças saem pela caixa de seleção (tambor 10,53 cm³, 1488 triângulos, 34 ms), console limpo (D46) |
| 2026-12-07 | F4.5 suporte da guia | 1504 testes; suporte e `teste_suporte` iguais aos do Blender nas 19 variações e aos STL das duas janelas (volume e área a menos de 0,02, caixa a menos de 0,00005 mm); gênero 5 (dois furos de pressão, dois oblongos, furo do perfil) e 2 no corpo de prova, que tem metade exata do volume; no build com CSP: suporte 10,69 cm³, 1240 triângulos, 22 ms; console limpo; a suíte passou de 7 s para 29 s (teste de memória por peça em `pecas.test.ts`) (D47) |
