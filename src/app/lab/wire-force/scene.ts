import * as THREE from "three";
import { rodDirection } from "@/lib/magnetism";
import { createBench, substeps } from "../_shared/bench";

/** กิจกรรม 15.2 — ลวดตัวนำวางบนราง A–B ระหว่างขั้วแม่เหล็ก มีกระแสผ่านแล้วกลิ้งไปตามราง */
export type ForceView = "table" | "front";
export type ForceState = { on: boolean; aToB: boolean; fieldUp: boolean; arrows: boolean };

const AT = 0.12; // ตำแหน่งชุดแม่เหล็กตามแนว x
const ROD_Y = 0.0626;
const END = 0.1;

export async function createForceScene(canvas: HTMLCanvasElement, initial: ForceState, onEnd: (dir: 1 | -1) => void) {
  const bench = await createBench(
    canvas,
    {
      table: { pos: [-0.03, 0.32, 0.6], look: [-0.045, 0.045, 0.02], hfov: 60 },
      front: { pos: [AT, 0.12, 0.42], look: [AT, 0.066, 0], hfov: 42 },
    },
    "table"
  );
  const state = { ...initial };
  bench.put("Yoke", [AT, 0, 0]);
  bench.put("Rails", [AT, 0, 0]);
  const slabs = [bench.put("Slab", [AT, 0.031, 0]), bench.put("Slab", [AT, 0.109, 0], undefined, true)];
  const rod = bench.put("Rod", [AT, ROD_Y, 0]);
  bench.put("Battery", [-0.3, 0, 0.03]);
  const knife = bench.knife([-0.13, 0, 0.17]);

  const red: [number, number, number] = [-0.227, 0.03, 0.05];
  const black: [number, number, number] = [-0.227, 0.03, 0.01];
  let wires: THREE.Object3D[] = [];
  function wireUp() {
    wires.forEach(bench.remove);
    const [from, to] = state.aToB ? [red, black] : [black, red];
    const c = state.aToB ? (["red", "black"] as const) : (["black", "red"] as const);
    wires = [
      bench.cable(from, knife.left, c[0], [[-0.2, 0.1], [-0.19, 0.15]]),
      bench.cable(knife.right, [AT - 0.115, 0.0578, 0.05], c[0], [[-0.05, 0.16], [-0.03, 0.09]]),
      bench.cable([AT - 0.115, 0.0578, -0.05], to, c[1], [[-0.04, -0.09], [-0.15, -0.08], [-0.19, -0.01]]),
    ];
  }

  const arrows = { I: bench.arrow("#19d3ff", 0.075), B: bench.arrow("#ffd21a", 0.05), F: bench.arrow("#ff3fa4", 0.06) };
  let x = 0;
  let v = 0;
  let told = false;

  function showArrows() {
    const dir = rodDirection(state.aToB, state.fieldUp);
    arrows.I.position.set(AT + x, ROD_Y + 0.007, state.aToB ? 0.0375 : -0.0375);
    arrows.I.aim(new THREE.Vector3(0, 0, state.aToB ? -1 : 1));
    arrows.B.position.set(AT + x, ROD_Y + (state.fieldUp ? -0.02 : 0.034), 0.075);
    arrows.B.aim(new THREE.Vector3(0, state.fieldUp ? 1 : -1, 0));
    arrows.F.position.set(AT + x, ROD_Y, 0.068);
    arrows.F.aim(new THREE.Vector3(dir, 0, 0));
    arrows.I.visible = arrows.F.visible = state.arrows && state.on;
    arrows.B.visible = state.arrows;
  }

  bench.onFrame((dt) => {
    let more = knife.step(dt);
    if (!more) {
      const dir = rodDirection(state.aToB, state.fieldUp);
      substeps(dt, (h) => {
        const drive = state.on ? 0.34 * dir : 0;
        const drag = Math.min(Math.abs(v) / h, 0.09) * Math.sign(v);
        v += (drive - drag) * h;
        x += v * h;
        if (Math.abs(x) >= END) {
          x = Math.sign(x) * END;
          v = 0;
        }
      });
      if (state.on && !told && x * dir >= END - 1e-6) {
        told = true;
        onEnd(dir);
      }
      more = v !== 0 || (state.on && x * dir < END - 1e-6);
    }
    rod.position.x = AT + x;
    rod.rotation.z = -x / 0.0026;
    showArrows();
    return more;
  });

  function apply() {
    slabs.forEach((s) => (s.rotation.z = state.fieldUp ? 0 : Math.PI));
    knife.set(state.on);
    showArrows();
  }
  wireUp();
  apply();
  bench.start();

  return {
    update(next: ForceState) {
      const changed = next.aToB !== state.aToB || next.fieldUp !== state.fieldUp || next.on !== state.on;
      const rewire = next.aToB !== state.aToB;
      Object.assign(state, next);
      if (changed) told = false;
      if (rewire) wireUp();
      apply();
      bench.invalidate();
    },
    center() {
      x = v = 0;
      told = false;
      bench.invalidate();
    },
    look: (view: ForceView) => bench.fly(view),
    dispose: bench.dispose,
  };
}
