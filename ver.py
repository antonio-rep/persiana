"""Abre a montagem no Blender com cores por objeto e a vista enquadrada.

Uso:
    blender saida/<nome>/montagem.blend --python ver.py
"""

import bpy


def preparar():
    for janela in bpy.context.window_manager.windows:
        for area in janela.screen.areas:
            if area.type != "VIEW_3D":
                continue
            espaco = area.spaces.active
            espaco.shading.type = "SOLID"
            espaco.shading.color_type = "OBJECT"
            espaco.shading.show_cavity = True
            espaco.clip_start, espaco.clip_end = 1, 100000
            regiao = next(r for r in area.regions if r.type == "WINDOW")
            with bpy.context.temp_override(window=janela, area=area, region=regiao):
                bpy.ops.view3d.view_all(center=False)
    return None  # nao repetir


bpy.app.timers.register(preparar, first_interval=0.5)
