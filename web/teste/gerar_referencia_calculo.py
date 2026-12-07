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
    # Parte 3: largura, estacoes, altura, suportes, segmentos.
    ("vao estreito", {("vao", "largura"): 200}),
    ("lamina maior que a regua de forro", {("lamina", "regua_comprimento"): 2000}),
    ("lamina cabe justa na regua", {("lamina", "regua_comprimento"): 2254.1}),
    ("lamina nao cabe por pouco na regua", {("lamina", "regua_comprimento"): 2254}),
    ("cabos demais para a largura", {("vao", "cabos"): 7, ("vao", "largura"): 470}),
    ("sete cabos em vao largo", {("vao", "cabos"): 7, ("vao", "largura"): 4000, ("lamina", "regua_comprimento"): 6000,
                                 ("lamina", "variacao_temperatura_c"): 10}),
    ("sobreposicao maior que a lamina fechada", {("lamina", "sobreposicao_min"): 100}),
    ("sobreposicao no limite", {("lamina", "sobreposicao_min"): 78.9}),
    ("vao baixo", {("vao", "altura"): 300}),
    ("vao alto", {("vao", "altura"): 4000}),
    ("barra de perfil curta", {("guia", "barra_comprimento"): 1400}),
    ("barra de perfil do tamanho da guia", {("guia", "barra_comprimento"): 1438}),
    ("uma barra por guia", {("guia", "barra_comprimento"): 2000}),
    ("segmento de travessa curto", {("impressora", "comprimento_max_peca"): 100, ("impressora", "mesa"): 110}),
    ("lastro mais alto que a ancora do cabo", {("barra_inferior", "lastro_espessura"): 30}),
    # Parte 4: recolhida, forro, estimativas, cabo, puxada, profundidade.
    ("regua mais estreita que a lamina", {("lamina", "regua_largura"): 80}),
    ("regua da largura da lamina", {("lamina", "regua_largura"): 100}),
    ("tres tiras por regua", {("lamina", "regua_largura"): 300}),
    ("duas laminas por regua", {("lamina", "regua_comprimento"): 6000}),
    ("uma regua por caixa", {("lamina", "reguas_por_caixa"): 1}),
    ("sem vento", {("vento", "pressao_pa"): 0}),
    ("vento fracionario", {("vento", "pressao_pa"): 250.5}),
    ("vento forte sem cabos", {("vento", "pressao_pa"): 2000, ("vao", "cabos"): 0}),
    ("cabo bem tensionado", {("cabo", "tensao_n"): 1500}),
    ("vao raso", {("vao", "profundidade"): 100}),
    ("vao raso de profundidade fracionaria", {("vao", "profundidade"): 100.5}),
    ("vao da profundidade do conjunto", {("vao", "profundidade"): 119.75}),
    ("lamina leve sem lastro", {("lamina", "massa_kg_m2"): 0.5, ("barra_inferior", "lastro_kg_m"): 0}),
    ("forro mole", {("lamina", "modulo_elasticidade_mpa"): 500}),
]

# Erros que nenhuma troca simples atinge: busca com semente, sorteando todos
# os campos dentro dos limites, ate TENTATIVAS_DE_BUSCA. O primeiro achado
# vira caso; se nada for achado, fica registrado como nao atingido.
PROCURADOS = [
    "vao estreito demais para as estacoes das pontas",
    "vao baixo demais para os suportes da guia",
]
TENTATIVAS_DE_BUSCA = 150000

# Amostras para conferir, na aplicacao, as contas que o Python faz do jeito
# dele: formato "%.Nf" (arredonda o valor binario exato, empate para o par) e
# divisao inteira de float (//).
AMOSTRAS_FORMATO = [
    (0.25, 1), (0.35, 1), (1.25, 1), (1.15, 1), (2.675, 2), (4.5, 1), (4.5, 0), (2250.5, 0),
    (2251.5, 0), (0.5, 0), (1.5, 0), (7.9, 1), (7.95, 1), (8.05, 1), (0.05, 1), (0.15, 1),
    (66.50788393199063, 2), (11.588329958677688, 0), (8.2, 1), (1e-7, 1), (0.0, 1),
    (999.95, 1), (99.5, 0), (5.0, 1), (12.345, 2), (1.005, 2), (83.9, 0), (0.45, 1),
]
# Formato "g" (6 algarismos significativos, sem zeros a direita, notacao
# cientifica fora de 1e-4..1e6), usado em uma mensagem de aviso.
AMOSTRAS_GERAL = [
    300, 300.0, 250.5, 1385.21, 1385.215, 0, 0.0, 2000, 100000.5, 100001.5, 123456.5, 999999.5,
    1234567, 1e6, 999999.4, 0.0001, 0.00001234, 1e-5, 0.000123456789, 0.1, 12.5, 1e22, 1.5e-7,
    100, 123456789.0, 0.30000000000000004, 2.5e-5, 1234565.0, 9.9999995, 0.99999949999,
]
AMOSTRAS_DIVISAO = [
    (6000, 1441.0), (6000, 1438.0), (3000, 2254.076), (200, 100), (200, 66.6), (7.0, 0.1),
    (1.0, 0.1), (0.3, 0.1), (6.0, 0.2), (1438.0, 1441.0), (2882.0, 1441.0), (1e6, 3.3),
    (5.5, 1.1), (9.0, 3.0), (4.35, 0.01), (100.0, 33.333333333333336),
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


def procurar(ns, limites, inteiros, base):
    """Sorteia configuracoes ate cair em cada erro de PROCURADOS (ou desistir)."""
    rng = random.Random(SEMENTE + 1)
    achados = {p: None for p in PROCURADOS}
    campos = sorted(limites)
    for _ in range(TENTATIVAS_DE_BUSCA):
        if all(v is not None for v in achados.values()):
            break
        c = copy.deepcopy(base)
        for secao, chave in campos:
            minimo, maximo = limites[(secao, chave)]
            if (secao, chave) in inteiros:
                c[secao][chave] = rng.randint(int(minimo), int(maximo))
            else:
                c[secao][chave] = arredondar(rng.uniform(minimo, maximo), minimo, maximo)
        ns["AVISOS"].clear()
        try:
            ns["calcular"](c)
        except ErroDeCalculo as e:
            for p in PROCURADOS:
                if achados[p] is None and str(e).startswith(p):
                    achados[p] = c
    return achados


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
            minimo, maximo = limites[(secao, chave)]
            if not minimo <= valor <= maximo:
                # Caso fora dos limites nunca chegaria ao calcular() de verdade.
                raise SystemExit("caso dirigido fora dos limites: %s (%s.%s = %r)" % (rotulo, secao, chave, valor))
            config[secao][chave] = valor
        config["nome"] = "dirigido_%02d" % len([c for c in casos if c["origem"].startswith("dirigido")])
        caso = rodar(ns, config)
        caso["origem"] = "dirigido: " + rotulo
        casos.append(caso)
    achados = procurar(ns, limites, inteiros, bases[1])
    for prefixo in PROCURADOS:
        if achados.get(prefixo) is not None:
            config = achados[prefixo]
            config["nome"] = "procurado_%02d" % PROCURADOS.index(prefixo)
            caso = rodar(ns, config)
            caso["origem"] = "procurado: " + prefixo
            casos.append(caso)
    dados = {
        "aviso": "Arquivo gerado por web/teste/gerar_referencia_calculo.py. Nao editar a mao.",
        "sha256_trecho_gerar_py": hash_fonte,
        "python": "valores produzidos pelo calcular() do gerar.py",
        "casos": casos,
        "erros_nao_atingidos": {
            "tentativas": TENTATIVAS_DE_BUSCA,
            "mensagens": [p for p in PROCURADOS if achados.get(p) is None],
        },
        "amostras_formato": [[v, n, "%.*f" % (n, v)] for v, n in AMOSTRAS_FORMATO],
        "amostras_geral": [[v, format(v, "g")] for v in AMOSTRAS_GERAL],
        "amostras_divisao": [[a, b, a // b] for a, b in AMOSTRAS_DIVISAO],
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
    for p in PROCURADOS:
        print("procurado:", "ACHADO " if achados.get(p) is not None else "nao atingido", "-", p)
    print("gravado:", SAIDA)


if __name__ == "__main__":
    principal()
