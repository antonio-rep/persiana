/**
 * Contas dos gabaritos, sem geometria: medidas de cada um e se cabe na
 * impressora. Gabaritos são peças só da aplicação web (não existem no
 * gerar.py): ficam fora de `pecasDaConfiguracao`. Ver D50.
 */
import type { Geometria } from "../nucleo/calcular";
import type { Config } from "../nucleo/config";
import type { NomeGabarito } from "./protocolo";
import type { PecaDaLista } from "./segmentos";

/** Espessura da placa que apoia sobre a face do forro, mm. Guia a lâmina do estilete. */
export const PLACA_DO_GABARITO = 6;
/** Espessura do batente que encosta na borda do forro, mm. */
export const BATENTE_DO_GABARITO = 5;
/** Quanto o batente fica mais curto que a espessura do forro, para não arrastar na bancada, mm. */
export const ALIVIO_DO_BATENTE = 0.5;
/** Largura da fenda: lâmina de estilete de 0,5 mm mais folga de impressão, mm. */
export const LARGURA_DA_FENDA = 0.8;
/** Comprimento da fenda, fechada nas duas pontas, mm. Lâmina de 18 mm com sobra. */
export const COMPRIMENTO_DA_FENDA = 30;
/** Placa além da última fenda, mm. */
export const MARGEM_DO_GABARITO = 15;
/** Comprimento do gabarito ao longo da régua, se a impressora deixar, mm. */
export const COMPRIMENTO_DO_GABARITO = 150;
/** Menor distância entre os centros das duas fendas, mm. */
export const DISTANCIA_MINIMA_ENTRE_FENDAS = 5;

/** O que o gabarito de corte usa: de `g`, com os nomes do gerar.py, e a apara da configuração. */
export interface CamposDoGabaritoDeCorte {
  /** `lamina.largura`: largura da tira. */
  readonly c: number;
  /** `lamina.espessura`. */
  readonly t: number;
  /** `impressora.comprimento_max_peca`. */
  readonly lmax: number;
  /** `gabaritos.apara_forro`. */
  readonly apara: number;
}

export function camposDoGabaritoDeCorte(
  g: Pick<Geometria, "c" | "t" | "lmax">,
  gabaritos: Config["gabaritos"],
): CamposDoGabaritoDeCorte {
  return { c: g.c, t: g.t, lmax: g.lmax, apara: gabaritos.apara_forro };
}

export interface MedidasDoGabaritoDeCorte {
  /** Ao longo da régua (X), mm. */
  readonly comprimento: number;
  /** Do lado de fora do batente até a borda da placa (Y), mm. */
  readonly largura: number;
  /** Placa mais batente (Z, na posição de impressão), mm. */
  readonly altura: number;
  readonly alturaDoBatente: number;
  /** Centro de cada fenda, medido da face do batente que encosta no forro, mm. */
  readonly fendas: { readonly apara: number; readonly largura: number };
  /** Placa de Y = 0 (face do batente) até aqui, mm. */
  readonly fimDaPlaca: number;
}

export type ResultadoDoGabaritoDeCorte =
  | { readonly ok: true; readonly medidas: MedidasDoGabaritoDeCorte }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas do gabarito de corte do forro, ou o motivo de não dar para fazê-lo
 * com esta configuração. Não lança com números finitos; lança se algum campo
 * não for número finito e positivo (entrada que a validação não deixa passar).
 */
export function medidasDoGabaritoDeCorte(
  campos: CamposDoGabaritoDeCorte,
): ResultadoDoGabaritoDeCorte {
  for (const nome of ["c", "t", "lmax", "apara"] as const) {
    const valor = campos[nome];
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`gabarito de corte: ${nome} deve ser um número positivo`);
    }
  }
  const { c, t, lmax, apara } = campos;
  const alturaDoBatente = t - ALIVIO_DO_BATENTE;
  if (alturaDoBatente < 2) {
    return { ok: false, motivo: "forro fino demais para o batente do gabarito de corte" };
  }
  if (apara - LARGURA_DA_FENDA / 2 < 2) {
    return { ok: false, motivo: "apara pequena demais: a fenda fica colada no batente" };
  }
  if (Math.abs(c - apara) < DISTANCIA_MINIMA_ENTRE_FENDAS) {
    return {
      ok: false,
      motivo:
        "a apara e a largura da tira são quase iguais: as duas fendas do gabarito de corte se encontram",
    };
  }
  const fimDaPlaca = Math.max(c, apara) + MARGEM_DO_GABARITO;
  const largura = fimDaPlaca + BATENTE_DO_GABARITO;
  const comprimento = Math.min(COMPRIMENTO_DO_GABARITO, lmax);
  if (largura > lmax) {
    return {
      ok: false,
      motivo: "o gabarito de corte não cabe no comprimento máximo de peça da impressora",
    };
  }
  if (comprimento < COMPRIMENTO_DA_FENDA + 2 * MARGEM_DO_GABARITO) {
    return { ok: false, motivo: "impressora pequena demais para o gabarito de corte" };
  }
  return {
    ok: true,
    medidas: {
      comprimento,
      largura,
      altura: PLACA_DO_GABARITO + alturaDoBatente,
      alturaDoBatente,
      fendas: { apara, largura: c },
      fimDaPlaca,
    },
  };
}

/** Espessura do pente de passo (altura de impressão), mm. */
export const ESPESSURA_DO_PENTE = 5;
/** Largura da lombada do pente, mm. */
export const LOMBADA_DO_PENTE = 8;
/** Quanto o dente entra além da orelha do passador, mm. */
export const DENTE_ALEM_DA_ORELHA = 4;
/** Pente antes do primeiro assento e depois do último, mm. */
export const PONTA_DO_PENTE = 4;
/** Menor dente aceito entre dois assentos, mm. */
export const DENTE_MINIMO = 2;

/** Campos de `g` que o gabarito de passo usa, com os nomes do gerar.py. */
export type CamposDoGabaritoDePasso = Pick<
  Geometria,
  "passo" | "tp" | "folga" | "orelha" | "lmax"
>;

export function camposDoGabaritoDePasso(g: CamposDoGabaritoDePasso): CamposDoGabaritoDePasso {
  return { passo: g.passo, tp: g.tp, folga: g.folga, orelha: g.orelha, lmax: g.lmax };
}

export interface MedidasDoGabaritoDePasso {
  /** Quantas lâminas o pente segura de uma vez. */
  readonly assentos: number;
  /** Ao longo da pilha de lâminas (X), mm. */
  readonly comprimento: number;
  /** Lombada mais dente (Y), mm. */
  readonly largura: number;
  /** Abertura de cada assento ao longo da pilha: anel do passador mais folga, mm. */
  readonly assento: number;
  /** Dente entre dois assentos, mm. */
  readonly dente: number;
  /** Quanto o dente sai da lombada, mm. */
  readonly profundidade: number;
  /** Início (X) de cada assento, mm. Vizinhos ficam a `passo` um do outro. */
  readonly inicios: readonly number[];
}

export type ResultadoDoGabaritoDePasso =
  | { readonly ok: true; readonly medidas: MedidasDoGabaritoDePasso }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas do pente que segura lâminas vizinhas a `passo` uma da outra, ou o
 * motivo de não dar para fazê-lo. Lança se algum campo não for número finito e
 * positivo.
 */
export function medidasDoGabaritoDePasso(
  campos: CamposDoGabaritoDePasso,
): ResultadoDoGabaritoDePasso {
  for (const nome of ["passo", "tp", "folga", "orelha", "lmax"] as const) {
    const valor = campos[nome];
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`gabarito de passo: ${nome} deve ser um número positivo`);
    }
  }
  const { passo, tp, folga, orelha, lmax } = campos;
  const assento = tp + 2 * folga;
  const dente = passo - assento;
  if (dente < DENTE_MINIMO) {
    return { ok: false, motivo: "as lâminas ficam juntas demais para o dente do gabarito de passo" };
  }
  const livre = lmax - 2 * PONTA_DO_PENTE - assento;
  const assentos = livre < 0 ? 0 : Math.floor(livre / passo) + 1;
  if (assentos < 2) {
    return {
      ok: false,
      motivo:
        "o passo entre lâminas é grande demais para um gabarito de passo com dois assentos no comprimento máximo de peça da impressora",
    };
  }
  const inicios = Array.from({ length: assentos }, (_, i) => PONTA_DO_PENTE + i * passo);
  const profundidade = orelha + DENTE_ALEM_DA_ORELHA;
  return {
    ok: true,
    medidas: {
      assentos,
      comprimento: (assentos - 1) * passo + assento + 2 * PONTA_DO_PENTE,
      largura: LOMBADA_DO_PENTE + profundidade,
      assento,
      dente,
      profundidade,
      inicios,
    },
  };
}

/** Campos de `g` que os gabaritos usam. */
export type CamposDosGabaritos = Pick<Geometria, "c" | "t" | "lmax"> & CamposDoGabaritoDePasso;

/** Gabarito que a configuração não permite fazer, e por quê. */
export interface GabaritoRecusado {
  readonly arquivo: NomeGabarito;
  readonly motivo: string;
}

/**
 * Gabaritos de uma configuração: os que dá para imprimir, com a quantidade, e os
 * que não dá, com o motivo. Gabarito recusado não impede o resto do projeto.
 */
export function gabaritosDaConfiguracao(
  g: CamposDosGabaritos,
  gabaritos: Config["gabaritos"],
): { pecas: PecaDaLista[]; recusados: GabaritoRecusado[] } {
  const pecas: PecaDaLista[] = [];
  const recusados: GabaritoRecusado[] = [];
  const corte = medidasDoGabaritoDeCorte(camposDoGabaritoDeCorte(g, gabaritos));
  if (corte.ok) {
    pecas.push({ arquivo: "gabarito_corte", quantidade: 1 });
  } else {
    recusados.push({ arquivo: "gabarito_corte", motivo: corte.motivo });
  }
  const passo = medidasDoGabaritoDePasso(camposDoGabaritoDePasso(g));
  if (passo.ok) {
    // Um pente em cada borda da lâmina (D51).
    pecas.push({ arquivo: "gabarito_passo", quantidade: 2 });
  } else {
    recusados.push({ arquivo: "gabarito_passo", motivo: passo.motivo });
  }
  return { pecas, recusados };
}
