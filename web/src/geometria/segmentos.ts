/**
 * Contas da travessa sem geometria: como os segmentos se agrupam em arquivos
 * (`construir(g)` do gerar.py), onde ficam as orelhas de cada segmento
 * (`posicao_orelha`) e a lista de peças de uma configuração. Servem ao worker,
 * à página e aos testes. Ver D48.
 */
import type { Geometria } from "../nucleo/calcular";
import type { Estacao } from "../nucleo/calculo/largura";
import { fixo } from "../nucleo/calculo/python";
import { MAX_SEGMENTOS, PECAS, pecaPedida } from "./protocolo";
import type { PecaPedida } from "./protocolo";

/** `round(x, 3)` do Python: valor binário exato, empate para o par. */
export function arredondar3(x: number): number {
  return Number(fixo(x, 3));
}

/** Segmentos iguais (mesmas pontas, estações na mesma posição): um STL só. */
export interface GrupoDeTravessa {
  /** 1, 2, 3... na ordem em que o grupo aparece da esquerda para a direita. */
  readonly segmento: number;
  /** `travessa_1`, `travessa_2`...: nome do STL no gerar.py. */
  readonly arquivo: string;
  /** Quantos segmentos iguais imprimir. */
  readonly quantidade: number;
  /** Posições na travessa montada, 1 = primeira a partir da esquerda. */
  readonly posicoes: readonly number[];
  readonly pontaEsq: boolean;
  readonly pontaDir: boolean;
  /** (X local da fenda dos cordões de espaçamento, tem cabo), arredondado a 0,001 mm. */
  readonly estacoes: readonly Estacao[];
}

export type CamposDosSegmentos = Pick<Geometria, "nt" | "Ltseg" | "est_local">;

export { MAX_SEGMENTOS };

/**
 * Grupos de segmentos da travessa, como o `construir(g)` do gerar.py os forma,
 * e o grupo de cada posição (`g.seg_nome`).
 */
export function segmentosDaTravessa(g: CamposDosSegmentos): {
  grupos: readonly GrupoDeTravessa[];
  /** Para cada posição (da esquerda para a direita), o número do grupo. */
  grupoDaPosicao: readonly number[];
} {
  if (!Number.isInteger(g.nt) || g.nt < 1 || g.nt > MAX_SEGMENTOS) {
    throw new Error(`travessa: número de segmentos inválido (${g.nt})`);
  }
  if (!(Number.isFinite(g.Ltseg) && g.Ltseg > 0)) {
    throw new Error("travessa: comprimento de segmento inválido");
  }
  interface EmFormacao {
    segmento: number;
    quantidade: number;
    posicoes: number[];
    pontaEsq: boolean;
    pontaDir: boolean;
    estacoes: Estacao[];
  }
  const porChave = new Map<string, EmFormacao>();
  const grupoDaPosicao: number[] = [];
  for (let k = 0; k < g.nt; k++) {
    const xIni = k * g.Ltseg;
    const estacoes: Estacao[] = [];
    for (const [x, cabo] of g.est_local) {
      if (xIni <= x && x < xIni + g.Ltseg) estacoes.push([arredondar3(x - xIni), cabo]);
    }
    const pontaEsq = k === 0;
    const pontaDir = k === g.nt - 1;
    // `+ 0` desfaz o zero negativo: em Python -0.0 e 0.0 são a mesma chave.
    const chave = `${pontaEsq}|${pontaDir}|${estacoes.map(([x, c]) => `${x + 0},${c}`).join(";")}`;
    let grupo = porChave.get(chave);
    if (grupo === undefined) {
      grupo = {
        segmento: porChave.size + 1,
        quantidade: 0,
        posicoes: [],
        pontaEsq,
        pontaDir,
        estacoes,
      };
      porChave.set(chave, grupo);
    }
    grupo.quantidade += 1;
    grupo.posicoes.push(k + 1);
    grupoDaPosicao.push(grupo.segmento);
  }
  const grupos = [...porChave.values()].map((grupo) => ({
    ...grupo,
    arquivo: `travessa_${grupo.segmento}`,
  }));
  return { grupos, grupoDaPosicao };
}

export type CamposDasOrelhas = Pick<Geometria, "tr_bloco" | "pe" | "pd">;

/** Trecho [início, fim] do comprimento do segmento onde a orelha não pode ficar. */
export type Proibido = readonly [number, number];

/** Zonas ocupadas por pontas e estações, na ordem em que `travessa()` as monta. */
export function proibidosDoSegmento(
  g: CamposDasOrelhas,
  comprimento: number,
  pontaEsq: boolean,
  pontaDir: boolean,
  estacoes: readonly Estacao[],
): Proibido[] {
  const proibidos: Proibido[] = [];
  if (pontaEsq) proibidos.push([-50.0, g.tr_bloco + 22.0]);
  if (pontaDir) proibidos.push([comprimento - g.tr_bloco - 2, comprimento + 50.0]);
  for (const [xn] of estacoes) proibidos.push([xn - g.pe, xn + g.pd]);
  return proibidos;
}

/**
 * X da orelha de fixação na verga mais perto de `alvo`, fora das zonas
 * ocupadas (`posicao_orelha` do gerar.py): candidatos de 2 em 2 mm, de 16 mm
 * de cada ponta, a 9 mm ou mais de qualquer zona. Sem candidato: `undefined`.
 */
export function posicaoDaOrelha(
  comprimento: number,
  proibidos: readonly Proibido[],
  alvo: number,
): number | undefined {
  if (!Number.isFinite(comprimento) || !Number.isFinite(alvo)) return undefined;
  let melhor: number | undefined;
  for (let x = 16.0; x <= comprimento - 16.0; x += 2.0) {
    if (proibidos.every(([a, b]) => !(a - 9 < x && x < b + 9))) {
      if (melhor === undefined || Math.abs(x - alvo) < Math.abs(melhor - alvo)) melhor = x;
    }
  }
  return melhor;
}

export const RECUSA_DA_ORELHA = "segmento de travessa sem espaço para a orelha de fixação na verga";

export type OrelhasDoSegmento =
  | {
      ok: true;
      /** Orelha da parede externa (Y negativo), perto de 1/4 do comprimento. */
      externa: number;
      /** Orelha da parede interna (Y positivo), perto de 3/4 do comprimento. */
      interna: number;
    }
  | { ok: false; mensagem: string };

/** As duas orelhas de um segmento, ou a recusa do gerar.py. */
export function orelhasDoSegmento(
  g: CamposDasOrelhas,
  comprimento: number,
  pontaEsq: boolean,
  pontaDir: boolean,
  estacoes: readonly Estacao[],
): OrelhasDoSegmento {
  const proibidos = proibidosDoSegmento(g, comprimento, pontaEsq, pontaDir, estacoes);
  const externa = posicaoDaOrelha(comprimento, proibidos, comprimento / 4);
  const interna = posicaoDaOrelha(comprimento, proibidos, (3 * comprimento) / 4);
  if (externa === undefined || interna === undefined) {
    return { ok: false, mensagem: RECUSA_DA_ORELHA };
  }
  return { ok: true, externa, interna };
}

/**
 * Confere as orelhas de todos os grupos de segmentos de uma configuração.
 * Devolve o primeiro grupo sem espaço, ou `undefined` se todos têm.
 */
export function segmentoSemOrelha(
  g: CamposDosSegmentos & CamposDasOrelhas,
): GrupoDeTravessa | undefined {
  return segmentosDaTravessa(g).grupos.find(
    (grupo) => !orelhasDoSegmento(g, g.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes).ok,
  );
}

/** Uma linha da lista de peças a imprimir. */
export interface PecaDaLista {
  /** Nome do STL, sem extensão, como o gerar.py grava. */
  readonly arquivo: string;
  /** Quantidade do `construir(g)`; 0 no corpo de prova. */
  readonly quantidade: number;
  /** Só nas travessas: número do grupo de segmentos. */
  readonly segmento?: number;
}

export type CamposDaLista = CamposDosSegmentos & Pick<Geometria, "est" | "n_lam" | "n_sup">;

/** Peças de uma configuração, na ordem e com as quantidades do `construir(g)`. */
export function pecasDaConfiguracao(g: CamposDaLista): PecaDaLista[] {
  const nEst = g.est.length;
  const pressao = 4 * g.n_sup;
  const lista: PecaDaLista[] = [
    { arquivo: "ponteira", quantidade: 2 * g.n_lam },
    { arquivo: "passador", quantidade: nEst * g.n_lam },
    { arquivo: "suporte_guia", quantidade: 2 * g.n_sup },
  ];
  for (const grupo of segmentosDaTravessa(g).grupos) {
    lista.push({ arquivo: grupo.arquivo, quantidade: grupo.quantidade, segmento: grupo.segmento });
  }
  if (g.nt > 1) lista.push({ arquivo: "emenda_travessa", quantidade: g.nt - 1 });
  lista.push(
    { arquivo: "tambor", quantidade: nEst + 1 },
    { arquivo: "roldana", quantidade: nEst + 1 },
    { arquivo: "sapata", quantidade: pressao },
    { arquivo: "cunho", quantidade: 2 },
    { arquivo: "teste_suporte", quantidade: 0 },
  );
  return lista;
}

/**
 * A linha da lista como peça que se pode pedir ao worker. Lança se o nome não
 * é de peça do protocolo: a lista e o protocolo têm de andar juntos.
 */
export function pedidaDaLista(item: PecaDaLista): PecaPedida {
  if (item.segmento !== undefined) return pecaPedida("travessa", item.segmento);
  const peca = PECAS.find((nome) => nome === item.arquivo);
  if (peca === undefined) throw new Error(`peça fora do protocolo: ${item.arquivo}`);
  return pecaPedida(peca);
}

/** Nome do STL de uma peça pedida, sem extensão, como o gerar.py grava. */
export function arquivoDaPedida(pedida: PecaPedida): string {
  return pedida.peca === "travessa" ? `travessa_${pedida.segmento}` : pedida.peca;
}
