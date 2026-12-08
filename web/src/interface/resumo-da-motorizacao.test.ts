import { describe, expect, it } from "vitest";
import { dimensionarMotorizacao } from "../motorizacao/dimensionamento";
import { calcular } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import { resumoDaMotorizacao, textoDoTempo } from "./resumo-da-motorizacao";

function grupoCom(motor = CONFIG_PADRAO.motor) {
  const r = calcular(CONFIG_PADRAO);
  if (!r.ok) throw new Error("janela padrão deveria calcular");
  return resumoDaMotorizacao(dimensionarMotorizacao(r.g, motor), motor);
}

const valor = (grupo: ReturnType<typeof grupoCom>, id: string): string => {
  const item = grupo.itens.find((i) => i.id === id);
  if (item === undefined) throw new Error(`falta ${id}`);
  return item.valor;
};

describe("textoDoTempo", () => {
  it.each([
    [3.4, "3 s"],
    [59.4, "59 s"],
    [59.6, "1 min 0 s"],
    [92, "1 min 32 s"],
    [600, "10 min 0 s"],
  ])("%d s", (s, texto) => {
    expect(textoDoTempo(s)).toBe(texto);
  });
});

describe("resumoDaMotorizacao", () => {
  it("janela padrão: os números do dimensionamento, com o estado em texto", () => {
    const grupo = grupoCom();
    expect(grupo.id).toBe("motorizacao");
    expect(grupo.titulo).toBe("Motorização (opcional)");
    expect(grupo.itens.map((i) => i.id)).toEqual([
      "motor_estimativa",
      "motor_carretel",
      "motor_elevacao",
      "motor_tempo_elevacao",
      "motor_inclinacao",
      "motor_tempo_inclinacao",
    ]);
    expect(valor(grupo, "motor_carretel")).toBe(
      "1122 mm de cordão por canaleta em 11,3 voltas e 4 camadas; cheio, 44 mm de diâmetro",
    );
    expect(valor(grupo, "motor_elevacao")).toBe(
      "precisa de 2,33 N·m no fim da subida (114 N nos cordões); com 2,02 N·m, " +
        "não serve: tem 0,9 × o necessário",
    );
    expect(valor(grupo, "motor_tempo_elevacao")).toBe("47 s a 14,4 rpm");
    expect(valor(grupo, "motor_inclinacao")).toBe(
      "precisa de cerca de 0,41 N·m no eixo dos tambores; com 1,56 N·m, folgado: tem 3,8 × o necessário",
    );
    expect(valor(grupo, "motor_tempo_inclinacao")).toBe("4 s a 7,5 rpm (giro de 170° no eixo)");
  });

  it("motor justo: diz a margem a procurar", () => {
    const grupo = grupoCom({ ...CONFIG_PADRAO.motor, elevacao_torque_nm: 2.5 });
    expect(valor(grupo, "motor_elevacao")).toContain(
      "com 2,50 N·m, justo: tem 1,1 × o necessário; procure 1,5 ou mais",
    );
  });

  it("o primeiro item diz que é estimativa e manda medir", () => {
    expect(valor(grupoCom(), "motor_estimativa")).toMatch(/estimados, sem ensaio.*balança de mão/);
  });

  it("motor fraco: diz que não serve", () => {
    const grupo = grupoCom({ ...CONFIG_PADRAO.motor, elevacao_torque_nm: 1, inclinacao_torque_nm: 0.2 });
    expect(valor(grupo, "motor_elevacao")).toContain("com 1,00 N·m, não serve: tem 0,4 × o necessário");
    expect(valor(grupo, "motor_inclinacao")).toContain("com 0,20 N·m, não serve: tem 0,5 × o necessário");
  });

  it("uma camada só: singular", () => {
    const grupo = grupoCom({ ...CONFIG_PADRAO.motor, carretel_diametro: 60, carretel_canaleta: 40 });
    expect(valor(grupo, "motor_carretel")).toContain(" e 1 camada; cheio, 66 mm de diâmetro");
  });
});
