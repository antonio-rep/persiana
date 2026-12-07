# Decisões

Uma entrada por decisão. Não apagar: decisão revista ganha entrada nova que cita a antiga.

## Produto

### D1 — Lâmina de forro de PVC (2026-12)
- **Escolha:** tiras de 100 x 8 mm cortadas de régua de forro de 200 mm x 3 m.
- **Motivo:** menor custo por área sombreada entre os materiais pesquisados; caixa de 10 réguas por R$ 189–290.
- **Descartado:** barra chata de alumínio 34 x 1 mm (flexível demais), palheta VZ006 (~R$ 975), VZ047 (~R$ 1.400, fixa), lâmina de persiana vertical de PVC (UV incerto), bambu (não é mais barato, ruim ao tempo), lambris (fechado e pesado).
- **Não confirmado:** medidas reais da tira; medir uma régua antes de comprar tudo.

### D2 — Guia lateral em perfil U de alumínio (2026-12)
- **Escolha:** PU1122 (Bogoni), 11 x 22 x 1 mm, R$ 54,58 por barra de 6 m. Canal interno ~9 x 21 mm, casa com pino de 8 mm.
- **Motivo:** substitui guias impressas; contínuo, não deforma ao sol.
- **Descartado:** PU1422 (canal de 12 mm, pino folgado), PU1313 (canal raso), guia impressa (0,84 kg de filamento).
- **Atenção:** anúncio diz parede 0,90 e desenho 1,00 mm; medir ao receber.

### D3 — Lâmina inteira com cabos guia, sem montantes (2026-12)
- **Escolha:** uma lâmina de 2251 mm por fileira, 3 cabos de aço inox de 2 mm tensionados a 500 N, 5 estações por lâmina.
- **Motivo:** filamento caiu de 6,64 kg para 2,32 kg; total de R$ 705 para R$ 457; visual sem divisórias.
- **Custo aceito pelo usuário:** cabo cede ~84 mm com 300 Pa e lâmina fechada (recolher antes de temporal); cortina de 9 kg sobe de uma vez (~12 kgf direto, ~7 kgf com moitão 2:1); ancoragem com chumbador metálico.
- **Descartado:** 4 módulos com montante (mais robusto ao vento, mais caro), 3 módulos.

### D4 — Manter 5 estações com cordão (2026-12)
- **Escolha:** cordões de espaçamento e de elevação nas 5 estações.
- **Motivo:** 3 estações dão barriga visível (~13–20 mm com fluência); 4 economizam pouco e exigem separar estação de cabo no gerador.

## Aplicação web

### D5 — Aplicação estática, 100% no cliente (2026-12)
- **Motivo:** sem servidor não há superfície de ataque nem custo; hospedagem gratuita; dados não saem do navegador.
- **Descartado:** servidor rodando Blender (entrada de usuário vira execução remota, lento, custo), add-on do Blender (não compartilhável), OpenSCAD com customizador (sem cálculos nem lista de compra).

### D6 — Núcleo de geometria: Manifold (`manifold-3d`) (2026-12)
- **Motivo:** malha estanque garantida por construção; `manifold.wasm` 543 kB + `manifold.js` 82 kB (versão 3.5.5); tem `extrude` e `revolve`; Apache-2.0.
- **Descartado:** replicad/OpenCascade.js (WASM de 22,9 MB, núcleo LGPL-2.1), JSCAD (booleanas BSP, perde detalhe pequeno), three-bvh-csg (mantenedor reconhece malha aberta), OpenSCAD WASM (GPL, obriga outra linguagem).
- **Cuidados:** importar só o núcleo (o pacote instala 11 dependências usadas pelo exportador 3MF/GLB e pela linha de comando); servir `manifold.js` e `manifold.wasm` da mesma origem e tratar `locateFile`, senão ele busca no unpkg.com; chamar `delete()` em cada sólido; WASM é de thread única.
- **Fontes:** https://npmjs.com/package/manifold-3d · https://github.com/elalish/manifold · https://gh.r-mj.com/flipcomputing/flock/pull/396

### D7 — Visualização: Three.js (2026-12)
- **Motivo:** MIT, zero dependências (0.187.0), exemplos oficiais de integração com Manifold.
- **Descartado:** Babylon.js (mais pesado, voltado a jogos; comparação feita de memória, sem pesquisa).
- **Regra:** exportação sai do Manifold, nunca da cena Three.js.

### D8 — Interface em TypeScript puro, sem framework (2026-12)
- **Motivo:** formulário simples; menos dependências, menos superfície de ataque.
- **Rever se:** a interface crescer além de formulário + painel + 3D.

### D9 — Validação: tabela de limites portada à mão (2026-12)
- **Motivo:** `LIMITES` já existe no Python; zero dependência.
- **Descartado:** Zod, Valibot.

### D10 — Exportação v1: STL binário em zip (2026-12)
- **Escolha:** escritor de STL próprio + fflate (0.8.3, zero dependências).
- **Motivo:** o exportador 3MF do Manifold puxa as 11 dependências.
- **Depois:** 3MF, condicionado a teste nos fatiadores (P2).

### D11 — Ferramentas: Vite, TypeScript, Vitest (2026-12)
- **Versões vistas em 2026-12-06:** Vite 8.4.1, TypeScript 7.0.2, Vitest 5.1.2. Fixar as versões no início da fase 0.

### D12 — Hospedagem: GitHub Pages (2026-12)
- **Motivo:** gratuito, código e site no mesmo lugar, publicação por Actions.
- **Limites oficiais:** 100 GB/mês (flexível), site até 1 GB.
- **Limitação:** não permite cabeçalhos HTTP próprios; CSP só por `<meta>` (não cobre `frame-ancestors`). COOP/COEP não são necessários porque o Manifold WASM é de thread única.
- **Alternativa pronta:** Cloudflare Pages (arquivo `_headers`, uso comercial permitido; grátis: 500 builds/mês, 20.000 arquivos, 25 MiB por arquivo). Migrar é copiar a pasta.
- **Fontes:** https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits · https://github.com/orgs/community/discussions/54257 · https://developers.cloudflare.com/pages/platform/limits/

### D13 — Segurança da aplicação (2026-12)
- Sem backend, sem login, sem coleta, sem script de terceiros nem CDN.
- Três dependências de produção (Manifold, Three.js, fflate), versões fixadas, `npm ci` no build.
- Ações do workflow fixadas por SHA; permissões mínimas.
- Config importada é entrada não confiável: validar antes de calcular.

### D17 — Código da aplicação web em `web/`, neste repositório (2026-12-06)
- **Motivo:** testes de equivalência leem `saida/` e `config*.json` direto; um histórico só.
- **Descartado:** repositório separado.
- **Consequência:** workflow do GitHub Pages constrói a partir de `web/`; `base` do Vite aponta para o nome do repositório.

### D18 — O que entra no repositório de `saida/` (2026-12-06)
- **Entra:** `stl/` e `lista_pecas.md` das duas configs de referência (~1 MB por config). São a base dos testes de equivalência.
- **Fica fora (`.gitignore`):** `montagem.blend` e `preview_*.png` (~10 MB por config, geráveis de novo).

### D19 — Node 24 LTS para desenvolver (2026-12-06)
- **Escolha:** Node 24.23.0, instalado pelo nvm-windows. `web/package.json` exige `>=22.12.0`.
- **Motivo:** Vitest 5.1.2 não roda no Node 20; 24 é LTS com correções de segurança.
- **Descartado:** ficar no Node 20 com Vitest 4.1.12.
- **Efeito colateral:** `nvm use` troca o Node da máquina inteira. Voltar com `nvm use 20.20.2`.

### D20 — Scripts de instalação de dependências desligados (2026-12-06)
- **Escolha:** `web/.npmrc` com `ignore-scripts=true`, `save-exact=true`, `engine-strict=true`.
- **Motivo:** script de instalação é o caminho mais comum de ataque por dependência. Vite 8.4.1, TypeScript 7.0.2 e Vitest 5.1.2 instalaram e rodaram sem eles.

## Processo

### D14 — Rastreabilidade por arquivos no repositório (2026-12)
- **Escolha:** `CLAUDE.md` + `docs/ESTADO.md`, `PLANO.md`, `DECISOES.md`, `PENDENCIAS.md`; estado gravado antes e durante o ciclo, não só no fim.
- **Motivo:** sessão pode acabar por limite de tokens; leitura de duas telas custa menos que redescobrir o projeto.
- **Descartado:** GitHub Issues (exagero para um desenvolvedor), só histórico do git (não diz o que falta), memória de sessão (não versionada).
- **Depois:** ganchos `PreCompact`/`Stop` gravando `git status` e testes, quando o repositório existir.

### D15 — `gerar.py` é referência congelada (2026-12)
- **Motivo:** testes de equivalência da aplicação web comparam contra a saída dele.

### D16 — Commits locais feitos por Claude neste projeto (revista em 2026-12-06)
- **Antes:** regra global, commits só pelo usuário.
- **Agora:** usuário pediu "faça os commits localmente". Neste projeto Claude executa `git add` e `git commit` ao fechar cada tarefa do plano.
- **`git push`:** só quando o usuário pedir na conversa, para `origin` (`git@github.com:antonio-rep/persiana.git`, informado pelo usuário em 2026-12-06). Nunca por iniciativa própria, nunca com `--force`.
- **Continua proibido:** criar pull request, reescrever histórico. Sem atribuição a Claude/Anthropic na mensagem.
- **Formato:** um commit por tarefa, mensagem começando pelo código (`F0.2 ...`). Nunca commitar tarefa com teste falhando.

### D21 — Como o Manifold é carregado (F0.2, 2026-12-06)
- **Carregamento:** `web/src/geometria/manifold.ts`, uma vez por contexto. No navegador o worker importa `manifold-3d/manifold.wasm?url` e passa o endereço por `locateFile`; o Vite emite o arquivo em `assets/` com hash. Em Node (testes) o pacote lê o arquivo ao lado do `manifold.js`.
- **Verificado:** no build, `worker-*.js` e `manifold-*.wasm` são resolvidos em relação ao próprio script (`new URL(..., self.location.href)` e `import.meta.url`), então devem funcionar em subpasta (GitHub Pages; prova real na F0.6). Nenhum endereço externo nos arquivos de `dist/`. Página em `dev` e no build mostra volume 936 mm³; console limpo.
- **Só o worker carrega o Manifold.** A página importa apenas constantes (`manifold-prova.ts`) e o protocolo; o pacote de entrada ficou com 2 kB e o worker com 45 kB + WASM de 543 kB (209 kB com gzip).
- **Memória:** objetos do Manifold exigem `delete()`. Medido: 20 000 sólidos de prova sem `delete()` = ~250 MB; com `delete()` < 1 MB. O teste mede `process.memoryUsage().external`. Regra para o código de peças: todo intermediário liberado em `finally`.
- **Gênero:** `genus()` devolve -1 para cavidade interna fechada (duas superfícies separadas), 1 por furo passante. Serve de conferência das peças na fase 4.
- **Mensagens do worker** são `unknown` até passar pelas funções de `protocolo.ts`, dos dois lados.
- **Sólido de prova** (cubo com cavidade) removido na F0.3: a ponteira real ocupa o lugar dele.
- **Aviso do build, aceito:** `Module "node:module" has been externalized for browser compatibility`. Vem de um ramo do `manifold.js` que só roda em Node (`ENVIRONMENT_IS_NODE`); no navegador não é executado.
- **Sem `@types/node`** (revisto em D22).

### D22 — Tipos do Node só nos testes (F0.3, 2026-12-06)
- **Escolha:** `@types/node` 24.19.4 como dependência de desenvolvimento, visível só em `tsconfig.teste.json` (arquivos `*.test.ts` e `vite.config.ts`). `tsconfig.json` cobre o código da aplicação sem tipos do Node. `npm run tipos` roda os dois.
- **Motivo:** testes de equivalência leem os arquivos de referência em `saida/` com `node:fs`. Código da aplicação roda no navegador; usar `process` ou `fs` nele tem de ser erro de compilação.
- **Verificado:** `process.pid` em arquivo de `src/` falha em `tsc -p tsconfig.json` (TS2591).
- **Armadilha encontrada:** `vite.config.ts` importa `vitest/config`, que traz os tipos do Node. Se entrar no `include` do `tsconfig.json`, os tipos vazam para toda a aplicação. Por isso ele fica no projeto de testes.
- **Descartado:** tipo local por teste (não escala para leitura de arquivos); importar STL com `?inline` do Vite (depende de liberar leitura fora de `web/`).

### D23 — Peças no Manifold e visualização no Three.js (F0.3, 2026-12-06)
- **Equivalência provada na ponteira** (janela 233x144), contra `saida/janela_233x144/stl/ponteira.stl`: volume 4046,81697 mm³ nos dois (diferença de 2e-6 mm³), área 7949,9433 mm² nos dois, mesma caixa envolvente, 0 arestas abertas. Triângulos: 414 no Manifold, 412 no Blender (triangulação diferente, mesma superfície).
- **`torneado`** usa `Manifold.revolve` com 48 lados; primeiro vértice sobre +X, igual ao gerar.py.
- **Memória:** `construir()` + `Escopo` em `primitivas.ts`. Toda primitiva registra o que cria; no fim tudo é liberado menos o resultado, inclusive se a construção lançar. Testes medem a memória do WASM nos dois casos.
- **Peça sai do worker como malha indexada** (`Float32Array` de posições, `Uint32Array` de índices), com os buffers transferidos. A página valida tipo, tamanho (teto de 2 milhões de vértices e 4 milhões de triângulos) e índices antes de desenhar.
- **Three.js 0.187.0** (MIT, sem dependências em produção). Tipos em `@types/three` 0.187.0, só desenvolvimento; traz 6 pacotes de tipos e utilitários que não entram no build.
- **Cena:** Z para cima, `OrbitControls`, desenho só quando algo muda (sem laço contínuo), `flatShading` (a malha não traz normais), `encerrar()` libera GPU e observadores.
- **Estilo em arquivo CSS**, sem `style` em linha: prepara a CSP da F0.5.
- **Tamanho do build:** entrada 556 kB (138 kB com gzip), quase tudo Three.js; worker 48 kB; WASM 543 kB (209 kB com gzip). O Vite avisa do pacote acima de 500 kB. Aceito por enquanto; dividir o carregamento fica para a fase 6 (acabamento), se o tempo de abertura incomodar.
- **Medidas fixas na fase 0:** `PONTEIRA_JANELA_233X144` em `ponteira.ts`. Na fase 1 passam a vir de `calcular()`.
- **Arquivos de teste que usam Node** ficam em `web/teste/`, fora de `src/`.

### D24 — Exportação em STL binário (F0.4, 2026-12-06)
- **Formato igual ao do gerar.py:** cabeçalho de 80 bytes com `persiana-3d` e espaços (nunca começa com `solid`), contagem em uint32, normal + 3 vértices em float32, atributo zerado, tudo little-endian. Peça centrada em X e Y e apoiada em Z = 0 (`pousarNaMesa`, ligado por padrão).
- **Normal calculada dos vértices já arredondados para float32**, para ficar coerente com o que vai no arquivo. Triângulo degenerado recebe normal nula.
- **Provado por teste de ida e volta:** ponteira gravada e lida de volta tem volume, área e caixa da referência e 0 arestas abertas; o fluxo das normais gravadas reproduz o volume (todas para fora).
- **Download 100% local:** `Blob` + endereço `blob:` revogado em seguida; nada sai do navegador. Nome de arquivo passa por `nomeDeArquivo` (sem caminho, sem ponto inicial, sem acento, tamanho limitado).
- **Conferido na página** (`dev` e build): botão entrega `ponteira.stl`, tipo `model/stl`, 20 784 bytes = 84 + 414 x 50.
- **Download sob a CSP:** ver D25 (geração do arquivo conferida; gravação em disco ainda não).
- **Não conferido:** abrir o arquivo em um fatiador. Depende do usuário (ver P11).

### D25 — Content Security Policy em `<meta>` (F0.5, 2026-12-06)
- **Política** (`web/seguranca/csp.ts`): `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'`. Também `<meta name="referrer" content="no-referrer">`.
- **Injetada só no build**, por plugin em `vite.config.ts`, como primeiro elemento do `<head>`. No servidor de desenvolvimento não entra: o Vite injeta estilo em linha e usa WebSocket, e liberar isso enfraqueceria a política. Conferência de CSP é sempre sobre o build.
- **Trava automática:** `csp.test.ts` falha se alguém acrescentar `unsafe-inline`, `unsafe-eval`, curinga, esquema solto (`data:`, `blob:`, `https:`) ou origem externa, ou tirar `default-src 'none'`.
- **Conferido no build (Chromium do painel):** peça aparece, WASM carrega, botão gera `ponteira.stl` (20 784 bytes), zero violações em uso normal.
- **Conferido que bloqueia:** `eval`, `new Function`, script em linha, evento em atributo, estilo em linha, `fetch` externo, `fetch` de `data:`, imagem externa, script externo, worker por `data:`, troca de `<base>`. Cada um gerou o evento de violação da diretiva esperada.
- **Limite 1 — o worker fica fora da política.** Em navegadores atuais o Web Worker dedicado toma a CSP do cabeçalho HTTP do próprio script, não da página. Provado aqui: com uma segunda política sem `'wasm-unsafe-eval'`, a página deixou de compilar WASM e o worker continuou compilando. No GitHub Pages (sem cabeçalhos próprios) o worker roda sem CSP. `worker-src 'self'` ainda garante que só script da mesma origem vira worker. Fechar isso exige hospedagem com cabeçalhos (P12).
- **Limite 2 — `<meta>` ignora `frame-ancestors`, `sandbox` e `report-uri`.** Sem proteção contra a página ser embutida em `<iframe>` de terceiros. Risco baixo hoje (sem login, sem dado do usuário, sem ação que valha clique forjado); também só fecha com cabeçalho (P12).
- **`'wasm-unsafe-eval'` mantido** embora o Chromium não precise dele (WASM só roda no worker): navegador que faça o worker herdar a política da página precisaria. Firefox e Safari não testados (P12).
- **Não conferido:** gravação do arquivo em disco sob a CSP (o clique foi interceptado para não baixar arquivo na máquina do usuário). A política não tem diretiva que governe download por `<a download>`; conferir manualmente junto com P11.
- **Não adotado agora:** Trusted Types (`require-trusted-types-for 'script'`). Exigiria política própria para criar o worker; a aplicação não usa `innerHTML`. Reavaliar na fase 6.
- **Fontes:** https://developer.mozilla.org/docs/Web/HTTP/Headers/Content-Security-Policy/script-src · https://www.w3.org/TR/CSP/latest/ · https://chromium.googlesource.com/chromium/src/+/f7c475b89dc0281b63133497efefa6b6cc007c64 · https://bugzilla.mozilla.org/show_bug.cgi?id=1740263 · https://caniuse.com/mdn-http_headers_content-security-policy_script-src_wasm-unsafe-eval

### D26 — Hospedagem: GitHub Pages, aceitando os limites da CSP em `<meta>` (2026-12-06)
- **Decisão do usuário**, depois de ver os dois limites de D25 (worker fora da política; sem `frame-ancestors`). Recomendação do Claude era Cloudflare Pages; o usuário escolheu GitHub Pages.
- **Risco aceito:** página pode ser embutida em `<iframe>` de terceiros; o worker roda sem CSP. Hoje a aplicação não tem login, dado do usuário nem ação sensível.
- **Rever se** a aplicação passar a guardar dados, aceitar arquivo de terceiros ou carregar configuração por endereço (link compartilhável): aí os dois limites pesam mais.
- **Saída:** trocar para Cloudflare Pages é só acrescentar `web/public/_headers` e ligar o repositório lá; o build é o mesmo.

### D27 — Workflow de publicação (F0.6, 2026-12-06)
- **Arquivo:** `.github/workflows/publicar.yml`. Dispara em push para `main` e manualmente.
- **Permissões:** nenhuma no topo. Job `construir`: `contents: read`. Job `publicar`: `pages: write` e `id-token: write`, sem baixar nem executar código do repositório. `persist-credentials: false` no checkout.
- **Ações fixadas por SHA de commit** (conferidos com `git ls-remote` em 2026-12-06): `actions/checkout` v7.0.1 `3d3c42e5aac5ba805825da76410c181273ba90b1`; `actions/setup-node` v7.2.0 `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`; `actions/upload-pages-artifact` v5.0.0 `fc324d3547104276b827a68afc52ff2a11cc49c9`; `actions/deploy-pages` v5.0.1 `368f82528645a54fb793d4d04e342629a3f51346`.
- **Sem `actions/configure-pages`:** só serviria para descobrir o caminho base, e o build usa caminhos relativos (`base: "./"`). Uma ação e uma permissão a menos.
- **Sem cache de dependências:** instalação sempre limpa com `npm ci`; evita cache envenenado em job que publica. Custo: alguns segundos por execução.
- **Portões antes de publicar:** `npm ci` (com `ignore-scripts`), `npm audit signatures`, `npm audit --omit=dev --audit-level=high`, testes, tipos e build. Falhou um, não publica.
- **Simulado localmente** a partir de `git archive` do último commit, em instalação limpa (Windows): tudo passou; 31 pacotes com atestado verificado.
- **Não verificado até a primeira execução real:** sintaxe do YAML pelo GitHub (não há `actionlint` nem leitor de YAML na máquina), `npm ci` em Linux, e o site em subpasta.

### D28 — Tipo `Config` e tabela `LIMITES` (F1.1, 2026-12-06)
- **Mesmas seções e chaves dos JSON do gerar.py** (em `snake_case`), para um arquivo de configuração servir aos dois programas. 55 campos numéricos em 14 seções, mais `nome`.
- **`LIMITES` em `web/src/nucleo/config.ts`**, com `{ min, max, inteiro? }` por campo. `inteiro` marca `vao.cabos` e `lamina.reguas_por_caixa`, que o `carregar_config` exige inteiros.
- **Completude garantida pelo compilador:** o tipo `TabelaDeLimites` é derivado de `Config`. Provado: tirar um limite dá TS2741; acrescentar limite de campo inexistente dá TS2353.
- **Equivalência garantida por teste:** `config.test.ts` lê o texto do `gerar.py`, extrai `LIMITES` e o laço dos campos inteiros, e compara com a tabela da aplicação. Se o gerar.py mudar um limite, o teste falha.
- **Os dois JSON de referência** têm exatamente as seções e os campos do tipo, todos dentro dos limites.
- **Diferença conhecida para a F1.2:** em Python, `3.0` no JSON é `float` e é recusado em campo inteiro; em JavaScript `3.0` e `3` são o mesmo número. A validação web vai aceitar `3.0`. Sem efeito no cálculo.
- **Ainda fora do tipo:** versão do esquema da configuração (`VERSAO_ESQUEMA` existe em `versao.ts`, mas os JSON do gerar.py não trazem o campo). Decidir na F1.2 como tratar arquivo sem versão.

### D29 — Validação da configuração (F1.2, 2026-12-06)
- **Entrada é `unknown`; saída é uma `Config` nova**, montada só com os campos conhecidos. Nada do objeto recebido é reaproveitado: chave desconhecida, `__proto__` e propriedade herdada não chegam ao cálculo.
- **Todos os erros de uma vez**, não só o primeiro como no Python: a interface precisa mostrar tudo que está errado. Por campo vale a ordem do Python: ausente, não numérico, fora do intervalo, não inteiro.
- **Chaves e seções desconhecidas** são ignoradas (como no Python) e devolvidas em `ignorados`, para a interface avisar de erro de digitação.
- **Versão do esquema:** campo opcional `esquema` na raiz. Ausente = versão 1 (arquivos do gerar.py não trazem o campo). Presente e não suportado = erro. A aplicação grava o campo ao salvar (fase 2).
- **Mais rígido que o Python, de propósito:** `nome` com no máximo 60 caracteres e sem caracteres de controle (vira nome de arquivo); `NaN` e infinito recusados como "não é número"; texto JSON com no máximo 100 000 caracteres antes de `JSON.parse`.
- **Mais frouxo que o Python, inevitável:** `3.0` em campo inteiro é aceito (D28).
- **Mensagens em português com acento**; cada erro leva também um código (`ausente`, `nao_numero`...) para teste e para a interface não depender do texto.
- **Resultado (F1.2 fechada):** `validarConfig` e `lerConfigDeTexto` em `web/src/nucleo/validacao.ts`. Testado: os dois JSON de referência passam e saem iguais; os dois extremos de cada um dos 55 campos são aceitos e um passo fora é recusado; `__proto__` vindo de JSON não polui protótipo; seção com protótipo próprio é recusada; a entrada nunca é alterada.
- **Não feito:** comparar as mensagens com a execução real do `carregar_config` (o gerar.py só roda dentro do Blender). A porta foi conferida regra a regra contra o código-fonte.

### D30 — Porta do `calcular()` e referência vinda do próprio Python (F1.3, 2026-12-06)
- **Referência de cálculo executada, não copiada:** `web/teste/gerar_referencia_calculo.py` extrai do gerar.py o trecho de `def erro` até o fim de `calcular()` (só usa `math`, `json` e `SimpleNamespace`) e roda fora do Blender. Grava `web/teste/referencia_calculo.json`: 70 casos (as 2 configs de referência, 60 variações com semente fixa, 8 dirigidos), cada um com o `g` do Python (inteiro, ou até onde `erro()` parou), a mensagem de erro e os avisos. 32 casos completos, 38 param em erro.
- **Trava contra referência velha:** o JSON guarda o SHA-256 do trecho do gerar.py; o teste refaz o hash sobre o arquivo atual. Se o gerar.py mudar, o teste falha e manda rodar o script.
- **Como rodar:** `python web/teste/gerar_referencia_calculo.py` (Python 3, sem dependências).
- **Estrutura na aplicação:** `web/src/nucleo/calcular.ts` orquestra; cada parte em `web/src/nucleo/calculo/` (`base.ts` = parte 1). Mesmos nomes de campo do `g` do Python.
- **Erros e avisos:** `erro()` vira `ErroDeCalculo` com código, capturada em `calcular()`, que devolve `{ ok: false, erro, avisos }`; para na primeira incoerência, como o Python. `aviso()` vira lista.
- **Equivalência provada na parte 1:** 53 campos de `g` iguais ao Python nos 70 casos (tolerância relativa de 1e-12, só para arredondamento), e o mesmo erro quando o Python para em uma das 3 verificações desta parte. Caso em que o Python para em verificação ainda não portada: a aplicação calcula sem erro e os 53 campos batem com o `g` parcial.
- **`math.radians`** portado como `graus * (Math.PI / 180)`, mesma conta do CPython.
- **Fluxo ligado de ponta a ponta:** a página envia a configuração no pedido; o worker valida (`validarConfig`), calcula e gera a ponteira com `medidasDaPonteira(g)`. Configuração inválida ou incoerente volta como mensagem de erro. `CONFIG_PADRAO` (`config-padrao.ts`) é cópia de `config_janela_233x144.json`, conferida por teste.
- **Divisão do resto, conferida lendo a função inteira:** F1.4 = linhas 207-287, F1.5 = 289-363, F1.6 = 365-421. Cada parte só usa o que as anteriores calculam. Faltam 106 dos 159 campos de `g`.
- **F1.4 fechada (2026-12-06):** partes 2a (`calculo/guia.ts`, linhas 207-249) e 2b (`calculo/travessa.ts`, linhas 251-287). 111 dos 159 campos de `g` iguais ao Python em 86 casos (38 completos); 12 verificações de erro e 1 aviso com código, cada um coberto por pelo menos um caso; avisos comparados em código e ordem; números das mensagens conferidos em 5 casos. Referência ganhou 16 casos dirigidos (limites exatos: aceita no limite, recusa um passo depois).
- **Mensagens da aplicação** trocam ">=" por "pelo menos" e levam acento; o número é o mesmo do Python (`toFixed(1)` no lugar de `:.1f`, `Math.ceil` no lugar de `math.ceil`).
- **F1.5 fechada (2026-12-06):** partes 3a (`calculo/largura.ts`, linhas 289-315), 3b (`calculo/altura.ts`, 317-345) e 3c (`calculo/segmentos.ts`, 347-363). 142 dos 159 campos de `g` iguais ao Python em 101 casos (44 completos), incluindo as listas `est`, `est_local` (pares `[x, tem_cabo]`) e `sup_z`, comparadas item a item. 9 verificações novas com código (21 no total).
- **Duas verificações sem caso de referência:** "vao estreito demais para as estacoes das pontas" e "vao baixo demais para os suportes da guia" não foram alcançadas por nenhuma config válida em 150 000 tentativas com semente (`PROCURADOS` no script; resultado gravado em `erros_nao_atingidos`): uma verificação anterior dispara antes. A primeira exigiria `pd > 107 + folga_p - 0,5`, fora do que os limites permitem; para a segunda não há prova, só a busca. Continuam portadas (se os limites mudarem, a aplicação segue o gerar.py) e são testadas chamando `calcularLargura`/`calcularAltura` com geometria intermediária alterada à mão. O teste falha se a referência passar a alcançá-las ou se a lista de exceções divergir da busca.
- **`calculo/python.ts` (substitui o `toFixed` da F1.4):** operações do Python sem equivalente exato no JavaScript.
  - `fixo(x, casas)` = `"%.Nf"`: o Python arredonda o valor binário exato e, no empate, vai para o par; o `toFixed` vai para o maior (`(0.25).toFixed(1)` = "0.3", Python "0.2"; `(2250.5).toFixed(0)` = "2251", Python "2250"). Feito em inteiros (`BigInt`) a partir da mantissa e do expoente do float, sem conta em ponto flutuante. Descartado: `toFixed` com correção só nos empates detectados por texto (depende de `toFixed(100)` ser exato, o que não vale para todo float); biblioteca de decimais (dependência nova para 30 linhas).
  - `divisaoInteira(a, b)` = `a // b` entre floats, pelo algoritmo do CPython (`float_divmod`, a partir do resto exato). `Math.floor(a / b)` erra quando a divisão arredonda para cima de um inteiro (`7.0 // 0.1` é 69.0; `Math.floor(7 / 0.1)` é 70). Usada em `barras`; a F1.6 usa em `pedacos` e `tiras`.
  - `radianos`, `graus` (`x * (180 / Math.PI)`, como `math.degrees`).
  - Provado por 28 amostras de formato e 16 de divisão geradas pelo Python no mesmo script da referência, mais sinais e valores extremos.
- **`Math.asin`/`Math.sin` não são garantidos bit a bit iguais à libm do CPython**; a comparação de campos usa tolerância relativa de 1e-12, e nenhum caso passou disso.
- **F1.6 fechada (2026-12-06): `calcular()` inteiro portado.** Partes 4a (`calculo/compra.ts`, linhas 365-377) e 4b (`calculo/estimativas.ts`, 379-420). Os 159 campos de `g` iguais ao Python em 115 casos (57 completos); o teste agora exige o mesmo conjunto de chaves nos dois lados. 22 verificações de erro e 7 avisos com código; mensagem do Python sem código correspondente faz o teste falhar.
- **Avisos comparados por código, ordem e números.** Para cada aviso de cada caso, a lista de números do texto da aplicação tem de ser igual à do texto do Python (o texto em si é reescrito com acento e pontuação).
- **`geral(x)` em `calculo/python.ts`** = `format(x, "g")`: 6 algarismos significativos do valor binário exato, empate para o par, sem zeros à direita, notação científica fora de 1e-4..1e6. Mesma aritmética inteira do `fixo`. Descartado: `toPrecision(6)` (erra no empate: `100000.5` dá "100001", Python "100000"; e mantém zeros). Provado por 30 amostras geradas pelo Python, mais extremos (`5e-324`, `Number.MAX_VALUE`).
- **`g.D` no aviso de profundidade:** o Python imprime com `str()`, que distingue `100` de `100.0` no JSON; o JavaScript não distingue (os dois viram `100`). A aplicação imprime `String(D)`: igual ao Python para inteiro e para fracionário; para `100.0` mostra "100" em vez de "100.0". Só texto, mesmo número; aceito.
- **`RENDIMENTO_ROLDANA = 0.88`** copiada em `estimativas.ts`; teste lê o valor no texto do gerar.py e compara.
- **Casos dirigidos passam a ser conferidos contra `LIMITES` no script de referência** (aborta se algum sair do intervalo): um caso com `modulo_elasticidade_mpa = 300` (mínimo 500) tinha entrado na referência e a validação da aplicação o recusou. Variações sorteadas e busca já respeitavam os limites.

### D31 — Equivalência com a lista de peças do Blender (F1.7, 2026-12-06)

- **O que se compara:** `saida/janela_exemplo/lista_pecas.md` e `saida/janela_233x144/lista_pecas.md`, gravados pelo gerar.py dentro do Blender. É prova independente da referência da D30 (lá o `calcular()` roda fora do Blender, pelo script de teste): aqui o número é o que o gerador de fato imprimiu.
- **Como:** o teste remonta, a partir do `g` da aplicação, cada linha que `escrever_lista()` (gerar.py, linhas 919-1041) escreve, com os mesmos formatos (`fixo`, `geral`, `String` para inteiros do JSON), e compara o arquivo inteiro linha a linha, texto exato. Descartado: extrair números soltos do arquivo e comparar com tolerância (não prova ordem, nem formato, nem que nenhuma linha ficou de fora); comparar só campos escolhidos (deixa passar o que ninguém lembrou de escolher).
- **Fora do alcance da fase 1,** porque dependem do volume e da área das peças (fase 4): as três linhas de massa de filamento, a linha de custo do filamento, a soma "Forro + perfil + filamento" e a tabela de peças. Nessas linhas o teste confere o texto fixo e os números que vêm de `g` (preço por kg, casca, preenchimento, perda) e aceita qualquer número no lugar dos que dependem das peças; a tabela só tem o cabeçalho e o formato das linhas conferidos.
- **`ferragens.pressao` e `ferragens.parede`** são `4 * g.n_sup` (gerar.py, linha 806): entram na comparação exata.
- **Onde fica o montador de linhas:** em `web/teste/lista_de_referencia.ts`, só para teste, com o texto sem acento do gerar.py. A lista da aplicação é a F5.3; quando chegar, este arquivo serve de gabarito de formatos e pode ser substituído pelo código da aplicação no mesmo teste.
- **Avisos:** as linhas da seção "Avisos" são o texto do Python; o teste exige a mesma quantidade, a mesma ordem (pelo código) e os mesmos números dos avisos da aplicação.
- **Resultado (2026-12-06):** nas duas configs, as 80 e 82 linhas fora da tabela de peças (13 e 15 linhas de tabela) saem idênticas; 5 delas (filamento) por padrão, as demais por texto exato. Nenhuma diferença encontrada entre o `g` da aplicação e o que o Blender gravou.
- **Fim de linha:** os `lista_pecas.md` estão em CRLF no disco (Python no Windows) e o git pode entregar LF no servidor de integração; `lerListaDeReferencia` normaliza para LF antes de comparar.
- **Texto dos avisos:** o mesmo montador reproduz o texto exato de cada `aviso()`; conferido contra os avisos dos 115 casos da referência de cálculo (todos os casos completos com aviso), além das duas listas.

### D32 — Formulário gerado da tabela de limites (F2.1, 2026-12-06)

- **Fonte única:** o formulário percorre `LIMITES` (seções e campos, na ordem da tabela). Rótulos e unidades ficam em `interface/rotulos.ts`, em tabela com o mesmo tipo mapeado de `TabelaDeLimites`: campo novo em `Config` sem limite ou sem rótulo não compila. Descartado: escrever o formulário à mão em HTML (55 campos para manter em dois lugares; campo esquecido passa despercebido).
- **Campo de texto com `inputmode="decimal"`, não `type="number"`.** O `type="number"` devolve texto vazio para qualquer coisa que o navegador não entenda (não dá para dizer ao usuário o que ele digitou errado), trata vírgula conforme o idioma do navegador e não do documento, e muda o valor com a roda do mouse. A aplicação lê o texto: aceita vírgula ou ponto como separador decimal, só dígitos (sem expoente, sem espaços no meio), no máximo 7 dígitos inteiros e 6 decimais. O que não for número segue como texto para `validarConfig`, que responde `nao_numero`: a validação continua em um lugar só.
- **Valores exibidos com vírgula decimal** (`pt-BR`), sem separador de milhar.
- **Seções em `<details>`** (abre e fecha nativo, sem script), a primeira aberta. Rótulo em `<label for>`, intervalo e unidade ligados por `aria-describedby`.
- **Texto do usuário só entra no DOM por propriedade** (`value`, `textContent`); nenhum `innerHTML`. Sem estilo em linha (CSP `style-src 'self'`).
- **Mudança de campo:** espera 300 ms sem digitação, monta a entrada, valida na página (resposta imediata) e, se válida, pede a peça ao worker, que valida de novo (a página não é fronteira de confiança para o worker). Resposta de pedido antigo é descartada pelo `id`.
- **Teste sem DOM.** Os testes rodam em Node, sem navegador. Tudo que é regra (lista de campos, leitura e escrita de número, montagem da entrada) fica em `interface/modelo-formulario.ts`, sem DOM, com teste. A camada que cria elementos (`interface/formulario.ts`) é fina e é conferida no navegador a cada ciclo. Descartado por ora: `jsdom` ou `happy-dom` (dezenas de pacotes transitivos de desenvolvimento, e simulam o DOM em vez de usar um navegador de verdade); modo navegador do Vitest (exige baixar um navegador pelo Playwright). Rever na fase 6 (P13).
- **Resultado (2026-12-06):** `interface/rotulos.ts`, `interface/modelo-formulario.ts` (38 testes) e `interface/formulario.ts`. Conferido no build com CSP (porta 4173): 56 campos (nome + 55), 14 seções, todo campo com um `<label>`, nenhum atributo `style` criado pela aplicação; trocar o pino para 7,5 gera peça nova (3,97 cm³); texto "abc" na largura e nome com marcação HTML viram mensagem de erro e desligam o botão de STL, sem criar elemento; erro de cálculo (pino 9,5) aparece com a mensagem do núcleo; tela de 375 px sem rolagem horizontal. Servidor de desenvolvimento não conferido neste ciclo.
- **Resposta de erro com `id = -1`** (pedido que o worker não conseguiu ler) é mostrada sempre; as demais só se forem do pedido mais recente.

### D33 — Erros e avisos ao vivo (F2.2, 2026-12-06)

- **`calcular()` roda também na página,** a cada mudança (depois da pausa de 300 ms). É função pura e leva microssegundos; assim erro de cálculo e avisos aparecem sem esperar o worker. O worker continua validando e calculando por conta própria (não confia na página). Se a página já sabe que a configuração é inválida ou incoerente, não pede peça.
- **Um diagnóstico, três saídas** (`interface/diagnostico.ts`, sem DOM): texto por campo (erros de validação), lista de problemas (erros e avisos, cada um com os campos envolvidos) e a `Config` validada quando houver.
- **Erro de validação fica junto do campo,** com texto curto que diz o que fazer ("Digite um número, por exemplo 12,5.", "Fora do intervalo: 200 a 6000 mm."), escrito pela interface a partir do código do erro; o nome técnico (`vao.largura`) não aparece. O campo recebe `aria-invalid="true"` e a mensagem entra no `aria-describedby`. Também entra na lista de problemas, com rótulo e seção, porque a seção pode estar fechada.
- **Seção fechada não abre sozinha** (tiraria o lugar de quem está digitando em outra): o título ganha a contagem em texto ("1 erro", "2 erros"), não só cor.
- **Erro de cálculo e avisos não pertencem a um campo só:** vão para a lista no topo do painel, com um botão por campo envolvido, que abre a seção e põe o foco no campo. Os campos envolvidos em erro de cálculo ganham realce, sem `aria-invalid` (o valor de cada um, sozinho, é válido). O mapa código -> campos (`CAMPOS_DO_ERRO`, `CAMPOS_DO_AVISO`) é `Record` sobre os tipos de código do núcleo: código novo sem entrada não compila. Teste: nos casos dirigidos da referência que terminam em erro, pelo menos um dos campos trocados está entre os envolvidos.
- **Lista de problemas em região `role="status"`** (`aria-live` educado): muda enquanto se digita, não deve interromper o leitor de tela como um `alert`.
- **Mensagens só por `textContent`.** As do núcleo podem conter números da configuração, nunca texto do usuário (o `nome` não entra em mensagem).
- Descartado: validar a cada tecla sem pausa (mensagem pisca no meio da digitação de "0,"); usar a validação nativa do navegador (`setCustomValidity`: balão do navegador, uma mensagem por vez, texto e aparência fora do controle da aplicação).
- **Resultado (2026-12-06):** `interface/diagnostico.ts` (14 testes), `interface/problemas.ts`, `interface/formulario.ts` com `mostrar` e `focar`. Conferido no build com CSP: config padrão mostra os 2 avisos; "abc" na largura, diâmetro do cabo vazio e nome com marcação viram erro junto do campo (`aria-invalid`, mensagem no `aria-describedby`), contagem "1 erro" no título da seção fechada, 3 itens na lista, nenhum elemento criado a partir do texto digitado; botão "Diâmetro (Cabo guia)" abre a seção e foca o campo; pino 9,5 mostra o erro de cálculo com 3 campos envolvidos em realce e sem `aria-invalid`; corrigido tudo, a lista esvazia ("Sem erros nem avisos."), as marcas somem e a peça volta. Console sem erro.
- **Fica como está, por ora:** com erro, o visor continua mostrando a última peça válida (o botão de STL desliga e a barra avisa). Rever na F2.3/F3, quando o visor mostrar a persiana.

### D34 — Texto de erros e avisos montado pela interface (P14, 2026-12-06)

- **Problema:** as mensagens de `calcular()` citam campos pelo nome do arquivo (`ponteira.pino_diametro`) e usam ponto decimal; o formulário mostra rótulos e vírgula.
- **Decisão:** o núcleo devolve, para cada erro e aviso, `codigo`, `valores` (os números que a mensagem cita, crus, sem arredondar) e `mensagem`. `interface/mensagens.ts` monta o texto da página a partir de `codigo` e `valores`, com os termos do formulário e vírgula decimal. A forma de `valores` é decidida pelo código (`ValoresDoErro`, `ValoresDoAviso`): código novo sem texto na interface, ou texto que use número que o núcleo não manda, não compila.
- **A `mensagem` do núcleo continua,** com os nomes do arquivo de configuração: serve ao worker (que responde sem interface), a registro e aos testes de equivalência com o Python (que comparam os números dela).
- **Arredondamento:** a interface usa o mesmo `fixo` (e `geral` para a pressão) do núcleo, com as mesmas casas do gerar.py, e troca o ponto por vírgula. Teste: em todos os casos de referência, os números do texto da interface são os da mensagem do núcleo.
- **Descartado:** escrever as mensagens do núcleo já com rótulos (o núcleo passaria a depender da interface, e um arquivo de configuração editado à mão é lido pelos nomes das chaves, não pelos rótulos); trocar nomes por rótulos com busca e substituição no texto pronto (frágil: depende da redação).
- **Resultado (2026-12-06):** `ValoresDoErro` e `ValoresDoAviso` em `calculo/erros.ts` (5 erros e os 7 avisos levam números); `ErroDeCalculo` aceita `valores` só para os códigos que têm; `calcular()` devolve `erro` com `codigo`, `mensagem` e `valores`. `interface/mensagens.ts` com 22 textos de erro e 7 de aviso. Testes: em todos os casos de referência, o texto da página não cita nome técnico e traz os mesmos números da mensagem do núcleo. Conferido no build com CSP: "9,0 kg", "no máximo 7,9 mm", "(100,5 mm)", nenhum `secao.chave` na lista. O volume na barra de estado também passou a usar vírgula.
- **Limite conhecido:** se o worker recusar um pedido (o que a página já teria barrado), a barra mostra a `mensagem` do núcleo, com nomes técnicos. Só acontece se página e worker discordarem; fica assim para o defeito aparecer com o texto original.

### D35 — Painel de resumo e custo (F2.3, 2026-12-06)

- **Conteúdo:** os itens de `lista_pecas.md` que dependem só de `g`, em cinco grupos: lâminas, estrutura, esforços, custo, compra e corte do forro. Montados em `interface/resumo.ts` (sem DOM): cada item tem identificador, rótulo e valor já em texto.
- **Prova:** para cada item, o teste procura a linha correspondente nos dois `lista_pecas.md` gravados pelo Blender e exige os mesmos números, na mesma ordem. As contas que a lista faz fora do `calcular()` (ajuste de largura, sobra por régua, posição dos passadores, área de pintura, puxada com moitão) são refeitas aqui e ficam cobertas pelo mesmo teste.
- **Números:** arredondados com o `fixo` do núcleo, com as casas do gerar.py, e vírgula decimal (`interface/numeros.ts`, usado também por `mensagens.ts`). Dinheiro como "R$ 240,00", sem separador de milhar (igual aos campos do formulário, D32). Descartado: `Intl.NumberFormat` (arredonda meio para longe de zero ou conforme a implementação; o número na tela poderia diferir da lista em um empate).
- **Filamento e total:** a massa de filamento depende do volume das peças (fase 4). O painel mostra "a calcular" e a soma parcial "Forro + perfil"; não mostra total que pareça completo.
- **Com erro, o resumo some** e um texto explica: número de uma configuração anterior ao lado de um formulário diferente induz a erro. (O visor ainda mostra a última peça; rever na fase 3.)
- **Onde:** abaixo do visor, na coluna da direita, com rolagem própria e altura limitada (o visor fica com pelo menos metade). Em tela estreita: barra, visor, resumo, formulário, com a página rolando inteira. Descartado: abas resumo/3D (esconde um dos dois; a fase 2 termina com "ler resumo, avisos e custo" à vista); terceira coluna (não cabe em 1280 px com o formulário).
- **Marcação:** `<section>` com título, um `<h3>` e uma lista de definição (`<dl>`) por grupo. Texto só por `textContent`.
- **Resultado (2026-12-06):** 794 testes. No build com CSP: 5 grupos e 29 itens na config da janela (27 sem cabos); mudar altura atualiza as lâminas (20 para 28); valor inválido ou erro de cálculo esconde os itens e mostra o texto; corrigir traz de volta; nenhum atributo `style` criado; console sem erro. Em 375 px: barra, visor, resumo, formulário, sem rolagem horizontal. Em painel baixo (447 px de altura) o visor ficou com 166 px e o resumo com 224 px com rolagem própria: aceitável, rever na fase 3 junto com o visor. Camada de DOM sem teste automático (P13).


### D36 — Salvar e abrir projeto (F2.4, 2026-12-06)
- **Formato do arquivo:** o mesmo `config*.json` do gerar.py, com `"esquema": 1` a mais na raiz (D29). O `carregar_config` do gerar.py ignora chave desconhecida na raiz, então um arquivo serve aos dois programas. Texto montado campo a campo a partir de `LIMITES` (só campos conhecidos, ordem fixa), recuo de 2 espaços, UTF-8 sem BOM, linha final. Descartado: envelope `{versao, config}` (o gerar.py deixaria de abrir).
- **Salvar só configuração válida.** Com campo em erro, o botão avisa e não grava: arquivo salvo sempre abre de volta. Erro de cálculo (medidas que não fecham) não impede salvar: os campos são válidos e é trabalho em curso.
- **Abrir = entrada não confiável.** Ordem: tamanho do arquivo antes de ler (teto de 100 000 bytes; uma configuração tem cerca de 1 500), decodificação UTF-8 estrita (`TextDecoder` com `fatal`), `JSON.parse`, `validarConfig` (objeto simples, só campos próprios, número finito dentro do limite, nome sem caractere de caminho; D29). O que entra no formulário é a `Config` nova devolvida pela validação, nunca o objeto lido.
- **Tudo ou nada.** Arquivo com qualquer erro é recusado e o formulário fica como estava. Descartado: carregar o que der e marcar os campos ruins (exigiria pôr texto do arquivo nos campos e misturaria dois projetos). A mensagem de recusa é montada com rótulos da aplicação e números dos limites; nenhum texto do arquivo vai para a tela. Campos desconhecidos são ignorados e contados na mensagem.
- **`localStorage`:** uma chave, `persiana-3d:projeto`, com o mesmo texto do arquivo. Gravada a cada mudança do usuário que resulte em configuração válida, e ao abrir arquivo. Lida uma vez, ao carregar a página, pelo mesmo caminho do arquivo (`lerConfigDeTexto`). Conteúdo inválido ou de versão mais nova: ignorado, página abre com o exemplo e avisa; não é apagado nem sobrescrito até o usuário mudar algo (uma versão mais nova da aplicação ainda pode lê-lo).
  - Descartado: guardar o texto digitado de cada campo (preservaria valor inválido em edição, mas cria um segundo formato não confiável para validar). Custo aceito: ao recarregar com campo em erro, volta a última configuração válida.
  - Descartado: `sessionStorage` (some ao fechar a aba) e IndexedDB (assíncrono e sem ganho para 1,5 kB).
- **Risco do `localStorage` no GitHub Pages:** a origem `usuario.github.io` é a mesma para todos os repositórios do usuário; outra página dessa origem pode ler e alterar a chave. Por isso: nada sensível é guardado (só medidas e o nome do projeto) e a leitura valida tudo como se fosse arquivo de fora. O dado não sai do navegador: a aplicação não envia nada e a CSP só permite conexão com a própria origem (`connect-src 'self'`).
- **Falha de armazenamento não quebra a página:** acesso a `localStorage`, leitura e gravação ficam em `try`; navegador que bloqueia (modo privado, cota, política) segue funcionando sem guardar, com aviso.
- **Outra aba aberta:** sem sincronização; vale a última gravação.
- **Onde ficam as regras:** `nucleo/projeto.ts` (texto do projeto, leitura de bytes) e `interface/guarda.ts` (armazenamento recebido por parâmetro, testável com um falso). DOM fino em `main.ts` e `formulario.preencher` (P13).
- **Ordem dos campos no arquivo:** a de `LIMITES` (a do formulário). Na seção `lamina` ela difere da ordem dos `config*.json` de referência; a ordem das chaves não muda a leitura.
- **Resultado (2026-12-06):** 860 testes. Arquivo salvo aberto pelo `carregar_config` e pelo `calcular` do gerar.py fora do Blender: seções iguais às de `config_janela_233x144.json`, `cabos` e `reguas_por_caixa` como `int` (conferência manual, não automática). No build com CSP: salvar entrega `<nome>.json` por `blob:` com o mesmo texto guardado; abrir arquivo com BOM, sem `esquema` e com itens desconhecidos preenche o formulário, recalcula e guarda; arquivo grande, não UTF-8, não JSON, campo fora do limite, nome com `<script>` e versão 2 são recusados com o formulário e o guardado intactos; `__proto__` no arquivo não polui; conteúdo guardado adulterado abre o exemplo, avisa e não é sobrescrito; `setItem` que lança só gera aviso; salvar com campo em erro avisa e não baixa; console sem erro. Não conferido: escolher arquivo pelo seletor do sistema e gravar o download em disco (feitos por código na conferência), Firefox e Safari (P12), navegador com `localStorage` bloqueado desde o início (coberto só por teste).

### D37 — Câmera orbital da cena (F3.1, 2026-12-06)
- **Ponto de partida:** a cena da F0.3 (D23) já tem `OrbitControls`, Z para cima e desenho só quando algo muda. A F3.1 não cria cena nova: fecha o que falta para ela servir de base à montagem da F3.2.
- **Controle de câmera: manter `OrbitControls`** (complemento oficial do Three.js, vem no pacote `three` 0.187.0 já fixado; eventos de ponteiro, toque com dois dedos, roda do mouse).
  - Descartado: `TrackballControls` e `ArcballControls` (giro livre perde o "para cima"; uma janela tem cima e baixo, e o usuário se perde); pacote `camera-controls` (dependência nova de terceiro só para transições; contra "dependências mínimas"); controle escrito à mão (gestos de toque são fonte de defeito e não há ganho).
  - CSP: o `OrbitControls` só mexe em `style.touchAction` pelo CSSOM, que `style-src 'self'` não bloqueia (conferido no build desde a F0.5).
- **Contas fora do DOM e do Three.js:** `cena/enquadramento.ts`, com vetores como trios de números e teste em Node. `cena.ts` só aplica o resultado (P13).
- **Enquadramento justo pela caixa:** distância em que os oito cantos da caixa envolvente cabem no visor, vista da direção pedida, x 1,1 de margem. O meio-ângulo horizontal é `atan(tan(fov/2) x proporção)`.
  - Descartado depois de ver no navegador: enquadrar pela esfera envolvente (a da F0.3). Peça comprida vista de frente ocupava 40% da largura, e a janela de 2330 x 1440 ficaria com metade da altura do visor.
  - A conta da F0.3 usava ainda `fov x proporção` como ângulo horizontal: aproximação que em visor em pé afasta a câmera um pouco além do necessário (até 5%); nunca cortava a peça.
  - Os limites de distância e os planos de corte continuam vindo da esfera, para não mudarem conforme o lado de onde se olha.
- **Trocar a peça mantém a vista.** Hoje cada campo digitado devolve a câmera à vista inicial. Passa a valer: a primeira peça é enquadrada em perspectiva; nas seguintes ficam a direção e o zoom relativo (distância / distância de enquadramento) e o alvo vai para o centro da peça nova. Deslocamento lateral (pan) feito pelo usuário não é mantido: sem referência estável quando o tamanho muda.
- **Vistas por botão:** enquadrar (mesma direção, zoom 1), perspectiva, frente (olhando para +Y), lado (olhando para -X), cima (olhando para -Z). Botões de verdade, alcançáveis por teclado, sobre o visor.
- **Teclado no visor:** o `canvas` recebe foco; setas giram (15 graus), `+` e `-` aproximam e afastam, `Home` enquadra. Não uso o teclado do `OrbitControls`: nele as setas deslocam e o giro exige tecla modificadora.
- **Limites:** distância entre 0,05 e 8 vezes a de enquadramento da esfera; plano próximo e distante calculados para esse intervalo (razão de profundidade perto de 6 000). Ângulo polar preso entre 1 e 179 graus no giro por teclado.
- **Sem WebGL:** `criarCena` lança; a página mostra aviso no lugar do visor e formulário, resumo, salvar, abrir e baixar STL seguem funcionando. Hoje a exceção derruba a página inteira. Contexto perdido e restaurado: o Three.js recria os recursos; a cena pede novo desenho.
- **Altura do visor:** o resumo passa a ocupar no máximo 40% da altura (era 50%), porque a fase 3 é do visor.
- **Resultado (2026-12-06):** 935 testes (75 das contas de câmera: cantos dentro do visor e um deles encostado na margem para 10 direções, 5 proporções e 2 caixas; ida e volta vista/pose; giro sem passar dos polos). No build com CSP: cinco botões de vista funcionam; setas, `+`, `-` e `Home` movem a câmera e só essas teclas são consumidas (Tab segue para a página); trocar o comprimento do pino redesenha a peça com a mesma direção e o mesmo zoom; zoom para nos limites; sem WebGL (simulado: `getContext` devolvendo nulo) o visor mostra o aviso e formulário, resumo e STL funcionam; 375 px sem rolagem horizontal; console sem erro. O único atributo `style` da página é o do `canvas`, posto pelo Three.js via CSSOM (permitido pela CSP).
- **Observado, sem mudar agora:** no zoom mais próximo a câmera entra na peça (aceitável para uma peça; rever com a montagem na F3.2). Em tela estreita o visor tem `touch-action: none`: arrastar o dedo sobre ele gira a peça e não rola a página (rolagem pelo resto da tela). Não conferido: toque de verdade (pinça, dois dedos), leitor de tela, perda de contexto WebGL, Firefox e Safari.

### D38 — Montagem simplificada como caixas (F3.2, 2026-12-06)
- **Eixos:** os do gerar.py. X = largura do vão (0 a W), Y = profundidade (+Y = interior), Z = altura (0 a H). A vista "Frente" (câmera em -Y) mostra a persiana por fora.
- **De onde saem as caixas:** só de `g` (resultado de `calcular`), com as mesmas contas de `montar()` do gerar.py. Módulo sem DOM e sem Three.js: `cena/montagem.ts` devolve uma lista de caixas (tipo, tamanho, centro, giro em torno de X).
- **O que entra e como é simplificado:**
  - lâmina: a tira de forro (caixa exata); ponteira: corpo e pino, duas caixas; passador: a caixa envolvente da peça;
  - perfil U: caixa cheia do tamanho externo; suporte da guia: base e corpo, duas caixas;
  - travessa: a calha de cada segmento, caixa cheia; cabo: caixa de seção quadrada do diâmetro do cabo.
  - Fica de fora: eixo, tambores e roldanas (dentro da travessa), emendas, sapatas, cunhos, cordões, orelhas e línguas da travessa. Entram com as peças reais (fase 4).
- **Pose:** a função recebe a pose (inclinação e subida); a F3.2 mostra só a fechada, que é o quadro 1 do `montagem.blend`. A animação é a F3.3.
- **Prova:** `web/teste/gerar_referencia_montagem.py`, rodado pelo Blender em segundo plano, abre os dois `saida/*/montagem.blend` sem gravar e exporta, por objeto da coleção "Montagem", a caixa local da malha, a posição e a rotação nos quadros 1, 41 e 161 (`web/teste/referencia_montagem.json`). O teste exige que as caixas da aplicação batam com isso: iguais onde a caixa é exata, união igual à caixa do objeto onde a peça virou duas caixas, e contidas na caixa do objeto onde detalhes ficaram de fora (travessa).
  - Descartado: conferir só contra as fórmulas (repetiria a conta que está sendo provada).
- **Desenho: um `InstancedMesh`** de cubo unitário, com matriz e cor por instância: uma chamada de desenho para a persiana inteira (uma janela de referência tem perto de 250 caixas; o máximo da tabela de limites passa de mil). Descartado: uma `Mesh` por caixa (centenas de chamadas de desenho e de objetos a criar e liberar a cada campo digitado); geometria única fundida (teria de ser refeita inteira a cada mudança).
- **Cores:** as de `montar()` do gerar.py (forro claro, impressos azuis, travessa laranja, alumínio cinza, cabo vermelho).
- **Montagem ou peça:** dois botões no visor alternam. Abre na montagem. "Baixar STL" continua entregando a peça. A câmera mantém direção e zoom relativo ao trocar (mesma regra da D37).
- **Com erro:** a montagem some e o visor diz por quê, como o resumo (D35). Vale também para a peça isolada, que antes ficava na tela.
- **Barra de vistas acima da área de desenho** (não mais sobre ela, como na F3.1): sobre o desenho ela tapava a travessa na vista de frente. O `canvas` passa a ocupar um recipiente próprio abaixo da barra.
- **Resultado (2026-12-06):** 999 testes. Contra o Blender, nas duas janelas e nos três quadros (fechada, aberta, recolhida): forro, ponteira, passador, suporte e perfil com a mesma quantidade e a mesma caixa de cada peça (tolerância de 0,002 mm, por causa da precisão simples do Blender); cabo na mesma posição e altura (caixa quadrada que contém o prisma de 12 lados); travessa com a calha de cada segmento dentro da peça, que só passa dela pelas línguas das pontas (10 mm), pelas orelhas (14 mm), pelo espalhador dos cordões e pela folga até a verga. O teste corrigiu uma suposição minha: a travessa do Blender é mais larga que a calha também por causa do espalhador (`g.espalha`), não só pelas orelhas. `saida/` conferida por sha256 antes e depois da exportação: intacta.
- **No build com CSP:** montagem aparece ao abrir (20 lâminas, 3 cabos, 6 segmentos de travessa); frente, perspectiva e as outras vistas; mudar altura para 2000 e cabos para 1 redesenha com 28 lâminas mantendo a vista; campo inválido esvazia o visor com o texto e desliga os botões de vista; corrigir traz de volta; alternar para a peça e voltar; 375 px sem rolagem horizontal; console sem erro.
- **Limites conhecidos:** `montagem.blend` não vai para o git, então o teste do sha256 só vale onde o arquivo existe; o JSON de referência vai. Depois de girar a partir de uma vista justa, a montagem pode passar das bordas (a distância fica, o enquadramento justo muda com a direção); "Enquadrar" resolve. Tempo de atualização não medido (uma chamada de desenho, perto de 250 caixas). Não conferido: toque, Firefox e Safari.

### D39 — Animação das lâminas (F3.3, 2026-12-06)
- **Um parâmetro, `t` de 0 a 1,** com a mesma linha do tempo do `montagem.blend` (quadros 1, 41 e 161): 0 = fechada, 0,25 = aberta, 1 = recolhida. De 0 a 0,25 as lâminas giram de `g.fech` até 0, em linha reta; de 0,25 a 1 a lâmina de baixo sobe de 0 a `g.subida`, em linha reta, e cada uma só sai do lugar quando a pilha encosta nela (`alturaDaLamina`, F3.2). É a lei de `altura()` do gerar.py.
- **O `montagem.blend` não serve de referência entre as chaves.** Conferido no Blender: as 354 chaves das lâminas da janela 233x144 estão em BEZIER, não em LINEAR (o gerar.py pede LINEAR por `preferences.edit.keyframe_new_interpolation_type`, que não valeu na execução em segundo plano com `--factory-startup`). Entre as chaves o Blender suaviza, e as lâminas se cruzam: no quadro 121 a lâmina de baixo está em 862,7 mm e a sexta em 853,7 mm. Os valores nas chaves estão certos. A aplicação segue a lei física, não a curva suavizada. Defeito do gerar.py registrado em P15 (arquivo congelado: não alterado).
- **Prova:** o script de referência exporta as chaves de cada tira de forro (quadro e valor de altura e de giro, inclusive a chave do instante em que a pilha encosta em cada lâmina, que cai em quadro fracionário); o teste exige que `poseEm(g, t)` no instante de cada chave dê o mesmo valor. Só o forro: ponteiras e passadores usam a mesma transformação da lâmina, já provada nas três poses (D38).
- **Controle:** três botões (Fechada, Aberta, Recolhida) e um cursor nativo (`input type="range"`), na barra do visor, só no modo montagem. O cursor dá posição intermediária exata e funciona por teclado sem código próprio. Descartado: só botões (não deixa parar no meio, que é como a persiana fica na maior parte do dia); cursor desenhado à mão (acessibilidade a refazer).
- **Movimento no tempo:** botão leva `t` até o alvo em velocidade constante (1 unidade de `t` em 4 s: abrir leva 1 s, recolher 3 s). O laço usa `requestAnimationFrame`, existe só enquanto há movimento e para sozinho ao chegar; mexer no cursor, erro na configuração ou novo botão cancela o anterior. Passo de tempo limitado a 100 ms por quadro (aba que volta do segundo plano não dá salto). Com `prefers-reduced-motion: reduce` o botão vai direto à pose, sem animação.
- **Câmera parada durante o movimento:** a montagem é enquadrada por um volume fixo (união das caixas nas três poses), que não muda com `t`. A cena só reposiciona a câmera quando esse volume muda (outra configuração) ou quando o usuário pede; trocar só a pose não toca na câmera nem no deslocamento lateral feito pelo usuário.
- **A pose fica ao mudar um campo:** `t` é estado da página, não da configuração; não vai para o arquivo de projeto nem para o `localStorage`.
- **Onde ficam as regras:** `cena/animacao.ts` (sem DOM): `poseEm`, `avancar` (passo no tempo), alvos das poses. `interface/controle-de-pose.ts` é DOM fino (P13).
- **Resultado (2026-12-06):** 1037 testes. `poseEm` confere com as chaves de animação (altura e giro) de todas as lâminas nas duas janelas, incluídas as chaves em quadro fracionário do encosto na pilha. O cursor tem 100 divisões (as três poses caem em 0, 25 e 100; seta do teclado anda 1%). A cena recebe o volume fixo junto com as caixas e compara com o anterior: igual, não toca na câmera. Essa regra vale também para a peça isolada (peça nova com a mesma caixa não reenquadra). O controle de pose fica na barra do visor e some no modo Peça e quando há erro. Conferido no build com CSP, sem violação. Não conferido: `prefers-reduced-motion` ligado de verdade no sistema (o caminho é um desvio simples em `main.ts`), toque, Firefox e Safari, leitor de tela (P13).

### D40 — Corte transversal (F3.4, 2026-12-06)

- **O que é:** seção da montagem por um plano vertical perpendicular à largura (X constante), vista de lado. Mostra o que importa no mecanismo: inclinação e sobreposição das lâminas, passador, cabo guia e travessa, e a pilha quando recolhida.
- **De onde vem:** das mesmas caixas da montagem (`caixasDaMontagem`, já provadas contra o Blender em D38). Cortar uma caixa girada só em torno de X por um plano X constante dá exatamente um retângulo girado; a conta é exata e não precisa de biblioteca. Não há segunda descrição da persiana para manter em dia.
- **Onde corta:** no centro do cabo guia da primeira estação que tem cabo; sem cabo, no centro da primeira estação; sem estação, no meio do vão. Um plano só, sem escolha na tela (as estações são iguais entre si, salvo ter ou não cabo).
- **Como aparece:** terceiro modo do visor (Montagem, Peça, Corte). As faces do corte são desenhadas na própria cena 3D, no plano do corte, com cor chapada do tipo e contorno escuro (a tira de forro é quase da cor do fundo). Entrar no modo põe a câmera de lado; giro, zoom, teclado e botões de vista seguem valendo. A figura é plana e perpendicular ao eixo da câmera, então a perspectiva não a deforma.
- **Pose:** o corte usa a mesma pose `t` da animação; o controle de pose fica visível nos modos Montagem e Corte. Enquadramento por volume fixo (união das seções nas três poses), como em D39.
- **Alternativas descartadas:** (a) plano de corte do Three.js (`clippingPlanes`) sobre a montagem: corta mas deixa as caixas ocas, sem a face da seção, e tampar exige estêncil por objeto; (b) desenho 2D próprio em SVG: exigiria outro zoom, outro arrasto e outro teclado, repetindo o que a câmera já faz e já foi testado (D37); (c) cotas escritas no desenho: texto em WebGL pede textura ou fonte embutida; os números já estão no painel de resumo. Fica fora desta tarefa.
- **Fora do corte:** perfis U e suportes ficam nos batentes, longe do plano; a alvenaria do vão não é modelada.
- **Onde ficam as regras:** `cena/corte.ts` (sem DOM): `corteDaMontagem`, `planoDoCorte`, `volumeDoCorte`. A cena só desenha.
- **Ajustes feitos ao conferir no navegador:** (1) a caixa do passador envolve a tira e a cobria; a tira passou a ser desenhada por cima dele, e o cabo por cima dos dois. (2) O zoom dado no corte valia para a montagem ao trocar de modo (a regra de D37 levava direção e zoom de um conteúdo para o outro). Agora cada modo guarda a própria vista: sair de um modo guarda direção e zoom, voltar os repõe; a primeira vez abre em perspectiva (montagem, peça) ou de lado (corte). O deslocamento lateral não é guardado. Dentro do mesmo modo continua valendo D37 e D39.
- **Resultado (2026-12-06):** 1055 testes. Conferido no build com CSP, sem violação. Na vista inteira (1,4 m de altura em cerca de 300 px) as lâminas de 8 mm ficam menores que o contorno; o detalhe aparece aproximando. Não conferido: toque, Firefox e Safari, leitor de tela (P13).

### D41 — Cordões na montagem e no corte (F3.5, 2026-12-06)

- **Motivo:** o usuário estranhou o "cabo" não recolher (P16). O que se via era só o cabo guia, que é fixo; quem recolhe é o cordão de elevação, que não era desenhado. Pedido do usuário: desenhar.
- **Vai além da referência:** o `montagem.blend` não tem cordões. Não há objeto do Blender para comparar; a prova é contra `g` (as mesmas medidas que o gerar.py usa para furar passador e travessa: `r_cord`, `y_cord`, `dx_cord`, `y_saida`, `cord_esp`, `cord_elev`). O gerar.py não muda.
- **Cordão de elevação** (um por estação): vertical, em `x = estação + dx_cord`, `y = y_cord` (furo da travessa), da face de baixo da lâmina inferior (onde fica o nó) até o fundo da travessa. Quando a lâmina de baixo sobe, ele encurta: é o que mostra o recolhimento. Simplificação: fica vertical também com as lâminas inclinadas (o rasgo do passador gira em torno do eixo e sai até `y_cord` do lugar; o cordão real se ajusta dentro do rasgo).
- **Descida dos cordões de elevação:** uma caixa única, na roldana de saída (ponta esquerda da travessa, `x = xtr0 + 4`, `y = y_saida`), do fundo da travessa ao peitoril, fixa. O gerar.py compra `H + 800` mm de cordão para a descida, mais que a altura do vão em qualquer pose; o excesso vai enrolado no cunho e não é desenhado. O trecho horizontal dentro da travessa fica escondido pela caixa da travessa e não é desenhado.
- **Cordões de espaçamento** (dois por estação, um em cada orelha do passador): presos a cada lâmina no ponto `y = ±r_cord` do eixo dela, girando com ela. Entre duas lâminas vizinhas, um trecho reto de uma fenda à outra (vertical, porque todas giram igual); da lâmina de cima até o olhal do espalhador da travessa (`y = ±r_cord`, fundo da travessa), um trecho reto inclinado. Simplificação: na pilha, o cordão real sobra e dobra para fora; aqui aparece só o trecho reto curto entre as fendas. A subida e descida de cada borda no tambor não é modelada (o tambor fica dentro da travessa).
- **No corte:** o plano passa pelo cabo guia; os cordões da mesma estação ficam a poucos milímetros dele (em `x`), fora do plano exato. São projetados no plano (corte "da estação"): passam a aparecer junto do cabo, que é o que explica o mecanismo. Só os cordões da estação cortada entram; a descida junto ao batente não.
- **Legenda:** lista no visor (modos Montagem e Corte) com amostra de cor e nome de cada tipo de peça; o cabo guia aparece como "Cabo guia (fixo)". A cor da amostra vem de `CORES`, aplicada por CSSOM (permitido pela CSP; sem atributo `style` no HTML). Cores novas: elevação verde-azulado, espaçamento roxo, distintas do vermelho do cabo também em brilho.
- **Alternativa descartada:** só a legenda, sem desenhar. Resolveria a confusão do nome, mas não mostraria o que recolhe a cortina.
- **Ajuste ao conferir no navegador:** no corte, cabo e cordões ficam sem contorno escuro (são finos; o contorno tapava a cor).
- **Resultado (2026-12-06):** 1104 testes. Os testes contra o `montagem.blend` ignoram os dois tipos novos e seguem passando. A amostra de cor da legenda cria atributo `style` no elemento pelo CSSOM; a CSP do build não acusa violação (ela barra `style` vindo do HTML, não o CSSOM). Limites: na vista inteira os cordões têm menos de um pixel de largura e aparecem como linhas finas; a descida junto ao batente é fixa (não mostra o cordão sobrando ao recolher). Não conferido: toque, Firefox e Safari, leitor de tela (P13).

### D42 — Critério da fase 3 medido: atualizar a montagem não trava a tela (F3.6, 2026-12-07)

- **Pior caso:** varredura no maior vão (6000 x 4000 mm, 7 cabos) de largura da lâmina (40 a 250, de 5 em 5), sobreposição, ângulo e espessura: 295 combinações válidas; a maior tem 254 lâminas, 9 estações e 8210 caixas (lâmina de 105 mm, sobreposição de 80 mm, 65 graus: passo de 15 mm; não é uma persiana sensata, mas os limites a aceitam). Lâmina mais estreita que isso é recusada pelo cálculo (cordões cairiam dentro da travessa). O teto de caixas da cena (`MAX_CAIXAS` = 50 000, agora em `cena/montagem.ts`) fica seis vezes acima. Campos fora da varredura (travessa, passador, cordões) podem mudar esse máximo; a folga cobre.
- **Contas sem DOM (Node, mediana de 9):** mudança de campo no pior caso (validar, calcular, resumo, volumes, caixas, corte): 13 a 15 ms. Quadro de animação (caixas e corte da pose): 1 a 2 ms.
- **No build, com CSP (Chromium do painel):** pior caso, por pose: 9 a 31 ms de script (caixas, matrizes e cores das instâncias, corte) mais 2 a 6 ms de desenho; nenhuma tarefa longa (mais de 50 ms) ao carregar a configuração nem ao mudar um campo; uma tarefa de 81 ms ao trocar de modo pela primeira vez. Janela de referência (20 lâminas): cerca de 1 ms de script e 2 ms de desenho por pose.
- **Conclusão:** o critério "mexer num campo atualiza a montagem sem travar a tela" está cumprido, com folga na janela real e dentro de um quadro de 50 ms no pior caso. Nenhuma otimização feita: não há o que justificar. Se um dia fizer falta, o que pesa no pior caso é regravar matriz e cor de todas as instâncias a cada pose (as cores não mudam; as caixas fixas também não).
- **Teste:** `cena/tamanho.test.ts` fixa a pior configuração (254 lâminas, 8210 caixas), refaz a varredura, exige a folga de seis vezes e põe tetos largos de tempo (250 ms por mudança de campo, 50 ms por quadro) para acusar regressão grosseira sem falhar em máquina lenta.
- **Não medido:** quadros por segundo durante a animação (o painel do navegador estava em segundo plano e o `requestAnimationFrame` fica limitado); outra máquina, celular, GPU integrada fraca; Firefox e Safari.

### D43 — Primitivas da fase 4 e como prová-las (F4.1, 2026-12-07)

- **Começar a fase 4 sem o protótipo:** o plano prende a fase ao protótipo físico (P3) porque as medidas das peças podem mudar depois do teste em bancada. As primitivas não dependem disso: são a base de qualquer peça e têm o gerar.py como referência. Usuário autorizou em 2026-12-07.
- **O que já existia (F0.3):** `Escopo` e `construir` (liberação dos objetos do WASM), `caixa`, `torneado`, `unir`, `cortar`. Falta o resto que o gerar.py usa: `prisma` com referencial (`EIXO_X`), `tronco`, `cilindro` entre dois pontos, `oblongo`, `perfil_u`, e booleana com lista de ferramentas.
- **Referência:** script rodado pelo Blender que executa o código do próprio gerar.py (o arquivo inteiro menos a chamada final `principal()`, sem alterá-lo) e chama cada primitiva com argumentos fixos; grava volume, caixa envolvente, arestas abertas e vértices. Os mesmos argumentos ficam no JSON, e o teste da aplicação os repassa às primitivas em TypeScript. Assim a comparação é com o que o Blender de fato constrói, não com a minha leitura do código. O JSON guarda o sha256 do gerar.py; o teste acusa se o arquivo mudar.
- **Igualdade vértice a vértice nas primitivas:** `tronco` e `cilindro` giram o polígono a partir de `Vector.orthogonal()` do Blender, que escolhe o eixo de partida pela maior componente. A fase do polígono muda a caixa envolvente em até 0,2% (48 lados), então a regra é reproduzida (função `ortogonal`, portada de `ortho_v3_v3` do Blender) e conferida pelos vértices, inclusive em eixo inclinado e em empate de componentes. Nas booleanas a malha do Manifold e a do Blender triangulam diferente: comparam-se volume, caixa envolvente e arestas abertas.
- **Polígono do prisma:** o Blender aceita o contorno em qualquer sentido (recalcula as normais). O Manifold, com regra de preenchimento positiva, daria sólido vazio para contorno horário: `prisma` mede a área com sinal e inverte quando preciso. Contorno com menos de 3 pontos, área nula ou número não finito é recusado. Referencial com vetores dependentes (determinante nulo) é recusado; referencial espelhado é aceito e conferido.
- **Booleana com lista:** `unir` e `cortar` aceitam um sólido ou uma lista e aplicam um por vez, como `booleana()` do gerar.py; cada intermediário entra no `Escopo`.
- **Alternativas descartadas:** (a) comparar só com os STL das peças prontas (F4.7 já faz isso): um erro de primitiva apareceria misturado ao da peça, difícil de localizar; (b) referência escrita à mão a partir das fórmulas: repetiria a minha leitura do gerar.py em vez de conferi-la.
- **Resultado (2026-12-07):** 1184 testes. Os 32 casos batem com o Blender 5.1.2: volume e área com erro relativo abaixo de 1e-4, caixa envolvente e vértices a menos de 0,0002 mm (o Blender guarda coordenadas em 32 bits). Única diferença de malha nas primitivas: a revolução do Manifold fecha cada tampa do `torneado` com um vértice no eixo, e o Blender com um polígono só; mesma superfície, e o teste aceita exatamente esses dois vértices a mais. O hash do gerar.py é calculado com fim de linha normalizado (o git pode entregar CRLF ou LF). Acrescentado ao conferir: `prisma` recusa contorno que se cruza ou repete ponto (a regra de preenchimento do Manifold aceitaria e devolveria só parte da figura, sem avisar); `oblongo` exige comprimento maior que a largura (igual, os meios círculos repetem pontos; aí é `cilindro`). Teste de memória conferido com vazamento proposital: 400 peças sem `delete()` somam 32 MB, acima do teto de 20 MB do teste.

### D44 — Referência das peças: o Blender constrói em configurações variadas (F4.2, 2026-12-07)

- **Achado:** `config.json` e `config_janela_233x144.json` têm as mesmas medidas de lâmina, ponteira, passador, cordões, cabo e folgas. Comparar a ponteira (e o passador) com o STL das duas janelas é comparar duas vezes a mesma peça: um erro que só aparece com outra largura, outro ângulo ou outro diâmetro de cordão passaria.
- **Decisão:** além dos STL de `saida/`, uma referência de peças gerada pelo Blender (`web/teste/gerar_referencia_pecas.py`, mesmo método da D43: executa o gerar.py inteiro menos a chamada final `principal()`, sem alterá-lo). Para cada configuração de uma lista de variações, roda o `calcular()` e o `construir(g)` do próprio gerar.py e grava, de cada peça, volume, área, caixa envolvente na posição de impressão (centrada em XY, apoiada em Z = 0, como o `gravar_stl`) e arestas abertas. A configuração inteira vai no JSON; o teste da aplicação a passa por `validarConfig` e `calcular` e compara peça por peça. O JSON guarda o sha256 do gerar.py e o teste acusa referência desatualizada.
- **Já grava todas as peças** de `construir(g)` (ponteira, passador, suporte, travessas, emenda, tambor, roldana, sapata, cunho, teste do suporte), para as tarefas F4.3 a F4.7 usarem sem rodar o Blender de novo.
- **Variações:** as duas janelas de referência e outras que mexem no que cada peça usa (largura, espessura e ângulo da lâmina; parede, fundo, bolso e pino da ponteira; orelha do passador; cordões e cabo; folgas; perfil e suporte da guia; travessa; fixação; vão com vários cabos e sem cabo). Toda variação tem de passar pelo `calcular()` do Python sem erro; se não passar, o script para.
- **Tolerância:** a das primitivas (D43): volume e área com erro relativo abaixo de 1e-4, caixa envolvente a menos de 0,0002 mm.
- **Alternativas descartadas:** (a) ficar só com os STL de `saida/`: cobertura repetida, descrita acima; (b) gerar mais pastas em `saida/`: `saida/` é referência congelada e guardaria dezenas de STL e `.blend` no repositório só para teste; (c) conferir vértice a vértice: nas booleanas o Blender e o Manifold triangulam diferente (D43), a comparação é por volume, área e caixa.
- **Peça com malha aberta no Blender:** o script grava o número de arestas abertas em vez de parar; a peça fica na referência marcada, e o teste exige 0 antes de usar as medidas dela.
- **Teste único para todas as peças:** `pecas-referencia.test.ts` percorre `PECAS` do protocolo e as variações; cada peça nova entra na comparação ao ser acrescentada ao protocolo. Para isso `pecas.ts` ganhou `solidoDaPeca`, que o `gerarPeca` do worker usa: o teste exercita o mesmo caminho da aplicação.
- **Resultado (2026-12-07):** 19 variações, 278 peças, Blender 5.1. Ponteira: 9 formas distintas nas variações (as duas janelas dão a mesma), todas dentro da tolerância; 1207 testes. Variações que o `calcular()` recusou ao montar a lista foram trocadas por vizinhas aceitas (lâmina de 80 e 90 mm cai no erro dos cordões dentro da travessa; impressora de 150 a 200 mm com 5 estações não acha divisão da travessa). Achado: em 5 variações um segmento de travessa sai do Blender com 3 arestas abertas (P19).

### D45 — Passador, posição de impressão e escolha de peça na página (F4.3, 2026-12-07)

- **Porte direto do `passador(g)` e do `faixa_rasgo(g, y0, raio, sinal)`** do gerar.py, na mesma ordem de operações: luva (caixa menos o vão da tira), cortes acima do anel que deixam só as duas placas dos rasgos, rasgos do cordão de elevação e do cabo em cada face, e as duas fendas em cunha dos cordões de espaçamento (prisma no referencial `eu = Z, ev = X, ew = Y`).
- **Contas separadas da geometria:** `faixaDoRasgo` e `rasgosDoPassador(g)` são funções puras (sem Manifold): devolvem as faixas e as placas das duas faces, ou a recusa. A página usa as mesmas contas para acusar o problema sem esperar o worker.
- **Recusa "lâmina estreita demais para os rasgos do cordão de elevação e do cabo":** no gerar.py ela nasce dentro de `passador()`, depois do `calcular()`, e derruba a geração inteira. Na aplicação ela não entra em `calcular()` (que é comparado erro a erro com o do Python): fica em `rasgosDoPassador`, e o diagnóstico da página a acrescenta à lista de erros quando o cálculo passa. Assim o usuário vê a recusa mesmo olhando outra peça, como no gerar.py. Medir com varredura se a recusa é atingível dentro dos limites; registrar o resultado.
- **Medidas:** o passador usa 20 campos de `g`; a função recebe um recorte de `GBase` (`Pick`) com os nomes do gerar.py, em vez de um tipo de medidas com nomes novos como o da ponteira (9 campos). Menos uma tradução para errar; cada campo já está documentado em `base.ts`.
- **Posição de impressão para qualquer peça:** `solidoDaPeca` passa a centrar o sólido em XY e apoiá-lo em Z = 0 pela caixa envolvente, como o `gravar_stl`. Ponteira e passador já nascem assim (deslocamento nulo); a regra fica no caminho comum para as peças que não nascem (travessa, suporte).
- **Escolha de peça na página:** caixa de seleção "Peça" junto do botão Baixar STL, com as peças de `PECAS`. Vale para a sessão, não é guardada no projeto (o arquivo de projeto continua igual ao do gerar.py). Trocar a peça pede de novo ao worker; o modo Peça do visor mostra a escolhida. Alternativa descartada: gerar todas as peças a cada mudança de campo e baixar um `.zip`; fica para quando todas existirem (fase 5, exportação), com custo de tempo medido.
- **Ajuste ao implementar:** as contas dos rasgos ficaram em `geometria/rasgos.ts`, sem importar o Manifold, para a página usá-las sem carregar nada do worker; `passador.ts` as importa.
- **A recusa é atingível (medido em 2026-12-07):** varredura fora do Blender com o `calcular()` e o `faixa_rasgo` do próprio gerar.py sobre 313 470 combinações de largura, espessura, ângulo, cordão de elevação, cabo, casca, folga e altura da travessa: 105 840 passam pelo cálculo e 5088 delas (4,8%) caem na recusa do passador, por exemplo lâmina de 100 x 11 mm a 75 graus com cabo de 4 mm. Não é caso de canto: por isso entra no diagnóstico como erro (sem `g`, sem montagem, sem peça), com atalho para os cinco campos envolvidos. Duas dessas configurações estão em `referencia_pecas.json` (`recusas`), com a mensagem que o `passador()` do gerar.py deu.
- **Resultado (2026-12-07):** 1318 testes. Passador dentro da tolerância nas 19 variações (13 formas distintas) e nos STL das duas janelas (que diferem no comprimento: 22,66 e 25,82 mm); gênero 5 (tubo da luva mais quatro rasgos); memória do WASM estável em 300 peças e em 3000 recusas, e o teste de memória de `emPosicaoDeImpressao` acusa 280 MB quando o `delete()` é retirado de propósito. No build com CSP: trocar a peça na caixa de seleção mostra o passador (3,06 cm³, 184 triângulos, 6 a 11 ms), a configuração recusada mostra o erro e desliga o STL, voltar o cabo para 2 mm traz a peça de volta; console sem mensagens. Não conferido: clicar em Baixar STL com o passador (não baixei arquivo na máquina; o caminho é o mesmo da ponteira, só muda o nome), abrir o `passador.stl` em fatiador, leitor de tela na caixa de seleção, toque, Firefox e Safari.

### D46 — Tambor, roldana, sapata e cunho (F4.4, 2026-12-07)

- **Porte direto** de `tambor(g)`, `roldana(g)`, `sapata(g)` e `cunho()` do gerar.py, mesma ordem de operações e mesmas constantes (cubo do tambor de 16 mm, furos de 3,4 mm, sapata de 25 mm, perfil do cunho). Um arquivo por peça, como ponteira e passador; campos de `g` com os nomes do gerar.py (D45).
- **Nenhuma dessas funções chama `erro()`** no gerar.py: não há recusa nova para o diagnóstico. Cada função confere só o que faria a peça sair errada sem aviso (medida não finita ou não positiva; furo do eixo maior que o cubo do tambor; passagem do cordão encostando no furo do eixo ou saindo do núcleo; sulco da roldana maior que a flange; rebaixo da sapata maior que ela). Com `g` vindo de `calcular()` dentro dos limites, nada disso acontece.
- **Referência pouco variada para três delas:** roldana e cunho não dependem da configuração (uma forma só nas 19 variações), sapata depende só de `fixacao.parafuso_pressao_diametro` (duas formas). O teste que exigia pelo menos 5 formas distintas por peça passa a ter mínimo por peça, igual ao que a peça pode variar. Para a sapata e a roldana, além da referência, testes diretos com medidas fora do padrão contra o volume calculado à mão (cilindros de 48 lados).
- **Sem mudança na página** além dos quatro rótulos: a caixa de seleção cresce sozinha com `PECAS`.
- **Resultado (2026-12-07):** 1439 testes. As quatro peças ficaram dentro da tolerância da D44 nas 19 variações na primeira execução, e iguais aos STL das duas janelas. O cunho nasce fora da posição de impressão (perfil de Y = 0 a 20) e é levado a ela por `emPosicaoDeImpressao`, como previsto na D45. Conta à mão: o volume da revolução do Manifold difere da fórmula na sétima casa (6e-7 mm³ em 2117); o teste da roldana compara com 4 casas. No build com CSP: seis peças na caixa de seleção, todas geradas em menos de 50 ms, console sem mensagens. Não conferido: Baixar STL dessas peças (não baixei arquivo na máquina), fatiador, se a roldana "impressa deitada" pede outra orientação no STL (o gerar.py grava com o eixo em Z; mantido igual).

### D47 — Suporte da guia e corpo de prova (F4.5, 2026-12-07)

- **Porte direto de `suporte_guia(g)`**, na mesma ordem: perfil extrudado ao longo de X, e para cada aba o ressalto redondo da porca unido e depois os três cortes (sextavado da porca com 6 lados, furo do parafuso de pressão, furo oblongo de parede na aba oposta em X), por fim o furo do parafuso que prende o perfil U. A ordem importa pouco aqui (o segundo ressalto não alcança os cortes do primeiro), mas fica igual para a malha seguir a do gerar.py.
- **`teste_suporte` entra junto:** no gerar.py é o suporte cortado por `caixa(22, 200, -g_base, g_base, -5, g_alt + 5)`, com quantidade 0 na lista (corpo de prova para acertar folga de porca e de encaixe antes de imprimir tudo). Vira peça do protocolo, com rótulo "Teste do suporte": é a primeira coisa que o usuário imprime.
- **Sem recusa nova:** `suporte_guia` não chama `erro()`; o que poderia dar peça errada já é barrado no `calcular()` (porca alta para o fundo). A função confere medida não finita ou não positiva e a ordem das larguras (bolso < corpo < base), fundo menor que a altura, porca dentro do ressalto.
- **Posição de impressão:** o suporte nasce de X = 0 a `sup_comp`; `emPosicaoDeImpressao` centra (D45).
- **Resultado (2026-12-07):** 1504 testes. Suporte e corpo de prova dentro da tolerância da D44 nas 19 variações na primeira execução, e iguais aos STL das duas janelas. O sextavado de 6 lados sai na mesma fase do Blender (regra `ortogonal`, D43). A caixa envolvente do prisma em `EIXO_X` tem erro de 3e-9 mm (transformação em precisão simples no Manifold); os testes de forma comparam com 6 casas. No build com CSP: oito peças na caixa de seleção, suporte em 22 ms, console sem mensagens. Custo: o teste de memória por peça (300 gerações de cada uma) levou a suíte de 7 s para 29 s; aceito por ora, rever na F4.7 se a travessa pesar mais. Não conferido: Baixar STL dessas peças (não baixei arquivo na máquina), fatiador, encaixe real de porca e perfil (é para isso que o corpo de prova existe).

### D48 — Travessa: segmentos, pedido ao worker e divisão da tarefa (F4.6, 2026-12-07)

- **Tarefa dividida em três ciclos** (contas; geometria; protocolo e página), cada um com teste e commit próprios. A travessa é a maior função do gerar.py e a única peça que sai em vários STL.
- **Agrupamento igual ao do `construir(g)`:** segmentos com as mesmas pontas e as mesmas estações (posição local arredondada a 0,001 mm, com o `round()` do Python: valor binário exato, empate para o par) viram um STL só, `travessa_1`, `travessa_2`... na ordem em que aparecem da esquerda para a direita. A geometria usa as posições arredondadas, como no gerar.py (é a chave do grupo que vai para `travessa()`).
- **Lista de peças da configuração:** função pura `pecasDaConfiguracao(g)` que devolve, na ordem do `construir(g)`, nome de arquivo, quantidade e observação de cada peça (ponteira, passador, suporte, travessas, emenda se houver mais de um segmento, tambor, roldana, sapata, cunho, teste do suporte). Serve agora à caixa de seleção e ao teste contra a referência, e depois ao zip e à lista de peças (fase 5).
- **Pedido ao worker:** `PECAS` ganha `travessa` e `emenda_travessa`; o pedido e a resposta de `travessa` levam `segmento` (inteiro de 1 a `MAX_SEGMENTOS`), conferido dos dois lados; para as outras peças o campo não pode vir. O worker recalcula os grupos e recusa segmento que a configuração não tem. Alternativa descartada: nomes livres do tipo `travessa_7` no campo `peca` (texto de fora virando nome de peça e de arquivo; um inteiro com teto é mais fácil de validar).
- **Orelha sem espaço:** `posicao_orelha` chama `erro("segmento de travessa sem espaco para a orelha de fixacao na verga")` durante a construção. Mesmo tratamento da recusa dos rasgos (D45): conta pura fora do Manifold, medida por varredura, e levada ao diagnóstico da página se for atingível.
- **P19 (malha aberta no Blender em 5 variações):** a comparação de medida usa só as peças que o Blender fechou; nas outras o teste exige malha fechada e sólido único do lado da aplicação e registra a diferença de volume, sem tolerância.
- **F4.6a, resultado (2026-12-07):** `web/src/geometria/segmentos.ts`, sem Manifold. Nas 19 variações os grupos (`travessa_N`, quantidade) e a lista inteira de peças (arquivo, quantidade, ordem) saem iguais aos do `construir(g)` do Blender. `round(x, 3)` do Python feito com `fixo` (BigInt, empate para o par), conferido em empates exatos. A observação de cada peça não entrou na lista: fica para a fase 5, junto do texto da `lista_pecas.md`. **Recusa da orelha não atingida:** duas varreduras com `calcular()` e as contas da aplicação (vão de 300 a 6000 mm, 0 a 7 cabos, peça de 100 a 400 mm, com e sem dilatação, cordões normais e grossos): 10 251 configurações aceitas, nenhuma sem lugar para a orelha (o cálculo já mantém as emendas a 22 mm das estações e segmentos de 90 mm ou mais). Não é prova de que nunca acontece: a conta fica no diagnóstico da página (`recusaDePeca`, depois da recusa dos rasgos, na ordem do `construir(g)`), testada com geometria forçada. Sem caso em `RECUSAS` da referência, por não haver configuração que a provoque. 1588 testes.
- **Limpeza da malha extraída (decidido na F4.6b, 2026-12-07):** nas tampas das pontas da travessa o Manifold deixa uma aba de área zero: dois triângulos opostos sobre os mesmos três pontos alinhados (o canto de um bloco cai exatamente sobre uma diagonal da triangulação da tampa). O sólido é válido para o Manifold, mas pela posição dos vértices quatro faces dividem a mesma aresta, e um fatiador ou o conferidor de arestas acusa malha aberta. `simplify`, `asOriginal` e `setTolerance` do Manifold não tiram a aba (testado). Solução: `limparMalha` em `malha.ts` funde vértices de mesma posição (float32, `-0` tratado como `+0`), tira triângulo com vértice repetido e tira abas aos pares (mesmo trio, sentidos opostos); `malhaFechada` confere que cada aresta dirigida aparece uma vez e tem a inversa; `malhaParaImprimir` faz as duas coisas e recusa ("a malha da peça não fechou") em vez de entregar STL aberto. Vale para todas as peças (`gerarPeca`) e para as comparações dos testes. Alternativas descartadas: deslocar o bloco alguns micrômetros (peça diferente da do gerar.py e conserto só desse caso); aceitar a aba (STL com aresta de quatro faces). Volume e área não mudam (a aba tem área zero).
- **F4.6b, resultado (2026-12-07):** `web/src/geometria/travessa.ts` (`travessa`, `emendaDaTravessa`), porte na ordem do gerar.py. Todo segmento de toda variação (108 casos) sai fechado e em um sólido só; onde o Blender fechou a malha, volume e área dentro da tolerância da D44; iguais aos STL das duas janelas (relativo 1e-5, caixa 1e-4 mm). Emenda igual à do Blender e aos STL. Nos 5 casos de P19 a malha da aplicação fecha; a diferença de volume para a peça aberta do Blender fica abaixo de 1e-3 relativo. Sem vazamento em 100 gerações. 1752 testes; suíte em cerca de 32 s. Não conferido: fatiador; causa da malha aberta do lado do Blender (P19 continua aberta para o gerar.py).
