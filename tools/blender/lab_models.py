"""โมเดลอุปกรณ์ของห้องทดลองเสมือน ฟิสิกส์ 6 (กิจกรรม 18.1, 19.1, 20.1, 20.2 และแลปเสริมโฟโตอิเล็กทริก)

สร้างใหม่ทั้งหมดด้วย:  blender -b --factory-startup -P tools/blender/lab_models.py -- public/labs [polarizer|spectrum|photo|dice ...]
หน่วยเมตร · ผิวโต๊ะคือ z = 0 · ด้านหน้าอุปกรณ์หันไปทาง -Y (three.js: +Z)
"""
import bpy, math, sys, os
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(ARGS[0])
AXIS = 0.115  # ความสูงของแนวแสงจากผิวโต๊ะ (ต้องตรงกับ AXIS_Y ใน polarizer/scene.ts)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name, color, rough=0.5, metal=0.0, emit=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 1
    return m


def finish(o, m, bevel=0.0, seg=3):
    o.data.materials.clear()
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("bevel", "BEVEL")
        b.width, b.segments, b.limit_method = bevel, seg, "ANGLE"
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    return o


def box(size, loc, m, bevel=0.002, seg=3, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, m, bevel, seg)


def cyl(r, h, loc, m, axis="Z", bevel=0.0, v=48, r2=None):
    rot = {"Z": (0, 0, 0), "Y": (math.pi / 2, 0, 0), "X": (0, math.pi / 2, 0)}[axis]
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot)
    return finish(bpy.context.object, m, bevel)


def cut(o, cutter):
    b = o.modifiers.new("cut", "BOOLEAN")
    b.object, b.operation, b.solver = cutter, "DIFFERENCE", "EXACT"
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier="cut")
    bpy.data.objects.remove(cutter)


def tube(ro, ri, h, loc, m, axis="Y", bevel=0.0008, v=72):
    o = cyl(ro, h, loc, m, axis, 0, v)
    cut(o, cyl(ri, h * 3, loc, m, axis, 0, v))
    return finish(o, m, bevel, 2)


def text(s, size, loc, m, rot=(math.pi / 2, 0, 0)):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.object
    o.data.body, o.data.size, o.data.align_x, o.data.align_y = s, size, "CENTER", "CENTER"
    o.data.extrude = 0.0002
    o.data.resolution_u = 3
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def wire(points, r, m):
    c = bpy.data.curves.new("wire", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", r, 3, 10
    s = c.splines.new("BEZIER")
    s.bezier_points.add(len(points) - 1)
    for p, co in zip(s.bezier_points, points):
        p.co = co
        p.handle_left_type = p.handle_right_type = "AUTO"
    o = bpy.data.objects.new("wire", c)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    c.materials.append(m)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def join(name, parts, origin=(0, 0, 0)):
    for x in bpy.context.selected_objects:
        x.select_set(False)
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    o.name = name
    o.location = (0, 0, 0)  # ฉากฝั่งเว็บเป็นคนวางตำแหน่ง
    return o


def export(name):
    path = os.path.join(OUT, name)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True, export_yup=True)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"LAB {name}: {os.path.getsize(path)/1024:.0f} KB, {tris} tris")


# ------------------------------------------------------------------ กิจกรรม 18.1
def polarizer():
    reset()
    steel = mat("steel", (0.62, 0.65, 0.7), 0.28, 1)
    black = mat("black", (0.018, 0.02, 0.028), 0.42)
    blue = mat("enamelBlue", (0.03, 0.13, 0.34), 0.35, 0.2)
    cream = mat("cream", (0.78, 0.74, 0.62), 0.45)
    red = mat("red", (0.6, 0.02, 0.03), 0.35)
    white = mat("print", (0.9, 0.92, 0.95), 0.6)
    brass = mat("brass", (0.75, 0.5, 0.16), 0.25, 1)
    refl = mat("reflector", (0.85, 0.85, 0.82), 0.3, 0.6)

    # กล่องแสง: ตัวถังโลหะกลวง ช่องกลมด้านหน้า ครีบระบายความร้อนด้านบน หลอดอยู่ข้างใน
    W, D, H = 0.15, 0.17, 0.17
    body = box((W, D, H), (0, 0, AXIS), blue, 0.007, 4)
    cut(body, box((W - 0.01, D - 0.01, H - 0.01), (0, 0, AXIS), blue, 0))
    cut(body, cyl(0.044, 0.05, (0, -D / 2, AXIS), blue, "Y", 0, 72))
    for i in range(6):
        cut(body, box((0.09, 0.006, 0.05), (0, -0.045 + i * 0.018, AXIS + H / 2), blue, 0.0025, 2))
    parts = [body, tube(0.052, 0.043, 0.014, (0, -D / 2 - 0.005, AXIS), black)]
    for x in (-0.055, 0.055):
        for y in (-0.06, 0.06):
            parts.append(cyl(0.009, 0.03, (x, y, 0.015), black, bevel=0.002))
    for x, m in ((-0.018, red), (0.018, black)):
        parts.append(cyl(0.007, 0.02, (x, D / 2 + 0.008, 0.075), m, "Y", 0.0015, 24))
        parts.append(cyl(0.0035, 0.012, (x, D / 2 + 0.02, 0.075), brass, "Y", 0.0005, 16))
    parts.append(cyl(0.041, 0.004, (0, 0.045, AXIS), refl, "Y", 0.001))
    parts.append(cyl(0.012, 0.03, (0, 0.03, AXIS), brass, "Y", 0.001, 32))
    parts.append(text("RAY BOX  12 V", 0.011, (0, -D / 2 - 0.0002, AXIS + 0.068), white))
    join("LightBox", parts)

    # หม้อแปลงโวลต์ต่ำ
    w, d, h = 0.15, 0.12, 0.11
    parts = [box((w, d, h), (0, 0, h / 2 + 0.006), cream, 0.008, 4),
             box((w - 0.016, 0.003, h - 0.02), (0, -d / 2 - 0.0005, h / 2 + 0.006), black, 0.001, 2)]
    for x in (-0.055, 0.055):
        for y in (-0.04, 0.04):
            parts.append(cyl(0.008, 0.008, (x, y, 0.004), black, bevel=0.001, v=24))
        parts.append(box((0.012, 0.012, 0.03), (x, 0, h + 0.02), black, 0.003))
    parts.append(box((0.125, 0.018, 0.012), (0, 0, h + 0.036), black, 0.005, 4))
    yf = -d / 2 - 0.002
    knob = (-0.03, yf - 0.008, 0.066)
    parts += [cyl(0.02, 0.016, knob, steel, "Y", 0.002, 40)]
    # ขีดสเกล 2–12 V รอบปุ่ม เข็มชี้ที่ 8 V ตามใบกิจกรรม
    for i, v in enumerate((2, 4, 6, 8, 10, 12)):
        a = math.radians(220 - i * 52)
        parts.append(text(str(v), 0.0085, (knob[0] + 0.029 * math.cos(a), yf - 0.0002, knob[2] + 0.029 * math.sin(a)), white))
        if v == 8:
            parts.append(box((0.016, 0.001, 0.003), (knob[0] + 0.010 * math.cos(a), knob[1] - 0.0085, knob[2] + 0.010 * math.sin(a)), red, 0.0004, 1, (0, -a, 0)))
    for x, m in ((0.025, red), (0.05, black)):
        parts.append(cyl(0.008, 0.018, (x, yf - 0.007, 0.035), m, "Y", 0.0015, 24))
        parts.append(cyl(0.004, 0.012, (x, yf - 0.019, 0.035), brass, "Y", 0.0005, 16))
    parts.append(text("AC  OUTPUT", 0.0075, (0.037, yf - 0.0002, 0.053), white))
    parts.append(text("LOW VOLTAGE", 0.0085, (0.032, yf - 0.0002, 0.092), white))
    join("Transformer", parts)

    # ขาตั้งวงแหวน (อยู่กับที่) — จุดกำเนิดที่ผิวโต๊ะใต้แกนแสง
    R = 0.062
    stand = [tube(R + 0.006, R + 0.0006, 0.014, (0, 0, AXIS), black, v=96),
             cyl(0.0055, AXIS - R - 0.008, (0, 0, (AXIS - R - 0.004) / 2 + 0.006), steel, bevel=0.0005, v=24),
             cyl(0.011, 0.016, (0, 0, AXIS - R - 0.010), black, bevel=0.002, v=32),
             box((0.085, 0.055, 0.012), (0, 0, 0.006), black, 0.004, 4),
             cyl(0.009, 0.012, (0, 0, 0.017), steel, bevel=0.0015, v=32)]
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.006, radius2=0, depth=0.003, location=(0, -0.0085, AXIS + R + 0.0045), rotation=(math.pi / 2, 0, 0))
    stand.append(finish(bpy.context.object, red))
    join("Holder", stand)

    # วงแหวนหมุน — จุดกำเนิดที่แกนแสง หมุนรอบแกน z ของ three.js
    ring = [tube(R, 0.047, 0.010, (0, 0, 0), steel, v=96)]
    for i in range(48):
        a = 2 * math.pi * i / 48
        ring.append(cyl(0.0011, 0.009, (R * math.cos(a), 0.0, R * math.sin(a)), steel, "Y", 0, 8))
    join("Ring", ring)

    # แผ่นหน้าปัดสเกลมุม (ลายวาดด้วย canvas ฝั่งเว็บ) ไม่ต้องสร้างที่นี่
    # สายไฟ 2 เส้น: หม้อแปลงวางขวามือ (x 0.27, y 0.10) → หลังกล่องแสง (y 0.25+) พิกัดของฉากจริง
    T, L = Vector((0.27, 0.10, 0)), Vector((0, 0.25, 0))
    ws = []
    for tx, lx, m, k in ((0.025, 0.018, red, 0), (0.05, -0.018, black, 1)):
        a = T + Vector((tx, yf - 0.024, 0.035))
        b = L + Vector((lx, D / 2 + 0.025, 0.075))
        side = 0.40 + 0.02 * k
        ws.append(wire([a, a + Vector((0.012, -0.03, -0.018)), Vector((side, 0.03, 0.003)), Vector((side + 0.01, 0.22, 0.003)),
                        Vector((0.27, 0.40 + 0.02 * k, 0.003)), Vector((0.08, 0.42 + 0.02 * k, 0.012)), b + Vector((0.0, 0.03, -0.012)), b], 0.0022, m))
    join("Wires", ws)
    export("polarizer.glb")


# ------------------------------------------------------------------ กิจกรรม 20.1 / 20.2
def dice():
    reset()
    wood = mat("dieWood", (0.80, 0.60, 0.36), 0.55)
    paint = mat("diePaint", (0.85, 0.02, 0.10), 0.4)
    felt = mat("felt", (0.025, 0.10, 0.12), 0.95)
    rim = mat("trayWood", (0.27, 0.12, 0.05), 0.45)
    card = mat("card", (0.10, 0.20, 0.42), 0.6)
    s = 0.016
    # ลูกบาศก์: ตัวไม้ + แผ่นสีบนหน้า (แยกชิ้น เพื่อเปิด/ปิดหน้าที่สองในตอนที่ 2)
    o = box((s, s, s), (0, 0, 0), wood, 0.0016, 3)
    o.name = "DieBody"
    p = box((s * 0.80, s * 0.80, 0.0006), (0, 0, s / 2), paint, 0.0002, 1)
    join("DiePaintTop", [p])
    p = box((s * 0.80, s * 0.80, 0.0006), (0, 0, -s / 2), paint, 0.0002, 1)
    join("DiePaintBottom", [p])

    # ถาด: ช่องในกว้าง 0.40 × 0.30 ขอบสูง 3 ซม. (ต้องตรงกับ TRAY ใน dice_throws.py)
    ix, iy, t, h = 0.40, 0.30, 0.012, 0.034
    parts = [box((ix + 0.004, iy + 0.004, 0.004), (0, 0, 0.002), felt, 0)]
    for sx in (-1, 1):
        parts.append(box((t, iy + 2 * t, h), (sx * (ix + t) / 2, 0, h / 2), rim, 0.003))
        parts.append(box((ix, t, h), (0, sx * (iy + t) / 2, h / 2), rim, 0.003))
    join("Tray", parts)

    # กล่องใส่ลูกบาศก์ เปิดด้านบน — จุดกำเนิดกลางก้นกล่อง
    b = box((0.112, 0.112, 0.075), (0, 0, 0.0375), card, 0.004, 3)
    cut(b, box((0.104, 0.104, 0.075), (0, 0, 0.0415), card, 0.002, 2))
    join("Cup", [b])
    export("dice.glb")


# ------------------------------------------------------------------ กิจกรรม 19.1
def lathe(profile, m, v=40):
    """ผิวหมุนรอบแกน z จากโปรไฟล์ [(รัศมี, ความสูง), ...]"""
    verts = [(r * math.cos(2 * math.pi * i / v), r * math.sin(2 * math.pi * i / v), z) for r, z in profile for i in range(v)]
    faces = [(k * v + i, k * v + (i + 1) % v, (k + 1) * v + (i + 1) % v, (k + 1) * v + i) for k in range(len(profile) - 1) for i in range(v)]
    me = bpy.data.meshes.new("lathe")
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("lathe", me)
    bpy.context.collection.objects.link(o)
    return finish(o, m)


def spectrum():
    """จุดกำเนิดของแหล่งแสงทุกชิ้นคือแกนหลอดที่ผิวโต๊ะ · ตัวเครื่องอยู่หลังไม้เมตร (ห้ามยื่นเกิน y = -0.018)"""
    reset()
    steel = mat("steel", (0.62, 0.65, 0.7), 0.28, 1)
    black = mat("black", (0.018, 0.02, 0.028), 0.42)
    grey = mat("enamelGrey", (0.30, 0.34, 0.36), 0.4, 0.15)
    white = mat("print", (0.9, 0.92, 0.95), 0.6)
    yellow = mat("warning", (0.85, 0.55, 0.02), 0.5)
    red = mat("red", (0.6, 0.02, 0.03), 0.35)
    brass = mat("brass", (0.75, 0.5, 0.16), 0.25, 1)
    wood = mat("rackWood", (0.42, 0.21, 0.08), 0.5)
    glass = mat("glass", (0.9, 0.95, 1), 0.05)
    glow = mat("glow", (1, 1, 1), 0.5)
    card = mat("slideMount", (0.80, 0.80, 0.76), 0.7)

    # แหล่งจ่ายไฟแรงสูงของหลอดสเปกตรัม: ฐาน เสาหลัง แขนยึดหลอดบน-ล่าง
    front = -0.014
    parts = [box((0.17, 0.18, 0.066), (0, front + 0.09, 0.043), grey, 0.006, 4),
             box((0.10, 0.055, 0.37), (0, 0.075, 0.255), grey, 0.006, 4),
             box((0.055, 0.085, 0.034), (0, 0.027, 0.407), black, 0.005, 4),
             box((0.045, 0.045, 0.026), (0, 0.008, 0.088), black, 0.004, 3),
             cyl(0.0105, 0.012, (0, 0, 0.386), black, bevel=0.001),
             cyl(0.0105, 0.006, (0, 0, 0.103), black, bevel=0.001),
             box((0.030, 0.003, 0.022), (0.052, front - 0.0005, 0.045), black, 0.001, 2),
             box((0.036, 0.0012, 0.024), (-0.058, front - 0.0004, 0.045), yellow, 0.0004, 1),
             text("5000 V", 0.0085, (-0.058, front - 0.0012, 0.045), black),
             text("SPECTRUM TUBE", 0.0085, (-0.0, front - 0.0002, 0.052), white),
             text("POWER SUPPLY", 0.0085, (-0.0, front - 0.0002, 0.039), white)]
    for i in range(7):
        parts.append(box((0.06, 0.002, 0.003), (0, 0.0475, 0.25 + i * 0.012), black, 0.0006, 1))
    for x in (-0.07, 0.07):
        for y in (0.01, 0.15):
            parts.append(cyl(0.009, 0.010, (x, y, 0.005), black, bevel=0.001, v=24))
    join("Supply", parts)
    join("Rocker", [box((0.024, 0.006, 0.016), (0, 0, 0), red, 0.0015, 2)])

    # หลอดแก๊ส: ปลายป่องสองข้าง ช่วงกลางเป็นรูเล็ก — จุดกำเนิดกลางหลอด ยาว 0.29
    join("TubeGlass", [lathe([(0.0078, -0.126), (0.0078, -0.078), (0.0066, -0.071), (0.0040, -0.066), (0.0034, -0.060),
                              (0.0034, 0.060), (0.0040, 0.066), (0.0066, 0.071), (0.0078, 0.078), (0.0078, 0.126)], glass)])
    caps = []
    for s in (-1, 1):
        caps.append(cyl(0.0088, 0.022, (0, 0, s * 0.134), steel, bevel=0.0015, v=32))
        caps.append(cyl(0.0009, 0.030, (0, 0, s * 0.112), steel, v=8))
        caps.append(cyl(0.0032, 0.012, (0, 0, s * 0.094), steel, bevel=0.0005, v=16))
    join("TubeCaps", caps)
    join("TubeCore", [cyl(0.0017, 0.136, (0, 0, 0), glow, v=16)])
    join("TubeEnds", [cyl(0.0060, 0.046, (0, 0, s * 0.100), glow, bevel=0.002, v=24) for s in (-1, 1)])

    # ที่เสียบเก็บหลอด
    rack = box((0.16, 0.06, 0.035), (0, 0, 0.0175), wood, 0.004, 3)
    for x in (-0.04, 0.04):
        cut(rack, cyl(0.0098, 0.05, (x, 0, 0.037), wood, v=32))
    join("Rack", [rack, text("H2", 0.013, (-0.04, -0.0302, 0.0175), white), text("Ne", 0.013, (0.04, -0.0302, 0.0175), white)])

    # หลอดไส้แก้วใสบนขั้ว
    parts = [cyl(0.052, 0.018, (0, 0.012, 0.009), black, bevel=0.004, v=64),
             cyl(0.013, 0.09, (0, 0, 0.060), black, bevel=0.002),
             cyl(0.0175, 0.040, (0, 0, 0.118), black, bevel=0.003),
             cyl(0.0132, 0.014, (0, 0, 0.144), brass, bevel=0.001),
             cyl(0.0008, 0.050, (-0.008, 0, 0.180), steel, v=8), cyl(0.0008, 0.105, (0.008, 0, 0.2075), steel, v=8)]
    join("LampBase", parts)
    prof = [(0.0125, 0.150), (0.0135, 0.160), (0.0175, 0.176)]
    for i in range(15):
        a = math.radians(-38 + i * 9.1)
        prof.append((max(0.0003, 0.031 * math.cos(a)), 0.232 + 0.031 * math.sin(a) * (1.35 if a < 0 else 1.05)))
    prof[-1] = (0.0003, prof[-1][1])
    join("LampGlass", [lathe(prof, glass, 56)])
    n = 11
    pts = [Vector((-0.008, 0, 0.205))] + [Vector((0.0016 * math.cos(i * math.pi / 2), 0.0016 * math.sin(i * math.pi / 2), 0.208 + i * 0.0486 / (4 * n))) for i in range(4 * n + 1)] + [Vector((0.008, 0, 0.2595))]
    c = wire(pts, 0.00045, glow)
    join("Filament", [c])

    # สายไฟจากหลังเครื่องไปตกขอบโต๊ะ
    join("Cord", [wire([Vector(p) for p in ((0.03, 0.14, 0.02), (0.04, 0.19, 0.006), (0.09, 0.25, 0.0035), (0.05, 0.32, 0.0035), (0.09, 0.385, 0.004), (0.095, 0.40, -0.05))], 0.0032, black)])

    # ขาตั้งไม้เมตร: จับขอบล่างของไม้ (ผิวหน้าไม้อยู่ที่ y = 0 หนา 8 มม. ขอบล่างสูง 0.0925)
    join("RulerStand", [box((0.055, 0.085, 0.012), (0, 0.004, 0.006), black, 0.003, 3),
                        cyl(0.0055, 0.082, (0, 0.004, 0.048), steel, bevel=0.0005, v=24),
                        box((0.034, 0.018, 0.008), (0, 0.004, 0.0885), black, 0.0015, 2),
                        box((0.034, 0.004, 0.012), (0, -0.0022, 0.0925), black, 0.001, 2),
                        box((0.034, 0.004, 0.026), (0, 0.0102, 0.0995), black, 0.001, 2),
                        cyl(0.005, 0.010, (0, 0.017, 0.100), steel, "Y", 0.001, 20)])

    # เกรตติงในกรอบสไลด์ บนขาตั้ง (กลางช่องสูง 0.25)
    E = 0.25
    frame = box((0.066, 0.0035, 0.066), (0, 0, E), card, 0.0012, 2)
    cut(frame, box((0.044, 0.02, 0.044), (0, 0, E), card, 0))
    join("GratingStand", [frame,
                          text("5300 LINES/CM", 0.0052, (0, -0.0019, E + 0.0275), black),
                          box((0.030, 0.012, 0.016), (0, 0, E - 0.038), black, 0.002, 2),
                          cyl(0.0055, E - 0.055, (0, 0, (E - 0.045) / 2 + 0.005), steel, bevel=0.0005, v=24),
                          cyl(0.010, 0.022, (0, 0, 0.026), black, bevel=0.002, v=32),
                          cyl(0.044, 0.014, (0, 0, 0.007), black, bevel=0.003, v=64)])
    export("spectrum.glb")


# ------------------------------------------------------------------ แลปเสริม 19.2 โฟโตอิเล็กทริก
def photo():
    """แสงเดินทางตามแกน +x ที่ความสูง A · จุดกำเนิดของทุกชิ้นอยู่ที่ผิวโต๊ะ (ยกเว้น Wheel, Knob = แกนหมุน)"""
    reset()
    A = 0.15
    steel = mat("steel", (0.62, 0.65, 0.7), 0.28, 1)
    silver = mat("cathode", (0.70, 0.68, 0.62), 0.38, 0.9)
    black = mat("black", (0.018, 0.02, 0.028), 0.42)
    grey = mat("enamelGrey", (0.30, 0.34, 0.36), 0.4, 0.15)
    cream = mat("cream", (0.78, 0.74, 0.62), 0.45)
    white = mat("print", (0.9, 0.92, 0.95), 0.6)
    red = mat("red", (0.6, 0.02, 0.03), 0.35)
    brown = mat("bakelite", (0.09, 0.035, 0.02), 0.3)
    brass = mat("brass", (0.75, 0.5, 0.16), 0.25, 1)
    glass = mat("glass", (0.9, 0.95, 1), 0.05)
    face_x = (math.pi / 2, 0, math.pi / 2)  # ตัวอักษรหันไปทาง +x

    # โคมหลอดไอปรอท ลำแสงออกทาง +x
    body = box((0.13, 0.12, 0.20), (0, 0, A + 0.01), grey, 0.008, 4)
    cut(body, box((0.12, 0.11, 0.19), (0, 0, A + 0.01), grey, 0))
    cut(body, cyl(0.024, 0.05, (0.065, 0, A), grey, "X", v=64))
    for i in range(5):
        cut(body, box((0.006, 0.08, 0.04), (-0.036 + i * 0.018, 0, A + 0.11), grey, 0.002, 2))
    parts = [body, tube(0.031, 0.0235, 0.035, (0.080, 0, A), black, "X"),
             box((0.15, 0.13, 0.014), (0, 0, 0.007), black, 0.004, 3), cyl(0.014, 0.04, (0, 0, 0.032), steel),
             text("MERCURY LAMP", 0.012, (0, -0.0602, A + 0.045), white), text("Hg", 0.03, (0, -0.0602, A + 0.005), white)]
    join("HgLamp", parts)

    # จานแผ่นกรองแสงหมุนได้ 6 ช่อง ช่องบนสุดตรงแนวแสง
    R, r = 0.048, 0.0165
    disc = cyl(0.073, 0.006, (0, 0, 0), black, "X", v=96)
    rims, words = [], []
    for i, nm in enumerate((313, 365, 405, 436, 546, 578)):
        phi = math.radians(60 * i)
        c = (0, -R * math.sin(phi), R * math.cos(phi))
        cut(disc, cyl(r, 0.03, c, black, "X", v=48))
        rims.append(tube(r + 0.002, r - 0.0004, 0.009, c, steel, "X", 0.0005, 48))
        t = text(str(nm), 0.0085, (0.0031, 0, R - 0.0235), white, face_x)
        t.matrix_world = Matrix.Rotation(phi, 4, "X") @ t.matrix_world
        words.append(t)
    finish(disc, black, 0.001, 2)
    join("Wheel", [disc, cyl(0.007, 0.014, (0, 0, 0), steel, "X", 0.001), *rims, *words])
    hub = A - R
    join("WheelStand", [box((0.07, 0.10, 0.012), (-0.012, 0, 0.006), black, 0.004, 3),
                        cyl(0.0055, hub, (-0.016, 0, hub / 2 + 0.006), steel),
                        cyl(0.010, 0.014, (-0.014, 0, hub), black, "X", 0.0015)])

    # ม่านปรับความเข้มแสง (ใบม่านวาดฝั่งเว็บ)
    join("IrisStand", [tube(0.036, 0.0275, 0.012, (0, 0, A), black, "X", 0.001),
                       cyl(0.0035, 0.022, (0, 0, A + 0.046), steel, bevel=0.001, v=20),
                       cyl(0.0055, A - 0.045, (0, 0, (A - 0.036) / 2 + 0.004), steel),
                       cyl(0.036, 0.013, (0, 0, 0.0065), black, bevel=0.003, v=64)])

    # หลอดโฟโต: แคโทดโค้งครึ่งทรงกระบอก เปิดรับแสงทาง -x แอโนดเป็นแท่งที่แกนกลาง
    base = [box((0.11, 0.11, 0.022), (0, 0, 0.011), black, 0.005, 4), cyl(0.031, 0.036, (0, 0, 0.040), brown, bevel=0.004, v=64),
            cyl(0.034, 0.006, (0, 0, 0.060), steel, bevel=0.001, v=64)]
    for y, m in ((-0.03, red), (0.03, black)):
        base.append(cyl(0.006, 0.014, (0.060, y, 0.011), m, "X", 0.001, 24))
    base.append(text("PHOTOTUBE", 0.0095, (0, -0.0552, 0.011), white))
    for x, y in ((0.018, 0.012), (0.018, -0.012)):
        base.append(cyl(0.0011, 0.05, (x, y, 0.086), steel, v=10))
    base.append(cyl(0.0015, 0.135, (0, 0, 0.1275), steel, v=16))
    base.append(cyl(0.004, 0.012, (0, 0, 0.069), glass, v=20))
    join("TubeBase", base)
    H, rc, n = 0.076, 0.024, 28
    verts, faces = [], []
    for rr in (rc, rc + 0.0012):
        for i in range(n + 1):
            a = math.radians(-82 + 164 * i / n)
            verts += [(rr * math.cos(a), rr * math.sin(a), A - H / 2), (rr * math.cos(a), rr * math.sin(a), A + H / 2)]
    k = 2 * (n + 1)
    for i in range(n):
        a = 2 * i
        faces += [(a, a + 1, a + 3, a + 2), (k + a, k + a + 2, k + a + 3, k + a + 1), (a, a + 2, k + a + 2, k + a), (a + 1, k + a + 1, k + a + 3, a + 3)]
    faces += [(0, k, k + 1, 1), (k - 2, k - 1, 2 * k - 1, 2 * k - 2)]
    me = bpy.data.meshes.new("cathode")
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new("cathode", me)
    bpy.context.collection.objects.link(o)
    join("Cathode", [finish(o, silver)])
    prof = [(0.028, 0.062), (0.0325, 0.070), (0.0335, 0.082), (0.0335, 0.205)]
    prof += [(max(0.0003, 0.0335 * math.cos(math.radians(a))), 0.205 + 0.026 * math.sin(math.radians(a))) for a in range(10, 91, 10)]
    join("TubeGlass", [lathe(prof, glass, 64)])

    # แหล่งจ่ายไฟปรับค่าได้ + มิเตอร์สองช่อง (ตัวเลขวาดฝั่งเว็บ)
    W, D, Hh = 0.24, 0.13, 0.145
    f = -D / 2
    parts = [box((W, D, Hh), (0, 0, Hh / 2 + 0.008), cream, 0.008, 4), box((W - 0.016, 0.003, Hh - 0.018), (0, f - 0.0005, Hh / 2 + 0.008), black, 0.001, 2)]
    for x in (-0.1, 0.1):
        for y in (-0.045, 0.045):
            parts.append(cyl(0.009, 0.010, (x, y, 0.005), black, bevel=0.001, v=24))
    yf = f - 0.0022
    for x, s in ((-0.056, "VOLTAGE  (V)"), (0.056, "CURRENT  (uA)")):
        parts.append(box((0.100, 0.003, 0.046), (x, f - 0.001, 0.112), grey, 0.001, 2))
        parts.append(text(s, 0.0085, (x, yf, 0.080), white))
    for i in range(11):
        a = math.radians(225 - 27 * i)
        parts.append(box((0.006, 0.0008, 0.0012), (-0.056 + 0.027 * math.cos(a), yf, 0.044 + 0.027 * math.sin(a)), white, 0, 1, (0, -a, 0)))
    for x, m in ((0.030, red), (0.056, black), (0.082, brass)):
        parts.append(cyl(0.0075, 0.018, (x, yf - 0.006, 0.036), m, "Y", 0.0015, 24))
    join("Meter", parts)
    join("Knob", [cyl(0.019, 0.018, (0, 0, 0), black, "Y", 0.002, 40), box((0.0025, 0.001, 0.014), (0, -0.0093, 0.010), white, 0.0002, 1)])

    # สายไฟ: หลอดโฟโต (x 0.10) → ช่องเสียบหน้ามิเตอร์ (x 0.42, y -0.06)
    ws = []
    for i, (y, x, m) in enumerate(((-0.03, 0.030, red), (0.03, 0.056, black))):
        a, b = Vector((0.168, y, 0.011)), Vector((0.42 + x, -0.06 + yf - 0.016, 0.036))
        ws.append(wire([a, a + Vector((0.025, -0.02, -0.006)), Vector((0.235 + 0.01 * i, -0.12, 0.003)), Vector((0.32, -0.215 - 0.02 * i, 0.003)),
                        Vector((b.x - 0.02, b.y - 0.055 - 0.012 * i, 0.006)), b + Vector((0, -0.016, -0.004)), b], 0.0022, m))
    join("Leads", ws)
    export("photo.glb")


for name in ARGS[1:] or ("polarizer", "spectrum", "photo", "dice"):
    {"polarizer": polarizer, "spectrum": spectrum, "photo": photo, "dice": dice}[name]()
