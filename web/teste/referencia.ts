// Só para testes: lê arquivos de referência gerados pelo gerar.py em saida/.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lerStlBinario } from "../src/geometria/stl-leitura";
import type { MalhaStl } from "../src/geometria/stl-leitura";

const RAIZ_SAIDA = new URL("../../saida/", import.meta.url);

export function lerStlDeReferencia(janela: string, peca: string): MalhaStl {
  if (!/^[a-z0-9_]+$/.test(janela) || !/^[a-z0-9_]+$/.test(peca)) {
    throw new Error("nome de janela ou peça inválido");
  }
  const caminho = fileURLToPath(new URL(`${janela}/stl/${peca}.stl`, RAIZ_SAIDA));
  return lerStlBinario(new Uint8Array(readFileSync(caminho)));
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
