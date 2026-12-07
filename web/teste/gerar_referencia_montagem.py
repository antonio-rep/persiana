"""Gera web/teste/referencia_montagem.json para os testes da aplicacao web.

Abre cada saida/<janela>/montagem.blend (gravado pelo gerar.py) SEM gravar
nada nele e exporta, por objeto da colecao "Montagem": a caixa local da
malha, a posicao e a rotacao nos quadros fechada, aberta e recolhida. Das
tiras de forro exporta ainda os quadros-chave da animacao (altura e angulo).

Os quadros-chave, e nao quadros avaliados no meio do caminho: as curvas do
montagem.blend estao em BEZIER (a preferencia LINEAR que o gerar.py pede nao
vale em segundo plano), entao entre as chaves o Blender suaviza e as laminas
chegam a se cruzar. As chaves trazem os valores que o gerar.py calculou.

Uso (Blender 5.1, em segundo plano):
    blender --background --factory-startup --disable-autoexec \
            --python-exit-code 1 --python web/teste/gerar_referencia_montagem.py

Rodar de novo se o gerar.py ou os arquivos de saida/ mudarem: o teste confere
o sha256 de cada montagem.blend.
"""

import hashlib
import json
import os

import bpy

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
SAIDA = os.path.join(AQUI, "referencia_montagem.json")
JANELAS = ["janela_exemplo", "janela_233x144"]
QUADROS = {"fechada": 1, "aberta": 41, "recolhida": 161}
CASAS = 6


def arredondar(valores):
    return [round(float(v), CASAS) for v in valores]


def sha256(caminho):
    resumo = hashlib.sha256()
    with open(caminho, "rb") as arquivo:
        for bloco in iter(lambda: arquivo.read(1 << 20), b""):
            resumo.update(bloco)
    return resumo.hexdigest()


def ler(janela):
    caminho = os.path.join(RAIZ, "saida", janela, "montagem.blend")
    bpy.ops.wm.open_mainfile(filepath=caminho, load_ui=False, use_scripts=False)
    cena = bpy.context.scene
    objetos = sorted(bpy.data.collections["Montagem"].objects, key=lambda ob: ob.name)
    saida = []
    for ob in objetos:
        cantos = [tuple(c) for c in ob.bound_box]
        saida.append({
            # "m_forro.003" -> "forro"; "m_travessa_1" -> "travessa_1"
            "peca": ob.name.split(".")[0][2:],
            "min": arredondar(min(c[i] for c in cantos) for i in range(3)),
            "max": arredondar(max(c[i] for c in cantos) for i in range(3)),
            "quadros": {},
        })
    for nome, quadro in QUADROS.items():
        cena.frame_set(quadro)
        for ob, item in zip(objetos, saida):
            if ob.rotation_mode != "XYZ":
                raise SystemExit(f"{ob.name}: modo de rotacao inesperado {ob.rotation_mode}")
            # matrix_world ja traz a animacao avaliada no quadro.
            posicao, rotacao, escala = ob.matrix_world.decompose()
            if any(abs(e - 1) > 1e-6 for e in escala):
                raise SystemExit(f"{ob.name}: escala inesperada {tuple(escala)}")
            item["quadros"][nome] = {
                "posicao": arredondar(posicao),
                "matriz": [arredondar(linha[:3]) for linha in ob.matrix_world.to_3x3()],
            }
    # Laminas de baixo para cima, pela altura no quadro fechada.
    cena.frame_set(QUADROS["fechada"])
    forros = sorted((ob for ob in objetos if ob.name.split(".")[0] == "m_forro"),
                    key=lambda ob: ob.matrix_world.translation.z)
    chaves = []
    for ob in forros:
        curvas = {(fc.data_path, fc.array_index): fc for fc in curvas_de(ob)}
        chaves.append({
            # [quadro, valor] de cada chave: altura (Z) e giro em torno de X.
            "z": [arredondar(k.co) for k in curvas[("location", 2)].keyframe_points],
            "giro_x": [arredondar(k.co) for k in curvas[("rotation_euler", 0)].keyframe_points],
        })
    return {"sha256_montagem_blend": sha256(caminho), "objetos": saida, "chaves_do_forro": chaves}


def curvas_de(ob):
    """Curvas de animacao do objeto, com ou sem as camadas das acoes novas do Blender."""
    acao = ob.animation_data.action
    try:
        return list(acao.fcurves)
    except AttributeError:
        return [fc for camada in acao.layers for trecho in camada.strips
                for bolsa in trecho.channelbags for fc in bolsa.fcurves]


def principal():
    dados = {
        "gerado_por": "web/teste/gerar_referencia_montagem.py",
        "blender": bpy.app.version_string,
        "quadros": QUADROS,
        "janelas": {janela: ler(janela) for janela in JANELAS},
    }
    with open(SAIDA, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    for janela, d in dados["janelas"].items():
        print(f"{janela}: {len(d['objetos'])} objetos")
    print(f"gravado {SAIDA}")


principal()
