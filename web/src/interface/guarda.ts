/**
 * Projeto guardado no navegador (`localStorage`), sem DOM: o armazenamento
 * chega por parâmetro. O conteúdo guardado é lido como entrada não confiável,
 * pelo mesmo caminho de um arquivo. Ver D36.
 */
import type { Config } from "../nucleo/config";
import { textoDoProjeto } from "../nucleo/projeto";
import { lerConfigDeTexto } from "../nucleo/validacao";
import type { ErroDeConfig } from "../nucleo/validacao";

/** Única chave usada pela aplicação. */
export const CHAVE_DO_PROJETO = "persiana-3d:projeto";

/** O que a aplicação usa de `Storage`. */
export interface Armazem {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
}

/**
 * Devolve o armazenamento. É uma função porque o próprio acesso a
 * `window.localStorage` pode lançar (navegador com armazenamento bloqueado).
 */
export type ObterArmazem = () => Armazem;

export type Guardado =
  /** Nada guardado ainda. */
  | { readonly estado: "vazio" }
  /** O navegador não deixa ler. */
  | { readonly estado: "indisponivel" }
  | { readonly estado: "ok"; readonly config: Config; readonly ignorados: readonly string[] }
  /** Há conteúdo, mas não é um projeto que esta versão abre. */
  | { readonly estado: "invalido"; readonly erros: readonly ErroDeConfig[] };

/** Lê o projeto guardado. Nunca lança e nunca altera o que está guardado. */
export function lerGuardado(obter: ObterArmazem): Guardado {
  let texto: unknown;
  try {
    texto = obter().getItem(CHAVE_DO_PROJETO);
  } catch {
    return { estado: "indisponivel" };
  }
  if (texto === null || texto === undefined) {
    return { estado: "vazio" };
  }
  if (typeof texto !== "string") {
    return {
      estado: "invalido",
      erros: [{ codigo: "json", campo: "", mensagem: "O conteúdo guardado não é texto." }],
    };
  }
  const lido = lerConfigDeTexto(texto);
  return lido.ok
    ? { estado: "ok", config: lido.config, ignorados: lido.ignorados }
    : { estado: "invalido", erros: lido.erros };
}

/**
 * Guarda o projeto. Devolve `false` quando não foi possível (armazenamento
 * bloqueado ou cheio, ou configuração que não vira arquivo); nunca lança.
 */
export function guardar(obter: ObterArmazem, config: Config): boolean {
  try {
    obter().setItem(CHAVE_DO_PROJETO, textoDoProjeto(config));
    return true;
  } catch {
    return false;
  }
}
