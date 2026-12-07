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

/** Base dos gabaritos de posição (batente e berço), mm. */
export const BASE_DA_POSICAO = 3;
/** Paredes dos bolsos do berço e guias laterais do batente, mm. */
export const PAREDE_DA_POSICAO = 4;
/** Parede do batente, onde a ponta da tira encosta, mm. */
export const PAREDE_DO_BATENTE = 5;
/** Quanto da tira o batente apoia e guia, mm. */
export const APOIO_DO_BATENTE = 25;
/** Aba de fixação de cada lado, para fora da tira, mm. */
export const ABA_DA_POSICAO = 16;
/** Furo oblongo da aba: largura (parafuso de madeira de 4 mm), mm. */
export const FURO_DA_ABA = 4.5;
/** Furo oblongo da aba: comprimento ao longo da tira (3 mm de ajuste para cada lado), mm. */
export const OBLONGO_DA_ABA = 10.5;
/** Base do berço antes e depois das paredes dos bolsos, mm. */
export const BASE_ALEM_DO_BERCO = 5;
/** As paredes do berço começam esta distância além da raiz da orelha, mm. */
export const RAIZ_LIVRE_DA_ORELHA = 1;
/** Menor trecho de orelha que o bolso do berço precisa pegar, mm. */
export const ORELHA_MINIMA_NO_BERCO = 1.5;
/** Largura da fenda que marca o meio do anel no topo do berço, mm. */
export const MARCA_DO_BERCO = 1;

function exigirPositivos<T extends string>(
  peca: string,
  campos: Readonly<Record<T, number>>,
  nomes: readonly T[],
): void {
  for (const nome of nomes) {
    const valor = campos[nome];
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`${peca}: ${nome} deve ser um número positivo`);
    }
  }
}

/** Campos de `g` que o batente de ponta usa, com os nomes do gerar.py. */
export type CamposDoBatente = Pick<Geometria, "c" | "t" | "tp" | "folga" | "lmax">;

export function camposDoBatente(g: CamposDoBatente): CamposDoBatente {
  return { c: g.c, t: g.t, tp: g.tp, folga: g.folga, lmax: g.lmax };
}

export interface MedidasDoBatente {
  /** Ao longo da tira (X): parede mais apoio, mm. */
  readonly comprimento: number;
  /** Através da tira (Y), abas incluídas, mm. */
  readonly largura: number;
  /** Do tampo da tábua ao topo da parede (Z), mm. */
  readonly altura: number;
  /** Vão entre as guias: largura da tira mais folga dos dois lados, mm. */
  readonly canal: number;
  /** Altura do apoio: a face de baixo da tira fica aqui, como dentro do passador, mm. */
  readonly apoio: number;
  /** Distância do eixo da tira ao centro do furo oblongo de cada aba, mm. */
  readonly furo: number;
}

export type ResultadoDoBatente =
  | { readonly ok: true; readonly medidas: MedidasDoBatente }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas do batente de ponta da tira (D52), ou o motivo de não dar para
 * fazê-lo. Lança se algum campo não for número finito e positivo, ou se o
 * passador não for mais grosso que a tira com folga.
 */
export function medidasDoBatente(campos: CamposDoBatente): ResultadoDoBatente {
  exigirPositivos("batente de ponta", campos, ["c", "t", "tp", "folga", "lmax"]);
  const { c, t, tp, folga, lmax } = campos;
  const degrau = (tp - t) / 2 - folga;
  if (!(degrau > 0)) {
    throw new Error("batente de ponta: tp deve ser maior que a espessura da tira com folga");
  }
  const canal = c + 2 * folga;
  const largura = canal + 2 * PAREDE_DA_POSICAO + 2 * ABA_DA_POSICAO;
  if (largura > lmax) {
    return {
      ok: false,
      motivo: "o batente de ponta não cabe no comprimento máximo de peça da impressora",
    };
  }
  const apoio = BASE_DA_POSICAO + degrau;
  return {
    ok: true,
    medidas: {
      comprimento: PAREDE_DO_BATENTE + APOIO_DO_BATENTE,
      largura,
      altura: apoio + t,
      canal,
      apoio,
      furo: canal / 2 + PAREDE_DA_POSICAO + ABA_DA_POSICAO / 2,
    },
  };
}

/** Campos de `g` que o berço do passador usa, com os nomes do gerar.py. */
export type CamposDoBerco = Pick<Geometria, "c" | "fw" | "wy" | "tp" | "folga" | "anel" | "lmax">;

export function camposDoBerco(g: CamposDoBerco): CamposDoBerco {
  return { c: g.c, fw: g.fw, wy: g.wy, tp: g.tp, folga: g.folga, anel: g.anel, lmax: g.lmax };
}

export interface MedidasDoBerco {
  /** Ao longo da tira (X), mm. */
  readonly comprimento: number;
  /** Através da tira (Y), abas incluídas, mm. */
  readonly largura: number;
  /** Do tampo da tábua ao topo das paredes (Z), mm. */
  readonly altura: number;
  /** Bolso ao longo da tira: anel do passador mais folga dos dois lados, mm. */
  readonly bolso: number;
  /** Do eixo da tira ao começo das paredes: raiz da orelha mais 1 mm, mm. */
  readonly raiz: number;
  /** Do eixo da tira ao fundo do bolso: ponta da orelha mais folga, mm. */
  readonly fundo: number;
  /** Distância do eixo da tira ao centro do furo oblongo de cada aba, mm. */
  readonly furo: number;
}

export type ResultadoDoBerco =
  | { readonly ok: true; readonly medidas: MedidasDoBerco }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas do berço do passador (D52), ou o motivo de não dar para fazê-lo.
 * Lança se algum campo não for número finito e positivo.
 */
export function medidasDoBerco(campos: CamposDoBerco): ResultadoDoBerco {
  exigirPositivos("berço do passador", campos, ["c", "fw", "wy", "tp", "folga", "anel", "lmax"]);
  const { c, fw, wy, tp, folga, anel, lmax } = campos;
  const raiz = c / 2 + fw + RAIZ_LIVRE_DA_ORELHA;
  if (wy - raiz < ORELHA_MINIMA_NO_BERCO) {
    return { ok: false, motivo: "a orelha do passador é curta demais para o berço segurar" };
  }
  const fundo = wy + folga;
  const largura = 2 * (fundo + PAREDE_DA_POSICAO + ABA_DA_POSICAO);
  if (largura > lmax) {
    return {
      ok: false,
      motivo: "o berço do passador não cabe no comprimento máximo de peça da impressora",
    };
  }
  const bolso = anel + 2 * folga;
  return {
    ok: true,
    medidas: {
      comprimento: bolso + 2 * PAREDE_DA_POSICAO + 2 * BASE_ALEM_DO_BERCO,
      largura,
      altura: BASE_DA_POSICAO + tp,
      bolso,
      raiz,
      fundo,
      furo: fundo + PAREDE_DA_POSICAO + ABA_DA_POSICAO / 2,
    },
  };
}

/** Placa das guias de furação, sobre o fundo do perfil U: comprimento do furo-guia, mm. */
export const PLACA_DA_GUIA = 8;
/** Paredes das guias de furação, por fora das abas do perfil, mm. */
export const PAREDE_DA_GUIA = 4;
/** Furo-guia, para broca piloto de 3 mm (D53), mm. */
export const FURO_GUIA = 3.3;
/** Broca piloto que passa pelo furo-guia, mm. */
export const BROCA_PILOTO = 3;
/** Furo final do fundo do perfil (parafuso 3,5 do suporte), mm. */
export const FURO_DO_FUNDO = 3.5;
/** Furo final das abas do perfil (parafuso 4 da língua da travessa), mm. */
export const FURO_DAS_ABAS = 4.5;
/** Comprimento da guia do furo do fundo, mm. */
export const COMPRIMENTO_DA_GUIA_DO_FUNDO = 40;
/** Quanto das abas a guia do furo do fundo cobre, no máximo, mm. */
export const ABA_COBERTA_PELA_GUIA = 12;
/** Largura e profundidade da fenda que marca a linha do furo do fundo, mm. */
export const MARCA_DA_GUIA = 1;
/** Tampa da guia do furo das abas, que encosta na ponta do perfil, mm. */
export const TAMPA_DA_GUIA = 4;
/** Guia do furo das abas além do furo, ao longo do perfil, mm. */
export const GUIA_ALEM_DO_FURO = 12;
/** Parede da guia além do furo das abas, para o lado da boca do perfil, mm. */
export const PAREDE_ALEM_DO_FURO = 4;
/** Menor distância do furo final das abas à borda da aba e ao fundo do canal, mm. */
export const MARGEM_DO_FURO_DAS_ABAS = 1;

/** Campos de `g` que a guia do furo do fundo usa, com os nomes do gerar.py. */
export type CamposDaGuiaDoFundo = Pick<Geometria, "u_larg" | "u_alt" | "folga" | "lmax">;

export function camposDaGuiaDoFundo(g: CamposDaGuiaDoFundo): CamposDaGuiaDoFundo {
  return { u_larg: g.u_larg, u_alt: g.u_alt, folga: g.folga, lmax: g.lmax };
}

export interface MedidasDaGuiaDoFundo {
  /** Ao longo do perfil (X), mm. */
  readonly comprimento: number;
  /** Através do perfil (Y), mm. */
  readonly largura: number;
  /** Placa mais paredes (Z), mm. */
  readonly altura: number;
  /** Vão entre as paredes: largura do perfil mais folga dos dois lados, mm. */
  readonly canal: number;
}

export type ResultadoDaGuiaDoFundo =
  | { readonly ok: true; readonly medidas: MedidasDaGuiaDoFundo }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas da guia do furo do fundo do perfil U (D53), ou o motivo de não dar
 * para fazê-la. Lança se algum campo não for número finito e positivo.
 */
export function medidasDaGuiaDoFundo(campos: CamposDaGuiaDoFundo): ResultadoDaGuiaDoFundo {
  exigirPositivos("guia do furo do fundo", campos, ["u_larg", "u_alt", "folga", "lmax"]);
  const { u_larg, u_alt, folga, lmax } = campos;
  const canal = u_larg + 2 * folga;
  const largura = canal + 2 * PAREDE_DA_GUIA;
  if (Math.max(largura, COMPRIMENTO_DA_GUIA_DO_FUNDO) > lmax) {
    return {
      ok: false,
      motivo: "a guia do furo do fundo não cabe no comprimento máximo de peça da impressora",
    };
  }
  return {
    ok: true,
    medidas: {
      comprimento: COMPRIMENTO_DA_GUIA_DO_FUNDO,
      largura,
      altura: PLACA_DA_GUIA + Math.min(u_alt, ABA_COBERTA_PELA_GUIA),
      canal,
    },
  };
}

/** Campos de `g` que a guia do furo das abas usa, com os nomes do gerar.py. */
export type CamposDaGuiaDasAbas = Pick<
  Geometria,
  "u_larg" | "u_alt" | "u_par" | "folga" | "tr_alt" | "z_lingua" | "tr_lingua" | "tr_folga_ponta" | "lmax"
>;

export function camposDaGuiaDasAbas(g: CamposDaGuiaDasAbas): CamposDaGuiaDasAbas {
  return {
    u_larg: g.u_larg,
    u_alt: g.u_alt,
    u_par: g.u_par,
    folga: g.folga,
    tr_alt: g.tr_alt,
    z_lingua: g.z_lingua,
    tr_lingua: g.tr_lingua,
    tr_folga_ponta: g.tr_folga_ponta,
    lmax: g.lmax,
  };
}

export interface MedidasDaGuiaDasAbas {
  /** Ao longo do perfil (X), tampa incluída, mm. */
  readonly comprimento: number;
  /** Através do perfil (Y), mm. */
  readonly largura: number;
  /** Placa mais paredes (Z), mm. */
  readonly altura: number;
  /** Vão entre as paredes: largura do perfil mais folga dos dois lados, mm. */
  readonly canal: number;
  /** Do furo à ponta de cima do perfil (face de dentro da tampa), mm. */
  readonly daPonta: number;
  /** Do furo à borda da aba (boca do perfil), mm. */
  readonly daBorda: number;
  /** Altura do centro do furo acima da mesa de impressão, mm. */
  readonly zDoFuro: number;
}

export type ResultadoDaGuiaDasAbas =
  | { readonly ok: true; readonly medidas: MedidasDaGuiaDasAbas }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas da guia do furo das abas do perfil U (D53), ou o motivo de não dar
 * para fazê-la. O furo fica onde passa o parafuso da língua da travessa. Lança
 * se algum campo não for número finito e positivo.
 */
export function medidasDaGuiaDasAbas(campos: CamposDaGuiaDasAbas): ResultadoDaGuiaDasAbas {
  exigirPositivos("guia do furo das abas", campos, [
    "u_larg",
    "u_alt",
    "u_par",
    "folga",
    "tr_alt",
    "z_lingua",
    "tr_lingua",
    "tr_folga_ponta",
    "lmax",
  ]);
  const { u_larg, u_alt, u_par, folga, tr_alt, z_lingua, tr_lingua, tr_folga_ponta, lmax } = campos;
  // A travessa vai de Hg - tr_alt a Hg; o furo da língua fica a z_lingua/2 da base dela.
  const daPonta = tr_alt - z_lingua / 2;
  // Meio da língua, com a ponta da travessa a tr_folga_ponta da boca do perfil.
  const daBorda = tr_lingua / 2 - tr_folga_ponta;
  const raio = FURO_DAS_ABAS / 2;
  if (
    daBorda - raio < MARGEM_DO_FURO_DAS_ABAS ||
    daBorda + raio > u_alt - u_par - MARGEM_DO_FURO_DAS_ABAS ||
    daPonta - raio < MARGEM_DO_FURO_DAS_ABAS
  ) {
    return { ok: false, motivo: "o furo do parafuso da língua da travessa não cabe na aba do perfil U" };
  }
  const canal = u_larg + 2 * folga;
  const largura = canal + 2 * PAREDE_DA_GUIA;
  const comprimento = TAMPA_DA_GUIA + daPonta + GUIA_ALEM_DO_FURO;
  if (Math.max(largura, comprimento) > lmax) {
    return {
      ok: false,
      motivo: "a guia do furo das abas não cabe no comprimento máximo de peça da impressora",
    };
  }
  const zDoFuro = PLACA_DA_GUIA + u_alt - daBorda;
  return {
    ok: true,
    medidas: {
      comprimento,
      largura,
      altura: zDoFuro + FURO_GUIA / 2 + PAREDE_ALEM_DO_FURO,
      canal,
      daPonta,
      daBorda,
      zDoFuro,
    },
  };
}

/** Folga de cada lado do pino na fenda do calço de dilatação, mm. */
export const FOLGA_DO_PINO_NO_CALCO = 0.5;
/** Largura de cada dente do calço de dilatação, mm. */
export const DENTE_DO_CALCO = 5;
/** Quanto os dentes passam da aba de lá do perfil, com o pino no fundo da fenda, mm. */
export const DENTE_ALEM_DA_ABA = 2;
/** Cabo do calço de dilatação, depois do fundo da fenda, mm. */
export const CABO_DO_CALCO = 40;

/** Campos de `g` que o calço da folga de dilatação usa, com os nomes do gerar.py. */
export type CamposDoCalco = Pick<Geometria, "folga_p" | "pino" | "u_larg" | "lmax">;

export function camposDoCalco(g: CamposDoCalco): CamposDoCalco {
  return { folga_p: g.folga_p, pino: g.pino, u_larg: g.u_larg, lmax: g.lmax };
}

export interface MedidasDoCalco {
  /** Da ponta dos dentes ao fim do cabo (X), mm. */
  readonly comprimento: number;
  /** Fenda mais os dois dentes (Y), mm. */
  readonly largura: number;
  /** Altura de impressão: a folga entre a ponteira e a boca do perfil U (Z), mm. */
  readonly espessura: number;
  /** Largura da fenda: pino mais folga dos dois lados, mm. */
  readonly fenda: number;
  /** Da ponta dos dentes ao fundo da fenda, mm. */
  readonly profundidade: number;
}

export type ResultadoDoCalco =
  | { readonly ok: true; readonly medidas: MedidasDoCalco }
  | { readonly ok: false; readonly motivo: string };

/**
 * Medidas do calço da folga de dilatação (D55), ou o motivo de não dar para
 * fazê-lo. Lança se algum campo não for número finito e positivo, ou se o pino
 * não couber na largura do perfil.
 */
export function medidasDoCalco(campos: CamposDoCalco): ResultadoDoCalco {
  exigirPositivos("calço de dilatação", campos, ["folga_p", "pino", "u_larg", "lmax"]);
  const { folga_p, pino, u_larg, lmax } = campos;
  const fenda = pino + 2 * FOLGA_DO_PINO_NO_CALCO;
  if (!(fenda < u_larg)) {
    // Os dentes têm de apoiar nas abas: a fenda não pode ser mais larga que o perfil.
    throw new Error("calço de dilatação: pino deve ser mais fino que o perfil U");
  }
  const profundidade = u_larg / 2 + pino / 2 + DENTE_ALEM_DA_ABA;
  const comprimento = profundidade + CABO_DO_CALCO;
  const largura = fenda + 2 * DENTE_DO_CALCO;
  if (Math.max(comprimento, largura) > lmax) {
    return {
      ok: false,
      motivo: "o calço da folga de dilatação não cabe no comprimento máximo de peça da impressora",
    };
  }
  return { ok: true, medidas: { comprimento, largura, espessura: folga_p, fenda, profundidade } };
}

/** Campos de `g` que os gabaritos usam. */
export type CamposDosGabaritos = Pick<Geometria, "c" | "t" | "lmax" | "est"> &
  CamposDoCalco &
  CamposDoGabaritoDePasso &
  CamposDoBatente &
  CamposDoBerco &
  CamposDaGuiaDoFundo &
  CamposDaGuiaDasAbas;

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
  const batente = medidasDoBatente(camposDoBatente(g));
  if (batente.ok) {
    // Um em cada ponta da tira: o segundo confere o comprimento do corte (D52).
    pecas.push({ arquivo: "gabarito_batente", quantidade: 2 });
  } else {
    recusados.push({ arquivo: "gabarito_batente", motivo: batente.motivo });
  }
  const berco = medidasDoBerco(camposDoBerco(g));
  if (berco.ok) {
    // Um por estação da lâmina (D52).
    pecas.push({ arquivo: "gabarito_berco", quantidade: g.est.length });
  } else {
    recusados.push({ arquivo: "gabarito_berco", motivo: berco.motivo });
  }
  const fundo = medidasDaGuiaDoFundo(camposDaGuiaDoFundo(g));
  if (fundo.ok) {
    pecas.push({ arquivo: "guia_furo_fundo", quantidade: 1 });
  } else {
    recusados.push({ arquivo: "guia_furo_fundo", motivo: fundo.motivo });
  }
  const abas = medidasDaGuiaDasAbas(camposDaGuiaDasAbas(g));
  if (abas.ok) {
    pecas.push({ arquivo: "guia_furo_aba", quantidade: 1 });
  } else {
    recusados.push({ arquivo: "guia_furo_aba", motivo: abas.motivo });
  }
  const calco = medidasDoCalco(camposDoCalco(g));
  if (calco.ok) {
    // Um em cada ponta da mesma lâmina, ao mesmo tempo (D55).
    pecas.push({ arquivo: "calco_dilatacao", quantidade: 2 });
  } else {
    recusados.push({ arquivo: "calco_dilatacao", motivo: calco.motivo });
  }
  return { pecas, recusados };
}
