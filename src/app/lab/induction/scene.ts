import { coilFlux, createNeedle, type Pole } from "@/lib/magnetism";
import * as THREE from "three";
import { createBench, substeps } from "../_shared/bench";

/** กิจกรรม 15.3 — แท่งแม่เหล็กเคลื่อนเข้า–ออกขดลวดที่ต่อกับแกลแวนอมิเตอร์ */
export type Run = { pole: Pole; move: "in" | "out"; fast: boolean; peak: number };
export const RANGE = { inside: 0.035, outside: 0.19 };

const COIL_X = 0.0;
const HALF = 0.055;

export async function createInductionScene(canvas: HTMLCanvasElement, on: { run: (r: Run) => void; needle: (div: number) => void; position: (x: number) => void }) {
  const bench = await createBench(canvas, { table: { pos: [0.02, 0.27, 0.6], look: [0.0, 0.055, 0.0], hfov: 50 } }, "table");
  bench.put("CoilStand", [COIL_X, 0, 0]);
  const meter = bench.galvanometer([-0.2, 0, -0.03]);
  bench.cable(meter.plus, [COIL_X - 0.03, 0.03, 0.026], "black", [[-0.13, 0.1], [-0.07, 0.09]]);
  bench.cable(meter.minus, [COIL_X + 0.03, 0.03, 0.026], "red", [[-0.23, 0.13], [-0.05, 0.14], [0.02, 0.09]]);

  const magnet = new THREE.Group();
  const bar = bench.put("BarMagnet", [0, 0.045, 0], magnet);
  const cart = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.038, 0.034), new THREE.MeshStandardMaterial({ color: "#8a5a30", roughness: 0.6 }));
  cart.position.set(0.034, 0.019, 0);
  cart.castShadow = cart.receiveShadow = true;
  magnet.add(cart);
  bench.scene.add(magnet);

  let pole: Pole = "N";
  let s = RANGE.inside;
  let goal = s;
  let auto: (Run & { t: number; T: number; from: number; to: number }) | null = null;
  const needle = createNeedle();
  const flux = () => coilFlux(s - HALF, pole);
  let last = flux();
  let shown = 0;

  bench.onFrame((dt) => {
    substeps(dt, (h) => {
      if (auto) {
        auto.t = Math.min(auto.t + h, auto.T);
        const u = auto.t / auto.T;
        s = auto.from + (auto.to - auto.from) * u * u * (3 - 2 * u);
        goal = s;
      } else {
        const d = goal - s;
        s = Math.abs(d) < 1e-5 ? goal : s + d * (1 - Math.exp(-h * 14));
      }
      const now = flux();
      needle.step((-(now - last) / h) * 1.9, h);
      last = now;
      if (auto && Math.abs(needle.value) > Math.abs(auto.peak)) auto.peak = needle.value;
    });
    magnet.position.x = COIL_X + s;
    meter.show(needle.value);
    if (Math.abs(needle.value - shown) > 0.02 || needle.still()) on.needle((shown = needle.value));
    if (auto) on.position(s);
    if (auto && auto.t >= auto.T && needle.still()) {
      const { pole: p, move, fast, peak } = auto;
      auto = null;
      on.run({ pole: p, move, fast, peak });
    }
    return auto !== null || goal !== s || !needle.still();
  });

  function turn() {
    bar.rotation.y = pole === "N" ? Math.PI : 0; // ขั้วที่เลือกหันเข้าหาขดลวด (ทางซ้าย)
    last = flux();
    bench.invalidate();
  }
  turn();
  magnet.position.x = COIL_X + s;
  bench.start();

  return {
    setPole(p: Pole) {
      pole = p;
      turn();
    },
    move(move: "in" | "out", fast: boolean) {
      auto = { pole, move, fast, peak: 0, t: 0, T: fast ? 0.42 : 1.1, from: s, to: move === "in" ? RANGE.inside : RANGE.outside };
      bench.invalidate();
    },
    drag(x: number) {
      auto = null;
      goal = x;
      bench.invalidate();
    },
    recenter: () => bench.fly(),
    dispose: bench.dispose,
  };
}
