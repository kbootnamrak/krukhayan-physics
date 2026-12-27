import * as THREE from "three";
import { fieldAt, wirePath, type Vec, type WireShape } from "@/lib/magnetism";
import { createBench } from "../_shared/bench";

/** กิจกรรม 15.1 — ลวดตัวนำทะลุกระดาษแข็ง โรยผงเหล็ก และวางเข็มทิศ (ลากย้ายได้) */
export type FieldView = "table" | "top";
export type FieldState = { shape: WireShape; on: boolean; reversed: boolean; arrows: boolean };

const CARD = { x: 0.1, y: 0.088, z: -0.03, w: 0.28, d: 0.21 };
const KEEP = 0.0205; // ระยะใกล้ลวดที่สุดที่วางเข็มทิศได้
const SPOTS: Record<WireShape, [number, number][]> = {
  straight: [[0.04, 0], [0, 0.04], [-0.04, 0], [0, -0.04], [0.085, 0.05]],
  loop: [[0, 0], [0, 0.05], [0, -0.05], [0.09, 0], [-0.09, 0]],
  solenoid: [[0, 0], [0.085, 0], [-0.085, 0], [0, 0.065], [0, -0.065]],
};

export async function createFieldScene(canvas: HTMLCanvasElement, initial: FieldState) {
  const bench = await createBench(
    canvas,
    {
      table: { pos: [-0.02, 0.43, 0.6], look: [-0.055, 0.05, 0.03], hfov: 60 },
      top: { pos: [CARD.x, 0.56, CARD.z + 0.02], look: [CARD.x, CARD.y, CARD.z], hfov: 44, min: 0.2 },
    },
    "table"
  );
  const { scene, camera, controls } = bench;
  const state = { ...initial };
  const white = new THREE.MeshStandardMaterial({ color: "#f1efe8", roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: "#8a5a30", roughness: 0.6 });

  // กระดาษแข็งบนแท่งไม้สองข้าง
  const paper = document.createElement("canvas");
  paper.width = 1120;
  paper.height = 840;
  const ink = paper.getContext("2d")!;
  const tex = bench.track(new THREE.CanvasTexture(paper));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const card = new THREE.Mesh(new THREE.BoxGeometry(CARD.w, 0.002, CARD.d), [white, white, face, white, white, white]);
  card.position.set(CARD.x, CARD.y - 0.001, CARD.z);
  card.castShadow = card.receiveShadow = true;
  scene.add(card);
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.018, CARD.y - 0.002, CARD.d * 0.9), wood);
    leg.position.set(CARD.x + s * (CARD.w / 2 - 0.012), (CARD.y - 0.002) / 2, CARD.z);
    leg.castShadow = leg.receiveShadow = true;
    scene.add(leg);
  }

  bench.put("Battery", [-0.3, 0, 0.07]);
  const knife = bench.knife([-0.1, 0, 0.21]);
  const PLUS: Vec = [-0.227, 0.03, 0.09];
  const MINUS: Vec = [-0.227, 0.03, 0.05];

  const compasses = [0, 1, 2, 3, 4].map((i) => {
    const g = new THREE.Group();
    g.add(bench.part("Compass").clone());
    const needle = bench.part("CompassNeedle").clone();
    needle.position.y = 0.0052;
    needle.rotation.y = Math.PI / 2;
    g.add(needle);
    scene.add(g);
    return { g, needle, at: SPOTS[initial.shape][i] as [number, number], w: 0 };
  });

  let path: Vec[] = [];
  let wiring: THREE.Object3D[] = [];
  const flow = (): Vec[] => (state.reversed ? [...path].reverse() : path);

  // ---------------------------------------------------------------- ผงเหล็ก
  type Grain = { x: number; z: number; a: number; s: number };
  let grains: Grain[] = [];
  function drawPaper() {
    ink.fillStyle = "#f4f2ec";
    ink.fillRect(0, 0, paper.width, paper.height);
    const k = paper.width / CARD.w;
    ink.strokeStyle = "rgba(38,40,46,0.82)";
    ink.lineCap = "round";
    for (const g of grains) {
      const x = (g.x + CARD.w / 2) * k;
      const y = (g.z + CARD.d / 2) * k;
      const dx = Math.cos(g.a) * 6.5 * g.s;
      const dy = Math.sin(g.a) * 6.5 * g.s;
      ink.lineWidth = 1.5 * g.s;
      ink.beginPath();
      ink.moveTo(x - dx, y - dy);
      ink.lineTo(x + dx, y + dy);
      ink.stroke();
    }
    tex.needsUpdate = true;
    bench.invalidate();
  }

  function buildWire() {
    wiring.forEach(bench.remove);
    path = wirePath(state.shape);
    const world = ([x, y, z]: Vec) => new THREE.Vector3(CARD.x + x, CARD.y + y, CARD.z + z);
    const copper = new THREE.MeshStandardMaterial({ color: "#c8743c", roughness: 0.28, metalness: 1 });
    wiring = [bench.tube(path.map(world), state.shape === "straight" ? 0.0026 : 0.0019, copper, state.shape !== "straight")];
    const start = world(path[0]).toArray() as Vec;
    const end = world(path[path.length - 1]).toArray() as Vec;
    const [from, to] = state.reversed ? [MINUS, PLUS] : [PLUS, MINUS];
    const out: [number, number][] = state.shape === "straight" ? [[-0.06, -0.2], [-0.19, -0.13], [-0.215, -0.01]] : [[end[0], -0.18], [-0.17, -0.19], [-0.2, -0.04]];
    wiring.push(
      bench.cable(from, knife.left, state.reversed ? "black" : "red", [[-0.2, 0.16], [-0.17, 0.2]]),
      bench.cable(knife.right, start, state.reversed ? "black" : "red", [[0.0, 0.17], [start[0], 0.1]]),
      bench.cable(end, to, state.reversed ? "red" : "black", out)
    );
    // ลูกศรทิศกระแส
    const arrows = new THREE.Group();
    const dir = flow();
    for (const t of state.shape === "straight" ? [0.72] : [0.27, 0.73]) {
      const i = Math.max(1, Math.round(t * (dir.length - 1)));
      const a = world(dir[i - 1]);
      const b = world(dir[i]);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.0062, 0.016, 20), new THREE.MeshBasicMaterial({ color: "#19d3ff", toneMapped: false }));
      cone.position.copy(state.shape === "straight" ? a.clone().lerp(b, t) : b);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      arrows.add(cone);
    }
    arrows.visible = state.arrows && state.on;
    scene.add(arrows);
    wiring.push(arrows);
  }

  const target = ([x, z]: [number, number]) => {
    if (!state.on) return Math.PI / 2; // ไม่มีกระแส: ชี้ทิศเหนือ (ทางกระดาน)
    const [bx, , bz] = fieldAt(flow(), [x, 0.005, z]);
    return Math.atan2(-bz, bx);
  };

  /** กันเข็มทิศทับลวด ออกนอกกระดาษ หรือซ้อนกัน */
  function allowed([x, z]: [number, number], self: number) {
    if (Math.abs(x) > CARD.w / 2 - 0.018 || Math.abs(z) > CARD.d / 2 - 0.018) return false;
    if (path.some((p) => Math.abs(p[1]) < 0.012 && Math.hypot(p[0] - x, p[2] - z) < KEEP)) return false;
    if (state.shape === "straight" && Math.hypot(x, z) < KEEP) return false;
    return compasses.every((c, i) => i === self || Math.hypot(c.at[0] - x, c.at[1] - z) > 0.034);
  }
  const place = () => compasses.forEach((c) => c.g.position.set(CARD.x + c.at[0], CARD.y, CARD.z + c.at[1]));

  // ---------------------------------------------------------------- ลากเข็มทิศ
  const ray = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CARD.y);
  const hit = new THREE.Vector3();
  let held = -1;
  function locate(e: PointerEvent): [number, number] | null {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    return ray.ray.intersectPlane(plane, hit) ? [hit.x - CARD.x, hit.z - CARD.z] : null;
  }
  const down = (e: PointerEvent) => {
    const p = locate(e);
    if (!p) return;
    const d = compasses.map((c) => Math.hypot(c.at[0] - p[0], c.at[1] - p[1]));
    const i = d.indexOf(Math.min(...d));
    if (d[i] > 0.022) return;
    held = i;
    controls.enabled = false;
    canvas.setPointerCapture(e.pointerId);
    e.stopImmediatePropagation();
  };
  const move = (e: PointerEvent) => {
    if (held < 0) return;
    const p = locate(e);
    if (!p || !allowed(p, held)) return;
    compasses[held].at = p;
    place();
    bench.invalidate();
  };
  const up = () => {
    held = -1;
    controls.enabled = true;
  };
  canvas.addEventListener("pointerdown", down, true);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  bench.onFrame((dt) => {
    let more = knife.step(dt);
    for (const c of compasses) {
      const goal = target(c.at);
      for (let i = 0; i < 8; i++) {
        const d = Math.atan2(Math.sin(goal - c.needle.rotation.y), Math.cos(goal - c.needle.rotation.y));
        c.w += (90 * d - 6.5 * c.w) * (dt / 8);
        c.needle.rotation.y += c.w * (dt / 8);
        if (Math.abs(d) > 0.004 || Math.abs(c.w) > 0.02) more = true;
      }
    }
    return more;
  });

  drawPaper();
  buildWire();
  place();
  bench.start();

  return {
    update(next: FieldState) {
      const prev = { ...state };
      Object.assign(state, next);
      if (state.shape !== prev.shape) {
        grains = [];
        drawPaper();
        compasses.forEach((c, i) => (c.at = SPOTS[state.shape][i]));
      }
      if (JSON.stringify(prev) !== JSON.stringify(state)) buildWire();
      place();
      knife.set(state.on);
      bench.invalidate();
    },
    sprinkle() {
      grains = Array.from({ length: 5200 }, () => ({ x: (Math.random() - 0.5) * CARD.w * 0.96, z: (Math.random() - 0.5) * CARD.d * 0.96, a: Math.random() * Math.PI, s: 0.6 + Math.random() * 0.7 }));
      drawPaper();
    },
    /** เคาะกระดาษ: ผงเหล็กขยับได้ครู่หนึ่งจึงเรียงตามสนาม ถ้าไม่มีกระแสก็กระจายมั่ว */
    tap() {
      const p = flow();
      for (const g of grains) {
        if (!state.on) {
          g.a = Math.random() * Math.PI;
          continue;
        }
        const [bx, , bz] = fieldAt(p, [g.x, 0, g.z]);
        const weak = state.shape === "straight" ? Math.hypot(g.x, g.z) * 1.6 : 0.12;
        g.a = Math.atan2(bz, bx) + (Math.random() - 0.5) * (0.12 + weak);
        // ผงเหล็กต่อกันเป็นสาย: ขยับไปตามแนวสนามเล็กน้อย
        g.x += Math.cos(g.a) * (Math.random() - 0.5) * 0.004;
        g.z += Math.sin(g.a) * (Math.random() - 0.5) * 0.004;
      }
      drawPaper();
    },
    clear() {
      grains = [];
      drawPaper();
    },
    look: (v: FieldView) => bench.fly(v),
    dispose() {
      canvas.removeEventListener("pointerdown", down, true);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      bench.dispose();
    },
  };
}
