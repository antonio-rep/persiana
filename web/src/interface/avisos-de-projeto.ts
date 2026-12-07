/**
 * Textos sobre abrir, salvar e guardar o projeto, sem DOM. Montados só com
 * rótulos e limites da aplicação: nenhum texto vindo do arquivo entra aqui
 * (o nome do campo em `ErroDeConfig` sai sempre de `LIMITES`). Ver D36.
 */
import type { ErroDeConfig } from "../nucleo/validacao";
import { CAMPO_NOME, nomeLegivel } from "./diagnostico";
import { secoesDoFormulario } from "./modelo-formulario";
import { contar } from "./numeros";

let intervalos: ReadonlyMap<string, string> | undefined;

function intervaloDe(campo: string): string | undefined {
  if (intervalos === undefined) {
    const mapa = new Map<string, string>();
    for (const secao of secoesDoFormulario()) {
      for (const c of secao.campos) mapa.set(c.nome, c.intervalo);
    }
    intervalos = mapa;
  }
  return intervalos.get(campo);
}

/** "Largura (Vão da janela) está fora do intervalo (200 a 6000 mm)". */
function problemaDoCampo(erro: ErroDeConfig): string {
  if (erro.campo === CAMPO_NOME) {
    return "o nome do projeto falta ou tem espaço, ponto ou caractere de caminho";
  }
  const intervalo = intervaloDe(erro.campo);
  if (intervalo === undefined) {
    // Não é campo do formulário: mensagem fixa da validação.
    return erro.mensagem;
  }
  const nome = nomeLegivel(erro.campo);
  switch (erro.codigo) {
    case "ausente":
      return `falta ${nome}`;
    case "nao_numero":
      return `${nome} não é um número`;
    case "nao_inteiro":
      return `${nome} deve ser um número inteiro`;
    case "fora_do_intervalo":
      return `${nome} está fora do intervalo (${intervalo})`;
    default:
      return erro.mensagem;
  }
}

function ehDoArquivoTodo(erro: ErroDeConfig): boolean {
  return erro.campo !== CAMPO_NOME && intervaloDe(erro.campo) === undefined;
}

/** Por que o conteúdo foi recusado, em uma frase. */
function motivo(erros: readonly ErroDeConfig[]): string {
  const primeiro = erros[0];
  if (primeiro === undefined) return "Conteúdo inválido.";
  const geral = erros.find(ehDoArquivoTodo);
  if (geral !== undefined) return geral.mensagem;
  const frase = problemaDoCampo(primeiro);
  if (erros.length === 1) return `${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`;
  return `${contar(erros.length, "campo com problema", "campos com problema")}; o primeiro: ${frase}.`;
}

export function textoDaRecusaDoArquivo(erros: readonly ErroDeConfig[]): string {
  return `Arquivo não aberto, nada mudou. ${motivo(erros)}`;
}

export function textoDoArquivoAberto(ignorados: readonly string[]): string {
  if (ignorados.length === 0) return "Projeto aberto.";
  return `Projeto aberto. ${contar(
    ignorados.length,
    "item desconhecido do arquivo foi ignorado",
    "itens desconhecidos do arquivo foram ignorados",
  )}.`;
}

export function textoDoGuardadoInvalido(erros: readonly ErroDeConfig[]): string {
  return `O projeto guardado neste navegador não pôde ser lido; aberto o exemplo. ${motivo(erros)}`;
}

export const TEXTOS_DE_PROJETO = {
  reaberto: "Reaberto o projeto guardado neste navegador.",
  salvo: "Arquivo do projeto entregue para download.",
  comErro: "Corrija os campos com erro antes de salvar o projeto.",
  arquivoIlegivel: "Arquivo não aberto, nada mudou. Não foi possível ler o arquivo.",
  semGuarda:
    "Este navegador não deixou guardar o projeto: use Salvar projeto para não perder as medidas.",
} as const;
