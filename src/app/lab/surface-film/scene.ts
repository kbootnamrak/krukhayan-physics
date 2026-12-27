import * as THREE from "three";
import { createBench } from "../_shared/bench";
import { column, solid, vessel } from "../_shared/glass";

/** กิจกรรม 17.2 — ฟิล์มน้ำสบู่ในห่วงลวด มีห่วงด้ายวางอยู่ เจาะฟิล์มในห่วงด้ายแล้วห่วงจะกลม */
export type FilmView = "table" | "top";
/** empty = ยังไม่มีฟิล์ม · film = มีฟิล์มเต็มวง · thread = วางห่วงด้ายแล้ว · round = เจาะในห่วง · burst = เจาะนอกห่วง */
export type FilmStage = "empty" | "film" | "thread" | "round" | "burst";

const R = 0.0388; // รัศมีด้านในของห่วงลวด
const N = 72;
const LOOP = 0.092; // เส้นรอบวงของห่วงด้าย
const TAIL = 0.031;
const POSE = { x: 0.06, up: 0.17, dip: 0.011 };
const RIM = new THREE.Vector2(-R * Math.cos(0.9), R * Math.sin(0.9)); // จุดที่ปลายด้ายพาดลวด (แกน y ของระนาบฟิล์มชี้เข้าหาผู้เรียน)

export async function createFilmScene(canvas: HTMLCanvasElement, on: { stage: (s: FilmStage) => void }) {
  const views = {
    table: { pos: [POSE.x + 0.08, 0.33, 0.4] as [number, number, number], look: [POSE.x - 0.03, 0.09, 0] as [number, number, number], hfov: 48, min: 0.15 },
    top: { pos: [POSE.x, 0.42, 0.02] as [number, number, number], look: [POSE.x, POSE.up, 0] as [number, number, number], hfov: 28, min: 0.1 },
  };
  const bench = await createBench(canvas, views, "table", { model: "/labs/matter.glb" });
  const { scene } = bench;

  bench.put("Stand", [-0.2, 0, 0]);
  const dish = vessel(0.062, 0.014);
  dish.position.set(POSE.x, 0, 0);
  const soap = column(0.0603, "#d9ecd0", 0.55);
  soap.position.set(POSE.x, 0.002, 0);
  soap.level(0.0098);
  scene.add(dish, soap);

  const lift = new THREE.Group(); // ทุกอย่างที่ขึ้นลงพร้อมแขนจับ
  lift.position.set(POSE.x, POSE.up, 0);
  scene.add(lift);
  bench.put("Arm", [-0.26, 0, 0], lift);
  bench.put("Hoop", [0, 0, 0], lift).rotation.y = Math.PI;

  // ---------------------------------------------------------------- ฟิล์มสบู่: สีจากการแทรกสอดของแสงในฟิล์มบาง
  const paint = document.createElement("canvas");
  paint.width = paint.height = 512;
  const ink = paint.getContext("2d")!;
  const map = bench.track(new THREE.CanvasTexture(paint));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  function drawFilm(seed: number) {
    const img = ink.createImageData(128, 128);
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) {
        const x = i / 64 - 1;
        const y = j / 64 - 1;
        const swirl = 0.5 * Math.sin(3.1 * x + seed + 1.6 * Math.sin(2.3 * y + seed)) + 0.35 * Math.sin(5.2 * y - 2.1 * x + 2 * seed) + 0.18 * Math.sin(9 * x + 7 * y + 3 * Math.sin(4 * x - seed));
        const nm = 430 + 170 * (x * 0.55 + y * 0.6) + 120 * swirl; // ความหนาฟิล์ม
        const k = (j * 128 + i) * 4;
        [640, 540, 455].forEach((w, c) => (img.data[k + c] = 110 + 145 * Math.sin((2 * Math.PI * 1.33 * nm) / w) ** 2));
        img.data[k + 3] = 255;
      }
    const small = document.createElement("canvas");
    small.width = small.height = 128;
    small.getContext("2d")!.putImageData(img, 0, 0);
    ink.imageSmoothingQuality = "high";
    ink.drawImage(small, 0, 0, 512, 512);
    map.needsUpdate = true;
  }
  drawFilm(1);
  map.repeat.set(1 / (2 * R), 1 / (2 * R));
  map.offset.set(0.5, 0.5);
  const film = () => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ map, transparent: true, opacity: 0.5, roughness: 0.03, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.8 }));
    m.rotation.x = Math.PI / 2; // ระนาบ (x, y) ของรูป → (x, z) ของฉาก
    m.renderOrder = 3;
    lift.add(m);
    return m;
  };
  const outer = film();
  const inner = film();

  // ---------------------------------------------------------------- ห่วงด้าย: จุดต่อกันที่ยืดไม่ได้
  const node = [...Array(N)].map(() => new THREE.Vector3());
  const prev = node.map(() => new THREE.Vector3());
  const step = LOOP / N;
  const cotton = solid("#23252c", 0.9);
  const cord = new THREE.Mesh(new THREE.BufferGeometry(), cotton);
  const tail = new THREE.Mesh(new THREE.BufferGeometry(), cotton);
  cord.castShadow = tail.castShadow = true;
  lift.add(cord, tail);

  let seed = 0;
  function layLoop() {
    // รูปร่างบิดเบี้ยวที่มีเส้นรอบวงเท่าเดิมเสมอ
    seed += 1;
    const a = 2.1 * seed;
    const wavy = node.map((_, i) => {
      const t = (2 * Math.PI * i) / N;
      const r = 1 + 0.42 * Math.cos(2 * t + a) + 0.2 * Math.sin(3 * t + 1.7 * a) + 0.08 * Math.cos(5 * t + a);
      return new THREE.Vector3(r * Math.cos(t), r * Math.sin(t), 0);
    });
    // วางจุดให้ห่างเท่ากันตามแนวเส้น ไม่อย่างนั้นส่วนที่จุดชิดกันจะย่น
    const raw = new THREE.CatmullRomCurve3(wavy, true).getSpacedPoints(N).slice(0, N).map((p) => new THREE.Vector2(p.x, p.y));
    const len = raw.reduce((s, p, i) => s + p.distanceTo(raw[(i + 1) % N]), 0);
    raw.forEach((p) => p.multiplyScalar(LOOP / len));
    // ปมอยู่ที่จุดใกล้ปลายด้ายที่สุด
    let k = 0;
    raw.forEach((p, i) => p.distanceTo(RIM) < raw[k].distanceTo(RIM) && (k = i));
    node.forEach((p, i) => {
      const q = raw[(i + k) % N];
      p.set(q.x + 0.004, q.y, 0);
      prev[i].copy(p);
    });
    for (let i = 0; i < 40; i++) tighten();
    node.forEach((p, i) => prev[i].copy(p));
  }
  function tighten() {
    for (let i = 0; i < N; i++) {
      const a = node[i];
      const b = node[(i + 1) % N];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-9;
      const f = (0.5 * (d - step)) / d;
      a.x += dx * f;
      a.y += dy * f;
      b.x -= dx * f;
      b.y -= dy * f;
    }
    const k = node[0];
    const d = Math.hypot(k.x - RIM.x, k.y - RIM.y);
    if (d > TAIL) k.set(RIM.x + ((k.x - RIM.x) * TAIL) / d, RIM.y + ((k.y - RIM.y) * TAIL) / d, 0);
    for (const p of node) {
      const r = Math.hypot(p.x, p.y);
      if (r > R - 0.002) p.multiplyScalar((R - 0.002) / r);
    }
  }
  const area = () => node.reduce((s, p, i) => s + p.x * node[(i + 1) % N].y - node[(i + 1) % N].x * p.y, 0) / 2;

  /** ฟิล์มด้านนอกดึงเส้นด้ายออกในทิศตั้งฉากกับเส้นด้ายทุกจุด */
  function pull(h: number) {
    const s = Math.sign(area());
    node.forEach((p, i) => {
      const a = node[(i + N - 1) % N];
      const b = node[(i + 1) % N];
      const nx = (b.y - a.y) * s;
      const ny = -(b.x - a.x) * s;
      const l = Math.hypot(nx, ny) || 1;
      const q = prev[i];
      const x = p.x + (p.x - q.x) * 0.965 + (nx / l) * 1.6 * h * h;
      const y = p.y + (p.y - q.y) * 0.965 + (ny / l) * 1.6 * h * h;
      q.copy(p);
      p.set(x, y, 0);
    });
    for (let i = 0; i < 24; i++) tighten();
  }

  const world = (p: THREE.Vector3) => new THREE.Vector3(p.x, 0.0003 + p.z, p.y);
  function reshape(filled: "none" | "whole" | "both" | "outer") {
    const loop = node.map((p) => new THREE.Vector2(p.x, p.y));
    outer.visible = filled !== "none";
    inner.visible = filled === "both";
    cord.visible = tail.visible = stage === "thread" || stage === "round" || stage === "burst";
    if (outer.visible) {
      const disc = new THREE.Shape().absarc(0, 0, R, 0, 2 * Math.PI, false);
      if (filled !== "whole") disc.holes.push(new THREE.Path(loop));
      outer.geometry.dispose();
      outer.geometry = new THREE.ShapeGeometry(disc, 48);
    }
    if (inner.visible) {
      inner.geometry.dispose();
      inner.geometry = new THREE.ShapeGeometry(new THREE.Shape(loop));
    }
    if (!cord.visible) return;
    cord.geometry.dispose();
    cord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(node.map(world), true), 144, 0.00042, 6, true);
    const rim = new THREE.Vector3(RIM.x * 1.03, 0.0014, RIM.y * 1.03);
    const knot = world(node[0]);
    const slack = Math.sqrt(Math.max(0, TAIL ** 2 - knot.distanceTo(rim) ** 2)) * 0.45;
    const mid = knot.clone().lerp(rim, 0.5);
    const across = new THREE.Vector3(knot.z - rim.z, 0, rim.x - knot.x).normalize();
    if (stage === "burst") mid.y -= 0.002;
    else mid.addScaledVector(across, slack);
    const over = rim.clone().multiplyScalar(1.22).setY(-0.012);
    tail.geometry.dispose();
    tail.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([knot, mid, rim, over], false, "centripetal"), 40, 0.00042, 6);
  }

  // ---------------------------------------------------------------- ลูกศรแรงดึงผิว
  const pulls = [...Array(12)].map(() => ({ out: bench.arrow("#ff3d9a", 0.0105, 0.0005), in: bench.arrow("#ffd21f", 0.0105, 0.0005) }));
  pulls.forEach((p) => lift.add(p.out, p.in));
  let arrows = false;
  function aim() {
    const show = arrows && (stage === "thread" || stage === "round");
    const s = Math.sign(area());
    pulls.forEach((p, k) => {
      const i = k * (N / 12) + 3;
      const a = world(node[(i + N - 2) % N]);
      const b = world(node[(i + 2) % N]);
      const dir = new THREE.Vector3((b.z - a.z) * s, 0, -(b.x - a.x) * s);
      p.out.visible = show;
      p.in.visible = show && stage === "thread";
      for (const [g, d] of [[p.out, dir], [p.in, dir.clone().negate()]] as const) {
        g.position.copy(world(node[i])).setY(0.0012);
        g.aim(d);
      }
    });
  }

  const pin = bench.put("Pin", [0, 0.2, 0], lift);
  pin.visible = false;
  pin.rotation.set(0.35, 0, -0.3);

  // ---------------------------------------------------------------- ลำดับเหตุการณ์
  let stage: FilmStage = "empty";
  let act: { kind: "dip" | "poke" | "settle" | "fall"; t: number; x?: number; y?: number; into?: "round" | "burst" } | null = null;
  let from: THREE.Vector3[] = [];
  function become(s: FilmStage) {
    stage = s;
    reshape(s === "film" ? "whole" : s === "thread" ? "both" : s === "round" ? "outer" : "none");
    aim();
    on.stage(s);
  }
  become("empty");

  bench.onFrame((dt) => {
    if (!act) return false;
    act.t += dt;
    const t = act.t;
    if (act.kind === "dip") {
      const T = 2.4;
      const u = Math.min(t / T, 1);
      lift.position.y = POSE.up - (POSE.up - POSE.dip) * Math.sin(Math.PI * u) ** 1.2;
      if (u >= 0.5 && stage !== "film") {
        drawFilm(Math.random() * 6);
        become("film");
      }
      if (u >= 1) {
        lift.position.y = POSE.up;
        act = null;
      }
    } else if (act.kind === "poke") {
      const T = 0.45;
      pin.visible = true;
      pin.position.set(act.x!, 0.075 * Math.max(0, 1 - t / T) - 0.002, act.y!);
      if (t >= T) {
        const next = act.into!;
        become(next);
        from = node.map((p) => p.clone());
        act = { kind: next === "round" ? "settle" : "fall", t: 0, x: act.x, y: act.y };
      }
    } else {
      pin.position.y = Math.min(0.09, t * 0.2);
      if (t > 0.5) pin.visible = false;
      if (act.kind === "settle") {
        const n = Math.min(4, Math.max(1, Math.round(dt / 0.008)));
        for (let i = 0; i < n; i++) pull(0.008);
        reshape("outer");
      } else {
        // ไม่มีฟิล์มพยุงแล้ว ห่วงด้ายห้อยลงจากลวด
        const u = Math.min(1, t / 0.45) ** 2;
        node.forEach((p, i) => {
          const along = (i <= N / 2 ? i : N - i) * step;
          const side = (i <= N / 2 ? 1 : -1) * 0.004 * Math.sin((Math.PI * along) / (LOOP / 2));
          p.lerpVectors(from[i], new THREE.Vector3(RIM.x * 1.03 + side, RIM.y * 1.03, -TAIL * 0.9 - along * 0.97), u);
        });
        reshape("none");
      }
      aim();
      if (t > 2.2) {
        pin.visible = false;
        act = null;
      }
    }
    return true;
  });

  bench.start();
  const free = () => act === null;
  return {
    dip() {
      if (!free()) return;
      act = { kind: "dip", t: 0 };
      if (stage !== "empty") become("empty");
      bench.invalidate();
    },
    lay() {
      if (!free() || (stage !== "film" && stage !== "thread")) return;
      layLoop();
      become("thread");
      bench.invalidate();
    },
    poke(where: "in" | "out") {
      if (!free() || stage !== "thread") return;
      let x = 0;
      let y = 0;
      if (where === "in") {
        const A = area();
        node.forEach((p, i) => {
          const q = node[(i + 1) % N];
          const c = (p.x * q.y - q.x * p.y) / (6 * A);
          x += (p.x + q.x) * c;
          y += (p.y + q.y) * c;
        });
      } else {
        x = R * 0.8;
        y = R * 0.35;
      }
      act = { kind: "poke", t: 0, x, y, into: where === "in" ? "round" : "burst" };
      bench.invalidate();
    },
    setArrows(v: boolean) {
      arrows = v;
      aim();
      bench.invalidate();
    },
    setView: (v: FilmView) => bench.fly(v),
    dispose: bench.dispose,
  };
}
