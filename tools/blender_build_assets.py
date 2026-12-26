"""Highway Runner: Lorry Chase — Blender 4.x asset generator.

Run: blender -b --python tools/blender_build_assets.py
Outputs GLB models to assets/models/ for Three.js GLTFLoader.
Convention: Blender +Y = vehicle front (glTF -Z), +Z = up, origin on ground.
Dimensions match runtime S3 = 0.03 (world units -> metres).
"""

import bpy, os, math

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'assets', 'models'))
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, rough=0.5, metal=0.2, emissive=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emissive:
        bsdf.inputs['Emission Color'].default_value = (*emissive, 1.0)
        bsdf.inputs['Emission Strength'].default_value = strength
    return m


def box(name, loc, size, mat, bevel=0.03, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    if rot:
        o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = o.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.append(mat)
    return o


def cyl(name, loc, r, depth, mat, axis='Z', verts=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc)
    o = bpy.context.active_object
    o.name = name
    if axis == 'X':
        o.rotation_euler = (0, math.pi / 2, 0)
    elif axis == 'Y':
        o.rotation_euler = (math.pi / 2, 0, 0)
    o.data.materials.append(mat)
    return o


def sphere(name, loc, r, mat, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    if scale:
        o.scale = scale
    o.data.materials.append(mat)
    return o


def wheel(prefix, x, y, r, w, rubber, rim):
    return [cyl(prefix + '_tyre', (x, y, r), r, w, rubber, 'X'),
            cyl(prefix + '_rim', (x, y, r), r * 0.55, w + 0.02, rim, 'X', 12)]


def export(key):
    bpy.ops.object.select_all(action='SELECT')
    path = os.path.join(OUT, key + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True)
    print('EXPORTED', path)


M = {}
def mats():
    M['orange'] = material('CabOrange', (0.72, 0.32, 0.09), 0.42, 0.35)
    M['orange_hi'] = material('CabOrangeHi', (0.86, 0.48, 0.16), 0.38, 0.3)
    M['white'] = material('BodyWhite', (0.82, 0.86, 0.89), 0.55, 0.25)
    M['silver'] = material('CorrugatedSteel', (0.74, 0.80, 0.84), 0.55, 0.3)
    M['chrome'] = material('Chrome', (0.75, 0.80, 0.85), 0.22, 0.85)
    M['dark'] = material('DarkTrim', (0.08, 0.10, 0.13), 0.72, 0.25)
    M['rubber'] = material('TyreRubber', (0.05, 0.055, 0.065), 0.9, 0.02)
    M['glass'] = material('Glass', (0.12, 0.24, 0.34), 0.12, 0.65)
    M['amber'] = material('AmberLivery', (0.85, 0.48, 0.08), 0.45, 0.2)
    M['teal'] = material('TealLivery', (0.08, 0.38, 0.29), 0.5, 0.2)
    M['red_lamp'] = material('TailRed', (0.9, 0.08, 0.12), 0.2, 0.1, (1, 0.05, 0.08), 2.2)
    M['head_lamp'] = material('HeadLamp', (1, 0.95, 0.78), 0.2, 0.1, (1, 0.92, 0.7), 2.5)
    M['blue_lamp'] = material('SirenBlue', (0.1, 0.45, 1), 0.2, 0.1, (0.1, 0.45, 1), 3)
    M['red_siren'] = material('SirenRed', (1, 0.1, 0.15), 0.2, 0.1, (1, 0.1, 0.15), 3)
    M['navy'] = material('PoliceNavy', (0.09, 0.18, 0.32), 0.45, 0.25)
    M['car_red'] = material('CarRed', (0.62, 0.16, 0.19), 0.3, 0.45)
    M['bus_teal'] = material('BusTeal', (0.12, 0.48, 0.4), 0.4, 0.3)
    M['cream'] = material('Cream', (0.84, 0.86, 0.85), 0.5, 0.2)
    M['yellow'] = material('AutoYellow', (0.88, 0.68, 0.12), 0.4, 0.3)
    M['leaf'] = material('PalmLeaf', (0.13, 0.38, 0.18), 0.85, 0.02)
    M['wood'] = material('Trunk', (0.36, 0.26, 0.15), 0.9, 0.02)
    M['wall'] = material('ShopWall', (0.78, 0.70, 0.58), 0.85, 0.02)
    M['roof'] = material('TileRoof', (0.58, 0.22, 0.15), 0.75, 0.05)
    M['concrete'] = material('Concrete', (0.48, 0.52, 0.56), 0.85, 0.05)
    M['steel'] = material('Steel', (0.7, 0.76, 0.8), 0.28, 0.8)


def build_cab():
    reset(); mats()
    W, L = 92 * 0.03, 118 * 0.03
    box('chassis', (0, 0, 1.0), (W * 0.95, L * 0.96, 1.2), M['dark'])
    box('lower_cab', (0, -L * 0.03, 1.95), (W, L * 0.78, 1.8), M['orange'])
    box('upper_cab', (0, L * 0.06, 3.4), (W * 0.94, L * 0.68, 1.4), M['orange_hi'])
    box('fairing', (0, L * 0.1, 4.15), (W * 0.88, L * 0.55, 0.55), M['orange_hi'], 0.12, (0.08, 0, 0))
    box('windshield', (0, L * 0.37, 3.3), (W * 0.84, 0.06, 1.0), M['glass'], 0.01, (-0.16, 0, 0))
    box('rear_glass', (0, -L * 0.28, 3.4), (W * 0.7, 0.06, 0.6), M['glass'])
    for s in (-1, 1):
        box('door_glass_' + str(s), (s * W * 0.49, L * 0.05, 3.2), (0.05, L * 0.36, 0.8), M['glass'])
        box('mirror_arm_' + str(s), (s * W * 0.56, L * 0.3, 3.0), (0.08, 0.6, 0.08), M['chrome'])
        box('mirror_' + str(s), (s * W * 0.61, L * 0.45, 2.9), (0.12, 0.28, 0.55), M['dark'])
        cyl('exhaust_' + str(s), (s * W * 0.48, -L * 0.32, 2.6), 0.09, 3.1, M['chrome'])
        box('headlamp_' + str(s), (s * W * 0.35, L * 0.51, 1.45), (0.42, 0.07, 0.24), M['head_lamp'])
        wheel('fw_' + str(s), s * W * 0.47, -L * 0.32, 0.56, 0.34, M['rubber'], M['chrome'])
        wheel('rw_' + str(s), s * W * 0.47, L * 0.22, 0.56, 0.32, M['rubber'], M['chrome'])
    box('grille', (0, L * 0.5, 1.55), (W * 0.8, 0.08, 0.95), M['dark'])
    box('bumper', (0, L * 0.52, 0.85), (W * 1.02, 0.22, 0.34), M['chrome'])
    for x in (-W * 0.3, 0, W * 0.3):
        box('marker', (x, L * 0.3, 4.35), (0.12, 0.12, 0.1), M['amber'])
    export('cab')


def build_trailer():
    reset(); mats()
    W, L = 98 * 0.03, 220 * 0.03
    box('chassis', (0, 0, 1.05), (W * 0.9, L * 0.98, 0.35), M['dark'])
    box('container', (0, 0, 2.85), (W, L, 3.15), M['silver'], 0.04)
    for side in (-1, 1):
        for i in range(-9, 10):
            box('rib_%s_%s' % (side, i), (side * (W / 2 + 0.015), i * 0.34, 2.85),
                (0.03, 0.06, 3.05), M['chrome'], 0)
        box('stripe_amber_%s' % side, (side * (W / 2 + 0.02), 0, 2.55), (0.03, L, 0.4), M['amber'], 0)
        box('stripe_teal_%s' % side, (side * (W / 2 + 0.025), 0, 2.2), (0.03, L, 0.12), M['teal'], 0)
    for x in (-W * 0.41, -W * 0.32, W * 0.32, W * 0.41):
        cyl('lock_rod_' + str(x), (x, -L * 0.52, 2.85), 0.035, 3.0, M['chrome'], 'Y', 8)
    box('seal', (0, -L * 0.525, 2.6), (0.85, 0.04, 0.65), M['cream'], 0.01)
    box('underride', (0, -L * 0.52, 0.68), (W * 0.9, 0.14, 0.24), M['chrome'])
    for s in (-1, 1):
        box('tail_' + str(s), (s * W * 0.38, -L * 0.525, 1.45), (0.42, 0.06, 0.24), M['red_lamp'])
        box('mudflap_' + str(s), (s * W * 0.38, -L * 0.51, 0.55), (0.65, 0.04, 0.7), M['dark'])
        wheel('axle1_' + str(s), s * W * 0.46, -L * 0.28, 0.55, 0.28, M['rubber'], M['chrome'])
        wheel('axle2_' + str(s), s * W * 0.46, -L * 0.38, 0.55, 0.28, M['rubber'], M['chrome'])
    export('trailer')


def build_jeep():
    reset(); mats()
    W, L = 70 * 0.03, 126 * 0.03
    box('body', (0, 0, 0.9), (W, L, 0.85), M['white'])
    box('cabin', (0, -L * 0.06, 1.72), (W * 0.92, L * 0.55, 0.9), M['navy'])
    box('windshield', (0, L * 0.22, 1.75), (W * 0.84, 0.05, 0.68), M['glass'], 0, (-0.14, 0, 0))
    box('rear_glass', (0, -L * 0.34, 1.75), (W * 0.8, 0.05, 0.55), M['glass'])
    box('lightbar', (0, -0.05, 2.24), (W * 0.62, 0.2, 0.12), M['dark'])
    box('siren_red', (-W * 0.18, -0.05, 2.34), (0.42, 0.18, 0.18), M['red_siren'])
    box('siren_blue', (W * 0.18, -0.05, 2.34), (0.42, 0.18, 0.18), M['blue_lamp'])
    for s in (-1, 1):
        box('police_decal_' + str(s), (s * W * 0.51, 0, 1.22), (0.03, L * 0.34, 0.38), M['white'], 0)
        box('tail_' + str(s), (s * W * 0.36, -L * 0.52, 1.05), (0.28, 0.06, 0.2), M['red_lamp'])
        wheel('fw_' + str(s), s * W * 0.48, -L * 0.32, 0.42, 0.24, M['rubber'], M['chrome'])
        wheel('rw_' + str(s), s * W * 0.48, L * 0.32, 0.42, 0.24, M['rubber'], M['chrome'])
    cyl('spare', (0, -L * 0.54, 1.35), 0.36, 0.16, M['rubber'], 'Y')
    export('jeep')


def build_car():
    reset(); mats()
    W, L = 70 * 0.03, 128 * 0.03
    box('lower', (0, 0, 0.72), (W, L, 0.62), M['car_red'])
    box('cabin', (0, -L * 0.04, 1.28), (W * 0.86, L * 0.5, 0.58), M['car_red'])
    box('windshield', (0, L * 0.21, 1.3), (W * 0.8, 0.04, 0.44), M['glass'], 0, (-0.2, 0, 0))
    box('rear_glass', (0, -L * 0.29, 1.3), (W * 0.78, 0.04, 0.4), M['glass'], 0, (0.18, 0, 0))
    for s in (-1, 1):
        box('tail_' + str(s), (s * W * 0.35, -L * 0.51, 0.78), (0.3, 0.06, 0.18), M['red_lamp'])
        box('head_' + str(s), (s * W * 0.35, L * 0.51, 0.78), (0.28, 0.06, 0.16), M['head_lamp'])
        wheel('fw_' + str(s), s * W * 0.47, -L * 0.3, 0.36, 0.2, M['rubber'], M['chrome'])
        wheel('rw_' + str(s), s * W * 0.47, L * 0.3, 0.36, 0.2, M['rubber'], M['chrome'])
    export('car')


def build_bus():
    reset(); mats()
    W, L = 84 * 0.03, 210 * 0.03
    box('body', (0, 0, 1.7), (W, L, 2.4), M['bus_teal'])
    box('roof', (0, 0, 3.0), (W * 0.98, L * 0.98, 0.28), M['cream'])
    box('front_glass', (0, L * 0.5, 2.1), (W * 0.88, 0.05, 0.7), M['glass'])
    box('rear_glass', (0, -L * 0.5, 2.1), (W * 0.88, 0.05, 0.6), M['glass'])
    for s in (-1, 1):
        for i in range(-3, 4):
            box('win_%s_%s' % (s, i), (s * W * 0.5, i * 0.85, 2.15), (0.04, 0.72, 0.72), M['glass'], 0)
        box('tail_' + str(s), (s * W * 0.36, -L * 0.51, 0.85), (0.3, 0.06, 0.22), M['red_lamp'])
        wheel('fw_' + str(s), s * W * 0.47, -L * 0.34, 0.48, 0.26, M['rubber'], M['chrome'])
        wheel('rw_' + str(s), s * W * 0.47, L * 0.34, 0.48, 0.26, M['rubber'], M['chrome'])
    export('bus')


def build_auto():
    reset(); mats()
    W, L = 54 * 0.03, 88 * 0.03
    box('body', (0, 0, 0.65), (W * 0.9, L * 0.92, 0.75), M['yellow'])
    box('canopy', (0, -L * 0.1, 1.45), (W * 0.9, L * 0.62, 0.95), M['dark'])
    box('roof', (0, -L * 0.1, 1.98), (W * 0.88, L * 0.66, 0.12), M['yellow'])
    box('rear_glass', (0, -L * 0.42, 1.32), (W * 0.72, 0.04, 0.5), M['glass'])
    box('tail', (0, -L * 0.47, 1.0), (0.18, 0.06, 0.16), M['red_lamp'])
    wheel('fw', (0), -L * 0.36, 0.32, 0.16, M['rubber'], M['chrome'])
    for s in (-1, 1):
        wheel('rw_' + str(s), s * W * 0.42, L * 0.28, 0.32, 0.16, M['rubber'], M['chrome'])
    export('auto')


def build_bike():
    reset(); mats()
    box('frame', (0, 0, 0.72), (0.38, 1.5, 0.45), M['navy'])
    cyl('fork', (0, -0.42, 1.1), 0.12, 0.6, M['dark'], 'Y', 8)
    sphere('helmet', (0, 0.1, 1.42), 0.21, M['cream'])
    box('tail', (0, -1.1, 0.95), (0.16, 0.06, 0.12), M['red_lamp'])
    wheel('fw', 0, -0.68, 0.32, 0.12, M['rubber'], M['chrome'])
    wheel('rw', 0, 0.68, 0.32, 0.12, M['rubber'], M['chrome'])
    export('bike')


def build_heli():
    reset(); mats()
    sphere('fuselage', (0, 0, 0), 1.5, M['navy'], (0.9, 1.7, 0.8))
    sphere('cockpit', (0, 1.0, 0.2), 0.95, M['glass'])
    box('tailboom', (0, -3.2, 0.3), (0.25, 4.2, 0.25), M['navy'])
    box('tailfin', (0, -5.1, 0.7), (0.1, 0.7, 0.9), M['navy'])
    cyl('mast', (0, 0, 1.4), 0.08, 0.9, M['steel'])
    box('rotor1', (0, 0, 1.9), (8.5, 0.28, 0.07), M['dark'], 0.01)
    box('rotor2', (0, 0, 1.9), (0.28, 8.5, 0.07), M['dark'], 0.01)
    box('spotlight', (0, 0.3, -1.1), (0.2, 0.2, 0.2), M['head_lamp'])
    export('heli')


def build_props():
    reset(); mats()
    # barricade
    box('board', (0, 0, 0.85), (3.6, 0.14, 0.72), M['amber'])
    for s in (-1, 1):
        box('leg_' + str(s), (s * 1.6, 0, 0.45), (0.12, 0.12, 0.9), M['steel'])
        box('lamp_' + str(s), (s * 1.4, 0, 1.28), (0.16, 0.16, 0.16), M['red_siren'])
    export('barricade')

    reset(); mats()
    box('bar', (0, 0, 0.07), (3.9, 0.45, 0.14), M['dark'])
    for i in range(-6, 7):
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.09, depth=0.28, location=(i * 0.29, 0, 0.22))
        bpy.context.active_object.data.materials.append(M['steel'])
    export('spikes')

    reset(); mats()
    cyl('trunk', (0, 0, 3.75), 0.2, 7.5, M['wood'], 'Z', 10)
    for i in range(9):
        a = i * math.tau / 9
        box('frond_' + str(i), (math.sin(a) * 1.5, math.cos(a) * 1.5, 7.3),
            (0.48, 3.4, 0.04), M['leaf'], 0, (0.25, 0, a))
    export('palm')

    reset(); mats()
    cyl('trunk', (0, 0, 1.6), 0.24, 3.2, M['wood'], 'Z', 10)
    for i, (x, y, z, r) in enumerate([(0, 0, 4.2, 1.7), (1.1, 0.6, 3.7, 1.2), (-0.9, -0.5, 3.9, 1.3), (0.3, 0.4, 5.1, 1.2)]):
        sphere('foliage_' + str(i), (x, y, z), r, M['leaf'])
    export('tree')

    reset(); mats()
    box('walls', (0, 0, 2.1), (6, 5, 4.2), M['wall'])
    box('roof', (0, 0, 4.65), (6.6, 5.6, 0.24), M['roof'], 0, (0.08, 0, 0))
    box('sign', (0, 2.56, 3.35), (5.4, 0.1, 0.7), M['amber'])
    box('shutter', (0, 2.54, 2.1), (5.1, 0.06, 0.9), M['dark'])
    export('shop')

    reset(); mats()
    cyl('pole', (0, 0, 3.75), 0.09, 7.5, M['steel'], 'Z', 8)
    box('arm', (0.55, 0, 7.45), (1.2, 0.08, 0.08), M['steel'])
    box('lamp', (1.05, 0, 7.35), (0.36, 0.16, 0.16), M['head_lamp'])
    export('lamp')

    reset(); mats()
    box('booth', (0, 0, 1.7), (3.6, 3.2, 3.4), M['cream'])
    box('canopy', (0, 0, 3.6), (3.8, 3.4, 0.7), M['teal'])
    box('glass', (0, 1.62, 2.1), (2.4, 0.06, 1.0), M['glass'])
    export('toll_booth')

    reset(); mats()
    box('mast', (0, 0, 7), (0.45, 0.45, 14), M['amber'])
    box('jib', (3.5, 0, 14), (9, 0.4, 0.4), M['amber'])
    box('cabin', (6.5, 0, 12.5), (2.4, 1.4, 1.2), M['roof'])
    box('container1', (-2.5, 0, 1.1), (3.2, 6, 2.2), M['navy'])
    box('container2', (-2.5, 0, 3.3), (3.2, 6, 2.2), M['orange'])
    export('crane')

    reset(); mats()
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=4.5, depth=10, location=(0, 0, 5))
    bpy.context.active_object.data.materials.append(M['wall'])
    export('cliff')

    reset(); mats()
    box('canopy', (0, 0, 4.0), (7, 8, 0.4), M['cream'])
    box('sign', (0, 4.05, 4.3), (7.1, 0.2, 0.7), M['teal'])
    for x in (-2.6, 2.6):
        box('pillar_' + str(x), (x, -3.4, 2), (0.24, 0.24, 4), M['concrete'])
    for x in (-1.5, 1.5):
        box('pump_' + str(x), (x, 0, 0.9), (0.9, 0.7, 1.8), M['cream'])
    export('hideout')

    reset(); mats()
    box('skid', (0, 0, 0.01), (0.28, 2.0, 0.01), M['dark'])
    export('skid')

    reset(); mats()
    box('wall_l', (-5.6, 0, 2.7), (1.2, 13, 5.4), M['concrete'])
    box('wall_r', (5.6, 0, 2.7), (1.2, 13, 5.4), M['concrete'])
    box('roof', (0, 0, 5.5), (12.4, 13, 0.7), M['dark'])
    export('tunnel')


if __name__ == '__main__':
    build_cab(); build_trailer(); build_jeep(); build_car(); build_bus()
    build_auto(); build_bike(); build_heli(); build_props()
    print('ALL BLENDER ASSETS EXPORTED TO', OUT)
