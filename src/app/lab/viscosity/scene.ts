import * as THREE from "three";
import { BALL, DEPTH, LIQUIDS, drop, fallen, type Liquid } from "@/lib/matter";
import { createBench } from "../_shared/bench";
import { column, decal, solid, vessel } from "../_shared/glass";

/** กิจกรรม 17.4 — กระบอกตวงห้าใบ ของเหลวต่างชนิด ปล่อยลูกเหล็กเทียบกัน */
export const ORDER = Object.keys(LIQUIDS) as Liquid[];
const FLOOR = 0.023;
const LEVEL = FLOOR + DEPTH;
const TICK = 0.1; // ถ่ายภาพซ้อนทุก 0.1 s

export async function createViscosityScene(canvas: HTMLCanvasElement, on: { landed: (l: Liquid) => void; clock: (t: number) => void }) {
  const bench = await createBench(canvas, { table: { pos: [0.02, 0.4, 1.25], look: [0, 0.275, 0], hfov: 39, min: 0.3, max: 1.8 } }, "table", { model: "/labs/matter.glb" });
  const { scene } = bench;
  const shiny = solid("#4a4f59", 0.22, 0.9);
  const ghost = new THREE.MeshBasicMaterial({ color: "#ff3d9a", toneMapped: false, transparent: true, depthTest: false });

  const tubes = ORDER.map((id, i) => {
    const q = LIQUIDS[id];
    const x = (i - 2) * 0.115;
    bench.put("CylBase", [x, 0, 0], scene, true);
    const glass = vessel(0.0265, 0.535, 0.0015, 0.002);
    glass.position.set(x, FLOOR - 0.002, 0);
    const fill = column(0.0249, q.color, q.opacity);
    fill.position.set(x, FLOOR, 0);
    fill.level(DEPTH);
    // ขีดบอกความลึกจากผิว ทุก 1 cm ตัวเลขทุก 10 cm
    const scale = decal(0.03, DEPTH + 0.012, 2600, (c, _, H) => {
      const k = 2600;
      c.fillStyle = c.strokeStyle = "rgba(255,255,255,0.95)";
      c.lineWidth = 2.2;
      c.font = `700 ${0.0085 * k}px sans-serif`;
      for (let cm = 0; cm <= 50; cm++) {
        const y = H - (0.006 + DEPTH - cm / 100) * k;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo((cm % 10 === 0 ? 0.011 : cm % 5 === 0 ? 0.0075 : 0.0045) * k, y);
        c.stroke();
        if (cm % 10 === 0) c.fillText(String(cm), 0.013 * k, y + 0.003 * k);
      }
    }, true);
    scale.position.set(x + 0.006, FLOOR + DEPTH / 2, 0.0268);
    bench.track(scale.map);
    const tag = decal(0.1, 0.022, 5000, (c, W, H) => {
      c.fillStyle = "#f4f2ec";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#15171c";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `700 ${H * 0.58}px sans-serif`;
      c.fillText(q.name, W / 2, H * 0.54);
    });
    tag.position.set(x, 0.013, 0.062);
    tag.rotation.x = -0.35;
    bench.track(tag.map);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 32, 20), shiny);
    ball.castShadow = true;
    const trail = new THREE.Group();
    scene.add(glass, fill, scale, tag, ball, trail);
    return { id, x, ball, trail, run: drop(id), t: -1, down: false, dots: 0 };
  });

  const y = (s: number) => LEVEL - s;
  function rest(o: (typeof tubes)[number]) {
    o.t = -1;
    o.down = false;
    o.dots = 0;
    o.trail.clear();
    o.ball.position.set(o.x, LEVEL, 0);
  }
  tubes.forEach(rest);
  const dot = new THREE.SphereGeometry(0.0026, 12, 8);

  let rate = 1;
  let clock = 0;
  bench.onFrame((dt) => {
    let moving = false;
    clock += dt;
    for (const o of tubes) {
      if (o.t < 0 || o.down) continue;
      o.t = Math.min(o.t + dt * rate, o.run.t);
      while (o.dots * TICK <= o.t) {
        const g = new THREE.Mesh(dot, ghost);
        g.position.set(o.x - 0.012, y(fallen(o.run, o.dots * TICK)), 0.012);
        g.renderOrder = 8;
        o.trail.add(g);
        o.dots++;
      }
      const s = fallen(o.run, o.t);
      o.ball.position.y = Math.max(y(s), FLOOR + BALL.r);
      if (o.t >= o.run.t) {
        o.down = true;
        on.landed(o.id);
      } else moving = true;
    }
    if (clock > 0.06 || !moving) {
      clock = 0;
      on.clock(Math.max(0, ...tubes.filter((o) => o.t >= 0 && !o.down).map((o) => o.t)));
    }
    return moving;
  });

  bench.start();
  return {
    release(ids: Liquid[]) {
      tubes.filter((o) => ids.includes(o.id)).forEach((o) => {
        rest(o);
        o.t = 0;
      });
      bench.invalidate();
    },
    setRate: (r: number) => void (rate = r),
    recenter: () => bench.fly(),
    dispose() {
      dot.dispose();
      ghost.dispose();
      bench.dispose();
    },
  };
}
