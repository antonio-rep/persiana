import type { GAltura } from "./altura";
import type { GBase } from "./base";
import { ErroDeCalculo } from "./erros";
import type { GLargura } from "./largura";
import { divisaoInteira } from "./python";
import type { GTravessa } from "./travessa";

/**
 * Parte 4a do `calcular()` do gerar.py (linhas 365 a 377): cortina recolhida
 * e compra e corte do forro.
 */
export interface GCompra {
  /** quanto a lâmina inferior sobe ao recolher */
  subida: number;
  /** altura da pilha de lâminas recolhidas */
  pilha: number;
  /** quanto do vão a cortina recolhida ainda tapa */
  obstrucao: number;
  /** lâminas por régua no comprimento (3 mm de serra por corte) */
  pedacos: number;
  /** tiras por régua na largura */
  tiras: number;
  reguas: number;
  caixas: number;
  custo_forro: number;
}

export function calcularCompra(g: GBase & GTravessa & GLargura & GAltura): GCompra {
  // Cortina recolhida: lâmina inferior no alto, as demais empilhadas sobre ela.
  const subida = g.n * (g.passo - g.passo_pilha);
  const pilha = (g.n + 1) * g.passo_pilha;
  const obstrucao = g.H - (g.z0 + subida - g.tp / 2 - g.lastro_esp);

  const pedacos = Math.trunc(divisaoInteira(g.regua_comp, g.Lf + 3));
  const tiras = Math.trunc(divisaoInteira(g.regua_larg, g.c));
  if (pedacos < 1 || tiras < 1) {
    throw new ErroDeCalculo(
      "regua_menor_que_lamina",
      "A régua de forro é menor que a lâmina; confira lamina.regua_* e lamina.largura.",
    );
  }
  const reguas = Math.ceil(g.n_lam / (pedacos * tiras));
  const caixas = Math.ceil(reguas / g.reguas_caixa);
  const custo_forro = caixas * g.preco_caixa;

  return { subida, pilha, obstrucao, pedacos, tiras, reguas, caixas, custo_forro };
}
