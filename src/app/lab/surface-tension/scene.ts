import * as THREE from "three";
import { FILMS, RING, breakMass, type Film } from "@/lib/matter";
import { createBench, substeps } from "../_shared/bench";
import { column, solid, vessel } from "../_shared/glass";

/** กิจกรรม 17.3 — คานสมดุล: เพิ่มมวลฝั่งซ้ายจนห่วงวงกลมหลุดจากผิวของเหลวฝั่งขวา */
export type TensionView = "table" | "ring";

const PIVOT = 0.185;
const LEVEL = 0.03;
const TINT: Record<Film, [string, number]> = { water: ["#58b9dc", 0.42], brine: ["#5cc4b2", 0.46], soap: ["#6cc24a", 0.46] };

export async function createTensionScene(canvas: HTMLCanvasElement, on: { broke: (mass: number) => void }) {
  const bench = await createBench(
    canvas,
    {
      table: { pos: [0.05, 0.26, 0.5], look: [0.015, 0.105, 0], hfov: 46, min: 0.2 },
      ring: { pos: [0.17, 0.085, 0.17], look: [0.15, 0.036, 0], hfov: 32, min: 0.08 },
    },
    "table",
    { model: "/labs/matter.glb" }
  );
  const { scene } = bench;
  bench.put("BeamPost", [0, 0, 0]);
  const beam = bench.put("Beam", [0, PIVOT, 0]);

  const dish = vessel(0.042, 0.038);
  dish.position.set(RING.y, 0, 0);
  const pool = column(0.0403, ...TINT.water);
  pool.position.set(RING.y, 0.002, 0);
  pool.level(LEVEL - 0.002);
  scene.add(dish, pool);

  const pan = bench.put("Pan", [0, 0, 0]);
  const pile = new THREE.Group();
  pan.add(pile);
  const ring = bench.put("TestRing", [0, 0, 0]);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0004, 0.0004, 1, 8).translate(0, 0.5, 0), solid("#d9dde2", 0.5));
  scene.add(cord);
  const CORD = PIVOT - LEVEL - 0.045;

  // ผิวของเหลวที่ถูกห่วงดึงขึ้นมาทั้งด้านนอกและด้านใน (สูง 1 หน่วย แล้วปรับตามระยะที่ยก)
  const skin = (sign: 1 | -1) => {
    const edge = RING.r + sign * 0.0004;
    const p = [...Array(15)].map((_, i) => new THREE.Vector2(edge + sign * 0.011 * (i / 14) ** 1.6, ((Math.exp((-4 * i) / 14) - Math.exp(-4)) / (1 - Math.exp(-4))) || 0));
    const m = new THREE.Mesh(new THREE.LatheGeometry(p, 72), new THREE.MeshPhysicalMaterial({ color: TINT.water[0], roughness: 0.03, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }));
    m.position.set(RING.y, LEVEL, 0);
    m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  const skins = [skin(1), skin(-1)];

  let film: Film = "water";
  let x = 0.1;
  let limit = 0;
  let mass = 0;
  let wet = true;
  let th = 0;
  let w = 0;
  const renew = () => void (limit = breakMass(FILMS[film].gamma, x) * (1 + (Math.random() - 0.5) * 0.024));
  renew();

  function pose() {
    beam.rotation.z = th;
    pan.position.set(-x * Math.cos(th), PIVOT - x * Math.sin(th), 0);
    const top = new THREE.Vector3(RING.y * Math.cos(th), PIVOT + RING.y * Math.sin(th), 0);
    const h = top.y - PIVOT;
    ring.position.set(top.x, LEVEL + h, 0);
    cord.position.set(top.x, LEVEL + h + 0.045, 0);
    cord.scale.y = CORD;
    skins.forEach((s) => {
      s.visible = wet && h > 0.0001;
      s.scale.y = Math.max(h + 0.0006, 1e-4);
    });
  }
  pose();

  bench.onFrame((dt) => {
    // ยังติดผิว: คานเอียงขึ้นนิดเดียวตามแรงดึง · หลุดแล้ว: คานเหวี่ยงไปค้างฝั่งมวล
    const goal = wet ? (0.0034 / RING.y) * Math.min(1, mass / limit) ** 1.5 : mass > 0 ? 0.13 : 0;
    substeps(dt, (h) => {
      w += ((goal - th) * (wet ? 260 : 60) - w * (wet ? 26 : 5)) * h;
      th += w * h;
    });
    const still = Math.abs(goal - th) < 2e-5 && Math.abs(w) < 1e-4;
    if (still) {
      th = goal;
      w = 0;
    }
    if (wet && mass > limit) {
      wet = false;
      on.broke(mass);
    }
    pose();
    return !still;
  });

  const SIZES: [number, number][] = [[1e-3, 1.25], [2e-4, 0.8], [5e-5, 0.55], [1e-5, 0.36]];
  function setMass(m: number) {
    mass = m;
    pile.children.slice().forEach((c) => c.removeFromParent());
    let left = Math.round(m * 1e5);
    let i = 0;
    for (const [size, k] of SIZES)
      for (const u = Math.round(size * 1e5); left >= u; left -= u, i++) {
        const o = bench.part("Mass").clone();
        o.scale.setScalar(k);
        const a = i * 2.4;
        const r = Math.min(0.0125, 0.0042 * Math.sqrt(i) * 1.15);
        o.position.set(r * Math.cos(a), -0.0842, r * Math.sin(a));
        pile.add(o);
      }
    bench.invalidate();
  }

  function reset() {
    wet = true;
    w = 0;
    renew();
    setMass(0);
  }

  bench.start();
  return {
    setMass,
    reset,
    setFilm(f: Film) {
      film = f;
      pool.paint(...TINT[f]);
      skins.forEach((s) => s.material.color.set(TINT[f][0]));
      reset();
    },
    setArm(v: number) {
      x = v;
      reset();
    },
    setView: (v: TensionView) => bench.fly(v),
    dispose: bench.dispose,
  };
}
