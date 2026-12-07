import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import type { Estacao } from "../nucleo/calculo/largura";
import { EIXO_X, caixa, cilindro, construir, cortar, perfilU, prisma, unir } from "./primitivas";
import type { Ponto2 } from "./primitivas";
import { orelhasDoSegmento } from "./segmentos";

const CAMPOS = [
  "tr_parede",
  "tr_alt",
  "tr_bloco",
  "tr_piso",
  "tr_lingua",
  "lingua_larg",
  "z_lingua",
  "folga_topo",
  "Y0",
  "Y1",
  "eixo",
  "y_eixo",
  "z_eixo",
  "z_rold",
  "r_rold",
  "meio_rold",
  "boch_ext",
  "boch_int",
  "y_saida",
  "z_janela",
  "espalha",
  "tamb_nucleo",
  "pe",
  "pd",
  "dx_cabo",
  "dx_cord",
  "y_cabo",
  "y_cord",
  "r_cord",
  "cabo",
  "cord_elev",
  "cord_esp",
  "d_parede",
] as const satisfies readonly (keyof Geometria)[];

/** Campos de `g` que a travessa usa, com os nomes do gerar.py. */
export type CamposDaTravessa = Pick<Geometria, (typeof CAMPOS)[number]>;

/** Recorta de `g` só o que a travessa usa. */
export function camposDaTravessa(g: CamposDaTravessa): CamposDaTravessa {
  const d = {} as Record<(typeof CAMPOS)[number], number>;
  for (const campo of CAMPOS) d[campo] = g[campo];
  return d;
}

/** Campos que podem ser negativos ou nulos: posições em Y e a folga do topo. */
const COM_SINAL: ReadonlySet<string> = new Set(["Y0", "y_eixo", "y_cabo", "y_cord", "y_saida", "folga_topo"]);

function conferir(g: CamposDaTravessa, comprimento: number, estacoes: readonly Estacao[]): void {
  for (const campo of CAMPOS) {
    const valor = g[campo];
    if (typeof valor !== "number" || !Number.isFinite(valor)) {
      throw new Error(`travessa: ${campo} deve ser um número`);
    }
    if (!COM_SINAL.has(campo) && valor <= 0) {
      throw new Error(`travessa: ${campo} deve ser positivo`);
    }
  }
  if (g.folga_topo < 0) throw new Error("travessa: folga_topo não pode ser negativa");
  if (!(Number.isFinite(comprimento) && comprimento > 0)) {
    throw new Error("travessa: comprimento deve ser positivo");
  }
  if (g.Y0 >= g.Y1) throw new Error("travessa: Y0 deve ser menor que Y1");
  if (g.tr_parede >= g.tr_alt) throw new Error("travessa: tr_parede deve ser menor que tr_alt");
  for (const [x, cabo] of estacoes) {
    if (!Number.isFinite(x) || typeof cabo !== "boolean") {
      throw new Error("travessa: estação inválida");
    }
    if (x < 0 || x >= comprimento) throw new Error("travessa: estação fora do segmento");
  }
}

/**
 * Segmento da calha superior, impresso com o fundo na mesa (`travessa()` do
 * gerar.py, mesma ordem de operações). X ao longo da travessa, de 0 a
 * `comprimento` (as línguas das pontas passam disso); Y = 0 é o eixo das
 * lâminas; Z = 0 é o fundo.
 *
 * `estacoes`: (X local da fenda dos cordões de espaçamento, tem cabo).
 *
 * Lança se o segmento não tem lugar para as orelhas de fixação na verga. O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function travessa(
  m: ManifoldToplevel,
  g: CamposDaTravessa,
  comprimento: number,
  pontaEsq: boolean,
  pontaDir: boolean,
  estacoes: readonly Estacao[],
): Manifold {
  conferir(g, comprimento, estacoes);
  const orelhas = orelhasDoSegmento(g, comprimento, pontaEsq, pontaDir, estacoes);
  if (!orelhas.ok) throw new Error(`travessa: ${orelhas.mensagem}`);

  const p = g.tr_parede;
  const alt = g.tr_alt;
  const { Y0, Y1 } = g;
  const rEixo = g.eixo / 2 + 0.3;
  const ye = g.y_eixo;
  const ze = g.z_eixo;
  const zr = g.z_rold;
  const meio = g.meio_rold;
  const ll = g.lingua_larg;
  const tl = g.tr_lingua;
  const zl = g.z_lingua;

  return construir((e) => {
    const perfil: Ponto2[] = [
      [Y0 - p, 0],
      [Y1 + p, 0],
      [Y1 + p, alt],
      [Y1, alt],
      [Y1, p],
      [Y0, p],
      [Y0, alt],
      [Y0 - p, alt],
    ];
    const corpo = prisma(m, e, perfil, 0, comprimento, EIXO_X);
    const soma: Manifold[] = [];
    const cortes: Manifold[] = [];

    /** Mancal do eixo, aberto para cima. */
    const berco = (xa: number, xb: number): void => {
      cortes.push(cilindro(m, e, 2 * rEixo, [xa, ye, ze], [xb, ye, ze]));
      cortes.push(caixa(m, e, xa, xb, ye - rEixo, ye + rEixo, ze, alt + 1));
    };

    if (pontaEsq) {
      const yBloco = g.y_saida - meio; // o bloco para antes da roldana de saída
      soma.push(caixa(m, e, 0, g.tr_bloco, Y0 - 0.2, yBloco, p - 0.2, alt));
      soma.push(caixa(m, e, -tl, 0.2, -ll / 2, ll / 2, 0, zl));
      cortes.push(cilindro(m, e, 3.2, [-tl / 2, -ll, zl / 2], [-tl / 2, ll, zl / 2]));
      berco(6.0, g.tr_bloco + 0.5);
      // Roldana de saída: os cordões de elevação descem junto ao batente.
      const xr = 4.0;
      cortes.push(cilindro(m, e, 2.6, [xr, yBloco - 9, zr], [xr, yBloco + 0.5, zr]));
      cortes.push(cilindro(m, e, 3.4, [xr, Y1 - 0.5, zr], [xr, Y1 + p + 1, zr]));
      // Saídas do cordão de comando da inclinação, para o interior.
      const x = g.tr_bloco + 4.0;
      for (const z of [ze - g.tamb_nucleo / 2, ze + g.tamb_nucleo / 2]) {
        cortes.push(cilindro(m, e, 4.0, [x, Y1 - 1, z], [x, Y1 + p + 1, z]));
      }
    }
    if (pontaDir) {
      const x1 = comprimento;
      soma.push(caixa(m, e, x1 - g.tr_bloco, x1, Y0 - 0.2, Y1 + 0.2, p - 0.2, alt));
      soma.push(caixa(m, e, x1 - 0.2, x1 + tl, -ll / 2, ll / 2, 0, zl));
      cortes.push(cilindro(m, e, 3.2, [x1 + tl / 2, -ll, zl / 2], [x1 + tl / 2, ll, zl / 2]));
      berco(x1 - g.tr_bloco - 0.5, x1 - 6.0);
    }

    for (const [xn, temCabo] of estacoes) {
      // Espalhador: leva os cordões de espaçamento até as bordas das lâminas.
      soma.push(caixa(m, e, xn - 11, xn + 11, -g.espalha, g.espalha, 0, g.tr_piso));
      // Mancal do eixo; nas estações com cabo, o cabo sobe por dentro dele.
      const xb = xn + g.dx_cabo;
      const yBloco = g.y_cabo + (g.cabo + 1.2) / 2 + 1.0;
      soma.push(caixa(m, e, xb - 6, xb + 6, Y0 - 0.2, yBloco, p - 0.2, alt));
      berco(xb - 6.5, xb + 6.5);
      if (temCabo) {
        cortes.push(cilindro(m, e, g.cabo + 1.2, [xb, g.y_cabo, -1], [xb, g.y_cabo, alt + 1]));
      }
      // Roldana do cordão de elevação, entre duas bochechas.
      const xc = xn + g.dx_cord;
      const xr = xc - g.r_rold;
      const topo = zr + 14;
      const ya = g.y_cord - meio;
      const yb = g.y_cord + meio;
      soma.push(caixa(m, e, xr - 7, xr + 7, ya - g.boch_ext, ya, p - 0.2, topo));
      soma.push(caixa(m, e, xr - 7, xr + 7, yb, yb + g.boch_int, p - 0.2, topo));
      cortes.push(
        cilindro(m, e, g.cord_elev + 1.4, [xc, g.y_cord, -1], [xc, g.y_cord, g.tr_piso + 1]),
      );
      cortes.push(cilindro(m, e, 2.6, [xr, ya - g.boch_ext - 1, zr], [xr, ya + 0.5, zr]));
      cortes.push(cilindro(m, e, 3.4, [xr, yb - 0.5, zr], [xr, yb + g.boch_int + 1, zr]));
      // Passagem da chave.
      cortes.push(cilindro(m, e, 7.0, [xr, Y1 - 0.5, zr], [xr, Y1 + p + 1, zr]));
      // Olhais dos cordões de espaçamento e janelas até o tambor: o cordão
      // externo chega por baixo do tambor, o interno por cima.
      for (const lado of [1, -1]) {
        cortes.push(
          cilindro(
            m,
            e,
            g.cord_esp + 1.5,
            [xn, lado * g.r_cord, -1],
            [xn, lado * g.r_cord, g.tr_piso + 1],
          ),
        );
      }
      cortes.push(
        caixa(m, e, xn - 4.5, xn + 3.5, Y0 - p - 1, Y0 + 1, g.tr_piso + 0.5, g.tr_piso + 9),
      );
      cortes.push(
        caixa(
          m,
          e,
          xn - 4.5,
          xn + 3.5,
          Y1 - 1,
          Y1 + p + 1,
          g.z_janela - 5,
          Math.min(g.z_janela + 4, alt - 2.5),
        ),
      );
    }

    // Orelhas parafusadas na verga, uma em cada parede. Elas sobem até a
    // verga; o resto da travessa fica travessa.folga_topo abaixo.
    const zt = alt + g.folga_topo;
    for (const [lado, x] of [
      [-1, orelhas.externa],
      [1, orelhas.interna],
    ] as const) {
      const yParede = lado < 0 ? Y0 - p : Y1 + p;
      const ya = yParede - lado * 0.2;
      const yb = yParede + lado * 14;
      const yc = yParede + lado * 7;
      soma.push(
        prisma(
          m,
          e,
          [
            [ya, zt - 24],
            [yb, zt - 10],
            [yb, zt],
            [ya, zt],
          ],
          x - 7,
          x + 7,
          EIXO_X,
        ),
      );
      cortes.push(cilindro(m, e, g.d_parede + 0.5, [x, yc, zt - 25], [x, yc, zt + 1]));
      // Assento da cabeça do parafuso.
      cortes.push(cilindro(m, e, 10.5, [x, yc, zt - 30], [x, yc, zt - 6]));
    }
    return cortar(e, unir(e, corpo, soma), cortes);
  });
}

export type CamposDaEmenda = Pick<Geometria, "Y0" | "Y1" | "folga">;

/**
 * Calha interna colada na emenda entre dois segmentos de travessa
 * (`emenda_travessa()` do gerar.py).
 *
 * O chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function emendaDaTravessa(
  m: ManifoldToplevel,
  g: CamposDaEmenda,
  comprimento: number,
): Manifold {
  for (const [nome, valor] of [
    ["Y0", g.Y0],
    ["Y1", g.Y1],
    ["folga", g.folga],
    ["comprimento", comprimento],
  ] as const) {
    if (typeof valor !== "number" || !Number.isFinite(valor)) {
      throw new Error(`emenda da travessa: ${nome} deve ser um número`);
    }
  }
  if (!(comprimento > 0)) throw new Error("emenda da travessa: comprimento deve ser positivo");
  const largura = g.Y1 - g.Y0 - 2 * g.folga;
  if (!(largura > 4)) throw new Error("emenda da travessa: calha estreita demais");
  return construir((e) => prisma(m, e, perfilU(largura, 8, 2, 2), 0, comprimento, EIXO_X));
}
