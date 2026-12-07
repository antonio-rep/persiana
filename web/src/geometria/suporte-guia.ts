import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { EIXO_X, caixa, cilindro, construir, cortar, oblongo, prisma, unir } from "./primitivas";
import type { Escopo, Ponto2 } from "./primitivas";

/** Campos de `g` que o suporte da guia usa, com os nomes do gerar.py. */
export type CamposDoSuporte = Pick<
  Geometria,
  | "sup_comp"
  | "g_base"
  | "g_larg"
  | "bolso_larg"
  | "g_fundo"
  | "g_alt"
  | "ressalto"
  | "porca_chave"
  | "porca_alt"
  | "boss"
  | "yf"
  | "d_pressao"
  | "d_parede"
>;

const CAMPOS: readonly (keyof CamposDoSuporte)[] = [
  "sup_comp",
  "g_base",
  "g_larg",
  "bolso_larg",
  "g_fundo",
  "g_alt",
  "ressalto",
  "porca_chave",
  "porca_alt",
  "boss",
  "yf",
  "d_pressao",
  "d_parede",
];

/** Recorta de `g` só o que o suporte usa. */
export function camposDoSuporte(g: CamposDoSuporte): CamposDoSuporte {
  const d = {} as Record<keyof CamposDoSuporte, number>;
  for (const campo of CAMPOS) d[campo] = g[campo];
  return d;
}

/** Distância de cada parafuso de pressão à ponta do suporte, mm. */
export const RECUO_DO_PARAFUSO = 12;
/** Furo do parafuso que prende o perfil U pelo fundo do canal, mm. */
export const FURO_DO_PERFIL = 2.8;
/** Comprimento do corpo de prova, a partir da ponta do suporte, mm. */
export const COMPRIMENTO_DO_TESTE = 22;

function conferir(g: CamposDoSuporte): void {
  for (const campo of CAMPOS) {
    const valor = g[campo];
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`suporte da guia: ${campo} deve ser um número positivo`);
    }
  }
  if (!(g.bolso_larg < g.g_larg && g.g_larg < g.g_base)) {
    throw new Error("suporte da guia: as larguras devem crescer do bolso ao corpo e à base");
  }
  if (g.g_fundo >= g.g_alt) {
    throw new Error("suporte da guia: g_fundo deve ser menor que g_alt");
  }
  if (g.sup_comp <= 2 * RECUO_DO_PARAFUSO + g.boss) {
    throw new Error("suporte da guia: sup_comp curto demais para os dois parafusos de pressão");
  }
  // Mesma regra do calcular(): sobram 2 mm acima da porca embutida.
  if (g.porca_alt + 0.3 > g.g_fundo + g.ressalto - 2) {
    throw new Error("suporte da guia: porca alta demais para o fundo e o ressalto");
  }
  const sextavado = (g.porca_chave + 0.3) / Math.cos(Math.PI / 6);
  if (sextavado >= g.boss) {
    throw new Error("suporte da guia: a porca não cabe no ressalto");
  }
  if (g.d_pressao + 0.5 >= g.porca_chave) {
    throw new Error("suporte da guia: d_pressao deve ser menor que a chave da porca");
  }
  if (g.yf + g.boss / 2 > g.g_base / 2) {
    throw new Error("suporte da guia: o ressalto da porca sai da base");
  }
}

function corpo(m: ManifoldToplevel, e: Escopo, g: CamposDoSuporte): Manifold {
  const comp = g.sup_comp;
  const B = g.g_base / 2;
  const a = g.g_larg / 2;
  const b = g.bolso_larg / 2;
  const f = g.g_fundo;
  const h = g.g_alt;
  const perfil: Ponto2[] = [
    [-B, 0],
    [B, 0],
    [B, f],
    [a, f],
    [a, h],
    [b, h],
    [b, f],
    [-b, f],
    [-b, h],
    [-a, h],
    [-a, f],
    [-B, f],
  ];
  let ob = prisma(m, e, perfil, 0, comp, EIXO_X);
  const zRessalto = f + g.ressalto;
  const sextavado = (g.porca_chave + 0.3) / Math.cos(Math.PI / 6);
  for (const [x, lado] of [
    [RECUO_DO_PARAFUSO, 1],
    [comp - RECUO_DO_PARAFUSO, -1],
  ] as const) {
    const y = lado * g.yf;
    ob = unir(e, ob, cilindro(m, e, g.boss, [x, y, f - 0.2], [x, y, zRessalto]));
    ob = cortar(e, ob, [
      cilindro(m, e, sextavado, [x, y, -1], [x, y, g.porca_alt + 0.3], 6),
      cilindro(m, e, g.d_pressao + 0.5, [x, y, -1], [x, y, zRessalto + 1]),
      oblongo(m, e, g.d_parede + 0.5, g.d_parede + 8.5, comp - x, y, -1, f + 1),
    ]);
  }
  // Parafuso que prende o perfil U, entrando pelo fundo do canal.
  return cortar(e, ob, cilindro(m, e, FURO_DO_PERFIL, [comp / 2, 0, -1], [comp / 2, 0, f + 1]));
}

/**
 * Suporte de parede do perfil U (`suporte_guia(g)` do gerar.py), impresso com
 * a base na mesa. Em cada aba, um parafuso de pressão (porca embutida) e um
 * furo oblongo de parede, cruzados: os dois de pressão empurram, os dois de
 * parede puxam. Nasce de X = 0 a `sup_comp`.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function suporteGuia(m: ManifoldToplevel, g: CamposDoSuporte): Manifold {
  conferir(g);
  return construir((e) => corpo(m, e, g));
}

/**
 * Corpo de prova (`teste_suporte` do gerar.py): os primeiros 22 mm do
 * suporte, com uma porca embutida, um furo oblongo e o encaixe do perfil U.
 * Imprimir antes de tudo para acertar as folgas.
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function testeDoSuporte(m: ManifoldToplevel, g: CamposDoSuporte): Manifold {
  conferir(g);
  return construir((e) =>
    cortar(
      e,
      corpo(m, e, g),
      caixa(m, e, COMPRIMENTO_DO_TESTE, 200, -g.g_base, g.g_base, -5, g.g_alt + 5),
    ),
  );
}
