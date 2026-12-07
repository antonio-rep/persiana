import { describe, expect, it } from "vitest";
import { JANELAS_DE_REFERENCIA, geometriaDeReferencia } from "../../teste/comparacao";
import { lerStlDeReferencia, listarStlDeReferencia } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { gravarStlBinario } from "../exportacao/stl";
import { carregarManifold } from "./manifold";
import { gerarPeca } from "./pecas";
import { PECAS_DO_GERAR_PY } from "./protocolo";
import { arquivoDaPedida, pecasDaConfiguracao, pedidaDaLista } from "./segmentos";
import {
  areaDaMalha,
  arestasAbertas,
  caixaDaMalha,
  lerStlBinario,
  volumeDaMalha,
} from "./stl-leitura";

/**
 * Fecho da fase 4 (F4.7, D49): o conjunto de STL que a aplicação entrega para
 * uma janela é o mesmo que o gerar.py gravou em `saida/<nome>/stl/`, arquivo
 * por arquivo. Cada peça passa pelo caminho inteiro da aplicação: `gerarPeca`
 * (o que o worker chama), `gravarStlBinario` (o que o botão Baixar grava) e é
 * relida do arquivo.
 */
describe.each(JANELAS_DE_REFERENCIA)("saída da aplicação contra saida/ (%s, %s)", (config, janela) => {
  const g = geometriaDeReferencia(config);
  const lista = pecasDaConfiguracao(g);
  const arquivos = listarStlDeReferencia(janela);

  it("os mesmos arquivos: nenhum STL sem peça, nenhuma peça sem STL", () => {
    expect(arquivos.length).toBeGreaterThanOrEqual(PECAS_DO_GERAR_PY.length);
    expect(lista.map((item) => item.arquivo).sort()).toEqual([...arquivos].sort());
    // E toda peça que o gerar.py faz aparece (os gabaritos ficam de fora: D50).
    expect(new Set(lista.map((item) => pedidaDaLista(item).peca))).toEqual(new Set(PECAS_DO_GERAR_PY));
  });

  it.each(lista.map((item) => [item.arquivo, item] as const))(
    "%s: o STL baixado é fechado e igual ao do gerar.py em volume, área e caixa",
    async (arquivo, item) => {
      const m = await carregarManifold();
      const pedida = pedidaDaLista(item);
      expect(arquivoDaPedida(pedida)).toBe(arquivo);
      const referencia = lerStlDeReferencia(janela, arquivo);

      const contagem = contarVivos(m);
      let bytes: Uint8Array;
      try {
        const peca = gerarPeca(m, pedida.peca, g, pedida.segmento);
        expect(contagem.criados()).toBeGreaterThan(0);
        expect(contagem.vivos()).toBe(0);
        bytes = gravarStlBinario(peca);
      } finally {
        contagem.parar();
      }
      const baixado = lerStlBinario(bytes);

      expect(arestasAbertas(referencia.posicoes)).toBe(0);
      expect(arestasAbertas(baixado.posicoes)).toBe(0);
      expect(baixado.posicoes.length).toBeGreaterThan(0);

      const volume = volumeDaMalha(referencia.posicoes);
      const area = areaDaMalha(referencia.posicoes);
      expect(volume).toBeGreaterThan(100);
      expect(Math.abs(volumeDaMalha(baixado.posicoes) - volume) / volume).toBeLessThan(1e-5);
      expect(Math.abs(areaDaMalha(baixado.posicoes) - area) / area).toBeLessThan(1e-5);

      const a = caixaDaMalha(baixado.posicoes);
      const b = caixaDaMalha(referencia.posicoes);
      for (const eixo of [0, 1, 2] as const) {
        expect(Math.abs(a.min[eixo]! - b.min[eixo]!)).toBeLessThan(1e-4);
        expect(Math.abs(a.max[eixo]! - b.max[eixo]!)).toBeLessThan(1e-4);
      }
    },
  );
});
