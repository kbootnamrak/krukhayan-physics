import * as THREE from "three";
import { LINES, V_LIMIT, current, maxKinetic, photonEnergy, type MetalId } from "@/lib/photoelectric";
import { createStage, type Stage } from "../_shared/stage";

/**
 * ฉาก 3 มิติของแลปเสริมโฟโตอิเล็กทริก — หลอดไอปรอท จานแผ่นกรองแสง ม่านแสง หลอดโฟโต และแหล่งจ่ายไฟพร้อมมิเตอร์
 * แสงเดินทางตามแกน +x ที่ความสูง BEAM_Y
 *
 * มุมมอง "model" และ "photon" เก็บชุดทดลองแล้ววางหลอดสาธิตขนาดขยายแทน (createDemo)
 * จุดฟ้าคือแบบจำลองโฟโตอิเล็กตรอน ของจริงมองไม่เห็น — มุมโต๊ะจึงไม่แสดง
 *  model  = แสงต่อเนื่อง อิเล็กตรอนมีพลังงานจลน์ตั้งแต่ 0 ถึง E_k(max) ถูกเร่งหรือต้านด้วยความต่างศักย์ที่ตั้งไว้
 *  photon = ยิงโฟตอนทีละตัวใส่โลหะที่รู้ฟังก์ชันงาน ไม่มีความต่างศักย์
 */
export type PhotoView = "table" | "model" | "photon";
export type PhotoState = {
  power: boolean;
  roomLight: boolean;
  view: PhotoView;
  electrons: boolean;
  metal: MetalId;
  line: number; // ลำดับใน LINES
  intensity: number; // 0.25–1
  volts: number;
  fastest: boolean; // model: แสดงเฉพาะอิเล็กตรอนที่พลังงานสูงสุด
  knownW: number; // photon: ฟังก์ชันงานของโลหะที่เลือก (eV)
};

const BEAM_Y = 0.15;
const X = { lamp: -0.42, wheel: -0.24, iris: -0.12, tube: 0.1, meter: 0.42 };
const METER_Z = 0.06;
const HOLE_R = 0.048;
const FULL_R = 0.0165;
const CATHODE_R = 0.0235;
const irisRadius = (intensity: number) => FULL_R * Math.sqrt(intensity);

/** onHit ถูกเรียกเมื่อโฟตอนในโหมด photon ถึงแคโทด · out = มีอิเล็กตรอนหลุดออกมา */
export async function createPhotoScene(canvas: HTMLCanvasElement, initial: PhotoState, onHit: (out: boolean) => void) {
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
  const bench = new THREE.Group();
  scene.add(bench);
  const put = (name: string, x: number, y = 0, z = 0) => {
    const o = part(name);
    o.position.set(x, y, z);
    bench.add(o);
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
  bench.add(lampFace);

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
  bench.add(wheel);

  const blades = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: "#15171c", roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }));
  blades.rotation.y = Math.PI / 2;
  blades.position.set(X.iris, BEAM_Y, 0);
  bench.add(blades);

  // ลำแสง: ก่อนแผ่นกรองเป็นแสงขาวอมฟ้า หลังแผ่นกรองเหลือสีเดียว หลังม่านแคบลงตามความเข้ม
  const beam = (x0: number, x1: number) => {
    const mat = additive();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, x1 - x0, 40, 1, true), mat);
    m.rotation.z = Math.PI / 2;
    m.position.set((x0 + x1) / 2, BEAM_Y, 0);
    m.renderOrder = 4;
    bench.add(m);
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
  bench.add(spot);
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
    bench.add(m);
    return s;
  });

  const demo = createDemo(stage, glass, onHit);
  scene.add(demo.group);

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
    bench.visible = state.view === "table";
    demo.apply(state);
    stage.setRoomLight(state.view === "table" && state.roomLight); // หลอดสาธิตดูในห้องมืดเสมอ
  }

  // ---------------------------------------------------------------- กล้อง
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goal = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  let flying = false;
  function applyView(now = false) {
    const table = state.view === "table";
    controls.minDistance = table ? 0.35 : 0.3;
    controls.maxDistance = 1.5;
    if (table) {
      goal.pos.set(0.13, 0.46, 0.9);
      goal.look.set(0.03, 0.1, 0.02);
      camera.fov = Math.min(75, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(64) / 2) / Math.min(camera.aspect, 1.36))));
    } else {
      // ถอยกล้องให้เห็นหลอดสาธิตครบทั้งความกว้างและความสูง
      camera.fov = 32;
      const t = Math.tan(THREE.MathUtils.degToRad(16));
      const far = Math.max(DEMO.h / 2 / t, DEMO.w / 2 / t / camera.aspect);
      goal.look.set(0, 0.185, 0);
      goal.pos.set(0.1, 0.2, 1).normalize().multiplyScalar(Math.min(far, controls.maxDistance)).add(goal.look);
    }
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
    return demo.move(dt) || more;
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
      }
      apply();
      if (state.view !== prev.view) applyView();
      stage.invalidate();
    },
    recenter: () => applyView(),
    fire(count: number) {
      demo.fire(count);
      stage.invalidate();
    },
    dispose() {
      canvas.removeEventListener("pointerdown", stopFlying);
      stage.dispose();
    },
  };
}

// ---------------------------------------------------------------- หลอดสาธิตขนาดขยาย
/** ระยะในหลอดสาธิต (เมตร) · w, h = กรอบที่กล้องต้องเห็นครบ */
const DEMO = { y: 0.12, face: 0.13, thick: 0.02, plate: 0.052, lens: [0.05, 0.29] as const, w: 0.42, h: 0.39 };
const SPEED = 0.8; // สัดส่วนระยะแคโทด–แอโนดต่อวินาที ที่พลังงาน 1 eV
const MAX = 90;

function createDemo(stage: Stage, glass: THREE.Material, onHit: (out: boolean) => void) {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: "#aeb6c2", roughness: 0.32, metalness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: "#23272f", roughness: 0.5, metalness: 0.4 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  };
  // ไฟเสริมให้เห็นขั้วและขาตั้งในห้องมืด (แสงรอบทิศ ไม่ทิ้งจุดสะท้อนบนแก้วที่ดูเหมือนมีอะไรอยู่ในหลอด)
  group.add(new THREE.HemisphereLight("#dfe9ff", "#5a4638", 0.9));

  // ขั้วทั้งสอง ด้านหน้าแสดงเครื่องหมายประจุ
  const signs = [-1, 1].map((side) => {
    const sign = makeSigns();
    stage.track(sign.tex);
    const front = new THREE.MeshBasicMaterial({ map: sign.tex });
    const x = side * (DEMO.face + DEMO.thick / 2);
    add(new THREE.BoxGeometry(DEMO.thick, DEMO.plate * 2, 0.08), [metal, metal, metal, metal, front, metal], x, DEMO.y);
    add(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 16), metal, side * (DEMO.face + DEMO.thick + 0.02), DEMO.y).rotation.z = Math.PI / 2;
    add(new THREE.CylinderGeometry(0.008, 0.008, DEMO.y - 0.072, 16), dark, side * 0.1, (DEMO.y - 0.072) / 2);
    add(new THREE.CylinderGeometry(0.036, 0.04, 0.01, 32), dark, side * 0.1, 0.005);
    const end = add(new THREE.CylinderGeometry(0.071, 0.071, 0.006, 48), dark, side * (DEMO.face + DEMO.thick + 0.012), DEMO.y);
    end.rotation.z = Math.PI / 2;
    return sign;
  });
  const shell = add(new THREE.CylinderGeometry(0.07, 0.07, (DEMO.face + DEMO.thick + 0.01) * 2, 64, 1, true), glass, 0, DEMO.y);
  shell.rotation.z = Math.PI / 2;
  shell.renderOrder = 5;

  // หัวฉายแสงส่องเฉียงลงบนแคโทด
  const lens = new THREE.Vector3(...DEMO.lens, 0);
  const hit = new THREE.Vector3(-DEMO.face, DEMO.y, 0);
  const dir = hit.clone().sub(lens);
  const reach = dir.length();
  dir.normalize();
  const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const head = add(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 40), dark, 0, 0);
  head.quaternion.copy(along);
  head.position.copy(lens).addScaledVector(dir, -0.03);
  const lensMat = new THREE.MeshBasicMaterial();
  const face = add(new THREE.CircleGeometry(0.018, 40), lensMat, 0, 0);
  face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  face.position.copy(lens).addScaledVector(dir, 0.0004);
  const R = 0.016;
  const beamMat = new THREE.MeshBasicMaterial({ color: "#000", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), DEMO.face)] });
  stage.renderer.localClippingEnabled = true;
  const beam = add(new THREE.CylinderGeometry(R, R, reach + 0.04, 40, 1, true), beamMat, 0, 0);
  beam.quaternion.copy(along);
  beam.position.copy(lens).addScaledVector(dir, (reach + 0.04) / 2);
  beam.renderOrder = 4;
  const spread = R / Math.abs(dir.x); // ลำแสงเฉียง รอยบนแคโทดจึงยืดในแนวตั้ง

  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0032, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color("#58d0ff").multiplyScalar(1.8) }), MAX);
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  group.add(cloud);

  type Electron = { y: number; z: number; s: number; v: number; wait: number };
  const swarm: Electron[] = Array.from({ length: MAX }, () => ({ y: 0, z: 0, s: 0, v: 0, wait: Math.random() * 1.6 }));
  type Shot = { y: number; z: number; wait: number; d: number; mesh: THREE.Mesh; e: Electron | null };
  let shots: Shot[] = [];
  const packetMat = new THREE.MeshBasicMaterial();
  let packet: THREE.BufferGeometry = new THREE.BufferGeometry();
  let state: PhotoState | null = null;

  const spotAt = (r: number) => {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * r;
    return { y: Math.sin(a) * d * spread, z: Math.cos(a) * d * R };
  };
  const clear = () => {
    shots.forEach((x) => group.remove(x.mesh));
    shots = [];
  };

  const mtx = new THREE.Matrix4();
  const place = (i: number, e: Electron | null) => {
    if (e) mtx.makeTranslation(-DEMO.face + e.s * DEMO.face * 2, DEMO.y + e.y, e.z);
    else mtx.makeScale(0, 0, 0);
    cloud.setMatrixAt(i, mtx);
  };

  /** แสงต่อเนื่อง: อิเล็กตรอนเลี้ยวกลับเมื่อพลังงานจลน์ไม่พอเอาชนะความต่างศักย์ต้าน */
  function moveSwarm(dt: number, s: PhotoState) {
    const kMax = maxKinetic(LINES[s.line].nm, s.metal);
    if (!s.power || !s.electrons || kMax <= 0) return false;
    const alive = Math.round(MAX * s.intensity);
    const acc = (SPEED * SPEED * s.volts) / 2;
    swarm.forEach((e, i) => {
      if (i >= alive) return place(i, null);
      if (e.wait > 0) {
        e.wait -= dt;
        if (e.wait > 0) return place(i, null);
        Object.assign(e, spotAt(1), { s: 0, v: SPEED * Math.sqrt(kMax * (s.fastest ? 1 : 0.04 + 0.96 * Math.random())) });
      } else {
        e.s += e.v * dt + (acc * dt * dt) / 2;
        e.v += acc * dt;
      }
      if (e.s >= 1 || e.s < 0) {
        e.wait = 0.02 + Math.random() * 0.25;
        return place(i, null);
      }
      place(i, e);
    });
    return true;
  }

  /** ยิงทีละโฟตอน: ชนแล้วอิเล็กตรอนหลุดก็ต่อเมื่อ hf มากกว่า W */
  function moveShots(dt: number, s: PhotoState) {
    if (!shots.length) return false;
    const extra = photonEnergy(LINES[s.line].nm) - s.knownW;
    for (let i = 0; i < MAX; i++) place(i, null);
    shots = shots.filter((x, i) => {
      if (x.e) {
        x.e.s += x.e.v * dt;
        if (x.e.s >= 1) return false;
        place(i, x.e);
        return true;
      }
      if (x.wait > 0) {
        x.wait -= dt;
        return true;
      }
      x.d += 0.3 * dt;
      x.mesh.visible = true;
      x.mesh.position.copy(lens).addScaledVector(dir, x.d);
      x.mesh.position.y += x.y;
      x.mesh.position.z += x.z;
      // ถึงแคโทดเมื่อหัวขบวนแตะผิวโลหะ
      if (x.d < reach - PACKET / 2) return true;
      group.remove(x.mesh);
      onHit(extra > 0);
      if (extra <= 0) return false;
      x.e = { y: x.y, z: x.z, s: 0, v: SPEED * Math.sqrt(extra), wait: 0 };
      return true;
    });
    return true;
  }

  return {
    group,
    apply(next: PhotoState) {
      const prev = state;
      state = { ...next };
      group.visible = next.view !== "table";
      const line = LINES[next.line];
      const tint = new THREE.Color(line.color).multiplyScalar(line.label === "UV" ? 0.6 : 1);
      const steady = next.view === "model" && next.power;
      beam.visible = steady;
      beamMat.color.copy(tint).multiplyScalar(0.06 + 0.16 * next.intensity);
      lensMat.color.copy(tint).multiplyScalar(steady ? 1.6 : next.view === "photon" ? 0.5 : 0.08);
      const v = next.view === "model" ? next.volts : 0;
      signs[0].draw(-v);
      signs[1].draw(v);
      if (!prev || prev.line !== next.line) {
        packet.dispose();
        packet = makePacket(line.nm);
        packetMat.color.copy(new THREE.Color(line.color)).multiplyScalar(2.2);
      }
      if (prev && (prev.view !== next.view || prev.line !== next.line || prev.knownW !== next.knownW)) clear();
    },
    fire(count: number) {
      for (let i = 0; i < count && shots.length < MAX; i++) {
        const mesh = new THREE.Mesh(packet, packetMat);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        mesh.visible = false;
        mesh.renderOrder = 6;
        group.add(mesh);
        shots.push({ ...(count === 1 ? { y: 0, z: 0 } : spotAt(0.8)), wait: i * 0.16, d: 0, mesh, e: null });
      }
    },
    move(dt: number) {
      if (!state || state.view === "table") return false;
      const on = state.view === "model" ? moveSwarm(dt, state) : moveShots(dt, state);
      cloud.visible = on;
      cloud.instanceMatrix.needsUpdate = true;
      return on;
    },
  };
}

const PACKET = 0.05;
/** ขบวนคลื่นแทนโฟตอนหนึ่งตัว ความยาวคลื่นที่วาดยาวขึ้นตามความยาวคลื่นจริง (ขยายหลายหมื่นเท่า) */
function makePacket(nm: number) {
  const points = Array.from({ length: 121 }, (_, i) => {
    const x = (i / 120 - 0.5) * PACKET;
    return new THREE.Vector3(x, 0.009 * Math.exp(-((x / (PACKET * 0.24)) ** 2)) * Math.sin((x / (nm * 2e-5)) * Math.PI * 2), 0);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, 0.0011, 8);
}

/** เครื่องหมายประจุบนขั้ว จำนวนเพิ่มตามขนาดความต่างศักย์ */
function makeSigns() {
  const c = document.createElement("canvas");
  c.width = 100;
  c.height = 520;
  const g = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return {
    tex,
    draw(v: number) {
      g.fillStyle = "#3a414d";
      g.fillRect(0, 0, 100, 520);
      const n = v === 0 ? 0 : Math.min(5, Math.ceil((Math.abs(v) / V_LIMIT) * 5));
      g.fillStyle = v > 0 ? "#ff8a7a" : "#8fd0ff";
      for (let i = 0; i < n; i++) {
        const y = 260 + (i - (n - 1) / 2) * 96;
        g.fillRect(20, y - 9, 60, 18);
        if (v > 0) g.fillRect(41, y - 30, 18, 60);
      }
      tex.needsUpdate = true;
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
