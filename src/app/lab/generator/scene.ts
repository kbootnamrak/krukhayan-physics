import * as THREE from "three";
import { createNeedle, generatorCurrent } from "@/lib/magnetism";
import { createBench, substeps } from "../_shared/bench";

/** กิจกรรม 15.4 — เครื่องกำเนิดไฟฟ้าอย่างง่าย แปรงแตะวงแหวนแยก (AC) หรือวงแหวนผ่าซีก (DC) */
export type GenView = "table" | "rings";
export type GenState = { ring: "slip" | "split"; rev: number };

const GX = -0.03;
const H = 0.085;
const WHEEL = { x: GX - 0.2, z: -0.074, r: 0.0565 };
const PULLEY = 0.0135;

export async function createGeneratorScene(canvas: HTMLCanvasElement, initial: GenState, onSample: (t: number, div: number) => void) {
  const bench = await createBench(
    canvas,
    {
      table: { pos: [0.02, 0.32, 0.66], look: [0.02, 0.06, 0.0], hfov: 54 },
      rings: { pos: [GX + 0.1, 0.18, 0.26], look: [GX, H - 0.004, 0.06], hfov: 38, min: 0.12 },
    },
    "table"
  );
  const { scene } = bench;
  const state = { ...initial };
  bench.put("GenFrame", [GX, 0, 0]);
  const rotor = new THREE.Group();
  rotor.position.set(GX, H, 0);
  scene.add(rotor);
  bench.put("Rotor", [0, 0, 0], rotor);
  const slip = bench.put("SlipRings", [0, 0, 0], rotor);
  const split = bench.put("SplitRing", [0, 0, 0], rotor);
  const wheel = bench.put("HandWheel", [WHEEL.x, H, WHEEL.z]);
  const right = bench.put("Brush", [GX, 0, 0]);
  const left = bench.put("Brush", [GX, 0, 0], undefined, true);
  left.rotation.y = Math.PI;

  // สายพานคล้องวงล้อกับรอก
  const lean = Math.asin((WHEEL.r - PULLEY) / (GX - WHEEL.x));
  const belt: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI / 2 - lean + ((Math.PI + 2 * lean) * i) / 40;
    belt.push(new THREE.Vector3(WHEEL.x + WHEEL.r * Math.cos(a), H + WHEEL.r * Math.sin(a), WHEEL.z));
  }
  for (let i = 0; i <= 20; i++) {
    const a = -(Math.PI / 2 - lean) + ((Math.PI - 2 * lean) * i) / 20;
    belt.push(new THREE.Vector3(GX + PULLEY * Math.cos(a), H + PULLEY * Math.sin(a), WHEEL.z));
  }
  belt.push(belt[0].clone());
  bench.tube(belt, 0.0016, new THREE.MeshStandardMaterial({ color: "#1a1a1d", roughness: 0.8 }), false);

  const meter = bench.galvanometer([0.27, 0, 0.0]);
  let wires: THREE.Object3D[] = [];
  function setRing() {
    slip.visible = state.ring === "slip";
    split.visible = !slip.visible;
    const [zr, zl] = slip.visible ? [0.072, 0.088] : [0.08, 0.08];
    right.position.z = zr;
    left.position.z = zl;
    wires.forEach(bench.remove);
    wires = [
      bench.cable([GX + 0.036, H + 0.018, zr], meter.minus, "red", [[GX + 0.1, 0.14], [0.17, 0.13]]),
      bench.cable([GX - 0.036, H + 0.018, zl], meter.plus, "black", [[GX - 0.06, 0.16], [0.1, 0.2], [0.27, 0.15]]),
    ];
  }

  const needle = createNeedle();
  let angle = 0;
  let speed = 0; // เร่งและหยุดอย่างนุ่มนวลเหมือนหมุนด้วยมือ
  let t = 0;
  bench.onFrame((dt) => {
    substeps(dt, (h) => {
      const d = state.rev - speed;
      speed = Math.abs(d) < 0.002 ? state.rev : speed + d * (1 - Math.exp(-h * 5));
      angle += 2 * Math.PI * speed * h;
      needle.step(generatorCurrent(angle, speed, state.ring), h);
    });
    t += dt;
    rotor.rotation.z = -angle; // rev > 0 = ตามเข็มนาฬิกาเมื่อมองจากด้านหน้า
    wheel.rotation.z = (-angle * PULLEY) / WHEEL.r;
    meter.show(needle.value);
    onSample(t, needle.value);
    return speed !== 0 || state.rev !== 0 || !needle.still();
  });
  setRing();
  bench.start();

  return {
    update(next: GenState) {
      const ring = next.ring !== state.ring;
      Object.assign(state, next);
      if (ring) setRing();
      bench.invalidate();
    },
    look: (v: GenView) => bench.fly(v),
    dispose: bench.dispose,
  };
}
