"""Gera web/teste/referencia_primitivas.json para os testes da aplicacao web.

Executa o codigo do proprio gerar.py dentro do Blender (o arquivo inteiro,
menos a chamada final `principal()`; o gerar.py NAO e alterado) e chama cada
primitiva com argumentos fixos. Para cada caso grava os argumentos e o que o
Blender construiu: volume, caixa envolvente, arestas abertas e vertices.

Uso (Blender 5.1, em segundo plano):
    blender --background --factory-startup --disable-autoexec \
            --python-exit-code 1 --python web/teste/gerar_referencia_primitivas.py

Rodar de novo se o gerar.py mudar: o teste confere o sha256 dele.
"""

import hashlib
import json
import math
import os

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
GERAR = os.path.join(RAIZ, "gerar.py")
SAIDA = os.path.join(AQUI, "referencia_primitivas.json")
CASAS = 5
CHAMADA_FINAL = "principal()"

EIXO_X = {"eu": [0, 1, 0], "ev": [0, 0, 1], "ew": [1, 0, 0]}
L = [[0, 0], [30, 0], [30, 8], [8, 8], [8, 20], [0, 20]]
PINO = [[9, 13.8], [8, 15.2], [8, 25], [6, 26]]

# (nome, tipo, argumentos). Os argumentos vao tal qual para o JSON e para o teste.
CASOS = [
    ("prisma quadrado", "prisma", {"pts": [[0, 0], [10, 0], [10, 6], [0, 6]], "d0": 0, "d1": 4}),
    ("prisma em L (concavo)", "prisma", {"pts": L, "d0": -3, "d1": 5}),
    ("prisma em L, contorno horario", "prisma", {"pts": L[::-1], "d0": -3, "d1": 5}),
    ("prisma em L ao longo de X", "prisma", {"pts": L, "d0": 2, "d1": 40, **EIXO_X}),
    ("prisma com origem deslocada", "prisma",
     {"pts": L, "d0": 0, "d1": 7, "origem": [100, -20, 5], **EIXO_X}),
    ("prisma em referencial espelhado", "prisma",
     {"pts": L, "d0": 0, "d1": 7, "eu": [0, 1, 0], "ev": [1, 0, 0], "ew": [0, 0, 1]}),
    ("prisma de triangulo", "prisma", {"pts": [[0, 0], [5, 0], [0, 9]], "d0": 1, "d1": 2}),
    ("caixa", "caixa", {"x0": -2, "x1": 3, "y0": 1, "y1": 4, "z0": -5, "z1": -1}),
    ("tronco em Z", "tronco", {"d0": 28, "d1": 34, "p0": [0, 0, 5.5], "p1": [0, 0, 8.5]}),
    ("tronco em Z, para baixo", "tronco", {"d0": 10, "d1": 4, "p0": [1, 2, 9], "p1": [1, 2, 3]}),
    ("cilindro em X", "cilindro", {"diametro": 6.6, "p0": [6, -20, 22], "p1": [18.5, -20, 22]}),
    ("cilindro em X, sentido negativo", "cilindro", {"diametro": 5, "p0": [10, 0, 0], "p1": [-4, 0, 0]}),
    ("cilindro em Y", "cilindro", {"diametro": 2.3, "p0": [4, -9, 3.5], "p1": [4, 9, 3.5]}),
    ("cilindro em Y, sentido negativo", "cilindro", {"diametro": 3, "p0": [0, 5, 1], "p1": [0, -5, 1]}),
    ("cilindro em Z", "cilindro", {"diametro": 4.4, "p0": [7, 3.5, -1], "p1": [7, 3.5, 5]}),
    ("cilindro inclinado", "cilindro", {"diametro": 8, "p0": [1, 2, 3], "p1": [4, 8, 12]}),
    ("cilindro inclinado, X dominante", "cilindro", {"diametro": 8, "p0": [0, 0, 0], "p1": [9, -2, 3]}),
    ("cilindro inclinado, Y dominante", "cilindro", {"diametro": 8, "p0": [0, 0, 0], "p1": [2, -9, 3]}),
    ("cilindro com empate X e Y", "cilindro", {"diametro": 8, "p0": [0, 0, 0], "p1": [5, 5, 0]}),
    ("cilindro com empate Y e Z", "cilindro", {"diametro": 8, "p0": [0, 0, 0], "p1": [0, 5, 5]}),
    ("cilindro com empate X e Z", "cilindro", {"diametro": 8, "p0": [0, 0, 0], "p1": [5, 0, 5]}),
    ("cilindro com empate dos tres", "cilindro", {"diametro": 8, "p0": [0, 0, 0], "p1": [5, 5, 5]}),
    ("cilindro de 12 lados", "cilindro", {"diametro": 10, "p0": [0, 0, 0], "p1": [0, 0, 5], "lados": 12}),
    ("cilindro de 7 lados em X", "cilindro", {"diametro": 10, "p0": [0, 0, 0], "p1": [5, 0, 0], "lados": 7}),
    ("torneado: pino da ponteira", "torneado", {"perfil": PINO}),
    ("torneado: cilindro simples", "torneado", {"perfil": [[10, 2], [10, 7]]}),
    ("oblongo em X", "oblongo",
     {"largura": 4.5, "comprimento": 12.5, "cx": 30, "cy": -8, "z0": -1, "z1": 6, "eixo": "x"}),
    ("oblongo em Y", "oblongo",
     {"largura": 4.5, "comprimento": 12.5, "cx": 30, "cy": -8, "z0": -1, "z1": 6, "eixo": "y"}),
    ("perfil U extrudado em X", "perfil_u_em_x",
     {"largura": 20, "altura": 8, "parede": 2, "fundo": 2, "comprimento": 60}),
    ("booleana: caixa menos cilindro passante", "caixa_menos_cilindros",
     {"caixa": [-10, 10, -10, 10, 0, 5], "furos": [{"diametro": 6, "p0": [0, 0, -1], "p1": [0, 0, 6]}]}),
    ("booleana: caixa menos dois furos em eixos diferentes", "caixa_menos_cilindros",
     {"caixa": [0, 40, -10, 10, 0, 12],
      "furos": [{"diametro": 5, "p0": [10, 0, -1], "p1": [10, 0, 13]},
                {"diametro": 4, "p0": [25, -11, 6], "p1": [25, 11, 6]}]}),
    ("booleana: caixa mais tronco", "caixa_mais_tronco",
     {"caixa": [-10, 10, -10, 10, 0, 5], "tronco": {"d0": 12, "d1": 6, "p0": [0, 0, 4.8], "p1": [0, 0, 14]}}),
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


def construir(g, tipo, a):
    if tipo == "prisma":
        extras = {k: tuple(a[k]) for k in ("origem", "eu", "ev", "ew") if k in a}
        return g["prisma"]([tuple(p) for p in a["pts"]], a["d0"], a["d1"], **extras)
    if tipo == "caixa":
        return g["caixa"](a["x0"], a["x1"], a["y0"], a["y1"], a["z0"], a["z1"])
    if tipo == "tronco":
        return g["tronco"](a["d0"], a["d1"], tuple(a["p0"]), tuple(a["p1"]))
    if tipo == "cilindro":
        extras = {"lados": a["lados"]} if "lados" in a else {}
        return g["cilindro"](a["diametro"], tuple(a["p0"]), tuple(a["p1"]), **extras)
    if tipo == "torneado":
        return g["torneado"]([tuple(p) for p in a["perfil"]])
    if tipo == "oblongo":
        return g["oblongo"](a["largura"], a["comprimento"], a["cx"], a["cy"], a["z0"], a["z1"], a["eixo"])
    if tipo == "perfil_u_em_x":
        perfil = g["perfil_u"](a["largura"], a["altura"], a["parede"], a["fundo"])
        return g["prisma"](perfil, 0, a["comprimento"], **g["EIXO_X"])
    if tipo == "caixa_menos_cilindros":
        furos = [g["cilindro"](f["diametro"], tuple(f["p0"]), tuple(f["p1"])) for f in a["furos"]]
        return g["cortar"](g["caixa"](*a["caixa"]), furos)
    if tipo == "caixa_mais_tronco":
        t = a["tronco"]
        return g["unir"](g["caixa"](*a["caixa"]), g["tronco"](t["d0"], t["d1"], tuple(t["p0"]), tuple(t["p1"])))
    raise SystemExit(f"tipo desconhecido: {tipo}")


def arredondar(valores):
    return [round(float(v), CASAS) + 0.0 for v in valores]


def principal():
    hash_antes = sha256(GERAR)
    g = carregar_gerar()
    trabalho = bpy.data.collections.new("Referencia")
    bpy.context.scene.collection.children.link(trabalho)
    g["TRABALHO"] = trabalho

    casos = []
    for nome, tipo, argumentos in CASOS:
        ob = construir(g, tipo, argumentos)
        bm, abertas, volume, area, minimo, tamanho = g["analisar"](ob)
        vertices = sorted({tuple(arredondar(v.co)) for v in bm.verts})
        bm.free()
        if abertas:
            raise SystemExit(f"{nome}: {abertas} arestas abertas no Blender")
        casos.append({
            "nome": nome,
            "tipo": tipo,
            "argumentos": argumentos,
            "volume": round(volume, 4),
            "area": round(area, 4),
            "min": arredondar(minimo),
            "max": arredondar(minimo + tamanho),
            "vertices": [list(v) for v in vertices],
        })

    perfil = g["perfil_u"](20, 8, 2, 3)
    if sha256(GERAR) != hash_antes:
        raise SystemExit("gerar.py mudou durante a execucao")
    saida = {
        "sha256_gerar_py": hash_antes,
        "blender": bpy.app.version_string,
        "segmentos": g["SEGMENTOS"],
        "casas": CASAS,
        "perfil_u": {"argumentos": [20, 8, 2, 3], "pontos": [arredondar(p) for p in perfil]},
        "casos": casos,
    }
    with open(SAIDA, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(saida, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    print(f"REFERENCIA: {len(casos)} casos em {SAIDA}")


principal()
