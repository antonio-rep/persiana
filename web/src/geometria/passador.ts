import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { GBase } from "../nucleo/calculo/base";
import { caixa, construir, cortar, prisma } from "./primitivas";
import { rasgosDoPassador } from "./rasgos";

/**
 * Campos de `g` que o passador usa, com os nomes do gerar.py (documentados em
 * `nucleo/calculo/base.ts`).
 */
export type CamposDoPassador = Pick<
  GBase,
  | "c"
  | "t"
  | "tp"
  | "fw"
  | "folga"
  | "wy"
  | "entalhe"
  | "anel"
  | "pass_comp"
  | "fech"
  | "forro_casca"
  | "y_cord"
  | "y_cabo"
  | "cord_elev"
  | "cord_esp"
  | "cabo"
  | "dx_cord"
  | "dx_cabo"
  | "rasgo_cord"
  | "rasgo_cabo"
>;

const CAMPOS: readonly (keyof CamposDoPassador)[] = [
  "c",
  "t",
  "tp",
  "fw",
  "folga",
  "wy",
  "entalhe",
  "anel",
  "pass_comp",
  "fech",
  "forro_casca",
  "y_cord",
  "y_cabo",
  "cord_elev",
  "cord_esp",
  "cabo",
  "dx_cord",
  "dx_cabo",
  "rasgo_cord",
  "rasgo_cabo",
];

/** Recorta de `g` só o que o passador usa. */
export function camposDoPassador(g: CamposDoPassador): CamposDoPassador {
  const d = {} as Record<keyof CamposDoPassador, number>;
  for (const campo of CAMPOS) d[campo] = g[campo];
  return d;
}

function conferir(g: CamposDoPassador): void {
  for (const campo of CAMPOS) {
    const valor = g[campo];
    if (typeof valor !== "number" || !Number.isFinite(valor)) {
      throw new Error(`passador: ${campo} deve ser um número`);
    }
    // y_cabo fica do lado negativo do eixo; os outros são medidas positivas.
    if (campo !== "y_cabo" && campo !== "y_cord" && valor <= 0) {
      throw new Error(`passador: ${campo} deve ser positivo`);
    }
  }
  if (g.fech >= Math.PI / 2) {
    throw new Error("passador: fech deve ser menor que 90 graus");
  }
  const bx = g.c / 2 + g.fw;
  const by = g.t / 2 + g.folga;
  if (g.tp / 2 <= by) {
    throw new Error("passador: tp deve ser maior que a espessura da tira com folga");
  }
  if (g.forro_casca * 2 >= g.t) {
    throw new Error("passador: forro_casca deve ser menor que metade da espessura");
  }
  if (g.wy - g.entalhe <= bx) {
    throw new Error("passador: a fenda do cordão de espaçamento chegaria ao vão da tira");
  }
  if (g.pass_comp <= g.anel) {
    throw new Error("passador: pass_comp deve ser maior que o anel");
  }
  for (const [dx, largura, nome] of [
    [g.dx_cord, g.rasgo_cord, "do cordão"],
    [g.dx_cabo, g.rasgo_cabo, "do cabo"],
  ] as const) {
    const z = g.anel / 2 + dx;
    if (z - largura / 2 <= 0 || z + largura / 2 >= g.pass_comp) {
      throw new Error(`passador: o rasgo ${nome} sai do comprimento da peça`);
    }
  }
}

/**
 * Passador: luva que abraça a tira em cada estação, com as orelhas dos
 * cordões de espaçamento e os rasgos do cordão de elevação e do cabo guia
 * (`passador(g)` do gerar.py, mesma ordem de operações).
 *
 * Coordenadas de impressão: X = largura da lâmina, Y = espessura, Z = eixo da
 * lâmina; anel na mesa (Z = 0).
 *
 * Lança `RECUSA_DOS_RASGOS` quando a placa dos rasgos não cabe na lâmina. O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function passador(m: ManifoldToplevel, g: CamposDoPassador): Manifold {
  conferir(g);
  const rasgos = rasgosDoPassador(g);
  if (!rasgos.ok) {
    throw new Error(`passador: ${rasgos.mensagem}`);
  }
  const comp = g.pass_comp;
  const anel = g.anel;
  const bx = g.c / 2 + g.fw;
  const by = g.t / 2 + g.folga;
  const { faces, foraEsq, foraDir } = rasgos;

  return construir((e) => {
    const corpo = caixa(m, e, -g.wy, g.wy, -g.tp / 2, g.tp / 2, 0, comp);
    const luva = cortar(e, corpo, caixa(m, e, -bx, bx, -by, by, -1, comp + 1));

    // Acima do anel só ficam as placas dos rasgos.
    const cortes: Manifold[] = [
      caixa(m, e, -g.wy - 1, foraEsq, -g.tp, g.tp, anel, comp + 1),
      caixa(m, e, foraDir, g.wy + 1, -g.tp, g.tp, anel, comp + 1),
    ];
    for (const { sinal, cordao, cabo, placa } of faces) {
      const y0 = sinal > 0 ? 0 : -g.tp;
      const y1 = sinal > 0 ? g.tp : 0;
      if (placa[0] > foraEsq + 0.01) {
        cortes.push(caixa(m, e, foraEsq - 1, placa[0], y0, y1, anel, comp + 1));
      }
      if (placa[1] < foraDir - 0.01) {
        cortes.push(caixa(m, e, placa[1], foraDir + 1, y0, y1, anel, comp + 1));
      }
      for (const [faixa, dx, largura] of [
        [cordao, g.dx_cord, g.rasgo_cord],
        [cabo, g.dx_cabo, g.rasgo_cabo],
      ] as const) {
        const z = anel / 2 + dx;
        cortes.push(caixa(m, e, faixa[0], faixa[1], y0, y1, z - largura / 2, z + largura / 2));
      }
    }

    // Fendas em cunha dos cordões de espaçamento, uma em cada orelha.
    const boca = g.cord_esp + 0.7;
    const fundo = Math.max(g.cord_esp - 0.7, 0.6);
    const zc = anel / 2;
    for (const lado of [1, -1] as const) {
      const x0 = lado * (g.wy + 1);
      const x1 = lado * (g.wy - g.entalhe);
      cortes.push(
        prisma(
          m,
          e,
          [
            [zc - boca / 2, x0],
            [zc + boca / 2, x0],
            [zc + fundo / 2, x1],
            [zc - fundo / 2, x1],
          ],
          -g.tp,
          g.tp,
          { eu: [0, 0, 1], ev: [1, 0, 0], ew: [0, 1, 0] },
        ),
      );
    }
    return cortar(e, luva, cortes);
  });
}
