import { describe, expect, it } from "vitest";
import { lerReferenciaDeCalculo } from "../../teste/referencia";
import { calcular } from "../nucleo/calcular";
import type { CodigoAviso, CodigoErroCalculo } from "../nucleo/calculo/erros";
import { validarConfig } from "../nucleo/validacao";
import { CAMPOS_DO_AVISO, CAMPOS_DO_ERRO } from "./diagnostico";
import {
  textoDaFalhaDoPacote,
  textoDeForaDaMesa,
  textoDoProgressoDoPacote,
  textoDoAviso,
  textoDoErroDeCalculo,
  textoDoTamanhoNaMesa,
} from "./mensagens";

const referencia = lerReferenciaDeCalculo();

/** Números de um texto, na ordem; vírgula ou ponto decimal, com ou sem expoente. */
function numerosEm(texto: string): number[] {
  return (texto.match(/\d+(?:[.,]\d+)?(?:e[+-]\d+)?/g) ?? []).map((t) =>
    Number(t.replace(",", ".")),
  );
}

function calcularCaso(config: unknown) {
  const validada = validarConfig(config);
  if (!validada.ok) throw new Error("config de referência inválida");
  return calcular(validada.config);
}

const resultados = referencia.casos.map((caso) => ({ caso, r: calcularCaso(caso.config) }));

/** Nome técnico de campo (`secao.chave`), que a página não deve mostrar. */
const NOME_TECNICO = /[a-z_]+\.[a-z_]+/;

describe("texto dos erros de cálculo na página", () => {
  const comErro = resultados.flatMap(({ caso, r }) => (r.ok ? [] : [{ caso, erro: r.erro }]));

  it("todos os códigos alcançáveis aparecem nos casos", () => {
    const vistos = new Set(comErro.map(({ erro }) => erro.codigo));
    const semCaso: CodigoErroCalculo[] = [
      "vao_estreito_para_estacoes_das_pontas",
      "vao_baixo_para_suportes",
    ];
    for (const codigo of Object.keys(CAMPOS_DO_ERRO) as CodigoErroCalculo[]) {
      expect(vistos.has(codigo), codigo).toBe(!semCaso.includes(codigo));
    }
  });

  it.each(comErro.map(({ caso, erro }) => [caso.origem, erro] as const))(
    "%s",
    (_origem, erro) => {
      const texto = textoDoErroDeCalculo(erro);
      expect(texto).not.toMatch(NOME_TECNICO);
      expect(texto).toMatch(/^[A-ZÀ-Ú].*\.$/);
      // Mesmos números da mensagem do núcleo (que são os do Python).
      expect(numerosEm(texto), texto).toEqual(numerosEm(erro.mensagem));
    },
  );

  it("os dois códigos sem caso também têm texto", () => {
    expect(
      textoDoErroDeCalculo({
        codigo: "vao_estreito_para_estacoes_das_pontas",
        mensagem: "",
        valores: {},
      }),
    ).toMatch(/estações das pontas/);
    expect(
      textoDoErroDeCalculo({ codigo: "vao_baixo_para_suportes", mensagem: "", valores: {} }),
    ).toMatch(/suportes da guia/);
  });

  it("vírgula decimal e arredondamento do gerar.py", () => {
    expect(
      textoDoErroDeCalculo({
        codigo: "pino_justo_no_perfil",
        mensagem: "",
        valores: { diametro_maximo: 7.9 },
      }),
    ).toContain("no máximo 7,9 mm");
    // Empate exato vai para o par, como no Python.
    expect(
      textoDoErroDeCalculo({
        codigo: "lamina_maior_que_regua",
        mensagem: "",
        valores: { comprimento_da_lamina: 2250.5 },
      }),
    ).toContain("(2250 mm)");
  });
});

describe("texto dos avisos na página", () => {
  const avisos = resultados.flatMap(({ caso, r }) =>
    r.avisos.map((aviso, i) => ({ origem: `${caso.origem} [${i}]`, aviso })),
  );

  it("todos os códigos de aviso aparecem nos casos", () => {
    const vistos = new Set(avisos.map(({ aviso }) => aviso.codigo));
    for (const codigo of Object.keys(CAMPOS_DO_AVISO) as CodigoAviso[]) {
      expect(vistos.has(codigo), codigo).toBe(true);
    }
  });

  it.each(avisos.map(({ origem, aviso }) => [origem, aviso] as const))("%s", (_origem, aviso) => {
    const texto = textoDoAviso(aviso);
    expect(texto).not.toMatch(NOME_TECNICO);
    expect(texto).toMatch(/^[A-ZÀ-Ú].*\.$/);
    expect(numerosEm(texto), texto).toEqual(numerosEm(aviso.mensagem));
  });

  it("vírgula decimal, inclusive na pressão e na profundidade do vão", () => {
    expect(
      textoDoAviso({
        codigo: "cabo_cede_com_vento",
        mensagem: "",
        valores: { pressao: 250.5, flecha: 83.78 },
      }),
    ).toContain("vento de 250,5 Pa e lâminas fechadas, cada cabo cede cerca de 84 mm");
    expect(
      textoDoAviso({
        codigo: "mais_fundo_que_o_vao",
        mensagem: "",
        valores: { profundidade: 119.75, vao: 100.5 },
      }),
    ).toContain("120 mm de profundidade, mais que o vão (100,5 mm)");
    expect(
      textoDoAviso({ codigo: "puxada_pesada", mensagem: "", valores: { forca: 11.59, massa: 8.97 } }),
    ).toContain("12 kgf para recolher a cortina de 9,0 kg");
  });
});

describe("valores crus do núcleo", () => {
  it("são números finitos e batem com a geometria quando há", () => {
    for (const { r } of resultados) {
      for (const aviso of r.avisos) {
        for (const valor of Object.values(aviso.valores)) expect(Number.isFinite(valor)).toBe(true);
      }
      if (!r.ok) {
        for (const valor of Object.values(r.erro.valores)) {
          expect(Number.isFinite(valor)).toBe(true);
        }
        continue;
      }
      for (const aviso of r.avisos) {
        if (aviso.codigo === "puxada_pesada") {
          expect(aviso.valores).toEqual({ forca: r.g.forca_puxar, massa: r.g.massa_cortina });
        }
        if (aviso.codigo === "mais_fundo_que_o_vao") {
          expect(aviso.valores).toEqual({ profundidade: r.g.prof, vao: r.g.D });
        }
        if (aviso.codigo === "cabo_cede_com_vento") {
          expect(aviso.valores).toEqual({ pressao: r.g.pressao_vento, flecha: r.g.flecha_cabo });
        }
        if (aviso.codigo === "fresta_pequena") expect(aviso.valores.fresta).toBe(r.g.fresta);
        if (aviso.codigo === "pino_folgado_no_perfil") {
          expect(aviso.valores.folga).toBe(r.g.folga_pino);
        }
      }
    }
  });
});

describe("texto da verificação de mesa (D56)", () => {
  it("tamanho com uma casa e vírgula", () => {
    expect(textoDoTamanhoNaMesa([102.2, 10, 27.24])).toBe("102,2 x 10,0 x 27,2 mm");
  });

  it("peça fora da mesa: medida, limites da regra e o que fazer", () => {
    expect(textoDeForaDaMesa("Travessa 1", [215.5, 119.8, 48], 220)).toBe(
      "Travessa 1 não cabe na mesa da impressora: mede 215,5 x 119,8 x 48,0 mm " +
        "e a mesa de 220 mm aceita até 210 mm de lado e 220 mm de altura. " +
        "O STL desta peça não é gravado. " +
        "Confira o lado da mesa em Impressora ou mude as medidas que fazem a peça crescer.",
    );
  });
});

describe("texto do pacote com todas as peças (D57)", () => {
  it("progresso conta a peça em curso a partir de 1", () => {
    expect(textoDoProgressoDoPacote(0, 22, "Ponteira")).toBe(
      "Gerando o pacote: peça 1 de 22 (ponteira)…",
    );
    expect(textoDoProgressoDoPacote(21, 22, "Calço da folga de dilatação")).toBe(
      "Gerando o pacote: peça 22 de 22 (calço da folga de dilatação)…",
    );
  });

  it("toda falha diz a peça, o motivo e que o pacote não saiu", () => {
    const travessa = { peca: "travessa", segmento: 2 } as const;
    const ponteira = { peca: "ponteira" } as const;
    expect(textoDaFalhaDoPacote({ motivo: "sem_pecas" }, 300)).toBe(
      "Não há peças para o pacote. O pacote não foi gravado.",
    );
    expect(textoDaFalhaDoPacote({ motivo: "erro", pedida: travessa, mensagem: "sem divisão" }, 300)).toBe(
      "Não foi possível gerar Travessa 2: sem divisão. O pacote não foi gravado.",
    );
    expect(
      textoDaFalhaDoPacote({ motivo: "malha", pedida: ponteira, mensagem: "malha vazia" }, 300),
    ).toBe("Não foi possível gravar Ponteira: malha vazia. O pacote não foi gravado.");
    expect(textoDaFalhaDoPacote({ motivo: "trocada", pedida: ponteira }, 300)).toBe(
      "Falha interna: o worker respondeu outra peça no lugar de Ponteira. O pacote não foi gravado.",
    );
    expect(textoDaFalhaDoPacote({ motivo: "repetida", pedida: ponteira }, 300)).toBe(
      "Falha interna: Ponteira aparece duas vezes na lista. O pacote não foi gravado.",
    );
    const mesa = textoDaFalhaDoPacote({ motivo: "mesa", pedida: travessa, tamanho: [215.5, 119.8, 48] }, 220);
    expect(mesa.startsWith("Travessa 2 não cabe na mesa da impressora: mede 215,5 x 119,8 x 48,0 mm")).toBe(true);
    expect(mesa.endsWith(" O pacote não foi gravado.")).toBe(true);
  });
});
