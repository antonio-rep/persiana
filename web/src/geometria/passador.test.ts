import { describe, expect, it } from "vitest";
import {
  JANELAS_DE_REFERENCIA,
  compararComStl,
  geometriaDaVariacao,
  geometriaDeReferencia,
} from "../../teste/comparacao";
import { lerReferenciaDePecas, lerStlDeReferencia } from "../../teste/referencia";
import { extrairMalha } from "./malha";
import { carregarManifold } from "./manifold";
import { camposDoPassador, passador } from "./passador";
import type { CamposDoPassador } from "./passador";
import { caixaDaMalha } from "./stl-leitura";

const REFERENCIA = lerReferenciaDePecas();
const g = geometriaDeReferencia("config_janela_233x144.json");
const CAMPOS = camposDoPassador(g);

describe("camposDoPassador", () => {
  it("recorta de g os 20 campos que o passador usa, sem mudar valores", () => {
    expect(Object.keys(CAMPOS)).toHaveLength(20);
    for (const [campo, valor] of Object.entries(CAMPOS)) {
      expect(valor, campo).toBe(g[campo as keyof CamposDoPassador]);
    }
  });
});

describe.each(JANELAS_DE_REFERENCIA)(
  "passador: equivalência com o gerar.py (%s, %s)",
  (arquivo, janela) => {
    it("mesmo volume, área e caixa envolvente do STL; malha fechada", async () => {
      const m = await carregarManifold();
      const ref = lerStlDeReferencia(janela, "passador");
      const s = passador(m, camposDoPassador(geometriaDeReferencia(arquivo)));
      try {
        const d = compararComStl(s, ref);
        expect(d.defeitos).toEqual([]);
        expect(d.abertasNaReferencia).toBe(0);
        expect(d.volumeDaReferencia).toBeGreaterThan(1000);
        expect(d.volume).toBeLessThan(0.01);
        expect(d.volumeDoSolido).toBeLessThan(0.01);
        expect(d.area).toBeLessThan(0.01);
        expect(d.caixa).toBeLessThan(5e-5);
      } finally {
        s.delete();
      }
    });
  },
);

describe("passador: forma", () => {
  it("peça única; luva aberta nas duas pontas e dois rasgos passantes em cada placa", async () => {
    const m = await carregarManifold();
    const s = passador(m, CAMPOS);
    const partes = s.decompose();
    try {
      expect(partes).toHaveLength(1);
      // Tubo da luva (1) mais um furo por rasgo, dois em cada face (4).
      expect(s.genus()).toBe(5);
    } finally {
      for (const parte of partes) parte.delete();
      s.delete();
    }
  });

  it("nasce na posição de impressão: centrado em XY, anel em Z = 0", async () => {
    const m = await carregarManifold();
    const s = passador(m, CAMPOS);
    try {
      const c = caixaDaMalha(extrairMalha(s).posicoes);
      expect(c.min[0]).toBeCloseTo(-g.wy, 5);
      expect(c.max[0]).toBeCloseTo(g.wy, 5);
      expect(c.min[1]).toBeCloseTo(-g.tp / 2, 5);
      expect(c.max[1]).toBeCloseTo(g.tp / 2, 5);
      expect(c.min[2]).toBe(0);
      expect(c.max[2]).toBeCloseTo(g.pass_comp, 5);
    } finally {
      s.delete();
    }
  });

  it("cordão mais grosso tira mais material das fendas e dos rasgos", async () => {
    const m = await carregarManifold();
    const a = passador(m, CAMPOS);
    const b = passador(m, { ...CAMPOS, cord_esp: CAMPOS.cord_esp + 0.5 });
    try {
      expect(b.volume()).toBeLessThan(a.volume());
    } finally {
      a.delete();
      b.delete();
    }
  });
});

describe("passador: recusas", () => {
  it.each(REFERENCIA.recusas.filter((r) => r.peca === "passador").map((r) => [r.nome, r] as const))(
    "%s: lança a recusa dos rasgos, como o gerar.py",
    async (_nome, recusa) => {
      const m = await carregarManifold();
      const campos = camposDoPassador(geometriaDaVariacao(recusa));
      expect(() => passador(m, campos)).toThrow(/lâmina estreita demais para os rasgos/);
    },
  );

  it.each([
    ["c", { c: 0 }, /c deve ser positivo/],
    ["tp", { tp: Number.NaN }, /tp deve ser um número/],
    ["pass_comp", { pass_comp: Number.POSITIVE_INFINITY }, /pass_comp deve ser um número/],
    ["cabo", { cabo: -2 }, /cabo deve ser positivo/],
    ["fech", { fech: Math.PI / 2 }, /menor que 90 graus/],
    ["tp fino", { tp: CAMPOS.t }, /maior que a espessura da tira/],
    ["casca", { forro_casca: CAMPOS.t / 2 }, /menor que metade da espessura/],
    ["fenda funda", { entalhe: CAMPOS.wy - CAMPOS.c / 2 }, /chegaria ao vão da tira/],
    ["peça curta", { pass_comp: CAMPOS.anel }, /maior que o anel/],
    ["rasgo fora", { dx_cabo: CAMPOS.pass_comp }, /rasgo do cabo sai do comprimento/],
    ["rasgo largo", { rasgo_cord: 40 }, /rasgo do cordão sai do comprimento/],
  ] as const)("recusa %s inválido", async (_nome, troca, mensagem) => {
    const m = await carregarManifold();
    expect(() => passador(m, { ...CAMPOS, ...troca })).toThrow(mensagem);
  });

  it("y_cabo negativo é o normal (cabo do outro lado do eixo) e é aceito", async () => {
    const m = await carregarManifold();
    expect(CAMPOS.y_cabo).toBeLessThan(0);
    const s = passador(m, CAMPOS);
    s.delete();
  });
});

describe("passador: memória", () => {
  it("gerar e apagar muitas vezes não acumula memória do WASM", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    for (let i = 0; i < 30; i++) passador(m, CAMPOS).delete();
    const antes = mb();
    for (let i = 0; i < 300; i++) passador(m, CAMPOS).delete();
    expect(mb() - antes).toBeLessThan(20);
  }, 60_000);

  it("recusar muitas vezes não acumula memória do WASM", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    const ruim = { ...CAMPOS, c: 30 };
    const tentar = (): void => {
      expect(() => passador(m, ruim)).toThrow();
    };
    for (let i = 0; i < 50; i++) tentar();
    const antes = mb();
    for (let i = 0; i < 3000; i++) tentar();
    expect(mb() - antes).toBeLessThan(20);
  }, 60_000);
});
