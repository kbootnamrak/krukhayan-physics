import * as THREE from "three";
import { DEEP, manometer, type Deep } from "@/lib/matter";
import { createBench } from "../_shared/bench";
import { column, decal, glassMaterial, liquidMaterial, solid, vessel } from "../_shared/glass";

/** กิจกรรม 17.5 — แมนอมิเตอร์น้ำต่อสายยางกับหลอดแก้วที่จุ่มในกระบอกตวง */
export type PressureView = "table" | "scale";

const M = { x: -0.13, zero: 0.205, arm: 0.03, z: 0.0075, bend: 0.075, top: 0.362 };
const C = { x: 0.1, floor: 0.023, level: 0.273 };
const BORE = 0.0036;
const STANDX = 0.275;

export async function createPressureScene(canvas: HTMLCanvasElement) {
  const bench = await createBench(
    canvas,
    {
      table: { pos: [0.05, 0.36, 1.0], look: [0.03, 0.255, 0], hfov: 46, min: 0.25, max: 1.6 },
      scale: { pos: [M.x, M.zero, 0.42], look: [M.x, M.zero, 0], hfov: 53, min: 0.12, max: 0.9 },
    },
    "table",
    { model: "/labs/matter.glb" }
  );
  const { scene } = bench;

  bench.put("ManoBoard", [M.x, 0, 0]);
  const plate = decal(0.044, 0.3, 4000, (c, W, H) => {
    const k = 4000;
    c.fillStyle = "#fbf6e2";
    c.fillRect(0, 0, W, H);
    c.fillStyle = c.strokeStyle = "#17150f";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `700 ${0.0072 * k}px sans-serif`;
    for (let mm = -140; mm <= 140; mm++) {
      const y = H / 2 - (mm / 1000) * k;
      const long = (mm % 10 === 0 ? 0.0095 : mm % 5 === 0 ? 0.007 : 0.0045) * k;
      c.lineWidth = mm % 10 === 0 ? 1.8 : 1;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(long, y);
      c.moveTo(W, y);
      c.lineTo(W - long, y);
      c.stroke();
      if (mm % 10 === 0) c.fillText(String(Math.abs(mm / 10)), W / 2, y);
    }
  });
  plate.position.set(M.x, M.zero, 0.0008);
  bench.track(plate.map);
  scene.add(plate);

  // หลอดรูปตัวยู
  const U = (r: number, m: THREE.Material, top: number) => {
    const p = new THREE.CurvePath<THREE.Vector3>();
    const at = (x: number, y: number) => new THREE.Vector3(M.x + x, y, M.z);
    p.add(new THREE.LineCurve3(at(-M.arm, top), at(-M.arm, M.bend)));
    const arc = [...Array(17)].map((_, i) => at(-M.arm * Math.cos((i / 16) * Math.PI), M.bend - M.arm * Math.sin((i / 16) * Math.PI)));
    p.add(new THREE.CatmullRomCurve3(arc));
    p.add(new THREE.LineCurve3(at(M.arm, M.bend), at(M.arm, top)));
    const u = new THREE.Mesh(new THREE.TubeGeometry(p, 160, r, 20), m);
    scene.add(u);
    return u;
  };
  U(BORE + 0.001, glassMaterial(), M.top).renderOrder = 4;
  const RED: [string, number] = ["#d3202e", 0.82];
  U(BORE, liquidMaterial(...RED), M.bend + 0.0005).renderOrder = 2;
  const arms = [-1, 1].map((s) => {
    const c = column(BORE, ...RED);
    c.position.set(M.x + s * M.arm, M.bend, M.z);
    scene.add(c);
    return c;
  });

  // กระบอกตวงกับสเกลความลึก
  bench.put("CylBase", [C.x, 0, 0]);
  const glass = vessel(0.0275, 0.285, 0.0015, 0.002);
  glass.position.set(C.x, C.floor - 0.002, 0);
  const fill = column(0.0259, DEEP.water.color, DEEP.water.opacity);
  fill.position.set(C.x, C.floor, 0);
  fill.level(C.level - C.floor);
  const depth = decal(0.026, 0.236, 4000, (c, _, H) => {
    const k = 4000;
    c.fillStyle = c.strokeStyle = "#ffffff";
    c.font = `700 ${0.0078 * k}px sans-serif`;
    for (let mm = 0; mm <= 220; mm += 5) {
      const y = H - (0.228 - mm / 1000) * k;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo((mm % 50 === 0 ? 0.01 : mm % 10 === 0 ? 0.0075 : 0.0045) * k, y);
      c.stroke();
      if (mm % 20 === 0) c.fillText(String(mm / 10), 0.0115 * k, y + 0.0028 * k);
    }
  }, true);
  depth.position.set(C.x + 0.0065, C.level - 0.228 + 0.118, 0.0278);
  bench.track(depth.map);
  scene.add(glass, fill, depth);

  // หลอดแก้ววัดความดัน แขวนกับขาตั้งที่เลื่อนขึ้นลงได้
  bench.put("Stand", [STANDX, 0, 0]).rotation.y = Math.PI / 2;
  const probe = new THREE.Group();
  scene.add(probe);
  const LONG = 0.3;
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, LONG, 32, 1, true).translate(0, LONG / 2, 0), glassMaterial());
  pipe.material.opacity = 0.34;
  pipe.renderOrder = 3;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.0052, 0.0006, 10, 32), pipe.material);
  lip.rotation.x = Math.PI / 2;
  const inside = column(0.0044, "#2f7fa3", 0.6);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.0009, 24), new THREE.MeshBasicMaterial({ color: "#ff3d9a", toneMapped: false }));
  probe.add(pipe, lip, inside, face);
  probe.position.set(C.x - 0.006, 0, 0);
  const arm = bench.put("Arm", [0, 0, 0]);
  arm.rotation.y = Math.PI;
  const reach = STANDX - (C.x - 0.006);
  arm.scale.x = reach / 0.13;
  arm.position.x = STANDX;

  const rubber = solid("#8a4b23", 0.7);
  let hose: THREE.Mesh | null = null;
  const nozzle = new THREE.Vector3(M.x + M.arm, M.top - 0.004, M.z);

  let liquid: Deep = "water";
  let h = 0;
  let goal = 0;
  function pose() {
    const d = manometer(DEEP[liquid].rho, h);
    arms[0].level(M.zero + d / 2 - M.bend);
    arms[1].level(M.zero - d / 2 - M.bend);
    // อากาศในหลอดถูกอัด ผิวของเหลวในหลอดจึงสูงกว่าปลายหลอดเล็กน้อย · h วัดถึงผิวนี้
    const rise = h * 0.15;
    const y = C.level - h - rise;
    probe.position.y = y;
    inside.level(rise);
    face.position.y = rise;
    face.visible = h > 0.001;
    arm.position.y = y + LONG - 0.04;
    const top = new THREE.Vector3(probe.position.x, y + LONG - 0.004, 0);
    const peak = Math.max(top.y, nozzle.y) + 0.05;
    hose?.geometry.dispose();
    const curve = new THREE.CatmullRomCurve3([nozzle, nozzle.clone().setY(nozzle.y + 0.03), new THREE.Vector3(nozzle.x * 0.6 + top.x * 0.4, peak, 0.004), top.clone().setY(top.y + 0.03), top], false, "centripetal");
    const geometry = new THREE.TubeGeometry(curve, 80, 0.0062, 14);
    if (hose) hose.geometry = geometry;
    else {
      hose = new THREE.Mesh(geometry, rubber);
      hose.castShadow = true;
      scene.add(hose);
    }
  }
  pose();
  bench.onFrame((dt) => {
    if (h === goal) return false;
    const d = goal - h;
    h = Math.abs(d) < 5e-5 ? goal : h + d * (1 - Math.exp(-dt * 7));
    pose();
    return true;
  });

  bench.start();
  return {
    setDepth(v: number) {
      goal = v;
      bench.invalidate();
    },
    setLiquid(l: Deep) {
      liquid = l;
      fill.paint(DEEP[l].color, DEEP[l].opacity);
      pose();
      bench.invalidate();
    },
    setView: (v: PressureView) => bench.fly(v),
    dispose: bench.dispose,
  };
}
