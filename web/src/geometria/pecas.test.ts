import { describe, expect, it } from "vitest";
import { malhaValida } from "./malha";
import { carregarManifold } from "./manifold";
import { gerarPeca } from "./pecas";
import { ehResposta } from "./protocolo";

describe("gerarPeca", () => {
  it("ponteira: malha válida, que passa na validação do protocolo", async () => {
    const m = await carregarManifold();
    const p = gerarPeca(m, "ponteira");
    expect(malhaValida(p)).toBe(true);
    expect(p.volume).toBeCloseTo(4046.817, 2);
    expect(
      ehResposta({ tipo: "peca", id: 1, peca: "ponteira", ...p, milissegundos: 1 }),
    ).toBe(true);
  });

  it("malha continua legível depois de novas alocações no WASM (é cópia)", async () => {
    const m = await carregarManifold();
    const p = gerarPeca(m, "ponteira");
    const copia = p.posicoes.slice();
    for (let i = 0; i < 50; i++) gerarPeca(m, "ponteira");
    expect(p.posicoes).toEqual(copia);
  });

  it("libera o sólido: gerar muitas vezes não acumula memória no WASM", async () => {
    const m = await carregarManifold();
    const mb = (): number => process.memoryUsage().external / 1_048_576;
    for (let i = 0; i < 50; i++) gerarPeca(m, "ponteira");
    const antes = mb();
    for (let i = 0; i < 2_000; i++) gerarPeca(m, "ponteira");
    expect(mb() - antes).toBeLessThan(20);
  });
});
