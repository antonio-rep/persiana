import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import {
  JANELAS_DE_REFERENCIA,
  compararComStl,
  geometriaDeReferencia,
} from "../../teste/comparacao";
import { lerStlDeReferencia } from "../../teste/referencia";
import type { Geometria } from "../nucleo/calcular";
import { LARGURA_DO_CUNHO, PERFIL_DO_CUNHO, cunho } from "./cunho";
import { carregarManifold } from "./manifold";
import { emPosicaoDeImpressao } from "./pecas";
import { SEGMENTOS } from "./primitivas";
import { camposDaRoldana, roldana } from "./roldana";
import { camposDaSapata, sapata } from "./sapata";
import { ALTURA_DO_TAMBOR, camposDoTambor, tambor } from "./tambor";

/** Tambor, roldana, sapata e cunho (F4.4, D46). */

const g = geometriaDeReferencia("config_janela_233x144.json");

const PECAS_PEQUENAS = [
  ["tambor", (m: ManifoldToplevel, gg: Geometria) => tambor(m, camposDoTambor(gg))],
  ["roldana", (m: ManifoldToplevel, gg: Geometria) => roldana(m, camposDaRoldana(gg))],
  ["sapata", (m: ManifoldToplevel, gg: Geometria) => sapata(m, camposDaSapata(gg))],
  ["cunho", (m: ManifoldToplevel, _gg: Geometria) => cunho(m)],
] as const;

/** Área do polígono regular de `SEGMENTOS` lados inscrito no círculo de diâmetro `d`. */
function areaDoPoligono(d: number): number {
  return (SEGMENTOS / 2) * (d / 2) ** 2 * Math.sin((2 * Math.PI) / SEGMENTOS);
}

function partesDe(s: Manifold): number {
  const partes = s.decompose();
  try {
    return partes.length;
  } finally {
    for (const parte of partes) parte.delete();
  }
}

describe.each(JANELAS_DE_REFERENCIA)("peças pequenas contra o STL do gerar.py (%s, %s)", (arquivo, janela) => {
  it.each(PECAS_PEQUENAS)("%s: mesmo volume, área e caixa envolvente; malha fechada", async (nome, fazer) => {
    const m = await carregarManifold();
    const ref = lerStlDeReferencia(janela, nome);
    // O STL está na posição de impressão; o cunho, por exemplo, nasce fora dela.
    const s = emPosicaoDeImpressao(fazer(m, geometriaDeReferencia(arquivo)));
    try {
      const d = compararComStl(s, ref);
      expect(d.defeitos).toEqual([]);
      expect(d.abertasNaReferencia).toBe(0);
      expect(d.volumeDaReferencia).toBeGreaterThan(500);
      expect(d.volume).toBeLessThan(0.02);
      expect(d.volumeDoSolido).toBeLessThan(0.02);
      expect(d.area).toBeLessThan(0.02);
      expect(d.caixa).toBeLessThan(5e-5);
    } finally {
      s.delete();
    }
  });
});

describe("tambor", () => {
  it("peça única com três furos: eixo, passagem do cordão e parafuso de trava", async () => {
    const m = await carregarManifold();
    const s = tambor(m, camposDoTambor(g));
    try {
      expect(partesDe(s)).toBe(1);
      expect(s.genus()).toBe(3);
      const { min, max } = s.boundingBox();
      expect(min[2]).toBeCloseTo(0, 9);
      expect(max[2]).toBeCloseTo(ALTURA_DO_TAMBOR, 9);
      expect(max[0] - min[0]).toBeCloseTo(g.tamb_flange, 5);
    } finally {
      s.delete();
    }
  });

  it("núcleo maior dá tambor maior; eixo mais grosso tira material", async () => {
    const m = await carregarManifold();
    const campos = camposDoTambor(g);
    const a = tambor(m, campos);
    const b = tambor(m, { ...campos, tamb_nucleo: campos.tamb_nucleo + 6, tamb_flange: campos.tamb_flange + 6 });
    const c = tambor(m, { ...campos, eixo: campos.eixo + 2 });
    try {
      expect(b.volume()).toBeGreaterThan(a.volume());
      expect(c.volume()).toBeLessThan(a.volume());
    } finally {
      a.delete();
      b.delete();
      c.delete();
    }
  });

  it.each([
    ["tamb_nucleo", { tamb_nucleo: 0 }, /tamb_nucleo deve ser um número positivo/],
    ["eixo", { eixo: Number.NaN }, /eixo deve ser um número positivo/],
    ["flange menor", { tamb_flange: 20 }, /pelo menos o núcleo/],
    ["núcleo menor que o cubo", { tamb_nucleo: 12, tamb_flange: 18 }, /pelo menos 16/],
    ["eixo grosso", { eixo: 14 }, /eixo grosso demais/],
    ["cordão grosso", { cord_esp: 14 }, /passagem do cordão não cabe/],
  ] as const)("recusa %s", async (_nome, troca, mensagem) => {
    const m = await carregarManifold();
    expect(() => tambor(m, { ...camposDoTambor(g), ...troca })).toThrow(mensagem);
  });

  it("aceita os extremos dos limites: eixo de 5 e de 12, cordão de 0,8 e de 2,5", async () => {
    const m = await carregarManifold();
    for (const eixo of [5, 12]) {
      for (const cord_esp of [0.8, 2.5]) {
        const s = tambor(m, { tamb_nucleo: 28, tamb_flange: 34, eixo, cord_esp });
        try {
          expect(s.genus()).toBe(3);
        } finally {
          s.delete();
        }
      }
    }
  });
});

describe("roldana", () => {
  it("peça única com o furo do eixo; volume igual à conta à mão", async () => {
    const m = await carregarManifold();
    const campos = { rold_flange: 20, rold_sulco: 12, rold_larg: 11 };
    const s = roldana(m, campos);
    try {
      expect(partesDe(s)).toBe(1);
      expect(s.genus()).toBe(1);
      const f = campos.rold_flange;
      const su = campos.rold_sulco;
      const w = campos.rold_larg;
      const rampa = (f - su) / 2;
      // Duas flanges retas, dois troncos de cone, o fundo do sulco, menos o furo.
      const tronco = (rampa / 3) * (areaDoPoligono(f) + areaDoPoligono(su) + Math.sqrt(areaDoPoligono(f) * areaDoPoligono(su)));
      const esperado =
        2 * 0.6 * areaDoPoligono(f) +
        2 * tronco +
        (w - 1.2 - 2 * rampa) * areaDoPoligono(su) -
        w * areaDoPoligono(3.4);
      // A revolução do Manifold arredonda na sétima casa; 1e-5 mm³ em 2117 basta.
      expect(s.volume()).toBeCloseTo(esperado, 4);
      const { min, max } = s.boundingBox();
      expect(max[2] - min[2]).toBeCloseTo(w, 9);
    } finally {
      s.delete();
    }
  });

  it.each([
    ["rold_larg", { rold_larg: -1 }, /rold_larg deve ser um número positivo/],
    ["rold_flange", { rold_flange: Number.POSITIVE_INFINITY }, /rold_flange deve ser um número positivo/],
    ["sulco maior que a flange", { rold_sulco: 14 }, /menor que a flange/],
    ["sulco pequeno", { rold_sulco: 5 }, /pequeno demais para o furo/],
    ["roldana estreita", { rold_larg: 6 }, /pequena demais para o sulco/],
  ] as const)("recusa %s", async (_nome, troca, mensagem) => {
    const m = await carregarManifold();
    expect(() => roldana(m, { ...camposDaRoldana(g), ...troca })).toThrow(mensagem);
  });
});

describe("sapata", () => {
  it("disco sem furo passante; volume igual à conta à mão", async () => {
    const m = await carregarManifold();
    const campos = { sapata_esp: 4, d_pressao: 8 };
    const s = sapata(m, campos);
    try {
      expect(partesDe(s)).toBe(1);
      expect(s.genus()).toBe(0);
      expect(s.volume()).toBeCloseTo(4 * areaDoPoligono(25) - 1.5 * areaDoPoligono(8.6), 6);
    } finally {
      s.delete();
    }
  });

  it.each([
    ["sapata_esp", { sapata_esp: 0 }, /sapata_esp deve ser um número positivo/],
    ["d_pressao", { d_pressao: Number.NaN }, /d_pressao deve ser um número positivo/],
    ["fina", { sapata_esp: 1.5 }, /maior que 1.5/],
    ["parafuso grosso", { d_pressao: 23 }, /grande demais/],
  ] as const)("recusa %s", async (_nome, troca, mensagem) => {
    const m = await carregarManifold();
    expect(() => sapata(m, { ...camposDaSapata(g), ...troca })).toThrow(mensagem);
  });
});

describe("cunho", () => {
  it("peça única com dois furos de parafuso na base; volume igual à conta à mão", async () => {
    const m = await carregarManifold();
    const s = cunho(m);
    try {
      expect(partesDe(s)).toBe(1);
      expect(s.genus()).toBe(2);
      let dobro = 0;
      for (let i = 0; i < PERFIL_DO_CUNHO.length; i++) {
        const [x0, y0] = PERFIL_DO_CUNHO[i]!;
        const [x1, y1] = PERFIL_DO_CUNHO[(i + 1) % PERFIL_DO_CUNHO.length]!;
        dobro += x0 * y1 - x1 * y0;
      }
      // Base de 4 mm atravessada pelos dois furos de 4,5 mm.
      const esperado = (Math.abs(dobro) / 2) * LARGURA_DO_CUNHO - 2 * 4 * areaDoPoligono(4.5);
      expect(s.volume()).toBeCloseTo(esperado, 6);
      const { min, max } = s.boundingBox();
      expect([max[0] - min[0], max[1] - min[1], max[2] - min[2]]).toEqual([64, 20, 14]);
    } finally {
      s.delete();
    }
  });
});
