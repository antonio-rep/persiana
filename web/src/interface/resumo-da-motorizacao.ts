/**
 * Grupo "Motorização" do resumo: os números do dimensionamento (D64) em
 * texto. Sem DOM. Não entra na lista de erros e avisos: é opcional.
 */
import type { EstadoDoMotor, Motorizacao } from "../motorizacao/dimensionamento";
import { MARGEM_FOLGADA } from "../motorizacao/dimensionamento";
import type { Config } from "../nucleo/config";
import { contar, numero, numeroCurto } from "./numeros";
import type { GrupoDoResumo, ItemDoResumo } from "./resumo";

function textoDoEstado(estado: EstadoDoMotor, margem: number): string {
  const vezes = `${numero(margem, 1)} × o necessário`;
  switch (estado) {
    case "insuficiente":
      return `não serve: tem ${vezes}`;
    case "justo":
      return `justo: tem ${vezes}; procure ${numero(MARGEM_FOLGADA, 1)} ou mais`;
    case "folgado":
      return `folgado: tem ${vezes}`;
  }
}

/** Segundos em texto: "45 s" ou "1 min 32 s". */
export function textoDoTempo(segundos: number): string {
  const s = Math.round(segundos);
  if (s < 60) return `${s} s`;
  return `${Math.floor(s / 60)} min ${s % 60} s`;
}

export function resumoDaMotorizacao(m: Motorizacao, motor: Config["motor"]): GrupoDoResumo {
  const n = numero;
  const item = (id: string, rotulo: string, valor: string): ItemDoResumo => ({ id, rotulo, valor });
  const e = m.elevacao;
  const i = m.inclinacao;
  return {
    id: "motorizacao",
    titulo: "Motorização (opcional)",
    itens: [
      item(
        "motor_estimativa",
        "Antes de comprar motor",
        "números estimados, sem ensaio: meça no protótipo a puxada de recolher com balança de mão " +
          "e o torque no eixo de inclinação",
      ),
      item(
        "motor_carretel",
        "Carretel de elevação",
        `${n(e.curso, 0)} mm de cordão por canaleta em ${n(e.enrolamento.voltas, 1)} voltas e ` +
          `${contar(e.enrolamento.camadas, "camada", "camadas")}; cheio, ` +
          `${n(e.enrolamento.diametro_cheio, 0)} mm de diâmetro`,
      ),
      item(
        "motor_elevacao",
        "Motor de recolher",
        `precisa de ${n(e.torque_necessario, 2)} N·m no fim da subida (${n(e.forca, 0)} N nos cordões); ` +
          `com ${n(motor.elevacao_torque_nm, 2)} N·m, ${textoDoEstado(e.estado, e.margem)}`,
      ),
      item(
        "motor_tempo_elevacao",
        "Tempo para recolher",
        `${textoDoTempo(e.tempo)} a ${numeroCurto(motor.elevacao_rpm)} rpm`,
      ),
      item(
        "motor_inclinacao",
        "Motor de inclinar",
        `precisa de cerca de ${n(i.torque_necessario, 2)} N·m no eixo dos tambores; ` +
          `com ${n(motor.inclinacao_torque_nm, 2)} N·m, ${textoDoEstado(i.estado, i.margem)}`,
      ),
      item(
        "motor_tempo_inclinacao",
        "Tempo para fechar as lâminas",
        `${textoDoTempo(i.tempo)} a ${numeroCurto(motor.inclinacao_rpm)} rpm (giro de ${n(i.giro, 0)}° no eixo)`,
      ),
    ],
  };
}
