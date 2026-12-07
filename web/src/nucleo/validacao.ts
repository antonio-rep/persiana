import { LIMITES, LIMITES_DA_APLICACAO } from "./config";
import type { Config, Limite, LimiteComPadrao, Secao, SecaoDaAplicacao } from "./config";
import { VERSAO_ESQUEMA, esquemaSuportado } from "./versao";

export type CodigoDeErro =
  | "raiz"
  | "json"
  | "tamanho"
  | "codificacao"
  | "esquema"
  | "ausente"
  | "nao_numero"
  | "fora_do_intervalo"
  | "nao_inteiro"
  | "nome";

export interface ErroDeConfig {
  codigo: CodigoDeErro;
  /** `secao.chave`, `nome`, `esquema` ou vazio quando o erro é do arquivo todo. */
  campo: string;
  mensagem: string;
}

export type ResultadoValidacao =
  | {
      ok: true;
      config: Config;
      /** Seções e campos presentes na entrada que a aplicação não conhece. */
      ignorados: string[];
    }
  | { ok: false; erros: ErroDeConfig[] };

/** Teto do texto JSON aceito. Uma configuração real tem cerca de 1 500 caracteres. */
export const MAX_CARACTERES_JSON = 100_000;
export const MAX_CARACTERES_NOME = 60;

/** Mesmos caracteres que o gerar.py proíbe em `nome`. */
const PROIBIDOS_NO_NOME = '\\/:*?"<>|. ';

function ehObjetoSimples(valor: unknown): valor is Record<string, unknown> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) {
    return false;
  }
  const prototipo: unknown = Object.getPrototypeOf(valor);
  return prototipo === Object.prototype || prototipo === null;
}

function formatar(n: number): string {
  return String(n).replace(".", ",");
}

function validarNome(valor: unknown): string | undefined {
  if (typeof valor !== "string" || valor === "") {
    return undefined;
  }
  if (valor.length > MAX_CARACTERES_NOME) {
    return undefined;
  }
  for (const ch of valor) {
    const codigo = ch.codePointAt(0)!;
    // Caracteres de controle (C0, DEL, C1) e os proibidos pelo gerar.py.
    if (codigo < 0x20 || (codigo >= 0x7f && codigo <= 0x9f)) {
      return undefined;
    }
    if (PROIBIDOS_NO_NOME.includes(ch)) {
      return undefined;
    }
  }
  return valor;
}

function validarCampo(
  nome: string,
  valores: Record<string, unknown>,
  chave: string,
  limite: Limite,
): number | ErroDeConfig {
  // hasOwn: propriedade herdada do protótipo não conta como campo presente.
  if (!Object.hasOwn(valores, chave)) {
    return {
      codigo: "ausente",
      campo: nome,
      mensagem: `Falta o campo ${nome}.`,
    };
  }
  const valor = valores[chave];
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    return {
      codigo: "nao_numero",
      campo: nome,
      mensagem: `${nome} deve ser um número.`,
    };
  }
  if (valor < limite.min || valor > limite.max) {
    return {
      codigo: "fora_do_intervalo",
      campo: nome,
      mensagem: `${nome} = ${formatar(valor)} está fora do intervalo de ${formatar(limite.min)} a ${formatar(limite.max)}.`,
    };
  }
  if (limite.inteiro === true && !Number.isInteger(valor)) {
    return {
      codigo: "nao_inteiro",
      campo: nome,
      mensagem: `${nome} deve ser um número inteiro.`,
    };
  }
  return valor;
}

/**
 * Confere uma configuração vinda de fora (arquivo, área de transferência,
 * formulário). Porta de `carregar_config` do gerar.py, com as diferenças
 * registradas em docs/DECISOES.md (D29).
 *
 * A `Config` devolvida é um objeto novo, só com os campos conhecidos.
 */
export function validarConfig(entrada: unknown): ResultadoValidacao {
  if (!ehObjetoSimples(entrada)) {
    return {
      ok: false,
      erros: [
        {
          codigo: "raiz",
          campo: "",
          mensagem: "A configuração deve ser um objeto com as seções da persiana.",
        },
      ],
    };
  }

  const erros: ErroDeConfig[] = [];
  const ignorados: string[] = [];

  if (Object.hasOwn(entrada, "esquema") && !esquemaSuportado(entrada["esquema"])) {
    erros.push({
      codigo: "esquema",
      campo: "esquema",
      mensagem: `Versão do arquivo não suportada. Esta aplicação abre até a versão ${VERSAO_ESQUEMA}.`,
    });
  }

  // Seções montadas em objetos sem protótipo durante a conferência.
  const secoes: Record<string, Record<string, number>> = Object.create(null);

  for (const secao of Object.keys(LIMITES) as Secao[]) {
    const limites: Readonly<Record<string, Limite>> = LIMITES[secao];
    const bruto: unknown = Object.hasOwn(entrada, secao) ? entrada[secao] : undefined;
    const valores = ehObjetoSimples(bruto) ? bruto : undefined;
    const limpa: Record<string, number> = Object.create(null);

    for (const [chave, limite] of Object.entries(limites)) {
      const nome = `${secao}.${chave}`;
      if (valores === undefined) {
        // Seção ausente ou que não é objeto: como no gerar.py, cada campo falta.
        erros.push({ codigo: "ausente", campo: nome, mensagem: `Falta o campo ${nome}.` });
        continue;
      }
      const resultado = validarCampo(nome, valores, chave, limite);
      if (typeof resultado === "number") {
        limpa[chave] = resultado;
      } else {
        erros.push(resultado);
      }
    }

    if (valores !== undefined) {
      for (const chave of Object.keys(valores)) {
        if (!Object.hasOwn(limites, chave)) {
          ignorados.push(`${secao}.${chave}`);
        }
      }
    }
    secoes[secao] = limpa;
  }

  // Seções só da aplicação (D50): ausentes no arquivo, valem os padrões; o
  // que vier é conferido como qualquer outro campo.
  for (const secao of Object.keys(LIMITES_DA_APLICACAO) as SecaoDaAplicacao[]) {
    const limites: Readonly<Record<string, LimiteComPadrao>> = LIMITES_DA_APLICACAO[secao];
    const presente = Object.hasOwn(entrada, secao);
    const bruto: unknown = presente ? entrada[secao] : undefined;
    const valores = ehObjetoSimples(bruto) ? bruto : undefined;
    const limpa: Record<string, number> = Object.create(null);

    for (const [chave, limite] of Object.entries(limites)) {
      const nome = `${secao}.${chave}`;
      if (!presente) {
        limpa[chave] = limite.padrao;
        continue;
      }
      if (valores === undefined) {
        // Seção presente que não é objeto: não dá para saber o que se quis.
        erros.push({ codigo: "nao_numero", campo: nome, mensagem: `${nome} deve ser um número.` });
        continue;
      }
      if (!Object.hasOwn(valores, chave)) {
        limpa[chave] = limite.padrao;
        continue;
      }
      const resultado = validarCampo(nome, valores, chave, limite);
      if (typeof resultado === "number") {
        limpa[chave] = resultado;
      } else {
        erros.push(resultado);
      }
    }

    if (valores !== undefined) {
      for (const chave of Object.keys(valores)) {
        if (!Object.hasOwn(limites, chave)) {
          ignorados.push(`${secao}.${chave}`);
        }
      }
    }
    secoes[secao] = limpa;
  }

  for (const chave of Object.keys(entrada)) {
    if (
      chave !== "nome" &&
      chave !== "esquema" &&
      !Object.hasOwn(LIMITES, chave) &&
      !Object.hasOwn(LIMITES_DA_APLICACAO, chave)
    ) {
      ignorados.push(chave);
    }
  }

  const nome = validarNome(Object.hasOwn(entrada, "nome") ? entrada["nome"] : undefined);
  if (nome === undefined) {
    erros.push({
      codigo: "nome",
      campo: "nome",
      mensagem: `nome deve ser um texto de até ${MAX_CARACTERES_NOME} caracteres, sem espaços, pontos nem caracteres de caminho (\\ / : * ? " < > |).`,
    });
  }

  if (erros.length > 0 || nome === undefined) {
    return { ok: false, erros };
  }

  // Todos os campos foram conferidos acima; a cópia abaixo devolve objetos
  // comuns, com exatamente as chaves de `Config`.
  const config = { nome } as Record<string, unknown>;
  for (const secao of [...Object.keys(LIMITES), ...Object.keys(LIMITES_DA_APLICACAO)]) {
    config[secao] = { ...secoes[secao] };
  }
  return { ok: true, config: config as unknown as Config, ignorados };
}

/** Lê uma configuração a partir do texto de um arquivo JSON. */
export function lerConfigDeTexto(texto: string): ResultadoValidacao {
  if (texto.length > MAX_CARACTERES_JSON) {
    return {
      ok: false,
      erros: [
        {
          codigo: "tamanho",
          campo: "",
          mensagem: `Arquivo grande demais para ser uma configuração (limite de ${MAX_CARACTERES_JSON} caracteres).`,
        },
      ],
    };
  }
  // Marca de ordem de bytes no início, como o utf-8-sig do Python aceita.
  const limpo = texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
  let dados: unknown;
  try {
    dados = JSON.parse(limpo);
  } catch {
    return {
      ok: false,
      erros: [
        {
          codigo: "json",
          campo: "",
          mensagem: "O arquivo não é um JSON válido.",
        },
      ],
    };
  }
  return validarConfig(dados);
}
