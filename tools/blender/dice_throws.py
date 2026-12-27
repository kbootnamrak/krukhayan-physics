"""จำลองการเทลูกบาศก์ 50 ลูกลงถาดด้วยฟิสิกส์ของ Blender แล้วบันทึกการเคลื่อนที่ให้เว็บเล่นซ้ำ

blender -b --factory-startup -P tools/blender/dice_throws.py -- <seed เริ่ม> <จำนวน seed> <โฟลเดอร์ผลลัพธ์>

บันทึกเฉพาะ "ท่าทาง" ของการกลิ้ง — หน้าไหนมีสีนั้นเว็บสุ่มเองทุกครั้ง (ดู src/lib/decay.ts)
public/labs/throws.bin = ไฟล์ .raw ของ seed 24, 108, 118, 217, 307, 320 ต่อกันตามลำดับ (เฉพาะ seed ที่ทุกลูกนอนราบ)
จำลองที่ขนาด 10 เท่า (Bullet แม่นกว่ากับวัตถุใหญ่) แล้วย่อกลับ
"""
import bpy, math, sys, os, random, struct
from mathutils import Quaternion, Vector, Euler

seed0, count, out = int(sys.argv[-3]), int(sys.argv[-2]), sys.argv[-1]
K, N, FPS, FRAMES, PRE = 10, 50, 30, 60, 4
S = 0.016 * K
TX, TY = 0.40 * K, 0.30 * K


def passive(size, loc):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.ops.rigidbody.object_add(type="PASSIVE")
    o.rigid_body.collision_shape = "BOX"
    o.rigid_body.friction, o.rigid_body.restitution = 0.55, 0.3
    o.rigid_body.use_margin, o.rigid_body.collision_margin = True, 0.0


def run(seed):
    rnd = random.Random(seed)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps, sc.frame_start, sc.frame_end = FPS, 1, PRE + FRAMES
    sc.gravity = (0, 0, -9.81 * K)
    bpy.ops.rigidbody.world_add()
    w = sc.rigidbody_world
    w.substeps_per_frame, w.solver_iterations = 40, 30
    w.point_cache.frame_end = PRE + FRAMES
    passive((TX * 2, TY * 2, 1), (0, 0, -0.5 + 0.04))
    for s in (-1, 1):
        passive((1, TY * 2, 12), (s * (TX / 2 + 0.5), 0, 6))
        passive((TX * 2, 1, 12), (0, s * (TY / 2 + 0.5), 6))
    dice = []
    for i in range(N):
        gx, gy, gz = i % 5, (i // 5) % 5, i // 25
        start = Vector((-1.25 + (gz - 0.5) * 0.24, (gy - 2) * 0.24, 1.55 + (gx - 2) * 0.24))
        vel = Vector((rnd.uniform(0.5, 11.5), rnd.uniform(-5.5, 5.5), rnd.uniform(-5, 6)))
        bpy.ops.mesh.primitive_cube_add(size=S, location=start)
        o = bpy.context.object
        bpy.ops.rigidbody.object_add(type="ACTIVE")
        r = o.rigid_body
        r.collision_shape, r.mass, r.friction, r.restitution = "BOX", 1, 0.55, 0.3
        r.linear_damping, r.angular_damping = 0.05, 0.12
        r.use_margin, r.collision_margin = True, 0.0
        o.rotation_mode = "QUATERNION"
        q0 = Euler([rnd.uniform(0, 6.28) for _ in range(3)]).to_quaternion()
        ax = Vector([rnd.gauss(0, 1) for _ in range(3)]).normalized()
        dq = Quaternion(ax, rnd.uniform(6, 16) * (PRE - 1) / FPS)
        for f, p, q in ((1, start, q0), (PRE, start + vel * (PRE - 1) / FPS, dq @ q0)):
            o.location, o.rotation_quaternion = p, q
            o.keyframe_insert("location", frame=f)
            o.keyframe_insert("rotation_quaternion", frame=f)
        r.kinematic = True
        r.keyframe_insert("kinematic", frame=PRE - 1)
        r.kinematic = False
        r.keyframe_insert("kinematic", frame=PRE)
        dice.append(o)
    rows = []
    for f in range(1, PRE + FRAMES + 1):
        sc.frame_set(f)
        dg = bpy.context.evaluated_depsgraph_get()
        if f >= PRE - 1:
            rows.append([o.evaluated_get(dg).matrix_world.copy() for o in dice])
    # คุณภาพ: ทุกลูกต้องนอนราบหน้าเดียว ไม่ซ้อนกัน และหยุดนิ่ง
    bad = 0
    last, prev = rows[-1], rows[-4]
    for a, b in zip(last, prev):
        m = a.to_3x3()
        flat = max(abs(m[2][c]) for c in range(3))
        z = a.translation.z - 0.04 - S / 2
        if flat < 0.9995 or abs(z) > 0.02 or (a.translation - b.translation).length > 0.01 or abs(a.translation.x) > TX / 2 or abs(a.translation.y) > TY / 2:
            bad += 1
            print(f"  why flat={flat:.4f} z={z:.3f} move={(a.translation-b.translation).length:.3f} at=({a.translation.x:.2f},{a.translation.y:.2f})")
    print(f"THROW seed={seed} frames={len(rows)} bad={bad}", flush=True)
    if bad:
        return
    buf = bytearray()
    for row in rows:
        for m in row:
            p, q = m.translation / K, m.to_quaternion()
            # Blender (x,y,z) → three.js (x,z,-y)
            v = (p.x, p.z, -p.y, q.x, q.z, -q.y, q.w)
            buf += struct.pack("<7h", *(max(-32767, min(32767, round(c * 32767))) for c in v))
    open(os.path.join(out, f"throw_{seed}_{len(rows)}.raw"), "wb").write(buf)


for s in range(seed0, seed0 + count):
    run(s)
