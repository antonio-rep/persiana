import { describe, expect, it } from "vitest";
import { nomeDeArquivo } from "./baixar";

describe("nomeDeArquivo", () => {
  it.each([
    ["ponteira", "ponteira.stl"],
    ["travessa_1", "travessa_1.stl"],
    ["Lâmina de Ação", "Lamina_de_Acao.stl"],
    ["  espaços  ", "espacos.stl"],
    ["../../etc/passwd", "etc_passwd.stl"],
    ["C:\\Windows\\system32", "C_Windows_system32.stl"],
    [".oculto", "oculto.stl"],
    ["a.exe", "a_exe.stl"],
    ["nome\u0000nulo", "nome_nulo.stl"],
    ["", "peca.stl"],
    ["///", "peca.stl"],
  ])("%j vira %s", (base, esperado) => {
    expect(nomeDeArquivo(base, "stl")).toBe(esperado);
  });

  it("limita o tamanho", () => {
    expect(nomeDeArquivo("x".repeat(500), "stl")).toBe(`${"x".repeat(60)}.stl`);
  });

  it.each(["", "st l", "../x", "STL", "a.b", "extensaolonga"])(
    "recusa extensão %j",
    (extensao) => {
      expect(() => nomeDeArquivo("peca", extensao)).toThrow(/extensão/);
    },
  );
});
