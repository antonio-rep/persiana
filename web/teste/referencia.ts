// Só para testes: lê arquivos de referência gerados pelo gerar.py em saida/.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lerStlBinario } from "../src/geometria/stl-leitura";
import type { MalhaStl } from "../src/geometria/stl-leitura";
import { LIMITES_DA_APLICACAO } from "../src/nucleo/config";

const RAIZ_SAIDA = new URL("../../saida/", import.meta.url);

export function lerStlDeReferencia(janela: string, peca: string): MalhaStl {
  if (!/^[a-z0-9_]+$/.test(janela) || !/^[a-z0-9_]+$/.test(peca)) {
    throw new Error("nome de janela ou peça inválido");
  }
  const caminho = fileURLToPath(new URL(`${janela}/stl/${peca}.stl`, RAIZ_SAIDA));
  return lerStlBinario(new Uint8Array(readFileSync(caminho)));
}

/** Pastas de `saida/` cuja lista de peças os testes podem ler. */
const JANELAS_PERMITIDAS = ["janela_exemplo", "janela_233x144"] as const;
export type JanelaDeReferencia = (typeof JANELAS_PERMITIDAS)[number];

/**
 * Nomes (sem extensão) dos STL que o gerar.py gravou em `saida/<janela>/stl/`.
 * Qualquer outro arquivo na pasta é erro: a pasta só tem STL.
 */
export function listarStlDeReferencia(janela: JanelaDeReferencia): string[] {
  if (!JANELAS_PERMITIDAS.includes(janela)) {
    throw new Error("janela de referência não permitida");
  }
  const pasta = fileURLToPath(new URL(`${janela}/stl/`, RAIZ_SAIDA));
  return readdirSync(pasta)
    .map((nome) => {
      const achado = /^([a-z0-9_]+)\.stl$/.exec(nome);
      if (achado === null) throw new Error(`arquivo inesperado em saida/${janela}/stl: ${nome}`);
      return achado[1]!;
    })
    .sort();
}

/**
 * `saida/<janela>/lista_pecas.md`, gravado pelo gerar.py dentro do Blender.
 * Fim de linha normalizado: o Python no Windows grava CRLF e o git pode
 * entregar LF em outra máquina; o conteúdo é o mesmo.
 */
export function lerListaDeReferencia(janela: JanelaDeReferencia): string {
  if (!JANELAS_PERMITIDAS.includes(janela)) {
    throw new Error("janela de referência não permitida");
  }
  const caminho = fileURLToPath(new URL(`${janela}/lista_pecas.md`, RAIZ_SAIDA));
  return readFileSync(caminho, "utf8").replace(/\r\n/g, "\n");
}

const RAIZ_PROJETO = new URL("../../", import.meta.url);

/** Arquivos de texto da raiz do projeto que os testes podem ler. */
const TEXTOS_PERMITIDOS = [
  "gerar.py",
  "config.json",
  "config_janela_233x144.json",
] as const;
export type TextoDeReferencia = (typeof TEXTOS_PERMITIDOS)[number];

export function lerTextoDeReferencia(arquivo: TextoDeReferencia): string {
  if (!TEXTOS_PERMITIDOS.includes(arquivo)) {
    throw new Error("arquivo de referência não permitido");
  }
  const texto = readFileSync(fileURLToPath(new URL(arquivo, RAIZ_PROJETO)), "utf8");
  // Remove a marca de ordem de bytes, como o utf-8-sig do Python.
  return texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
}

export function lerConfigDeReferencia(
  arquivo: Exclude<TextoDeReferencia, "gerar.py">,
): unknown {
  return JSON.parse(lerTextoDeReferencia(arquivo));
}

/**
 * A configuração como a validação a devolve: o arquivo do gerar.py mais as
 * seções só da aplicação, com os valores padrão (D50).
 */
export function comSecoesDaAplicacao(config: unknown): Record<string, unknown> {
  const saida: Record<string, unknown> = { ...(config as Record<string, unknown>) };
  for (const [secao, limites] of Object.entries(LIMITES_DA_APLICACAO)) {
    saida[secao] = Object.fromEntries(
      Object.entries(limites).map(([chave, limite]) => [chave, limite.padrao]),
    );
  }
  return saida;
}

/** Um caso de `web/teste/referencia_calculo.json`, produzido pelo calcular() do Python. */
export interface CasoDeCalculo {
  origem: string;
  config: unknown;
  /** `g` do Python: completo, ou até o ponto em que `erro()` interrompeu. */
  g: Record<string, unknown>;
  /** Mensagem do `erro()` do Python, ou null se o cálculo terminou. */
  erro: string | null;
  avisos: string[];
}

export interface ReferenciaDeCalculo {
  sha256_trecho_gerar_py: string;
  casos: CasoDeCalculo[];
  /** Erros que a busca do script não conseguiu provocar em config válida. */
  erros_nao_atingidos: { mensagens: string[]; tentativas: number };
  /** [valor, casas, resultado de "%.*f" no Python] */
  amostras_formato: [number, number, string][];
  /** [valor, format(valor, "g") no Python] */
  amostras_geral: [number, string][];
  /** [a, b, a // b no Python] */
  amostras_divisao: [number, number, number][];
}

export function lerReferenciaDeCalculo(): ReferenciaDeCalculo {
  const caminho = fileURLToPath(new URL("./referencia_calculo.json", import.meta.url));
  return JSON.parse(readFileSync(caminho, "utf8")) as ReferenciaDeCalculo;
}

/**
 * Hash do trecho do gerar.py que o script de referência executa, calculado do
 * mesmo jeito que em gerar_referencia_calculo.py (fim de linha normalizado).
 */
export function hashDoTrechoDeCalculo(): string {
  const fonte = readFileSync(fileURLToPath(new URL("gerar.py", RAIZ_PROJETO)), "utf8")
    .replace(/^﻿/, "")
    .replace(/\r\n/g, "\n");
  const inicio = fonte.indexOf("def erro(mensagem):");
  const primitivas = fonte.indexOf("# Primitivas");
  const fim = fonte.lastIndexOf("\n# ---", primitivas);
  if (inicio < 0 || primitivas < 0 || fim < inicio) {
    throw new Error("trecho de cálculo não encontrado no gerar.py");
  }
  return createHash("sha256").update(fonte.slice(inicio, fim), "utf8").digest("hex");
}

/** Um objeto da coleção "Montagem" de `saida/<janela>/montagem.blend`. */
export interface ObjetoDaMontagem {
  /** Nome da peça: `forro`, `ponteira`, `travessa_2`... */
  peca: string;
  /** Caixa local da malha, antes de posição e rotação. */
  min: [number, number, number];
  max: [number, number, number];
  quadros: Record<
    "fechada" | "aberta" | "recolhida",
    { posicao: [number, number, number]; matriz: [number, number, number][] }
  >;
}

export interface ReferenciaDeMontagem {
  blender: string;
  quadros: Record<"fechada" | "aberta" | "recolhida", number>;
  janelas: Record<
    JanelaDeReferencia,
    {
      sha256_montagem_blend: string;
      objetos: ObjetoDaMontagem[];
      /**
       * Chaves de animação de cada tira de forro, de baixo para cima:
       * `[quadro, valor]` da altura (mm) e do giro em torno de X (rad).
       */
      chaves_do_forro: { z: [number, number][]; giro_x: [number, number][] }[];
    }
  >;
}

/** `web/teste/referencia_montagem.json`, exportado do Blender por gerar_referencia_montagem.py. */
export function lerReferenciaDeMontagem(): ReferenciaDeMontagem {
  const caminho = fileURLToPath(new URL("./referencia_montagem.json", import.meta.url));
  return JSON.parse(readFileSync(caminho, "utf8")) as ReferenciaDeMontagem;
}

/**
 * sha256 de `saida/<janela>/montagem.blend`, para acusar referência
 * desatualizada. O `.blend` não vai para o git (`.gitignore`): onde ele não
 * existe (CI, outra máquina) devolve `undefined`.
 */
export function hashDaMontagem(janela: JanelaDeReferencia): string | undefined {
  if (!JANELAS_PERMITIDAS.includes(janela)) {
    throw new Error("janela de referência não permitida");
  }
  const caminho = fileURLToPath(new URL(`${janela}/montagem.blend`, RAIZ_SAIDA));
  if (!existsSync(caminho)) return undefined;
  return createHash("sha256").update(readFileSync(caminho)).digest("hex");
}

export interface CasoDePrimitiva {
  nome: string;
  tipo: string;
  argumentos: Record<string, unknown>;
  volume: number;
  area: number;
  min: [number, number, number];
  max: [number, number, number];
  vertices: [number, number, number][];
}

export interface ReferenciaDePrimitivas {
  sha256_gerar_py: string;
  blender: string;
  segmentos: number;
  casas: number;
  perfil_u: { argumentos: [number, number, number, number]; pontos: [number, number][] };
  casos: CasoDePrimitiva[];
}

/**
 * Primitivas do gerar.py construídas pelo Blender
 * (`web/teste/gerar_referencia_primitivas.py`).
 */
export function lerReferenciaDePrimitivas(): ReferenciaDePrimitivas {
  const caminho = fileURLToPath(new URL("./referencia_primitivas.json", import.meta.url));
  return JSON.parse(readFileSync(caminho, "utf8")) as ReferenciaDePrimitivas;
}

/** sha256 do gerar.py inteiro, para acusar referência de primitivas desatualizada. */
export function hashDoGerarPy(): string {
  const caminho = fileURLToPath(new URL("gerar.py", RAIZ_PROJETO));
  // Fim de linha normalizado, como no script: o git pode entregar CRLF ou LF.
  const bytes = readFileSync(caminho);
  const texto = bytes.toString("latin1").replace(/\r\n/g, "\n");
  return createHash("sha256").update(texto, "latin1").digest("hex");
}


export interface PecaDeReferencia {
  quantidade: number;
  /** Arestas abertas no Blender; diferente de 0 = booleana falhou, não usar as medidas. */
  abertas: number;
  volume: number;
  area: number;
  /** Caixa envolvente na posição de impressão: centrada em XY, apoiada em Z = 0. */
  min: [number, number, number];
  max: [number, number, number];
  triangulos: number;
}

export interface VariacaoDePecas {
  nome: string;
  partida: string;
  config: unknown;
  pecas: Record<string, PecaDeReferencia>;
}

export interface RecusaDePeca {
  nome: string;
  partida: string;
  config: unknown;
  peca: string;
  /** Mensagem do `erro()` do gerar.py (sem acentos, como ele escreve). */
  mensagem: string;
}

export interface ReferenciaDePecas {
  sha256_gerar_py: string;
  blender: string;
  segmentos: number;
  casas: number;
  variacoes: VariacaoDePecas[];
  /** Configurações que o `calcular()` aceita e a função da peça recusa com `erro()`. */
  recusas: RecusaDePeca[];
}

/**
 * Peças que o `construir(g)` do gerar.py produz no Blender em configurações
 * variadas (`web/teste/gerar_referencia_pecas.py`).
 */
export function lerReferenciaDePecas(): ReferenciaDePecas {
  const caminho = fileURLToPath(new URL("./referencia_pecas.json", import.meta.url));
  return JSON.parse(readFileSync(caminho, "utf8")) as ReferenciaDePecas;
}
