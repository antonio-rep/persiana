import { describe, expect, it } from "vitest";
import { geometriaDaVariacao, geometriaDeReferencia } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { RECUSA_DOS_RASGOS, faixaDoRasgo, rasgosDoPassador } from "./rasgos";

const REFERENCIA = lerReferenciaDePecas();
const g = geometriaDeReferencia("config_janela_233x144.json");

const semAcento = (texto: string): string => texto.normalize("NFD").replace(/[̀-ͯ]/g, "");

describe("faixaDoRasgo", () => {
  // Valores do `faixa_rasgo` do gerar.py (Python 3, fora do Blender) para
  // config_janela_233x144.json, em 2026-12-07.
  it.each([
    ["cordão, face de cima", "y_cord", "cord_elev", 1, [1.5, 28.856409098088534]],
    ["cabo, face de cima", "y_cabo", "cabo", 1, [-5.0, 6.927876096865391]],
    ["cordão, face de baixo", "y_cord", "cord_elev", -1, [-8.389778296946934, 5.502851032724258]],
    ["cabo, face de baixo", "y_cabo", "cabo", -1, [-27.39450689800699, -2.0]],
  ] as const)("%s: igual ao gerar.py", (_nome, y, diametro, sinal, esperado) => {
    const faixa = faixaDoRasgo(g, g[y], g[diametro] / 2, sinal);
    expect(faixa[0]).toBeCloseTo(esperado[0], 10);
    expect(faixa[1]).toBeCloseTo(esperado[1], 10);
  });

  it("com a lâmina aberta a linha está em y0: a faixa cobre y0 ± raio com 0,5 de sobra", () => {
    for (const sinal of [1, -1] as const) {
      const [a, b] = faixaDoRasgo(g, 7, 1.5, sinal);
      expect(a).toBeLessThanOrEqual(7 - 1.5 - 0.5 + 1e-12);
      expect(b).toBeGreaterThanOrEqual(7 + 1.5 + 0.5 - 1e-12);
    }
  });

  it("as duas faces são espelhadas: trocar o lado da linha e a face inverte a faixa", () => {
    const cima = faixaDoRasgo(g, 6, 1.2, 1);
    const baixo = faixaDoRasgo(g, -6, 1.2, -1);
    expect(baixo[0]).toBeCloseTo(-cima[1], 12);
    expect(baixo[1]).toBeCloseTo(-cima[0], 12);
  });

  it("fechar mais, linha mais grossa ou passador mais espesso só alargam a faixa", () => {
    const largura = (f: readonly [number, number]): number => f[1] - f[0];
    const base = faixaDoRasgo(g, 5, 1, 1);
    expect(largura(faixaDoRasgo({ ...g, fech: g.fech + 0.1 }, 5, 1, 1))).toBeGreaterThan(largura(base));
    expect(largura(faixaDoRasgo(g, 5, 2, 1))).toBeGreaterThan(largura(base));
    expect(largura(faixaDoRasgo({ ...g, tp: g.tp + 2 }, 5, 1, 1))).toBeGreaterThan(largura(base));
  });

  it("sem giro (ângulo quase zero) a faixa é só o diâmetro mais a sobra", () => {
    const [a, b] = faixaDoRasgo({ ...g, fech: 1e-9 }, 5, 1, 1);
    expect(a).toBeCloseTo(3.5, 6);
    expect(b).toBeCloseTo(6.5, 6);
  });
});

describe("rasgosDoPassador", () => {
  it.each(REFERENCIA.variacoes.map((v) => [v.nome, v] as const))(
    "%s: aceita, com placas dentro da lâmina",
    (_nome, variacao) => {
      const gv = geometriaDaVariacao(variacao);
      const r = rasgosDoPassador(gv);
      if (!r.ok) throw new Error(r.mensagem);
      const bx = gv.c / 2 + gv.fw;
      expect(r.faces.map((f) => f.sinal)).toEqual([1, -1]);
      for (const face of r.faces) {
        // A placa é a união dos dois rasgos mais 3 mm de cada lado.
        expect(face.placa[0]).toBeCloseTo(Math.min(face.cordao[0], face.cabo[0]) - 3, 12);
        expect(face.placa[1]).toBeCloseTo(Math.max(face.cordao[1], face.cabo[1]) + 3, 12);
        expect(face.placa[0]).toBeGreaterThanOrEqual(-bx + 2);
        expect(face.placa[1]).toBeLessThanOrEqual(bx - 2);
        expect(face.cordao[0]).toBeLessThan(face.cordao[1]);
        expect(face.cabo[0]).toBeLessThan(face.cabo[1]);
      }
      expect(r.foraEsq).toBe(Math.min(r.faces[0].placa[0], r.faces[1].placa[0]));
      expect(r.foraDir).toBe(Math.max(r.faces[0].placa[1], r.faces[1].placa[1]));
    },
  );

  it("a referência tem recusas do passador() confirmadas pelo gerar.py", () => {
    const doPassador = REFERENCIA.recusas.filter((r) => r.peca === "passador");
    expect(doPassador.length).toBeGreaterThanOrEqual(2);
  });

  it.each(REFERENCIA.recusas.filter((r) => r.peca === "passador").map((r) => [r.nome, r] as const))(
    "%s: recusa com a mesma mensagem do gerar.py",
    (_nome, recusa) => {
      const r = rasgosDoPassador(geometriaDaVariacao(recusa));
      expect(r.ok).toBe(false);
      if (r.ok) return;
      expect(r.mensagem).toBe(RECUSA_DOS_RASGOS);
      expect(semAcento(r.mensagem)).toBe(recusa.mensagem);
    },
  );

  it("placa no limite exato é aceita; um pouco além é recusada", () => {
    const r = rasgosDoPassador(g);
    if (!r.ok) throw new Error(r.mensagem);
    const precisa = Math.max(-r.foraEsq, r.foraDir) + 2; // bx mínimo
    const larguraMinima = 2 * (precisa - g.fw);
    expect(rasgosDoPassador({ ...g, c: larguraMinima + 1e-9 }).ok).toBe(true);
    expect(rasgosDoPassador({ ...g, c: larguraMinima - 1e-6 }).ok).toBe(false);
  });

  it("medida não finita é recusada, não aceita por engano", () => {
    expect(rasgosDoPassador({ ...g, y_cabo: Number.NaN }).ok).toBe(false);
    expect(rasgosDoPassador({ ...g, fech: Number.NaN }).ok).toBe(false);
    expect(rasgosDoPassador({ ...g, cabo: Number.POSITIVE_INFINITY }).ok).toBe(false);
  });
});
