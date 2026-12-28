import * as THREE from "three";
import { createStage } from "./stage";

/** โต๊ะทดลองที่กิจกรรม 15.1–15.4 และ 17.1–17.6 ใช้ร่วมกัน: โมเดล สายไฟ สวิตช์ แกลแวนอมิเตอร์ ลูกศร และมุมกล้อง */
type P3 = [number, number, number];
export type ViewSpec = { pos: P3; look: P3; hfov: number; min?: number; max?: number };

export async function createBench(canvas: HTMLCanvasElement, views: Record<string, ViewSpec>, first: string, { model = "/labs/magnet.glb", depth = 1, glow = false }: { model?: string | null; depth?: number; glow?: boolean } = {}) {
  const stage = await createStage(canvas, { depth, glow });
  const { scene, camera, controls } = stage;
  let part = (name: string): THREE.Object3D => {
    throw new Error(`ฉากนี้ไม่มีโมเดล ${name}`);
  };
  try {
    if (model) part = await stage.loadModel(model);
  } catch (e) {
    stage.dispose();
    throw e;
  }

  function put(name: string, [x, y, z]: P3, parent: THREE.Object3D = scene, copy = false) {
    const o = copy ? part(name).clone() : part(name);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  }

  function tube(points: THREE.Vector3[], r: number, material: THREE.Material, smooth = true) {
    const curve = smooth ? new THREE.CatmullRomCurve3(points, false, "centripetal") : polyline(points);
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.min(400, Math.max(80, points.length * 4)), r, 10), material);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  /** สายไฟหุ้มฉนวน ออกจากขั้วแล้วทิ้งตัวลงบนโต๊ะ */
  const rubber = { red: "#b3141c", black: "#15171c", green: "#12663a" };
  function cable(a: P3, b: P3, color: keyof typeof rubber, via: [number, number][] = []) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const floor = via.length
      ? via.map(([x, z]) => new THREE.Vector3(x, 0.003, z))
      : [0.3, 0.7].map((t) => new THREE.Vector3(A.x + (B.x - A.x) * t, 0.003, A.z + (B.z - A.z) * t + 0.012));
    const lift = (p: THREE.Vector3, next: THREE.Vector3) => p.clone().lerp(new THREE.Vector3(next.x, p.y, next.z), 0.16).setY(p.y + 0.006);
    // เส้นโค้งอาจแอ่นต่ำกว่าผิวโต๊ะระหว่างจุด — กดให้วางบนโต๊ะพอดี
    const sag = new THREE.CatmullRomCurve3([A, lift(A, floor[0]), ...floor, lift(B, floor[floor.length - 1]), B], false, "centripetal").getSpacedPoints(60);
    sag.forEach((p) => (p.y = Math.max(p.y, 0.0023)));
    return tube(sag, 0.0021, new THREE.MeshStandardMaterial({ color: rubber[color], roughness: 0.45 }));
  }

  function remove(o: THREE.Object3D) {
    o.removeFromParent();
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
  }

  function knife(at: P3) {
    put("Switch", at);
    const blade = put("Blade", [at[0] - 0.026, 0.026, at[2]]);
    let goal = 1.0;
    blade.rotation.z = goal;
    return {
      left: [at[0] - 0.042, 0.03, at[2]] as P3,
      right: [at[0] + 0.042, 0.03, at[2]] as P3,
      set(on: boolean) {
        goal = on ? 0 : 1.0;
        stage.invalidate();
      },
      step(dt: number) {
        const d = goal - blade.rotation.z;
        blade.rotation.z = Math.abs(d) < 0.005 ? goal : blade.rotation.z + d * (1 - Math.exp(-dt * 16));
        return blade.rotation.z !== goal;
      },
    };
  }

  function galvanometer([x, y, z]: P3) {
    put("Galvo", [x, y, z]);
    const needle = put("GalvoNeedle", [x, y + 0.05, z + 0.0222]);
    return {
      minus: [x - 0.045, y + 0.016, z + 0.06] as P3,
      plus: [x + 0.045, y + 0.016, z + 0.06] as P3,
      show: (div: number) => void (needle.rotation.z = THREE.MathUtils.degToRad(-4.5 * div)),
    };
  }

  /** ลูกศรบอกทิศ (ของจริงมองไม่เห็น) */
  function arrow(color: string, length: number, r = 0.0022) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, length - r * 6, 14), m);
    shaft.position.y = (length - r * 6) / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 6, 20), m);
    head.position.y = length - r * 3;
    g.add(shaft, head);
    scene.add(g);
    return Object.assign(g, {
      aim: (dir: THREE.Vector3) => void g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
    });
  }

  // ---------------------------------------------------------------- กล้อง
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let view = first;
  let flying = false;
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  function fly(name = view, now = false) {
    view = name;
    const v = views[name];
    pos.set(...v.pos);
    look.set(...v.look);
    controls.minDistance = v.min ?? 0.25;
    controls.maxDistance = v.max ?? 1.5;
    camera.fov = Math.min(75, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(v.hfov) / 2) / Math.min(camera.aspect, 1.36))));
    camera.updateProjectionMatrix(); // จอกว้างกว่า 1.36 เห็นด้านข้างเพิ่ม แต่ด้านบนล่างต้องครบเสมอ
    flying = !(now || calm);
    if (!flying) {
      camera.position.copy(pos);
      controls.target.copy(look);
      camera.lookAt(look);
    }
    stage.invalidate();
  }
  const land = () => void (flying = false);
  canvas.addEventListener("pointerdown", land);
  stage.onFrame((dt) => {
    if (!flying) return false;
    const k = 1 - Math.exp(-dt * 7);
    camera.position.lerp(pos, k);
    controls.target.lerp(look, k);
    camera.lookAt(controls.target);
    if (camera.position.distanceTo(pos) < 0.0006) {
      camera.position.copy(pos);
      controls.target.copy(look);
      camera.lookAt(look);
      flying = false;
    }
    return true;
  });

  return {
    ...stage,
    part,
    put,
    tube,
    cable,
    remove,
    knife,
    galvanometer,
    arrow,
    fly,
    get view() {
      return view;
    },
    start() {
      stage.onResize(() => fly(view, !flying));
      stage.start();
      fly(first, true);
    },
    dispose() {
      canvas.removeEventListener("pointerdown", land);
      stage.dispose();
    },
  };
}

function polyline(points: THREE.Vector3[]) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
  return path;
}

/** แบ่งเวลาหนึ่งเฟรมเป็นก้าวเล็ก ๆ ให้ผลการทดลองไม่ขึ้นกับความเร็วเครื่อง */
export function substeps(dt: number, f: (h: number) => void) {
  const n = Math.max(1, Math.ceil(dt / 0.002));
  for (let i = 0; i < n; i++) f(dt / n);
}
