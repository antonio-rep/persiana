import { describe, expect, it } from "vitest";
import { calcular } from "../nucleo/calcular";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import {
  ATRITO_DA_INCLINACAO,
  DESEQUILIBRIO_DA_LAMINA,
  GRAVIDADE,
  MARGEM_FOLGADA,
  dimensionarMotorizacao,
  enrolar,
} from "./dimensionamento";
import type { GeometriaDaMotorizacao } from "./dimensionamento";

/** Motor da janela padrão, com cordão de 2 mm para as contas redondas abaixo. */
const MOTOR = { ...CONFIG_PADRAO.motor, cordao_diametro: 2 };

/** Caso de contas redondas, feito à mão. */
const G: GeometriaDaMotorizacao = {
  H: 1300,
  obstrucao: 300,
  forca_puxar: 10,
  n_lam: 10,
  massa_lamina: 0.5,
  c: 100,
  r_cord: 50,
  fech: Math.PI / 2,
  tamb_nucleo: 40,
};

describe("enrolar", () => {
  it("uma camada: voltas = curso / (2π x raio ao centro do cordão)", () => {
    // Núcleo 18 + cordão 2: raio 10 ao centro; uma volta = 20π mm.
    const e = enrolar(5 * 20 * Math.PI, 18, 100, 2);
    expect(e.voltas).toBeCloseTo(5, 12);
    expect(e.camadas).toBe(1);
    expect(e.voltas_por_camada).toBe(50);
    expect(e.raio_final).toBe(10);
    expect(e.diametro_cheio).toBe(22);
  });

  it("várias camadas: cada camada sobe um diâmetro de cordão", () => {
    // Canaleta de 6 com cordão de 2: 3 voltas por camada. Raios 10, 12, 14.
    const duasCheias = 3 * 2 * Math.PI * 10 + 3 * 2 * Math.PI * 12;
    const e = enrolar(duasCheias + 2 * Math.PI * 14 * 1.5, 18, 6, 2);
    expect(e.voltas).toBeCloseTo(7.5, 12);
    expect(e.camadas).toBe(3);
    expect(e.raio_final).toBe(14);
    expect(e.diametro_cheio).toBe(30);
  });

  it("camada exatamente cheia não abre a seguinte", () => {
    const e = enrolar(3 * 2 * Math.PI * 10, 18, 6, 2);
    expect(e.camadas).toBe(1);
    expect(e.voltas).toBeCloseTo(3, 12);
    expect(e.raio_final).toBe(10);
  });

  it("canaleta mais estreita que o cordão: uma volta por camada", () => {
    const e = enrolar(2 * Math.PI * (10 + 12 + 14), 18, 1, 2);
    expect(e.voltas_por_camada).toBe(1);
    expect(e.camadas).toBe(3);
    expect(e.voltas).toBeCloseTo(3, 12);
  });

  it("o comprimento enrolado nas voltas devolvidas é o curso pedido", () => {
    for (const [curso, nucleo, canaleta, cordao] of [
      [1121.6, 20, 10, 3],
      [3700, 12, 3, 4],
      [80, 60, 40, 1.5],
      [2500, 30, 7.9, 2.5],
    ] as const) {
      const e = enrolar(curso, nucleo, canaleta, cordao);
      let soma = 0;
      let resta = e.voltas;
      for (let j = 0; resta > 1e-12; j += 1) {
        const nesta = Math.min(resta, e.voltas_por_camada);
        soma += nesta * 2 * Math.PI * (nucleo / 2 + cordao / 2 + j * cordao);
        resta -= nesta;
      }
      expect(soma).toBeCloseTo(curso, 6);
    }
  });

  it("recusa medida que não é positiva ou não é número", () => {
    expect(() => enrolar(0, 20, 10, 3)).toThrow(RangeError);
    expect(() => enrolar(1000, -1, 10, 3)).toThrow(RangeError);
    expect(() => enrolar(1000, 20, Number.NaN, 3)).toThrow(RangeError);
    expect(() => enrolar(1000, 20, 10, 0)).toThrow(RangeError);
    expect(() => enrolar(Infinity, 20, 10, 3)).toThrow(RangeError);
  });
});

describe("dimensionarMotorizacao", () => {
  it("recolher: força em N, curso até a base da pilha, torque no raio da última camada", () => {
    const m = dimensionarMotorizacao(G, {
      ...MOTOR,
      carretel_diametro: 18,
      carretel_canaleta: 100,
      elevacao_torque_nm: 2,
      elevacao_rpm: 10,
    });
    expect(m.elevacao.forca).toBeCloseTo(98.0665, 10);
    expect(m.elevacao.curso).toBe(1000);
    expect(m.elevacao.enrolamento.raio_final).toBe(10);
    // 98,0665 N x 0,010 m.
    expect(m.elevacao.torque_necessario).toBeCloseTo(0.980665, 10);
    expect(m.elevacao.margem).toBeCloseTo(2 / 0.980665, 10);
    expect(m.elevacao.estado).toBe("folgado");
    // 1000 mm / (20π mm por volta) = 15,915 voltas; a 10 rpm, 95,5 s.
    expect(m.elevacao.enrolamento.voltas).toBeCloseTo(1000 / (20 * Math.PI), 10);
    expect(m.elevacao.tempo).toBeCloseTo((1000 / (20 * Math.PI) / 10) * 60, 8);
  });

  it("inclinar: desequilíbrio suposto levado ao eixo pela razão tambor / cordão", () => {
    const m = dimensionarMotorizacao(G, { ...MOTOR, inclinacao_torque_nm: 0.5, inclinacao_rpm: 6 });
    // 10 lâminas x 0,5 kg x g x 10 mm = 0,490 N·m nas lâminas; x 20/50 x 1,5 no eixo.
    const nasLaminas = 10 * 0.5 * GRAVIDADE * DESEQUILIBRIO_DA_LAMINA * 0.1;
    expect(m.inclinacao.torque_necessario).toBeCloseTo(nasLaminas * 0.4 * ATRITO_DA_INCLINACAO, 12);
    expect(m.inclinacao.torque_necessario).toBeCloseTo(0.2942, 4);
    // Borda sobe 50 mm (fechada a 90°) num tambor de raio 20: 2,5 rad.
    expect(m.inclinacao.giro).toBeCloseTo((2.5 * 180) / Math.PI, 10);
    expect(m.inclinacao.tempo).toBeCloseTo((2.5 / (2 * Math.PI) / 6) * 60, 10);
    expect(m.inclinacao.estado).toBe("folgado");
  });

  it("estado pela margem: abaixo de 1 não serve, até 1,5 é justo", () => {
    const necessario = dimensionarMotorizacao(G, MOTOR).elevacao.torque_necessario;
    const com = (fator: number) =>
      dimensionarMotorizacao(G, { ...MOTOR, elevacao_torque_nm: necessario * fator }).elevacao;
    expect(com(0.99).estado).toBe("insuficiente");
    expect(com(1.01).estado).toBe("justo");
    expect(com(MARGEM_FOLGADA - 0.01).estado).toBe("justo");
    expect(com(MARGEM_FOLGADA + 0.01).estado).toBe("folgado");
    expect(com(2).margem).toBeCloseTo(2, 10);
  });

  it("carretel menor pede menos torque e mais voltas", () => {
    const largo = { ...MOTOR, carretel_canaleta: 120 };
    const grande = dimensionarMotorizacao(G, { ...largo, carretel_diametro: 40 }).elevacao;
    const pequeno = dimensionarMotorizacao(G, { ...largo, carretel_diametro: 14 }).elevacao;
    expect(pequeno.torque_necessario).toBeLessThan(grande.torque_necessario);
    expect(pequeno.enrolamento.voltas).toBeGreaterThan(grande.enrolamento.voltas);
  });

  it("janela padrão: cordão único em uma camada, 1,25 N·m para recolher, 0,41 N·m para inclinar", () => {
    const r = calcular(CONFIG_PADRAO);
    if (!r.ok) throw new Error("janela padrão deveria calcular");
    const m = dimensionarMotorizacao(r.g, CONFIG_PADRAO.motor);
    // 11,58 kgf = 113,5 N; curso 1440 - 318,4 = 1121,6 mm; cordão de 4 em núcleo de 18:
    // raio 11 mm, 69,1 mm por volta; cabem 17 voltas na canaleta de 70 (D68).
    expect(m.elevacao.forca).toBeCloseTo(113.55, 2);
    expect(m.elevacao.curso).toBeCloseTo(1121.62, 2);
    expect(m.elevacao.enrolamento.voltas_por_camada).toBe(17);
    expect(m.elevacao.enrolamento.camadas).toBe(1);
    expect(m.elevacao.enrolamento.raio_final).toBe(11);
    expect(m.elevacao.enrolamento.diametro_cheio).toBe(26);
    expect(m.elevacao.enrolamento.voltas).toBeCloseTo(1121.62 / (22 * Math.PI), 3);
    expect(m.elevacao.torque_necessario).toBeCloseTo(1.249, 3);
    // Motor da D67 (2,02 N·m, 14,4 rpm).
    expect(m.elevacao.margem).toBeCloseTo(1.617, 3);
    expect(m.elevacao.estado).toBe("folgado");
    expect(m.elevacao.tempo).toBeCloseTo(67.62, 2);

    // O carretel da D63/D64 (4 camadas de cordão de 3 mm) com o mesmo motor não servia.
    const antigo = dimensionarMotorizacao(r.g, {
      ...CONFIG_PADRAO.motor,
      carretel_diametro: 20,
      carretel_canaleta: 10,
      cordao_diametro: 3,
    }).elevacao;
    expect(antigo.enrolamento.camadas).toBe(4);
    expect(antigo.torque_necessario).toBeCloseTo(2.3277, 4);
    expect(antigo.estado).toBe("insuficiente");
    expect(m.inclinacao.giro).toBeCloseTo(169.84, 2);
    expect(m.inclinacao.torque_necessario).toBeCloseTo(0.4055, 4);
    expect(m.inclinacao.estado).toBe("folgado");
  });

  it("toda combinação de limites da seção motor dá números finitos e positivos", () => {
    const r = calcular(CONFIG_PADRAO);
    if (!r.ok) throw new Error("janela padrão deveria calcular");
    for (const d of [12, 60]) {
      for (const w of [3, 120]) {
        const m = dimensionarMotorizacao(r.g, {
          carretel_diametro: d,
          carretel_canaleta: w,
          cordao_diametro: w === 3 ? 8 : 2,
          elevacao_torque_nm: 0.2,
          elevacao_rpm: 120,
          inclinacao_torque_nm: 20,
          inclinacao_rpm: 1,
        });
        for (const v of [
          m.elevacao.torque_necessario,
          m.elevacao.margem,
          m.elevacao.tempo,
          m.elevacao.enrolamento.voltas,
          m.inclinacao.torque_necessario,
          m.inclinacao.margem,
          m.inclinacao.tempo,
        ]) {
          expect(Number.isFinite(v) && v > 0, `${d} ${w}`).toBe(true);
        }
      }
    }
  });
});
