/**
 * Regras do formulário de configuração, sem DOM (testáveis em Node): quais
 * campos existem, como um número é lido e escrito, e como os textos digitados
 * viram a entrada de `validarConfig`. Ver D32.
 */
import { LIMITES, LIMITES_DA_APLICACAO } from "../nucleo/config";
import type { Config, Limite, QualquerSecao } from "../nucleo/config";
import { MAX_CARACTERES_NOME } from "../nucleo/validacao";
import { ROTULOS, ROTULOS_DA_APLICACAO } from "./rotulos";
import type { RotuloDeCampo, Unidade } from "./rotulos";

export interface CampoDoFormulario {
  /** `secao.chave`, o mesmo nome que `validarConfig` usa nos erros. */
  readonly nome: string;
  /** Identificador do elemento na página. */
  readonly id: string;
  readonly secao: QualquerSecao;
  readonly chave: string;
  readonly rotulo: string;
  readonly unidade: Unidade;
  readonly ajuda: string | undefined;
  readonly limite: Limite;
  /** Texto do intervalo aceito, por exemplo "200 a 6000 mm". */
  readonly intervalo: string;
}

export interface SecaoDoFormulario {
  readonly secao: QualquerSecao;
  readonly id: string;
  readonly titulo: string;
  readonly campos: readonly CampoDoFormulario[];
}

export const ID_DO_NOME = "campo-nome";
export { MAX_CARACTERES_NOME };

/** Número como o usuário lê: vírgula decimal, sem separador de milhar. */
export function escreverNumero(valor: number): string {
  if (!Number.isFinite(valor)) throw new RangeError("escreverNumero: valor deve ser finito");
  return String(valor).replace(".", ",");
}

/** Dígitos, vírgula ou ponto decimal; sem expoente, sem sinal, sem espaços no meio. */
const NUMERO = /^\d{1,7}(?:[.,]\d{1,6})?$/;

/**
 * Lê o que foi digitado em um campo numérico. Devolve `undefined` quando o
 * texto não é um número no formato aceito (nenhum limite da tabela é negativo,
 * então sinal não é aceito).
 */
export function lerNumero(texto: string): number | undefined {
  const limpo = texto.trim();
  if (!NUMERO.test(limpo)) return undefined;
  return Number(limpo.replace(",", "."));
}

function intervalo(limite: Limite, unidade: Unidade): string {
  const faixa = `${escreverNumero(limite.min)} a ${escreverNumero(limite.max)}`;
  const comUnidade = unidade === "" ? faixa : `${faixa} ${unidade}`;
  return limite.inteiro === true ? `${comUnidade}, inteiro` : comUnidade;
}

/** Seções e campos na ordem de `LIMITES`, e depois as só da aplicação. */
export function secoesDoFormulario(): SecaoDoFormulario[] {
  const tabelas: Readonly<Record<string, Readonly<Record<string, Limite>>>> = {
    ...LIMITES,
    ...LIMITES_DA_APLICACAO,
  };
  const textos: Readonly<
    Record<string, { titulo: string; campos: Readonly<Record<string, RotuloDeCampo>> }>
  > = { ...ROTULOS, ...ROTULOS_DA_APLICACAO };
  return (Object.keys(tabelas) as QualquerSecao[]).map((secao) => {
    const limites = tabelas[secao];
    const daSecao = textos[secao];
    if (limites === undefined || daSecao === undefined) {
      throw new Error(`seção sem limites ou sem rótulos: ${secao}`);
    }
    const rotulos = daSecao.campos;
    const campos = Object.entries(limites).map(([chave, limite]): CampoDoFormulario => {
      const r = rotulos[chave];
      if (r === undefined) throw new Error(`campo sem rótulo: ${secao}.${chave}`);
      return {
        nome: `${secao}.${chave}`,
        id: `campo-${secao}-${chave}`,
        secao,
        chave,
        rotulo: r.rotulo,
        unidade: r.unidade,
        ajuda: r.ajuda,
        limite,
        intervalo: intervalo(limite, r.unidade),
      };
    });
    return { secao, id: `secao-${secao}`, titulo: daSecao.titulo, campos };
  });
}

/** Textos iniciais dos campos, por `nome` do campo (`secao.chave`), a partir de uma config. */
export function textosDaConfig(config: Config): Map<string, string> {
  const textos = new Map<string, string>();
  for (const { campos } of secoesDoFormulario()) {
    for (const campo of campos) {
      const daSecao: Readonly<Record<string, number>> = config[campo.secao];
      const valor = daSecao[campo.chave];
      if (valor === undefined) throw new Error(`config sem ${campo.nome}`);
      textos.set(campo.nome, escreverNumero(valor));
    }
  }
  return textos;
}

/**
 * Monta a entrada de `validarConfig` a partir do que está digitado. Texto que
 * não é número segue como texto (a validação responde `nao_numero`); campo sem
 * texto registrado fica de fora (a validação responde `ausente`).
 */
export function montarEntrada(
  nome: string,
  textos: ReadonlyMap<string, string>,
): Record<string, unknown> {
  // Sem protótipo: nenhuma chave digitada ou herdada se confunde com seção.
  const entrada: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  entrada["nome"] = nome;
  for (const { secao, campos } of secoesDoFormulario()) {
    const valores: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const campo of campos) {
      const texto = textos.get(campo.nome);
      if (texto === undefined) continue;
      valores[campo.chave] = lerNumero(texto) ?? texto;
    }
    entrada[secao] = valores;
  }
  return entrada;
}
