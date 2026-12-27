"""เรนเดอร์ห้องแล็บวิทยาศาสตร์แบบรอบทิศ (equirectangular) และลายไม้หน้าโต๊ะ ด้วย Cycles

blender -b --factory-startup -P tools/blender/lab_room.py -- <โฟลเดอร์ผลลัพธ์> <room|wood> [ความกว้าง] [samples]
กล้องอยู่กลางโต๊ะทดลองตัวกลาง สูงจากพื้น 1.05 ม. ภาพใช้ทั้งเป็นฉากหลังและแสงสะท้อนบนอุปกรณ์
"""
import bpy, math, sys, os, random

args = sys.argv[sys.argv.index("--") + 1:]
OUT, WHAT = os.path.abspath(args[0]), args[1]
W = int(args[2]) if len(args) > 2 else 2048
SPP = int(args[3]) if len(args) > 3 else 48
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.cycles.samples, sc.cycles.use_denoising = SPP, True
sc.cycles.max_bounces = 6
sc.render.threads_mode, sc.render.threads = "FIXED", max(2, (os.cpu_count() or 4) - 2)
sc.view_settings.view_transform = "AgX"
sc.render.image_settings.file_format = "JPEG"
sc.render.image_settings.quality = 86


def mat(name, color, rough=0.6, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def wood(name, dark, light, scale=1.0, rough=0.4):
    m = mat(name, light, rough)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    co, mp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.7 * scale, 9 * scale, 9 * scale)
    n1, n2 = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value, n1.inputs["Detail"].default_value, n1.inputs["Distortion"].default_value = 1.6, 8, 1.1
    n2.inputs["Scale"].default_value, n2.inputs["Detail"].default_value = 14, 5
    mix = nt.nodes.new("ShaderNodeMath")
    mix.operation, mix.inputs[2].default_value = "MULTIPLY_ADD", 0
    mix.inputs[1].default_value = 0.35
    r = nt.nodes.new("ShaderNodeValToRGB")
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.48, 0.86
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (*dark, 1), (*light, 1)
    L = nt.links.new
    L(co.outputs["Object"], mp.inputs["Vector"])
    L(mp.outputs["Vector"], n1.inputs["Vector"])
    L(mp.outputs["Vector"], n2.inputs["Vector"])
    L(n2.outputs[0], mix.inputs[0])
    L(n1.outputs[0], mix.inputs[2])
    L(mix.outputs[0], r.inputs[0])
    L(r.outputs[0], b.inputs["Base Color"])
    return m


def box(size, loc, m, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    if bevel:
        md = o.modifiers.new("b", "BEVEL")
        md.width, md.segments = bevel, 2
    return o


def cyl(r, h, loc, m, v=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, vertices=v)
    o = bpy.context.object
    o.data.materials.append(m)
    return o


if WHAT == "wood":
    # หน้าโต๊ะ 1.6 × 1.0 ม. มองจากบน แสงเรียบ (เก็บเฉพาะสีไม้ แสงเงาทำสดบนเว็บ)
    m = wood("top", (0.20, 0.085, 0.03), (0.47, 0.25, 0.11), 1.6)
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    em = m.node_tree.nodes.new("ShaderNodeEmission")
    ramp = next(n for n in m.node_tree.nodes if n.type == "VALTORGB")
    m.node_tree.links.new(ramp.outputs[0], em.inputs[0])
    out = next(n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL")
    m.node_tree.links.new(em.outputs[0], out.inputs[0])
    box((1.6, 1.0, 0.02), (0, 0, 0), m)
    cam = bpy.data.cameras.new("c")
    cam.type, cam.ortho_scale = "ORTHO", 1.6
    o = bpy.data.objects.new("c", cam)
    o.location = (0, 0, 2)
    sc.collection.objects.link(o)
    sc.camera = o
    sc.view_settings.view_transform = "Standard"
    sc.render.resolution_x, sc.render.resolution_y = W, int(W * 0.625)
    sc.render.filepath = os.path.join(OUT, "wood.jpg")
    bpy.ops.render.render(write_still=True)
    print("DONE wood")
    sys.exit()

rnd = random.Random(6)
wall = mat("wall", (0.72, 0.72, 0.66), 0.9)
low = mat("lowwall", (0.30, 0.44, 0.48), 0.7)
ceil = mat("ceil", (0.85, 0.85, 0.83), 0.95)
floor = mat("floor", (0.42, 0.40, 0.36), 0.22)
steel = mat("steel", (0.6, 0.62, 0.65), 0.3, 1)
frame = mat("frame", (0.75, 0.76, 0.78), 0.4)
benchtop = wood("bench", (0.16, 0.07, 0.03), (0.38, 0.2, 0.09), 1)
cab = wood("cab", (0.42, 0.27, 0.14), (0.62, 0.44, 0.26), 0.6, 0.5)
board = mat("board", (0.03, 0.14, 0.09), 0.6)
sky = mat("sky", (0.72, 0.86, 1.0), 1, 0, 7)
lamp = mat("lamp", (1, 0.97, 0.9), 1, 0, 14)
black = mat("black", (0.03, 0.03, 0.035), 0.4)
leaf = mat("leaf", (0.09, 0.24, 0.06), 0.8)
cols = [mat(f"b{i}", c, 0.6) for i, c in enumerate([(0.5, 0.07, 0.06), (0.06, 0.16, 0.4), (0.1, 0.32, 0.16), (0.65, 0.45, 0.08), (0.5, 0.5, 0.52), (0.28, 0.1, 0.32)])]

X, Y, H = 9.0, 7.6, 3.1  # ห้องกว้าง (x) ลึก (y) สูง · กระดานอยู่ทาง +Y (ด้านหลังอุปกรณ์เมื่อมองจากที่นั่ง)
box((X, Y, 0.1), (0, 0, -0.05), floor)
tile = mat("grout", (0.25, 0.24, 0.22), 0.6)
for i in range(-14, 15):
    box((0.006, Y, 0.002), (i * 0.6, 0, 0), tile)
    box((X, 0.006, 0.002), (0, i * 0.6, 0), tile)
box((X, Y, 0.1), (0, 0, H + 0.05), ceil)
for s in (1, -1):
    box((X, 0.1, H), (0, s * (Y / 2 + 0.05), H / 2), wall)
    box((X, 0.02, 0.95), (0, s * (Y / 2 - 0.01), 0.475), low)
box((0.1, Y, H), (X / 2 + 0.05, 0, H / 2), wall)
box((0.02, Y, 0.95), (X / 2 - 0.01, 0, 0.475), low)
# ผนังหน้าต่างด้านซ้าย
box((0.1, Y, 0.95), (-X / 2 - 0.05, 0, 0.475), low)
box((0.1, Y, 0.45), (-X / 2 - 0.05, 0, H - 0.225), wall)
box((0.02, 40, 8), (-X / 2 - 9, 0, 5), sky)
for i in range(16):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=rnd.uniform(0.8, 1.5), subdivisions=3, location=(-X / 2 - rnd.uniform(5, 7.5), -8 + i, rnd.uniform(0.2, 1.6)))
    bpy.context.object.data.materials.append(leaf)
for i in range(6):
    y = -Y / 2 + i * Y / 5
    box((0.14, 0.12, 1.75), (-X / 2 - 0.02, y, 1.8), frame)
    if i < 5:
        box((0.05, 0.05, 1.75), (-X / 2 - 0.02, y + Y / 10, 1.8), frame)
        box((0.05, Y / 5, 0.05), (-X / 2 - 0.02, y + Y / 10, 2.1), frame)
box((0.3, Y, 0.04), (-X / 2 + 0.08, 0, 0.96), frame)
# กระดานดำ + โต๊ะครู
box((4.0, 0.05, 1.25), (0, Y / 2 - 0.04, 1.65), board)
for z in (1.0, 2.3):
    box((4.1, 0.08, 0.06), (0, Y / 2 - 0.05, z), cab)
for x in (-2.03, 2.03):
    box((0.06, 0.08, 1.3), (x, Y / 2 - 0.05, 1.65), cab)
# ตู้เก็บอุปกรณ์ผนังขวา + ชั้นหนังสือ/ขวด
for k in range(4):
    y = -2.7 + k * 1.75
    box((0.5, 1.6, 0.9), (X / 2 - 0.27, y, 0.45), cab, 0.01)
    box((0.03, 1.6, 1.2), (X / 2 - 0.03, y, 1.75), cab)
    for z in (1.15, 1.55, 1.95, 2.35):
        box((0.34, 1.6, 0.03), (X / 2 - 0.18, y, z), cab)
    for s in (-0.8, 0.8):
        box((0.34, 0.03, 1.25), (X / 2 - 0.18, y + s, 1.75), cab)
    for z in (1.165, 1.565, 1.965):
        p = y - 0.75
        while p < y + 0.7:
            if rnd.random() < 0.6:
                t = rnd.uniform(0.025, 0.06)
                h = rnd.uniform(0.2, 0.31)
                box((0.2, t, h), (X / 2 - 0.2, p + t / 2, z + h / 2), rnd.choice(cols), 0.003)
            else:
                t = rnd.uniform(0.09, 0.13)
                h = rnd.uniform(0.1, 0.24)
                cyl(t * 0.42, h, (X / 2 - 0.2, p + t / 2, z + h / 2), rnd.choice(cols + [steel, frame]))
            p += t + rnd.uniform(0.004, 0.03)
    for s in (-0.4, 0.4):
        box((0.02, 0.7, 0.8), (X / 2 - 0.53, y + s, 0.46), cab, 0.004)
        box((0.03, 0.02, 0.12), (X / 2 - 0.55, y + s * 0.25, 0.6), steel)


def bench(x, y):
    box((1.8, 0.8, 0.045), (x, y, 0.8), benchtop, 0.006)
    for sx in (-0.8, 0.8):
        for sy in (-0.32, 0.32):
            box((0.05, 0.05, 0.78), (x + sx, y + sy, 0.39), steel)
    for sx in (-0.5, 0.5):
        cyl(0.16, 0.035, (x + sx, y - 0.65, 0.5), benchtop, 32)
        cyl(0.025, 0.48, (x + sx, y - 0.65, 0.24), steel)
        cyl(0.17, 0.02, (x + sx, y - 0.65, 0.01), black, 32)


for x in (-2.6, 0, 2.6):
    for y in (-2.4, 0.0, 2.2):
        if (x, y) != (0, 0.0):  # โต๊ะกลางคือโต๊ะของนักเรียน วาดสดบนเว็บ
            bench(x, y)
# อุปกรณ์วางบนโต๊ะอื่น
for x, y in ((-2.6, 0), (2.6, 0), (0, 2.2), (-2.6, 2.2), (2.6, 2.2)):
    box((0.3, 0.2, 0.22), (x - 0.4, y + 0.1, 0.935), rnd.choice(cols), 0.01)
    cyl(0.05, 0.16, (x + 0.2, y, 0.905), frame)
    cyl(0.012, 0.5, (x + 0.5, y + 0.15, 1.07), steel)
    box((0.2, 0.13, 0.02), (x + 0.5, y + 0.12, 0.833), black)
for x in (-2.4, 0, 2.4):
    for y in (-2.2, 0.4, 2.6):
        box((0.3, 1.25, 0.05), (x, y, H - 0.03), lamp)
        box((0.36, 1.31, 0.04), (x, y, H - 0.018), frame)

wd = bpy.data.worlds.new("w")
sc.world = wd
cam = bpy.data.cameras.new("pano")
cam.type = "PANO"
cam.panorama_type = "EQUIRECTANGULAR"
o = bpy.data.objects.new("pano", cam)
o.location, o.rotation_euler = (0, 0, 1.08), (math.pi / 2, 0, 0)
sc.collection.objects.link(o)
sc.camera = o
sc.view_settings.exposure = float(args[4]) if len(args) > 4 else 0.0
sc.render.resolution_x, sc.render.resolution_y = W, W // 2
sc.render.filepath = os.path.join(OUT, "room.jpg")
bpy.ops.render.render(write_still=True)
print("DONE room")
