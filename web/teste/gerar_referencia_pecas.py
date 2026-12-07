"""Gera web/teste/referencia_pecas.json para os testes da aplicacao web.

Executa o codigo do proprio gerar.py dentro do Blender (o arquivo inteiro,
menos a chamada final `principal()`; o gerar.py NAO e alterado). Para cada
configuracao da lista de variacoes roda o `calcular()` e o `construir(g)` dele
e grava, de cada peca, o que o Blender construiu: volume, area, caixa
envolvente na posicao de impressao (centrada em XY, apoiada em Z = 0, como o
`gravar_stl`), numero de triangulos e arestas abertas (diferente de 0 = a
booleana do Blender falhou naquela peca; nao serve de referencia de medida).

Uso (Blender 5.1, em segundo plano):
    blender --background --factory-startup --disable-autoexec \
            --python-exit-code 1 --python web/teste/gerar_referencia_pecas.py

Rodar de novo se o gerar.py ou um config de referencia mudar: o teste confere
o sha256 do gerar.py.
"""

import copy
import hashlib
import json
import os

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
GERAR = os.path.join(RAIZ, "gerar.py")
SAIDA = os.path.join(AQUI, "referencia_pecas.json")
CASAS = 5
CHAMADA_FINAL = "principal()"
BASE = "config_janela_233x144.json"

# (nome, arquivo de partida, trocas por secao). Toda variacao tem de passar
# pelo calcular() do gerar.py sem erro.
VARIACOES = [
    ("janela_exemplo", "config.json", {}),
    ("janela_233x144", BASE, {}),
    ("lamina larga e fina", BASE,
     {"lamina": {"largura": 130, "espessura": 6, "angulo_fechada_graus": 60, "casca_mm": 0.4},
      "ponteira": {"pino_diametro": 5}, "travessa": {"altura": 56}}),
    ("lamina grossa", BASE,
     {"lamina": {"largura": 105, "espessura": 11, "angulo_fechada_graus": 75, "sobreposicao_min": 12,
                 "casca_mm": 0.8}, "travessa": {"altura": 50}}),
    ("angulo minimo", BASE, {"lamina": {"angulo_fechada_graus": 45}}),
    ("angulo maximo", BASE, {"lamina": {"angulo_fechada_graus": 80, "largura": 125}, "travessa": {"altura": 56}}),
    ("ponteira reforcada", BASE,
     {"ponteira": {"parede": 1.6, "fundo": 2.4, "bolso": 20, "pino_diametro": 6, "pino_comprimento": 18}}),
    ("pino grosso em lamina grossa", BASE,
     {"lamina": {"espessura": 12}, "ponteira": {"pino_diametro": 10, "pino_comprimento": 22},
      "guia": {"perfil_largura": 12.7, "perfil_altura": 30}, "travessa": {"altura": 50}}),
    ("folgas largas", BASE, {"folgas": {"encaixe": 0.4, "pilha": 0.8}}),
    ("folgas justas", BASE, {"folgas": {"encaixe": 0.1, "pilha": 0.15}}),
    ("cordoes grossos e cabo grosso", BASE,
     {"cordoes": {"espacamento_diametro": 2.2, "elevacao_diametro": 4}, "cabo": {"diametro": 3.5},
      "passador": {"orelha": 8}}),
    ("cordoes finos e cabo fino", BASE,
     {"cordoes": {"espacamento_diametro": 1.0, "elevacao_diametro": 2}, "cabo": {"diametro": 1.2},
      "passador": {"orelha": 4}}),
    ("sem cabo", BASE, {"vao": {"cabos": 0}}),
    ("vao largo com tres cabos", BASE,
     {"vao": {"largura": 3600, "altura": 2000, "cabos": 3}, "lamina": {"regua_comprimento": 4000},
      "ponteira": {"pino_comprimento": 20}, "guia": {"perfil_altura": 30}}),
    ("guia larga e suporte robusto", BASE,
     {"guia": {"perfil_largura": 16, "perfil_altura": 30, "perfil_parede": 1.5,
               "suporte_parede": 3.2, "suporte_fundo": 5}}),
    ("fixacao M5 e afastamento maior", BASE,
     {"fixacao": {"afastamento_nominal": 14, "parafuso_parede_diametro": 4,
                  "parafuso_pressao_diametro": 5, "porca_chave": 8, "porca_altura": 4}}),
    ("travessa alta, eixo de 10", BASE,
     {"travessa": {"altura": 60, "parede": 3, "folga_topo": 5, "eixo_diametro": 10}}),
    ("impressora pequena, um cabo", BASE,
     {"impressora": {"mesa": 220, "comprimento_max_peca": 200}, "vao": {"cabos": 1}}),
    ("impressora grande", BASE, {"impressora": {"mesa": 400, "comprimento_max_peca": 380}}),
]

# Configuracoes que o calcular() aceita e o passador() recusa (a placa dos
# rasgos nao cabe na lamina). Achadas por varredura; ver D45.
_BASE_DA_RECUSA = {
    "ponteira": {"pino_diametro": 5},
    "guia": {"perfil_largura": 8, "perfil_altura": 30},
}
RECUSAS = [
    ("rasgos nao cabem: lamina de 100 x 11 a 75 graus, cabo de 4", BASE,
     {**_BASE_DA_RECUSA,
      "lamina": {"largura": 100, "espessura": 11, "angulo_fechada_graus": 75, "casca_mm": 0.2,
                 "sobreposicao_min": 1, "regua_largura": 500, "variacao_temperatura_c": 0},
      "cordoes": {"elevacao_diametro": 1.5}, "cabo": {"diametro": 4}, "folgas": {"encaixe": 0.05}}),
    ("rasgos nao cabem: lamina de 105 x 15 a 80 graus, cabo de 4", BASE,
     {**_BASE_DA_RECUSA,
      "lamina": {"largura": 105, "espessura": 15, "angulo_fechada_graus": 80, "casca_mm": 0.2,
                 "sobreposicao_min": 1, "regua_largura": 500, "variacao_temperatura_c": 0},
      "cordoes": {"elevacao_diametro": 1.5}, "cabo": {"diametro": 4}, "folgas": {"encaixe": 0.6},
      "travessa": {"altura": 60}}),
]


def sha256(caminho):
    """sha256 do texto com fim de linha LF: o git pode entregar CRLF ou LF."""
    with open(caminho, "rb") as arquivo:
        return hashlib.sha256(arquivo.read().replace(b"\r\n", b"\n")).hexdigest()


def carregar_gerar():
    """Namespace com tudo que o gerar.py define, sem rodar `principal()`."""
    with open(GERAR, encoding="utf-8") as arquivo:
        fonte = arquivo.read()
    corpo = fonte.rstrip()
    if not corpo.endswith("\n" + CHAMADA_FINAL):
        raise SystemExit("gerar.py nao termina mais em principal(): rever este script")
    corpo = corpo[: -len(CHAMADA_FINAL)]
    espaco = {"__name__": "gerar_sem_principal", "__file__": GERAR}
    exec(compile(corpo, GERAR, "exec"), espaco)
    return espaco


def config_de(gerar, arquivo, trocas, nome):
    """Config de partida validado pelo carregar_config do gerar.py, com as trocas."""
    c = copy.deepcopy(gerar["carregar_config"](os.path.join(RAIZ, arquivo)))
    for secao, campos in trocas.items():
        for chave, valor in campos.items():
            if (secao, chave) not in gerar["LIMITES"]:
                raise SystemExit(f"{nome}: campo desconhecido {secao}.{chave}")
            minimo, maximo = gerar["LIMITES"][(secao, chave)]
            if not minimo <= valor <= maximo:
                raise SystemExit(f"{nome}: {secao}.{chave} = {valor} fora de {minimo}..{maximo}")
            c[secao][chave] = valor
    return c


def arredondar(valores):
    return [round(float(v), CASAS) + 0.0 for v in valores]


def limpar(colecao):
    """Remove os objetos de uma variacao para a memoria nao crescer."""
    for ob in list(colecao.objects):
        malha = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if malha is not None and malha.users == 0:
            bpy.data.meshes.remove(malha)


def principal():
    hash_antes = sha256(GERAR)
    gerar = carregar_gerar()
    trabalho = bpy.data.collections.new("Referencia")
    bpy.context.scene.collection.children.link(trabalho)
    gerar["TRABALHO"] = trabalho

    variacoes = []
    for nome, arquivo, trocas in VARIACOES:
        c = config_de(gerar, arquivo, trocas, nome)
        gerar["AVISOS"].clear()
        try:
            g = gerar["calcular"](c)
            pecas, _ferragens, _extras = gerar["construir"](g)
        except SystemExit:
            raise SystemExit(f"{nome}: o gerar.py recusou esta variacao (mensagem ERRO acima)")
        registro = {}
        for nome_peca, ob, quantidade, _obs in pecas:
            bm, abertas, volume, area, _minimo, tamanho = gerar["analisar"](ob)
            triangulos = len(bm.faces)
            bm.free()
            if abertas:
                # A booleana do Blender falhou nesta peca: fica registrada e o
                # teste nao a usa como referencia de medida.
                print(f"ABERTA: {nome} / {nome_peca}: {abertas} arestas abertas no Blender")
            if nome_peca in registro:
                raise SystemExit(f"{nome}: peca repetida {nome_peca}")
            registro[nome_peca] = {
                "quantidade": quantidade,
                "abertas": abertas,
                "volume": round(volume, 4),
                "area": round(area, 4),
                # Posicao de impressao: centrada em XY, apoiada em Z = 0.
                "min": arredondar((-tamanho.x / 2, -tamanho.y / 2, 0)),
                "max": arredondar((tamanho.x / 2, tamanho.y / 2, tamanho.z)),
                "triangulos": triangulos,
            }
        variacoes.append({"nome": nome, "partida": arquivo, "config": c, "pecas": registro})
        limpar(trabalho)
        print(f"VARIACAO: {nome}: {len(registro)} pecas")

    # Recusas: o calcular() passa e o passador() chama erro().
    recusas = []
    mensagens = []
    erro_original = gerar["erro"]

    def erro_registrado(mensagem):
        mensagens.append(mensagem)
        raise SystemExit(1)

    for nome, arquivo, trocas in RECUSAS:
        c = config_de(gerar, arquivo, trocas, nome)
        gerar["AVISOS"].clear()
        try:
            g = gerar["calcular"](c)
        except SystemExit:
            raise SystemExit(f"{nome}: o calcular() recusou; esta lista e so para recusas do passador()")
        mensagens.clear()
        gerar["erro"] = erro_registrado
        try:
            gerar["passador"](g)
        except SystemExit:
            pass
        else:
            raise SystemExit(f"{nome}: o passador() aceitou esta configuracao")
        finally:
            gerar["erro"] = erro_original
        if len(mensagens) != 1:
            raise SystemExit(f"{nome}: o passador() parou sem mensagem de erro")
        recusas.append({"nome": nome, "partida": arquivo, "config": c, "peca": "passador",
                        "mensagem": mensagens[0]})
        limpar(trabalho)
        print(f"RECUSA: {nome}: {mensagens[0]}")

    if sha256(GERAR) != hash_antes:
        raise SystemExit("gerar.py mudou durante a execucao")
    saida = {
        "sha256_gerar_py": hash_antes,
        "blender": bpy.app.version_string,
        "segmentos": gerar["SEGMENTOS"],
        "casas": CASAS,
        "variacoes": variacoes,
        "recusas": recusas,
    }
    with open(SAIDA, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(saida, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    total = sum(len(v["pecas"]) for v in variacoes)
    print(f"REFERENCIA: {len(variacoes)} variacoes, {total} pecas em {SAIDA}")


principal()
