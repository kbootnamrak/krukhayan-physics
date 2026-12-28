import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { poisson } from "@/lib/radiation";
import { B_MAX, FOILS, deflection, perMinute, track, type FoilId } from "@/lib/rutherford";
import { createBench } from "../_shared/bench";
import { createCounter } from "../_shared/counter";
import { decal, glassMaterial, solid } from "../_shared/glass";

/**
 * มุม bench: ต้นกำเนิดแอลฟา แผ่นโลหะบาง และหัววัดที่หมุนรอบแผ่นได้
 * มุม atom: ขยายรอบนิวเคลียส 1 fm = 1 mm (นิวเคลียสและแนวการเบนตามสัดส่วนจริง)
 */
export type RuthView = "bench" | "atom";
export type Model = "nucleus" | "thomson";
export type RuthState = { view: RuthView; foil: FoilId; angle: number; model: Model; energy: number; b: number; beam: boolean };
export type RuthEvents = { onCount: (n: number, left: number, done: boolean) => void; onShot: (b: number, angle: number) => void };

const S = 0.001; // เมตรต่อ fm
const HALF = 210;
const MAX = 220;
const AXIS = 0.05;
const RUN = 3; // วินาทีจริงแทน 1 นาที

export async function createRutherfordScene(canvas: HTMLCanvasElement, initial: RuthState, events: RuthEvents) {
  const stage = await createBench(
    canvas,
    {
      bench: { pos: [0.2, 0.4, 0.38], look: [0, 0.02, -0.06], hfov: 50, max: 1.2 },
      atom: { pos: [0, 0.1, 0.52], look: [0, 0, 0], hfov: 56, max: 1 },
    },
    initial.view,
    { model: null, glow: true }
  );
  const { scene } = stage;
  const bench = new THREE.Group();
  const atom = new THREE.Group();
  scene.add(bench, atom);

  const lead = solid("#7c838d", 0.6, 0.35);
  const black = solid("#1b1e24", 0.45, 0.1);
  const steel = solid("#b9c0c9", 0.28, 0.9);
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, r = 0.002) => new RoundedBoxGeometry(w, h, d, 3, r);
  const lying = (r: number, l: number) => new THREE.CylinderGeometry(r, r, l, 36).rotateZ(Math.PI / 2);

  // ---------------------------------------------------------------- ห้องสุญญากาศและจานองศา
  add(bench, new THREE.CylinderGeometry(0.165, 0.17, 0.014, 96), black, 0, 0.007, 0);
  const dial = decal(0.31, 0.31, 3300, (c, W) => {
    const R = W / 2;
    c.fillStyle = "#e9e6da";
    c.beginPath();
    c.arc(R, R, R, 0, 7);
    c.fill();
    c.fillStyle = c.strokeStyle = "#15181d";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `600 ${W * 0.036}px sans-serif`;
    for (let a = -180; a < 180; a += 5) {
      const t = (a * Math.PI) / 180;
      const big = a % 30 === 0;
      const r0 = R * (big ? 0.9 : a % 15 === 0 ? 0.93 : 0.96);
      c.lineWidth = big ? 4 : 2;
      c.beginPath();
      c.moveTo(R + Math.cos(t) * r0, R + Math.sin(t) * r0);
      c.lineTo(R + Math.cos(t) * R * 0.99, R + Math.sin(t) * R * 0.99);
      c.stroke();
      if (big && a !== -180) c.fillText(`${Math.abs(a)}°`, R + Math.cos(t) * R * 0.83, R + Math.sin(t) * R * 0.83);
    }
  }, true);
  dial.rotation.x = -Math.PI / 2;
  dial.position.y = 0.0146;
  dial.renderOrder = 0;
  dial.receiveShadow = true;
  bench.add(dial);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, 0.08, 96, 1, true), glassMaterial());
  wall.position.y = 0.054;
  wall.renderOrder = 7;
  bench.add(wall);

  // ต้นกำเนิดในกล่องตะกั่ว ปลายท่อเล็กบังคับให้เป็นลำแคบ
  add(bench, box(0.05, 0.05, 0.045), lead, -0.122, AXIS - 0.005, 0);
  add(bench, lying(0.0065, 0.03), lead, -0.083, AXIS, 0);
  add(bench, box(0.03, 0.01, 0.03), black, -0.122, 0.019, 0);

  // แผ่นโลหะบางในกรอบ
  const metal = new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.95, side: THREE.DoubleSide });
  add(bench, new THREE.CylinderGeometry(0.0125, 0.0125, 0.0004, 40).rotateZ(Math.PI / 2), metal, 0, AXIS, 0);
  const rim = add(bench, new THREE.TorusGeometry(0.014, 0.002, 12, 48), black, 0, AXIS, 0);
  rim.rotation.y = Math.PI / 2;
  add(bench, new THREE.CylinderGeometry(0.002, 0.003, 0.022, 16), black, 0, 0.025, 0);

  // หัววัดบนแขนหมุน
  const arm = new THREE.Group();
  bench.add(arm);
  add(arm, box(0.12, 0.005, 0.01), steel, 0.062, 0.018, 0);
  add(arm, box(0.018, 0.022, 0.014), black, 0.098, 0.029, 0);
  add(arm, lying(0.011, 0.036), steel, 0.096, AXIS, 0);
  add(arm, lying(0.0122, 0.006), black, 0.079, AXIS, 0);
  add(arm, lying(0.0085, 0.001), solid("#c79a5b", 0.25, 0.3), 0.0757, AXIS, 0);
  add(arm, new THREE.BoxGeometry(0.03, 0.001, 0.0016), new THREE.MeshBasicMaterial({ color: "#ff3b30" }), 0.135, 0.0205, 0);

  const counter = createCounter("ALPHA COUNTER", 8);
  counter.group.position.set(0.03, 0.05, -0.27);
  bench.add(counter.group);
  const showCount = (n: number, left: number) => counter.show(n, `${Math.ceil(left * 60)} s`);

  // ---------------------------------------------------------------- มุมขยายรอบนิวเคลียส
  const nucleus = new THREE.Group();
  atom.add(nucleus);
  const red = solid("#ff6a4d", 0.45);
  const grey = solid("#8fa3c4", 0.45);
  const ball = new THREE.SphereGeometry(1, 20, 14);
  function buildNucleus(foil: FoilId) {
    nucleus.clear(); // ใช้รูปทรงและวัสดุร่วมกันทุกครั้ง จึงไม่ต้องทำลาย
    const R = FOILS[foil].radius * S;
    const r = 0.00135;
    // แกนทึบหนึ่งลูก หุ้มด้วยนิวคลีออนเรียงแบบเกลียวเต็มผิว
    const core = new THREE.Mesh(ball, grey);
    core.scale.setScalar(R - r);
    nucleus.add(core);
    const count = Math.round(3.4 * ((R - r) / r) ** 2);
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const t = i * 2.399963;
      const q = Math.sqrt(1 - y * y);
      const m = new THREE.Mesh(ball, (i * 0.754878) % 1 < 0.4 ? red : grey);
      m.scale.setScalar(r);
      m.position.set(Math.cos(t) * q, y, Math.sin(t) * q).multiplyScalar(R - r);
      nucleus.add(m);
    }
  }
  const aim = add(atom, new THREE.CylinderGeometry(0.0004, 0.0004, HALF * 2 * S, 8).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#7d8cab", transparent: true, opacity: 0.5 }), 0, 0, 0);
  aim.castShadow = false;
  const tracks = new THREE.Group();
  atom.add(tracks);

  // ---------------------------------------------------------------- อนุภาคแอลฟา
  type Dot = { path: THREE.Vector3[]; at: number; shot: number | null };
  let dots: Dot[] = [];
  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ff7a4a").multiplyScalar(1.6) }), MAX);
  cloud.frustumCulled = false;
  scene.add(cloud);
  const mtx = new THREE.Matrix4();
  const spin = new THREE.Vector3(1, 0, 0);

  let state: RuthState | null = null;
  let run: { left: number; n: number } | null = null;
  let due = 0;
  let flash = 0;
  let told = 0;

  const angleOf = (s: RuthState, b: number) => (s.model === "nucleus" ? deflection(s.foil, s.energy, Math.abs(b)) : 0);
  /** แนวในระนาบเดียว แล้วหมุนรอบแกนลำด้วยมุม phi */
  function course(s: RuthState, b: number, phi: number): THREE.Vector3[] {
    const flat = s.model === "nucleus" ? track(s.foil, s.energy, Math.max(Math.abs(b), 0.01), HALF) : ([[-HALF, Math.abs(b)], [HALF, Math.abs(b)]] as [number, number][]);
    return flat.map(([x, y]) => new THREE.Vector3(x * S, y * S * Math.sign(b || 1), 0).applyAxisAngle(spin, phi));
  }
  function benchCourse(): THREE.Vector3[] {
    // ส่วนใหญ่ผ่านตรง บางตัวเบน (สุ่มให้เห็นตัวที่เบนบ่อยกว่าของจริง)
    const bent = Math.random() < 0.12;
    const t = bent ? 2 * Math.atan(Math.tan(0.13) / Math.sqrt(Math.random())) : (Math.random() - 0.5) * 0.05;
    const dir = new THREE.Vector3(Math.cos(t), 0, Math.sin(t) * (bent && Math.random() < 0.5 ? -1 : 1));
    const mid = new THREE.Vector3(0, AXIS + (Math.random() - 0.5) * 0.006, (Math.random() - 0.5) * 0.006);
    return [new THREE.Vector3(-0.068, mid.y, mid.z), mid, mid.clone().addScaledVector(dir, 0.155)];
  }

  function along(path: THREE.Vector3[], s: number): THREE.Vector3 | null {
    for (let i = 1; i < path.length; i++) {
      const l = path[i].distanceTo(path[i - 1]);
      if (s <= l) return path[i - 1].clone().lerp(path[i], l ? s / l : 0);
      s -= l;
    }
    return null;
  }

  function leave(path: THREE.Vector3[], angle: number) {
    while (tracks.children.length > 7) stage.remove(tracks.children[0]);
    const m = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), Math.min(300, path.length * 2), 0.0007, 8),
      new THREE.MeshBasicMaterial({ color: angle > 90 ? "#ff5fc4" : "#4fd8ff" })
    );
    tracks.add(m);
  }

  function step(dt: number, s: RuthState) {
    const atomView = s.view === "atom";
    if (!atomView || s.beam) {
      due += dt * (atomView ? 26 : 60);
      for (; due >= 1; due--) {
        if (dots.length >= MAX) continue;
        const path = atomView ? course(s, Math.sqrt(Math.random()) * B_MAX, Math.random() * Math.PI * 2) : benchCourse();
        dots.push({ path, at: 0, shot: null });
      }
    }
    let i = 0;
    dots = dots.filter((d) => {
      d.at += dt * (atomView ? 0.26 : 0.32);
      const p = along(d.path, d.at);
      if (!p) {
        if (d.shot !== null) {
          leave(d.path, angleOf(s, d.shot));
          events.onShot(d.shot, angleOf(s, d.shot));
        }
        return false;
      }
      const r = atomView ? 0.0028 : 0.0011;
      cloud.setMatrixAt(i++, mtx.makeScale(r, r, r).setPosition(p));
      return true;
    });
    cloud.count = i;
    cloud.instanceMatrix.needsUpdate = true;

    if (flash > 0 && (flash -= dt) <= 0) counter.lamp(false);
    if (run) {
      const part = Math.min(dt / RUN, run.left);
      const got = poisson(perMinute(s.foil, s.angle) * part);
      run.n += got;
      run.left -= part;
      if (got) {
        flash = 0.07;
        counter.lamp(true);
      }
      const done = run.left <= 1e-9;
      told += dt;
      if (done || told > 0.08) {
        told = 0;
        showCount(run.n, done ? 0 : run.left);
        events.onCount(run.n, run.left, done);
      }
      if (done) run = null;
    }
    return !atomView || s.beam || dots.length > 0;
  }

  function clearTracks() {
    for (const t of [...tracks.children]) stage.remove(t);
    stage.invalidate();
  }

  function apply(next: RuthState) {
    const prev = state;
    const s = (state = { ...next });
    const changed = (...k: (keyof RuthState)[]) => !prev || k.some((x) => prev[x] !== s[x]);
    bench.visible = s.view === "bench";
    atom.visible = s.view === "atom";
    if (changed("view", "model")) stage.setVoid(s.view === "atom" ? (s.model === "nucleus" ? "#0d1730" : "#2c4a28") : null);
    if (changed("foil")) {
      buildNucleus(s.foil);
      metal.color.set({ gold: "#ffc94a", silver: "#e6ebf0", aluminium: "#b4bcc6" }[s.foil]);
    }
    if (changed("view", "foil", "angle")) {
      run = null;
      showCount(0, 1);
    }
    if (changed("view", "foil", "model", "energy", "beam")) dots = [];
    if (changed("foil", "model", "energy")) clearTracks();
    arm.rotation.y = (-s.angle * Math.PI) / 180;
    nucleus.visible = s.model === "nucleus";
    aim.position.y = s.b * S;
    aim.visible = !s.beam;
    if (prev && changed("view")) stage.fly(s.view);
    stage.invalidate();
  }

  stage.onFrame((dt) => (state ? step(dt, state) : false));
  apply(initial);
  stage.start();

  return {
    set: apply,
    recenter: () => stage.fly(),
    count() {
      run = { left: 1, n: 0 };
      told = 0;
      stage.invalidate();
    },
    shoot() {
      if (!state) return;
      dots.push({ path: course(state, state.b, 0), at: 0, shot: state.b });
      stage.invalidate();
    },
    clearTracks,
    dispose: () => stage.dispose(),
  };
}
