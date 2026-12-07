// Só para testes: compara um sólido do Manifold com o STL que o gerar.py gravou.
import type { Manifold } from "manifold-3d";
import {
  emTriangulos,
  extrairMalha,
  limparMalha,
  malhaFechada,
  malhaValida,
} from "../src/geometria/malha";
import {
  areaDaMalha,
  arestasAbertas,
  caixaDaMalha,
  volumeDaMalha,
} from "../src/geometria/stl-leitura";
import type { MalhaStl } from "../src/geometria/stl-leitura";
import { calcular } from "../src/nucleo/calcular";
import type { Geometria } from "../src/nucleo/calcular";
import { validarConfig } from "../src/nucleo/validacao";
import { lerConfigDeReferencia } from "./referencia";

/** Config de referência e a pasta de `saida/` que o gerar.py produziu com ela. */
export const JANELAS_DE_REFERENCIA = [
  ["config.json", "janela_exemplo"],
  ["config_janela_233x144.json", "janela_233x144"],
] as const;

export type ConfigDeReferencia = (typeof JANELAS_DE_REFERENCIA)[number][0];

/** `g` de `calcular()` sobre uma config de referência, lida como entrada externa. */
export function geometriaDeReferencia(arquivo: ConfigDeReferencia): Geometria {
  const validada = validarConfig(lerConfigDeReferencia(arquivo));
  if (!validada.ok) throw new Error(`config de referência inválida: ${arquivo}`);
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}: ${arquivo}`);
  return r.g;
}

export interface Diferenca {
  /** Falhas de estrutura da malha gerada; vazio = malha íntegra e fechada. */
  defeitos: string[];
  /** Arestas abertas do STL de referência (0 = fechado). */
  abertasNaReferencia: number;
  /** |volume gerado - volume do STL|, mm³, pela malha em float32. */
  volume: number;
  /** O mesmo, com o volume que o Manifold calcula em precisão dupla. */
  volumeDoSolido: number;
  /** |área gerada - área do STL|, mm². */
  area: number;
  /** Maior diferença entre cantos das caixas envolventes, mm. */
  caixa: number;
  volumeDaReferencia: number;
  areaDaReferencia: number;
}

/**
 * Mede a distância entre o sólido gerado e o STL de referência. O sólido tem
 * de estar na posição de impressão (centrado em XY, apoiado em Z = 0), que é
 * como o `gravar_stl` do gerar.py grava.
 */
export function compararComStl(solido: Manifold, referencia: MalhaStl): Diferenca {
  // A mesma malha que a aplicação entrega: soldada e sem abas de área zero.
  const malha = limparMalha(extrairMalha(solido));
  const defeitos: string[] = [];
  if (!malhaValida(malha)) {
    defeitos.push("malha com índice ou coordenada inválida");
    return {
      defeitos,
      abertasNaReferencia: arestasAbertas(referencia.posicoes),
      volume: Infinity,
      volumeDoSolido: Infinity,
      area: Infinity,
      caixa: Infinity,
      volumeDaReferencia: volumeDaMalha(referencia.posicoes),
      areaDaReferencia: areaDaMalha(referencia.posicoes),
    };
  }
  const tri = emTriangulos(malha);
  if (tri.length === 0) defeitos.push("malha vazia");
  const abertas = arestasAbertas(tri);
  if (abertas !== 0) defeitos.push(`${abertas} arestas abertas`);
  if (!malhaFechada(malha)) defeitos.push("malha não fechada ou mal orientada");

  const volumeDaReferencia = volumeDaMalha(referencia.posicoes);
  const areaDaReferencia = areaDaMalha(referencia.posicoes);
  let caixa = Infinity;
  if (tri.length > 0) {
    const c = caixaDaMalha(malha.posicoes);
    const cRef = caixaDaMalha(referencia.posicoes);
    caixa = 0;
    for (let eixo = 0; eixo < 3; eixo++) {
      caixa = Math.max(
        caixa,
        Math.abs(c.min[eixo]! - cRef.min[eixo]!),
        Math.abs(c.max[eixo]! - cRef.max[eixo]!),
      );
    }
  }
  return {
    defeitos,
    abertasNaReferencia: arestasAbertas(referencia.posicoes),
    volume: Math.abs(volumeDaMalha(tri) - volumeDaReferencia),
    volumeDoSolido: Math.abs(solido.volume() - volumeDaReferencia),
    area: Math.abs(areaDaMalha(tri) - areaDaReferencia),
    caixa,
    volumeDaReferencia,
    areaDaReferencia,
  };
}

export interface DiferencaDeMedidas {
  defeitos: string[];
  /** |volume gerado - volume do Blender| / volume do Blender. */
  volumeRelativo: number;
  /** |área gerada - área do Blender| / área do Blender. */
  areaRelativa: number;
  /** Maior diferença entre cantos das caixas envolventes, mm. */
  caixa: number;
}

/**
 * Compara o sólido (na posição de impressão) com as medidas que o Blender
 * gravou para a mesma peça em `referencia_pecas.json`.
 */
export function compararComMedidas(
  solido: Manifold,
  referencia: { volume: number; area: number; min: number[]; max: number[] },
): DiferencaDeMedidas {
  // A mesma malha que a aplicação entrega: soldada e sem abas de área zero.
  const malha = limparMalha(extrairMalha(solido));
  const defeitos: string[] = [];
  if (!malhaValida(malha) || malha.indices.length === 0) {
    defeitos.push("malha vazia ou com índice ou coordenada inválida");
    return { defeitos, volumeRelativo: Infinity, areaRelativa: Infinity, caixa: Infinity };
  }
  const tri = emTriangulos(malha);
  const abertas = arestasAbertas(tri);
  if (abertas !== 0) defeitos.push(`${abertas} arestas abertas`);
  if (!malhaFechada(malha)) defeitos.push("malha não fechada ou mal orientada");
  const c = caixaDaMalha(malha.posicoes);
  let caixa = 0;
  for (let eixo = 0; eixo < 3; eixo++) {
    caixa = Math.max(
      caixa,
      Math.abs(c.min[eixo]! - referencia.min[eixo]!),
      Math.abs(c.max[eixo]! - referencia.max[eixo]!),
    );
  }
  return {
    defeitos,
    volumeRelativo: Math.abs(solido.volume() - referencia.volume) / referencia.volume,
    areaRelativa: Math.abs(areaDaMalha(tri) - referencia.area) / referencia.area,
    caixa,
  };
}

/** `g` de `calcular()` sobre a config de uma variação da referência de peças. */
export function geometriaDaVariacao(variacao: { nome: string; config: unknown }): Geometria {
  const validada = validarConfig(variacao.config);
  if (!validada.ok) throw new Error(`variação com config inválida: ${variacao.nome}`);
  const r = calcular(validada.config);
  if (!r.ok) throw new Error(`cálculo parou em ${r.erro.codigo}: ${variacao.nome}`);
  return r.g;
}
