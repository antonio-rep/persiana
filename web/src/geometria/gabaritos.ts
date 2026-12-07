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

/** Gabarito que a configuração não permite fazer, e por quê. */
export interface GabaritoRecusado {
  readonly arquivo: NomeGabarito;
  readonly motivo: string;
}

/**
 * Gabaritos de uma configuração: os que dá para imprimir (um de cada) e os
 * que não dá, com o motivo. Gabarito recusado não impede o resto do projeto.
 */
export function gabaritosDaConfiguracao(
  g: Pick<Geometria, "c" | "t" | "lmax">,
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
  return { pecas, recusados };
}
