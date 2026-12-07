/**
 * Arquivo de projeto: o mesmo `config*.json` do gerar.py, com `esquema` a mais
 * na raiz. Escrita campo a campo; leitura como entrada não confiável. Ver D36.
 */
import { LIMITES } from "./config";
import type { Config, Secao } from "./config";
import { lerConfigDeTexto } from "./validacao";
import type { ResultadoValidacao } from "./validacao";
import { VERSAO_ESQUEMA } from "./versao";

/** Teto do arquivo aceito, conferido antes de ler. Uma configuração tem cerca de 1 500 bytes. */
export const MAX_BYTES_PROJETO = 100_000;

/**
 * Texto do arquivo de projeto. Só os campos de `LIMITES`, na ordem da tabela:
 * o que mais houver no objeto recebido não vai para o arquivo.
 */
export function textoDoProjeto(config: Config): string {
  if (typeof config.nome !== "string") {
    throw new TypeError("textoDoProjeto: nome deve ser texto");
  }
  const raiz: Record<string, unknown> = { esquema: VERSAO_ESQUEMA, nome: config.nome };
  for (const secao of Object.keys(LIMITES) as Secao[]) {
    const origem: Readonly<Record<string, number>> = config[secao];
    const valores: Record<string, number> = {};
    for (const chave of Object.keys(LIMITES[secao])) {
      const valor = origem[chave];
      // JSON não tem NaN nem infinito: viraria `null` e o arquivo não abriria.
      if (typeof valor !== "number" || !Number.isFinite(valor)) {
        throw new TypeError(`textoDoProjeto: ${secao}.${chave} deve ser um número finito`);
      }
      valores[chave] = valor;
    }
    raiz[secao] = valores;
  }
  return `${JSON.stringify(raiz, null, 2)}\n`;
}

function recusa(codigo: "tamanho" | "codificacao", mensagem: string): ResultadoValidacao {
  return { ok: false, erros: [{ codigo, campo: "", mensagem }] };
}

/** Diz se um arquivo desse tamanho pode ser lido. Conferir antes de carregar o conteúdo. */
export function tamanhoAceito(bytes: number): boolean {
  return Number.isInteger(bytes) && bytes >= 0 && bytes <= MAX_BYTES_PROJETO;
}

export function recusaPorTamanho(): ResultadoValidacao {
  return recusa(
    "tamanho",
    `Arquivo grande demais para ser um projeto (limite de ${MAX_BYTES_PROJETO} bytes).`,
  );
}

/**
 * Lê um projeto a partir dos bytes de um arquivo: tamanho, UTF-8 estrito, JSON
 * e validação completa. A `Config` devolvida é um objeto novo.
 */
export function lerProjetoDeBytes(bytes: Uint8Array): ResultadoValidacao {
  if (!tamanhoAceito(bytes.byteLength)) {
    return recusaPorTamanho();
  }
  let texto: string;
  try {
    // `fatal`: sequência inválida é erro, em vez de virar U+FFFD em silêncio.
    texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return recusa("codificacao", "O arquivo não é um texto em UTF-8.");
  }
  return lerConfigDeTexto(texto);
}
