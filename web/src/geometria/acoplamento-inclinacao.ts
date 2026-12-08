import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import { SEGMENTOS, caixa, cilindro, construir, cortar, prisma, unir } from "./primitivas";
import type { Escopo, Ponto2 } from "./primitivas";

/**
 * Motorização da inclinação (F7.4, D63): as duas peças que vão na vareta dos
 * tambores. Só da aplicação, sem referência no gerar.py. Nada daqui foi
 * impresso nem ensaiado.
 *
 * - Acoplamento: luva rígida entre o eixo de saída do motor e a vareta.
 * - Came dos fins de curso: cubo com um ressalto; vão dois iguais na vareta,
 *   um para cada microchave.
 *
 * As duas prendem na vareta por parafuso M4 com porca embutida, e não pelo
 * autoatarraxante 3,5 x 9,5 dos tambores: cada tambor leva só a sua parte do
 * torque, o acoplamento leva o torque inteiro. Para 1 N·m numa vareta de 8 mm,
 * só por atrito (0,3 de alumínio com aço, ponta do parafuso de um lado e
 * parede do furo do outro), o parafuso teria de apertar com
 * 1000 / (2 x 0,3 x 4) = 417 N; rosca aberta em plástico não segura isso sem
 * ceder com o tempo. A porca de aço segura, e o esforço dela cai na parede de
 * fora do rasgo, no sentido dos filetes da camada.
 */

/** Torque para o qual as peças são dimensionadas, N·m (a conta da D64 dá 0,41 na janela padrão). */
export const TORQUE_DE_PROJETO = 1;

/**
 * Cisalhamento admitido entre camadas, MPa. Regra prática, sem ensaio: bem
 * abaixo do que PLA e PETG costumam dar entre camadas. As peças saem com o
 * eixo na vertical, então a torção trabalha justamente entre camadas.
 */
export const CISALHAMENTO_ADMISSIVEL = 5;

/** Folga no diâmetro dos furos de eixo, mm. A mesma do tambor. */
export const FOLGA_DO_FURO = 0.3;

/** Furo de passagem do parafuso M4, mm. */
export const FURO_DO_PARAFUSO = 4.5;
/** Rasgo da porca M4 (7 mm entre faces, 3,2 mm de espessura), com folga: largura e espessura, mm. */
export const RASGO_DA_PORCA_LARGURA = 7.4;
export const RASGO_DA_PORCA_ESPESSURA = 3.6;
/** Do centro do parafuso ao fundo do rasgo, mm: meia porca entre cantos (8,1 mm) mais folga. */
export const RASGO_DA_PORCA_FUNDO = 4.25;
/** Plástico entre o furo do eixo e a porca, mm. */
export const PAREDE_ATE_A_PORCA = 1.6;
/** Plástico por fora da porca, mm: é a parede que conta para a torção e que segura a porca. */
export const PAREDE_POR_FORA = 3;
/** Raio mínimo da face de dentro do rasgo, mm: afasta os cantos de dois rasgos a 90° em eixo fino. */
export const RAIO_MINIMO_DA_PORCA = 5.2;

/** Parede cheia entre o fundo dos dois furos do acoplamento, mm. */
export const SEPTO_DO_ACOPLAMENTO = 2;
/** Menor engate em que cabe o parafuso, mm. */
export const ENGATE_MINIMO = 8;
/** Maior engate do eixo do motor aceito, mm. */
export const ENGATE_MAXIMO = 40;
/** Faixa de diâmetro do eixo do motor aceita, mm. */
export const EIXO_DO_MOTOR_MINIMO = 3;
export const EIXO_DO_MOTOR_MAXIMO = 12;

/** Eixo de saída do motor de inclinar, mm. */
export interface EixoDoMotor {
  /** Diâmetro do eixo. */
  readonly diametro: number;
  /** Quanto o chanfro em D tira do redondo (eixo de 6 com 5,5 entre o chanfro e o lado oposto: 0,5). */
  readonly chanfro: number;
  /** Quanto do eixo entra no acoplamento. */
  readonly engate: number;
}

/**
 * PROVISÓRIO: o motor de inclinar ainda não foi escolhido (F7.2). Eixo de
 * 6 mm com chanfro em D de 0,5 mm, como os anúncios do JGY-370 mostram; não é
 * medida de folha de dados. Trocar quando o motor for escolhido.
 */
export const EIXO_DO_MOTOR_PROVISORIO: EixoDoMotor = { diametro: 6, chanfro: 0.5, engate: 12 };

/** Campo de `g` que o acoplamento usa: o diâmetro da vareta (`travessa.eixo_diametro`). */
export type CamposDoAcoplamento = Pick<Geometria, "eixo">;

export function camposDoAcoplamento(g: CamposDoAcoplamento): CamposDoAcoplamento {
  return { eixo: g.eixo };
}

export interface MedidasDoAcoplamento {
  /** Diâmetro por fora, mm. */
  externo: number;
  /** Comprimento, mm: altura de impressão. */
  comprimento: number;
  /** Diâmetro do furo do eixo do motor, mm. */
  furo_motor: number;
  /** Distância do centro à face plana do furo em D, mm. A face fica do lado +X. */
  face_do_chanfro: number;
  /** Profundidade do furo em D, mm, a partir de z = 0. */
  engate_motor: number;
  /** Diâmetro do furo da vareta, mm. */
  furo_vareta: number;
  /** Profundidade do furo da vareta, mm, a partir do topo. */
  engate_vareta: number;
  /** Altura do fundo do furo da vareta, mm. */
  z_vareta: number;
  /** Altura do parafuso do lado do motor (um, em +X, sobre o chanfro), mm. */
  z_parafuso_motor: number;
  /** Altura dos parafusos do lado da vareta (dois, em +X e +Y), mm. */
  z_parafuso_vareta: number;
  /** Raios das faces de dentro e de fora dos rasgos das porcas, mm. */
  porca_dentro: number;
  porca_fora: number;
  /** Cisalhamento de torção com `TORQUE_DE_PROJETO`, contando só a parede por fora das porcas, MPa. */
  cisalhamento: number;
  /** `CISALHAMENTO_ADMISSIVEL` / `cisalhamento`. */
  margem: number;
}

export type ResultadoDoAcoplamento =
  | { ok: true; medidas: MedidasDoAcoplamento }
  | { ok: false; motivo: string };

function exigirPositivos(peca: string, campos: object, nomes: readonly string[]): void {
  for (const nome of nomes) {
    const valor = (campos as Record<string, unknown>)[nome];
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
      throw new Error(`${peca}: ${nome} deve ser um número positivo`);
    }
  }
}

/**
 * Cisalhamento máximo num tubo sob torção, MPa:
 * 16 x T x D / (pi x (D^4 - d^4)), com T em N·mm e diâmetros em mm.
 */
export function cisalhamentoDeTorcao(torque_nm: number, externo: number, interno: number): number {
  for (const valor of [torque_nm, externo, interno]) {
    if (!Number.isFinite(valor) || valor < 0) {
      throw new RangeError("cisalhamento de torção: medidas devem ser números não negativos");
    }
  }
  if (!(externo > interno)) {
    throw new RangeError("cisalhamento de torção: o diâmetro de fora deve ser maior que o de dentro");
  }
  return (16 * torque_nm * 1000 * externo) / (Math.PI * (externo ** 4 - interno ** 4));
}

/** Raios do rasgo da porca e raio de fora do cubo, para um furo de eixo de diâmetro `furo`. */
function raiosDaTrava(furo: number): { dentro: number; fora: number; externo: number } {
  const dentro = Math.max(furo / 2 + PAREDE_ATE_A_PORCA, RAIO_MINIMO_DA_PORCA);
  const fora = dentro + RASGO_DA_PORCA_ESPESSURA;
  return { dentro, fora, externo: fora + PAREDE_POR_FORA };
}

/**
 * Medidas do acoplamento, ou o motivo de não dar para fazê-lo. Lança se algum
 * campo não for número finito e positivo.
 *
 * Parede: o diâmetro de fora sai do maior dos dois furos mais, em cada lado,
 * 1,6 mm de plástico, o rasgo da porca (3,6 mm) e 3 mm por fora. Conferência
 * de torção (conta simples, a tensão admitida é regra prática): contando só o
 * anel de 3 mm por fora das porcas, vareta de 8 mm, D = 24,7 e d = 18,7, 1 N·m
 * dá 16 x 1000 x 24,7 / (pi x (24,7^4 - 18,7^4)) = 0,50 MPa, dez vezes abaixo
 * dos 5 MPa admitidos entre camadas. Quem manda na parede é a porca, não a
 * torção.
 */
export function medidasDoAcoplamento(
  campos: CamposDoAcoplamento,
  motor: EixoDoMotor = EIXO_DO_MOTOR_PROVISORIO,
): ResultadoDoAcoplamento {
  exigirPositivos("acoplamento de inclinação", campos, ["eixo"]);
  exigirPositivos("acoplamento de inclinação", motor, ["diametro", "engate"]);
  if (typeof motor.chanfro !== "number" || !Number.isFinite(motor.chanfro) || motor.chanfro < 0) {
    throw new Error("acoplamento de inclinação: chanfro deve ser um número, zero ou positivo");
  }
  if (motor.diametro < EIXO_DO_MOTOR_MINIMO || motor.diametro > EIXO_DO_MOTOR_MAXIMO) {
    return { ok: false, motivo: "o eixo do motor de inclinar está fora da faixa de 3 a 12 mm do acoplamento" };
  }
  if (motor.chanfro === 0) {
    return {
      ok: false,
      motivo: "o eixo do motor de inclinar precisa de chanfro em D: sem ele o torque dependeria só do aperto do parafuso",
    };
  }
  if (motor.chanfro > motor.diametro / 2) {
    return { ok: false, motivo: "o chanfro em D do eixo do motor não pode passar da metade do diâmetro" };
  }
  if (motor.engate < ENGATE_MINIMO || motor.engate > ENGATE_MAXIMO) {
    return { ok: false, motivo: "o engate do eixo do motor no acoplamento deve ficar entre 8 e 40 mm" };
  }
  const furo_motor = motor.diametro + FOLGA_DO_FURO;
  const furo_vareta = campos.eixo + FOLGA_DO_FURO;
  const trava = raiosDaTrava(Math.max(furo_motor, furo_vareta));
  const engate_vareta = Math.max(10, 2 * campos.eixo);
  // O furo do motor fecha em cone de 45° (altura = raio): teto que imprime sem suporte.
  const z_vareta = motor.engate + furo_motor / 2 + SEPTO_DO_ACOPLAMENTO;
  const comprimento = z_vareta + engate_vareta;
  const cisalhamento = cisalhamentoDeTorcao(TORQUE_DE_PROJETO, 2 * trava.externo, 2 * trava.fora);
  return {
    ok: true,
    medidas: {
      externo: 2 * trava.externo,
      comprimento,
      furo_motor,
      face_do_chanfro: motor.diametro / 2 - motor.chanfro + FOLGA_DO_FURO / 2,
      engate_motor: motor.engate,
      furo_vareta,
      engate_vareta,
      z_vareta,
      z_parafuso_motor: motor.engate / 2,
      z_parafuso_vareta: comprimento - engate_vareta / 2,
      porca_dentro: trava.dentro,
      porca_fora: trava.fora,
      cisalhamento,
      margem: CISALHAMENTO_ADMISSIVEL / cisalhamento,
    },
  };
}

/**
 * Primitiva local: furo vertical de `z0` a `z1` que fecha em cone de 45°
 * (ponta em `z1 + diametro / 2`). Mesmo polígono do `torneado`, com a ponta no
 * eixo, que o `torneado` não aceita (diâmetro zero).
 */
function furoComTetoEmCone(m: ManifoldToplevel, e: Escopo, diametro: number, z0: number, z1: number): Manifold {
  const r = diametro / 2;
  return e.guardar(
    m.Manifold.revolve(
      [
        [
          [0, z0],
          [r, z0],
          [r, z1],
          [0, z1 + r],
        ],
      ],
      SEGMENTOS,
    ),
  );
}

/**
 * Trava em +X na altura `z`: furo do parafuso, do centro até fora, e rasgo da
 * porca de `z0` a `z1` (um dos dois passa da peça, para o rasgo abrir na face).
 * Com `emY`, a mesma trava girada para +Y.
 */
function cortesDaTrava(
  m: ManifoldToplevel,
  e: Escopo,
  dentro: number,
  fora: number,
  externo: number,
  z: number,
  z0: number,
  z1: number,
  emY = false,
): Manifold[] {
  const meia = RASGO_DA_PORCA_LARGURA / 2;
  return emY
    ? [
        cilindro(m, e, FURO_DO_PARAFUSO, [0, 0, z], [0, externo + 1, z]),
        caixa(m, e, -meia, meia, dentro, fora, z0, z1),
      ]
    : [
        cilindro(m, e, FURO_DO_PARAFUSO, [0, 0, z], [externo + 1, 0, z]),
        caixa(m, e, dentro, fora, -meia, meia, z0, z1),
      ];
}

/**
 * Acoplamento do eixo de inclinação: luva rígida, peça única.
 *
 * Como sai daqui, já em pé para imprimir, sem suporte: eixo em Z. De z = 0
 * sobe o furo em D do eixo do motor, com a face plana do lado +X e teto em
 * cone; depois um septo cheio, onde os dois eixos param; do topo desce o furo
 * da vareta. Um parafuso M4 em +X aperta o chanfro do motor; dois, em +X e +Y,
 * apertam a vareta. Cada porca entra por um rasgo aberto na face da ponta: o
 * de baixo abre na mesa e o teto dele é uma ponte de 7,4 mm.
 *
 * Lança se as medidas não permitem a peça (ver `medidasDoAcoplamento`). O
 * chamador é dono do sólido devolvido e deve chamar `delete()`.
 */
export function acoplamentoDeInclinacao(
  m: ManifoldToplevel,
  campos: CamposDoAcoplamento,
  motor: EixoDoMotor = EIXO_DO_MOTOR_PROVISORIO,
): Manifold {
  const resultado = medidasDoAcoplamento(campos, motor);
  if (!resultado.ok) throw new Error(`acoplamento de inclinação: ${resultado.motivo}`);
  const md = resultado.medidas;
  const raio = md.externo / 2;
  const L = md.comprimento;
  return construir((e) => {
    const corpo = cilindro(m, e, md.externo, [0, 0, 0], [0, 0, L]);
    // Furo em D: o redondo com teto em cone, menos o que fica além da face plana.
    const redondo = furoComTetoEmCone(m, e, md.furo_motor, -1, md.engate_motor);
    const rm = md.furo_motor / 2;
    const alem = caixa(m, e, md.face_do_chanfro, rm + 1, -rm - 1, rm + 1, -2, md.engate_motor);
    const emD = e.guardar(redondo.subtract(alem));
    return cortar(e, corpo, [
      emD,
      cilindro(m, e, md.furo_vareta, [0, 0, md.z_vareta], [0, 0, L + 1]),
      ...cortesDaTrava(m, e, md.porca_dentro, md.porca_fora, raio, md.z_parafuso_motor, -1, md.z_parafuso_motor + RASGO_DA_PORCA_FUNDO),
      ...cortesDaTrava(m, e, md.porca_dentro, md.porca_fora, raio, md.z_parafuso_vareta, md.z_parafuso_vareta - RASGO_DA_PORCA_FUNDO, L + 1),
      ...cortesDaTrava(m, e, md.porca_dentro, md.porca_fora, raio, md.z_parafuso_vareta, md.z_parafuso_vareta - RASGO_DA_PORCA_FUNDO, L + 1, true),
    ]);
  });
}

/** Quanto o ressalto do came sobe acima do círculo de base, mm: curso radial de acionamento. */
export const CURSO_DO_CAME = 3;
/** Largura da pista do came (onde o rolete da microchave corre), mm. */
export const PISTA_DO_CAME = 6;
/** Altura do cubo acima da pista, onde ficam o parafuso e a porca, mm. */
export const CUBO_DO_CAME = 8;
/** Ângulo do meio do ressalto, graus, a partir do parafuso de trava (+X), anti-horário visto de cima. */
export const ANGULO_DO_RESSALTO = 180;
/** Arco do topo do ressalto, graus: a chave continua acionada se o motor passar um pouco do ponto. */
export const TOPO_DO_RESSALTO = 30;
/** Arco de cada rampa do ressalto, graus. */
export const RAMPA_DO_RESSALTO = 30;
/** Arco livre mínimo entre o fim do giro e a volta do ressalto pelo outro lado, graus. */
export const MARGEM_DO_GIRO = 20;
/** Maior giro do eixo que o came aceita, graus. */
export const GIRO_MAXIMO_DO_CAME = 360 - TOPO_DO_RESSALTO - 2 * RAMPA_DO_RESSALTO - MARGEM_DO_GIRO;
/** Cames por persiana: um para a chave de "aberta", outro para a de "fechada". */
export const CAMES_POR_PERSIANA = 2;

/** Campos de `g` que o came usa, com os nomes do gerar.py. */
export type CamposDoCame = Pick<Geometria, "eixo" | "r_cord" | "fech" | "tamb_nucleo">;

export function camposDoCame(g: CamposDoCame): CamposDoCame {
  return { eixo: g.eixo, r_cord: g.r_cord, fech: g.fech, tamb_nucleo: g.tamb_nucleo };
}

/**
 * Giro do eixo dos tambores de aberta a fechada, graus. A mesma conta do
 * `dimensionarMotorizacao` (D64): curso do cordão sobre o raio do tambor.
 */
export function giroDoEixo(campos: Pick<Geometria, "r_cord" | "fech" | "tamb_nucleo">): number {
  exigirPositivos("came dos fins de curso", campos, ["r_cord", "fech", "tamb_nucleo"]);
  return (((campos.r_cord * Math.sin(campos.fech)) / (campos.tamb_nucleo / 2)) * 180) / Math.PI;
}

/** O que o desenho do suporte das microchaves precisa saber do came. Ângulos em graus, medidas em mm. */
export interface MedidasDoCame {
  /** Diâmetro do furo da vareta. */
  furo: number;
  /** Raio do círculo de base: rolete aqui, chave solta. Também é o raio do cubo. */
  raio_base: number;
  /** Raio do topo do ressalto: rolete aqui, chave acionada. */
  raio_ressalto: number;
  /** `raio_ressalto - raio_base`. */
  curso_radial: number;
  /** A pista vai de z = 0 a esta altura. */
  largura_pista: number;
  /** Altura total: pista mais cubo. É o passo entre as pistas de dois cames empilhados no mesmo sentido. */
  altura: number;
  /** Altura do parafuso de trava (em +X, ângulo 0). */
  z_parafuso: number;
  /** Raios das faces de dentro e de fora do rasgo da porca. */
  porca_dentro: number;
  porca_fora: number;
  /** Meio do ressalto, a partir do parafuso. */
  angulo_ressalto: number;
  /** Arco do topo e de cada rampa. */
  arco_topo: number;
  arco_rampa: number;
  /** Giro do eixo de aberta a fechada nesta configuração. */
  giro: number;
  /** Arco de base que sobra depois do giro, antes de o ressalto voltar pelo outro lado. */
  arco_livre: number;
}

export type ResultadoDoCame = { ok: true; medidas: MedidasDoCame } | { ok: false; motivo: string };

/**
 * Medidas do came, ou o motivo de não dar para fazê-lo. Lança se algum campo
 * não for número finito e positivo.
 *
 * Dois cames iguais, um por microchave, cada um com o seu parafuso: o ponto de
 * parada se regula soltando o parafuso e girando o came na vareta. As duas
 * chaves ficam fixas, lado a lado, na mesma posição angular; o suporte delas
 * não depende do giro da configuração nem precisa de furo oblongo.
 */
export function medidasDoCame(campos: CamposDoCame): ResultadoDoCame {
  exigirPositivos("came dos fins de curso", campos, ["eixo", "r_cord", "fech", "tamb_nucleo"]);
  const giro = giroDoEixo(campos);
  if (giro > GIRO_MAXIMO_DO_CAME) {
    return {
      ok: false,
      motivo: "o eixo de inclinação gira demais de aberta a fechada para um came de fim de curso de uma volta",
    };
  }
  const furo = campos.eixo + FOLGA_DO_FURO;
  const trava = raiosDaTrava(furo);
  return {
    ok: true,
    medidas: {
      furo,
      raio_base: trava.externo,
      raio_ressalto: trava.externo + CURSO_DO_CAME,
      curso_radial: CURSO_DO_CAME,
      largura_pista: PISTA_DO_CAME,
      altura: PISTA_DO_CAME + CUBO_DO_CAME,
      z_parafuso: PISTA_DO_CAME + CUBO_DO_CAME / 2,
      porca_dentro: trava.dentro,
      porca_fora: trava.fora,
      angulo_ressalto: ANGULO_DO_RESSALTO,
      arco_topo: TOPO_DO_RESSALTO,
      arco_rampa: RAMPA_DO_RESSALTO,
      giro,
      arco_livre: 360 - giro - TOPO_DO_RESSALTO - 2 * RAMPA_DO_RESSALTO,
    },
  };
}

/** Raio da pista do came no ângulo `graus` (a partir do parafuso, anti-horário), mm. */
export function raioDoCame(md: Pick<MedidasDoCame, "raio_base" | "curso_radial">, graus: number): number {
  const volta = ((graus % 360) + 360) % 360;
  const afastado = Math.abs(volta - ANGULO_DO_RESSALTO);
  const subida = (TOPO_DO_RESSALTO / 2 + RAMPA_DO_RESSALTO - afastado) / RAMPA_DO_RESSALTO;
  return md.raio_base + md.curso_radial * Math.min(1, Math.max(0, subida));
}

/**
 * Contorno da pista: um ponto a cada 360/48 graus, os mesmos ângulos dos
 * vértices do cubo. As quebras do ressalto caem em vértices (os arcos são
 * múltiplos de 7,5°).
 */
export function contornoDoCame(md: Pick<MedidasDoCame, "raio_base" | "curso_radial">): Ponto2[] {
  const pts: Ponto2[] = [];
  for (let i = 0; i < SEGMENTOS; i++) {
    const graus = (360 * i) / SEGMENTOS;
    const angulo = (2 * Math.PI * i) / SEGMENTOS;
    const r = raioDoCame(md, graus);
    pts.push([r * Math.cos(angulo), r * Math.sin(angulo)]);
  }
  return pts;
}

/**
 * Came dos fins de curso da inclinação. Imprimir `CAMES_POR_PERSIANA`.
 *
 * Como sai daqui, deitado para imprimir, sem suporte: eixo em Z. De z = 0 a
 * `PISTA_DO_CAME` a pista, com o ressalto do lado -X; acima dela o cubo
 * redondo, com o parafuso M4 em +X e o rasgo da porca aberto no topo. O
 * ressalto fica do lado oposto ao parafuso: com a chave acionada, a chave do
 * parafuso continua alcançável.
 *
 * Lança se a configuração não permite a peça (ver `medidasDoCame`). O chamador
 * é dono do sólido devolvido e deve chamar `delete()`.
 */
export function cameDosFinsDeCurso(m: ManifoldToplevel, campos: CamposDoCame): Manifold {
  const resultado = medidasDoCame(campos);
  if (!resultado.ok) throw new Error(`came dos fins de curso: ${resultado.motivo}`);
  const md = resultado.medidas;
  return construir((e) => {
    const cubo = cilindro(m, e, 2 * md.raio_base, [0, 0, 0], [0, 0, md.altura]);
    const corpo = unir(e, cubo, prisma(m, e, contornoDoCame(md), 0, md.largura_pista));
    return cortar(e, corpo, [
      cilindro(m, e, md.furo, [0, 0, -1], [0, 0, md.altura + 1]),
      ...cortesDaTrava(m, e, md.porca_dentro, md.porca_fora, md.raio_base, md.z_parafuso, md.z_parafuso - RASGO_DA_PORCA_FUNDO, md.altura + 1),
    ]);
  });
}
