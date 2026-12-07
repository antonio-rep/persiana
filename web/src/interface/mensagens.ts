/**
 * Texto de erros e avisos do cálculo como a página mostra: com os termos do
 * formulário e vírgula decimal. O núcleo manda código e números (D34).
 *
 * Os arredondamentos são os do gerar.py (`fixo`, `geral`), para o número na
 * tela ser o mesmo da lista de peças.
 */
import type { Aviso, ErroCalculado } from "../nucleo/calculo/erros";
import { fixo, geral } from "../nucleo/calculo/python";
import { escreverNumero } from "./modelo-formulario";

function comVirgula(texto: string): string {
  return texto.replace(".", ",");
}

/** Número arredondado como no gerar.py, com vírgula decimal. */
function n(valor: number, casas: number): string {
  return comVirgula(fixo(valor, casas));
}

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
        `Com vento de ${comVirgula(geral(aviso.valores.pressao))} Pa e lâminas fechadas, cada cabo ` +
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
