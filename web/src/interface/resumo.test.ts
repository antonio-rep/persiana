import { describe, expect, it } from "vitest";
import {
  lerConfigDeReferencia,
  lerListaDeReferencia,
  lerReferenciaDeCalculo,
} from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import { contar, numero, numeroCurto, reais } from "./numeros";
import { FILAMENTO_A_CALCULAR, resumoDe } from "./resumo";

function geometria(config: unknown) {
  const validada = validarConfig(config);
  if (!validada.ok) throw new Error("config de referência inválida");
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}`);
  return r.g;
}

/** Números de um texto, na ordem; vírgula ou ponto decimal. */
function numerosEm(texto: string): number[] {
  return (texto.match(/\d+(?:[.,]\d+)?/g) ?? []).map((t) => Number(t.replace(",", ".")));
}

/**
 * Para cada item do resumo, a linha de `lista_pecas.md` que traz os mesmos
 * números, na mesma ordem. Itens fora daqui estão em SEM_LINHA, com o motivo.
 */
const LINHA_DA_LISTA: Readonly<Record<string, RegExp>> = {
  laminas: /^- Laminas: (\d+),/m,
  tira: /^- Laminas: \d+, tiras de forro de (.*)$/m,
  passo: /^- Passo entre laminas: (.*)$/m,
  inclinacao: /^- Inclinacao: (.*)$/m,
  sol: /^- Sol direto: (.*)$/m,
  fresta: /^- Passagem de ar aberta: (.*); ver/m,
  estacoes: /^- Estacoes por lamina: (.*)$/m,
  guias: /^- Guias: (.*)$/m,
  travessa: /^- Travessa: (.*)$/m,
  recolhida: /^- Recolhida: (.*)$/m,
  fresta_inferior: /^- Fresta sob a lamina inferior, baixada e fechada: (.*)$/m,
  profundidade: /^- Profundidade ocupada: (\d+) mm/m,
  ajuste: /^- Ajuste de largura do vao: (.*)$/m,
  dilatacao: /^- Dilatacao prevista da lamina: (.*)$/m,
  flecha: /^- Flecha estimada da lamina: (.*)$/m,
  cabo: /^- Cabo guia com (.*)$/m,
  carga_dos_cabos: /^- Carga permanente dos cabos na verga e no peitoril: (.*)$/m,
  peso: /^- Peso estimado da cortina: (.*)$/m,
  custo_forro: /^- Forro de PVC: (.*)$/m,
  custo_perfil: /^- Perfil U de aluminio: (.*)$/m,
  reguas: /^- Comprar (.*)$/m,
  corte: /^- Cortar cada regua em (.*)$/m,
  tiras: /^- Cortar cada pedaco no comprimento em (.*)$/m,
  arremate: /^- A borda cortada fica aberta: (.*)$/m,
  rendimento: /^- Rendimento: (.*)$/m,
  passadores: /^- Posicao dos passadores em cada tira, [^:]*: (.*)$/m,
  pintura: /^- Pintura \(opcional, so cor clara\): ([\d.]+) m2/m,
};

/** Itens sem linha própria na lista. */
const SEM_LINHA: Readonly<Record<string, string>> = {
  custo_filamento: "depende do volume das peças (fase 4)",
  custo_parcial: "a lista só traz a soma com o filamento",
};

const CASOS = [
  ["config.json", "janela_exemplo"],
  ["config_janela_233x144.json", "janela_233x144"],
] as const;

describe.each(CASOS)("resumo de %s contra saida/%s/lista_pecas.md", (arquivo, janela) => {
  const g = geometria(lerConfigDeReferencia(arquivo));
  const grupos = resumoDe(g);
  const itens = grupos.flatMap((grupo) => grupo.itens);
  const lista = lerListaDeReferencia(janela);

  it("cinco grupos, identificadores únicos, textos preenchidos e sem marcação", () => {
    expect(grupos.map((grupo) => grupo.id)).toEqual([
      "laminas",
      "estrutura",
      "esforcos",
      "custo",
      "compra",
    ]);
    const ids = itens.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of itens) {
      expect(i.id).toMatch(/^[a-z_]+$/);
      expect(i.rotulo.length).toBeGreaterThan(2);
      expect(i.valor.length).toBeGreaterThan(0);
      expect(i.rotulo + i.valor).not.toMatch(/[<>&]/);
      // Vírgula decimal: nenhum ponto entre dígitos.
      expect(i.valor, i.id).not.toMatch(/\d\.\d/);
      expect(i.valor, i.id).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it("todo item tem linha na lista ou motivo para não ter", () => {
    for (const i of itens) {
      const temLinha = Object.hasOwn(LINHA_DA_LISTA, i.id);
      const temMotivo = Object.hasOwn(SEM_LINHA, i.id);
      expect(temLinha !== temMotivo, i.id).toBe(true);
    }
    // E toda linha mapeada é usada por algum item desta config.
    const usados = new Set(itens.map((i) => i.id));
    for (const id of Object.keys(LINHA_DA_LISTA)) expect(usados.has(id), id).toBe(true);
  });

  it.each(itens.filter((i) => Object.hasOwn(LINHA_DA_LISTA, i.id)).map((i) => [i.id, i] as const))(
    "%s: mesmos números da lista",
    (id, i) => {
      const achado = LINHA_DA_LISTA[id]!.exec(lista);
      expect(achado, `linha de ${id} não encontrada na lista`).not.toBeNull();
      const daLista = numerosEm(achado![1]!);
      expect(daLista.length).toBeGreaterThan(0);
      expect(numerosEm(i.valor), `${i.valor}  <->  ${achado![1]}`).toEqual(daLista);
    },
  );

  it("custo: filamento a calcular e soma parcial de forro e perfil", () => {
    const por = (id: string) => itens.find((i) => i.id === id)!.valor;
    expect(por("custo_filamento")).toBe(FILAMENTO_A_CALCULAR);
    expect(por("custo_parcial")).toBe(reais(g.custo_forro + g.custo_perfil));
    expect(por("custo_parcial")).toBe("R$ 294,58");
  });
});

describe("resumoDe(): variações", () => {
  const referencia = lerReferenciaDeCalculo();
  const completos = referencia.casos.filter((c) => c.erro === null);

  it("não lança e não produz número quebrado em nenhum caso completo da referência", () => {
    expect(completos.length).toBeGreaterThanOrEqual(50);
    for (const caso of completos) {
      for (const grupo of resumoDe(geometria(caso.config))) {
        for (const i of grupo.itens) {
          expect(i.valor, `${caso.origem}: ${i.id}`).not.toMatch(/NaN|undefined|Infinity|\d\.\d/);
        }
      }
    }
  });

  it("sem cabos: somem os itens de cabo", () => {
    const caso = referencia.casos.find((c) => c.origem === "dirigido: sem cabos")!;
    const ids = resumoDe(geometria(caso.config)).flatMap((grupo) => grupo.itens.map((i) => i.id));
    expect(ids).not.toContain("cabo");
    expect(ids).not.toContain("carga_dos_cabos");
    expect(ids).toContain("flecha");
  });

  it("uma tira por régua: somem o corte no comprimento e o arremate", () => {
    const caso = referencia.casos.find((c) => c.origem === "dirigido: regua da largura da lamina")!;
    const itens = resumoDe(geometria(caso.config)).flatMap((grupo) => grupo.itens);
    const ids = itens.map((i) => i.id);
    expect(ids).not.toContain("tiras");
    expect(ids).not.toContain("arremate");
    expect(itens.find((i) => i.id === "rendimento")!.valor).toMatch(/^1 lâmina por régua; /);
    expect(itens.find((i) => i.id === "reguas")!.valor).toMatch(/^20 réguas de .*\(2 caixas de 10\)$/);
  });
});

describe("numeros", () => {
  it("vírgula, casas e empate como no gerar.py", () => {
    expect(numero(66.50788, 2)).toBe("66,51");
    expect(numero(2250.5, 0)).toBe("2250");
    expect(numero(0.25, 1)).toBe("0,2");
    expect(numeroCurto(1.5)).toBe("1,5");
    expect(numeroCurto(300)).toBe("300");
    expect(reais(54.58)).toBe("R$ 54,58");
    expect(reais(240)).toBe("R$ 240,00");
    expect(reais(1234.5)).toBe("R$ 1234,50");
  });

  it("contar", () => {
    expect(contar(1, "caixa", "caixas")).toBe("1 caixa");
    expect(contar(0, "lâmina", "lâminas")).toBe("0 lâminas");
    expect(contar(2, "régua", "réguas")).toBe("2 réguas");
  });
});
