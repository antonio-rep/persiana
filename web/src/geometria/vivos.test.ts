import { describe, expect, it } from "vitest";
import { contarVivos } from "../../teste/vivos";
import { carregarManifold } from "./manifold";
import { caixa, construir, unir } from "./primitivas";

/** O contador de objetos vivos que os testes de memória usam (D49). */
describe("contarVivos", () => {
  it("conta o que foi criado e tira o que foi apagado", async () => {
    const m = await carregarManifold();
    const c = contarVivos(m);
    try {
      expect(c.vivos()).toBe(0);
      const a = m.Manifold.cube([1, 1, 1]);
      expect(c.vivos()).toBe(1);
      const b = a.translate([2, 0, 0]);
      expect(c.vivos()).toBe(2);
      const u = a.add(b);
      expect(c.vivos()).toBe(3);
      expect(c.criados()).toBe(3);
      a.delete();
      b.delete();
      expect(c.vivos()).toBe(1);
      u.delete();
      expect(c.vivos()).toBe(0);
      expect(c.criados()).toBe(3);
    } finally {
      c.parar();
    }
  });

  it("conta os sólidos de uma lista devolvida (decompose) e os das funções estáticas de conjunto", async () => {
    const m = await carregarManifold();
    const c = contarVivos(m);
    try {
      const a = m.Manifold.cube([1, 1, 1]);
      const b = m.Manifold.cube([1, 1, 1]).translate([5, 0, 0]);
      // O cubo intermediário de `b` ficou preso de propósito: 3 vivos.
      expect(c.vivos()).toBe(3);
      const dois = m.Manifold.union([a, b]);
      const partes = dois.decompose();
      expect(partes).toHaveLength(2);
      expect(c.vivos()).toBe(6);
      for (const parte of partes) parte.delete();
      dois.delete();
      a.delete();
      b.delete();
      // Sobra exatamente o intermediário esquecido.
      expect(c.vivos()).toBe(1);
    } finally {
      c.parar();
    }
  });

  it("vê o intermediário que uma construção esquece e não acusa a que libera", async () => {
    const m = await carregarManifold();
    const c = contarVivos(m);
    try {
      const certo = construir((e) =>
        unir(e, caixa(m, e, 0, 1, 0, 1, 0, 1), [caixa(m, e, 0.5, 2, 0, 1, 0, 1)]),
      );
      expect(c.vivos()).toBe(1);
      certo.delete();
      expect(c.vivos()).toBe(0);

      const cubo = m.Manifold.cube([1, 1, 1]);
      const errado = cubo.translate([1, 0, 0]);
      errado.delete();
      expect(c.vivos()).toBe(1);
      cubo.delete();
    } finally {
      c.parar();
    }
  });

  it("vale também quando a construção lança", async () => {
    const m = await carregarManifold();
    const c = contarVivos(m);
    try {
      expect(() =>
        construir((e) => {
          caixa(m, e, 0, 1, 0, 1, 0, 1);
          caixa(m, e, 0, 2, 0, 2, 0, 2);
          throw new Error("parou no meio");
        }),
      ).toThrow(/parou no meio/);
      expect(c.criados()).toBeGreaterThanOrEqual(2);
      expect(c.vivos()).toBe(0);
    } finally {
      c.parar();
    }
  });

  it("parar devolve os métodos originais e encerra a contagem", async () => {
    const m = await carregarManifold();
    const cuboAntes = m.Manifold.cube;
    const amostra = m.Manifold.cube([1, 1, 1]);
    const apagarAntes = amostra.delete;
    const somarAntes = amostra.add;
    const c = contarVivos(m);
    expect(m.Manifold.cube).not.toBe(cuboAntes);
    expect(amostra.delete).not.toBe(apagarAntes);
    c.parar();
    expect(m.Manifold.cube).toBe(cuboAntes);
    expect(amostra.delete).toBe(apagarAntes);
    expect(amostra.add).toBe(somarAntes);
    const depois = m.Manifold.cube([1, 1, 1]);
    expect(c.vivos()).toBe(0);
    expect(c.criados()).toBe(0);
    depois.delete();
    amostra.delete();
  });

  it("a aplicação não cria sólido com new (o contador não veria)", async () => {
    const { readdirSync, readFileSync } = await import("node:fs");
    const pasta = new URL("./", import.meta.url);
    const fontes = readdirSync(pasta).filter(
      (nome) => nome.endsWith(".ts") && !nome.endsWith(".test.ts"),
    );
    expect(fontes.length).toBeGreaterThan(10);
    for (const nome of fontes) {
      const texto = readFileSync(new URL(nome, pasta), "utf8");
      expect(/new\s+m\.(Manifold|CrossSection|Mesh)\b/.test(texto), nome).toBe(false);
    }
  });
});
