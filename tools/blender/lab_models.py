"""โมเดลอุปกรณ์ของห้องทดลองเสมือน ฟิสิกส์ ม.6 (กิจกรรม 15.1–15.4, 17.1–17.6, 18.1, 19.1, 20.1, 20.2 และแลปเสริมโฟโตอิเล็กทริก)

สร้างใหม่ทั้งหมดด้วย:  blender -b --factory-startup -P tools/blender/lab_models.py -- public/labs [polarizer|spectrum|photo|dice|magnet|matter ...]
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


# ------------------------------------------------------------------ กิจกรรม 15.1–15.4 (เล่ม 5)
def magnet():
    reset()
    steel = mat("steel", (0.62, 0.65, 0.7), 0.28, 1)
    black = mat("black", (0.018, 0.02, 0.028), 0.42)
    white = mat("print", (0.9, 0.92, 0.95), 0.6)
    ink = mat("ink", (0.02, 0.02, 0.03), 0.6)
    red = mat("red", (0.6, 0.02, 0.03), 0.35)
    blue = mat("blue", (0.03, 0.10, 0.5), 0.35)
    brass = mat("brass", (0.75, 0.5, 0.16), 0.25, 1)
    copper = mat("copper", (0.80, 0.33, 0.14), 0.28, 1)
    green = mat("cell", (0.03, 0.25, 0.14), 0.35, 0.3)
    wood = mat("ply", (0.50, 0.31, 0.15), 0.6)
    top = (0, 0, 0)

    def post(x, y, z, m):
        return [cyl(0.0055, 0.014, (x, y, z + 0.007), m, bevel=0.0015, v=24), cyl(0.0028, 0.006, (x, y, z + 0.016), brass, v=16)]

    # กระบะถ่าน 1.5 V × 4 · ขั้วบวก/ลบอยู่ปลาย +x
    parts = [box((0.170, 0.084, 0.010), (0, 0, 0.005), black, 0.002)]
    for y in (-0.0405, 0.0405):
        parts.append(box((0.170, 0.003, 0.024), (0, y, 0.015), black, 0.001))
    for x in (-0.0835, 0.060):
        parts.append(box((0.003, 0.084, 0.024), (x, 0, 0.015), black, 0.001))
    for i, y in enumerate((-0.019, 0.019)):
        for j, x in enumerate((-0.046, 0.022)):
            d = 1 if i == 0 else -1
            parts += [cyl(0.0168, 0.056, (x, y, 0.027), green, "X", 0.0015), cyl(0.0170, 0.012, (x + d * 0.021, y, 0.027), brass, "X", 0.001),
                      cyl(0.005, 0.005, (x + d * 0.030, y, 0.027), steel, "X", 0.001, 20)]
            parts.append(text("1.5 V", 0.012, (x - d * 0.006, y, 0.0439), white, top))
    parts += post(0.073, -0.020, 0.010, red) + post(0.073, 0.020, 0.010, black)
    parts += [text("+", 0.016, (0.073, -0.036, 0.0103), white, top), text("-", 0.016, (0.073, 0.036, 0.0103), white, top)]
    join("Battery", parts)

    # สวิตช์ใบมีด · จุดหมุนใบมีดอยู่ที่ x = -0.026 สูง 0.026
    parts = [box((0.100, 0.044, 0.012), (0, 0, 0.006), wood, 0.002), *post(-0.042, 0, 0.012, black), *post(0.042, 0, 0.012, black)]
    for x in (-0.026, 0.022):
        for y in (-0.0035, 0.0035):
            parts.append(box((0.009, 0.0014, 0.020), (x, y, 0.021), copper, 0.0004, 1))
    join("Switch", parts)
    join("Blade", [box((0.056, 0.0028, 0.007), (0.026, 0, 0), copper, 0.0006, 1), cyl(0.0055, 0.024, (0.064, 0, 0), black, "X", 0.002, 24),
                   cyl(0.0018, 0.011, (0, 0, 0), steel, "Y", v=16)])

    # แกลแวนอมิเตอร์ · เข็มหมุนรอบจุด (0, 0.050) หน้าปัดหันเข้าหาผู้เรียน
    f = -0.024
    parts = [box((0.150, 0.075, 0.030), (0, 0, 0.015), black, 0.004), box((0.140, 0.040, 0.108), (0, 0.002, 0.084), black, 0.005),
             box((0.126, 0.002, 0.090), (0, f + 0.005, 0.086), white, 0.0005, 1)]
    for i in range(-10, 11):
        a = math.radians(90 - i * 4.5)
        L = 0.009 if i % 5 == 0 else 0.0055
        parts.append(box((L, 0.0006, 0.0009), ((0.066 - L / 2) * math.cos(a), f + 0.0038, 0.050 + (0.066 - L / 2) * math.sin(a)), ink, 0, 1, (0, -a, 0)))
        if i % 5 == 0:
            parts.append(text(str(abs(i)), 0.0075, (0.0725 * math.cos(a), f + 0.0038, 0.050 + 0.0725 * math.sin(a)), ink))
    parts += [text("G", 0.016, (0, f + 0.0038, 0.082), ink), box((0.126, 0.004, 0.018), (0, f + 0.003, 0.0475), black, 0.001, 1), cyl(0.004, 0.006, (0, f + 0.001, 0.050), steel, "Y", 0.0005, 20)]
    for x, m in ((-0.045, black), (0.045, red)):
        parts.append(cyl(0.007, 0.018, (x, -0.044, 0.016), m, "Y", 0.0015, 24))
        parts.append(cyl(0.0032, 0.008, (x, -0.056, 0.016), brass, "Y", v=16))
    join("Galvo", parts)
    join("GalvoNeedle", [box((0.0011, 0.0007, 0.060), (0, 0, 0.030), red, 0, 1)])

    # เข็มทิศ · ขั้วเหนือ (แดง) ชี้ +x
    parts = [cyl(0.0165, 0.007, (0, 0, 0.0035), brass, bevel=0.001, v=64)]
    cut(parts[0], cyl(0.0148, 0.010, (0, 0, 0.0065), brass, v=64))
    parts += [cyl(0.0148, 0.0008, (0, 0, 0.0019), white, v=64), cyl(0.0008, 0.0035, (0, 0, 0.0035), brass, v=12)]
    for i in range(24):
        a = math.radians(15 * i)
        parts.append(box((0.0028 if i % 6 == 0 else 0.0014, 0.0004, 0.0002), (0.0129 * math.cos(a), 0.0129 * math.sin(a), 0.0024), ink, 0, 1, (0, 0, a)))
    join("Compass", parts)
    halves = []
    for sgn, m in ((1, red), (-1, steel)):
        me = bpy.data.meshes.new("n")
        w, t, L = 0.0028, 0.0007, 0.0118
        v = [(0, -w, 0), (sgn * L, 0, 0), (0, w, 0), (0, -w, t), (sgn * L, 0, t), (0, w, t)]
        fc = [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2)] if sgn < 0 else [(2, 1, 0), (4, 5, 3), (1, 4, 3, 0), (2, 5, 4, 1)]
        me.from_pydata(v, [], fc)
        o = bpy.data.objects.new("n", me)
        bpy.context.collection.objects.link(o)
        halves.append(finish(o, m))
    join("CompassNeedle", halves + [cyl(0.0013, 0.0016, (0, 0, 0.0008), brass, v=16)])

    # แท่งแม่เหล็ก · ขั้ว N อยู่ปลาย +x จุดกำเนิดกลางแท่ง
    parts = []
    for sgn, m, s in ((1, red, "N"), (-1, blue, "S")):
        parts += [box((0.055, 0.020, 0.014), (sgn * 0.0275, 0, 0), m, 0.0008, 2), text(s, 0.014, (sgn * 0.043, 0, 0.0071), white, top),
                  text(s, 0.011, (sgn * 0.043, -0.0101, 0), white)]
    join("BarMagnet", parts)

    # ขดลวดทองแดงเคลือบฉนวนบนแกนกลวง · แกนขดลวดสูง 0.045
    A, n = 0.045, 26
    pts = []
    for i in range(n * 16 + 1):
        a = 2 * math.pi * i / 16
        pts.append((-0.026 + 0.052 * i / (n * 16), 0.0235 * math.sin(a), A + 0.0235 * math.cos(a)))
    c = bpy.data.curves.new("coil", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", 0.00105, 2
    sp = c.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for q, co in zip(sp.points, pts):
        q.co = (*co, 1)
    o = bpy.data.objects.new("coil", c)
    bpy.context.collection.objects.link(o)
    for x in bpy.context.selected_objects:
        x.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    c.materials.append(copper)
    bpy.ops.object.convert(target="MESH")
    coil = finish(bpy.context.object, copper)
    parts = [coil, tube(0.0222, 0.0195, 0.060, (0, 0, A), black, "X", 0.0004), tube(0.031, 0.0195, 0.004, (-0.030, 0, A), black, "X", 0.0008),
             tube(0.031, 0.0195, 0.004, (0.030, 0, A), black, "X", 0.0008), box((0.085, 0.070, 0.012), (0, 0, 0.006), wood, 0.002),
             box((0.006, 0.030, 0.012), (-0.030, 0, 0.015), black, 0.001), box((0.006, 0.030, 0.012), (0.030, 0, 0.015), black, 0.001)]
    parts += post(-0.030, -0.026, 0.012, black) + post(0.030, -0.026, 0.012, red)
    join("CoilStand", parts)

    # ฐานรองรับรูปตัวยูและราง (15.2) · รางอยู่ที่ y = ±0.05 สูง 0.060 (ผิวบน)
    join("Yoke", [box((0.120, 0.150, 0.012), (0, 0.012, 0.018), black, 0.002), box((0.120, 0.008, 0.112), (0, 0.083, 0.068), black, 0.002),
                  box((0.120, 0.124, 0.008), (0, 0.025, 0.120), black, 0.002), box((0.260, 0.180, 0.012), (0, 0.010, 0.006), wood, 0.002)])
    parts = []
    for y in (-0.05, 0.05):
        parts.append(cyl(0.0022, 0.230, (0, y, 0.0578), brass, "X", v=20))
        for x in (-0.110, 0.110):
            parts.append(cyl(0.0035, 0.048, (x, y, 0.036), steel, bevel=0.0006, v=20))
            parts.append(cyl(0.0052, 0.012, (x, y, 0.064), black, bevel=0.001, v=20))
    for y, s in ((-0.05, "A"), (0.05, "B")):
        parts += [box((0.020, 0.0015, 0.020), (0.110, y, 0.079), white, 0.0005, 1), text(s, 0.016, (0.110, y - 0.0009, 0.079), ink)]
    join("Rails", parts)
    join("Rod", [cyl(0.0026, 0.124, (0, 0, 0), copper, "Y", 0.0004, 24), *[tube(0.0042, 0.0024, 0.0015, (0, y, 0), steel, "Y", 0.0002, 24) for y in (-0.055, 0.055)]])
    # แม่เหล็กขั้วข้าง: ขั้ว N อยู่ด้านบน
    join("Slab", [box((0.095, 0.066, 0.007), (0, 0, 0.0035), red, 0.0008, 2), box((0.095, 0.066, 0.007), (0, 0, -0.0035), blue, 0.0008, 2),
                  text("N", 0.008, (0, -0.0331, 0.0035), white), text("S", 0.008, (0, -0.0331, -0.0035), white)])

    # เครื่องกำเนิดไฟฟ้า (15.4) · แกนหมุนชี้เข้าหาผู้เรียน สูง 0.085
    h = 0.085
    parts = [box((0.400, 0.210, 0.014), (-0.060, 0, 0.007), white, 0.003)]
    for sgn, m, s in ((-1, red, "N"), (1, blue, "S")):
        b = box((0.050, 0.070, 0.082), (sgn * 0.062, 0, h), m, 0.002)
        cut(b, cyl(0.043, 0.2, (0, 0, h), m, "Y", v=72))
        parts += [b, text(s, 0.026, (sgn * 0.069, -0.0352, h), white), box((0.050, 0.060, 0.032), (sgn * 0.066, 0, 0.029), black, 0.002)]
    for y in (-0.052, 0.052):
        parts += [box((0.018, 0.006, h - 0.006), (0, y, (h + 0.018) / 2), steel, 0.001), tube(0.012, 0.0035, 0.008, (0, y, h), steel, "Y")]
    parts += [box((0.016, 0.010, h), (-0.200, 0.088, h / 2 + 0.012), steel, 0.001), cyl(0.004, 0.05, (-0.200, 0.066, h), steel, "Y", v=20)]
    join("GenFrame", parts)
    # โรเตอร์: ขดลวดสี่เหลี่ยม ระนาบขดลวดวางนอนเมื่อมุม = 0
    parts = [cyl(0.0032, 0.200, (0, -0.012, 0), steel, "Y", v=20), cyl(0.010, 0.056, (0, 0, 0), black, "Y", 0.001, 32), cyl(0.013, 0.010, (0, 0.074, 0), black, "Y", 0.001, 40)]
    for k in range(5):
        z = (k - 2) * 0.0022
        a, b = 0.0335 - abs(k - 2) * 0.0004, 0.031
        for sx in (-1, 1):
            parts.append(cyl(0.0011, 2 * b, (sx * a, 0, z), copper, "Y", v=10))
        for sy in (-1, 1):
            parts.append(cyl(0.0011, 2 * a, (0, sy * b, z), copper, "X", v=10))
    parts += [box((0.064, 0.050, 0.004), (0, 0, 0), black, 0.001)]
    join("Rotor", parts)
    ins = lambda: cyl(0.0095, 0.034, (0, -0.080, 0), black, "Y", 0.0005, 40)
    join("SlipRings", [ins(), tube(0.0125, 0.0094, 0.011, (0, -0.072, 0), brass, "Y"), tube(0.0125, 0.0094, 0.011, (0, -0.088, 0), brass, "Y")])
    ring = tube(0.0125, 0.0094, 0.026, (0, -0.080, 0), brass, "Y")
    cut(ring, box((0.0022, 0.05, 0.05), (0, -0.080, 0), brass, 0))
    join("SplitRing", [ins(), ring])
    # แปรงสัมผัส: แตะวงแหวนจากด้าน +x (หน้าสัมผัสอยู่ที่ x = 0.0125) ฝั่งเว็บกลับด้านให้อีกข้าง
    join("Brush", [box((0.010, 0.006, 0.006), (0.0178, 0, h), black, 0.0008, 1), box((0.014, 0.0045, 0.0012), (0.028, 0, h), copper, 0.0003, 1),
                   cyl(0.0035, h - 0.008, (0.036, 0, h / 2 + 0.010), steel, v=20), cyl(0.0065, 0.014, (0.036, 0, h + 0.010), black, bevel=0.0015, v=24)])
    # วงล้อมือหมุน
    parts = [tube(0.056, 0.047, 0.012, (0, 0, 0), black, "Y", 0.0015, 96), cyl(0.012, 0.014, (0, 0, 0), black, "Y", 0.001, 32)]
    for i in range(5):
        a = math.radians(72 * i)
        parts.append(box((0.040, 0.006, 0.008), (0.029 * math.cos(a), 0, 0.029 * math.sin(a)), black, 0.001, 1, (0, -a, 0)))
    parts += [cyl(0.0025, 0.034, (0.040, -0.018, 0), steel, "Y", v=16), cyl(0.0065, 0.026, (0.040, -0.030, 0), wood, "Y", 0.002, 24)]
    join("HandWheel", parts)
    export("magnet.glb")


# ------------------------------------------------------------------ กิจกรรม 17.1–17.6
def matter():
    reset()
    steel = mat("steel", (0.62, 0.65, 0.7), 0.28, 1)
    black = mat("black", (0.018, 0.02, 0.028), 0.42)
    white = mat("print", (0.9, 0.92, 0.95), 0.6)
    red = mat("red", (0.6, 0.02, 0.03), 0.35)
    brass = mat("brass", (0.75, 0.5, 0.16), 0.25, 1)
    copper = mat("copper", (0.80, 0.33, 0.14), 0.28, 1)
    rail = mat("rail", (0.23, 0.085, 0.035), 0.5)
    ply = mat("ply", (0.50, 0.31, 0.15), 0.6)
    cloth = mat("cloth", (0.66, 0.58, 0.43), 0.95)
    twine = mat("twine", (0.42, 0.30, 0.17), 0.9)
    yellow = mat("board", (0.80, 0.56, 0.08), 0.5)
    alu = mat("aluminium", (0.80, 0.81, 0.83), 0.35, 1)
    iron = mat("iron", (0.30, 0.31, 0.33), 0.38, 1)
    stone = mat("stone", (0.27, 0.25, 0.23), 0.9)
    grey = mat("casing", (0.72, 0.74, 0.77), 0.45)

    # 17.1 รางไม้ · จุดกำเนิดคือขอบท่อนไม้ที่หนีบสาย · สายสูง 0.062 · แกนรอกที่ x = 0.745 สูง 0.042
    parts = [box((0.80, 0.018, 0.034), (0.34, y, 0.017), rail, 0.002) for y in (-0.052, 0.052)]
    parts += [box((0.018, 0.090, 0.026), (x, 0, 0.013), rail, 0.002) for x in (-0.045, 0.30, 0.66)]
    parts += [box((0.62, 0.050, 0.008), (0.31, 0, 0.052), ply, 0.001), *[box((0.02, 0.086, 0.022), (x, 0, 0.037), ply, 0.001) for x in (0.06, 0.56)]]
    parts += [box((0.034, 0.122, 0.028), (-0.017, 0, 0.048), rail, 0.002), box((0.030, 0.050, 0.010), (-0.017, 0, 0.0675), rail, 0.002)]
    for y in (-0.018, 0.018):
        parts += [cyl(0.004, 0.012, (-0.017, y, 0.078), steel, v=20), box((0.022, 0.003, 0.008), (-0.017, y, 0.086), steel, 0.001)]
    parts += [box((0.034, 0.008, 0.050), (0.742, y, 0.036), rail, 0.002) for y in (-0.0395, 0.0395)]
    parts += [box((0.018, 0.010, 0.026), (0.716, y, 0.017), rail, 0.001) for y in (-0.042, 0.042)]
    parts.append(cyl(0.0025, 0.090, (0.745, 0, 0.042), steel, "Y", v=20))
    join("Track", parts)
    wheel = lathe([(0.003, -0.006), (0.021, -0.006), (0.021, -0.004), (0.0195, 0), (0.021, 0.004), (0.021, 0.006), (0.003, 0.006)], black, 64)
    wheel.rotation_euler = (math.pi / 2, 0, 0)
    dots = []
    for i in range(5):
        a = math.radians(72 * i)
        dots.append(cyl(0.0032, 0.0126, (0.0125 * math.cos(a), 0, 0.0125 * math.sin(a)), steel, "Y", v=20))
    join("Pulley", [wheel, *dots])
    # ห่วงเหล็กปลายสาย · จุดกำเนิดที่ปมสาย
    ring = [(0.022 * math.sin(2 * math.pi * i / 16), 0, -0.022 + 0.022 * math.cos(2 * math.pi * i / 16)) for i in range(17)]
    join("LoadRing", [wire(ring, 0.0016, steel)])
    # ถุงทราย · จุดกำเนิดที่ห่วงเชือกด้านบน
    prof = [(0.001, -0.128), (0.020, -0.127), (0.034, -0.120), (0.041, -0.104), (0.041, -0.086), (0.034, -0.068), (0.022, -0.054), (0.0105, -0.046), (0.0095, -0.042), (0.014, -0.036), (0.018, -0.030)]
    bag = lathe(prof, cloth, 40)
    for v in bag.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        k = 1 + 0.045 * math.sin(5 * a + v.co.z * 60) + 0.03 * math.sin(9 * a) * (1 if v.co.z > -0.06 else 0.3) + (0.12 * math.sin(7 * a) if v.co.z > -0.039 else 0)
        v.co.x *= k
        v.co.y *= k
    join("SandBag", [bag, tube(0.0118, 0.0085, 0.005, (0, 0, -0.044), twine, "Z", 0.001, 32), wire([(0.009, 0, -0.044), (0.006, 0, -0.015), (0, 0, 0), (-0.006, 0, -0.015), (-0.009, 0, -0.044)], 0.0011, twine)])

    # 17.2 ห่วงลวดมีด้ามบิดเกลียว · จุดกำเนิดกลางวง
    R = 0.04
    hoop = [(R * math.cos(2 * math.pi * i / 24), R * math.sin(2 * math.pi * i / 24), 0) for i in range(25)]
    parts = [wire(hoop, 0.0011, copper)]
    for ph in (0, math.pi):
        parts.append(wire([(R + 0.001 + 0.0032 * i, 0.0011 * math.cos(ph + i * 1.4), 0.0011 * math.sin(ph + i * 1.4)) for i in range(30)], 0.0010, copper))
    join("Hoop", parts)
    join("Pin", [cyl(0.0, 0.045, (0, 0, 0.0225), steel, r2=0.0009, v=16), cyl(0.0045, 0.060, (0, 0, 0.074), red, bevel=0.0015, v=24)])

    # ขาตั้ง (17.2 17.5 17.6) · เสาอยู่ที่จุดกำเนิด ฐานยื่นไปทาง +x
    join("Stand", [box((0.150, 0.110, 0.014), (0.045, 0, 0.007), black, 0.004), cyl(0.0055, 0.56, (0, 0, 0.294), steel, bevel=0.001, v=28), cyl(0.010, 0.010, (0, 0, 0.018), steel, bevel=0.001, v=28)])
    # แขนจับ ยาว 0.13 · จุดกำเนิดที่เสา
    join("Arm", [box((0.026, 0.024, 0.022), (0, 0, 0), black, 0.003), cyl(0.0035, 0.018, (0, -0.020, 0), steel, "Y", v=20), box((0.004, 0.004, 0.020), (0, -0.030, 0), steel, 0.001),
                 cyl(0.004, 0.118, (0.071, 0, 0), steel, "X", v=24), box((0.012, 0.012, 0.012), (0.130, 0, 0), black, 0.002)])

    # 17.3 เสาคาน · จุดหมุนสูง 0.185 คานยาวข้างละ 0.16
    join("BeamPost", [box((0.120, 0.090, 0.012), (0, 0, 0.006), rail, 0.003), cyl(0.0065, 0.170, (0, 0.010, 0.092), steel, bevel=0.001, v=28),
                      box((0.012, 0.004, 0.026), (0, -0.0075, 0.181), brass, 0.001), box((0.012, 0.004, 0.026), (0, 0.0075, 0.181), brass, 0.001), box((0.012, 0.018, 0.006), (0, 0, 0.170), brass, 0.001)])
    parts = [box((0.324, 0.005, 0.009), (0, 0, 0), alu, 0.001), cyl(0.0022, 0.022, (0, 0, 0), steel, "Y", v=20), box((0.0022, 0.0022, 0.050), (0, -0.004, -0.028), red, 0.0004, 1)]
    for i in range(-15, 16):
        if i:
            parts.append(box((0.0006, 0.0004, 0.0055 if i % 5 == 0 else 0.0032), (i * 0.01, -0.0026, 0.0015), black, 0, 1))
    parts += [text(str(abs(i)), 0.005, (i * 0.01 + 0.0042, -0.0026, -0.0018), black) for i in (-10, -5, 5, 10)]
    join("Beam", parts)
    # จานแขวนมวล · จุดกำเนิดที่คาน
    parts = [wire([(0, 0, 0), (0, 0, -0.030)], 0.0006, steel), cyl(0.017, 0.0016, (0, 0, -0.085), brass, bevel=0.0004, v=48), tube(0.017, 0.0162, 0.004, (0, 0, -0.083), brass, "Z", 0.0002, 48)]
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.5
        parts.append(wire([(0, 0, -0.030), (0.0165 * math.cos(a), 0.0165 * math.sin(a), -0.083)], 0.0004, steel))
    join("Pan", parts)
    # ห่วงวัดความตึงผิว · จุดกำเนิดกลางขอบล่างของห่วง
    parts = [tube(0.0204, 0.0196, 0.0045, (0, 0, 0.00225), steel, "Z", 0.0001, 72)]
    for i in range(3):
        a = 2 * math.pi * i / 3 + 0.3
        parts.append(wire([(0.020 * math.cos(a), 0.020 * math.sin(a), 0.004), (0, 0, 0.045)], 0.0003, steel))
    join("TestRing", parts)
    join("Mass", [cyl(0.0055, 0.0045, (0, 0, 0.00225), brass, bevel=0.0006, v=28), cyl(0.0018, 0.0025, (0, 0, 0.0055), brass, bevel=0.0005, v=16)])

    # 17.4 17.5 ฐานกระบอกตวง
    join("CylBase", [cyl(0.046, 0.012, (0, 0, 0.006), black, bevel=0.003, v=6), cyl(0.0285, 0.010, (0, 0, 0.016), black, bevel=0.002, v=48)])

    # 17.5 แผ่นตั้งแมนอมิเตอร์ · หน้าแผ่นอยู่ที่ y = 0 หลอดอยู่ด้านหน้า 0.007
    parts = [box((0.130, 0.110, 0.016), (0, 0.004, 0.008), rail, 0.003), box((0.110, 0.012, 0.370), (0, 0.006, 0.201), yellow, 0.002)]
    for x in (-0.03, 0.03):
        for z in (0.075, 0.345):
            parts += [box((0.018, 0.004, 0.007), (x, -0.0125, z), black, 0.001), *[box((0.003, 0.013, 0.007), (x + d, -0.0065, z), black, 0.0005, 1) for d in (-0.0078, 0.0078)]]
    join("ManoBoard", parts)

    # 17.6 เครื่องชั่งสปริง 0–5 N · จุดกำเนิดที่ห่วงบน · หน้าปัดหันเข้าหาผู้เรียน
    green = mat("casingGreen", (0.02, 0.30, 0.10), 0.4)
    body = box((0.034, 0.014, 0.150), (0, 0, -0.100), green, 0.003)
    cut(body, box((0.006, 0.05, 0.112), (0, 0, -0.100), green, 0))
    parts = [body, box((0.012, 0.0015, 0.116), (0, 0.004, -0.100), white, 0), cyl(0.0035, 0.010, (0, 0, -0.022), steel, v=20),
             wire([(0, 0, -0.018), (0.006, 0, -0.012), (0.006, 0, -0.004), (0, 0, 0), (-0.006, 0, -0.004), (-0.006, 0, -0.012), (0, 0, -0.018)], 0.0011, steel)]
    join("SpringScale", parts)
    # ก้านที่ยืดออก · จุดกำเนิดที่เข็มชี้ · ตะขอล่างอยู่ต่ำกว่าเข็ม 0.155
    join("SpringRod", [box((0.030, 0.0012, 0.0011), (0, -0.0085, 0), red, 0, 1), box((0.0045, 0.009, 0.004), (0, -0.0035, 0), red, 0.0003, 1), cyl(0.0014, 0.138, (0, 0, -0.069), steel, v=16),
                       wire([(0, 0, -0.137), (0.0055, 0, -0.143), (0.0055, 0, -0.151), (0, 0, -0.156), (-0.0055, 0, -0.152)], 0.0011, steel)])
    # วัตถุ 3 ชิ้น · จุดกำเนิดที่ผิวบนของก้อน
    loop = lambda: [wire([(0, 0, -0.001), (0, 0, 0.010), (0.004, 0, 0.016), (0, 0, 0.021), (-0.004, 0, 0.016), (0, 0, 0.010)], 0.0009, steel)]
    for name, m in (("BobAluminium", alu), ("BobSteel", iron)):
        join(name, [cyl(0.018, 0.05895, (0, 0, -0.029475), m, bevel=0.0012, v=64), *loop()])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1)
    rock = bpy.context.object
    for v in rock.data.vertices:
        c = v.co
        k = 1 + 0.10 * math.sin(3.1 * c.x + 1.7 * c.z + 0.6) + 0.08 * math.sin(4.3 * c.y - 2.2 * c.x) + 0.035 * math.sin(11 * c.z + 7 * c.x) + 0.02 * math.sin(17 * c.y + 5 * c.z)
        v.co = (c.x * k * 1.0, c.y * k * 0.86, c.z * k * 1.12)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(rock.data)
    f = (90e-6 / bm.calc_volume()) ** (1 / 3)
    bm.free()
    for v in rock.data.vertices:
        v.co *= f
    zmax = max(v.co.z for v in rock.data.vertices)
    for v in rock.data.vertices:
        v.co.z -= zmax
    print("LAB rock height", max(v.co.z for v in rock.data.vertices) - min(v.co.z for v in rock.data.vertices), "r", max(math.hypot(v.co.x, v.co.y) for v in rock.data.vertices))
    finish(rock, stone)
    join("BobStone", [rock, *loop()])
    # เครื่องชั่งดิจิทัล · จานบนสูง 0.038 · จอเว้นให้ฝั่งเว็บวาดตัวเลข
    join("Scale", [box((0.150, 0.170, 0.026), (0, 0, 0.015), grey, 0.005), cyl(0.012, 0.010, (0, 0.012, 0.031), black, v=32), cyl(0.056, 0.003, (0, 0.012, 0.0365), steel, bevel=0.0008, v=72),
                   box((0.070, 0.002, 0.016), (-0.020, -0.0855, 0.015), black, 0.0006, 1), cyl(0.006, 0.003, (0.045, -0.0855, 0.015), red, "Y", 0.0008, 24)])
    export("matter.glb")


for name in ARGS[1:] or ("polarizer", "spectrum", "photo", "dice", "magnet", "matter"):
    {"polarizer": polarizer, "spectrum": spectrum, "photo": photo, "dice": dice, "magnet": magnet, "matter": matter}[name]()
