import * as THREE from "three";
import { BAGS, STRING, load, stretch } from "@/lib/matter";
import { createBench } from "../_shared/bench";
import { decal, solid } from "../_shared/glass";

/** กิจกรรม 17.1 — สายกีตาร์พาดรอกที่ขอบโต๊ะ แขวนถุงทราย อ่านระยะยืดจากเส้นด้ายบนไม้บรรทัด */
export type StressView = "table" | "ruler";

const X0 = 0.06; // ขอบท่อนไม้ที่หนีบสาย (ขีด 0 ของไม้บรรทัด)
const TOP = 0.0615;
const AXLE = { x: X0 + 0.745, y: 0.042, r: 0.0195 };
const KNOT = X0 + STRING.L0;
const DROP = 0.1; // สายส่วนที่ห้อยลงจากรอก

export async function createStressScene(canvas: HTMLCanvasElement) {
  const bench = await createBench(
    canvas,
    {
      table: { pos: [1.22, 0.3, 0.8], look: [0.62, -0.1, 0], hfov: 50, max: 2 },
      ruler: { pos: [KNOT + 0.0015, 0.175, 0.03], look: [KNOT + 0.0015, 0.06, 0.0005], hfov: 13, min: 0.06, max: 0.4 },
    },
    "table",
    { model: "/labs/matter.glb", depth: 0.5 }
  );
  const { scene } = bench;

  // ขาโต๊ะ: มุมนี้มองเห็นใต้โต๊ะ
  const oak = solid("#5b3118");
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    scene.add(b);
    return b;
  };
  for (const x of [-0.75, 0.74]) for (const z of [-0.2, 0.2]) block(0.05, 0.72, 0.05, x, -0.4, z, oak);
  for (const z of [-0.2, 0.2]) block(1.44, 0.07, 0.02, 0, -0.075, z, oak);
  for (const x of [-0.75, 0.74]) block(0.02, 0.07, 0.36, x, -0.075, 0, oak);

  bench.put("Track", [X0, 0, 0]);
  const wheel = bench.put("Pulley", [AXLE.x, AXLE.y, 0]);

  // ไม้บรรทัด: ผิวบนอยู่ใต้สายพอดี · ช่วงใกล้ปมด้ายวาดละเอียดกว่า
  const Y = 0.0609;
  block(0.6, Y - 0.056, 0.03, X0 + 0.3, (Y + 0.056) / 2, 0, solid("#d9b36a", 0.6));
  const ruler = (from: number, to: number, px: number, lift: number) => {
    const d = decal((to - from) / 100, 0.03, px, (c, W, H) => {
      c.fillStyle = "#ecd08e";
      c.fillRect(0, 0, W, H);
      c.fillStyle = c.strokeStyle = "#1d1710";
      const k = px / 1000;
      c.lineWidth = Math.max(1, 0.13 * k);
      c.textAlign = "center";
      c.font = `600 ${3.6 * k}px sans-serif`;
      for (let mm = from * 10; mm <= to * 10; mm++) {
        const x = (mm - from * 10) * k;
        const long = mm % 10 === 0 ? 8 : mm % 5 === 0 ? 6 : 4.4;
        c.beginPath();
        c.moveTo(x, 15 * k - long * k * 0.5);
        c.lineTo(x, 15 * k + long * k);
        c.stroke();
        if (mm % 10 === 0) c.fillText(String(mm / 10), x + (mm === 0 ? 2 * k : 0), 27.4 * k);
      }
    });
    d.rotation.x = -Math.PI / 2;
    d.position.set(X0 + (from + to) / 200, Y + lift, 0);
    d.receiveShadow = true;
    scene.add(d);
    bench.track(d.map);
  };
  ruler(0, 60, 5000, 0.0001);
  ruler(48, 53, 40000, 0.0003);

  // สายกีตาร์
  const wire = solid("#d8dce2", 0.25, 1);
  const seg = (a: THREE.Vector3, b: THREE.Vector3) => bench.tube([a, b], 0.00028, wire, false);
  seg(new THREE.Vector3(X0 - 0.03, TOP + 0.0003, 0), new THREE.Vector3(AXLE.x, TOP + 0.0003, 0));
  const arc = [...Array(13)].map((_, i) => new THREE.Vector3(AXLE.x + (AXLE.r + 0.0003) * Math.sin((i / 12) * (Math.PI / 2)), AXLE.y + (AXLE.r + 0.0003) * Math.cos((i / 12) * (Math.PI / 2)), 0));
  bench.tube(arc, 0.00028, wire);
  const hangX = AXLE.x + AXLE.r + 0.0003;
  const hang = new THREE.Mesh(new THREE.CylinderGeometry(0.00028, 0.00028, 1, 8).translate(0, -0.5, 0), wire);
  hang.position.set(hangX, AXLE.y, 0);
  scene.add(hang);

  // เส้นด้ายที่ผูกบนสาย
  const knot = new THREE.Group();
  const thread = solid("#c8102e", 0.8);
  const bead = new THREE.Mesh(new THREE.TorusGeometry(0.00042, 0.00016, 10, 20), thread);
  bead.rotation.y = Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.00016, 0.00016, 0.013), thread);
  tail.position.set(0, -0.0002, 0.0068);
  knot.add(bead, tail);
  knot.position.set(KNOT, TOP + 0.0002, 0);
  scene.add(knot);

  // ห่วงเหล็กกับถุงทราย
  const rig = new THREE.Group();
  rig.position.x = hangX;
  scene.add(rig);
  bench.put("LoadRing", [0, 0, 0], rig);
  const bags = BAGS.map((_, i) => {
    const g = new THREE.Group();
    const a = (i % 3) * ((2 * Math.PI) / 3) + (i < 3 ? 0.4 : 1.45);
    const x = 0.044 * Math.cos(a);
    const z = 0.044 * Math.sin(a);
    const y = i < 3 ? -0.075 : -0.175;
    const cord = bench.tube([new THREE.Vector3(0, -0.044, 0), new THREE.Vector3(x, y, z)], 0.0009, solid("#6b4d2b", 0.9), false);
    g.add(cord);
    bench.put("SandBag", [x, y, z], g, true).rotation.y = i * 1.3;
    g.visible = false;
    rig.add(g);
    return g;
  });

  let n = 0;
  let d = 0;
  let v = 0;
  let sway = 0;
  let t = 0;
  function pose() {
    // ปมด้ายเลื่อนตามระยะยืดของสายช่วง 50 cm ส่วนปลายสายเลื่อนตามความยาวทั้งเส้น
    knot.position.x = KNOT + d;
    const end = DROP + d * ((0.745 + DROP) / STRING.L0);
    hang.scale.y = end;
    rig.position.y = AXLE.y - end;
    rig.rotation.z = sway * Math.sin(t * 7);
    wheel.rotation.z = -d * 1.5 / AXLE.r;
  }
  pose();
  bench.onFrame((dt) => {
    const goal = stretch(load(n));
    if (d === goal && sway === 0) return false;
    t += dt;
    v += ((goal - d) * 900 - v * 34) * Math.min(dt, 0.02);
    d += v * Math.min(dt, 0.02);
    sway *= Math.exp(-dt * 1.8);
    if (Math.abs(goal - d) < 2e-6 && Math.abs(v) < 1e-5) d = goal;
    if (sway < 0.002) sway = 0;
    pose();
    return true;
  });

  bench.start();
  return {
    setBags(k: number) {
      n = k;
      sway = 0.05;
      bags.forEach((b, i) => (b.visible = i < k));
      bench.invalidate();
    },
    setView: (view: StressView) => bench.fly(view),
    dispose: bench.dispose,
  };
}
