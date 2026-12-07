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
