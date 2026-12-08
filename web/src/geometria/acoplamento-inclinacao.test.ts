import type { Manifold, ManifoldToplevel } from "manifold-3d";
import { describe, expect, it } from "vitest";
import { geometriaDaVariacao } from "../../teste/comparacao";
import { lerReferenciaDePecas } from "../../teste/referencia";
import { contarVivos } from "../../teste/vivos";
import { dimensionarMotorizacao } from "../motorizacao/dimensionamento";
import { calcular } from "../nucleo/calcular";
import { LIMITES } from "../nucleo/config";
import { CONFIG_PADRAO } from "../nucleo/config-padrao";
import {
  ANGULO_DO_RESSALTO,
  CAMES_POR_PERSIANA,
  CISALHAMENTO_ADMISSIVEL,
  CUBO_DO_CAME,
  CURSO_DO_CAME,
  EIXO_DO_MOTOR_PROVISORIO,
  FOLGA_DO_FURO,
  FURO_DO_PARAFUSO,
  GIRO_MAXIMO_DO_CAME,
  PAREDE_POR_FORA,
  PISTA_DO_CAME,
  RASGO_DA_PORCA_ESPESSURA,
  RASGO_DA_PORCA_FUNDO,
  RASGO_DA_PORCA_LARGURA,
  SEPTO_DO_ACOPLAMENTO,
  acoplamentoDeInclinacao,
  cameDosFinsDeCurso,
  camposDoAcoplamento,
  camposDoCame,
  cisalhamentoDeTorcao,
  contornoDoCame,
  giroDoEixo,
  medidasDoAcoplamento,
  medidasDoCame,
  raioDoCame,
} from "./acoplamento-inclinacao";
import type { CamposDoCame, EixoDoMotor } from "./acoplamento-inclinacao";
import { malhaFechada, malhaParaImprimir } from "./malha";
import { carregarManifold } from "./manifold";
import { SEGMENTOS } from "./primitivas";

/** Acoplamento e came da inclinação (F7.4, D63). Peças sem referência no gerar.py. */

type Faixa = readonly [number, number];

function volumeEm(m: ManifoldToplevel, s: Manifold, x: Faixa, y: Faixa, z: Faixa): number {
  const cubo = m.Manifold.cube([x[1] - x[0], y[1] - y[0], z[1] - z[0]]);
  const sonda = cubo.translate([x[0], y[0], z[0]]);
  const dentro = s.intersect(sonda);
  try {
    return dentro.volume();
  } finally {
    cubo.delete();
    sonda.delete();
    dentro.delete();
  }
}

/** Área do polígono regular de 48 lados inscrito no raio `r`: é o "círculo" das peças. */
const area = (r: number): number => (SEGMENTOS / 2) * r * r * Math.sin((2 * Math.PI) / SEGMENTOS);
/** Apótema do mesmo polígono. */
const apotema = (r: number): number => r * Math.cos(Math.PI / SEGMENTOS);

/** Área da parte do polígono de raio `r` com x <= `xf` (o furo em D), por recorte e fórmula do laço. */
function areaEmD(r: number, xf: number): number {
  const pts: [number, number][] = [];
  for (let i = 0; i < SEGMENTOS; i++) {
    const a = (2 * Math.PI * i) / SEGMENTOS;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const dentro: [number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    if (p[0] <= xf) dentro.push(p);
    if (p[0] <= xf !== q[0] <= xf) {
      const t = (xf - p[0]) / (q[0] - p[0]);
      dentro.push([xf, p[1] + t * (q[1] - p[1])]);
    }
  }
  return areaDoContorno(dentro);
}

function areaDoContorno(pts: readonly (readonly [number, number])[]): number {
  let soma = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % pts.length]!;
    soma += p[0] * q[1] - q[0] * p[1];
  }
  return soma / 2;
}

/** Abscissa da borda direita do polígono de raio `r` na ordenada `y` (0 fora dele). */
function borda(r: number, y: number): number {
  const passo = (2 * Math.PI) / SEGMENTOS;
  const alto = Math.abs(y);
  if (alto >= r) return 0;
  const k = Math.min(SEGMENTOS / 4 - 1, Math.floor(Math.asin(alto / r) / passo));
  const [x0, y0] = [r * Math.cos(k * passo), r * Math.sin(k * passo)];
  const [x1, y1] = [r * Math.cos((k + 1) * passo), r * Math.sin((k + 1) * passo)];
  return x0 + ((alto - y0) / (y1 - y0)) * (x1 - x0);
}

/**
 * Volume de plástico que um furo de parafuso tira: em cada fatia de largura dy,
 * a altura do furo vezes o que ele atravessa, da superfície do furo do eixo (ou
 * da face plana do D) até o rasgo da porca e do rasgo até a superfície de fora.
 * Soma por ponto médio; as funções são retas por trechos.
 */
function furoDoParafuso(furoDeDentro: number, faceDeDentro: number, porcaDentro: number, porcaFora: number, externo: number): number {
  const rp = FURO_DO_PARAFUSO / 2;
  const n = 40000;
  const dy = (2 * rp) / n;
  let soma = 0;
  for (let i = 0; i < n; i++) {
    const y = -rp + (i + 0.5) * dy;
    const dentro = porcaDentro - Math.min(faceDeDentro, borda(furoDeDentro, y));
    const fora = borda(externo, y) - porcaFora;
    soma += 2 * borda(rp, y) * (dentro + fora) * dy;
  }
  return soma;
}

const VARETA = { eixo: 8 };
const RASGO = RASGO_DA_PORCA_ESPESSURA * RASGO_DA_PORCA_LARGURA;

describe("medidasDoAcoplamento", () => {
  it("janela padrão e motor provisório: 24,7 mm por fora, 33,15 mm de comprimento", () => {
    const g = calcular(CONFIG_PADRAO);
    expect(g.ok).toBe(true);
    if (!g.ok) return;
    expect(camposDoAcoplamento(g.g)).toEqual(VARETA);
    expect(EIXO_DO_MOTOR_PROVISORIO).toEqual({ diametro: 6, chanfro: 0.5, engate: 12 });
    const r = medidasDoAcoplamento(camposDoAcoplamento(g.g));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const md = r.medidas;
    expect(md.furo_vareta).toBeCloseTo(8.3, 12);
    expect(md.furo_motor).toBeCloseTo(6.3, 12);
    expect(md.face_do_chanfro).toBeCloseTo(3 - 0.5 + 0.15, 12);
    // Furo maior: 4,15 de raio + 1,6 até a porca + 3,6 de rasgo + 3 por fora.
    expect(md.porca_dentro).toBeCloseTo(5.75, 12);
    expect(md.porca_fora).toBeCloseTo(9.35, 12);
    expect(md.externo).toBeCloseTo(24.7, 12);
    expect(md.engate_motor).toBe(12);
    expect(md.engate_vareta).toBe(16);
    // Engate do motor + cone (raio do furo) + septo + engate da vareta.
    expect(md.z_vareta).toBeCloseTo(12 + 3.15 + SEPTO_DO_ACOPLAMENTO, 12);
    expect(md.comprimento).toBeCloseTo(33.15, 12);
    expect(md.z_parafuso_motor).toBe(6);
    expect(md.z_parafuso_vareta).toBeCloseTo(33.15 - 8, 12);
  });

  it("parede: 1 N·m só no anel por fora das porcas dá 0,50 MPa, dez vezes abaixo do admitido", () => {
    // 16 T D / (pi (D^4 - d^4)), T = 1000 N·mm, D = 24,7, d = 18,7.
    const tau = (16 * 1000 * 24.7) / (Math.PI * (24.7 ** 4 - 18.7 ** 4));
    expect(cisalhamentoDeTorcao(1, 24.7, 18.7)).toBeCloseTo(tau, 12);
    expect(tau).toBeCloseTo(0.503, 3);
    // Eixo maciço de 10 mm com 1 N·m: 16 T / (pi d^3) = 5,09 MPa.
    expect(cisalhamentoDeTorcao(1, 10, 0)).toBeCloseTo(16000 / (Math.PI * 1000), 12);
    const r = medidasDoAcoplamento(VARETA);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.medidas.cisalhamento).toBeCloseTo(tau, 12);
    expect(r.medidas.margem).toBeCloseTo(CISALHAMENTO_ADMISSIVEL / tau, 12);
    expect(r.medidas.margem).toBeGreaterThan(9.9);
    expect(() => cisalhamentoDeTorcao(1, 10, 10)).toThrow(RangeError);
    expect(() => cisalhamentoDeTorcao(Number.NaN, 10, 5)).toThrow(RangeError);
    // Nos extremos de vareta e de eixo de motor a margem não cai abaixo de 5.
    for (const eixo of [LIMITES.travessa.eixo_diametro.min, LIMITES.travessa.eixo_diametro.max]) {
      for (const diametro of [4, 10]) {
        const e = medidasDoAcoplamento({ eixo }, { diametro, chanfro: 0.5, engate: 12 });
        if (!e.ok) throw new Error(e.motivo);
        expect(e.medidas.margem, `${eixo}/${diametro}`).toBeGreaterThan(5);
        expect(e.medidas.externo / 2 - e.medidas.porca_fora).toBeCloseTo(PAREDE_POR_FORA, 12);
      }
    }
  });

  it("recusa com motivo fixo: diâmetro, chanfro e engate do eixo do motor, nos limites exatos", () => {
    const motor = EIXO_DO_MOTOR_PROVISORIO;
    const faixa = { ok: false, motivo: "o eixo do motor de inclinar está fora da faixa de 3 a 12 mm do acoplamento" };
    expect(medidasDoAcoplamento(VARETA, { ...motor, diametro: 3 }).ok).toBe(true);
    expect(medidasDoAcoplamento(VARETA, { ...motor, diametro: 12 }).ok).toBe(true);
    expect(medidasDoAcoplamento(VARETA, { ...motor, diametro: 2.9 })).toEqual(faixa);
    expect(medidasDoAcoplamento(VARETA, { ...motor, diametro: 12.1 })).toEqual(faixa);
    expect(medidasDoAcoplamento(VARETA, { ...motor, chanfro: 0 })).toEqual({
      ok: false,
      motivo: "o eixo do motor de inclinar precisa de chanfro em D: sem ele o torque dependeria só do aperto do parafuso",
    });
    expect(medidasDoAcoplamento(VARETA, { ...motor, chanfro: 3 }).ok).toBe(true);
    expect(medidasDoAcoplamento(VARETA, { ...motor, chanfro: 3.1 })).toEqual({
      ok: false,
      motivo: "o chanfro em D do eixo do motor não pode passar da metade do diâmetro",
    });
    const engate = { ok: false, motivo: "o engate do eixo do motor no acoplamento deve ficar entre 8 e 40 mm" };
    expect(medidasDoAcoplamento(VARETA, { ...motor, engate: 8 }).ok).toBe(true);
    expect(medidasDoAcoplamento(VARETA, { ...motor, engate: 40 }).ok).toBe(true);
    expect(medidasDoAcoplamento(VARETA, { ...motor, engate: 7.9 })).toEqual(engate);
    expect(medidasDoAcoplamento(VARETA, { ...motor, engate: 40.1 })).toEqual(engate);
  });

  it("lança com campo que não é número positivo", () => {
    for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "8", null, undefined]) {
      expect(() => medidasDoAcoplamento({ eixo: ruim } as unknown as { eixo: number }), String(ruim)).toThrow(
        /acoplamento de inclinação: eixo deve ser/,
      );
      for (const nome of ["diametro", "engate"] as const) {
        const motor = { ...EIXO_DO_MOTOR_PROVISORIO, [nome]: ruim } as unknown as EixoDoMotor;
        expect(() => medidasDoAcoplamento(VARETA, motor), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`acoplamento de inclinação: ${nome} deve ser`),
        );
      }
    }
    for (const ruim of [-0.1, Number.NaN, Number.POSITIVE_INFINITY, "0.5", null, undefined]) {
      const motor = { ...EIXO_DO_MOTOR_PROVISORIO, chanfro: ruim } as unknown as EixoDoMotor;
      expect(() => medidasDoAcoplamento(VARETA, motor), String(ruim)).toThrow(/chanfro deve ser/);
    }
  });
});

const VARETAS = [LIMITES.travessa.eixo_diametro.min, 8, LIMITES.travessa.eixo_diametro.max] as const;
const MOTORES: readonly EixoDoMotor[] = [
  { diametro: 4, chanfro: 0.5, engate: 8 },
  { diametro: 4, chanfro: 2, engate: 10 },
  EIXO_DO_MOTOR_PROVISORIO,
  { diametro: 8, chanfro: 1, engate: 20 },
  { diametro: 10, chanfro: 1, engate: 15 },
  { diametro: 10, chanfro: 5, engate: 40 },
];
const CASOS_DO_ACOPLAMENTO = VARETAS.flatMap((eixo) =>
  MOTORES.map((motor) => [`vareta ${eixo}, motor ${motor.diametro} D ${motor.chanfro} x ${motor.engate}`, eixo, motor] as const),
);

describe.each(CASOS_DO_ACOPLAMENTO)("acoplamentoDeInclinacao: %s", (_nome, eixo, motor) => {
  const r = medidasDoAcoplamento({ eixo }, motor);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const R = md.externo / 2;
  const L = md.comprimento;
  const rm = md.furo_motor / 2;
  const rv = md.furo_vareta / 2;

  it("malha fechada, peça única, sem objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      const s = acoplamentoDeInclinacao(m, { eixo }, motor);
      try {
        expect(s.status()).toBe("NoError");
        expect(malhaFechada(malhaParaImprimir(s))).toBe(true);
        const partes = s.decompose();
        expect(partes).toHaveLength(1);
        for (const parte of partes) parte.delete();
      } finally {
        s.delete();
      }
      expect(contagem.criados()).toBeGreaterThan(0);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = acoplamentoDeInclinacao(m, { eixo }, motor);
    try {
      const { min, max } = s.boundingBox();
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(L, 4);
      for (const i of [0, 1] as const) {
        expect(min[i]).toBeCloseTo(-R, 4);
        expect(max[i]).toBeCloseTo(R, 4);
      }
      // Cilindro cheio, menos furo em D com cone, furo da vareta e três rasgos de porca.
      const semParafusos =
        area(R) * L -
        areaEmD(rm, md.face_do_chanfro) * md.engate_motor -
        (area(rm) * rm) / 3 -
        area(rv) * md.engate_vareta -
        RASGO * (md.z_parafuso_motor + RASGO_DA_PORCA_FUNDO) -
        2 * RASGO * (md.engate_vareta / 2 + RASGO_DA_PORCA_FUNDO);
      const doMotor = furoDoParafuso(rm, md.face_do_chanfro, md.porca_dentro, md.porca_fora, R);
      const daVareta = furoDoParafuso(rv, rv, md.porca_dentro, md.porca_fora, R);
      const volume = s.volume();
      const conta = semParafusos - doMotor - 2 * daVareta;
      if (Math.hypot(FURO_DO_PARAFUSO / 2, FURO_DO_PARAFUSO / 2) < apotema(rv)) {
        expect(volume).toBeCloseTo(conta, 2);
      } else {
        // Vareta fina: os dois furos de parafuso a 90° se encontram num canto fora do
        // furo da vareta, e a conta tira esse canto duas vezes (menos de 1 mm³).
        expect(volume).toBeGreaterThan(conta);
        expect(volume).toBeLessThan(conta + 1);
      }
      // Os três furos de parafuso pesam na conta: sem eles o volume não fecharia.
      expect(doMotor + 2 * daVareta).toBeGreaterThan(100);
    } finally {
      s.delete();
    }
  });

  it("furo em D com a face plana em +X, teto em cone, septo cheio e furo da vareta", async () => {
    const m = await carregarManifold();
    const s = acoplamentoDeInclinacao(m, { eixo }, motor);
    try {
      const xf = md.face_do_chanfro;
      // Fora da altura do parafuso, o furo em D tem exatamente a área recortada.
      const z: Faixa = [0.2, 1.2];
      const oco = (2 * rm + 0.4) * (2 * rm + 0.4) - volumeEm(m, s, [-rm - 0.2, rm + 0.2], [-rm - 0.2, rm + 0.2], z);
      expect(oco).toBeCloseTo(areaEmD(rm, xf), 3);
      expect(areaEmD(rm, xf)).toBeLessThan(area(rm) - 0.05);
      // Vazio até a face plana, cheio logo depois dela; do lado oposto, vazio até o redondo.
      expect(volumeEm(m, s, [xf - 0.3, xf], [-0.2, 0.2], z)).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, [xf, xf + 0.1], [-0.2, 0.2], z)).toBeCloseTo(0.1 * 0.4, 5);
      expect(volumeEm(m, s, [-apotema(rm), -xf], [-0.05, 0.05], z)).toBeCloseTo(0, 6);
      // Cone: o oco entre o fim do engate e a ponta é um terço do cilindro.
      const fatia = (z0: number, z1: number): number => area(R) * (z1 - z0) - volumeEm(m, s, [-R, R], [-R, R], [z0, z1]);
      const semTrava = md.z_parafuso_motor + RASGO_DA_PORCA_FUNDO <= md.engate_motor;
      if (semTrava) expect(fatia(md.engate_motor, md.engate_motor + rm)).toBeCloseTo((area(rm) * rm) / 3, 3);
      // Septo: seção cheia.
      expect(fatia(md.engate_motor + rm, md.z_vareta)).toBeCloseTo(0, 4);
      expect(md.z_vareta - md.engate_motor - rm).toBeCloseTo(SEPTO_DO_ACOPLAMENTO, 12);
      // Furo da vareta: redondo, do septo ao topo, com a folga do tambor.
      expect(md.furo_vareta).toBeCloseTo(eixo + FOLGA_DO_FURO, 12);
      const abaixoDosRasgos: Faixa = [md.z_vareta, md.z_vareta + 0.5];
      expect(fatia(...abaixoDosRasgos)).toBeCloseTo(area(rv) * 0.5, 3);
      expect(volumeEm(m, s, [-0.2, 0.2], [-0.2, 0.2], [md.z_vareta, L])).toBeCloseTo(0, 6);
    } finally {
      s.delete();
    }
  });

  it("três travas: parafuso e rasgo de porca do motor em +X, da vareta em +X e +Y", async () => {
    const m = await carregarManifold();
    const s = acoplamentoDeInclinacao(m, { eixo }, motor);
    try {
      const meio = (md.porca_dentro + md.porca_fora) / 2;
      const fino: Faixa = [-0.2, 0.2];
      const raioDoFuro = Math.max(rm, rv);
      const radial: Faixa = [raioDoFuro + 0.05, R + 1];
      for (const zp of [md.z_parafuso_motor, md.z_parafuso_vareta]) {
        // O parafuso atravessa a parede inteira em +X; em -X a parede é cheia.
        expect(volumeEm(m, s, radial, fino, [zp - 0.2, zp + 0.2])).toBeCloseTo(0, 6);
        expect(volumeEm(m, s, [-R + 0.2, -raioDoFuro - 0.2], fino, [zp - 0.2, zp + 0.2])).toBeGreaterThan(0.1);
      }
      expect(volumeEm(m, s, fino, radial, [md.z_parafuso_vareta - 0.2, md.z_parafuso_vareta + 0.2])).toBeCloseTo(0, 6);
      // Em +Y só a vareta tem trava.
      expect(volumeEm(m, s, fino, [md.porca_dentro, md.porca_fora], [0, md.engate_motor])).toBeCloseTo(
        0.4 * RASGO_DA_PORCA_ESPESSURA * md.engate_motor,
        4,
      );
      // Rasgos abertos nas faces das pontas, do tamanho da porca.
      const largo: Faixa = [-RASGO_DA_PORCA_LARGURA / 2, RASGO_DA_PORCA_LARGURA / 2];
      const esp: Faixa = [md.porca_dentro, md.porca_fora];
      expect(volumeEm(m, s, esp, largo, [0, md.z_parafuso_motor + RASGO_DA_PORCA_FUNDO])).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, esp, largo, [md.z_parafuso_vareta - RASGO_DA_PORCA_FUNDO, L])).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, largo, esp, [md.z_parafuso_vareta - RASGO_DA_PORCA_FUNDO, L])).toBeCloseTo(0, 6);
      // Entre o rasgo de baixo e os de cima a parede volta a ser cheia.
      const z0 = md.z_parafuso_motor + RASGO_DA_PORCA_FUNDO;
      const z1 = md.z_parafuso_vareta - RASGO_DA_PORCA_FUNDO;
      expect(z1 - z0).toBeGreaterThan(2);
      expect(volumeEm(m, s, [meio - 0.2, meio + 0.2], fino, [z0, z1])).toBeCloseTo(0.4 * 0.4 * (z1 - z0), 5);
      // Parede em volta da porca: 1,6 mm por dentro (ou mais), 3 mm por fora.
      expect(md.porca_dentro - raioDoFuro).toBeGreaterThanOrEqual(1.6 - 1e-9);
      expect(Math.hypot(md.porca_fora, RASGO_DA_PORCA_LARGURA / 2)).toBeLessThan(apotema(R) - 2);
    } finally {
      s.delete();
    }
  });
});

describe("acoplamentoDeInclinacao: recusas", () => {
  it("lança com o motivo, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      const motor = EIXO_DO_MOTOR_PROVISORIO;
      expect(() => acoplamentoDeInclinacao(m, VARETA, { ...motor, chanfro: 0 })).toThrow(
        /acoplamento de inclinação: .*precisa de chanfro em D/,
      );
      expect(() => acoplamentoDeInclinacao(m, VARETA, { ...motor, diametro: 20 })).toThrow(/fora da faixa/);
      expect(() => acoplamentoDeInclinacao(m, VARETA, { ...motor, engate: 5 })).toThrow(/entre 8 e 40 mm/);
      expect(() => acoplamentoDeInclinacao(m, { eixo: Number.NaN })).toThrow(/eixo deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });
});

const CAME_PADRAO: CamposDoCame = { eixo: 8, r_cord: 41.5, fech: 1.2, tamb_nucleo: 28 };

describe("medidasDoCame", () => {
  it("o giro é o do dimensionamento da motorização", () => {
    const r = calcular(CONFIG_PADRAO);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const giro = dimensionarMotorizacao(r.g, CONFIG_PADRAO.motor).inclinacao.giro;
    expect(giroDoEixo(r.g)).toBeCloseTo(giro, 10);
    expect(giro).toBeCloseTo(169.84, 2);
    const campos = camposDoCame(r.g);
    expect(campos).toEqual({ eixo: r.g.eixo, r_cord: r.g.r_cord, fech: r.g.fech, tamb_nucleo: r.g.tamb_nucleo });
    const md = medidasDoCame(campos);
    if (!md.ok) throw new Error(md.motivo);
    expect(md.medidas.giro).toBeCloseTo(giro, 10);
    // 360 - giro - topo de 30 - duas rampas de 30.
    expect(md.medidas.arco_livre).toBeCloseTo(360 - giro - 90, 10);
    // Conta à mão num caso redondo: 14 mm de curso em raio de 14 mm = 1 rad.
    expect(giroDoEixo({ r_cord: 28, fech: Math.PI / 6, tamb_nucleo: 28 })).toBeCloseTo(180 / Math.PI, 10);
  });

  it("janela padrão: base de 12,35 mm de raio, ressalto a 15,35, pista de 6 e altura de 14", () => {
    const r = medidasDoCame(CAME_PADRAO);
    if (!r.ok) throw new Error(r.motivo);
    const md = r.medidas;
    expect(md.furo).toBeCloseTo(8.3, 12);
    expect(md.raio_base).toBeCloseTo(12.35, 12);
    expect(md.raio_ressalto).toBeCloseTo(15.35, 12);
    expect(md.curso_radial).toBe(CURSO_DO_CAME);
    expect(md.largura_pista).toBe(PISTA_DO_CAME);
    expect(md.altura).toBe(PISTA_DO_CAME + CUBO_DO_CAME);
    expect(md.altura).toBe(14);
    expect(md.z_parafuso).toBe(10);
    expect(md.angulo_ressalto).toBe(ANGULO_DO_RESSALTO);
    expect(md.arco_topo).toBe(30);
    expect(md.arco_rampa).toBe(30);
    expect(CAMES_POR_PERSIANA).toBe(2);
    expect(GIRO_MAXIMO_DO_CAME).toBe(250);
  });

  it("perfil: base, rampa linear e topo nos ângulos declarados", () => {
    const md = { raio_base: 10, curso_radial: 3 };
    for (const graus of [0, 90, 134, 135, 225, 226, 270, 359]) expect(raioDoCame(md, graus), `${graus}`).toBeCloseTo(10, 12);
    for (const graus of [165, 170, 180, 195]) expect(raioDoCame(md, graus), `${graus}`).toBeCloseTo(13, 12);
    expect(raioDoCame(md, 150)).toBeCloseTo(11.5, 12);
    expect(raioDoCame(md, 210)).toBeCloseTo(11.5, 12);
    expect(raioDoCame(md, 142.5)).toBeCloseTo(10.75, 12);
    expect(raioDoCame(md, 180 + 360)).toBeCloseTo(13, 12);
    expect(raioDoCame(md, -180)).toBeCloseTo(13, 12);
    const pts = contornoDoCame(md);
    expect(pts).toHaveLength(SEGMENTOS);
    expect(pts[0]![0]).toBeCloseTo(10, 12);
    expect(pts[24]![0]).toBeCloseTo(-13, 12);
    expect(pts[24]![1]).toBeCloseTo(0, 12);
    // A rampa sobe 3 mm em 30° de arco: menos de 30° de inclinação para o rolete.
    const subida = Math.atan(3 / (((10 + 13) / 2) * (Math.PI / 6)));
    expect((subida * 180) / Math.PI).toBeLessThan(30);
  });

  it("recusa, com motivo fixo, giro maior que o came aceita; lança com campo ruim", () => {
    // tamb_nucleo de 28: giro em graus = r_cord x sen(fech) / 14 x 180 / pi.
    const comGiro = (graus: number): CamposDoCame => ({
      eixo: 8,
      r_cord: (graus * Math.PI * 14) / 180,
      fech: Math.PI / 2,
      tamb_nucleo: 28,
    });
    expect(medidasDoCame(comGiro(249.9)).ok).toBe(true);
    expect(medidasDoCame(comGiro(250.1))).toEqual({
      ok: false,
      motivo: "o eixo de inclinação gira demais de aberta a fechada para um came de fim de curso de uma volta",
    });
    for (const nome of ["eixo", "r_cord", "fech", "tamb_nucleo"] as const) {
      for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "10", null, undefined]) {
        const campos = { ...CAME_PADRAO, [nome]: ruim } as unknown as CamposDoCame;
        expect(() => medidasDoCame(campos), `${nome}=${String(ruim)}`).toThrow(
          new RegExp(`came dos fins de curso: ${nome} deve ser`),
        );
      }
    }
  });
});

const CASOS_DO_CAME: readonly (readonly [string, CamposDoCame])[] = [
  ["janela padrão", CAME_PADRAO],
  ["vareta mínima", { ...CAME_PADRAO, eixo: LIMITES.travessa.eixo_diametro.min }],
  ["vareta máxima", { ...CAME_PADRAO, eixo: LIMITES.travessa.eixo_diametro.max }],
  ["vareta quebrada, giro pequeno", { eixo: 7.35, r_cord: 20, fech: 0.5, tamb_nucleo: 40 }],
];

describe.each(CASOS_DO_CAME)("cameDosFinsDeCurso: %s", (_nome, campos) => {
  const r = medidasDoCame(campos);
  if (!r.ok) throw new Error(`caso recusado: ${r.motivo}`);
  const md = r.medidas;
  const Rb = md.raio_base;
  const Rr = md.raio_ressalto;
  const rv = md.furo / 2;

  it("malha fechada, peça única, sem objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      const s = cameDosFinsDeCurso(m, campos);
      try {
        expect(s.status()).toBe("NoError");
        expect(malhaFechada(malhaParaImprimir(s))).toBe(true);
        const partes = s.decompose();
        expect(partes).toHaveLength(1);
        for (const parte of partes) parte.delete();
        // Furo da vareta de ponta a ponta; o do parafuso liga o lado de fora ao furo; o
        // rasgo da porca liga o topo ao furo do parafuso.
        expect(s.genus()).toBe(3);
      } finally {
        s.delete();
      }
      expect(contagem.criados()).toBeGreaterThan(0);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("caixa envolvente e volume calculados à mão", async () => {
    const m = await carregarManifold();
    const s = cameDosFinsDeCurso(m, campos);
    try {
      const { min, max } = s.boundingBox();
      expect(min[2]).toBeCloseTo(0, 6);
      expect(max[2]).toBeCloseTo(md.altura, 5);
      // Ressalto em -X; nos outros três lados o círculo de base.
      expect(min[0]).toBeCloseTo(-Rr, 4);
      expect(max[0]).toBeCloseTo(Rb, 4);
      expect(min[1]).toBeCloseTo(-Rb, 4);
      expect(max[1]).toBeCloseTo(Rb, 4);
      const pista = areaDoContorno(contornoDoCame(md));
      // O ressalto acrescenta área: entre um trapézio e um setor de 60° do anel.
      expect(pista).toBeGreaterThan(area(Rb));
      expect(pista - area(Rb)).toBeLessThan((Math.PI / 3) * (Rr * Rr - Rb * Rb) / 2 + 0.01);
      expect(pista - area(Rb)).toBeGreaterThan(0.95 * (Math.PI / 3) * (Rr * Rr - Rb * Rb) / 2);
      const semParafuso =
        pista * md.largura_pista +
        area(Rb) * (md.altura - md.largura_pista) -
        area(rv) * md.altura -
        RASGO * (md.altura - md.z_parafuso + RASGO_DA_PORCA_FUNDO);
      const parafuso = furoDoParafuso(rv, rv, md.porca_dentro, md.porca_fora, Rb);
      const volume = s.volume();
      expect(volume).toBeCloseTo(semParafuso - parafuso, 2);
      expect(parafuso).toBeGreaterThan(30);
    } finally {
      s.delete();
    }
  });

  it("ressalto no raio e no ângulo declarados, só na altura da pista", async () => {
    const m = await carregarManifold();
    const s = cameDosFinsDeCurso(m, campos);
    try {
      const pista: Faixa = [0, md.largura_pista];
      const acima: Faixa = [md.largura_pista, md.altura];
      const fino: Faixa = [-0.2, 0.2];
      expect(md.angulo_ressalto).toBe(180);
      expect(Rr - Rb).toBeCloseTo(md.curso_radial, 12);
      // A 180° do parafuso: cheio do círculo de base até o raio do ressalto, na pista.
      expect(volumeEm(m, s, [-Rr + 0.1, -Rb], fino, pista)).toBeCloseTo((md.curso_radial - 0.1) * 0.4 * md.largura_pista, 5);
      // E o vértice do contorno a 180° está no raio do ressalto.
      expect(volumeEm(m, s, [-Rr, -Rr + 0.1], fino, pista)).toBeGreaterThan(0.01);
      expect(volumeEm(m, s, [-Rr - 1, -Rr], [-Rr, Rr], [-1, md.altura + 1])).toBeCloseTo(0, 6);
      // Acima da pista não há ressalto: o cubo acaba no raio de base.
      expect(volumeEm(m, s, [-Rr - 1, -Rb], [-Rr, Rr], acima)).toBeCloseTo(0, 6);
      // A 0°, 90° e 270° nada passa do raio de base, em altura nenhuma.
      expect(volumeEm(m, s, [Rb, Rr + 1], [-Rr, Rr], [-1, md.altura + 1])).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, [-Rr, Rr], [Rb, Rr + 1], [-1, md.altura + 1])).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, [-Rr, Rr], [-Rr - 1, -Rb], [-1, md.altura + 1])).toBeCloseTo(0, 6);
      // Topo do ressalto de 165° a 195°: no fim do topo ainda há material perto do raio cheio.
      for (const graus of [165, 195]) {
        const a = (graus * Math.PI) / 180;
        const raio = Rr - 0.4;
        const [x, y] = [raio * Math.cos(a), raio * Math.sin(a)];
        expect(volumeEm(m, s, [x - 0.1, x + 0.1], [y - 0.1, y + 0.1], pista), `${graus}`).toBeCloseTo(0.04 * md.largura_pista, 5);
      }
      // No meio da rampa (150° e 210°) o raio é o de base mais meio curso.
      for (const graus of [150, 210]) {
        const a = (graus * Math.PI) / 180;
        for (const [raio, cheio] of [[Rb + md.curso_radial / 2 - 0.4, 1], [Rb + md.curso_radial / 2 + 0.4, 0]] as const) {
          const [x, y] = [raio * Math.cos(a), raio * Math.sin(a)];
          expect(volumeEm(m, s, [x - 0.1, x + 0.1], [y - 0.1, y + 0.1], pista), `${graus} ${raio}`).toBeCloseTo(
            cheio * 0.04 * md.largura_pista,
            5,
          );
        }
      }
      // Antes da rampa (130° e 230°) a pista está no raio de base.
      for (const graus of [130, 230]) {
        const a = (graus * Math.PI) / 180;
        const [x, y] = [(Rb + 0.3) * Math.cos(a), (Rb + 0.3) * Math.sin(a)];
        expect(volumeEm(m, s, [x - 0.1, x + 0.1], [y - 0.1, y + 0.1], pista), `${graus}`).toBeCloseTo(0, 6);
      }
    } finally {
      s.delete();
    }
  });

  it("furo da vareta passante; parafuso em +X no cubo, com o rasgo da porca aberto no topo", async () => {
    const m = await carregarManifold();
    const s = cameDosFinsDeCurso(m, campos);
    try {
      expect(md.furo).toBeCloseTo(campos.eixo + FOLGA_DO_FURO, 12);
      const fino: Faixa = [-0.2, 0.2];
      expect(volumeEm(m, s, [-apotema(rv), apotema(rv)], [-0.05, 0.05], [-1, md.altura + 1])).toBeCloseTo(0, 6);
      const zp: Faixa = [md.z_parafuso - 0.2, md.z_parafuso + 0.2];
      expect(volumeEm(m, s, [0, Rb + 1], fino, zp)).toBeCloseTo(0, 6);
      expect(volumeEm(m, s, [-Rb + 0.2, -rv - 0.2], fino, zp)).toBeCloseTo((Rb - rv - 0.4) * 0.4 * 0.4, 4);
      // O parafuso fica inteiro no cubo: não fura a pista do rolete.
      expect(md.z_parafuso - FURO_DO_PARAFUSO / 2).toBeGreaterThan(md.largura_pista + 1);
      expect(md.z_parafuso + FURO_DO_PARAFUSO / 2).toBeLessThan(md.altura - 1);
      const largo: Faixa = [-RASGO_DA_PORCA_LARGURA / 2, RASGO_DA_PORCA_LARGURA / 2];
      expect(volumeEm(m, s, [md.porca_dentro, md.porca_fora], largo, [md.z_parafuso - RASGO_DA_PORCA_FUNDO, md.altura])).toBeCloseTo(0, 6);
      // Abaixo do rasgo a pista é cheia, sem furo na superfície do rolete.
      const meio = (md.porca_dentro + md.porca_fora) / 2;
      const z1 = md.z_parafuso - RASGO_DA_PORCA_FUNDO;
      expect(volumeEm(m, s, [meio - 0.2, meio + 0.2], fino, [0, z1])).toBeCloseTo(0.4 * 0.4 * z1, 5);
    } finally {
      s.delete();
    }
  });
});

describe("cameDosFinsDeCurso: recusas e variações", () => {
  it("lança com o motivo, sem deixar objeto vivo", async () => {
    const m = await carregarManifold();
    const contagem = contarVivos(m);
    try {
      expect(() => cameDosFinsDeCurso(m, { ...CAME_PADRAO, r_cord: 80, fech: Math.PI / 2 })).toThrow(
        /came dos fins de curso: .*gira demais/,
      );
      expect(() => cameDosFinsDeCurso(m, { ...CAME_PADRAO, eixo: Number.NaN })).toThrow(/eixo deve ser/);
      expect(contagem.vivos()).toBe(0);
    } finally {
      contagem.parar();
    }
  });

  it("as duas peças saem em toda variação da referência e cabem onde cabe um tambor", async () => {
    const m = await carregarManifold();
    const variacoes = lerReferenciaDePecas().variacoes;
    expect(variacoes.length).toBeGreaterThanOrEqual(19);
    for (const variacao of variacoes) {
      const g = geometriaDaVariacao(variacao);
      const came = medidasDoCame(camposDoCame(g));
      const luva = medidasDoAcoplamento(camposDoAcoplamento(g));
      expect(came.ok && luva.ok, variacao.nome).toBe(true);
      if (!came.ok || !luva.ok) continue;
      // O tambor é dimensionado para o eixo girar no máximo 170°.
      expect(came.medidas.giro, variacao.nome).toBeLessThanOrEqual(170 + 1e-9);
      expect(came.medidas.arco_livre, variacao.nome).toBeGreaterThanOrEqual(100 - 1e-9);
      // Em volta do eixo, a travessa dá o raio da flange do tambor mais 1 mm.
      const vao = g.tamb_flange / 2 + 1;
      expect(luva.medidas.externo / 2, variacao.nome).toBeLessThan(vao);
      expect(came.medidas.raio_ressalto, variacao.nome).toBeLessThan(vao);
      for (const s of [cameDosFinsDeCurso(m, camposDoCame(g)), acoplamentoDeInclinacao(m, camposDoAcoplamento(g))]) {
        try {
          expect(malhaFechada(malhaParaImprimir(s)), variacao.nome).toBe(true);
          expect(s.boundingBox().min[2], variacao.nome).toBeCloseTo(0, 6);
        } finally {
          s.delete();
        }
      }
    }
  });
});
