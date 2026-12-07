"""Gerador parametrico de persiana externa com laminas inteiras de forro de PVC.

Uso:
    blender --background --factory-startup --python-exit-code 1 \
            --python gerar.py -- config.json

Todas as medidas em milimetros. Cada peca impressa e modelada ja na
orientacao de impressao (Z = eixo vertical da impressora).

Eixos da montagem: X = largura do vao, Y = profundidade (+Y = interior),
Z = altura.

Mecanismo: cada lamina e uma tira de forro de PVC que atravessa o vao
inteiro. Nas pontas, uma ponteira impressa com pino redondo corre dentro de
um perfil U de aluminio comprado pronto, preso a parede por suportes
impressos. Ao longo da lamina ha estacoes: em cada uma, um passador
impresso colado na tira recebe os dois cordoes de espacamento (um por
borda) e tem rasgos por onde passam o cordao de elevacao e, nas estacoes
intermediarias, um cabo de aco tensionado entre a verga e o peitoril, que
segura a lamina contra o vento. Na travessa, cada estacao tem um tambor no
eixo de inclinacao e uma roldana que desvia o cordao de elevacao; todos os
cordoes de elevacao saem por uma roldana na ponta esquerda e descem junto
ao batente.
"""

import glob
import json
import math
import os
import struct
import sys
from types import SimpleNamespace

import bmesh
import bpy
from mathutils import Matrix, Vector

SEGMENTOS = 48
EIXO_X = dict(eu=(0, 1, 0), ev=(0, 0, 1), ew=(1, 0, 0))  # perfil YZ extrudado em X

AVISOS = []
TRABALHO = None  # colecao onde as pecas sao construidas


def erro(mensagem):
    print("ERRO: " + mensagem)
    raise SystemExit(1)


def aviso(mensagem):
    print("AVISO: " + mensagem)
    AVISOS.append(mensagem)


# --------------------------------------------------------------------------
# Configuracao
# --------------------------------------------------------------------------

LIMITES = {
    ("vao", "largura"): (200, 6000),
    ("vao", "altura"): (300, 4000),
    ("vao", "profundidade"): (20, 1000),
    ("vao", "cabos"): (0, 7),
    ("impressora", "mesa"): (100, 1000),
    ("impressora", "comprimento_max_peca"): (100, 1000),
    ("impressora", "casca_mm"): (0.4, 5),
    ("impressora", "preenchimento_percentual"): (0, 100),
    ("impressora", "perda_percentual"): (0, 100),
    ("material", "densidade_g_cm3"): (0.5, 3),
    ("material", "preco_kg"): (0, 100000),
    ("lamina", "largura"): (40, 250),
    ("lamina", "espessura"): (4, 15),
    ("lamina", "casca_mm"): (0.2, 2),
    ("lamina", "massa_kg_m2"): (0.5, 6),
    ("lamina", "modulo_elasticidade_mpa"): (500, 10000),
    ("lamina", "dilatacao_mm_m_c"): (0.01, 0.15),
    ("lamina", "variacao_temperatura_c"): (0, 80),
    ("lamina", "angulo_fechada_graus"): (45, 80),
    ("lamina", "sobreposicao_min"): (1, 100),
    ("lamina", "regua_largura"): (40, 500),
    ("lamina", "regua_comprimento"): (500, 8000),
    ("lamina", "reguas_por_caixa"): (1, 100),
    ("lamina", "preco_caixa"): (0, 100000),
    ("ponteira", "parede"): (0.6, 3),
    ("ponteira", "fundo"): (0.8, 4),
    ("ponteira", "bolso"): (8, 40),
    ("ponteira", "pino_diametro"): (5, 14),
    ("ponteira", "pino_comprimento"): (6, 30),
    ("passador", "orelha"): (3.5, 12),
    ("guia", "perfil_largura"): (8, 30),
    ("guia", "perfil_altura"): (14, 60),
    ("guia", "perfil_parede"): (0.8, 3),
    ("guia", "barra_comprimento"): (1000, 7000),
    ("guia", "preco_barra"): (0, 100000),
    ("guia", "suporte_parede"): (1.6, 8),
    ("guia", "suporte_fundo"): (3, 10),
    ("cabo", "diametro"): (1, 4),
    ("cabo", "tensao_n"): (100, 2000),
    ("fixacao", "afastamento_nominal"): (4, 25),
    ("fixacao", "parafuso_parede_diametro"): (3, 8),
    ("fixacao", "parafuso_pressao_diametro"): (4, 8),
    ("fixacao", "porca_chave"): (6, 16),
    ("fixacao", "porca_altura"): (2, 8),
    ("travessa", "altura"): (30, 100),
    ("travessa", "parede"): (2, 6),
    ("travessa", "folga_topo"): (0, 20),
    ("travessa", "eixo_diametro"): (5, 12),
    ("cordoes", "espacamento_diametro"): (0.8, 2.5),
    ("cordoes", "elevacao_diametro"): (1.5, 4),
    ("barra_inferior", "lastro_kg_m"): (0, 5),
    ("barra_inferior", "lastro_espessura"): (0, 30),
    ("folgas", "encaixe"): (0.05, 0.6),
    ("folgas", "pilha"): (0.1, 2),
    ("vento", "pressao_pa"): (0, 2000),
}

# Rendimento de uma roldana impressa girando sobre parafuso (atrito no eixo).
RENDIMENTO_ROLDANA = 0.88


def carregar_config(caminho):
    try:
        with open(caminho, encoding="utf-8-sig") as arquivo:
            c = json.load(arquivo)
    except (OSError, json.JSONDecodeError) as e:
        erro(f"nao foi possivel ler {caminho}: {e}")
    for (secao, chave), (minimo, maximo) in LIMITES.items():
        if not isinstance(c.get(secao), dict) or chave not in c[secao]:
            erro(f"config sem o campo {secao}.{chave}")
        valor = c[secao][chave]
        if isinstance(valor, bool) or not isinstance(valor, (int, float)):
            erro(f"{secao}.{chave} deve ser numero")
        if not minimo <= valor <= maximo:
            erro(f"{secao}.{chave} = {valor} fora do intervalo {minimo}..{maximo}")
    for secao, chave in (("vao", "cabos"), ("lamina", "reguas_por_caixa")):
        if not isinstance(c[secao][chave], int):
            erro(f"{secao}.{chave} deve ser numero inteiro")
    nome = c.get("nome")
    if not isinstance(nome, str) or not nome or any(ch in nome for ch in '\\/:*?"<>|. '):
        erro("nome deve ser texto simples, sem espacos nem caracteres de caminho")
    return c


def calcular(c):
    """Deriva toda a geometria a partir da configuracao."""
    g = SimpleNamespace()
    g.nome = c["nome"]
    g.W, g.H, g.D = c["vao"]["largura"], c["vao"]["altura"], c["vao"]["profundidade"]
    g.ncabos = c["vao"]["cabos"]
    g.m = g.ncabos + 1                          # vaos entre apoios contra o vento
    g.mesa = c["impressora"]["mesa"]
    g.lmax = c["impressora"]["comprimento_max_peca"]
    if g.lmax > g.mesa - 10:
        erro("impressora.comprimento_max_peca deve ser no maximo mesa - 10")
    g.dens = c["material"]["densidade_g_cm3"]
    g.preco_kg = c["material"]["preco_kg"]
    g.casca = c["impressora"]["casca_mm"]
    g.infill = c["impressora"]["preenchimento_percentual"] / 100
    g.perda = c["impressora"]["perda_percentual"] / 100
    g.folga = c["folgas"]["encaixe"]
    g.pressao_vento = c["vento"]["pressao_pa"]

    la = c["lamina"]
    g.c, g.t = la["largura"], la["espessura"]
    g.forro_casca, g.forro_m2 = la["casca_mm"], la["massa_kg_m2"]
    g.E = la["modulo_elasticidade_mpa"]
    g.fech = math.radians(la["angulo_fechada_graus"])
    g.regua_larg, g.regua_comp = la["regua_largura"], la["regua_comprimento"]
    g.reguas_caixa, g.preco_caixa = la["reguas_por_caixa"], la["preco_caixa"]
    if g.forro_casca * 2 >= g.t:
        erro("lamina.casca_mm deve ser menor que metade de lamina.espessura")
    # Quanto a lamina inteira cresce e encolhe entre o dia mais frio e o sol pleno.
    g.dilat = la["dilatacao_mm_m_c"] * g.W / 1000 * la["variacao_temperatura_c"]

    cd = c["cordoes"]
    g.cord_esp, g.cord_elev = cd["espacamento_diametro"], cd["elevacao_diametro"]
    g.cabo, g.tensao = c["cabo"]["diametro"], c["cabo"]["tensao_n"]

    # Ponteira: luva que fecha os alveolos da ponta da tira, com pino no eixo.
    po = c["ponteira"]
    g.pp, g.pf, g.bolso = po["parede"], po["fundo"], po["bolso"]
    g.pino, g.pino_comp = po["pino_diametro"], po["pino_comprimento"]
    g.fw = 0.3                                  # folga lateral da tira no bolso
    g.tp = g.t + 2 * g.folga + 2 * g.pp         # espessura externa de ponteira e passador
    g.hb_p = g.pf + g.bolso                     # comprimento do corpo da ponteira
    g.wp = g.c / 2 + g.fw + g.pp                # meia largura externa da ponteira
    if g.pino > g.tp - 1:
        erro("ponteira.pino_diametro deve ser pelo menos 1 mm menor que a espessura da ponteira")
    g.passo_pilha = g.tp + c["folgas"]["pilha"]

    # Passador: anel colado na tira em cada estacao. As orelhas recebem os
    # cordoes de espacamento; duas placas levam os rasgos do cordao de
    # elevacao e do cabo guia.
    g.orelha = c["passador"]["orelha"]
    g.wy = g.c / 2 + g.fw + g.orelha            # meia largura externa (raio de giro)
    g.entalhe = g.orelha - 1                    # profundidade da fenda do cordao
    g.r_cord = g.wy - g.entalhe + g.cord_esp / 2
    g.anel = 10.0
    g.desvio = 3.5                              # cordao e cabo ficam a +/- isto do eixo da lamina
    g.y_cord, g.y_cabo = g.desvio, -g.desvio
    g.rasgo_cord = g.cord_elev + 1.2 + g.dilat / 2   # largura dos rasgos, ao longo da lamina
    g.rasgo_cabo = g.cabo + 1.0 + g.dilat / 2
    g.dx_cord = 2.8 + g.rasgo_cord / 2          # a partir da fenda dos cordoes de espacamento
    g.dx_cabo = g.dx_cord + g.rasgo_cord / 2 + 1.8 + g.rasgo_cabo / 2
    g.pass_comp = g.anel / 2 + g.dx_cabo + g.rasgo_cabo / 2 + 2.5

    # Guia: perfil U de aluminio do varejo, com a boca para o centro do vao.
    gu = c["guia"]
    g.u_larg, g.u_alt, g.u_par = gu["perfil_largura"], gu["perfil_altura"], gu["perfil_parede"]
    g.barra_comp, g.preco_barra = gu["barra_comprimento"], gu["preco_barra"]
    g.canal = g.u_alt - g.u_par                 # profundidade interna do canal
    g.canal_larg = g.u_larg - 2 * g.u_par       # largura interna do canal
    g.folga_pino = (g.canal_larg - g.pino) / 2
    if g.folga_pino < 0.25:
        erro(f"ponteira.pino_diametro deve ser no maximo {g.canal_larg - 0.5:.1f} para este perfil U")
    if g.folga_pino > 1.0:
        aviso(f"pino com {g.folga_pino:.1f} mm de folga por lado no perfil U: vai bater com vento; "
              "aumente ponteira.pino_diametro")
    g.folga_p = 1.5 + g.dilat / 2               # face da ponteira ate a boca do canal, na temperatura media
    g.engate_min = g.pino_comp - g.folga_p - g.dilat / 2   # pino dentro do canal, no frio
    g.ponta_max = g.pino_comp - g.folga_p + g.dilat / 2    # ponta do pino dentro do canal, no calor
    if g.engate_min < 5:
        erro(f"ponteira.pino_comprimento deve ser >= {math.ceil(5 + g.folga_p + g.dilat / 2)}: "
             "com a dilatacao da lamina o pino sairia do canal no frio")
    if g.ponta_max > g.canal - 3.5:
        erro("guia.perfil_altura pequena: no calor o pino encostaria no parafuso do fundo do canal")

    # Suporte impresso que abraca o perfil U e leva os parafusos de parede e de pressao.
    g.g_parede, g.g_fundo = gu["suporte_parede"], gu["suporte_fundo"]
    g.sup_bolso = min(12.0, g.u_alt - 6)        # quanto do perfil entra no suporte
    g.bolso_larg = g.u_larg + 2 * g.folga
    g.g_larg = g.bolso_larg + 2 * g.g_parede
    g.g_alt = g.g_fundo + g.sup_bolso
    g.sup_comp = 44.0
    g.ressalto = 4.0                            # ressalto da porca de pressao

    fx = c["fixacao"]
    g.afast = fx["afastamento_nominal"]
    g.d_parede, g.d_pressao = fx["parafuso_parede_diametro"], fx["parafuso_pressao_diametro"]
    g.porca_chave, g.porca_alt = fx["porca_chave"], fx["porca_altura"]
    g.boss = g.porca_chave + 6                  # ressalto redondo da porca, ao lado do bolso
    g.yf = g.g_larg / 2 + g.boss / 2 - 1        # linha dos parafusos, nas abas do suporte
    g.g_base = 2 * (g.yf + g.boss / 2 + 0.5)    # largura da base do suporte
    g.sapata_esp = 3.0
    g.afast_min = g.sapata_esp + 0.5
    if g.afast < g.afast_min + 1:
        erro(f"fixacao.afastamento_nominal deve ser >= {g.afast_min + 1:.1f}")
    if g.porca_alt + 0.3 > g.g_fundo + g.ressalto - 2:
        erro("porca de pressao alta demais para guia.suporte_fundo")

    # Travessa: calha superior. Do lado externo ficam eixo e tambores; do lado
    # interno, o corredor dos cordoes de elevacao com as roldanas.
    tr = c["travessa"]
    g.tr_alt, g.tr_parede, g.folga_topo = tr["altura"], tr["parede"], tr["folga_topo"]
    g.eixo = tr["eixo_diametro"]
    g.tr_bloco = 12.0                           # mancal macico do eixo
    g.tr_piso = 4.0                             # espessura do espalhador, que sobe acima do fundo
    g.tr_folga_ponta = 0.5
    g.tr_lingua = 10.0                          # lingua que entra no canal do perfil U
    g.lingua_larg = g.canal_larg - 0.6
    g.z_lingua = g.tr_alt - 12.0
    if g.tr_lingua - g.tr_folga_ponta > g.canal - 3:
        erro("guia.perfil_altura pequena para a lingua da travessa")
    curso = g.r_cord * math.sin(g.fech)         # quanto cada borda sobe ou desce ao fechar
    g.tamb_nucleo = max(28.0, math.ceil(2 * curso / math.radians(170)))
    g.tamb_flange = g.tamb_nucleo + 6
    g.z_eixo = max(g.tr_parede, g.tr_piso) + g.tamb_flange / 2 + 1
    if g.tr_alt < g.z_eixo + g.tamb_flange / 2 + 1:
        erro(f"travessa.altura deve ser >= {math.ceil(g.z_eixo + g.tamb_flange / 2 + 1)} para caber o tambor")
    g.rold_larg, g.rold_flange, g.rold_sulco = 8.4, 14.0, 9.0
    g.r_rold = g.rold_sulco / 2 + g.cord_elev / 2      # raio da linha de centro do cordao
    g.z_rold = max(g.tr_parede, g.tr_piso) + 0.8 + g.rold_flange / 2
    g.meio_rold = g.rold_larg / 2 + 0.2         # meia distancia entre as bochechas
    g.boch_ext, g.boch_int = 3.6, 2.4           # bochechas da roldana (lado do eixo, lado interno)
    g.y_eixo = g.y_cord - g.meio_rold - g.boch_ext - 0.8 - g.tamb_flange / 2
    g.Y0 = g.y_eixo - g.tamb_flange / 2 - 1     # faces internas das paredes da travessa
    g.y_saida = g.u_larg / 2 + 0.7 + g.meio_rold       # plano da roldana de saida, ao lado do perfil U
    g.Y1 = max(g.y_saida + g.meio_rold, g.y_cord + g.meio_rold + g.boch_int + 0.5)
    g.z_janela = g.z_eixo + g.tamb_nucleo / 2   # altura em que o cordao interno chega ao tambor
    if g.z_janela - 5 < g.z_rold + g.r_rold + 4 * g.cord_elev:
        erro("travessa.altura pequena: os cordoes de elevacao cruzariam o cordao de inclinacao")
    g.espalha = g.r_cord + 6                    # meia largura do espalhador dos cordoes
    if g.r_cord - g.cord_esp / 2 - 2 < max(-(g.Y0 - g.tr_parede), g.Y1 + g.tr_parede):
        erro("lamina estreita demais: os cordoes de espacamento cairiam dentro da travessa")

    g.lastro_kg_m = c["barra_inferior"]["lastro_kg_m"]
    g.lastro_esp = c["barra_inferior"]["lastro_espessura"]

    # Largura: afastamento, suporte e perfil U nas duas paredes; a lamina vai de canal a canal.
    g.x0 = g.afast + g.g_fundo                  # costas do perfil U esquerdo
    g.boca = g.x0 + g.u_alt                     # boca do perfil U esquerdo (g.canal e a profundidade interna)
    interno = g.W - 2 * g.x0
    g.Wm = interno / g.m                        # distancia entre apoios contra o vento
    g.Lp = g.W - 2 * g.boca - 2 * g.folga_p     # lamina montada, entre faces das ponteiras
    g.Lf = g.Lp - 2 * g.pf - 1.0                # comprimento de corte da tira de forro
    g.Lt = g.W - 2 * g.boca - 2 * g.tr_folga_ponta
    g.xe = g.boca + g.folga_p                   # face da ponteira esquerda
    g.xd = g.W - g.xe
    g.xtr0 = g.boca + g.tr_folga_ponta          # inicio da travessa
    g.balanco = 120.0                           # da ponta da lamina ate a primeira estacao
    if g.Lf < 2 * g.balanco + 150:
        erro("vao estreito demais para este projeto")
    if g.Lf + 3 > g.regua_comp:
        erro(f"a lamina inteira ({g.Lf:.0f} mm) nao cabe na regua de forro; confira lamina.regua_comprimento")

    # Estacoes: (X da fenda dos cordoes de espacamento, tem cabo guia).
    g.est = [(g.xe + g.balanco, False)]
    g.est += [(g.x0 + k * g.Wm - g.dx_cabo, True) for k in range(1, g.m)]
    g.est.append((g.xd - g.balanco, False))
    g.pe, g.pd = 15.5, g.dx_cabo + 7.0          # o que cada estacao ocupa na travessa, antes e depois
    for (xa, _), (xb, _) in zip(g.est, g.est[1:]):
        if xb - xa < g.pe + g.pd + 20:
            erro("estacoes proximas demais; reduza vao.cabos")
    g.est_local = [(x - g.xtr0, cabo) for x, cabo in g.est]
    if g.est_local[0][0] - g.pe < g.tr_bloco + 20 or g.est_local[-1][0] + g.pd > g.Lt - g.tr_bloco - 1:
        erro("vao estreito demais para as estacoes das pontas")

    # Altura.
    g.Hg = g.H - g.folga_topo
    g.z_tr = g.Hg - g.tr_alt
    g.meia = g.wy * math.sin(g.fech) + g.tp / 2 * math.cos(g.fech) + 3   # folga para girar
    g.z_ancora = 15.0 if g.ncabos else 0.0      # ferragem do cabo deitada no peitoril
    g.z0 = g.meia + max(g.lastro_esp, g.z_ancora)    # eixo da lamina inferior, baixada
    passo_max = g.c * math.sin(g.fech) - la["sobreposicao_min"]
    util = g.z_tr - g.meia - g.z0
    if passo_max < g.tp + 5:
        erro("lamina.sobreposicao_min grande demais para a largura da lamina")
    if util < 3 * passo_max:
        erro("vao baixo demais para este projeto")
    g.n = math.ceil(util / passo_max)           # intervalos; sao n + 1 laminas
    g.passo = util / g.n
    g.sobrep = g.c * math.sin(g.fech) - g.passo
    g.fresta = g.passo - g.tp                   # passagem de ar com laminas horizontais
    g.ang_sol = math.degrees(math.asin(min(1.0, g.passo / g.c)))
    g.n_lam = g.n + 1

    # Suportes do perfil U: um embaixo, um logo abaixo da travessa, os demais entre eles.
    z_baixo, z_cima = 6.0, g.z_tr - 6 - g.sup_comp
    if z_cima - z_baixo < g.sup_comp + 20:
        erro("vao baixo demais para os suportes da guia")
    g.n_sup = max(2, math.ceil((z_cima - z_baixo) / 450) + 1)
    g.sup_z = [z_baixo + i * (z_cima - z_baixo) / (g.n_sup - 1) for i in range(g.n_sup)]
    g.barras = math.ceil(2 / max(1, int(g.barra_comp // (g.Hg + 3))))
    if g.barra_comp < g.Hg:
        erro("guia.barra_comprimento menor que a altura da guia")
    g.custo_perfil = g.barras * g.preco_barra

    # Travessa em segmentos que cabem na mesa, com as emendas longe das estacoes.
    g.luva_comp = 40.0
    margem = g.luva_comp / 2 + 2
    g.nt = None
    nt = math.ceil(g.Lt / (g.lmax - g.tr_lingua))
    for tentativa in range(nt, nt + 10):
        seg = g.Lt / tentativa
        if seg < 90:
            break
        if all(not (x - g.pe - margem < j * seg < x + g.pd + margem)
               for j in range(1, tentativa) for x, _ in g.est_local):
            g.nt = tentativa
            break
    if g.nt is None:
        erro("nao achei divisao da travessa com emendas longe das estacoes; "
             "mude impressora.comprimento_max_peca ou vao.cabos")
    g.Ltseg = g.Lt / g.nt

    # Cortina recolhida: lamina inferior no alto, as demais empilhadas sobre ela.
    g.subida = g.n * (g.passo - g.passo_pilha)
    g.pilha = (g.n + 1) * g.passo_pilha
    g.obstrucao = g.H - (g.z0 + g.subida - g.tp / 2 - g.lastro_esp)

    # Compra e corte do forro.
    g.pedacos = int(g.regua_comp // (g.Lf + 3))  # 3 mm de serra por corte
    g.tiras = int(g.regua_larg // g.c)
    if g.pedacos < 1 or g.tiras < 1:
        erro("a regua de forro e menor que a lamina; confira lamina.regua_* e lamina.largura")
    g.reguas = math.ceil(g.n_lam / (g.pedacos * g.tiras))
    g.caixas = math.ceil(g.reguas / g.reguas_caixa)
    g.custo_forro = g.caixas * g.preco_caixa

    # Estimativas estruturais (viga biapoiada entre apoios vizinhos, sem
    # fluencia): so as duas cascas da tira oca contam para a inercia.
    inercia = 2 * g.c * g.forro_casca * ((g.t - g.forro_casca) / 2) ** 2
    q_peso = g.forro_m2 * g.c * 1e-6 * 9.81
    q_vento = g.pressao_vento * 1e-6 * g.passo
    xs = [x for x, _ in g.est]
    g.vao_peso = max(b - a for a, b in zip(xs, xs[1:]))       # entre cordoes de espacamento
    apoios = [g.boca] + [x + g.dx_cabo for x, cabo in g.est if cabo] + [g.W - g.boca]
    g.vao_vento = max(b - a for a, b in zip(apoios, apoios[1:]))   # entre pinos e cabos
    k = 5 / (384 * g.E * inercia)
    g.flecha_peso = k * q_peso * g.vao_peso ** 4     # lamina horizontal
    g.flecha_vento = k * q_vento * g.vao_vento ** 4  # lamina fechada, vento de frente
    if g.flecha_vento > g.passo / 3:
        aviso(f"flecha por vento estimada {g.flecha_vento:.1f} mm por lamina fechada; aumente vao.cabos")
    if g.flecha_peso > g.passo / 10:
        aviso(f"flecha por peso proprio estimada {g.flecha_peso:.1f} mm; aumente vao.cabos")
    if g.fresta < 10:
        aviso(f"passagem de ar de apenas {g.fresta:.1f} mm com laminas abertas")

    # Cabo guia: cede no meio da altura sob o vento que as laminas fechadas recebem.
    g.flecha_cabo = 0.0
    if g.ncabos:
        altura_livre = g.z_tr / 1000
        carga = g.pressao_vento * g.Wm / 1000 * altura_livre          # N sobre um cabo
        g.flecha_cabo = carga * altura_livre / (8 * g.tensao) * 1000
        if g.flecha_cabo > 30:
            aviso(f"com vento de {g.pressao_vento:g} Pa e laminas fechadas cada cabo cede cerca de "
                  f"{g.flecha_cabo:.0f} mm no meio da altura: recolher a persiana antes de vento forte")

    # Peso a levantar e forca no cordao: cada cordao passa por duas roldanas.
    g.massa_lamina = g.forro_m2 * g.c * g.Lf * 1e-6 + 0.03   # tira mais ponteiras e passadores
    g.massa_cortina = g.n_lam * g.massa_lamina + g.lastro_kg_m * g.Lf / 1000
    g.forca_puxar = g.massa_cortina / RENDIMENTO_ROLDANA ** 2
    if g.forca_puxar > 6:
        aviso(f"puxada estimada de {g.forca_puxar:.0f} kgf para recolher a cortina de {g.massa_cortina:.1f} kg: "
              "montar um moitao 2:1 nos cordoes de elevacao (ver ferragens) para cair pela metade")

    y_min = min(-g.espalha, g.Y0 - g.tr_parede - 14)
    y_max = max(g.espalha, g.Y1 + g.tr_parede + 14)
    g.prof = y_max - y_min
    if g.prof > g.D:
        aviso(f"o conjunto ocupa {g.prof:.0f} mm de profundidade, mais que o vao ({g.D} mm); vai sobressair")
    return g


# --------------------------------------------------------------------------
# Primitivas
# --------------------------------------------------------------------------

def _objeto(bm, nome):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    malha = bpy.data.meshes.new(nome)
    bm.to_mesh(malha)
    bm.free()
    ob = bpy.data.objects.new(nome, malha)
    TRABALHO.objects.link(ob)
    return ob


def _aneis(aneis, nome="solido"):
    """Solido fechado a partir de aneis de vertices com a mesma contagem."""
    bm = bmesh.new()
    verts = [[bm.verts.new(p) for p in anel] for anel in aneis]
    bm.faces.new(verts[0])
    bm.faces.new(verts[-1])
    for a, b in zip(verts, verts[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    return _objeto(bm, nome)


def prisma(pts, d0, d1, origem=(0, 0, 0), eu=(1, 0, 0), ev=(0, 1, 0), ew=(0, 0, 1)):
    """Extruda o poligono pts (coordenadas u,v) ao longo de w, de d0 a d1."""
    o, eu, ev, ew = Vector(origem), Vector(eu), Vector(ev), Vector(ew)
    return _aneis([[o + eu * u + ev * v + ew * d for u, v in pts] for d in (d0, d1)])


def caixa(x0, x1, y0, y1, z0, z1):
    return prisma([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], z0, z1)


def tronco(d0, d1, p0, p1, lados=SEGMENTOS):
    """Tronco de cone de diametro d0 em p0 ate d1 em p1."""
    p0, p1 = Vector(p0), Vector(p1)
    w = (p1 - p0).normalized()
    u = w.orthogonal().normalized()
    v = w.cross(u)
    aneis = []
    for centro, d in ((p0, d0), (p1, d1)):
        aneis.append([centro + (u * math.cos(2 * math.pi * i / lados)
                                + v * math.sin(2 * math.pi * i / lados)) * (d / 2)
                      for i in range(lados)])
    return _aneis(aneis)


def cilindro(diametro, p0, p1, lados=SEGMENTOS):
    return tronco(diametro, diametro, p0, p1, lados)


def torneado(perfil, lados=SEGMENTOS):
    """Solido de revolucao em torno de Z a partir de pares (diametro, z) crescentes.

    Um solido so, em vez de unir troncos empilhados: bases de mesmo diametro
    coincidentes deixam arestas abertas na booleana seguinte.
    """
    return _aneis([[(d / 2 * math.cos(2 * math.pi * i / lados), d / 2 * math.sin(2 * math.pi * i / lados), z)
                    for i in range(lados)] for d, z in perfil])


def oblongo(largura, comprimento, cx, cy, z0, z1, eixo="x"):
    """Furo oblongo vertical, com o eixo maior em X ou em Y."""
    r = largura / 2
    a = (comprimento - largura) / 2
    pts = []
    for centro, inicio in ((a, -math.pi / 2), (-a, math.pi / 2)):
        for i in range(13):
            ang = inicio + math.pi * i / 12
            pts.append((centro + r * math.cos(ang), r * math.sin(ang)))
    if eixo == "x":
        pts = [(cx + p, cy + q) for p, q in pts]
    else:
        pts = [(cx - q, cy + p) for p, q in pts]
    return prisma(pts, z0, z1)


def booleana(ob, ferramentas, operacao):
    """Aplica UNION ou DIFFERENCE e descarta as ferramentas."""
    if not isinstance(ferramentas, (list, tuple)):
        ferramentas = [ferramentas]
    for ferramenta in ferramentas:
        mod = ob.modifiers.new("booleana", "BOOLEAN")
        mod.operation = operacao
        mod.object = ferramenta
        mod.solver = "EXACT"
        grafo = bpy.context.evaluated_depsgraph_get()
        nova = bpy.data.meshes.new_from_object(ob.evaluated_get(grafo))
        ob.modifiers.remove(mod)
        antiga = ob.data
        ob.data = nova
        bpy.data.meshes.remove(antiga)
        malha_ferramenta = ferramenta.data
        bpy.data.objects.remove(ferramenta)
        bpy.data.meshes.remove(malha_ferramenta)
    return ob


def unir(ob, ferramentas):
    return booleana(ob, ferramentas, "UNION")


def cortar(ob, ferramentas):
    return booleana(ob, ferramentas, "DIFFERENCE")


def perfil_u(largura, altura, parede, fundo):
    a, b = largura / 2, largura / 2 - parede
    return [(-a, 0), (a, 0), (a, altura), (b, altura), (b, fundo), (-b, fundo), (-b, altura), (-a, altura)]


# --------------------------------------------------------------------------
# Pecas
# --------------------------------------------------------------------------

def ponteira(g):
    """Luva da ponta da lamina. Impressa com a boca do bolso na mesa e o pino para cima.

    Coordenadas de impressao: X = largura da lamina, Y = espessura, Z = eixo da
    lamina (a tira entra por baixo).
    """
    h = g.hb_p
    ob = caixa(-g.wp, g.wp, -g.tp / 2, g.tp / 2, 0, h)
    cortar(ob, caixa(-(g.c / 2 + g.fw), g.c / 2 + g.fw,
                     -(g.t / 2 + g.folga), g.t / 2 + g.folga, -1, g.bolso))
    cone = min(g.pino + 3, g.tp - 1)   # menor que a espessura: nao tangencia as faces
    return unir(ob, torneado([(cone, h - 0.2), (g.pino, h + 1.2),
                              (g.pino, h + g.pino_comp - 1), (g.pino - 2, h + g.pino_comp)]))


def faixa_rasgo(g, y0, raio, sinal):
    """Trecho da largura da lamina que uma linha vertical varre numa das faces.

    A linha (cordao ou cabo) fica parada a y0 do eixo enquanto a lamina gira
    de aberta ate fechada. `sinal` escolhe a face: +1 a de cima, -1 a de
    baixo. Cobre da casca do forro ate a face externa do passador.
    """
    alturas = (g.t / 2 - g.forro_casca, g.tp / 2)
    minimo, maximo = math.inf, -math.inf
    for i in range(41):
        ang = g.fech * i / 40
        for h in alturas:
            centro = (y0 + sinal * h * math.sin(ang)) / math.cos(ang)
            minimo = min(minimo, centro - raio / math.cos(ang))
            maximo = max(maximo, centro + raio / math.cos(ang))
    return minimo - 0.5, maximo + 0.5


def passador(g):
    """Anel colado na tira em cada estacao, com duas placas de rasgos.

    Coordenadas de impressao: X = largura da lamina, Y = espessura (+Y = face
    de cima), Z = eixo da lamina. O anel fica na mesa; as placas sobem dele.
    """
    comp, anel = g.pass_comp, g.anel
    bx, by = g.c / 2 + g.fw, g.t / 2 + g.folga
    ob = caixa(-g.wy, g.wy, -g.tp / 2, g.tp / 2, 0, comp)
    cortar(ob, caixa(-bx, bx, -by, by, -1, comp + 1))
    faces = []
    for sinal in (1, -1):
        cordao = faixa_rasgo(g, g.y_cord, g.cord_elev / 2, sinal)
        cabo = faixa_rasgo(g, g.y_cabo, g.cabo / 2, sinal)
        placa = (min(cordao[0], cabo[0]) - 3, max(cordao[1], cabo[1]) + 3)
        if placa[0] < -bx + 2 or placa[1] > bx - 2:
            erro("lamina estreita demais para os rasgos do cordao de elevacao e do cabo")
        faces.append((sinal, cordao, cabo, placa))
    # Acima do anel sobram so as placas: primeiro saem orelhas e laterais...
    fora_esq = min(placa[0] for _, _, _, placa in faces)
    fora_dir = max(placa[1] for _, _, _, placa in faces)
    cortes = [caixa(-g.wy - 1, fora_esq, -g.tp, g.tp, anel, comp + 1),
              caixa(fora_dir, g.wy + 1, -g.tp, g.tp, anel, comp + 1)]
    # ...depois, em cada face, o que passa da placa, e os dois rasgos.
    for sinal, cordao, cabo, placa in faces:
        y0, y1 = (0, g.tp) if sinal > 0 else (-g.tp, 0)
        if placa[0] > fora_esq + 0.01:
            cortes.append(caixa(fora_esq - 1, placa[0], y0, y1, anel, comp + 1))
        if placa[1] < fora_dir - 0.01:
            cortes.append(caixa(placa[1], fora_dir + 1, y0, y1, anel, comp + 1))
        for faixa, dx, largura in ((cordao, g.dx_cord, g.rasgo_cord), (cabo, g.dx_cabo, g.rasgo_cabo)):
            z = anel / 2 + dx
            cortes.append(caixa(faixa[0], faixa[1], y0, y1, z - largura / 2, z + largura / 2))
    # Fendas de trava dos cordoes de espacamento, abertas para as bordas.
    boca, fundo = g.cord_esp + 0.7, max(g.cord_esp - 0.7, 0.6)
    zc = anel / 2
    for lado in (1, -1):
        x0, x1 = lado * (g.wy + 1), lado * (g.wy - g.entalhe)
        cortes.append(prisma([(zc - boca / 2, x0), (zc + boca / 2, x0),
                              (zc + fundo / 2, x1), (zc - fundo / 2, x1)],
                             -g.tp, g.tp, eu=(0, 0, 1), ev=(1, 0, 0), ew=(0, 1, 0)))
    return cortar(ob, cortes)


def forro(g):
    """Tira de forro, so para a montagem visual (nao e impressa)."""
    return caixa(0, g.Lf, -g.c / 2, g.c / 2, -g.t / 2, g.t / 2)


def suporte_guia(g):
    """Suporte de parede do perfil U, impresso com a base na mesa.

    Em cada aba, um parafuso de pressao (porca embutida) e um furo oblongo de
    parede, cruzados: os dois de pressao empurram, os dois de parede puxam.
    """
    comp = g.sup_comp
    B, a, b = g.g_base / 2, g.g_larg / 2, g.bolso_larg / 2
    f, h = g.g_fundo, g.g_alt
    perfil = [(-B, 0), (B, 0), (B, f), (a, f), (a, h), (b, h), (b, f),
              (-b, f), (-b, h), (-a, h), (-a, f), (-B, f)]
    ob = prisma(perfil, 0, comp, **EIXO_X)
    z_ressalto = f + g.ressalto
    sextavado = (g.porca_chave + 0.3) / math.cos(math.pi / 6)
    for x, lado in ((12.0, 1), (comp - 12.0, -1)):
        y = lado * g.yf
        unir(ob, cilindro(g.boss, (x, y, f - 0.2), (x, y, z_ressalto)))
        cortar(ob, [
            cilindro(sextavado, (x, y, -1), (x, y, g.porca_alt + 0.3), lados=6),
            cilindro(g.d_pressao + 0.5, (x, y, -1), (x, y, z_ressalto + 1)),
            oblongo(g.d_parede + 0.5, g.d_parede + 8.5, comp - x, y, -1, f + 1),
        ])
    # Parafuso que prende o perfil U, entrando pelo fundo do canal.
    return cortar(ob, cilindro(2.8, (comp / 2, 0, -1), (comp / 2, 0, f + 1)))


def posicao_orelha(g, comprimento, proibidos, alvo):
    """X da orelha de fixacao na verga mais perto de `alvo`, fora das zonas ocupadas."""
    melhor = None
    x = 16.0
    while x <= comprimento - 16.0:
        if all(not (a - 9 < x < b + 9) for a, b in proibidos):
            if melhor is None or abs(x - alvo) < abs(melhor - alvo):
                melhor = x
        x += 2.0
    if melhor is None:
        erro("segmento de travessa sem espaco para a orelha de fixacao na verga")
    return melhor


def travessa(g, comprimento, ponta_esq, ponta_dir, estacoes):
    """Calha superior, impressa com o fundo na mesa. Y = 0 e o eixo das laminas.

    `estacoes`: lista de (X da fenda dos cordoes de espacamento, tem cabo).
    """
    p, alt = g.tr_parede, g.tr_alt
    Y0, Y1 = g.Y0, g.Y1
    perfil = [(Y0 - p, 0), (Y1 + p, 0), (Y1 + p, alt), (Y1, alt), (Y1, p),
              (Y0, p), (Y0, alt), (Y0 - p, alt)]
    ob = prisma(perfil, 0, comprimento, **EIXO_X)
    r_eixo = g.eixo / 2 + 0.3
    ye, ze, zr = g.y_eixo, g.z_eixo, g.z_rold
    meio = g.meio_rold
    ll, tl, zl = g.lingua_larg, g.tr_lingua, g.z_lingua
    soma, cortes, proibidos = [], [], []

    def berco(xa, xb):
        """Mancal do eixo, aberto para cima."""
        cortes.append(cilindro(2 * r_eixo, (xa, ye, ze), (xb, ye, ze)))
        cortes.append(caixa(xa, xb, ye - r_eixo, ye + r_eixo, ze, alt + 1))

    if ponta_esq:
        y_bloco = g.y_saida - meio          # o bloco para antes da roldana de saida
        soma.append(caixa(0, g.tr_bloco, Y0 - 0.2, y_bloco, p - 0.2, alt))
        soma.append(caixa(-tl, 0.2, -ll / 2, ll / 2, 0, zl))
        cortes.append(cilindro(3.2, (-tl / 2, -ll, zl / 2), (-tl / 2, ll, zl / 2)))
        berco(6.0, g.tr_bloco + 0.5)
        # Roldana de saida: os cordoes de elevacao descem junto ao batente.
        xr = 4.0
        cortes.append(cilindro(2.6, (xr, y_bloco - 9, zr), (xr, y_bloco + 0.5, zr)))
        cortes.append(cilindro(3.4, (xr, Y1 - 0.5, zr), (xr, Y1 + p + 1, zr)))
        # Saidas do cordao de comando da inclinacao, para o interior.
        x = g.tr_bloco + 4.0
        for z in (ze - g.tamb_nucleo / 2, ze + g.tamb_nucleo / 2):
            cortes.append(cilindro(4.0, (x, Y1 - 1, z), (x, Y1 + p + 1, z)))
        proibidos.append((-50.0, g.tr_bloco + 22.0))
    if ponta_dir:
        x1 = comprimento
        soma.append(caixa(x1 - g.tr_bloco, x1, Y0 - 0.2, Y1 + 0.2, p - 0.2, alt))
        soma.append(caixa(x1 - 0.2, x1 + tl, -ll / 2, ll / 2, 0, zl))
        cortes.append(cilindro(3.2, (x1 + tl / 2, -ll, zl / 2), (x1 + tl / 2, ll, zl / 2)))
        berco(x1 - g.tr_bloco - 0.5, x1 - 6.0)
        proibidos.append((x1 - g.tr_bloco - 2, x1 + 50.0))

    for xn, tem_cabo in estacoes:
        proibidos.append((xn - g.pe, xn + g.pd))
        # Espalhador: leva os cordoes de espacamento ate as bordas das laminas.
        soma.append(caixa(xn - 11, xn + 11, -g.espalha, g.espalha, 0, g.tr_piso))
        # Mancal do eixo; nas estacoes com cabo, o cabo sobe por dentro dele.
        xb = xn + g.dx_cabo
        y_bloco = g.y_cabo + (g.cabo + 1.2) / 2 + 1.0
        soma.append(caixa(xb - 6, xb + 6, Y0 - 0.2, y_bloco, p - 0.2, alt))
        berco(xb - 6.5, xb + 6.5)
        if tem_cabo:
            cortes.append(cilindro(g.cabo + 1.2, (xb, g.y_cabo, -1), (xb, g.y_cabo, alt + 1)))
        # Roldana do cordao de elevacao, entre duas bochechas.
        xc = xn + g.dx_cord
        xr = xc - g.r_rold
        topo = zr + 14
        ya, yb = g.y_cord - meio, g.y_cord + meio
        soma.append(caixa(xr - 7, xr + 7, ya - g.boch_ext, ya, p - 0.2, topo))
        soma.append(caixa(xr - 7, xr + 7, yb, yb + g.boch_int, p - 0.2, topo))
        cortes.append(cilindro(g.cord_elev + 1.4, (xc, g.y_cord, -1), (xc, g.y_cord, g.tr_piso + 1)))
        cortes.append(cilindro(2.6, (xr, ya - g.boch_ext - 1, zr), (xr, ya + 0.5, zr)))
        cortes.append(cilindro(3.4, (xr, yb - 0.5, zr), (xr, yb + g.boch_int + 1, zr)))
        cortes.append(cilindro(7.0, (xr, Y1 - 0.5, zr), (xr, Y1 + p + 1, zr)))   # passagem da chave
        # Olhais dos cordoes de espacamento e janelas ate o tambor: o cordao
        # externo chega por baixo do tambor, o interno por cima.
        for lado in (1, -1):
            cortes.append(cilindro(g.cord_esp + 1.5, (xn, lado * g.r_cord, -1),
                                   (xn, lado * g.r_cord, g.tr_piso + 1)))
        cortes.append(caixa(xn - 4.5, xn + 3.5, Y0 - p - 1, Y0 + 1, g.tr_piso + 0.5, g.tr_piso + 9))
        cortes.append(caixa(xn - 4.5, xn + 3.5, Y1 - 1, Y1 + p + 1,
                            g.z_janela - 5, min(g.z_janela + 4, alt - 2.5)))

    # Orelhas parafusadas na verga, uma em cada parede. Elas sobem ate a
    # verga; o resto da travessa fica travessa.folga_topo abaixo.
    zt = alt + g.folga_topo
    for lado, alvo in ((-1, comprimento / 4), (1, 3 * comprimento / 4)):
        x = posicao_orelha(g, comprimento, proibidos, alvo)
        y_parede = Y0 - p if lado < 0 else Y1 + p
        ya, yb, yc = y_parede - lado * 0.2, y_parede + lado * 14, y_parede + lado * 7
        soma.append(prisma([(ya, zt - 24), (yb, zt - 10), (yb, zt), (ya, zt)], x - 7, x + 7, **EIXO_X))
        cortes.append(cilindro(g.d_parede + 0.5, (x, yc, zt - 25), (x, yc, zt + 1)))
        cortes.append(cilindro(10.5, (x, yc, zt - 30), (x, yc, zt - 6)))   # assento da cabeca
    unir(ob, soma)
    return cortar(ob, cortes)


def emenda_travessa(g, comprimento):
    """Calha interna colada na emenda entre dois segmentos de travessa."""
    largura = g.Y1 - g.Y0 - 2 * g.folga
    return prisma(perfil_u(largura, 8, 2, 2), 0, comprimento, **EIXO_X)


def tambor(g):
    """Tambor dos cordoes: gira com o eixo. Impresso com o eixo na vertical."""
    n, f = g.tamb_nucleo, g.tamb_flange
    ob = cilindro(f, (0, 0, 0), (0, 0, 1.5))
    unir(ob, [
        cilindro(n, (0, 0, 1.4), (0, 0, 5.6)),
        tronco(n, f, (0, 0, 5.5), (0, 0, 8.5)),
        cilindro(f, (0, 0, 8.4), (0, 0, 10)),
        cilindro(16, (0, 0, 9.9), (0, 0, 18)),
    ])
    x = -(g.eixo / 2 + n / 2) / 2  # entre o furo do eixo e a superficie
    return cortar(ob, [
        cilindro(g.eixo + 0.3, (0, 0, -1), (0, 0, 19)),
        cilindro(g.cord_esp + 0.8, (x, -f, 3.5), (x, f, 3.5)),   # passagem do cordao
        cilindro(3.4, (0, 0, 14), (10, 0, 14)),                  # parafuso de trava
    ])


def roldana(g):
    """Roldana do cordao de elevacao, com sulco em V. Impressa deitada."""
    f, s, w = g.rold_flange, g.rold_sulco, g.rold_larg
    rampa = (f - s) / 2
    ob = torneado([(f, 0), (f, 0.6), (s, 0.6 + rampa), (s, w - 0.6 - rampa), (f, w - 0.6), (f, w)])
    return cortar(ob, cilindro(3.4, (0, 0, -1), (0, 0, w + 1)))


def sapata(g):
    ob = cilindro(25, (0, 0, 0), (0, 0, g.sapata_esp))
    return cortar(ob, cilindro(g.d_pressao + 0.6, (0, 0, g.sapata_esp - 1.5), (0, 0, g.sapata_esp + 1)))


def cunho():
    """Cunho de parede para amarrar os cordoes."""
    perfil = [(-30, 0), (30, 0), (30, 4), (8, 4), (8, 14), (32, 14), (32, 20),
              (-32, 20), (-32, 14), (-8, 14), (-8, 4), (-30, 4)]
    ob = prisma(perfil, 0, 14)
    return cortar(ob, [cilindro(4.5, (x, -1, 7), (x, 5, 7)) for x in (-22, 22)])


# --------------------------------------------------------------------------
# Conjunto de pecas
# --------------------------------------------------------------------------

def construir(g):
    pecas = []  # (nome, objeto, quantidade, observacao)
    n_est = len(g.est)
    ferragens = SimpleNamespace(pressao=4 * g.n_sup, parede=4 * g.n_sup)

    pecas.append(("ponteira", ponteira(g), 2 * g.n_lam, "boca do bolso na mesa, pino para cima; colar na tira"))
    pecas.append(("passador", passador(g), n_est * g.n_lam,
                  "anel na mesa; enfiar na tira antes das ponteiras e colar em cada estacao"))
    pecas.append(("suporte_guia", suporte_guia(g), 2 * g.n_sup, "abraca o perfil U; base na mesa"))

    # Segmentos iguais (mesmas pontas e estacoes na mesma posicao) viram um STL so.
    grupos = {}
    g.seg_nome = []
    for k in range(g.nt):
        x_ini = k * g.Ltseg
        estacoes = tuple((round(x - x_ini, 3), cabo) for x, cabo in g.est_local
                         if x_ini <= x < x_ini + g.Ltseg)
        chave = (k == 0, k == g.nt - 1, estacoes)
        if chave not in grupos:
            grupos[chave] = [f"travessa_{len(grupos) + 1}", 0, []]
        grupos[chave][1] += 1
        grupos[chave][2].append(k + 1)
        g.seg_nome.append(grupos[chave][0])
    for (esq, dir_, estacoes), (nome, qtd, ordem) in grupos.items():
        partes = []
        if esq:
            partes.append("ponta esquerda, saida dos cordoes")
        if dir_:
            partes.append("ponta direita")
        if estacoes:
            partes.append(f"{len(estacoes)} estacao(oes)")
        partes.append("posicao " + ", ".join(str(i) for i in ordem) + " a partir da esquerda")
        pecas.append((nome, travessa(g, g.Ltseg, esq, dir_, estacoes), qtd, "; ".join(partes)))
    if g.nt > 1:
        pecas.append(("emenda_travessa", emenda_travessa(g, g.luva_comp), g.nt - 1,
                      "colar no fundo, por dentro da emenda"))
    pecas.append(("tambor", tambor(g), n_est + 1, "1 por estacao e 1 de comando"))
    pecas.append(("roldana", roldana(g), n_est + 1, "1 por estacao e 1 de saida; imprimir deitada"))
    pecas.append(("sapata", sapata(g), ferragens.pressao, "entre parafuso de pressao e parede"))
    pecas.append(("cunho", cunho(), 2, "um para os cordoes de elevacao, um para o de inclinacao"))

    # Corpo de prova: imprimir antes de tudo para acertar as folgas.
    ob = cortar(suporte_guia(g), caixa(22, 200, -g.g_base, g.g_base, -5, g.g_alt + 5))
    pecas.append(("teste_suporte", ob, 0, "teste de porca e de encaixe do perfil U"))
    extras = {
        "forro": forro(g),
        "perfil": prisma(perfil_u(g.u_larg, g.u_alt, g.u_par, g.u_par), 0, g.Hg, **EIXO_X),
        "eixo": cilindro(g.eixo, (0, 0, 0), (g.Lt - 12, 0, 0)),
    }
    if g.ncabos:
        extras["cabo"] = cilindro(g.cabo, (0, 0, 0), (0, 0, g.H), lados=12)
    for nome, ob, _qtd, _obs in pecas:
        fechados = fechar_costuras(ob)
        if fechados:
            print(f"COSTURA: {nome}: {fechados} furo(s) sem area fechado(s)")
    return pecas, ferragens, extras


# --------------------------------------------------------------------------
# Verificacao e exportacao
# --------------------------------------------------------------------------

AREA_DE_COSTURA = 1e-3  # mm2; furo de malha menor que isto e costura, nao defeito de forma


def fechar_costuras(ob):
    """Fecha furos sem area deixados pela booleana do Blender; devolve quantos fechou.

    A booleana exata as vezes descarta um triangulo quase degenerado (tres
    vertices quase alinhados numa face plana) e a malha fica com tres arestas
    abertas em volta de um furo de area desprezivel. So esses furos sao
    fechados; um furo com area continua aberto e a exportacao acusa a peca.
    """
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    soltas = {e for e in bm.edges if len(e.link_faces) == 1}
    fechados = 0
    while soltas:
        # Uma volta fechada de arestas abertas, seguindo de vertice em vertice.
        primeira = soltas.pop()
        volta = [primeira]
        inicio, atual = primeira.verts
        while atual != inicio:
            seguinte = next((e for e in atual.link_edges if e in soltas), None)
            if seguinte is None:
                volta = None
                break
            soltas.discard(seguinte)
            volta.append(seguinte)
            atual = seguinte.other_vert(atual)
        if volta is None:
            continue
        # Area do poligono da volta (vetor de Newell); so fecha se for desprezivel.
        pontos = []
        v = inicio
        for e in volta:
            pontos.append(v.co.copy())
            v = e.other_vert(v)
        normal = Vector((0.0, 0.0, 0.0))
        for a, b in zip(pontos, pontos[1:] + pontos[:1]):
            normal += a.cross(b)
        if normal.length / 2 < AREA_DE_COSTURA:
            bmesh.ops.holes_fill(bm, edges=volta, sides=len(volta))
            fechados += 1
    if fechados:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(ob.data)
        ob.data.update()
    bm.free()
    return fechados


def analisar(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    abertas = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    volume = abs(bm.calc_volume())
    area = sum(f.calc_area() for f in bm.faces)
    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    minimo = Vector((min(xs), min(ys), min(zs)))
    tamanho = Vector((max(xs), max(ys), max(zs))) - minimo
    return bm, abertas, volume, area, minimo, tamanho


def massa_impressa(g, volume, area):
    """Massa em gramas: casca macica mais miolo com preenchimento."""
    casca = min(volume, area * g.casca)
    return (casca + (volume - casca) * g.infill) * g.dens / 1000


def gravar_stl(bm, minimo, tamanho, caminho):
    """STL binario, peca centrada em XY e apoiada em Z = 0."""
    desloc = Vector((minimo.x + tamanho.x / 2, minimo.y + tamanho.y / 2, minimo.z))
    with open(caminho, "wb") as arquivo:
        arquivo.write(b"persiana-3d".ljust(80, b" "))
        arquivo.write(struct.pack("<I", len(bm.faces)))
        for face in bm.faces:
            arquivo.write(struct.pack("<3f", *face.normal))
            for vert in face.verts:
                arquivo.write(struct.pack("<3f", *(vert.co - desloc)))
            arquivo.write(b"\x00\x00")


def exportar(g, pecas, pasta):
    pasta_stl = os.path.join(pasta, "stl")
    os.makedirs(pasta_stl, exist_ok=True)
    # Saidas de uma geracao anterior nao podem se misturar com as novas.
    for antigo in glob.glob(os.path.join(pasta_stl, "*.stl")) + glob.glob(os.path.join(pasta, "preview_*.png")):
        os.remove(antigo)
    linhas = []
    falhas = 0
    for nome, ob, qtd, obs in pecas:
        ob.name = nome
        bm, abertas, volume, area, minimo, tamanho = analisar(ob)
        if abertas:
            falhas += 1
            print(f"ERRO: {nome} tem {abertas} arestas nao estanques")
        if max(tamanho.x, tamanho.y) > g.mesa - 10 or tamanho.z > g.mesa:
            falhas += 1
            print(f"ERRO: {nome} nao cabe na mesa ({tamanho.x:.0f} x {tamanho.y:.0f} x {tamanho.z:.0f})")
        gravar_stl(bm, minimo, tamanho, os.path.join(pasta_stl, nome + ".stl"))
        bm.free()
        qtd_imprimir = 1 if nome.startswith("teste_") else qtd
        linhas.append((nome, qtd_imprimir, tamanho, massa_impressa(g, volume, area), obs))
    return linhas, falhas


def escrever_lista(g, linhas, ferragens, pasta):
    pecas_kg = sum(qtd * massa for _, qtd, _, massa, _ in linhas) / 1000
    total_kg = pecas_kg * (1 + g.perda)
    custo = total_kg * g.preco_kg
    print(f"FILAMENTO: {total_kg:.2f} kg, custo estimado R$ {custo:.2f}")
    print(f"FORRO: {g.reguas} reguas ({g.caixas} caixa(s)), R$ {g.custo_forro:.2f}")
    print(f"PERFIL U: {g.barras} barra(s), R$ {g.custo_perfil:.2f}")
    n_est = len(g.est)
    menos = min(g.afast - g.afast_min, g.canal - 3.5 - g.ponta_max)
    mais = g.engate_min - 4
    area_pintura = 2 * g.n_lam * g.c * g.Lf / 1e6
    t = []
    t.append(f"# Persiana `{g.nome}`\n")
    t.append(f"Vao: {g.W} x {g.H} x {g.D} mm (largura x altura x profundidade), lamina inteira com "
             f"{g.ncabos} cabo(s) guia\n")
    t.append("## Resumo\n")
    t.append(f"- Laminas: {g.n_lam}, tiras de forro de {g.c:g} x {g.t:g} mm cortadas com {g.Lf:.0f} mm")
    t.append(f"- Estacoes por lamina: {n_est} (cordoes de espacamento e de elevacao), "
             f"{g.ncabos} delas com cabo guia; apoios contra o vento a cada {g.vao_vento:.0f} mm")
    t.append(f"- Passo entre laminas: {g.passo:.2f} mm")
    t.append(f"- Inclinacao: de 0 (aberta, horizontal) a {math.degrees(g.fech):.0f} graus (fechada, "
             f"sobreposicao de {g.sobrep:.1f} mm)")
    t.append(f"- Sol direto: totalmente barrado a partir de {g.ang_sol:.0f} graus de inclinacao")
    t.append(f"- Passagem de ar aberta: {g.fresta:.1f} mm livres por passo "
             f"({100 * g.fresta / g.passo:.0f}% do passo); ver `preview_corte_aberta.png`")
    t.append(f"- Guias: perfil U de aluminio {g.u_larg:g} x {g.u_alt:g} x {g.u_par:g} mm, "
             f"{g.n_sup} suportes impressos por lado; pino com {g.folga_pino:.2f} mm de folga por lado")
    t.append(f"- Travessa: {g.nt} segmento(s) de {g.Ltseg:.1f} mm")
    t.append(f"- Recolhida: pilha de {g.pilha:.0f} mm; do topo do vao ate a base da pilha "
             f"{g.obstrucao:.0f} mm ({100 * g.obstrucao / g.H:.1f}% da altura)")
    t.append(f"- Fresta sob a lamina inferior, baixada e fechada: cerca de {g.z0 - g.meia + 3:.0f} mm")
    t.append(f"- Profundidade ocupada: {g.prof:.0f} mm (laminas girando, travessa e orelhas de fixacao)")
    t.append(f"- Ajuste de largura do vao: de {g.W - 2 * menos:.0f} a {g.W + 2 * mais:.0f} mm, "
             "pelos parafusos de pressao")
    t.append(f"- Dilatacao prevista da lamina: {g.dilat:.1f} mm entre frio e sol pleno; montar em "
             f"temperatura amena deixando {g.folga_p:.1f} mm entre cada ponteira e a boca do perfil U")
    t.append(f"- Flecha estimada da lamina: {g.flecha_peso:.1f} mm por peso proprio (aberta), "
             f"{g.flecha_vento:.1f} mm por vento de {g.pressao_vento:g} Pa (fechada); sem fluencia")
    if g.ncabos:
        t.append(f"- Cabo guia com {g.tensao:g} N de tensao: cede cerca de {g.flecha_cabo:.0f} mm no meio da "
                 f"altura com vento de {g.pressao_vento:g} Pa e laminas fechadas; a lamina acompanha")
        t.append(f"- Carga permanente dos cabos na verga e no peitoril: {g.ncabos * g.tensao:g} N no total")
    t.append(f"- Peso estimado da cortina: {g.massa_cortina:.1f} kg; puxada para recolher: cerca de "
             f"{g.forca_puxar:.0f} kgf direto, {g.forca_puxar / 2 / RENDIMENTO_ROLDANA:.0f} kgf com moitao 2:1")
    t.append("")
    t.append("## Custo estimado\n")
    t.append(f"- Forro de PVC: {g.caixas} caixa(s) a R$ {g.preco_caixa:.2f} = R$ {g.custo_forro:.2f}")
    t.append(f"- Perfil U de aluminio: {g.barras} barra(s) a R$ {g.preco_barra:.2f} = R$ {g.custo_perfil:.2f}")
    t.append(f"- Filamento: {total_kg:.2f} kg a R$ {g.preco_kg:.2f} por kg = R$ {custo:.2f}")
    t.append(f"- **Forro + perfil + filamento: R$ {g.custo_forro + g.custo_perfil + custo:.2f}**")
    t.append("- Fora desta soma: cabos e ancoragens, vareta do eixo, reforco da lamina inferior, cordoes, "
             "parafusos, cola, tinta e frete\n")
    t.append("## Forro de PVC: compra e corte\n")
    t.append(f"- Comprar {g.reguas} regua(s) de {g.regua_larg:g} mm x {g.regua_comp:g} mm x {g.t:g} mm "
             f"({g.caixas} caixa(s) de {g.reguas_caixa})")
    t.append(f"- Cortar cada regua em {g.pedacos} pedaco(s) de {g.Lf:.0f} mm; "
             f"sobra {g.regua_comp - g.pedacos * (g.Lf + 3):.0f} mm por regua")
    if g.tiras > 1:
        t.append(f"- Cortar cada pedaco no comprimento em {g.tiras} tira(s) de {g.c:g} mm de largura, "
                 "tirando o macho e a aba de pregar")
        t.append(f"- A borda cortada fica aberta: fechar com arremate em U de forro de {g.t:g} mm "
                 f"(cerca de {g.n_lam * g.Lf / 1000:.0f} m) ou com fita de aluminio")
    t.append(f"- Rendimento: {g.pedacos * g.tiras} laminas por regua; sobram "
             f"{g.reguas * g.pedacos * g.tiras - g.n_lam} laminas de reserva")
    t.append(f"- Medir a regua comprada: se largura ou espessura da tira forem diferentes de "
             f"{g.c:g} x {g.t:g} mm, ajustar `lamina.largura` e `lamina.espessura` e gerar de novo")
    t.append("- Posicao dos passadores em cada tira, medida da ponta esquerda da tira ate a fenda dos cordoes: "
             + ", ".join(f"{x - g.xe - g.pf - 0.5:.0f}" for x, _ in g.est) + " mm")
    t.append("- Com cada passador colado, abrir os rasgos nas duas cascas do forro usando as placas como gabarito")
    t.append(f"- Pintura (opcional, so cor clara): {area_pintura:.1f} m2 somando as duas faces\n")
    t.append("## Filamento\n")
    t.append(f"- Pecas: {pecas_kg:.2f} kg (casca de {g.casca:g} mm, preenchimento {100 * g.infill:g}%)")
    t.append(f"- Perda prevista ({100 * g.perda:g}%: brim, purga, falhas): {total_kg - pecas_kg:.2f} kg")
    t.append(f"- **Total estimado: {total_kg:.2f} kg**")
    t.append("- Estimativa geometrica; o fatiador da o valor exato por peca\n")
    if AVISOS:
        t.append("## Avisos\n")
        t.extend(f"- {a}" for a in AVISOS)
        t.append("")
    t.append("## Pecas impressas\n")
    t.append("| Arquivo | Qtd | Tamanho na mesa (mm) | Massa unitaria (g) | Massa total (g) | Observacao |")
    t.append("|---|---|---|---|---|---|")
    for nome, qtd, tam, massa, obs in linhas:
        t.append(f"| `{nome}.stl` | {qtd} | {tam.x:.0f} x {tam.y:.0f} x {tam.z:.0f} | {massa:.1f} | "
                 f"{qtd * massa:.0f} | {obs} |")
    t.append("\n## Ferragens\n")
    d = g.d_pressao
    t.append(f"- {g.barras} barra(s) de perfil U de aluminio {g.u_larg:g} x {g.u_alt:g} x {g.u_par:g} mm; "
             f"cortar 2 pedacos de {g.Hg:.0f} mm (guias)")
    t.append(f"- {2 * g.n_sup} parafusos autoatarraxantes 3,5 x 9,5 mm cabeca panela (perfil U nos suportes, "
             "pelo fundo do canal; furar o perfil com broca de 3,5 mm)")
    t.append(f"- {ferragens.pressao} parafusos sem cabeca (allen) M{d:g} x 16 inox, e {ferragens.pressao} porcas M{d:g}")
    t.append(f"- {ferragens.parede} parafusos de {g.d_parede:g} mm cabeca panela, comprimento "
             f">= {g.afast + g.g_fundo + 35:.0f} mm, com buchas (suportes da guia)")
    t.append(f"- {2 * g.nt} parafusos de {g.d_parede:g} x 50 mm cabeca panela com buchas (orelhas da travessa na verga)")
    t.append("- 2 parafusos autoatarraxantes 4 x 16 mm inox (linguas da travessa; furar as abas do perfil U com 4,5 mm)")
    t.append(f"- 1 vareta lisa de aluminio de {g.eixo:g} mm com {g.Lt - 12:.0f} mm (eixo de inclinacao)")
    t.append(f"- {n_est + 1} parafusos autoatarraxantes 3,5 x 9,5 mm (trava dos tambores no eixo)")
    t.append(f"- {n_est} parafusos autoatarraxantes 3 x 16 mm e 1 de 3 x 20 mm (eixos das roldanas)")
    if g.lastro_kg_m > 0:
        t.append(f"- 1 perfil de reforco de cerca de {g.lastro_kg_m:g} kg/m e {g.lastro_esp:g} mm de altura, com "
                 f"{g.Lf - 2 * g.bolso - 10:.0f} mm, colado sob a lamina inferior perto da borda interna, "
                 "fora da linha dos cabos (cantoneira de aluminio: leve e rigida)")
    if g.ncabos:
        t.append(f"- {g.ncabos} cabo(s) de aco inox de {g.cabo:g} mm com {g.H + 700:.0f} mm cada")
        t.append(f"- {3 * g.ncabos} chumbadores metalicos com olhal M6 (por cabo: 1 na verga, 2 no peitoril). "
                 "Bucha de plastico nao serve: a carga e permanente e de arrancamento")
        t.append(f"- {g.ncabos} esticador(es) gancho-olhal M5, deitado(s) no peitoril: o cabo desce, passa pelo "
                 "olhal do pe e segue rente ao peitoril ate o esticador, preso ao segundo olhal")
        t.append(f"- {4 * g.ncabos} grampos (clips) para cabo de {g.cabo:g} mm e {2 * g.ncabos} sapatilhas")
    t.append("- 4 parafusos 4 x 30 mm com buchas (2 cunhos)")
    comp_esp = n_est * 2 * (g.H + 400) + 2 * g.H + 600
    comp_elev = sum(g.H + x + g.H + 800 for x, _ in g.est_local)
    t.append(f"- Cordao de poliester trancado de {g.cord_esp:g} mm: {comp_esp / 1000:.0f} m (espacamento e comando)")
    t.append(f"- Cordao de poliester trancado de {g.cord_elev:g} mm: {comp_elev / 1000:.0f} m (elevacao); "
             f"{n_est} arruelas para os nos sob a lamina inferior")
    if g.forca_puxar > 6:
        t.append("- Moitao 2:1: 2 roldanas pequenas de varal com olhal e 1 mosquetao; juntar os cordoes de "
                 "elevacao numa argola e puxar por um cordao unico que passa pela roldana presa na argola")
    t.append("- Cola: cianoacrilato ou epoxi para ponteiras, passadores e emendas; cianoacrilato para travar "
             "os cordoes nas fendas")
    with open(os.path.join(pasta, "lista_pecas.md"), "w", encoding="utf-8") as arquivo:
        arquivo.write("\n".join(t) + "\n")


# --------------------------------------------------------------------------
# Montagem para conferencia visual
# --------------------------------------------------------------------------

QUADRO_FECHADA, QUADRO_ABERTA, QUADRO_RECOLHIDA = 1, 41, 161


def montar(g, pecas, extras, pasta):
    por_nome = {nome: ob for nome, ob, _, _ in pecas}
    por_nome.update(extras)
    cena = bpy.context.scene
    cena.unit_settings.system = "METRIC"
    cena.unit_settings.scale_length = 0.001
    cena.unit_settings.length_unit = "MILLIMETERS"
    montagem = bpy.data.collections.new("Montagem")
    cena.collection.children.link(montagem)
    cores = {"forro": (0.93, 0.93, 0.9, 1), "ponteira": (0.25, 0.45, 0.7, 1),
             "passador": (0.25, 0.45, 0.7, 1), "suporte": (0.15, 0.3, 0.5, 1),
             "travessa": (0.8, 0.5, 0.2, 1), "perfil": (0.7, 0.72, 0.75, 1),
             "cabo": (0.8, 0.2, 0.2, 1), "eixo": (0.55, 0.57, 0.6, 1)}
    cozidas = {}

    def por(nome, matriz, base=None):
        """Instancia a peca; `base` leva a malha da orientacao de impressao para a de montagem."""
        dados = por_nome[nome].data
        if base is not None:
            chave = (nome, tuple(tuple(linha) for linha in base))
            if chave not in cozidas:
                copia = dados.copy()
                copia.transform(base)
                copia.update()
                cozidas[chave] = copia
            dados = cozidas[chave]
        ob = bpy.data.objects.new("m_" + nome, dados)
        ob.matrix_world = matriz
        ob.color = cores[nome.split("_")[0]]
        montagem.objects.link(ob)
        return ob

    # Suportes e perfis U: o X de impressao vira a altura, o Z vira a distancia a parede.
    esq = Matrix(((0, 0, 1, g.afast), (0, -1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
    dir_ = Matrix(((0, 0, -1, g.W - g.afast), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))
    for base in (esq, dir_):
        for z in g.sup_z:
            por("suporte_guia", Matrix.Translation((0, 0, z)) @ base)
        por("perfil", base @ Matrix.Translation((0, 0, g.g_fundo)))

    for k, nome in enumerate(g.seg_nome):
        por(nome, Matrix.Translation((g.xtr0 + k * g.Ltseg, 0, g.z_tr)))
    por("eixo", Matrix.Translation((g.xtr0 + 6, g.y_eixo, g.z_tr + g.z_eixo)))
    for x, tem_cabo in g.est:
        if tem_cabo:
            por("cabo", Matrix.Translation((x + g.dx_cabo, g.y_cabo, 0)))

    # Da orientacao de impressao para a da lamina (X ao longo dela, Z a normal).
    pont_esq = Matrix(((0, 0, -1, g.hb_p), (1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    pont_dir = Matrix.Rotation(math.pi, 4, "Z") @ pont_esq
    pass_base = Matrix(((0, 0, 1, -g.anel / 2), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    forro_base = Matrix.Translation((g.pf + 0.5, 0, 0))
    ident = Matrix.Identity(4)

    moveis = []  # (objeto, indice a partir da lamina inferior, x)
    for i in range(g.n_lam):
        moveis.append((por("forro", ident, forro_base), i, g.xe))
        moveis.append((por("ponteira", ident, pont_esq), i, g.xe))
        moveis.append((por("ponteira", ident, pont_dir), i, g.xd))
        for x, _ in g.est:
            moveis.append((por("passador", ident, pass_base), i, x))

    # Animacao: fechada -> aberta (laminas giram) -> recolhida (a lamina de
    # baixo sobe e cada uma so comeca a subir quando a pilha encosta nela).
    def altura(i, sobe):
        return max(g.z0 + i * g.passo, g.z0 + sobe + i * g.passo_pilha)

    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR"
    ganho = g.passo - g.passo_pilha
    for ob, i, x in moveis:
        for quadro, ang in ((QUADRO_FECHADA, g.fech), (QUADRO_ABERTA, 0.0)):
            ob.rotation_euler = (ang, 0, 0)
            ob.keyframe_insert("rotation_euler", frame=quadro)
        inicio = i * ganho
        marcos = {QUADRO_FECHADA: 0.0, QUADRO_ABERTA: 0.0, QUADRO_RECOLHIDA: g.subida}
        marcos[QUADRO_ABERTA + (QUADRO_RECOLHIDA - QUADRO_ABERTA) * inicio / g.subida] = inicio
        for quadro, sobe in sorted(marcos.items()):
            ob.location = (x, 0, altura(i, sobe))
            ob.keyframe_insert("location", frame=quadro)
    cena.frame_start, cena.frame_end = QUADRO_FECHADA, QUADRO_RECOLHIDA
    cena.frame_set(QUADRO_FECHADA)

    TRABALHO.hide_viewport = True
    TRABALHO.hide_render = True
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(pasta, "montagem.blend"))

    try:
        cena.render.engine = "BLENDER_WORKBENCH"
        cena.display.shading.light = "STUDIO"
        cena.display.shading.color_type = "OBJECT"
        cena.display.shading.show_cavity = True
        dados = bpy.data.cameras.new("camera")
        dados.clip_start, dados.clip_end = 1, 100000
        camera = bpy.data.objects.new("camera", dados)
        cena.collection.objects.link(camera)
        cena.camera = camera

        def renderizar(arquivo, quadro, pos, alvo):
            cena.frame_set(quadro)
            camera.location = pos
            camera.rotation_euler = (Vector(alvo) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
            cena.render.filepath = os.path.join(pasta, arquivo)
            bpy.ops.render.render(write_still=True)

        cena.render.resolution_x, cena.render.resolution_y = 1400, 1000
        maior = max(g.W, g.H)
        pos = (g.W / 2 - 0.8 * maior, -1.7 * maior, g.H / 2 + 0.45 * maior)
        alvo = (g.W / 2, 0, g.H / 2)
        meio = (QUADRO_ABERTA + QUADRO_RECOLHIDA) // 2
        for arquivo, quadro in (("preview_1_fechada.png", QUADRO_FECHADA),
                                ("preview_2_aberta.png", QUADRO_ABERTA),
                                ("preview_3_meia_altura.png", meio),
                                ("preview_4_recolhida.png", QUADRO_RECOLHIDA)):
            renderizar(arquivo, quadro, pos, alvo)

        # Detalhes: canto superior esquerdo visto de fora, e a travessa vista de cima.
        topo = g.Hg - 60
        renderizar("preview_5_detalhe_topo.png", QUADRO_ABERTA,
                   (460, -560, topo + 240), (130, 0, topo - 70))
        x_est = g.est[1][0] if g.ncabos else g.est[0][0]
        renderizar("preview_6_travessa_estacao.png", QUADRO_ABERTA,
                   (x_est - 60, 170, g.Hg + 260), (x_est + 10, -10, g.z_tr + 10))

        # Corte: vista ortografica ao longo das laminas, mostrando o perfil.
        dados.type = "ORTHO"
        dados.ortho_scale = 6 * g.passo
        cena.render.resolution_x, cena.render.resolution_y = 1000, 1000
        x = g.xe + 30
        z = g.z0 + 3 * g.passo
        for arquivo, quadro in (("preview_corte_fechada.png", QUADRO_FECHADA),
                                ("preview_corte_aberta.png", QUADRO_ABERTA)):
            renderizar(arquivo, quadro, (x, 0, z), (x + 100, 0, z))
    except Exception as e:  # o render e apenas conferencia; os STL ja foram gravados
        aviso(f"preview nao gerado: {e}")
    cena.frame_set(QUADRO_FECHADA)


# --------------------------------------------------------------------------

def principal():
    global TRABALHO
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if len(args) != 1:
        erro("informe o config: blender --background --python gerar.py -- config.json")
    caminho = os.path.abspath(args[0])
    c = carregar_config(caminho)
    g = calcular(c)

    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob)
    TRABALHO = bpy.data.collections.new("Pecas")
    bpy.context.scene.collection.children.link(TRABALHO)

    pasta = os.path.join(os.path.dirname(caminho), "saida", g.nome)
    os.makedirs(pasta, exist_ok=True)
    pecas, ferragens, extras = construir(g)
    linhas, falhas = exportar(g, pecas, pasta)
    escrever_lista(g, linhas, ferragens, pasta)
    montar(g, pecas, extras, pasta)
    print(f"RESULTADO: {len(linhas)} tipos de peca em {pasta}; falhas: {falhas}; avisos: {len(AVISOS)}")
    if falhas:
        raise SystemExit(1)


principal()
