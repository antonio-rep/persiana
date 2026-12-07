import { describe, expect, it } from "vitest";
import { MARGEM_DA_MESA, cabeNaMesa, tamanhoNaMesa, verificarMesa } from "./mesa";
import { gabaritosDaConfiguracao } from "../geometria/gabaritos";
import { carregarManifold } from "../geometria/manifold";
import { gerarPeca } from "../geometria/pecas";
import { arquivoDaPedida, pecasDaConfiguracao, pedidaDaLista } from "../geometria/segmentos";
import { calcular } from "../nucleo/calcular";
import type { Geometria } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";

function geometriaPadrao(): Geometria {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error(r.erro.mensagem);
  return r.g;
}

describe("cabeNaMesa: a regra do exportar do gerar.py (D56)", () => {
  it("a margem é a do gerar.py", () => {
    expect(MARGEM_DA_MESA).toBe(10);
  });

  it("em X e Y vale mesa - 10, com a borda incluída", () => {
    expect(cabeNaMesa([290, 10, 10], 300)).toBe(true);
    expect(cabeNaMesa([290.001, 10, 10], 300)).toBe(false);
    expect(cabeNaMesa([10, 290, 10], 300)).toBe(true);
    expect(cabeNaMesa([10, 290.001, 10], 300)).toBe(false);
    expect(cabeNaMesa([290, 290, 10], 300)).toBe(true);
  });

  it("na altura vale a mesa inteira, sem margem", () => {
    expect(cabeNaMesa([10, 10, 300], 300)).toBe(true);
    expect(cabeNaMesa([10, 10, 300.001], 300)).toBe(false);
    expect(cabeNaMesa([10, 10, 295], 300)).toBe(true);
  });

  it("não gira a peça: comprida demais num eixo não cabe, mesmo cabendo na diagonal", () => {
    expect(cabeNaMesa([300, 5, 5], 300)).toBe(false);
  });

  it("medida que não é número finito e positivo não cabe", () => {
    expect(cabeNaMesa([Number.NaN, 10, 10], 300)).toBe(false);
    expect(cabeNaMesa([10, Number.POSITIVE_INFINITY, 10], 300)).toBe(false);
    expect(cabeNaMesa([10, 10, 0], 300)).toBe(false);
    expect(cabeNaMesa([-1, 10, 10], 300)).toBe(false);
  });

  it("recusa mesa que não é número positivo", () => {
    expect(() => cabeNaMesa([10, 10, 10], 0)).toThrow("lado da mesa");
    expect(() => cabeNaMesa([10, 10, 10], Number.NaN)).toThrow("lado da mesa");
  });
});

describe("tamanhoNaMesa", () => {
  it("é a caixa envolvente, onde quer que a peça esteja", () => {
    const posicoes = new Float32Array([5, -3, 2, 15, -3, 2, 5, 4, 2, 5, -3, 32]);
    expect(tamanhoNaMesa(posicoes)).toEqual([10, 7, 30]);
    const deslocada = posicoes.map((v, i) => v + [100, -50, 7][i % 3]!);
    expect(tamanhoNaMesa(deslocada)).toEqual([10, 7, 30]);
  });

  it("lança com malha vazia", () => {
    expect(() => tamanhoNaMesa(new Float32Array(0))).toThrow("malha vazia");
    expect(() => verificarMesa(new Float32Array(0), 300)).toThrow("malha vazia");
  });
});

describe("verificarMesa nas peças da configuração padrão", () => {
  const g = geometriaPadrao();
  const pedidas = [
    ...pecasDaConfiguracao(g),
    ...gabaritosDaConfiguracao(g, CONFIG_PADRAO.gabaritos).pecas,
  ].map(pedidaDaLista);

  it("todas cabem na mesa de 300 mm da configuração", async () => {
    const m = await carregarManifold();
    expect(CONFIG_PADRAO.impressora.mesa).toBe(300);
    expect(pedidas.length).toBeGreaterThan(20);
    for (const pedida of pedidas) {
      const p = gerarPeca(m, pedida.peca, g, pedida.segmento, CONFIG_PADRAO.gabaritos);
      const v = verificarMesa(p.posicoes, CONFIG_PADRAO.impressora.mesa);
      expect(v.cabe, arquivoDaPedida(pedida)).toBe(true);
    }
  }, 60_000);

  it("a primeira travessa (215,5 mm) é recusada numa mesa de 220 e aceita numa de 226", async () => {
    const m = await carregarManifold();
    const primeira = pedidas.find((pedida) => pedida.peca === "travessa");
    expect(primeira).toBeDefined();
    const p = gerarPeca(m, "travessa", g, primeira!.segmento);
    const [x, y, z] = tamanhoNaMesa(p.posicoes);
    expect(x).toBeCloseTo(215.5, 1);
    expect(y).toBeCloseTo(119.8, 1);
    expect(z).toBeCloseTo(48, 3);
    expect(verificarMesa(p.posicoes, 220).cabe).toBe(false);
    expect(verificarMesa(p.posicoes, 226).cabe).toBe(true);
  }, 60_000);

  it("a ponteira mede o que o gerar.py põe na lista: 102,2 x 10 x 27,2 mm", async () => {
    const m = await carregarManifold();
    const [x, y, z] = tamanhoNaMesa(gerarPeca(m, "ponteira", g).posicoes);
    expect(x).toBeCloseTo(102.2, 1);
    expect(y).toBeCloseTo(10, 3);
    expect(z).toBeCloseTo(27.2, 1);
  });
});
