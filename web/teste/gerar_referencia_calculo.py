# -*- coding: utf-8 -*-
"""Grava a referencia de calculo usada pelos testes da aplicacao web.

Executa o `calcular()` do gerar.py FORA do Blender: extrai do arquivo o trecho
que vai de `def erro` ate o fim de `calcular` (so usa math, json e
SimpleNamespace) e roda sobre as duas configuracoes de referencia e sobre
variacoes geradas com semente fixa. Para cada caso grava a configuracao, o
`g` calculado (inteiro, ou ate o ponto em que `erro()` parou), a mensagem de
erro e os avisos.

Uso, a partir de qualquer pasta (Python 3, sem dependencias):

    python web/teste/gerar_referencia_calculo.py

Rodar de novo sempre que o gerar.py mudar: o teste confere o hash do arquivo.
"""

import copy
import hashlib
import io
import json
import math
import os
import random
from types import SimpleNamespace

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, "..", ".."))
GERAR = os.path.join(RAIZ, "gerar.py")
SAIDA = os.path.join(AQUI, "referencia_calculo.json")
CONFIGS = ["config.json", "config_janela_233x144.json"]
SEMENTE = 20261206
VARIACOES = 60

# Casos dirigidos: trocas sobre config_janela_233x144.json para cair em um
# erro ou limite especifico que o sorteio pode nao atingir.
DIRIGIDOS = [
    ("mesa no limite: lmax == mesa - 10", {("impressora", "comprimento_max_peca"): 290}),
    ("lmax acima de mesa - 10", {("impressora", "comprimento_max_peca"): 290.5}),
    ("casca do forro igual a metade da espessura", {("lamina", "espessura"): 4, ("lamina", "casca_mm"): 2}),
    ("casca do forro logo abaixo da metade", {("lamina", "espessura"): 4, ("lamina", "casca_mm"): 1.99}),
    ("pino no limite: tp - 1", {("ponteira", "pino_diametro"): 9}),
    ("pino acima de tp - 1", {("ponteira", "pino_diametro"): 9.01}),
    ("sem cabos", {("vao", "cabos"): 0}),
    ("sem dilatacao", {("lamina", "variacao_temperatura_c"): 0}),
    # Parte 2: guia, suporte, fixacao, travessa.
    ("pino folgado no perfil U (aviso)", {("guia", "perfil_largura"): 13}),
    ("folga do pino no limite de 1.0 (sem aviso)", {("guia", "perfil_largura"): 12}),
    ("pino justo demais no perfil U", {("guia", "perfil_largura"): 10.4}),
    ("folga do pino no limite de 0.25", {("guia", "perfil_largura"): 10.5}),
    ("pino curto para a dilatacao", {("ponteira", "pino_comprimento"): 12}),
    ("pino encosta no fundo do canal", {("guia", "perfil_altura"): 14}),
    ("afastamento abaixo do minimo", {("fixacao", "afastamento_nominal"): 4}),
    ("afastamento no minimo", {("fixacao", "afastamento_nominal"): 4.5}),
    ("porca alta para o fundo do suporte", {("fixacao", "porca_altura"): 8, ("guia", "suporte_fundo"): 3}),
    ("perfil raso para a lingua da travessa", {
        ("guia", "perfil_altura"): 14, ("guia", "perfil_parede"): 3, ("guia", "perfil_largura"): 15.5,
        ("ponteira", "pino_diametro"): 9, ("ponteira", "pino_comprimento"): 8,
        ("lamina", "variacao_temperatura_c"): 0}),
    ("travessa baixa para o tambor", {("travessa", "altura"): 44}),
    ("travessa na altura minima do tambor", {("travessa", "altura"): 45}),
    ("cordoes de elevacao cruzam o de inclinacao", {("cordoes", "elevacao_diametro"): 4, ("lamina", "largura"): 80}),
    ("cordao de elevacao grosso sem cruzar", {("cordoes", "elevacao_diametro"): 4}),
    ("lamina estreita para a travessa", {("lamina", "largura"): 40}),
    ("parede da travessa mais grossa que o piso", {("travessa", "parede"): 6, ("travessa", "altura"): 60}),
]


class ErroDeCalculo(Exception):
    pass


def carregar_nucleo():
    """Devolve o namespace com LIMITES e calcular() do gerar.py."""
    with io.open(GERAR, encoding="utf-8", newline="") as arquivo:
        bruto = arquivo.read()
    fonte = bruto.replace("\r\n", "\n")
    inicio = fonte.index("def erro(mensagem):")
    fim = fonte.index("# Primitivas")
    fim = fonte.rindex("\n# ---", 0, fim)
    ns = {"math": math, "json": json, "SimpleNamespace": SimpleNamespace, "AVISOS": []}
    exec(compile(fonte[inicio:fim], "gerar.py (trecho)", "exec"), ns)

    def erro(mensagem):
        raise ErroDeCalculo(mensagem)

    ns["erro"] = erro
    ns["aviso"] = lambda mensagem: ns["AVISOS"].append(mensagem)
    # Hash so do trecho executado, com fim de linha normalizado (nao depende
    # de CRLF/LF). O teste da aplicacao refaz esta conta sobre o gerar.py atual.
    return ns, hashlib.sha256(fonte[inicio:fim].encode("utf-8")).hexdigest()


def rodar(ns, config):
    """Executa calcular() guardando o `g` parcial se erro() interromper."""
    ns["AVISOS"].clear()
    capturado = {}

    class Espiao(SimpleNamespace):
        def __init__(self, **kw):
            super().__init__(**kw)
            capturado["g"] = self

    ns["SimpleNamespace"] = Espiao
    mensagem = None
    try:
        ns["calcular"](copy.deepcopy(config))
    except ErroDeCalculo as e:
        mensagem = str(e)
    finally:
        ns["SimpleNamespace"] = SimpleNamespace
    g = {}
    for chave, valor in sorted(vars(capturado["g"]).items()):
        g[chave] = json.loads(json.dumps(valor))  # tuplas viram listas
    return {"config": config, "g": g, "erro": mensagem, "avisos": list(ns["AVISOS"])}


def arredondar(valor, minimo, maximo):
    """Valor com ate 3 casas, como alguem digitaria, sem sair do intervalo."""
    return min(maximo, max(minimo, round(valor, 3)))


def variar(rng, base, limites, inteiros):
    """Copia de `base` com alguns campos sorteados dentro dos limites."""
    c = copy.deepcopy(base)
    campos = sorted(limites)
    modo = rng.random()
    if modo < 0.5:
        escolhidos = rng.sample(campos, rng.randint(1, 3))
    elif modo < 0.85:
        escolhidos = rng.sample(campos, rng.randint(4, 8))
    else:
        escolhidos = campos
    for secao, chave in escolhidos:
        minimo, maximo = limites[(secao, chave)]
        if (secao, chave) in inteiros:
            c[secao][chave] = rng.randint(int(minimo), int(maximo))
        elif modo >= 0.85:
            # Tudo sorteado ao mesmo tempo: fica perto do valor da base, senao
            # quase todo caso para no primeiro erro.
            atual = base[secao][chave]
            largura = (maximo - minimo) * 0.08
            c[secao][chave] = arredondar(rng.uniform(atual - largura, atual + largura), minimo, maximo)
        else:
            c[secao][chave] = arredondar(rng.uniform(minimo, maximo), minimo, maximo)
    return c


def principal():
    ns, hash_fonte = carregar_nucleo()
    limites = ns["LIMITES"]
    inteiros = {("vao", "cabos"), ("lamina", "reguas_por_caixa")}
    bases = []
    casos = []
    for nome in CONFIGS:
        with io.open(os.path.join(RAIZ, nome), encoding="utf-8-sig") as arquivo:
            config = json.load(arquivo)
        bases.append(config)
        caso = rodar(ns, config)
        caso["origem"] = nome
        casos.append(caso)
    rng = random.Random(SEMENTE)
    for i in range(VARIACOES):
        base = bases[i % len(bases)]
        config = variar(rng, base, limites, inteiros)
        config["nome"] = "variacao_%02d" % i
        caso = rodar(ns, config)
        caso["origem"] = "variacao %d de %s" % (i, CONFIGS[i % len(CONFIGS)])
        casos.append(caso)
    for rotulo, trocas in DIRIGIDOS:
        config = copy.deepcopy(bases[1])
        for (secao, chave), valor in trocas.items():
            config[secao][chave] = valor
        config["nome"] = "dirigido_%02d" % len([c for c in casos if c["origem"].startswith("dirigido")])
        caso = rodar(ns, config)
        caso["origem"] = "dirigido: " + rotulo
        casos.append(caso)
    dados = {
        "aviso": "Arquivo gerado por web/teste/gerar_referencia_calculo.py. Nao editar a mao.",
        "sha256_trecho_gerar_py": hash_fonte,
        "python": "valores produzidos pelo calcular() do gerar.py",
        "casos": casos,
    }
    with io.open(SAIDA, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, indent=1, sort_keys=True, allow_nan=False)
        arquivo.write("\n")
    com_erro = sum(1 for c in casos if c["erro"])
    print("casos: %d (%d com erro, %d completos)" % (len(casos), com_erro, len(casos) - com_erro))
    por_erro = {}
    for c in casos:
        if c["erro"]:
            chave = c["erro"][:48]
            por_erro[chave] = por_erro.get(chave, 0) + 1
    for chave, n in sorted(por_erro.items(), key=lambda kv: -kv[1]):
        print("  %2d  %s" % (n, chave))
    print("gravado:", SAIDA)


if __name__ == "__main__":
    principal()
