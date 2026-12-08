/**
 * Dimensionamento da motorização: quanto torque e quanto tempo os dois
 * motores (recolher e inclinar) precisam. Contas puras sobre a geometria
 * calculada; estimativas para escolher motor, sem medida de bancada. Ver D64.
 */
import type { Config } from "../nucleo/config";
import type { Geometria } from "../nucleo/calcular";

/** Aceleração da gravidade padrão, m/s² (converte kgf em N). */
export const GRAVIDADE = 9.80665;

/** Margem de torque a partir da qual o motor é dado como folgado. Escolha de projeto (D64). */
export const MARGEM_FOLGADA = 1.5;

/** Centro de massa da lâmina suposto fora do eixo de giro, em fração da largura da tira. */
export const DESEQUILIBRIO_DA_LAMINA = 0.1;

/** Acréscimo por atrito na inclinação (cordões nos olhais, pinos nas guias). */
export const ATRITO_DA_INCLINACAO = 1.5;

export type EstadoDoMotor = "insuficiente" | "justo" | "folgado";

/** Só o que a conta usa de `g`: deixa o teste montar casos à mão. */
export type GeometriaDaMotorizacao = Pick<
  Geometria,
  | "H"
  | "obstrucao"
  | "forca_puxar"
  | "n_lam"
  | "massa_lamina"
  | "c"
  | "r_cord"
  | "fech"
  | "tamb_nucleo"
>;

export interface Enrolamento {
  /** Voltas do carretel para enrolar o curso todo. */
  voltas: number;
  /** Camadas de cordão usadas, contando a última incompleta. */
  camadas: number;
  /** Voltas que cabem lado a lado em uma camada. */
  voltas_por_camada: number;
  /** Raio até o centro do cordão na última camada, mm. */
  raio_final: number;
  /** Diâmetro por fora do cordão enrolado, mm: a aba do carretel tem de passar disso. */
  diametro_cheio: number;
}

export interface MotorDimensionado {
  /** Torque de pico no eixo, N·m. */
  torque_necessario: number;
  /** Torque nominal informado / torque necessário. */
  margem: number;
  estado: EstadoDoMotor;
  /** Tempo do curso inteiro na rotação informada, s. */
  tempo: number;
}

export interface Motorizacao {
  elevacao: MotorDimensionado & {
    /** Força nos cordões juntos, N. */
    forca: number;
    /** Cordão único enrolado no carretel, mm (D68). */
    curso: number;
    enrolamento: Enrolamento;
  };
  inclinacao: MotorDimensionado & {
    /** Giro do eixo dos tambores de aberta a fechada, graus. */
    giro: number;
  };
}

/**
 * Enrola `curso` mm de cordão de diâmetro `cordao` numa canaleta de largura
 * `canaleta` sobre um núcleo de diâmetro `nucleo`. Camadas empilhadas retas,
 * uma sobre a outra: o cordão real assenta nos vãos e o raio fica um pouco
 * menor, então a conta erra para o lado de pedir mais torque.
 */
export function enrolar(curso: number, nucleo: number, canaleta: number, cordao: number): Enrolamento {
  for (const [nome, valor] of Object.entries({ curso, nucleo, canaleta, cordao })) {
    if (!Number.isFinite(valor) || valor <= 0) {
      throw new RangeError(`enrolar: ${nome} deve ser um número positivo`);
    }
  }
  const voltas_por_camada = Math.max(1, Math.floor(canaleta / cordao));
  let falta = curso;
  let voltas = 0;
  let camada = 0;
  for (;;) {
    const raio = nucleo / 2 + cordao / 2 + camada * cordao;
    const porVolta = 2 * Math.PI * raio;
    const cheia = voltas_por_camada * porVolta;
    // Tolerância de arredondamento: camada cheia por um fio não abre outra.
    if (falta <= cheia * (1 + 1e-12)) {
      voltas += Math.min(falta / porVolta, voltas_por_camada);
      return {
        voltas,
        camadas: camada + 1,
        voltas_por_camada,
        raio_final: raio,
        diametro_cheio: 2 * raio + cordao,
      };
    }
    falta -= cheia;
    voltas += voltas_por_camada;
    camada += 1;
  }
}

function estadoDe(margem: number): EstadoDoMotor {
  if (margem < 1) return "insuficiente";
  return margem < MARGEM_FOLGADA ? "justo" : "folgado";
}

function dimensionar(torque_necessario: number, nominal: number, voltas: number, rpm: number): MotorDimensionado {
  const margem = nominal / torque_necessario;
  return { torque_necessario, margem, estado: estadoDe(margem), tempo: (voltas / rpm) * 60 };
}

/** Torque, margem e tempo dos dois motores para a geometria e os motores informados. */
export function dimensionarMotorizacao(g: GeometriaDaMotorizacao, motor: Config["motor"]): Motorizacao {
  // Recolher: o pico de carga (pilha inteira) coincide com o carretel cheio.
  const forca = g.forca_puxar * GRAVIDADE;
  const curso = g.H - g.obstrucao;
  // Cordão único, da argola dos cordões de elevação ao carretel (D68).
  const enrolamento = enrolar(
    curso,
    motor.carretel_diametro,
    motor.carretel_canaleta,
    motor.cordao_diametro,
  );
  const torqueDeElevacao = (forca * enrolamento.raio_final) / 1000;

  // Inclinar: desequilíbrio suposto das lâminas, levado ao eixo pelos tambores.
  const raioDoTambor = g.tamb_nucleo / 2;
  const momentoNasLaminas =
    (g.n_lam * g.massa_lamina * GRAVIDADE * DESEQUILIBRIO_DA_LAMINA * g.c) / 1000;
  const torqueDeInclinacao = (momentoNasLaminas * raioDoTambor * ATRITO_DA_INCLINACAO) / g.r_cord;
  const giro = (g.r_cord * Math.sin(g.fech)) / raioDoTambor;

  return {
    elevacao: {
      forca,
      curso,
      enrolamento,
      ...dimensionar(torqueDeElevacao, motor.elevacao_torque_nm, enrolamento.voltas, motor.elevacao_rpm),
    },
    inclinacao: {
      giro: (giro * 180) / Math.PI,
      ...dimensionar(
        torqueDeInclinacao,
        motor.inclinacao_torque_nm,
        giro / (2 * Math.PI),
        motor.inclinacao_rpm,
      ),
    },
  };
}
