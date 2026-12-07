/**
 * Animação das lâminas, sem DOM: a pose em função de um parâmetro `t` de 0 a 1
 * e o passo de `t` no tempo. Mesma linha do tempo do `montagem.blend`
 * (quadros 1, 41 e 161) e mesma lei de `altura()` do gerar.py. Ver D39.
 */
import type { Geometria } from "../nucleo/calcular";
import type { Pose } from "./montagem";

export type NomeDaPose = "fechada" | "aberta" | "recolhida";

/** Quadros do `montagem.blend` em que a persiana está em cada pose. */
export const QUADROS: Readonly<Record<NomeDaPose, number>> = {
  fechada: 1,
  aberta: 41,
  recolhida: 161,
};

/** Valor de `t` em um quadro do `montagem.blend` (pode ser fracionário). */
export function tDoQuadro(quadro: number): number {
  return (quadro - QUADROS.fechada) / (QUADROS.recolhida - QUADROS.fechada);
}

/** Valor de `t` de cada pose com nome: 0, 0,25 e 1. */
export const T_DA_POSE: Readonly<Record<NomeDaPose, number>> = {
  fechada: tDoQuadro(QUADROS.fechada),
  aberta: tDoQuadro(QUADROS.aberta),
  recolhida: tDoQuadro(QUADROS.recolhida),
};

/** Tempo para `t` ir de 0 a 1: abrir leva um quarto disso, recolher três quartos. */
export const DURACAO_TOTAL_MS = 4000;

/** Maior passo de tempo aceito por quadro: aba que volta do segundo plano não dá salto. */
export const PASSO_MAXIMO_MS = 100;

/** Prende `t` em 0 a 1; valor inválido vira 0 (fechada). */
export function limitarT(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return Math.min(1, Math.max(0, t));
}

/**
 * Pose das lâminas em `t`: de 0 a 0,25 giram de fechadas a abertas; de 0,25 a
 * 1 a lâmina de baixo sobe até a persiana ficar recolhida.
 */
export function poseEm(g: Geometria, t: number): Pose {
  const u = limitarT(t);
  const aberta = T_DA_POSE.aberta;
  if (u <= aberta) {
    return { angulo: g.fech * (1 - u / aberta), subida: 0 };
  }
  return { angulo: 0, subida: (g.subida * (u - aberta)) / (1 - aberta) };
}

/**
 * Novo `t` depois de `dtMs` milissegundos, indo de `atual` para `alvo` em
 * velocidade constante, sem passar do alvo. Tempo negativo ou inválido não move.
 */
export function avancar(atual: number, alvo: number, dtMs: number): number {
  const de = limitarT(atual);
  const para = limitarT(alvo);
  if (!Number.isFinite(dtMs) || dtMs <= 0) return de;
  const passo = Math.min(dtMs, PASSO_MAXIMO_MS) / DURACAO_TOTAL_MS;
  if (Math.abs(para - de) <= passo) return para;
  return de + Math.sign(para - de) * passo;
}

/** Pose com nome em que `t` está, se estiver exatamente em uma. */
export function poseComNome(t: number): NomeDaPose | undefined {
  const u = limitarT(t);
  return (Object.keys(T_DA_POSE) as NomeDaPose[]).find((nome) => T_DA_POSE[nome] === u);
}

/** Texto do estado para leitor de tela e para a dica do cursor. */
export function textoDaPose(t: number): string {
  const u = limitarT(t);
  const nome = poseComNome(u);
  if (nome === "fechada") return "Fechada";
  if (nome === "aberta") return "Aberta";
  if (nome === "recolhida") return "Recolhida";
  const aberta = T_DA_POSE.aberta;
  if (u < aberta) return `Inclinada, ${Math.round((1 - u / aberta) * 100)}% fechada`;
  return `Aberta, ${Math.round(((u - aberta) / (1 - aberta)) * 100)}% recolhida`;
}
