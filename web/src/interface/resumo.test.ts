import { describe, expect, it } from "vitest";
import {
  lerConfigDeReferencia,
  lerListaDeReferencia,
  lerReferenciaDeCalculo,
} from "../../teste/referencia";
import {
  filamentoDaLista,
  filamentoDasMedidas,
  linhasDasMedidas,
  textoDaLista,
} from "../exportacao/lista";
import { tamanhoNaMesa } from "../exportacao/mesa";
import type { MedidaDaPeca } from "../exportacao/pacote";
import { gabaritosDaConfiguracao } from "../geometria/gabaritos";
import { areaDaMalhaIndexada } from "../geometria/malha";
import { carregarManifold } from "../geometria/manifold";
import { gerarPeca } from "../geometria/pecas";
import { pecaPedida } from "../geometria/protocolo";
import { pecasDaConfiguracao, pedidaDaLista } from "../geometria/segmentos";
import { calcular } from "../nucleo/calcular";
import { validarConfig } from "../nucleo/validacao";
import { contar, numero, numeroCurto, reais } from "./numeros";
import { FILAMENTO_A_CALCULAR, itensDoFilamento, resumoDe } from "./resumo";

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
  custo_filamento: "sem as medidas das peças fica a calcular; com elas, teste próprio abaixo",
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

describe.each(CASOS)("resumo de %s com as medidas do pacote (saida/%s)", (arquivo, janela) => {
  const validada = validarConfig(lerConfigDeReferencia(arquivo));
  if (!validada.ok) throw new Error("config de referência inválida");
  const config = validada.config;
  const g = geometria(config);
  const lista = lerListaDeReferencia(janela);
  // Com gabaritos, como o pacote da página: eles não entram no filamento.
  const itensDoPacote = [...pecasDaConfiguracao(g), ...gabaritosDaConfiguracao(g, config.gabaritos).pecas];

  /** As medidas como o coletor do pacote as tira de cada peça gerada. */
  async function medidasDoPacote(): Promise<MedidaDaPeca[]> {
    const m = await carregarManifold();
    return itensDoPacote.map((item) => {
      const pedida = pedidaDaLista(item);
      const p = gerarPeca(m, pedida.peca, g, pedida.segmento, config.gabaritos);
      return {
        pedida,
        tamanho: tamanhoNaMesa(p.posicoes),
        volume: p.volume,
        area: areaDaMalhaIndexada(p),
      };
    });
  }

  it("filamento e total: os números da lista do gerar.py e os da lista do zip", async () => {
    const medidas = await medidasDoPacote();
    const filamento = filamentoDasMedidas(g, itensDoPacote, medidas);
    const grupos = resumoDe(g, filamento);
    const custo = grupos.find((grupo) => grupo.id === "custo")!.itens;
    expect(custo.map((i) => i.id)).toEqual([
      "custo_forro",
      "custo_perfil",
      "custo_filamento",
      "custo_total",
    ]);
    const por = (id: string) => custo.find((i) => i.id === id)!;

    // Contra a lista gravada pelo Blender.
    const linhaDoFilamento = /^- Filamento: (.*)$/m.exec(lista)![1]!;
    const linhaDoTotal = /^- \*\*Forro \+ perfil \+ filamento: (.*)\*\*$/m.exec(lista)![1]!;
    expect(numerosEm(por("custo_filamento").valor)).toEqual(numerosEm(linhaDoFilamento));
    expect(numerosEm(por("custo_total").valor)).toEqual(numerosEm(linhaDoTotal));
    expect(por("custo_total").rotulo).toBe("Forro + perfil + filamento");

    // Contra a lista que vai no zip com estas mesmas medidas.
    const doZip = textoDaLista(g, [], linhasDasMedidas(g, itensDoPacote, medidas));
    expect(numerosEm(por("custo_filamento").valor)).toEqual(
      numerosEm(/^- Filamento: (.*)$/m.exec(doZip)![1]!),
    );
    expect(numerosEm(por("custo_total").valor)).toEqual(
      numerosEm(/^- \*\*Forro \+ perfil \+ filamento: (.*)\*\*$/m.exec(doZip)![1]!),
    );

    // O resto do resumo não muda com o filamento.
    const sem = resumoDe(g);
    expect(grupos.map((grupo) => grupo.id)).toEqual(sem.map((grupo) => grupo.id));
    for (const grupo of grupos) {
      if (grupo.id === "custo") continue;
      expect(grupo.itens).toEqual(sem.find((outro) => outro.id === grupo.id)!.itens);
    }
    for (const i of custo) {
      expect(i.valor, i.id).not.toMatch(/NaN|undefined|Infinity|\d\.\d|[<>&]/);
    }
  }, 60_000);
});

describe("itensDoFilamento", () => {
  const g = { preco_kg: 70, custo_forro: 240, custo_perfil: 54.58 };

  it("sem medidas: a calcular, dizendo de onde vem o número, e soma só de forro e perfil", () => {
    const itens = itensDoFilamento(g);
    expect(itens.map((i) => i.id)).toEqual(["custo_filamento", "custo_parcial"]);
    expect(itens[0]!.valor).toBe(FILAMENTO_A_CALCULAR);
    expect(FILAMENTO_A_CALCULAR).toMatch(/^a calcular/);
    expect(FILAMENTO_A_CALCULAR).toContain("Baixar tudo (zip)");
    expect(itens[1]!.valor).toBe("R$ 294,58");
  });

  it("com medidas: quilos, preço, custo e soma, com os valores que a conta da lista devolveu", () => {
    const itens = itensDoFilamento(g, {
      pecas_kg: 2,
      total_kg: 2.3178,
      custo: 162.246,
      custo_total: 456.826,
    });
    expect(itens).toEqual([
      {
        id: "custo_filamento",
        rotulo: "Filamento",
        valor: "2,32 kg a R$ 70,00 por kg = R$ 162,25",
      },
      { id: "custo_total", rotulo: "Forro + perfil + filamento", valor: "R$ 456,83" },
    ]);
  });
});

describe("filamentoDaLista: a conta que a lista e o resumo dividem", () => {
  const g = { perda: 0.1, preco_kg: 70, custo_forro: 240, custo_perfil: 54.58 };
  const linha = (peca: Parameters<typeof pecaPedida>[0], quantidade: number, massa: number) => ({
    pedida: pecaPedida(peca),
    quantidade,
    tamanho: [10, 10, 10] as const,
    massa,
  });

  it("soma as peças, aplica a perda e o preço; gabarito fica de fora", () => {
    const f = filamentoDaLista(g, [
      linha("ponteira", 40, 25),
      linha("calco_dilatacao", 2, 500),
      linha("sapata", 10, 100),
    ]);
    expect(f.pecas_kg).toBeCloseTo(2, 12);
    expect(f.total_kg).toBeCloseTo(2.2, 12);
    expect(f.custo).toBeCloseTo(154, 10);
    expect(f.custo_total).toBeCloseTo(448.58, 10);
  });

  it("recusa lista sem peça da persiana e linha inválida", () => {
    expect(() => filamentoDaLista(g, [linha("calco_dilatacao", 2, 500)])).toThrow(
      "lista sem peças da persiana",
    );
    expect(() => filamentoDaLista(g, [linha("ponteira", 0, 5)])).toThrow("quantidade inválida");
    expect(() => filamentoDaLista(g, [linha("ponteira", 2, 0)])).toThrow("massa inválida");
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
