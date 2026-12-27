import * as THREE from "three";
import { BATHS, BOBS, buoyancy, weight, type Bath, type Bob } from "@/lib/matter";
import { createBench } from "../_shared/bench";
import { column, decal, glassMaterial, liquidMaterial, solid, vessel } from "../_shared/glass";

/** กิจกรรม 17.6 — ชั่งวัตถุด้วยเครื่องชั่งสปริง หย่อนลงถ้วยยูเรกา แล้วชั่งของเหลวที่ล้นออกมา */
export type BuoyancyView = "table" | "scale";

const BRIM = 0.135; // ระดับปากท่อล้น
const CAN = { floor: 0.032, r: 0.0405 };
const BEAKER = { x: 0.125, y: 0.0395, r: 0.0285 };
const N = 0.02; // เข็มเลื่อน 2 cm ต่อ 1 N
const PART: Record<Bob, string> = { aluminium: "BobAluminium", steel: "BobSteel", stone: "BobStone" };
const TALL: Record<Bob, number> = { aluminium: 0.05895, steel: 0.05895, stone: 0.0673 };
const TINT: Record<Bath, [string, number]> = { water: ["#3fa9d8", 0.4], brine: ["#4fbfae", 0.44] };

export async function createBuoyancyScene(canvas: HTMLCanvasElement) {
  const views = {
    table: { pos: [0.12, 0.36, 1.02] as [number, number, number], look: [0.015, 0.262, 0] as [number, number, number], hfov: 46, min: 0.25, max: 1.6 },
    scale: { pos: [0, 0.4, 0.3] as [number, number, number], look: [0, 0.4, 0] as [number, number, number], hfov: 30, min: 0.1, max: 0.8 },
  };
  const bench = await createBench(canvas, views, "table", { model: "/labs/matter.glb" });
  const { scene } = bench;

  const block = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), solid("#8a5a30", 0.6));
  block.position.set(-0.002, 0.015, 0);
  block.castShadow = block.receiveShadow = true;
  const can = vessel(0.042, 0.122, 0.0015, 0.002);
  can.position.y = 0.03;
  const bath = column(CAN.r, ...TINT.water);
  bath.position.y = CAN.floor;
  const a = new THREE.Vector3(0.0405, BRIM - 0.004, 0);
  const tip = new THREE.Vector3(0.088, BRIM - 0.021, 0);
  const spout = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, new THREE.Vector3(0.062, BRIM - 0.008, 0), tip]), 30, 0.0052, 18), glassMaterial());
  spout.renderOrder = 4;
  scene.add(block, can, bath, spout);

  bench.put("Scale", [BEAKER.x, 0, 0.012]);
  const screen = decal(0.064, 0.0125, 6000, () => {});
  screen.position.set(BEAKER.x - 0.02, 0.015, 0.012 + 0.0868);
  screen.material.emissive.set("#ffffff");
  screen.material.emissiveMap = screen.map;
  screen.material.emissiveIntensity = 0.9;
  bench.track(screen.map);
  const beaker = vessel(BEAKER.r + 0.0015, 0.052, 0.0015, 0.002);
  beaker.position.set(BEAKER.x, 0.0381, 0);
  const caught = column(BEAKER.r, ...TINT.water);
  caught.position.set(BEAKER.x, BEAKER.y + 0.0006, 0);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.0014, 1, 12).translate(0, -0.5, 0), liquidMaterial("#9fd3ea", 0.7));
  stream.position.copy(tip).add(new THREE.Vector3(0.0035, -0.002, 0));
  stream.visible = false;
  scene.add(screen, beaker, caught, stream);

  // ขาตั้งกับเครื่องชั่งสปริง
  bench.put("Stand", [-0.13, 0, 0]).rotation.y = Math.PI / 2;
  const arm = bench.put("Arm", [-0.13, 0, 0]);
  const spring = bench.put("SpringScale", [0, 0, 0]);
  const dial = decal(0.03, 0.112, 9000, (c, W, H) => {
    const k = 9000;
    c.fillStyle = "#f7f5ea";
    c.fillRect(0, 0, W, H);
    c.clearRect(W / 2 - 0.003 * k, 0, 0.006 * k, H);
    c.fillStyle = c.strokeStyle = "#15171c";
    c.textBaseline = "middle";
    c.font = `700 ${0.0052 * k}px sans-serif`;
    for (let i = 0; i <= 50; i++) {
      const y = (0.006 + (i / 10) * N) * k;
      const L = (i % 10 === 0 ? 0.0055 : i % 5 === 0 ? 0.0042 : 0.0028) * k;
      c.lineWidth = i % 10 === 0 ? 3 : 2;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(W / 2 + s * 0.0032 * k, y);
        c.lineTo(W / 2 + s * (0.0032 * k + L), y);
        c.stroke();
      }
      if (i % 10 === 0) {
        c.textAlign = "center";
        c.fillText(String(i / 10), W / 2 - 0.0117 * k, y);
        c.fillText(i === 0 ? "N" : String(i / 10), W / 2 + 0.0117 * k, y);
      }
    }
  }, true);
  bench.track(dial.map);
  dial.position.set(0, -0.1, 0.0074);
  spring.add(dial);
  const rod = bench.put("SpringRod", [0, 0, 0]);
  const bobs = Object.fromEntries((Object.keys(PART) as Bob[]).map((b) => [b, bench.put(PART[b], [0, 0, 0])])) as Record<Bob, THREE.Object3D>;

  let bob: Bob = "aluminium";
  let liquid: Bath = "water";
  let down = 0; // 0 = แขวนในอากาศ · 1 = จมมิด
  let goal = 0;
  let spilled = 0;
  let caughtV = 0;
  let zoom: BuoyancyView = "table";
  const part = (u: number) => (bob === "stone" ? 3 * u * u - 2 * u ** 3 : u);

  function pose() {
    const H = TALL[bob];
    const HIGH = 0.195; // ก้นวัตถุเมื่อแขวนในอากาศ
    const LOW = BRIM - H - 0.012;
    const bottom = HIGH + (LOW - HIGH) * down;
    const sub = BOBS[bob].volume * part(THREE.MathUtils.clamp((BRIM - bottom) / H, 0, 1));
    spilled = Math.max(spilled, sub);
    const T = weight(bob) - buoyancy(BATHS[liquid].rho, sub);
    const topOfBob = bottom + H;
    const pointer = topOfBob + 0.019 + 0.155;
    const hook = pointer + N * T + 0.05;
    spring.position.y = hook;
    arm.position.y = hook + 0.006;
    rod.position.y = pointer;
    for (const b of Object.keys(bobs) as Bob[]) bobs[b].visible = b === bob;
    bobs[bob].position.y = topOfBob;
    bath.level(BRIM - CAN.floor - (spilled - sub) / (Math.PI * CAN.r ** 2));
    caught.level(caughtV / (Math.PI * BEAKER.r ** 2));
    views.scale.pos[1] = views.scale.look[1] = hook - 0.1;
  }
  function readout() {
    screen.paint((c, W, H) => {
      c.fillStyle = "#0d2216";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#7dffb0";
      c.textAlign = "right";
      c.textBaseline = "middle";
      c.font = `700 ${H * 0.86}px monospace`;
      c.fillText(`${(caughtV * BATHS[liquid].rho * 1000).toFixed(1)} g`, W * 0.94, H * 0.55);
    });
  }
  pose();
  readout();

  bench.onFrame((dt) => {
    const d = goal - down;
    if (d !== 0) {
      down += Math.sign(d) * Math.min(Math.abs(d), dt * 0.32);
      pose();
      if (zoom === "scale") bench.fly("scale", true);
    }
    // ของเหลวไหลลงบีกเกอร์ช้ากว่าที่ล้นเล็กน้อย
    const left = spilled - caughtV;
    stream.visible = left > 4e-8;
    if (left > 0) {
      caughtV = left < 4e-8 ? spilled : caughtV + left * (1 - Math.exp(-dt * 3.2));
      caught.level(caughtV / (Math.PI * BEAKER.r ** 2));
      stream.scale.y = Math.max(0.004, stream.position.y - BEAKER.y - caughtV / (Math.PI * BEAKER.r ** 2));
      readout();
    }
    return goal !== down || spilled > caughtV;
  });

  function refill() {
    spilled = caughtV = 0;
    pose();
    readout();
    bench.invalidate();
  }

  bench.start();
  return {
    lower(v: number) {
      goal = v;
      bench.invalidate();
    },
    refill,
    set(b: Bob, l: Bath) {
      bob = b;
      liquid = l;
      down = goal = 0;
      bath.paint(...TINT[l]);
      caught.paint(...TINT[l]);
      refill();
      if (zoom === "scale") bench.fly("scale", true);
    },
    setView(v: BuoyancyView) {
      zoom = v;
      bench.fly(v);
    },
    dispose: bench.dispose,
  };
}
