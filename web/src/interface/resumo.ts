/**
 * Resumo, custo e compra do forro a partir da geometria calculada: o que
 * `lista_pecas.md` do gerar.py traz e que depende só de `g`. Sem DOM. Ver D35.
 * O filamento depende das peças geradas: entra quando o pacote zip as mediu.
 *
 * As contas feitas aqui (fora do `calcular()`) são as de `escrever_lista()` do
 * gerar.py; o teste confere cada item contra as listas gravadas pelo Blender.
 */
import type { FilamentoDaLista } from "../exportacao/lista";
import type { Geometria } from "../nucleo/calcular";
import { RENDIMENTO_ROLDANA } from "../nucleo/calculo/estimativas";
import { graus } from "../nucleo/calculo/python";
import { contar, numero, numeroCurto, reais } from "./numeros";

export interface ItemDoResumo {
  /** Estável; os testes e a página identificam o item por ele. */
  readonly id: string;
  readonly rotulo: string;
  readonly valor: string;
}

export interface GrupoDoResumo {
  readonly id: string;
  readonly titulo: string;
  readonly itens: readonly ItemDoResumo[];
}

/**
 * Texto do custo de filamento enquanto não há medidas das peças desta
 * configuração: elas só existem depois de um pacote zip gerado.
 */
export const FILAMENTO_A_CALCULAR =
  "a calcular (depende do volume das peças): aparece aqui depois de gerar o pacote em " +
  "“Baixar tudo (zip)”";

/**
 * Os itens de filamento e de soma do grupo de custo. `filamento` vem de
 * `filamentoDaLista`/`filamentoDasMedidas` (a conta da lista do zip) e tem de
 * ser das peças desta mesma `g`; sem ele, o filamento fica a calcular e a
 * soma é só de forro e perfil.
 */
export function itensDoFilamento(
  g: Pick<Geometria, "preco_kg" | "custo_forro" | "custo_perfil">,
  filamento?: FilamentoDaLista,
): ItemDoResumo[] {
  if (filamento === undefined) {
    return [
      { id: "custo_filamento", rotulo: "Filamento", valor: FILAMENTO_A_CALCULAR },
      {
        id: "custo_parcial",
        rotulo: "Forro + perfil, sem filamento",
        valor: reais(g.custo_forro + g.custo_perfil),
      },
    ];
  }
  return [
    {
      id: "custo_filamento",
      rotulo: "Filamento",
      valor:
        `${numero(filamento.total_kg, 2)} kg a ${reais(g.preco_kg)} por kg = ` +
        reais(filamento.custo),
    },
    {
      id: "custo_total",
      rotulo: "Forro + perfil + filamento",
      valor: reais(filamento.custo_total),
    },
  ];
}

export function resumoDe(g: Geometria, filamento?: FilamentoDaLista): GrupoDoResumo[] {
  const n = numero;
  const item = (id: string, rotulo: string, valor: string): ItemDoResumo => ({ id, rotulo, valor });
  const n_est = g.est.length;

  const laminas: ItemDoResumo[] = [
    item("laminas", "Lâminas", String(g.n_lam)),
    item(
      "tira",
      "Tira de forro",
      `${numeroCurto(g.c)} × ${numeroCurto(g.t)} mm, cortada com ${n(g.Lf, 0)} mm`,
    ),
    item("passo", "Passo entre lâminas", `${n(g.passo, 2)} mm`),
    item(
      "inclinacao",
      "Inclinação",
      `de 0° (aberta) a ${n(graus(g.fech), 0)}° (fechada, sobreposição de ${n(g.sobrep, 1)} mm)`,
    ),
    item("sol", "Sol direto barrado a partir de", `${n(g.ang_sol, 0)}° de inclinação`),
    item(
      "fresta",
      "Passagem de ar, aberta",
      `${n(g.fresta, 1)} mm livres por passo (${n((100 * g.fresta) / g.passo, 0)}% do passo)`,
    ),
    item(
      "estacoes",
      "Estações por lâmina",
      `${n_est}, das quais ${g.ncabos} com cabo guia; ` +
        `apoios contra o vento a cada ${n(g.vao_vento, 0)} mm`,
    ),
  ];

  const menos = Math.min(g.afast - g.afast_min, g.canal - 3.5 - g.ponta_max);
  const mais = g.engate_min - 4;
  const estrutura: ItemDoResumo[] = [
    item(
      "guias",
      "Guias",
      `perfil U de ${numeroCurto(g.u_larg)} × ${numeroCurto(g.u_alt)} × ${numeroCurto(g.u_par)} mm, ` +
        `${g.n_sup} suportes por lado; pino com ${n(g.folga_pino, 2)} mm de folga por lado`,
    ),
    item(
      "travessa",
      "Travessa",
      `${contar(g.nt, "segmento", "segmentos")} de ${n(g.Ltseg, 1)} mm`,
    ),
    item(
      "recolhida",
      "Recolhida",
      `pilha de ${n(g.pilha, 0)} mm; do topo do vão à base da pilha ${n(g.obstrucao, 0)} mm ` +
        `(${n((100 * g.obstrucao) / g.H, 1)}% da altura)`,
    ),
    item(
      "fresta_inferior",
      "Fresta sob a lâmina inferior, fechada",
      `cerca de ${n(g.z0 - g.meia + 3, 0)} mm`,
    ),
    item("profundidade", "Profundidade ocupada", `${n(g.prof, 0)} mm`),
    item(
      "ajuste",
      "Ajuste de largura do vão",
      `de ${n(g.W - 2 * menos, 0)} a ${n(g.W + 2 * mais, 0)} mm, pelos parafusos de pressão`,
    ),
    item(
      "dilatacao",
      "Dilatação da lâmina",
      `${n(g.dilat, 1)} mm entre frio e sol pleno; montar em temperatura amena deixando ` +
        `${n(g.folga_p, 1)} mm entre cada ponteira e a boca do perfil U`,
    ),
  ];

  const esforcos: ItemDoResumo[] = [
    item(
      "flecha",
      "Flecha estimada da lâmina",
      `${n(g.flecha_peso, 1)} mm por peso próprio (aberta), ${n(g.flecha_vento, 1)} mm ` +
        `por vento de ${numeroCurto(g.pressao_vento)} Pa (fechada); sem fluência`,
    ),
  ];
  if (g.ncabos !== 0) {
    esforcos.push(
      item(
        "cabo",
        "Cabo guia",
        `com ${numeroCurto(g.tensao)} N de tensão, cede cerca de ${n(g.flecha_cabo, 0)} mm no meio ` +
          `da altura com vento de ${numeroCurto(g.pressao_vento)} Pa e lâminas fechadas`,
      ),
      item(
        "carga_dos_cabos",
        "Carga permanente dos cabos na verga e no peitoril",
        `${numeroCurto(g.ncabos * g.tensao)} N no total`,
      ),
    );
  }
  esforcos.push(
    item(
      "peso",
      "Peso da cortina e puxada",
      `${n(g.massa_cortina, 1)} kg; para recolher, cerca de ${n(g.forca_puxar, 0)} kgf direto ou ` +
        `${n(g.forca_puxar / 2 / RENDIMENTO_ROLDANA, 0)} kgf com moitão 2:1`,
    ),
  );

  const custo: ItemDoResumo[] = [
    item(
      "custo_forro",
      "Forro de PVC",
      `${contar(g.caixas, "caixa", "caixas")} a ${reais(g.preco_caixa)} = ${reais(g.custo_forro)}`,
    ),
    item(
      "custo_perfil",
      "Perfil U de alumínio",
      `${contar(g.barras, "barra", "barras")} a ${reais(g.preco_barra)} = ${reais(g.custo_perfil)}`,
    ),
    ...itensDoFilamento(g, filamento),
  ];

  const porRegua = g.pedacos * g.tiras;
  const compra: ItemDoResumo[] = [
    item(
      "reguas",
      "Comprar",
      `${contar(g.reguas, "régua", "réguas")} de ${numeroCurto(g.regua_larg)} × ` +
        `${numeroCurto(g.regua_comp)} × ${numeroCurto(g.t)} mm ` +
        `(${contar(g.caixas, "caixa", "caixas")} de ${g.reguas_caixa})`,
    ),
    item(
      "corte",
      "Cortar cada régua",
      `em ${contar(g.pedacos, "pedaço", "pedaços")} de ${n(g.Lf, 0)} mm; ` +
        `sobra ${n(g.regua_comp - g.pedacos * (g.Lf + 3), 0)} mm por régua`,
    ),
  ];
  if (g.tiras > 1) {
    compra.push(
      item(
        "tiras",
        "Cortar cada pedaço no comprimento",
        `em ${g.tiras} tiras de ${numeroCurto(g.c)} mm de largura, tirando o macho e a aba de pregar`,
      ),
      item(
        "arremate",
        "Borda cortada",
        `fica aberta: fechar com arremate em U de forro de ${numeroCurto(g.t)} mm ` +
          `(cerca de ${n((g.n_lam * g.Lf) / 1000, 0)} m) ou com fita de alumínio`,
      ),
    );
  }
  compra.push(
    item(
      "rendimento",
      "Rendimento",
      `${contar(porRegua, "lâmina", "lâminas")} por régua; ` +
        `${contar(g.reguas * porRegua - g.n_lam, "lâmina", "lâminas")} de reserva`,
    ),
    item(
      "passadores",
      "Passadores em cada tira, da ponta esquerda até a fenda dos cordões",
      `${g.est.map(([x]) => n(x - g.xe - g.pf - 0.5, 0)).join(", ")} mm`,
    ),
    item(
      "pintura",
      "Pintura (opcional, só cor clara)",
      `${n((2 * g.n_lam * g.c * g.Lf) / 1e6, 1)} m² somando as duas faces`,
    ),
  );

  return [
    { id: "laminas", titulo: "Lâminas", itens: laminas },
    { id: "estrutura", titulo: "Guias, travessa e folgas", itens: estrutura },
    { id: "esforcos", titulo: "Vento e peso", itens: esforcos },
    { id: "custo", titulo: "Custo estimado", itens: custo },
    { id: "compra", titulo: "Forro de PVC: compra e corte", itens: compra },
  ];
}
