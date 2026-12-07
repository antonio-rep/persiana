import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { Geometria } from "../nucleo/calcular";
import type { Config } from "../nucleo/config";
import { calcoDeDilatacao } from "./calco-dilatacao";
import { cunho } from "./cunho";
import { gabaritoDeCorte } from "./gabarito-corte";
import { gabaritoDePasso } from "./gabarito-passo";
import { batenteDePonta, bercoDoPassador } from "./gabarito-posicao";
import {
  camposDaGuiaDasAbas,
  camposDaGuiaDoFundo,
  camposDoBatente,
  camposDoBerco,
  camposDoCalco,
  camposDoGabaritoDeCorte,
  camposDoGabaritoDePasso,
} from "./gabaritos";
import { guiaDoFuroDasAbas, guiaDoFuroDoFundo } from "./guia-furacao";
import { malhaParaImprimir } from "./malha";
import type { MalhaIndexada } from "./malha";
import { camposDoPassador, passador } from "./passador";
import { medidasDaPonteira, ponteira } from "./ponteira";
import { pecaPedida } from "./protocolo";
import type { NomePeca, PecaPedida } from "./protocolo";
import { camposDaRoldana, roldana } from "./roldana";
import { camposDaSapata, sapata } from "./sapata";
import { camposDoSuporte, suporteGuia, testeDoSuporte } from "./suporte-guia";
import { segmentosDaTravessa } from "./segmentos";
import { camposDoTambor, tambor } from "./tambor";
import { camposDaTravessa, emendaDaTravessa, travessa } from "./travessa";

export interface PecaGerada extends MalhaIndexada {
  /** mm³ */
  volume: number;
}

/** Sólido de uma peça como a função dela o constrói; quem chama libera. */
function construirPeca(
  m: ManifoldToplevel,
  pedida: PecaPedida,
  g: Geometria,
  gabaritos: Config["gabaritos"] | undefined,
): Manifold {
  switch (pedida.peca) {
    case "gabarito_corte":
      // Medida só da aplicação: não está em `g` (D50).
      if (gabaritos === undefined) {
        throw new Error("gabarito de corte: falta a seção gabaritos da configuração");
      }
      return gabaritoDeCorte(m, camposDoGabaritoDeCorte(g, gabaritos));
    case "gabarito_passo":
      return gabaritoDePasso(m, camposDoGabaritoDePasso(g));
    case "gabarito_batente":
      return batenteDePonta(m, camposDoBatente(g));
    case "gabarito_berco":
      return bercoDoPassador(m, camposDoBerco(g));
    case "guia_furo_fundo":
      return guiaDoFuroDoFundo(m, camposDaGuiaDoFundo(g));
    case "guia_furo_aba":
      return guiaDoFuroDasAbas(m, camposDaGuiaDasAbas(g));
    case "calco_dilatacao":
      return calcoDeDilatacao(m, camposDoCalco(g));
    case "travessa": {
      // O número vem de fora: só vale o de um grupo que esta configuração tem.
      const grupo = segmentosDaTravessa(g).grupos.find((x) => x.segmento === pedida.segmento);
      if (grupo === undefined) {
        throw new Error(`a configuração não tem o segmento de travessa ${pedida.segmento}`);
      }
      return travessa(
        m,
        camposDaTravessa(g),
        g.Ltseg,
        grupo.pontaEsq,
        grupo.pontaDir,
        grupo.estacoes,
      );
    }
    case "emenda_travessa":
      // O `construir(g)` do gerar.py só faz a emenda com mais de um segmento.
      if (!(g.nt > 1)) throw new Error("travessa de um segmento só: não há emenda");
      return emendaDaTravessa(m, g, g.luva_comp);
    case "ponteira":
      return ponteira(m, medidasDaPonteira(g));
    case "passador":
      return passador(m, camposDoPassador(g));
    case "tambor":
      return tambor(m, camposDoTambor(g));
    case "roldana":
      return roldana(m, camposDaRoldana(g));
    case "sapata":
      return sapata(m, camposDaSapata(g));
    case "cunho":
      return cunho(m);
    case "suporte_guia":
      return suporteGuia(m, camposDoSuporte(g));
    case "teste_suporte":
      return testeDoSuporte(m, camposDoSuporte(g));
  }
}

/**
 * Desloca o sólido para a posição de impressão: centrado em XY e apoiado em
 * Z = 0, como o `gravar_stl` do gerar.py.
 *
 * Fica dono do sólido recebido: devolve o próprio (se já estava no lugar) ou
 * um novo, liberando o recebido. Quem chama libera o devolvido.
 */
export function emPosicaoDeImpressao(solido: Manifold): Manifold {
  let desloc: [number, number, number];
  try {
    const { min, max } = solido.boundingBox();
    desloc = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]];
    if (!desloc.every(Number.isFinite)) {
      throw new Error("peça vazia: sem caixa envolvente");
    }
  } catch (erro) {
    solido.delete();
    throw erro;
  }
  if (desloc.every((d) => d === 0)) return solido;
  try {
    return solido.translate(desloc);
  } finally {
    solido.delete();
  }
}

/**
 * Sólido de uma peça na posição de impressão (centrado em XY, apoiado em
 * Z = 0). `segmento` só na travessa, e nela obrigatório; `gabaritos` (a seção
 * da configuração validada) só é usado pelos gabaritos, e neles obrigatório.
 * Quem chama libera com `delete()`.
 */
export function solidoDaPeca(
  m: ManifoldToplevel,
  peca: NomePeca,
  g: Geometria,
  segmento?: number,
  gabaritos?: Config["gabaritos"],
): Manifold {
  return emPosicaoDeImpressao(construirPeca(m, pecaPedida(peca, segmento), g, gabaritos));
}

/**
 * Gera uma peça a partir da geometria calculada e devolve a malha já fora do
 * WASM, limpa e conferida (fechada); o sólido é liberado aqui.
 */
export function gerarPeca(
  m: ManifoldToplevel,
  peca: NomePeca,
  g: Geometria,
  segmento?: number,
  gabaritos?: Config["gabaritos"],
): PecaGerada {
  const solido = solidoDaPeca(m, peca, g, segmento, gabaritos);
  try {
    return { ...malhaParaImprimir(solido), volume: solido.volume() };
  } finally {
    solido.delete();
  }
}
