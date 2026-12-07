import { describe, expect, it } from "vitest";
import { compararComMedidas, geometriaDaVariacao } from "../../teste/comparacao";
import { hashDoGerarPy, lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { carregarManifold } from "./manifold";
import { solidoDaPeca } from "./pecas";
import { PECAS_DO_GERAR_PY } from "./protocolo";

/**
 * Cada peça da aplicação contra a mesma peça construída pelo Blender com o
 * `construir(g)` do gerar.py, em configurações variadas (D44).
 */

const REFERENCIA = lerReferenciaDePecas();

/**
 * Quantas formas distintas de cada peça a referência tem de trazer. Roldana e
 * cunho não dependem da configuração; a sapata só muda com o parafuso de
 * pressão (D46).
 */
/**
 * Peças de arquivo único, que toda configuração tem. A travessa (um arquivo
 * por grupo de segmentos) e a emenda (só com mais de um segmento) são
 * conferidas contra a mesma referência em `travessa.test.ts`.
 */
type PecaFixa = Exclude<(typeof PECAS_DO_GERAR_PY)[number], "travessa" | "emenda_travessa">;
const PECAS_FIXAS = PECAS_DO_GERAR_PY.filter(
  (peca): peca is PecaFixa => peca !== "travessa" && peca !== "emenda_travessa",
);

const FORMAS_MINIMAS: Readonly<Record<PecaFixa, number>> = {
  ponteira: 5,
  passador: 5,
  tambor: 5,
  roldana: 1,
  sapata: 2,
  cunho: 1,
  suporte_guia: 5,
  teste_suporte: 5,
};

describe("referência de peças", () => {
  it("foi gerada com o gerar.py atual", () => {
    expect(REFERENCIA.sha256_gerar_py).toBe(hashDoGerarPy());
  });

  it("tem as duas janelas de referência e variações de cada grupo de medidas", () => {
    const nomes = REFERENCIA.variacoes.map((v) => v.nome);
    expect(nomes).toContain("janela_exemplo");
    expect(nomes).toContain("janela_233x144");
    expect(new Set(nomes).size).toBe(nomes.length);
    expect(nomes.length).toBeGreaterThanOrEqual(19);
  });

  it.each(PECAS_FIXAS)("%s: as variações cobrem as formas que a peça pode ter", (peca) => {
    const volumes = new Set(REFERENCIA.variacoes.map((v) => v.pecas[peca]?.volume));
    expect(volumes.has(undefined)).toBe(false);
    expect(volumes.size).toBeGreaterThanOrEqual(FORMAS_MINIMAS[peca]);
  });

  it.each(PECAS_FIXAS)("%s: o Blender fechou a malha em todas as variações", (peca) => {
    for (const v of REFERENCIA.variacoes) {
      expect(v.pecas[peca]?.abertas, v.nome).toBe(0);
    }
  });
});

describe.each(PECAS_FIXAS)("%s: igual à do Blender em cada variação", (peca) => {
  it.each(REFERENCIA.variacoes.map((v) => [v.nome, v] as const))("%s", async (_nome, variacao) => {
    const m = await carregarManifold();
    const referencia = variacao.pecas[peca];
    if (referencia === undefined) throw new Error("peça ausente na referência");
    const contagem = contarVivos(m);
    try {
      const s = solidoDaPeca(m, peca, geometriaDaVariacao(variacao));
      try {
        const d = compararComMedidas(s, referencia);
        expect(d.defeitos).toEqual([]);
        expect(d.volumeRelativo).toBeLessThan(1e-4);
        expect(d.areaRelativa).toBeLessThan(1e-4);
        expect(d.caixa).toBeLessThan(2e-4);
      } finally {
        s.delete();
      }
      // Nenhum intermediário esquecido, em nenhuma variação (D49).
      expect(contagem.criados()).toBeGreaterThan(0);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });
});
