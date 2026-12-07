/**
 * Link compartilhável: as medidas do projeto no fragmento do endereço
 * (`#p=1;vao.largura=1200`). Só números, só o que difere da configuração
 * padrão, sem o nome do projeto. Leitura como entrada não confiável. Ver D62.
 */
import { LIMITES, LIMITES_DA_APLICACAO } from "./config";
import type { Config } from "./config";
import { CONFIG_PADRAO } from "./config-padrao";
import { validarConfig } from "./validacao";
import type { ErroDeConfig } from "./validacao";

/**
 * Versão do formato. Sobe quando muda a forma do texto ou um valor de
 * `CONFIG_PADRAO` (campo ausente no link vale o padrão: padrão diferente,
 * link com outro significado). Um teste prende uma coisa à outra.
 */
export const VERSAO_DO_LINK = 1;

/** Nome dado ao projeto aberto por link: o nome de quem enviou não viaja. */
export const NOME_DO_PROJETO_DO_LINK = "projeto_compartilhado";

/** Teto do fragmento aceito. Todos os campos juntos dão cerca de 2 000 caracteres. */
export const MAX_CARACTERES_DO_LINK = 4000;

const PREFIXO = "p=";
const SEPARADOR = ";";

const FORMA_DA_VERSAO = /^[1-9][0-9]{0,3}$/;
const FORMA_DO_PAR = /^([a-z][a-z0-9_]{0,39})\.([a-z][a-z0-9_]{0,39})=([0-9.e-]{1,30})$/;
/** Decimal sem sinal, com expoente negativo opcional: o que `String(n)` dá para os valores aceitos. */
const FORMA_DO_NUMERO = /^(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,20})?(?:e-[0-9]{1,3})?$/;

type Tabelas = Readonly<Record<string, Readonly<Record<string, unknown>>>>;

/** Seções e campos que existem: primeiro os do gerar.py, depois os só da aplicação. */
function tabelas(): Tabelas {
  return { ...LIMITES, ...LIMITES_DA_APLICACAO };
}

function valoresDe(config: Config, secao: string): Readonly<Record<string, unknown>> | undefined {
  const valores: unknown = Object.hasOwn(config, secao)
    ? (config as unknown as Record<string, unknown>)[secao]
    : undefined;
  return typeof valores === "object" && valores !== null
    ? (valores as Readonly<Record<string, unknown>>)
    : undefined;
}

/**
 * Texto do número no link. Só a forma canônica (`String`), que volta ao mesmo
 * número; o que não couber na forma (negativo, infinito, enorme) é erro de
 * quem chamou, porque uma configuração validada nunca tem esses valores.
 */
function textoDoNumero(nome: string, valor: unknown): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    throw new TypeError(`fragmentoDoProjeto: ${nome} deve ser um número finito`);
  }
  // `-0` vira "0": o sinal do zero não tem significado em nenhuma medida.
  const texto = String(valor === 0 ? 0 : valor);
  if (!FORMA_DO_NUMERO.test(texto)) {
    throw new TypeError(`fragmentoDoProjeto: ${nome} não cabe no formato do link`);
  }
  return texto;
}

/**
 * Fragmento (sem o `#`) que reabre a configuração dada. O nome do projeto e
 * qualquer coisa fora das tabelas de limites não entram.
 */
export function fragmentoDoProjeto(config: Config): string {
  const partes = [`${PREFIXO}${VERSAO_DO_LINK}`];
  for (const [secao, campos] of Object.entries(tabelas())) {
    const valores = valoresDe(config, secao);
    const padroes = valoresDe(CONFIG_PADRAO, secao);
    if (valores === undefined || padroes === undefined) {
      throw new TypeError(`fragmentoDoProjeto: falta a seção ${secao}`);
    }
    for (const chave of Object.keys(campos)) {
      const nome = `${secao}.${chave}`;
      const texto = textoDoNumero(nome, valores[chave]);
      if (valores[chave] !== padroes[chave]) partes.push(`${nome}=${texto}`);
    }
  }
  return partes.join(SEPARADOR);
}

/**
 * Endereço completo do link: o da página, sem consulta, com o fragmento do
 * projeto. `enderecoDaPagina` é o `location.href` de quem chama.
 */
export function linkDoProjeto(enderecoDaPagina: string, config: Config): string {
  const url = new URL(enderecoDaPagina);
  url.search = "";
  url.hash = fragmentoDoProjeto(config);
  return url.href;
}

export type RecusaDoLink =
  /** Mais comprido que `MAX_CARACTERES_DO_LINK`. */
  | { motivo: "tamanho" }
  /** Não segue a forma `p=N;secao.campo=numero;...`. */
  | { motivo: "forma" }
  /** Feito por outra versão da aplicação. */
  | { motivo: "versao" }
  /** Traz campo que não existe ou o mesmo campo duas vezes. */
  | { motivo: "campo" }
  /** Forma certa, mas algum valor não passa na validação. */
  | { motivo: "valor"; erros: ErroDeConfig[] };

export type LeituraDoLink =
  /** O fragmento não é um link de projeto (vazio ou de outra coisa). */
  | { estado: "ausente" }
  | { estado: "ok"; config: Config }
  | ({ estado: "invalido" } & RecusaDoLink);

function recusa(r: RecusaDoLink): LeituraDoLink {
  return { estado: "invalido", ...r };
}

/**
 * Lê o fragmento do endereço (com ou sem o `#`). Tudo ou nada: qualquer parte
 * fora da forma, desconhecida ou repetida recusa o link inteiro. A `Config`
 * devolvida saiu de `validarConfig`, como a de um arquivo aberto.
 */
export function lerFragmento(fragmento: string): LeituraDoLink {
  const texto = fragmento.startsWith("#") ? fragmento.slice(1) : fragmento;
  if (!texto.startsWith(PREFIXO)) return { estado: "ausente" };
  if (texto.length > MAX_CARACTERES_DO_LINK) return recusa({ motivo: "tamanho" });

  const [versao, ...pares] = texto.slice(PREFIXO.length).split(SEPARADOR);
  if (versao === undefined || !FORMA_DA_VERSAO.test(versao)) return recusa({ motivo: "forma" });
  if (Number(versao) !== VERSAO_DO_LINK) return recusa({ motivo: "versao" });

  const conhecidos = tabelas();
  // Parte da configuração padrão; objetos sem protótipo durante a montagem.
  const secoes: Record<string, Record<string, unknown>> = Object.create(null);
  for (const secao of Object.keys(conhecidos)) {
    secoes[secao] = Object.assign(Object.create(null), valoresDe(CONFIG_PADRAO, secao));
  }

  const vistos = new Set<string>();
  for (const par of pares) {
    const partes = FORMA_DO_PAR.exec(par);
    if (partes === null) return recusa({ motivo: "forma" });
    const [, secao, chave, numero] = partes as unknown as [string, string, string, string];
    const campos = Object.hasOwn(conhecidos, secao) ? conhecidos[secao] : undefined;
    const destino = secoes[secao];
    if (campos === undefined || destino === undefined || !Object.hasOwn(campos, chave)) {
      return recusa({ motivo: "campo" });
    }
    const nome = `${secao}.${chave}`;
    if (vistos.has(nome)) return recusa({ motivo: "campo" });
    vistos.add(nome);
    if (!FORMA_DO_NUMERO.test(numero)) return recusa({ motivo: "forma" });
    const valor = Number(numero);
    // Só a forma canônica: "01", "1.0" e "1e-1" (que é "0.1") não passam.
    if (!Number.isFinite(valor) || String(valor) !== numero) return recusa({ motivo: "forma" });
    destino[chave] = valor;
  }

  const entrada: Record<string, unknown> = { nome: NOME_DO_PROJETO_DO_LINK };
  for (const secao of Object.keys(conhecidos)) {
    entrada[secao] = { ...secoes[secao] };
  }
  const validado = validarConfig(entrada);
  if (!validado.ok) return recusa({ motivo: "valor", erros: validado.erros });
  return { estado: "ok", config: validado.config };
}
