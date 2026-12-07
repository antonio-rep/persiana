import type { Manifold } from "manifold-3d";
import { describe, expect, it } from "vitest";
import {
  JANELAS_DE_REFERENCIA,
  compararComMedidas,
  compararComStl,
  geometriaDaVariacao,
  geometriaDeReferencia,
} from "../../teste/comparacao";
import { lerReferenciaDePecas, lerStlDeReferencia } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { carregarManifold } from "./manifold";
import { emPosicaoDeImpressao } from "./pecas";
import { segmentosDaTravessa } from "./segmentos";
import { camposDaTravessa, emendaDaTravessa, travessa } from "./travessa";

/** Travessa e emenda (F4.6b, D48). */

const REFERENCIA = lerReferenciaDePecas();
const g = geometriaDeReferencia("config_janela_233x144.json");

function partesDe(s: Manifold): number {
  const partes = s.decompose();
  try {
    return partes.length;
  } finally {
    for (const parte of partes) parte.delete();
  }
}

/** Todo segmento de toda variação: [rótulo, variação, número do grupo]. */
const SEGMENTOS = REFERENCIA.variacoes.flatMap((variacao) =>
  Object.keys(variacao.pecas)
    .filter((arquivo) => /^travessa_\d+$/.test(arquivo))
    .map((arquivo) => [`${variacao.nome} / ${arquivo}`, variacao, arquivo] as const),
);

describe("travessa: cada segmento contra o do Blender", () => {
  it("todo segmento da referência chega fechado: o gerar.py fecha as costuras do Blender (P19, D54)", () => {
    const abertos = SEGMENTOS.filter(([, v, arquivo]) => v.pecas[arquivo]?.abertas !== 0);
    expect(SEGMENTOS.length).toBeGreaterThanOrEqual(100);
    expect(abertos.map(([rotulo]) => rotulo)).toEqual([]);
  });

  it.each(SEGMENTOS)("%s", async (_rotulo, variacao, arquivo) => {
    const m = await carregarManifold();
    const gv = geometriaDaVariacao(variacao);
    const grupo = segmentosDaTravessa(gv).grupos.find((x) => x.arquivo === arquivo);
    if (grupo === undefined) throw new Error("grupo ausente");
    const referencia = variacao.pecas[arquivo];
    if (referencia === undefined) throw new Error("peça ausente na referência");
    const contagem = contarVivos(m);
    try {
      const s = emPosicaoDeImpressao(
        travessa(m, camposDaTravessa(gv), gv.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes),
      );
      try {
        const d = compararComMedidas(s, referencia);
        // Do lado da aplicação a malha é sempre fechada e a peça é uma só.
        expect(d.defeitos).toEqual([]);
        expect(partesDe(s)).toBe(1);
        expect(d.caixa).toBeLessThan(2e-4);
        // Vale também nos segmentos em que a booleana do Blender deixa um furo
        // sem área, que o gerar.py fecha (P19, D54): as medidas batem (D49).
        expect(d.volumeRelativo).toBeLessThan(1e-4);
        expect(d.areaRelativa).toBeLessThan(1e-4);
      } finally {
        s.delete();
      }
      expect(contagem.criados()).toBeGreaterThan(0);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });
});

describe.each(JANELAS_DE_REFERENCIA)("travessa contra o STL do gerar.py (%s, %s)", (arquivo, janela) => {
  const gj = geometriaDeReferencia(arquivo);
  const grupos = segmentosDaTravessa(gj).grupos;

  it.each(grupos.map((grupo) => [grupo.arquivo, grupo] as const))(
    "%s: mesmo volume, área e caixa envolvente; malha fechada",
    async (nome, grupo) => {
      const m = await carregarManifold();
      const ref = lerStlDeReferencia(janela, nome);
      const s = emPosicaoDeImpressao(
        travessa(m, camposDaTravessa(gj), gj.Ltseg, grupo.pontaEsq, grupo.pontaDir, grupo.estacoes),
      );
      try {
        const d = compararComStl(s, ref);
        expect(d.defeitos).toEqual([]);
        expect(d.abertasNaReferencia).toBe(0);
        expect(d.volumeDaReferencia).toBeGreaterThan(5000);
        expect(d.volume / d.volumeDaReferencia).toBeLessThan(1e-5);
        expect(d.area / d.areaDaReferencia).toBeLessThan(1e-5);
        expect(d.caixa).toBeLessThan(1e-4);
      } finally {
        s.delete();
      }
    },
  );

  it("emenda: mesmo volume, área e caixa envolvente; malha fechada", async () => {
    const m = await carregarManifold();
    const ref = lerStlDeReferencia(janela, "emenda_travessa");
    const s = emPosicaoDeImpressao(emendaDaTravessa(m, gj, gj.luva_comp));
    try {
      const d = compararComStl(s, ref);
      expect(d.defeitos).toEqual([]);
      expect(d.abertasNaReferencia).toBe(0);
      expect(d.volume).toBeLessThan(0.01);
      expect(d.area).toBeLessThan(0.01);
      expect(d.caixa).toBeLessThan(5e-5);
    } finally {
      s.delete();
    }
  });
});

describe("emenda da travessa: cada variação contra o Blender", () => {
  it.each(REFERENCIA.variacoes.map((v) => [v.nome, v] as const))("%s", async (_nome, variacao) => {
    const m = await carregarManifold();
    const gv = geometriaDaVariacao(variacao);
    const referencia = variacao.pecas["emenda_travessa"];
    if (referencia === undefined) throw new Error("emenda ausente na referência");
    const s = emPosicaoDeImpressao(emendaDaTravessa(m, gv, gv.luva_comp));
    try {
      const d = compararComMedidas(s, referencia);
      expect(d.defeitos).toEqual([]);
      expect(referencia.abertas).toBe(0);
      expect(d.volumeRelativo).toBeLessThan(1e-4);
      expect(d.areaRelativa).toBeLessThan(1e-4);
      expect(d.caixa).toBeLessThan(2e-4);
    } finally {
      s.delete();
    }
  });
});

describe("travessa: forma", () => {
  const campos = camposDaTravessa(g);

  it("segmento liso do meio: calha com as duas orelhas e nada mais", async () => {
    const m = await carregarManifold();
    const s = travessa(m, campos, 200, false, false, []);
    try {
      expect(partesDe(s)).toBe(1);
      // Um furo de parafuso em cada orelha.
      expect(s.genus()).toBe(2);
      const { min, max } = s.boundingBox();
      expect(min[0]).toBeCloseTo(0, 6);
      expect(max[0]).toBeCloseTo(200, 6);
      expect(min[1]).toBeCloseTo(g.Y0 - g.tr_parede - 14, 6);
      expect(max[1]).toBeCloseTo(g.Y1 + g.tr_parede + 14, 6);
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(g.tr_alt + g.folga_topo, 6);
    } finally {
      s.delete();
    }
  });

  it("pontas: a língua passa do comprimento, para entrar no canal do perfil U", async () => {
    const m = await carregarManifold();
    const esq = travessa(m, campos, 200, true, false, []);
    const dir = travessa(m, campos, 200, false, true, []);
    try {
      expect(esq.boundingBox().min[0]).toBeCloseTo(-g.tr_lingua, 6);
      expect(esq.boundingBox().max[0]).toBeCloseTo(200, 6);
      expect(dir.boundingBox().min[0]).toBeCloseTo(0, 6);
      expect(dir.boundingBox().max[0]).toBeCloseTo(200 + g.tr_lingua, 6);
      expect(partesDe(esq)).toBe(1);
      expect(partesDe(dir)).toBe(1);
    } finally {
      esq.delete();
      dir.delete();
    }
  });

  it("estação com cabo tem um furo a mais que a sem cabo, e menos material", async () => {
    const m = await carregarManifold();
    const sem = travessa(m, campos, 200, false, false, [[100, false]]);
    const com = travessa(m, campos, 200, false, false, [[100, true]]);
    try {
      expect(com.genus()).toBe(sem.genus() + 1);
      expect(com.volume()).toBeLessThan(sem.volume());
      expect(partesDe(sem)).toBe(1);
      expect(partesDe(com)).toBe(1);
    } finally {
      sem.delete();
      com.delete();
    }
  });
});

describe("travessa e emenda: recusas", () => {
  const campos = camposDaTravessa(g);

  it("segmento sem lugar para a orelha", async () => {
    const m = await carregarManifold();
    expect(() => travessa(m, campos, 100, true, true, [[50, true]])).toThrow(
      /sem espaço para a orelha de fixação/,
    );
  });

  it.each([
    ["comprimento", () => [campos, 0, []] as const, /comprimento deve ser positivo/],
    ["tr_alt", () => [{ ...campos, tr_alt: Number.NaN }, 200, []] as const, /tr_alt deve ser um número/],
    ["eixo", () => [{ ...campos, eixo: 0 }, 200, []] as const, /eixo deve ser positivo/],
    ["folga_topo", () => [{ ...campos, folga_topo: -1 }, 200, []] as const, /folga_topo não pode ser negativa/],
    ["Y0 e Y1", () => [{ ...campos, Y0: campos.Y1 }, 200, []] as const, /Y0 deve ser menor/],
    ["estação fora", () => [campos, 200, [[250, false]]] as const, /estação fora do segmento/],
    ["estação NaN", () => [campos, 200, [[Number.NaN, false]]] as const, /estação inválida/],
  ] as const)("recusa %s", async (_nome, caso, mensagem) => {
    const m = await carregarManifold();
    const [c, comprimento, estacoes] = caso();
    expect(() => travessa(m, c, comprimento, false, false, estacoes)).toThrow(mensagem);
  });

  it("folga_topo zero é aceita (limite inferior do campo)", async () => {
    const m = await carregarManifold();
    const s = travessa(m, { ...campos, folga_topo: 0 }, 200, false, false, []);
    try {
      expect(s.boundingBox().max[2]).toBeCloseTo(g.tr_alt, 6);
    } finally {
      s.delete();
    }
  });

  it("emenda: comprimento e largura inválidos", async () => {
    const m = await carregarManifold();
    expect(() => emendaDaTravessa(m, g, 0)).toThrow(/comprimento deve ser positivo/);
    expect(() => emendaDaTravessa(m, g, Number.NaN)).toThrow(/comprimento deve ser um número/);
    expect(() => emendaDaTravessa(m, { ...g, Y1: g.Y0 + 3 }, 40)).toThrow(/estreita demais/);
  });
});

describe("travessa: memória", () => {
  it("gerar e apagar muitas vezes não acumula memória do WASM", async () => {
    const m = await carregarManifold();
    const campos = camposDaTravessa(g);
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const uma = (): void => {
      travessa(m, campos, 200, true, false, [[100, true]]).delete();
    };
    for (let i = 0; i < 10; i++) uma();
    const antes = mb();
    for (let i = 0; i < 100; i++) uma();
    expect(mb() - antes).toBeLessThan(20);
  }, 120_000);
});
