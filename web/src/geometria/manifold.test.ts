import { describe, expect, it } from "vitest";
import { carregarManifold, solidoDeProva } from "./manifold";
import { PROVA_VOLUME_ESPERADO } from "./manifold-prova";

describe("carregarManifold", () => {
  it("carrega uma única vez", async () => {
    const a = await carregarManifold();
    const b = await carregarManifold();
    expect(a).toBe(b);
  });

  it("recusa segundo carregamento com outro endereço de WASM", async () => {
    await carregarManifold();
    await expect(carregarManifold("outro.wasm")).rejects.toThrow(
      /outro endereço/,
    );
  });
});

describe("Manifold: operações básicas", () => {
  it("cubo tem volume e malha esperados", async () => {
    const m = await carregarManifold();
    const cubo = m.Manifold.cube([10, 20, 30]);
    try {
      expect(cubo.status()).toBe("NoError");
      expect(cubo.volume()).toBeCloseTo(6000, 6);
      expect(cubo.numTri()).toBe(12);
      expect(cubo.genus()).toBe(0);
    } finally {
      cubo.delete();
    }
  });

  it("diferença que atravessa a peça cria furo (gênero 1)", async () => {
    const m = await carregarManifold();
    const bloco = m.Manifold.cube([10, 10, 10], true);
    const broca = m.Manifold.cube([4, 4, 20], true);
    const furado = bloco.subtract(broca);
    try {
      expect(furado.status()).toBe("NoError");
      expect(furado.volume()).toBeCloseTo(1000 - 4 * 4 * 10, 6);
      expect(furado.genus()).toBe(1);
      expect(furado.isEmpty()).toBe(false);
    } finally {
      furado.delete();
      broca.delete();
      bloco.delete();
    }
  });

  it("diferença total resulta em sólido vazio", async () => {
    const m = await carregarManifold();
    const pequeno = m.Manifold.cube(2, true);
    const grande = m.Manifold.cube(5, true);
    const nada = pequeno.subtract(grande);
    try {
      expect(nada.isEmpty()).toBe(true);
      expect(nada.volume()).toBe(0);
    } finally {
      nada.delete();
      grande.delete();
      pequeno.delete();
    }
  });

  it("malha exportada é fechada: toda aresta em exatamente 2 triângulos", async () => {
    const m = await carregarManifold();
    const bloco = m.Manifold.cube([10, 10, 10], true);
    const broca = m.Manifold.cube([4, 4, 20], true);
    const furado = bloco.subtract(broca);
    try {
      const malha = furado.getMesh();
      const tri = malha.triVerts;
      expect(tri.length).toBe(furado.numTri() * 3);
      const usos = new Map<string, number>();
      for (let i = 0; i < tri.length; i += 3) {
        const v = [tri[i]!, tri[i + 1]!, tri[i + 2]!];
        for (let k = 0; k < 3; k++) {
          const a = v[k]!;
          const b = v[(k + 1) % 3]!;
          const chave = a < b ? `${a}-${b}` : `${b}-${a}`;
          usos.set(chave, (usos.get(chave) ?? 0) + 1);
        }
      }
      const abertas = [...usos.values()].filter((n) => n !== 2);
      expect(abertas).toEqual([]);
    } finally {
      furado.delete();
      broca.delete();
      bloco.delete();
    }
  });
});

describe("solidoDeProva", () => {
  it("devolve o volume esperado", async () => {
    const m = await carregarManifold();
    const r = solidoDeProva(m);
    expect(r.volume).toBeCloseTo(PROVA_VOLUME_ESPERADO, 6);
    // Cavidade interna: duas superfícies fechadas separadas, gênero -1.
    expect(r.genero).toBe(-1);
    expect(r.triangulos).toBe(24);
  });

  it("libera a memória que alocou no WASM", async () => {
    const m = await carregarManifold();
    // A memória do WASM aparece em `external`. Medido em 2026-12-06 (Node 24,
    // manifold-3d 3.5.5): 20 000 repetições sem delete() somam ~250 MB; com
    // delete() ficam abaixo de 1 MB. O limite de 20 MB separa os dois casos
    // com folga.
    // Tipo local em vez de @types/node: os tipos do Node não devem ficar
    // visíveis para o código da aplicação, que roda no navegador.
    const processo = (
      globalThis as unknown as {
        process: { memoryUsage(): { external: number } };
      }
    ).process;
    const mb = (): number => processo.memoryUsage().external / 1_048_576;
    for (let i = 0; i < 100; i++) {
      solidoDeProva(m);
    }
    const antes = mb();
    for (let i = 0; i < 20_000; i++) {
      solidoDeProva(m);
    }
    expect(mb() - antes).toBeLessThan(20);
  });
});
