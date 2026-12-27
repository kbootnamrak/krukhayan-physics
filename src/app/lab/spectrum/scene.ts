import * as THREE from "three";
import {
  GRATING_D,
  HYDROGEN_LINES,
  NEON_LINES,
  SOURCES,
  VISIBLE_MAX,
  VISIBLE_MIN,
  lineOffset,
  wavelengthToRgb,
  type SourceId,
} from "@/lib/spectrum";
import { createStage } from "../_shared/stage";

/**
 * ฉาก 3 มิติของกิจกรรม 19.1 — ชุดจ่ายไฟหลอดสเปกตรัม หลอดแก๊ส หลอดไส้ ไม้เมตร และเกรตติง
 *
 * หน่วยเมตร ผิวโต๊ะ y = 0 · ผิวหน้าไม้เมตรอยู่ที่ z = 0 (ขีด 50 ซม. ตรงหลอด) · เกรตติงอยู่ที่ z = D
 * มุมมอง "lab" หมุนดูรอบโต๊ะได้ · มุมมอง "grating" คือตาที่มองผ่านเกรตติง จึงเห็นเส้นสเปกตรัมบนไม้เมตร
 * (เส้นสเปกตรัมเป็นภาพเสมือน เห็นได้เฉพาะเมื่อมองผ่านเกรตติง — ในมุมห้องแล็บจึงไม่แสดง)
 */

export type View = "lab" | "grating";
export type SceneState = {
  source: SourceId;
  power: boolean;
  distance: number;
  view: View;
  zoom: boolean;
  pointer: number; // ตำแหน่งตัวชี้บนไม้เมตร (เมตรจากหลอด ลบ = ซ้าย)
  roomLight: boolean;
};

const RULER_Y = 0.115;
const RULER_HALF = 0.5;
const SOURCE_Z = -0.03; // แกนหลอดอยู่หลังไม้เมตรเล็กน้อย
const TUBE_Y = 0.245;
const EYE_Y = 0.25;
const TABLE = { depth: 1.8, centerZ: 0.5 };
// ที่วางของที่ยังไม่ใช้ — อยู่นอกกรอบภาพเมื่อมองผ่านเกรตติง
const PARK = new THREE.Vector3(-0.62, 0, 0.2);
const RACK = new THREE.Vector3(0.56, 0, 0.3);
const STREAK_BOTTOM = RULER_Y - 0.03;
const STREAK_H = 0.372 - STREAK_BOTTOM;

export async function createSpectrumScene(canvas: HTMLCanvasElement, initial: SceneState, onPick: (x: number) => void) {
  const stage = await createStage(canvas, { glow: true, ...TABLE });
  const { scene, camera, controls, renderer } = stage;
  const state: SceneState = { ...initial };
  let part: (name: string) => THREE.Object3D;
  try {
    part = await stage.loadModel("/labs/spectrum.glb");
  } catch (e) {
    stage.dispose();
    throw e;
  }

  // ---------------------------------------------------------------- แหล่งกำเนิดแสง
  const glass = new THREE.MeshPhysicalMaterial({ color: "#dfeaf2", roughness: 0.04, transparent: true, opacity: 0.2, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false });
  const paint = (o: THREE.Object3D, mat: THREE.Material, shadow = false) => {
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh)) return;
      (m.material as THREE.Material).dispose();
      m.material = mat;
      m.castShadow = m.receiveShadow = shadow;
    });
    return o;
  };

  const supply = new THREE.Group();
  const rocker = part("Rocker");
  rocker.position.set(0.052, 0.045, 0.016);
  const ledMat = new THREE.MeshBasicMaterial();
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 16, 12), ledMat);
  led.position.set(0.052, 0.065, 0.014);
  supply.add(part("Supply"), rocker, led);

  const lamp = new THREE.Group();
  const filamentMat = new THREE.MeshBasicMaterial();
  const bulbGlass = glass.clone(); // แก้วหลอดไส้เรืองอุ่น ๆ เมื่อเปิดไฟ
  bulbGlass.emissive.set("#ffb866");
  const lampGlass = paint(part("LampGlass"), bulbGlass);
  lampGlass.traverse((o) => (o.renderOrder = 3));
  lamp.add(part("LampBase"), lampGlass, paint(part("Filament"), filamentMat));

  const glassPart = paint(part("TubeGlass"), glass);
  const makeTube = (id: SourceId, slot: number) => {
    const core = new THREE.MeshBasicMaterial();
    const ends = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const group = new THREE.Group();
    const shell = glassPart.clone(true);
    shell.traverse((o) => (o.renderOrder = 3));
    group.add(shell, part("TubeCaps").clone(true), paint(part("TubeCore").clone(true), core), paint(part("TubeEnds").clone(true), ends));
    return { id, group, core, ends, rest: new THREE.Vector3(RACK.x + slot, 0.157, RACK.z) };
  };
  // ปลายหลอดจมในช่องเสียบของที่เก็บ 2.3 ซม.
  const tubes = [makeTube("hydrogen", -0.04), makeTube("neon", 0.04)];
  const rack = part("Rack");
  rack.position.copy(RACK);
  const cord = part("Cord");
  cord.position.z = SOURCE_Z;
  scene.add(supply, lamp, rack, cord, ...tubes.map((t) => t.group));

  const light = new THREE.PointLight("#fff", 0, 2.5, 1.7);
  light.position.set(0, TUBE_Y, SOURCE_Z + 0.05);
  scene.add(light);

  const inPlace = new THREE.Vector3(0, 0, SOURCE_Z);
  const tubePlace = new THREE.Vector3(0, TUBE_Y, SOURCE_Z);
  const movers = [
    { o: supply as THREE.Object3D, goal: () => (state.source === "lamp" ? PARK : inPlace) },
    { o: lamp as THREE.Object3D, goal: () => (state.source === "lamp" ? inPlace : PARK) },
    ...tubes.map((t) => ({ o: t.group as THREE.Object3D, goal: () => (state.source === t.id ? tubePlace : t.rest) })),
  ].map((m) => ({ ...m, from: new THREE.Vector3() }));
  let travel = 1; // 0 → 1 ระหว่างยกของสลับที่

  // ---------------------------------------------------------------- ไม้เมตร
  const rulerTex = stage.track(makeRulerTexture());
  rulerTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const rulerWood = new THREE.MeshStandardMaterial({ color: "#c9a468", roughness: 0.6 });
  // เรืองเองเล็กน้อยแทนไฟฉายที่ใช้ส่องอ่านขีดตอนปิดไฟห้อง
  const rulerFace = new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.55, emissive: "#fff", emissiveMap: rulerTex, emissiveIntensity: 0 });
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(RULER_HALF * 2, 0.045, 0.008), [rulerWood, rulerWood, rulerWood, rulerWood, rulerFace, rulerWood]);
  ruler.position.set(0, RULER_Y, -0.004);
  ruler.castShadow = ruler.receiveShadow = true;
  scene.add(ruler);
  for (const x of [-0.42, 0.42]) {
    const stand = part("RulerStand").clone(true);
    stand.position.x = x;
    scene.add(stand);
  }

  // ---------------------------------------------------------------- เกรตติงบนขาตั้ง
  const grating = new THREE.Group();
  const film = new THREE.Mesh(
    new THREE.PlaneGeometry(0.045, 0.045),
    new THREE.MeshPhysicalMaterial({ color: "#b9c8d6", iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [300, 300], roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
  );
  film.position.y = EYE_Y;
  grating.add(part("GratingStand"), film);
  scene.add(grating);

  // ---------------------------------------------------------------- เส้นบอกระยะ (มุมห้องแล็บ) — สามเหลี่ยมตามใบกิจกรรม
  const dashed = (color: string) => {
    const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color, dashSize: 0.02, gapSize: 0.014 }));
    scene.add(line);
    return line;
  };
  const guide = dashed("#e8fbff");
  const ray = dashed("#4fd8f0");

  // ---------------------------------------------------------------- ตัวชี้บนไม้เมตร: เข็มขาวหัวแดง
  const pointer = new THREE.Group();
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.0007, 0.066, 0.0006), new THREE.MeshBasicMaterial({ color: "#dff6ff" }));
  needle.position.set(0, 0.0085, 0.0022);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.005, 0.009), new THREE.MeshStandardMaterial({ color: "#b3132b", roughness: 0.4, emissive: "#b3132b", emissiveIntensity: 0.15 }));
  clip.position.set(0, 0.043, 0);
  clip.castShadow = true;
  pointer.add(needle, clip);
  pointer.position.y = RULER_Y;
  scene.add(pointer);

  // ---------------------------------------------------------------- เส้นสเปกตรัม (เห็นเมื่อมองผ่านเกรตติง)
  const spectra = new THREE.Group();
  scene.add(spectra);
  const streakTex = stage.track(makeStreakTexture());
  // สเปกตรัมไม่ได้โชว์ตลอด — เห็นเฉพาะเมื่อเลื่อนตัวชี้ไปถึงตำแหน่งนั้น (นักเรียนต้องกวาดหาเอง)
  const FIND_SIGMA = 0.006; // เส้นเริ่มเรืองเมื่อตัวชี้เข้าใกล้ราว 1 ซม. สว่างสุดเมื่อทับพอดี
  const LAMP_WINDOW = 0.017; // แถบสีต่อเนื่องเห็นรอบตัวชี้ จางหมดที่ ±1.7 ซม.
  const LINE_GAIN = 2.2; // ความสว่างในช่วง HDR ให้เส้นเด่นแม้เปิดไฟห้อง
  const lines: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; base: THREE.Color; x: number }[] = [];
  let band: THREE.Mesh<THREE.PlaneGeometry> | null = null;
  // สีจากสูตรเป็นค่าสีหน้าจอ ต้องแปลงเป็นค่าแสงจริงก่อนคูณความสว่าง
  const lightColor = (nm: number) => new THREE.Color().setRGB(...wavelengthToRgb(nm), THREE.SRGBColorSpace);
  const glowMaterial = (extra: THREE.MeshBasicMaterialParameters) =>
    new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });

  function applyProximity() {
    const p = state.pointer;
    if (band) paintBand(band, p);
    for (const l of lines) {
      const k = Math.exp(-(((p - l.x) / FIND_SIGMA) ** 2));
      l.mesh.visible = k > 0.02;
      l.mat.color.copy(l.base).multiplyScalar(k);
    }
  }

  /** สเปกตรัมต่อเนื่องของหลอดไส้: ระบายสีตามความยาวคลื่นที่ตำแหน่งนั้นจริง ขอบจางนุ่ม */
  function paintBand(mesh: THREE.Mesh<THREE.PlaneGeometry>, p: number) {
    const { smoothstep } = THREE.MathUtils;
    const pos = mesh.geometry.attributes.position;
    const col = mesh.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const dx = pos.getX(i);
      const v = pos.getY(i) / STREAK_H + 0.5; // 0 = ล่าง (ทับไม้เมตร) 1 = บน
      const nm = Math.sin(Math.atan2(Math.abs(p + dx), state.distance)) * GRATING_D * 1e9;
      const k =
        (1 - smoothstep(Math.abs(dx), LAMP_WINDOW * 0.45, LAMP_WINDOW)) *
        smoothstep(nm, VISIBLE_MIN - 8, VISIBLE_MIN + 8) *
        (1 - smoothstep(nm, VISIBLE_MAX - 8, VISIBLE_MAX + 8)) *
        smoothstep(v, 0, 0.06) *
        (1 - smoothstep(v, 0.94, 1)) *
        (0.4 + 0.6 * smoothstep(v, 0.24, 0.34));
      const c = lightColor(nm).multiplyScalar(k);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    mesh.position.x = p;
  }

  function rebuildSpectra() {
    lines.length = 0;
    band = null;
    for (const o of [...spectra.children] as THREE.Mesh[]) {
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    spectra.clear();
    if (!state.power) return;
    const D = state.distance;
    if (state.source === "lamp") {
      const geo = new THREE.PlaneGeometry(LAMP_WINDOW * 2, STREAK_H, 40, 32);
      geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      band = new THREE.Mesh(geo, glowMaterial({ vertexColors: true }));
      band.position.set(0, STREAK_BOTTOM + STREAK_H / 2, 0.0008);
      band.frustumCulled = false;
      spectra.add(band);
    } else {
      for (const line of state.source === "hydrogen" ? HYDROGEN_LINES : NEON_LINES) {
        const x = lineOffset(line.nm, D);
        if (x === null || x > RULER_HALF + 0.12) continue;
        const base = lightColor(line.nm).multiplyScalar(LINE_GAIN * (0.55 + line.strength * 0.9));
        for (const side of [-1, 1]) {
          const mat = glowMaterial({ map: streakTex });
          // กว้างราวเท่าลำแก๊สในหลอด (ภาพของหลอด) — แกนกลางคมอยู่ที่ตำแหน่ง x พอดี
          const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.012, STREAK_H), mat);
          mesh.position.set(side * x, STREAK_BOTTOM + STREAK_H / 2, 0.0008);
          spectra.add(mesh);
          lines.push({ mesh, mat, base, x: side * x });
        }
      }
    }
    applyProximity();
  }

  // ---------------------------------------------------------------- ปรับตามสถานะ
  function applyLight() {
    const on = state.power && travel >= 1; // ระหว่างยกของสลับที่ยังไม่ติดไฟ
    const isLamp = state.source === "lamp";
    const glow = new THREE.Color(SOURCES.find((s) => s.id === state.source)!.glow);
    filamentMat.color.set(on && isLamp ? "#ffb45a" : "#3a3632").multiplyScalar(on && isLamp ? 30 : 1);
    bulbGlass.emissiveIntensity = on && isLamp ? 1.6 : 0;
    bulbGlass.opacity = on && isLamp ? 0.45 : 0.2;
    for (const t of tubes) {
      const lit = on && t.id === state.source;
      const c = new THREE.Color(SOURCES.find((s) => s.id === t.id)!.glow);
      t.core.color.copy(c).multiplyScalar(lit ? 2.6 : 0.06);
      t.ends.color.copy(c).multiplyScalar(lit ? 0.9 : 0);
      t.ends.opacity = lit ? 0.7 : 0;
      t.core.transparent = true;
      t.core.opacity = lit ? 1 : 0.25;
    }
    light.color.copy(glow);
    light.intensity = on ? (isLamp ? 0.3 : 0.12) : 0;
    ledMat.color.set(on && !isLamp ? "#39f07a" : "#12301c").multiplyScalar(on && !isLamp ? 2 : 1);
    rocker.rotation.x = state.power && !isLamp ? 0.22 : -0.22;
    cord.visible = travel >= 1;
  }

  function applyRoom() {
    stage.setRoomLight(state.roomLight);
    rulerFace.emissiveIntensity = state.roomLight ? 0 : 0.14;
    (needle.material as THREE.MeshBasicMaterial).color.set("#dff6ff").multiplyScalar(state.roomLight ? 1 : 0.6);
  }

  function applyGeometry() {
    const D = state.distance;
    grating.position.z = D;
    pointer.position.x = state.pointer;
    const y = RULER_Y + 0.024;
    const eye = new THREE.Vector3(0, y, D);
    const tip = new THREE.Vector3(state.pointer, y, 0.004);
    guide.geometry.setFromPoints([eye, new THREE.Vector3(0, y, 0.004), tip]);
    ray.geometry.setFromPoints([eye, tip]);
    guide.computeLineDistances();
    ray.computeLineDistances();
  }

  // ---------------------------------------------------------------- กล้อง
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goal = { pos: new THREE.Vector3(), look: new THREE.Vector3(), hfov: 50 };
  const look = new THREE.Vector3();
  let hfov = 50;
  let flying = false;
  controls.minDistance = 0.35;
  controls.maxDistance = 2.2;

  function setFov() {
    camera.fov = Math.min(110, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov) / 2) / (state.view === "grating" ? camera.aspect : Math.min(camera.aspect, 1.36)))));
    camera.updateProjectionMatrix();
  }

  function applyView(move: boolean, now = false) {
    const g = state.view === "grating";
    controls.enabled = !g;
    canvas.style.cursor = g ? "crosshair" : "grab";
    spectra.visible = g;
    // ตาอยู่ชิดเกรตติง กรอบเกรตติงจึงไม่บังภาพ (แสดงเป็นขอบมืดด้วย CSS แทน)
    grating.visible = guide.visible = ray.visible = !g;
    if (g) {
      goal.pos.set(0, EYE_Y, state.distance);
      if (state.zoom) {
        goal.look.set(state.pointer, RULER_Y + 0.022, 0);
        goal.hfov = THREE.MathUtils.radToDeg(2 * Math.atan(0.075 / Math.hypot(state.distance, state.pointer)));
      } else {
        goal.look.set(0, RULER_Y + 0.06, 0);
        goal.hfov = THREE.MathUtils.radToDeg(2 * Math.atan((RULER_HALF + 0.06) / state.distance));
      }
    } else {
      goal.pos.set(0.5, 0.62, state.distance + 0.42);
      goal.look.set(-0.03, 0.13, state.distance * 0.22);
      goal.hfov = 54;
    }
    if (move) flying = true;
    if (now || (move && calm)) {
      camera.position.copy(goal.pos);
      look.copy(goal.look);
      hfov = goal.hfov;
      flying = false;
    }
    if (!flying && !g) hfov = goal.hfov;
    controls.target.copy(look);
    camera.lookAt(look);
    setFov();
    stage.invalidate();
  }

  function startMove(now: boolean) {
    for (const m of movers) m.from.copy(m.o.position);
    travel = now || calm || state.view === "grating" ? 1 : 0;
    placeMovers();
  }

  function placeMovers() {
    const k = travel * travel * (3 - 2 * travel);
    for (const m of movers) {
      const to = m.goal();
      m.o.position.lerpVectors(m.from, to, k);
      if (m.from.distanceToSquared(to) > 1e-6) m.o.position.y += Math.sin(Math.PI * k) * 0.16; // ยกข้ามไม้เมตรแล้ววางลง
    }
  }

  stage.onFrame((dt) => {
    let more = false;
    if (travel < 1) {
      travel = Math.min(1, travel + dt / 0.8);
      placeMovers();
      if (travel >= 1) applyLight();
      more = true;
    }
    if (flying) {
      const k = 1 - Math.exp(-dt * 7);
      camera.position.lerp(goal.pos, k);
      look.lerp(goal.look, k);
      hfov += (goal.hfov - hfov) * k;
      if (camera.position.distanceTo(goal.pos) + look.distanceTo(goal.look) < 0.0006 && Math.abs(goal.hfov - hfov) < 0.02) {
        camera.position.copy(goal.pos);
        look.copy(goal.look);
        hfov = goal.hfov;
        flying = false;
      }
      controls.target.copy(look);
      camera.lookAt(look);
      setFov();
      more = true;
    }
    return more;
  });

  // ---------------------------------------------------------------- แตะไม้เมตรเพื่อย้ายตัวชี้ (มุมมองผ่านเกรตติง)
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  let dragging = false;
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) onPick(Math.max(-RULER_HALF, Math.min(RULER_HALF, Math.round(hit.x * 1000) / 1000)));
  }
  function down(e: PointerEvent) {
    if (state.view !== "grating") {
      // ผู้ใช้เริ่มหมุนเองระหว่างกล้องกำลังเคลื่อน — ให้หยุดตามมือ
      if (flying) {
        flying = false;
        hfov = goal.hfov;
        setFov();
      }
      return;
    }
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    pick(e);
  }
  function move(e: PointerEvent) {
    if (dragging) pick(e);
  }
  function up() {
    dragging = false;
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  startMove(true);
  applyLight();
  applyRoom();
  applyGeometry();
  rebuildSpectra();
  stage.onResize(() => applyView(false, state.view === "grating"));
  stage.start();
  applyView(true, true);

  return {
    update(next: SceneState) {
      const prev = { ...state };
      Object.assign(state, next);
      if (state.source !== prev.source) startMove(false);
      if (state.source !== prev.source || state.power !== prev.power) applyLight();
      if (state.source !== prev.source || state.power !== prev.power || state.distance !== prev.distance) rebuildSpectra();
      if (state.roomLight !== prev.roomLight) applyRoom();
      if (state.distance !== prev.distance || state.pointer !== prev.pointer) applyGeometry();
      if (state.pointer !== prev.pointer) applyProximity();
      if (state.view !== prev.view) applyView(true);
      else if (state.view === "grating" && (state.zoom !== prev.zoom || state.distance !== prev.distance || (state.zoom && state.pointer !== prev.pointer))) applyView(true);
      stage.invalidate();
    },
    /** จัดกล้องกลับที่หลังลากไปมา */
    recenter: () => applyView(true),
    dispose() {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      stage.dispose();
    },
  };
}

export type SpectrumScene = Awaited<ReturnType<typeof createSpectrumScene>>;

/** ลายไม้เมตร 0–100 ซม. ขีดละ 1 มม. เลขทุก 1 ซม. (ขีด 50 ตรงกับหลอด) */
function makeRulerTexture() {
  const W = 8192;
  const H = 368;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f1e6c8";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#1b1b22";
  g.textAlign = "center";
  g.font = "600 58px system-ui, sans-serif";
  const mm = W / 1000;
  for (let i = 0; i <= 1000; i++) {
    const x = Math.round(i * mm);
    const len = i % 10 === 0 ? 150 : i % 5 === 0 ? 110 : 70;
    g.fillRect(x - (i % 10 === 0 ? 3 : 2), 0, i % 10 === 0 ? 6 : 4, len);
    if (i % 10 === 0 && i > 0 && i < 1000) g.fillText(String(i / 10), x, 250);
  }
  // ขีดกึ่งกลาง 50 ซม. = ตำแหน่งหลอด
  g.fillStyle = "#d1173d";
  g.fillRect(W / 2 - 5, 0, 10, 190);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** แถบแสงแนวตั้ง: แกนกลางคม ขอบฟุ้ง จางที่ปลายบน-ล่าง */
function makeStreakTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) {
    const v = y / 255;
    // ครึ่งล่าง (ช่วงทับไม้เมตร) จางกว่า เพื่อให้อ่านขีดได้
    const vert = Math.min(1, v / 0.06) * Math.min(1, (1 - v) / 0.06) * (1 - 0.55 * THREE.MathUtils.smoothstep(v, 0.66, 0.76));
    for (let x = 0; x < 64; x++) {
      const u = (x - 31.5) / 31.5;
      const a = Math.exp(-u * u * 90) + 0.35 * Math.exp(-u * u * 7);
      const i = (y * 64 + x) * 4;
      const val = Math.min(255, 255 * a * vert);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = val;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
