import * as THREE from "three";
import { LINES, V_LIMIT, current, maxKinetic, type MetalId } from "@/lib/photoelectric";
import { createStage } from "../_shared/stage";

/**
 * ฉาก 3 มิติของแลปเสริมโฟโตอิเล็กทริก — หลอดไอปรอท จานแผ่นกรองแสง ม่านแสง หลอดโฟโต และแหล่งจ่ายไฟพร้อมมิเตอร์
 * แสงเดินทางตามแกน +x ที่ความสูง BEAM_Y
 *
 * จุดฟ้าที่วิ่งในหลอดคือแบบจำลองโฟโตอิเล็กตรอน (ของจริงมองไม่เห็น) ใช้พลังงานจลน์สุ่มตั้งแต่ 0 ถึง E_k(max)
 * และถูกเร่งหรือต้านด้วยความต่างศักย์ที่ตั้งไว้ จึงเลี้ยวกลับก่อนถึงแอโนดเมื่อแรงดันต้านมากพอ
 */
export type PhotoView = "table" | "tube";
export type PhotoState = {
  power: boolean;
  roomLight: boolean;
  view: PhotoView;
  electrons: boolean;
  metal: MetalId;
  line: number; // ลำดับใน LINES
  intensity: number; // 0.25–1
  volts: number;
};

const BEAM_Y = 0.15;
const X = { lamp: -0.42, wheel: -0.24, iris: -0.12, tube: 0.1, meter: 0.42 };
const METER_Z = 0.06;
const HOLE_R = 0.048;
const FULL_R = 0.0165;
const CATHODE_R = 0.0235;
const irisRadius = (intensity: number) => FULL_R * Math.sqrt(intensity);

export async function createPhotoScene(canvas: HTMLCanvasElement, initial: PhotoState) {
  const stage = await createStage(canvas, { glow: true });
  const { scene, camera, controls } = stage;
  const state = { ...initial };
  let part: (name: string) => THREE.Object3D;
  try {
    part = await stage.loadModel("/labs/photo.glb");
  } catch (e) {
    stage.dispose();
    throw e;
  }
  const put = (name: string, x: number, y = 0, z = 0) => {
    const o = part(name);
    o.position.set(x, y, z);
    scene.add(o);
    return o;
  };
  const additive = (extra: THREE.MeshBasicMaterialParameters = {}) =>
    new THREE.MeshBasicMaterial({ color: "#000", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });

  // ---------------------------------------------------------------- โคมไฟ จานกรองแสง ม่านแสง
  put("HgLamp", X.lamp);
  put("WheelStand", X.wheel);
  put("IrisStand", X.iris);
  const lampMat = new THREE.MeshBasicMaterial();
  const lampFace = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 48), lampMat);
  lampFace.rotation.y = Math.PI / 2;
  lampFace.position.set(X.lamp + 0.07, BEAM_Y, 0);
  scene.add(lampFace);

  const wheel = new THREE.Group();
  wheel.add(part("Wheel"));
  const filters = LINES.map((l, i) => {
    const phi = (Math.PI / 3) * i;
    const mat = new THREE.MeshPhysicalMaterial({ color: l.color, roughness: 0.08, transparent: true, opacity: l.label === "UV" ? 0.92 : 0.62, emissive: l.color, emissiveIntensity: 0, side: THREE.DoubleSide });
    if (l.label === "UV") mat.color.multiplyScalar(0.12); // แผ่นกรอง UV ดูเกือบดำ
    const m = new THREE.Mesh(new THREE.CircleGeometry(FULL_R, 40), mat);
    m.rotation.y = Math.PI / 2;
    m.position.set(0, HOLE_R * Math.cos(phi), HOLE_R * Math.sin(phi));
    wheel.add(m);
    return mat;
  });
  wheel.position.set(X.wheel, BEAM_Y - HOLE_R, 0);
  scene.add(wheel);

  const blades = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: "#15171c", roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }));
  blades.rotation.y = Math.PI / 2;
  blades.position.set(X.iris, BEAM_Y, 0);
  scene.add(blades);

  // ลำแสง: ก่อนแผ่นกรองเป็นแสงขาวอมฟ้า หลังแผ่นกรองเหลือสีเดียว หลังม่านแคบลงตามความเข้ม
  const beam = (x0: number, x1: number) => {
    const mat = additive();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, x1 - x0, 40, 1, true), mat);
    m.rotation.z = Math.PI / 2;
    m.position.set((x0 + x1) / 2, BEAM_Y, 0);
    m.renderOrder = 4;
    scene.add(m);
    return { m, mat };
  };
  const beams = [beam(X.lamp + 0.098, X.wheel), beam(X.wheel, X.iris), beam(X.iris, X.tube + 0.02)];
  beams[0].m.scale.set(FULL_R, 1, FULL_R);
  beams[1].m.scale.set(FULL_R, 1, FULL_R);

  // ---------------------------------------------------------------- หลอดโฟโต
  put("TubeBase", X.tube);
  put("Cathode", X.tube);
  put("Leads", 0);
  const spotMat = additive({ map: stage.track(makeSpotTexture()) });
  const spot = new THREE.Mesh(new THREE.CylinderGeometry(CATHODE_R - 0.0002, CATHODE_R - 0.0002, 0.044, 40, 1, true, Math.PI / 2 - 1.05, 2.1), spotMat);
  spot.position.set(X.tube, BEAM_Y, 0);
  spot.renderOrder = 2;
  scene.add(spot);
  const envelope = put("TubeGlass", X.tube);
  const glass = new THREE.MeshPhysicalMaterial({ color: "#dfeaf2", roughness: 0.04, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false });
  envelope.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    (o.material as THREE.Material).dispose();
    o.material = glass;
    o.castShadow = false;
    o.renderOrder = 5;
  });

  // ---------------------------------------------------------------- แหล่งจ่ายไฟ + มิเตอร์
  put("Meter", X.meter, 0, METER_Z);
  const knob = put("Knob", X.meter - 0.056, 0.044, METER_Z + 0.0765);
  const screens = [-0.056, 0.056].map((x, i) => {
    const s = makeDisplay(i === 0 ? "#ff4b3a" : "#48ff7a");
    stage.track(s.tex);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.038), new THREE.MeshBasicMaterial({ map: s.tex }));
    m.position.set(X.meter + x, 0.112, METER_Z + 0.0684);
    scene.add(m);
    return s;
  });

  // ---------------------------------------------------------------- โฟโตอิเล็กตรอน (แบบจำลอง)
  const MAX = 44;
  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.00085, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color("#58d0ff").multiplyScalar(2.2) }), MAX);
  cloud.frustumCulled = false;
  cloud.renderOrder = 3;
  scene.add(cloud);
  type Electron = { angle: number; y: number; s: number; v: number; wait: number };
  const swarm: Electron[] = Array.from({ length: MAX }, () => ({ angle: 0, y: 0, s: 0, v: 0, wait: Math.random() * 1.4 }));
  const SPEED = 0.8; // สัดส่วนระยะแคโทด–แอโนดต่อวินาที ที่พลังงาน 1 eV
  const mtx = new THREE.Matrix4();

  function emit(e: Electron, kMax: number) {
    const r = irisRadius(state.intensity);
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * r;
    e.y = Math.sin(a) * d;
    e.angle = Math.asin(THREE.MathUtils.clamp((Math.cos(a) * d) / CATHODE_R, -1, 1));
    e.s = 0;
    e.v = SPEED * Math.sqrt(kMax * (0.04 + 0.96 * Math.random()));
  }

  function moveElectrons(dt: number) {
    const kMax = maxKinetic(LINES[state.line].nm, state.metal);
    const on = state.power && state.electrons && kMax > 0;
    cloud.visible = on;
    if (!on) return false;
    const alive = Math.round(MAX * state.intensity);
    const acc = (SPEED * SPEED * state.volts) / 2;
    swarm.forEach((e, i) => {
      let show = false;
      if (i < alive) {
        if (e.wait > 0) {
          e.wait -= dt;
          if (e.wait <= 0) emit(e, kMax);
        } else {
          e.v += acc * dt;
          e.s += e.v * dt;
          if (e.s >= 0.97 || e.s < 0) e.wait = 0.05 + Math.random() * 0.5;
          else show = true;
        }
      }
      const rad = CATHODE_R * (1 - e.s);
      if (show) mtx.makeTranslation(X.tube + rad * Math.cos(e.angle), BEAM_Y + e.y, rad * Math.sin(e.angle));
      else mtx.makeScale(0, 0, 0);
      cloud.setMatrixAt(i, mtx);
    });
    cloud.instanceMatrix.needsUpdate = true;
    return true;
  }

  // ---------------------------------------------------------------- ปรับตามสถานะ
  let wheelGoal = 0;
  let turning = false;

  function apply() {
    const line = LINES[state.line];
    const on = state.power;
    const clear = on && !turning; // ระหว่างจานหมุน แสงผ่านไม่ถึงหลอด
    const dim = state.roomLight ? 0.09 : 0.2;
    const tint = new THREE.Color(line.color).multiplyScalar(line.label === "UV" ? 0.45 : 1); // UV ตามองแทบไม่เห็น
    lampMat.color.set("#d9ecff").multiplyScalar(on ? 5 : 0.08);
    beams[0].mat.color.set("#cfe4ff").multiplyScalar(on ? dim : 0);
    beams[1].mat.color.copy(tint).multiplyScalar(clear ? dim * 1.6 : 0);
    beams[2].mat.color.copy(tint).multiplyScalar(clear ? dim * 1.6 : 0);
    const r = irisRadius(state.intensity);
    beams[2].m.scale.set(r, 1, r);
    spotMat.color.copy(tint).multiplyScalar(clear ? 0.4 + 1.6 * state.intensity : 0);
    filters.forEach((m, i) => (m.emissiveIntensity = clear && i === state.line ? 1.4 : 0));
    blades.geometry.dispose();
    blades.geometry = new THREE.RingGeometry(r, 0.0285, 8, 1);
    knob.rotation.z = -(state.volts / V_LIMIT) * THREE.MathUtils.degToRad(135);
    screens[0].draw(signed(state.volts));
    screens[1].draw((clear ? current(line.nm, state.metal, state.intensity, state.volts) : 0).toFixed(2));
    stage.setRoomLight(state.roomLight);
  }

  // ---------------------------------------------------------------- กล้อง
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goal = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  let flying = false;
  function applyView(now = false) {
    const tube = state.view === "tube";
    const hfov = tube ? 38 : 64;
    controls.minDistance = tube ? 0.14 : 0.35;
    controls.maxDistance = tube ? 0.6 : 1.5;
    goal.pos.set(...((tube ? [0.0, 0.215, 0.25] : [0.13, 0.46, 0.9]) as [number, number, number]));
    goal.look.set(...((tube ? [0.104, 0.146, 0] : [0.03, 0.1, 0.02]) as [number, number, number]));
    camera.fov = Math.min(75, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov) / 2) / Math.min(camera.aspect, 1.36))));
    camera.updateProjectionMatrix();
    flying = true;
    if (now || calm) {
      camera.position.copy(goal.pos);
      controls.target.copy(goal.look);
      camera.lookAt(goal.look);
      flying = false;
    }
    stage.invalidate();
  }
  const stopFlying = () => {
    flying = false;
  };
  canvas.addEventListener("pointerdown", stopFlying);

  stage.onFrame((dt) => {
    let more = false;
    const k = calm ? 1 : 1 - Math.exp(-dt * 7);
    if (turning) {
      const d = wheelGoal - wheel.rotation.x;
      if (Math.abs(d) < 0.004) {
        wheel.rotation.x = wheelGoal;
        turning = false;
        apply();
      } else wheel.rotation.x += d * k;
      more = true;
    }
    if (flying) {
      camera.position.lerp(goal.pos, k);
      controls.target.lerp(goal.look, k);
      camera.lookAt(controls.target);
      if (camera.position.distanceTo(goal.pos) < 0.0006) flying = false;
      more = true;
    }
    return (!turning && moveElectrons(dt)) || more;
  });

  wheelGoal = wheel.rotation.x = (-Math.PI / 3) * state.line;
  apply();
  stage.onResize(() => applyView(!flying));
  stage.start();
  applyView(true);

  return {
    update(next: PhotoState) {
      const prev = { ...state };
      Object.assign(state, next);
      if (state.line !== prev.line) {
        const step = Math.PI * 2;
        const raw = (-Math.PI / 3) * state.line;
        wheelGoal = raw + Math.round((wheel.rotation.x - raw) / step) * step; // หมุนทางที่สั้นกว่า
        turning = true;
        cloud.visible = false;
      }
      apply();
      if (state.view !== prev.view) applyView();
      stage.invalidate();
    },
    recenter: () => applyView(),
    dispose() {
      canvas.removeEventListener("pointerdown", stopFlying);
      stage.dispose();
    },
  };
}

const signed = (v: number) => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2);

function makeDisplay(color: string) {
  const c = document.createElement("canvas");
  c.width = 460;
  c.height = 190;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return {
    tex,
    draw(text: string) {
      g.fillStyle = "#0a0c0e";
      g.fillRect(0, 0, 460, 190);
      g.fillStyle = color;
      g.font = "700 150px 'Barlow Semi Condensed', ui-monospace, monospace";
      g.textAlign = "right";
      g.textBaseline = "middle";
      g.fillText(text, 430, 102);
      tex.needsUpdate = true;
    },
  };
}

function makeSpotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 62);
  r.addColorStop(0, "#fff");
  r.addColorStop(0.55, "#999");
  r.addColorStop(1, "#000");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
