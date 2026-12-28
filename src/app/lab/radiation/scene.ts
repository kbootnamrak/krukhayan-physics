import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ABSORBERS, ALPHA_RANGE, COUNT_SECONDS, RAYS, SOURCES, betaEnergy, countRate, path, poisson, transmission, type AbsorberId, type Ray, type SourceId } from "@/lib/radiation";
import { createBench } from "../_shared/bench";
import { decal, glassMaterial, solid } from "../_shared/glass";

/**
 * มุม bench: ต้นกำเนิดในภาชนะตะกั่ว แผ่นกั้น และหัววัดไกเกอร์บนรางมีสเกล
 * มุม field: กล่องสุญญากาศระหว่างขั้วแม่เหล็ก รังสีพุ่งขึ้นไปชนฟิล์มด้านบน (รูป 20.7)
 * จุดสีที่วิ่งคือแบบจำลอง ของจริงมองไม่เห็น · สาร X ไม่แสดงจุดสีเพราะเป็นคำตอบ
 */
export type RadView = "bench" | "field";
export type RadState = { view: RadView; source: SourceId; absorber: AbsorberId; distance: number; field: number; into: boolean; rays: boolean; roomLight: boolean };
export type RadEvents = { onCount: (n: number, left: number, done: boolean) => void; onClick: () => void };

/** สีตามรูป 20.7–20.8 ในหนังสือ */
export const RAY_COLOR: Record<Ray, string> = { alpha: "#ff5a3c", beta: "#4be07a", gamma: "#d977ff" };

const X0 = -0.17; // ตำแหน่งของต้นกำเนิด
const AXIS = 0.085; // ความสูงของแนวรังสี
const HURRY = 4; // เร่งเวลานับ
const MAX = 260;
const L = 0.12; // ระยะจากช่องตะกั่วถึงฟิล์ม
const HALF = 0.075;
const BASE = 0.075;

export async function createRadiationScene(canvas: HTMLCanvasElement, initial: RadState, events: RadEvents) {
  const stage = await createBench(
    canvas,
    {
      bench: { pos: [0.06, 0.3, 0.52], look: [-0.005, 0.07, -0.02], hfov: 46, max: 1.2 },
      field: { pos: [0.05, 0.19, 0.52], look: [0, 0.128, 0], hfov: 36, max: 1.2 },
    },
    initial.view,
    { model: null, glow: true }
  );
  const { scene } = stage;
  const bench = new THREE.Group();
  const field = new THREE.Group();
  scene.add(bench, field);

  const steel = solid("#b9c0c9", 0.28, 0.9);
  const lead = solid("#7c838d", 0.6, 0.35);
  const black = solid("#1b1e24", 0.45, 0.1);
  const paint = solid("#e3ddcd", 0.45);
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, [x, y, z]: [number, number, number], lie = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (lie) m.rotation.z = -Math.PI / 2;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, r = 0.003) => new RoundedBoxGeometry(w, h, d, 3, r);
  const rod = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 40);

  // ---------------------------------------------------------------- รางและสเกล (0 cm ตรงกับต้นกำเนิด)
  add(bench, box(0.56, 0.018, 0.05), solid("#8f98a4", 0.35, 0.85), [0.045, 0.009, 0]);
  const scale = decal(0.33, 0.016, 5200, (c, W, H) => {
    c.fillStyle = "#f4f1e6";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#15181d";
    c.font = `600 ${H * 0.44}px sans-serif`;
    c.textAlign = "center";
    for (let mm = 0; mm <= 310; mm += 1) {
      const x = ((mm + 10) / 330) * W;
      const big = mm % 10 === 0;
      c.fillRect(x - 1.5, 0, big ? 4 : 2, H * (big ? 0.42 : mm % 5 === 0 ? 0.32 : 0.2));
      if (mm % 50 === 0) c.fillText(String(mm / 10), x, H * 0.92);
    }
  });
  scale.position.set(X0 - 0.01 + 0.165, 0.0095, 0.0256);
  bench.add(scale);

  // ---------------------------------------------------------------- ต้นกำเนิดในภาชนะตะกั่ว
  const pot = (parent: THREE.Object3D) => {
    const g = new THREE.Group();
    const wall = [[0.004, 0], [0.004, 0.034], [0.03, 0.034], [0.032, 0.032], [0.032, -0.028], [0.03, -0.03], [0, -0.03], [0, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y));
    const m = new THREE.Mesh(new THREE.LatheGeometry(wall, 56), lead);
    m.castShadow = m.receiveShadow = true;
    const pellet = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.003, 24), solid("#d8b45a", 0.3, 0.8));
    pellet.position.y = 0.0315;
    g.add(m, pellet);
    parent.add(g);
    return { g, pellet };
  };
  const tag = (w: number, h: number) => decal(w, h, 9000, () => {});
  const writeTag = (t: ReturnType<typeof tag>, id: SourceId) =>
    t.paint((c, W, H) => {
      c.fillStyle = id === "none" ? "#c9ccd1" : "#f5c518";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#15181d";
      c.font = `700 ${H * 0.62}px sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(SOURCES[id].name || "ว่าง", W / 2, H * 0.54);
    });
  const benchPot = pot(bench);
  benchPot.g.rotation.z = -Math.PI / 2;
  benchPot.g.position.set(X0 - 0.033, AXIS, 0);
  add(bench, box(0.05, AXIS - 0.046, 0.05), black, [X0 - 0.033, (AXIS - 0.046) / 2 + 0.017, 0]);
  const benchTag = tag(0.05, 0.016);
  benchTag.position.set(X0 - 0.033, 0.036, 0.0255);
  bench.add(benchTag);

  // ---------------------------------------------------------------- แผ่นกั้นในตัวจับ
  const HOLD = 0.004; // ผิวแผ่นกั้นด้านใกล้ต้นกำเนิด
  const sheets = {
    paper: add(bench, new THREE.BoxGeometry(0.0006, 0.07, 0.07), solid("#fbf8ef", 0.95), [0, AXIS, 0]),
    aluminium: add(bench, box(0.005, 0.07, 0.07, 0.0008), solid("#cfd6dd", 0.32, 0.92), [0, AXIS, 0]),
    lead: add(bench, box(0.02, 0.07, 0.07, 0.0015), lead, [0, AXIS, 0]),
  };
  const holder = new THREE.Group();
  add(holder, box(0.024, 0.032, 0.05, 0.002), black, [0, 0.034, 0]);
  bench.add(holder);

  // ---------------------------------------------------------------- หัววัดไกเกอร์บนตัวเลื่อน (จุดกำเนิดที่หน้าต่างไมกา)
  const probe = new THREE.Group();
  bench.add(probe);
  add(probe, rod(0.0145, 0.1), steel, [0.052, AXIS, 0], true);
  add(probe, rod(0.0165, 0.012), black, [0.006, AXIS, 0], true);
  add(probe, rod(0.0115, 0.0008), solid("#c79a5b", 0.25, 0.3), [-0.0002, AXIS, 0], true);
  add(probe, rod(0.0155, 0.02), black, [0.104, AXIS, 0], true);
  for (const x of [0.028, 0.078]) add(probe, box(0.01, 0.05, 0.036), black, [x, 0.05, 0]);
  add(probe, box(0.08, 0.012, 0.056), black, [0.053, 0.024, 0]);
  const pointer = add(probe, new THREE.BoxGeometry(0.0012, 0.02, 0.002), new THREE.MeshBasicMaterial({ color: "#ff3b30" }), [0, 0.02, 0.0275]);
  pointer.castShadow = false;
  const arm = add(probe, new THREE.BoxGeometry(0.016, 0.003, 0.002), black, [0.008, 0.026, 0.0275]);
  arm.castShadow = false;

  // ---------------------------------------------------------------- เครื่องนับ
  const BOX = [0.13, 0.055, -0.23] as const;
  add(bench, box(0.2, 0.1, 0.12, 0.006), paint, [...BOX]);
  add(bench, box(0.188, 0.088, 0.004, 0.002), solid("#2a3038", 0.5), [BOX[0], BOX[1], BOX[2] + 0.0595]);
  const screen = decal(0.12, 0.04, 5000, () => {});
  screen.material.dispose();
  const lit = new THREE.MeshBasicMaterial({ map: screen.map, toneMapped: false });
  (screen as THREE.Mesh).material = lit;
  screen.position.set(BOX[0] - 0.02, BOX[1] + 0.014, BOX[2] + 0.0622);
  bench.add(screen);
  const plate = decal(0.18, 0.016, 5000, (c, W, H) => {
    c.fillStyle = "#2a3038";
    c.fillRect(0, 0, W, H);
    c.fillStyle = "#e8e4d6";
    c.font = `600 ${H * 0.5}px sans-serif`;
    c.textBaseline = "middle";
    c.fillText("GEIGER–MÜLLER COUNTER", H * 0.4, H / 2);
  });
  plate.position.set(BOX[0], BOX[1] - 0.03, BOX[2] + 0.0622);
  bench.add(plate);
  const lampMat = new THREE.MeshBasicMaterial({ color: "#3a0d0a" });
  const lamp = add(bench, new THREE.SphereGeometry(0.0055, 20, 14), lampMat, [BOX[0] + 0.066, BOX[1] + 0.014, BOX[2] + 0.063]);
  lamp.castShadow = false;
  const drawScreen = (n: number, left: number) =>
    screen.paint((c, W, H) => {
      c.fillStyle = "#0b0405";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#ff4a3d";
      c.font = `700 ${H * 0.68}px ui-monospace, Consolas, monospace`;
      c.textBaseline = "middle";
      c.textAlign = "right";
      c.fillText(String(n).padStart(4, "0"), W * 0.58, H * 0.53);
      c.font = `600 ${H * 0.3}px ui-monospace, Consolas, monospace`;
      c.fillText(`${left.toFixed(1)} s`, W * 0.97, H * 0.68);
    });

  let cable: THREE.Mesh | null = null;
  function wire(x: number) {
    if (cable) {
      cable.removeFromParent();
      cable.geometry.dispose();
    }
    const pts = [[x + 0.114, AXIS, 0], [x + 0.14, AXIS - 0.012, -0.004], [x + 0.155, 0.02, -0.03], [Math.max(x + 0.15, 0.27), 0.004, -0.12], [0.265, 0.012, -0.2], [0.23, 0.04, -0.23]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
    cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), 70, 0.0024, 10), black);
    cable.castShadow = true;
    bench.add(cable);
  }

  // ---------------------------------------------------------------- กล่องสนามแม่เหล็กและฟิล์ม
  const TOP = BASE + L;
  add(field, box(0.24, 0.012, 0.11), black, [0, 0.006, 0]);
  const fieldPot = pot(field);
  fieldPot.g.position.set(0, 0.029, 0);
  const fieldTag = tag(0.036, 0.013);
  fieldTag.position.set(0, 0.03, 0.0335);
  field.add(fieldTag);
  for (const side of [-1, 1]) add(field, box(0.071, 0.012, 0.05, 0.0015), lead, [side * 0.0385, BASE - 0.006, 0]);
  // ขั้วแม่เหล็กด้านหลัง วาดทิศสนามแบบในหนังสือ
  add(field, box(0.19, 0.15, 0.03, 0.004), solid("#8e2f2a", 0.5, 0.2), [0, BASE + L / 2 + 0.002, -0.052]);
  for (const side of [-1, 1]) add(field, box(0.016, 0.21, 0.03, 0.003), solid("#59616c", 0.45, 0.6), [side * 0.105, 0.11, -0.052]);
  const map = decal(2 * HALF + 0.02, L, 7000, () => {});
  map.position.set(0, BASE + L / 2, -0.0365);
  field.add(map);
  const drawField = (b: number, into: boolean) =>
    map.paint((c, W, H) => {
      c.fillStyle = "#20262f";
      c.fillRect(0, 0, W, H);
      if (!b) return;
      const size = b < 0.02 ? 0.55 : b < 0.1 ? 0.7 : b < 0.8 ? 0.85 : 1;
      const step = W / 9;
      c.strokeStyle = c.fillStyle = "#8fb6e8";
      c.lineWidth = 5;
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 6; j++) {
          const x = step * (i + 0.5);
          const y = (H / 6) * (j + 0.5);
          const r = 15 * size;
          c.beginPath();
          if (into) {
            c.moveTo(x - r, y - r);
            c.lineTo(x + r, y + r);
            c.moveTo(x + r, y - r);
            c.lineTo(x - r, y + r);
            c.stroke();
          } else {
            c.arc(x, y, r * 0.55, 0, 7);
            c.fill();
          }
        }
    });
  // กล่องแก้วสุญญากาศ
  const glass = glassMaterial();
  const chamber = add(field, new THREE.BoxGeometry(2 * HALF + 0.024, L + 0.004, 0.06), glass, [0, BASE + L / 2, 0]);
  chamber.castShadow = false;
  chamber.renderOrder = 5;
  // ฟิล์มหันหน้าออกให้เห็นรอยดำ
  add(field, box(2 * HALF + 0.03, 0.03, 0.05, 0.002), black, [0, TOP + 0.017, 0]);
  const film = decal(2 * HALF, 0.022, 7000, () => {});
  film.position.set(0, TOP + 0.017, 0.0256);
  field.add(film);
  const cleanFilm = () =>
    film.paint((c, W, H) => {
      c.fillStyle = "#dfe3da";
      c.fillRect(0, 0, W, H);
      c.fillStyle = "#8a9087";
      for (let i = 1; i < 15; i++) c.fillRect((W * i) / 15 - 1, H * 0.9, 2, H * 0.1);
    });
  cleanFilm();
  function expose(x: number) {
    const image = film.map.image as HTMLCanvasElement;
    const c = image.getContext("2d")!;
    const px = ((x + HALF) / (2 * HALF)) * image.width;
    const py = image.height * (0.45 + (Math.random() + Math.random() - 1) * 0.28);
    const r = 5 + Math.random() * 4;
    const g = c.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, "rgba(20,22,26,0.55)");
    g.addColorStop(1, "rgba(20,22,26,0)");
    c.fillStyle = g;
    c.fillRect(px - r, py - r, r * 2, r * 2);
    film.map.needsUpdate = true;
  }

  // ---------------------------------------------------------------- จุดรังสี (แบบจำลอง)
  type Dot = { s: number; end: number; ray: Ray; energy: number; a: number; b: number; hit: number | null };
  const geo: Record<Ray, THREE.BufferGeometry> = { alpha: new THREE.SphereGeometry(0.0021, 12, 10), beta: new THREE.SphereGeometry(0.0013, 10, 8), gamma: wave() };
  const clouds = RAYS.map((ray) => {
    const m = new THREE.InstancedMesh(geo[ray], new THREE.MeshBasicMaterial({ color: new THREE.Color(RAY_COLOR[ray]).multiplyScalar(1.5) }), MAX);
    m.frustumCulled = false;
    m.renderOrder = 6;
    scene.add(m);
    return { ray, mesh: m, dots: [] as Dot[], due: 0 };
  });
  const guides = new THREE.Group();
  field.add(guides);

  const SPEED: Record<Ray, number> = { alpha: 0.1, beta: 0.2, gamma: 0.3 };
  const mtx = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const at = new THREE.Vector3();
  const way = new THREE.Vector3();
  const right = new THREE.Vector3(1, 0, 0);
  let state: RadState | null = null;

  /** ระยะที่รังสีหนึ่งตัวไปถึงบนราง (เมตร) */
  function reach(ray: Ray, s: RadState, a: number, b: number): number {
    const near = HOLD;
    const through = s.absorber === "none" || Math.random() < transmission(ray, s.source, s.absorber, 0) / transmission(ray, s.source, "none", 0);
    if (!through) return near + (ray === "alpha" ? 0 : Math.random() * (ABSORBERS[s.absorber].thick / 100) * 0.9);
    const d = s.distance / 100;
    const inWindow = Math.hypot(a, b) * d < 0.0115;
    const free = ray === "alpha" ? (ALPHA_RANGE + (Math.random() - 0.5) * 0.5) / 100 : 0.36;
    return inWindow ? Math.min(free, d) : free;
  }

  function spawn(ray: Ray, s: RadState): Dot {
    const src = SOURCES[s.source];
    const energy = ray === "alpha" ? (src.alpha ?? 5) : ray === "beta" ? betaEnergy(src.beta ?? 1) : 1;
    if (s.view === "bench") {
      const t = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.3;
      const a = Math.sin(t) * r;
      const b = Math.cos(t) * r;
      return { s: 0, end: reach(ray, s, a, b), ray, energy, a, b, hit: null };
    }
    // หาจุดจบ: ชนฟิล์ม ชนผนัง หรือวนกลับลงตะกั่ว
    const a = (Math.random() - 0.5) * 0.03;
    let end = 0;
    let hit: number | null = null;
    for (; end < 0.5; end += 0.001) {
      const [x, y] = path(ray, energy, s.field, s.into, end);
      if (y >= L) {
        hit = x + a * L;
        break;
      }
      if (Math.abs(x) > HALF || (end > 0.002 && y < 0)) break;
    }
    if (hit !== null && Math.abs(hit) > HALF) hit = null;
    return { s: 0, end, ray, energy, a, b: (Math.random() - 0.5) * 0.05, hit };
  }

  function moveRays(dt: number, s: RadState) {
    const emits = SOURCES[s.source].rate;
    const hidden = s.source === "x"; // ไม่เฉลยชนิดรังสีของสารปริศนา แต่ฟิล์มยังมีรอย
    let busy = false;
    for (const c of clouds) {
      const active = emits[c.ray] !== undefined && (s.rays || s.view === "field");
      if (active) {
        busy = true;
        c.due += dt * (s.view === "bench" ? 75 : 45);
        for (; c.due >= 1; c.due--) if (c.dots.length < MAX) c.dots.push(spawn(c.ray, s));
      }
      c.dots = active ? c.dots.filter((d) => {
        d.s += SPEED[c.ray] * dt;
        if (d.s < d.end) return true;
        if (d.hit !== null) expose(d.hit);
        return false;
      }) : [];
      c.dots.forEach((d, i) => {
        if (s.view === "bench") {
          at.set(X0 + d.s, AXIS + d.s * d.a, d.s * d.b);
          way.set(1, d.a, d.b).normalize();
        } else {
          const [x, y] = path(d.ray, d.energy, s.field, s.into, d.s);
          at.set(x + d.a * y, BASE + y, d.b * y);
          way.set(0, 1, 0);
        }
        mtx.compose(at, c.ray === "gamma" ? turn.setFromUnitVectors(right, way) : turn.identity(), one);
        c.mesh.setMatrixAt(i, mtx);
      });
      c.mesh.count = c.dots.length;
      c.mesh.visible = s.rays && !hidden;
      c.mesh.instanceMatrix.needsUpdate = true;
    }
    return busy;
  }

  /** เส้นจางแสดงแนวเฉลี่ยของรังสีแต่ละชนิดในสนาม */
  function drawGuides(s: RadState) {
    for (const g of [...guides.children]) stage.remove(g);
    if (s.view !== "field" || !s.rays || s.source === "x") return;
    const src = SOURCES[s.source];
    for (const ray of RAYS) {
      if (src.rate[ray] === undefined) continue;
      const energy = ray === "alpha" ? (src.alpha ?? 5) : ray === "beta" ? (src.beta ?? 1) * 0.49 : 1;
      const pts: THREE.Vector3[] = [];
      for (let t = 0; t < 0.5; t += 0.0015) {
        const [x, y] = path(ray, energy, s.field, s.into, t);
        if (y > L || Math.abs(x) > HALF || (t > 0.002 && y < 0)) break;
        pts.push(new THREE.Vector3(x, BASE + y, 0));
      }
      if (pts.length < 3) continue;
      const m = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.0009, 8),
        new THREE.MeshBasicMaterial({ color: RAY_COLOR[ray], transparent: true, opacity: 0.4, depthWrite: false })
      );
      m.renderOrder = 6;
      guides.add(m);
    }
  }

  // ---------------------------------------------------------------- การนับ
  let run: { left: number; n: number } | null = null;
  let flash = 0;
  let told = 0;
  function count(dt: number, s: RadState) {
    if (flash > 0) {
      flash -= dt;
      if (flash <= 0) lampMat.color.set("#3a0d0a");
    }
    if (!run) return flash > 0;
    const step = Math.min(dt * HURRY, run.left);
    const got = poisson(countRate(s.source, s.absorber, s.distance) * step);
    run.n += got;
    run.left -= step;
    if (got > 0) {
      flash = 0.05;
      lampMat.color.set("#ff3a24").multiplyScalar(2);
      events.onClick();
    }
    const done = run.left <= 1e-6;
    told += dt;
    if (done || told > 0.08) {
      told = 0;
      drawScreen(run.n, done ? 0 : run.left);
      events.onCount(run.n, run.left, done);
    }
    if (done) run = null;
    return true;
  }

  function apply(next: RadState) {
    const prev = state;
    const s = (state = { ...next });
    const moved = !prev || prev.source !== s.source || prev.absorber !== s.absorber || prev.distance !== s.distance || prev.view !== s.view;
    if (moved && run) run = null;
    if (moved) drawScreen(0, COUNT_SECONDS);
    if (moved || prev.field !== s.field || prev.into !== s.into) clouds.forEach((c) => (c.dots = []));
    bench.visible = s.view === "bench";
    field.visible = s.view === "field";
    stage.setRoomLight(s.roomLight);
    if (!prev || prev.source !== s.source) {
      writeTag(benchTag, s.source);
      writeTag(fieldTag, s.source);
      benchPot.pellet.visible = fieldPot.pellet.visible = s.source !== "none";
    }
    if (!prev || prev.distance !== s.distance) {
      probe.position.x = X0 + s.distance / 100;
      wire(probe.position.x);
    }
    for (const id of ["paper", "aluminium", "lead"] as const) {
      const half = Math.max(ABSORBERS[id].thick / 200, 0.0003);
      sheets[id].visible = s.absorber === id;
      sheets[id].position.x = X0 + HOLD + half;
      if (s.absorber === id) holder.position.x = X0 + HOLD + half;
    }
    holder.visible = s.absorber !== "none";
    if (!prev || prev.field !== s.field || prev.into !== s.into) drawField(s.field, s.into);
    drawGuides(s);
    if (prev && prev.view !== s.view) stage.fly(s.view);
    stage.invalidate();
  }

  stage.onFrame((dt) => {
    if (!state) return false;
    const a = moveRays(dt, state);
    const b = count(dt, state);
    return a || b;
  });
  apply(initial);
  stage.start();

  return {
    set: apply,
    recenter: () => stage.fly(),
    count() {
      run = { left: COUNT_SECONDS, n: 0 };
      told = 0;
      stage.invalidate();
    },
    newFilm() {
      cleanFilm();
      stage.invalidate();
    },
    dispose: () => stage.dispose(),
  };
}

/** ขบวนคลื่นสั้น ๆ แทนโฟตอนแกมมา */
function wave() {
  const pts = Array.from({ length: 41 }, (_, i) => {
    const x = (i / 40 - 0.5) * 0.013;
    return new THREE.Vector3(x, 0.0016 * Math.cos((x / 0.013) * Math.PI) * Math.sin((x / 0.0032) * Math.PI * 2), 0);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.00042, 5);
}
