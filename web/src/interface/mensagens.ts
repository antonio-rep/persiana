/**
 * Texto de erros e avisos do cálculo como a página mostra: com os termos do
 * formulário e vírgula decimal. O núcleo manda código e números (D34).
 *
 * Os arredondamentos são os do gerar.py (`fixo`, `geral`), para o número na
 * tela ser o mesmo da lista de peças.
 */
import { MARGEM_DA_MESA } from "../exportacao/mesa";
import type { TamanhoNaMesa } from "../exportacao/mesa";
import type { FalhaDoPacote } from "../exportacao/pacote";
import type { Aviso, ErroCalculado } from "../nucleo/calculo/erros";
import { rotuloDaPedida } from "./escolha-de-peca";
import { escreverNumero } from "./modelo-formulario";
import { numero as n, numeroCurto } from "./numeros";

export function textoDoErroDeCalculo(erro: ErroCalculado): string {
  switch (erro.codigo) {
    case "lmax_maior_que_mesa":
      return "O comprimento máximo de peça deve ser no máximo o lado da mesa menos 10 mm.";
    case "casca_do_forro_grossa":
      return "A casca do forro deve ser menor que metade da espessura da lâmina.";
    case "pino_grosso_para_ponteira":
      return (
        "O diâmetro do pino deve ser pelo menos 1 mm menor que a espessura da ponteira " +
        "(espessura da lâmina mais folgas de encaixe e paredes)."
      );
    case "pino_justo_no_perfil":
      return (
        `O pino deve ter no máximo ${n(erro.valores.diametro_maximo, 1)} mm de diâmetro ` +
        "para correr neste perfil U."
      );
    case "pino_curto_para_dilatacao":
      return (
        `O pino deve ter pelo menos ${n(erro.valores.comprimento_minimo, 0)} mm de comprimento: ` +
        "com a dilatação da lâmina ele sairia do canal no frio."
      );
    case "pino_encosta_no_fundo":
      return (
        "Perfil U raso: no calor o pino encostaria no parafuso do fundo do canal. " +
        "Aumente a altura do perfil ou encurte o pino."
      );
    case "afastamento_pequeno":
      return (
        "O afastamento da parede deve ser de pelo menos " +
        `${n(erro.valores.afastamento_minimo, 1)} mm.`
      );
    case "porca_alta_para_suporte":
      return "A porca de pressão é alta demais para o fundo do suporte.";
    case "perfil_raso_para_lingua":
      return "Perfil U raso para a língua da travessa. Aumente a altura do perfil.";
    case "travessa_baixa_para_tambor":
      return (
        `A travessa deve ter pelo menos ${n(erro.valores.altura_minima, 0)} mm de altura ` +
        "para caber o tambor."
      );
    case "cordoes_se_cruzam":
      return "Travessa baixa: os cordões de elevação cruzariam o cordão de inclinação.";
    case "lamina_estreita_para_travessa":
      return "Lâmina estreita demais: os cordões de espaçamento cairiam dentro da travessa.";
    case "vao_estreito":
      return "Vão estreito demais para este projeto.";
    case "lamina_maior_que_regua":
      return (
        `A lâmina inteira (${n(erro.valores.comprimento_da_lamina, 0)} mm) não cabe na régua ` +
        "de forro. Confira o comprimento da régua."
      );
    case "estacoes_proximas":
      return "Estações próximas demais. Reduza o número de cabos guia.";
    case "vao_estreito_para_estacoes_das_pontas":
      return "Vão estreito demais para as estações das pontas.";
    case "sobreposicao_grande":
      return "Sobreposição mínima grande demais para a largura da lâmina.";
    case "vao_baixo":
      return "Vão baixo demais para este projeto.";
    case "vao_baixo_para_suportes":
      return "Vão baixo demais para os suportes da guia.";
    case "barra_curta_para_guia":
      return "A barra de perfil U é mais curta que a altura da guia.";
    case "travessa_sem_divisao":
      return (
        "Não há divisão da travessa com as emendas longe das estações. " +
        "Mude o comprimento máximo de peça ou o número de cabos guia."
      );
    case "regua_menor_que_lamina":
      return (
        "A régua de forro é mais estreita que a lâmina. " +
        "Confira a largura da régua e a largura da tira."
      );
  }
}

export function textoDoAviso(aviso: Aviso): string {
  switch (aviso.codigo) {
    case "pino_folgado_no_perfil":
      return (
        `Pino com ${n(aviso.valores.folga, 1)} mm de folga por lado no perfil U: ` +
        "vai bater com vento. Aumente o diâmetro do pino."
      );
    case "flecha_por_vento":
      return (
        `Flecha por vento estimada em ${n(aviso.valores.flecha, 1)} mm por lâmina fechada. ` +
        "Aumente o número de cabos guia."
      );
    case "flecha_por_peso":
      return (
        `Flecha por peso próprio estimada em ${n(aviso.valores.flecha, 1)} mm. ` +
        "Aumente o número de cabos guia."
      );
    case "fresta_pequena":
      return `Passagem de ar de apenas ${n(aviso.valores.fresta, 1)} mm com as lâminas abertas.`;
    case "cabo_cede_com_vento":
      return (
        `Com vento de ${numeroCurto(aviso.valores.pressao)} Pa e lâminas fechadas, cada cabo ` +
        `cede cerca de ${n(aviso.valores.flecha, 0)} mm no meio da altura: ` +
        "recolha a persiana antes de vento forte."
      );
    case "puxada_pesada":
      return (
        `Puxada estimada de ${n(aviso.valores.forca, 0)} kgf para recolher a cortina de ` +
        `${n(aviso.valores.massa, 1)} kg: monte um moitão 2:1 nos cordões de elevação ` +
        "para cair pela metade."
      );
    case "mais_fundo_que_o_vao":
      return (
        `O conjunto ocupa ${n(aviso.valores.profundidade, 0)} mm de profundidade, ` +
        `mais que o vão (${escreverNumero(aviso.valores.vao)} mm): vai sobressair.`
      );
  }
}

/** "102,2 x 10,0 x 27,2 mm": a peça na posição de impressão, largura, fundo e altura. */
export function textoDoTamanhoNaMesa(tamanho: TamanhoNaMesa): string {
  return `${tamanho.map((v) => n(v, 1)).join(" x ")} mm`;
}

/** Erro mostrado no lugar do estado da peça que não cabe na mesa (D56). */
export function textoDeForaDaMesa(rotulo: string, tamanho: TamanhoNaMesa, mesa: number): string {
  return (
    `${rotulo} não cabe na mesa da impressora: mede ${textoDoTamanhoNaMesa(tamanho)} ` +
    `e a mesa de ${numeroCurto(mesa)} mm aceita até ${numeroCurto(mesa - MARGEM_DA_MESA)} mm ` +
    `de lado e ${numeroCurto(mesa)} mm de altura. O STL desta peça não é gravado. ` +
    "Confira o lado da mesa em Impressora ou mude as medidas que fazem a peça crescer."
  );
}

/** "Gerando o pacote: peça 3 de 22 (travessa 1)…" */
export function textoDoProgressoDoPacote(feitas: number, total: number, rotulo: string): string {
  return `Gerando o pacote: peça ${feitas + 1} de ${total} (${rotulo.toLowerCase()})…`;
}

/** Por que o zip com todas as peças não saiu (D57): nunca sai pacote incompleto. */
export function textoDaFalhaDoPacote(falha: FalhaDoPacote, mesa: number): string {
  const fim = " O pacote não foi gravado.";
  switch (falha.motivo) {
    case "sem_pecas":
      return `Não há peças para o pacote.${fim}`;
    case "repetida":
      return `Falha interna: ${rotuloDaPedida(falha.pedida)} aparece duas vezes na lista.${fim}`;
    case "erro":
      return `Não foi possível gerar ${rotuloDaPedida(falha.pedida)}: ${falha.mensagem}.${fim}`;
    case "trocada":
      return `Falha interna: o worker respondeu outra peça no lugar de ${rotuloDaPedida(falha.pedida)}.${fim}`;
    case "mesa":
      return `${textoDeForaDaMesa(rotuloDaPedida(falha.pedida), falha.tamanho, mesa)}${fim}`;
    case "malha":
      return `Não foi possível gravar ${rotuloDaPedida(falha.pedida)}: ${falha.mensagem}.${fim}`;
  }
}
