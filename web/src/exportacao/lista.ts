/**
 * `lista_pecas.md`: o texto que o `escrever_lista()` do gerar.py grava, com as
 * mesmas seções, o mesmo texto (sem acento) e os mesmos formatos de número.
 * Os gabaritos, que só a aplicação tem, vão numa seção própria no fim. Ver D58.
 */
import { GABARITOS } from "../geometria/protocolo";
import type { NomeGabarito, PecaPedida } from "../geometria/protocolo";
import { arquivoDaPedida, pedidaDaLista, segmentosDaTravessa } from "../geometria/segmentos";
import type { Geometria } from "../nucleo/calcular";
import type { CodigoAviso } from "../nucleo/calculo/erros";
import type { PecaDaLista } from "../geometria/segmentos";
import { RENDIMENTO_ROLDANA } from "../nucleo/calculo/estimativas";
import { fixo, geral, graus } from "../nucleo/calculo/python";
import type { TamanhoNaMesa } from "./mesa";
import { PASTA_DOS_GABARITOS } from "./pacote";
import type { MedidaDaPeca } from "./pacote";
import type { ArquivoDoZip } from "./zip";

/** Texto exato de cada `aviso()` do `calcular()` do gerar.py. */
export function textoDoAvisoDaLista(codigo: CodigoAviso, g: Geometria): string {
  switch (codigo) {
    case "pino_folgado_no_perfil":
      return (
        `pino com ${fixo(g.folga_pino, 1)} mm de folga por lado no perfil U: vai bater com vento; ` +
        "aumente ponteira.pino_diametro"
      );
    case "flecha_por_vento":
      return `flecha por vento estimada ${fixo(g.flecha_vento, 1)} mm por lamina fechada; aumente vao.cabos`;
    case "flecha_por_peso":
      return `flecha por peso proprio estimada ${fixo(g.flecha_peso, 1)} mm; aumente vao.cabos`;
    case "fresta_pequena":
      return `passagem de ar de apenas ${fixo(g.fresta, 1)} mm com laminas abertas`;
    case "cabo_cede_com_vento":
      return (
        `com vento de ${geral(g.pressao_vento)} Pa e laminas fechadas cada cabo cede cerca de ` +
        `${fixo(g.flecha_cabo, 0)} mm no meio da altura: recolher a persiana antes de vento forte`
      );
    case "puxada_pesada":
      return (
        `puxada estimada de ${fixo(g.forca_puxar, 0)} kgf para recolher a cortina de ` +
        `${fixo(g.massa_cortina, 1)} kg: ` +
        "montar um moitao 2:1 nos cordoes de elevacao (ver ferragens) para cair pela metade"
      );
    case "mais_fundo_que_o_vao":
      return (
        `o conjunto ocupa ${fixo(g.prof, 0)} mm de profundidade, mais que o vao ` +
        `(${String(g.D)} mm); vai sobressair`
      );
  }
}

/** Uma linha da tabela de peças: o que a lista diz de um STL. */
export interface LinhaDePeca {
  pedida: PecaPedida;
  /** Quantas imprimir (o corpo de prova conta 1, como no gerar.py). */
  quantidade: number;
  tamanho: TamanhoNaMesa;
  /** Massa de uma unidade, g. */
  massa: number;
}

export type CamposDaMassa = Pick<Geometria, "casca" | "infill" | "dens">;

/** `massa_impressa` do gerar.py, em gramas: casca maciça mais miolo com preenchimento. */
export function massaImpressa(g: CamposDaMassa, volume: number, area: number): number {
  if (!(Number.isFinite(volume) && volume > 0 && Number.isFinite(area) && area > 0)) {
    throw new Error("volume e área da peça devem ser números positivos");
  }
  const casca = Math.min(volume, area * g.casca);
  return ((casca + (volume - casca) * g.infill) * g.dens) / 1000;
}

/** O corpo de prova tem quantidade 0 no `construir(g)` e 1 na lista. */
export function quantidadeAImprimir(pedida: PecaPedida, quantidade: number): number {
  return arquivoDaPedida(pedida).startsWith("teste_") ? 1 : quantidade;
}

const OBSERVACAO_DO_GABARITO: Record<NomeGabarito, string> = {
  gabarito_corte: "desliza pela regua de forro; guia o estilete no corte da tira",
  gabarito_passo: "pente que segura as laminas no passo ao amarrar os cordoes de espacamento",
  gabarito_batente: "batente de ponta da tira para medir a posicao dos passadores",
  gabarito_berco: "berco que segura o passador no lugar e no esquadro durante a colagem",
  guia_furo_fundo: "guia da broca nos furos do fundo do perfil U (suportes)",
  guia_furo_aba: "guia da broca nos furos das abas do perfil U (linguas da travessa)",
  calco_dilatacao: "calco entre a ponteira e a boca do perfil U ao ajustar os parafusos de pressao",
};

/** A coluna Observacao: o texto do `construir(g)` do gerar.py para cada peça. */
export function observacaoDaPeca(pedida: PecaPedida, g: Parameters<typeof segmentosDaTravessa>[0]): string {
  switch (pedida.peca) {
    case "ponteira":
      return "boca do bolso na mesa, pino para cima; colar na tira";
    case "passador":
      return "anel na mesa; enfiar na tira antes das ponteiras e colar em cada estacao";
    case "suporte_guia":
      return "abraca o perfil U; base na mesa";
    case "travessa": {
      const grupo = segmentosDaTravessa(g).grupos.find((x) => x.segmento === pedida.segmento);
      if (grupo === undefined) {
        throw new Error(`a configuração não tem o segmento de travessa ${pedida.segmento}`);
      }
      const partes: string[] = [];
      if (grupo.pontaEsq) partes.push("ponta esquerda, saida dos cordoes");
      if (grupo.pontaDir) partes.push("ponta direita");
      if (grupo.estacoes.length > 0) partes.push(`${grupo.estacoes.length} estacao(oes)`);
      partes.push(`posicao ${grupo.posicoes.join(", ")} a partir da esquerda`);
      return partes.join("; ");
    }
    case "emenda_travessa":
      return "colar no fundo, por dentro da emenda";
    case "tambor":
      return "1 por estacao e 1 de comando";
    case "roldana":
      return "1 por estacao e 1 de saida; imprimir deitada";
    case "sapata":
      return "entre parafuso de pressao e parede";
    case "cunho":
      return "um para os cordoes de elevacao, um para o de inclinacao";
    case "teste_suporte":
      return "teste de porca e de encaixe do perfil U";
    default:
      return OBSERVACAO_DO_GABARITO[pedida.peca];
  }
}

function ehGabarito(pedida: PecaPedida): boolean {
  return (GABARITOS as readonly string[]).includes(pedida.peca);
}

const CABECALHO_DA_TABELA = [
  "| Arquivo | Qtd | Tamanho na mesa (mm) | Massa unitaria (g) | Massa total (g) | Observacao |",
  "|---|---|---|---|---|---|",
];

function linhaDaTabela(peca: LinhaDePeca, g: Geometria, pasta: string): string {
  const [x, y, z] = peca.tamanho;
  return (
    `| \`${pasta}${arquivoDaPedida(peca.pedida)}.stl\` | ${peca.quantidade} | ` +
    `${fixo(x, 0)} x ${fixo(y, 0)} x ${fixo(z, 0)} | ${fixo(peca.massa, 1)} | ` +
    `${fixo(peca.quantidade * peca.massa, 0)} | ${observacaoDaPeca(peca.pedida, g)} |`
  );
}

/** Filamento e custo de uma lista de peças: os números das seções Custo e Filamento. */
export interface FilamentoDaLista {
  /** Peças da persiana, sem perda, kg. */
  readonly pecas_kg: number;
  /** Com a perda prevista (`g.perda`), kg. */
  readonly total_kg: number;
  /** `total_kg` ao preço do quilo, R$. */
  readonly custo: number;
  /** Forro + perfil + filamento, R$. */
  readonly custo_total: number;
}

export type CamposDoFilamento = Pick<
  Geometria,
  "perda" | "preco_kg" | "custo_forro" | "custo_perfil"
>;

/**
 * A conta de filamento do `escrever_lista()` do gerar.py, num lugar só: a
 * lista do zip e o resumo da página usam esta função. Os gabaritos podem vir
 * em qualquer posição e não entram na soma. Lança se a lista não tiver peça
 * da persiana ou trouxer quantidade ou massa inválida.
 */
export function filamentoDaLista(
  g: CamposDoFilamento,
  pecas: readonly LinhaDePeca[],
): FilamentoDaLista {
  const daPersiana = pecas.filter((peca) => !ehGabarito(peca.pedida));
  if (daPersiana.length === 0) throw new Error("lista sem peças da persiana");
  for (const peca of pecas) {
    if (!(Number.isInteger(peca.quantidade) && peca.quantidade >= 1)) {
      throw new Error(`quantidade inválida na lista: ${arquivoDaPedida(peca.pedida)}`);
    }
    if (!(Number.isFinite(peca.massa) && peca.massa > 0)) {
      throw new Error(`massa inválida na lista: ${arquivoDaPedida(peca.pedida)}`);
    }
  }
  let gramas = 0;
  for (const peca of daPersiana) gramas += peca.quantidade * peca.massa;
  const pecas_kg = gramas / 1000;
  const total_kg = pecas_kg * (1 + g.perda);
  const custo = total_kg * g.preco_kg;
  return { pecas_kg, total_kg, custo, custo_total: g.custo_forro + g.custo_perfil + custo };
}

/**
 * O texto de `lista_pecas.md`. `avisos` são os códigos que o cálculo emitiu;
 * `pecas` são as linhas da tabela, na ordem do `construir(g)`, e podem trazer
 * gabaritos em qualquer posição: eles saem numa seção à parte e não entram
 * no filamento nem no custo.
 */
export function textoDaLista(
  g: Geometria,
  avisos: readonly CodigoAviso[],
  pecas: readonly LinhaDePeca[],
): string {
  const { pecas_kg, total_kg, custo, custo_total } = filamentoDaLista(g, pecas);
  const daPersiana = pecas.filter((peca) => !ehGabarito(peca.pedida));
  const gabaritos = pecas.filter((peca) => ehGabarito(peca.pedida));

  const linhas: string[] = [];
  // Como o `t.append` do Python: um item pode trazer quebras de linha.
  const t = (texto: string) => {
    linhas.push(...texto.split("\n"));
  };
  const f = fixo;
  const n_est = g.est.length;
  const menos = Math.min(g.afast - g.afast_min, g.canal - 3.5 - g.ponta_max);
  const mais = g.engate_min - 4;
  const area_pintura = (2 * g.n_lam * g.c * g.Lf) / 1e6;
  const perfil = `${geral(g.u_larg)} x ${geral(g.u_alt)} x ${geral(g.u_par)} mm`;

  t(`# Persiana \`${g.nome}\`\n`);
  t(
    `Vao: ${String(g.W)} x ${String(g.H)} x ${String(g.D)} mm (largura x altura x profundidade), ` +
      `lamina inteira com ${g.ncabos} cabo(s) guia\n`,
  );
  t("## Resumo\n");
  t(
    `- Laminas: ${g.n_lam}, tiras de forro de ${geral(g.c)} x ${geral(g.t)} mm ` +
      `cortadas com ${f(g.Lf, 0)} mm`,
  );
  t(
    `- Estacoes por lamina: ${n_est} (cordoes de espacamento e de elevacao), ` +
      `${g.ncabos} delas com cabo guia; apoios contra o vento a cada ${f(g.vao_vento, 0)} mm`,
  );
  t(`- Passo entre laminas: ${f(g.passo, 2)} mm`);
  t(
    `- Inclinacao: de 0 (aberta, horizontal) a ${f(graus(g.fech), 0)} graus (fechada, ` +
      `sobreposicao de ${f(g.sobrep, 1)} mm)`,
  );
  t(`- Sol direto: totalmente barrado a partir de ${f(g.ang_sol, 0)} graus de inclinacao`);
  t(
    `- Passagem de ar aberta: ${f(g.fresta, 1)} mm livres por passo ` +
      `(${f((100 * g.fresta) / g.passo, 0)}% do passo); ver \`preview_corte_aberta.png\``,
  );
  t(
    `- Guias: perfil U de aluminio ${perfil}, ` +
      `${g.n_sup} suportes impressos por lado; pino com ${f(g.folga_pino, 2)} mm de folga por lado`,
  );
  t(`- Travessa: ${g.nt} segmento(s) de ${f(g.Ltseg, 1)} mm`);
  t(
    `- Recolhida: pilha de ${f(g.pilha, 0)} mm; do topo do vao ate a base da pilha ` +
      `${f(g.obstrucao, 0)} mm (${f((100 * g.obstrucao) / g.H, 1)}% da altura)`,
  );
  t(`- Fresta sob a lamina inferior, baixada e fechada: cerca de ${f(g.z0 - g.meia + 3, 0)} mm`);
  t(`- Profundidade ocupada: ${f(g.prof, 0)} mm (laminas girando, travessa e orelhas de fixacao)`);
  t(
    `- Ajuste de largura do vao: de ${f(g.W - 2 * menos, 0)} a ${f(g.W + 2 * mais, 0)} mm, ` +
      "pelos parafusos de pressao",
  );
  t(
    `- Dilatacao prevista da lamina: ${f(g.dilat, 1)} mm entre frio e sol pleno; montar em ` +
      `temperatura amena deixando ${f(g.folga_p, 1)} mm entre cada ponteira e a boca do perfil U`,
  );
  t(
    `- Flecha estimada da lamina: ${f(g.flecha_peso, 1)} mm por peso proprio (aberta), ` +
      `${f(g.flecha_vento, 1)} mm por vento de ${geral(g.pressao_vento)} Pa (fechada); sem fluencia`,
  );
  if (g.ncabos !== 0) {
    t(
      `- Cabo guia com ${geral(g.tensao)} N de tensao: cede cerca de ${f(g.flecha_cabo, 0)} mm no meio da ` +
        `altura com vento de ${geral(g.pressao_vento)} Pa e laminas fechadas; a lamina acompanha`,
    );
    t(
      `- Carga permanente dos cabos na verga e no peitoril: ${geral(g.ncabos * g.tensao)} N no total`,
    );
  }
  t(
    `- Peso estimado da cortina: ${f(g.massa_cortina, 1)} kg; puxada para recolher: cerca de ` +
      `${f(g.forca_puxar, 0)} kgf direto, ${f(g.forca_puxar / 2 / RENDIMENTO_ROLDANA, 0)} kgf com moitao 2:1`,
  );
  t("");
  t("## Custo estimado\n");
  t(`- Forro de PVC: ${g.caixas} caixa(s) a R$ ${f(g.preco_caixa, 2)} = R$ ${f(g.custo_forro, 2)}`);
  t(
    `- Perfil U de aluminio: ${g.barras} barra(s) a R$ ${f(g.preco_barra, 2)} = R$ ${f(g.custo_perfil, 2)}`,
  );
  t(`- Filamento: ${f(total_kg, 2)} kg a R$ ${f(g.preco_kg, 2)} por kg = R$ ${f(custo, 2)}`);
  t(`- **Forro + perfil + filamento: R$ ${f(custo_total, 2)}**`);
  t(
    "- Fora desta soma: cabos e ancoragens, vareta do eixo, reforco da lamina inferior, cordoes, " +
      "parafusos, cola, tinta e frete\n",
  );
  t("## Forro de PVC: compra e corte\n");
  t(
    `- Comprar ${g.reguas} regua(s) de ${geral(g.regua_larg)} mm x ${geral(g.regua_comp)} mm x ${geral(g.t)} mm ` +
      `(${g.caixas} caixa(s) de ${g.reguas_caixa})`,
  );
  t(
    `- Cortar cada regua em ${g.pedacos} pedaco(s) de ${f(g.Lf, 0)} mm; ` +
      `sobra ${f(g.regua_comp - g.pedacos * (g.Lf + 3), 0)} mm por regua`,
  );
  if (g.tiras > 1) {
    t(
      `- Cortar cada pedaco no comprimento em ${g.tiras} tira(s) de ${geral(g.c)} mm de largura, ` +
        "tirando o macho e a aba de pregar",
    );
    t(
      `- A borda cortada fica aberta: fechar com arremate em U de forro de ${geral(g.t)} mm ` +
        `(cerca de ${f((g.n_lam * g.Lf) / 1000, 0)} m) ou com fita de aluminio`,
    );
  }
  t(
    `- Rendimento: ${g.pedacos * g.tiras} laminas por regua; sobram ` +
      `${g.reguas * g.pedacos * g.tiras - g.n_lam} laminas de reserva`,
  );
  t(
    "- Medir a regua comprada: se largura ou espessura da tira forem diferentes de " +
      `${geral(g.c)} x ${geral(g.t)} mm, ajustar \`lamina.largura\` e \`lamina.espessura\` e gerar de novo`,
  );
  t(
    "- Posicao dos passadores em cada tira, medida da ponta esquerda da tira ate a fenda dos cordoes: " +
      g.est.map(([x]) => f(x - g.xe - g.pf - 0.5, 0)).join(", ") +
      " mm",
  );
  t("- Com cada passador colado, abrir os rasgos nas duas cascas do forro usando as placas como gabarito");
  t(`- Pintura (opcional, so cor clara): ${f(area_pintura, 1)} m2 somando as duas faces\n`);
  t("## Filamento\n");
  t(
    `- Pecas: ${f(pecas_kg, 2)} kg (casca de ${geral(g.casca)} mm, ` +
      `preenchimento ${geral(100 * g.infill)}%)`,
  );
  t(`- Perda prevista (${geral(100 * g.perda)}%: brim, purga, falhas): ${f(total_kg - pecas_kg, 2)} kg`);
  t(`- **Total estimado: ${f(total_kg, 2)} kg**`);
  t("- Estimativa geometrica; o fatiador da o valor exato por peca\n");
  if (avisos.length > 0) {
    t("## Avisos\n");
    for (const codigo of avisos) t(`- ${textoDoAvisoDaLista(codigo, g)}`);
    t("");
  }
  t("## Pecas impressas\n");
  for (const linha of CABECALHO_DA_TABELA) t(linha);
  for (const peca of daPersiana) t(linhaDaTabela(peca, g, ""));
  t("\n## Ferragens\n");
  const d = geral(g.d_pressao);
  const pressao = 4 * g.n_sup; // ferragens.pressao e ferragens.parede (gerar.py, construir)
  const parede = 4 * g.n_sup;
  t(
    `- ${g.barras} barra(s) de perfil U de aluminio ${perfil}; ` +
      `cortar 2 pedacos de ${f(g.Hg, 0)} mm (guias)`,
  );
  t(
    `- ${2 * g.n_sup} parafusos autoatarraxantes 3,5 x 9,5 mm cabeca panela (perfil U nos suportes, ` +
      "pelo fundo do canal; furar o perfil com broca de 3,5 mm)",
  );
  t(`- ${pressao} parafusos sem cabeca (allen) M${d} x 16 inox, e ${pressao} porcas M${d}`);
  t(
    `- ${parede} parafusos de ${geral(g.d_parede)} mm cabeca panela, comprimento ` +
      `>= ${f(g.afast + g.g_fundo + 35, 0)} mm, com buchas (suportes da guia)`,
  );
  t(
    `- ${2 * g.nt} parafusos de ${geral(g.d_parede)} x 50 mm cabeca panela com buchas ` +
      "(orelhas da travessa na verga)",
  );
  t("- 2 parafusos autoatarraxantes 4 x 16 mm inox (linguas da travessa; furar as abas do perfil U com 4,5 mm)");
  t(`- 1 vareta lisa de aluminio de ${geral(g.eixo)} mm com ${f(g.Lt - 12, 0)} mm (eixo de inclinacao)`);
  t(`- ${n_est + 1} parafusos autoatarraxantes 3,5 x 9,5 mm (trava dos tambores no eixo)`);
  t(`- ${n_est} parafusos autoatarraxantes 3 x 16 mm e 1 de 3 x 20 mm (eixos das roldanas)`);
  if (g.lastro_kg_m > 0) {
    t(
      `- 1 perfil de reforco de cerca de ${geral(g.lastro_kg_m)} kg/m e ${geral(g.lastro_esp)} mm de altura, com ` +
        `${f(g.Lf - 2 * g.bolso - 10, 0)} mm, colado sob a lamina inferior perto da borda interna, ` +
        "fora da linha dos cabos (cantoneira de aluminio: leve e rigida)",
    );
  }
  if (g.ncabos !== 0) {
    t(`- ${g.ncabos} cabo(s) de aco inox de ${geral(g.cabo)} mm com ${f(g.H + 700, 0)} mm cada`);
    t(
      `- ${3 * g.ncabos} chumbadores metalicos com olhal M6 (por cabo: 1 na verga, 2 no peitoril). ` +
        "Bucha de plastico nao serve: a carga e permanente e de arrancamento",
    );
    t(
      `- ${g.ncabos} esticador(es) gancho-olhal M5, deitado(s) no peitoril: o cabo desce, passa pelo ` +
        "olhal do pe e segue rente ao peitoril ate o esticador, preso ao segundo olhal",
    );
    t(`- ${4 * g.ncabos} grampos (clips) para cabo de ${geral(g.cabo)} mm e ${2 * g.ncabos} sapatilhas`);
  }
  t("- 4 parafusos 4 x 30 mm com buchas (2 cunhos)");
  const comp_esp = n_est * 2 * (g.H + 400) + 2 * g.H + 600;
  let comp_elev = 0;
  for (const [x] of g.est_local) comp_elev += g.H + x + g.H + 800;
  t(
    `- Cordao de poliester trancado de ${geral(g.cord_esp)} mm: ${f(comp_esp / 1000, 0)} m ` +
      "(espacamento e comando)",
  );
  t(
    `- Cordao de poliester trancado de ${geral(g.cord_elev)} mm: ${f(comp_elev / 1000, 0)} m (elevacao); ` +
      `${n_est} arruelas para os nos sob a lamina inferior`,
  );
  if (g.forca_puxar > 6) {
    t(
      "- Moitao 2:1: 2 roldanas pequenas de varal com olhal e 1 mosquetao; juntar os cordoes de " +
        "elevacao numa argola e puxar por um cordao unico que passa pela roldana presa na argola",
    );
  }
  t(
    "- Cola: cianoacrilato ou epoxi para ponteiras, passadores e emendas; cianoacrilato para travar " +
      "os cordoes nas fendas",
  );
  if (gabaritos.length > 0) {
    let gramasDosGabaritos = 0;
    for (const peca of gabaritos) gramasDosGabaritos += peca.quantidade * peca.massa;
    t("\n## Gabaritos (so da aplicacao web)\n");
    t(
      "Ajudam a cortar, colar e furar; nao ficam na persiana. Fora do filamento e do custo acima: " +
        `somam ${f(gramasDosGabaritos / 1000, 2)} kg de pecas.\n`,
    );
    for (const linha of CABECALHO_DA_TABELA) t(linha);
    for (const peca of gabaritos) t(linhaDaTabela(peca, g, `${PASTA_DOS_GABARITOS}/`));
  }
  return `${linhas.join("\n")}\n`;
}

/** Nome da lista dentro do zip, na raiz, como em `saida/<nome>/`. */
export const ARQUIVO_DA_LISTA = "lista_pecas.md";

/**
 * As linhas da tabela a partir do que o pacote mediu. `itens` são as peças e
 * gabaritos da configuração, com as quantidades, na ordem em que foram
 * pedidos; lança se as medidas não forem das mesmas peças.
 */
export function linhasDasMedidas(
  g: CamposDaMassa,
  itens: readonly PecaDaLista[],
  medidas: readonly MedidaDaPeca[],
): LinhaDePeca[] {
  if (itens.length !== medidas.length) {
    throw new Error("lista de peças e medidas com tamanhos diferentes");
  }
  return itens.map((item, i) => {
    const pedida = pedidaDaLista(item);
    const medida = medidas[i]!;
    if (arquivoDaPedida(medida.pedida) !== arquivoDaPedida(pedida)) {
      throw new Error(`medida de outra peça no lugar de ${arquivoDaPedida(pedida)}`);
    }
    return {
      pedida,
      quantidade: quantidadeAImprimir(pedida, item.quantidade),
      tamanho: medida.tamanho,
      massa: massaImpressa(g, medida.volume, medida.area),
    };
  });
}

/**
 * Filamento e custo a partir do que o pacote mediu: os mesmos números que a
 * lista do mesmo pacote traz (mesmas linhas, mesma conta).
 */
export function filamentoDasMedidas(
  g: CamposDaMassa & CamposDoFilamento,
  itens: readonly PecaDaLista[],
  medidas: readonly MedidaDaPeca[],
): FilamentoDaLista {
  return filamentoDaLista(g, linhasDasMedidas(g, itens, medidas));
}

/** Os arquivos do zip de uma janela: os STL do pacote e, por último, a lista. */
export function arquivosComLista(
  g: Geometria,
  avisos: readonly CodigoAviso[],
  itens: readonly PecaDaLista[],
  arquivos: readonly ArquivoDoZip[],
  medidas: readonly MedidaDaPeca[],
): ArquivoDoZip[] {
  const texto = textoDaLista(g, avisos, linhasDasMedidas(g, itens, medidas));
  return [...arquivos, { nome: ARQUIVO_DA_LISTA, bytes: new TextEncoder().encode(texto) }];
}
