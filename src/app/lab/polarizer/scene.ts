import * as THREE from "three";
import { PARALLEL_PASS, SINGLE_PASS, secondPass } from "@/lib/polarizer";
import { createStage } from "../_shared/stage";

/**
 * ฉาก 3 มิติของกิจกรรม 18.1 — กล่องแสง หม้อแปลงโวลต์ต่ำ และแผ่นโพลารอยด์ในวงแหวนหมุนได้
 *
 * แผ่นโพลารอยด์วาดด้วยการ "คูณ" แสงด้านหลัง และตรวจทุกพิกเซลว่าแนวสายตาผ่านแผ่นที่หนึ่งด้วยหรือไม่
 * จึงเห็นมืดเฉพาะส่วนที่แผ่นซ้อนกันจริง ไม่ว่าจะมองจากมุมไหน
 */
export type PolarizerView = "table" | "eye";
export type PolarizerState = {
  power: boolean;
  roomLight: boolean;
  view: PolarizerView;
  sheets: 0 | 1 | 2;
  angle1: number; // มุมที่อ่านจากสเกลของวงแหวน (องศา)
  angle2: number;
  /** แนวโพลาไรซ์ของแผ่นที่สองเทียบกับขีด 0 — แผ่นจริงไม่มีเครื่องหมายบอก นักเรียนต้องหาเอง */
  offset2: number;
};

const AXIS_Y = 0.115;
const BOX_Z = -0.25;
const SHEET_Z = [0, 0.09];
const PARK = [
  [-0.3, 0.12],
  [-0.3, 0.25],
];
const FILM_R = 0.0475;

export async function createPolarizerScene(canvas: HTMLCanvasElement, initial: PolarizerState, onTurn: (sheet: 1 | 2, angle: number) => void) {
  const stage = await createStage(canvas, { glow: true });
  const { scene, camera, controls } = stage;
  const state = { ...initial };
  let part: (name: string) => THREE.Object3D;
  try {
    part = await stage.loadModel("/labs/polarizer.glb");
  } catch (e) {
    stage.dispose();
    throw e;
  }

  // ---------------------------------------------------------------- กล่องแสง + หม้อแปลง + สายไฟ
  const box = part("LightBox");
  box.position.z = BOX_Z;
  const supply = part("Transformer");
  supply.position.set(0.27, 0, -0.1);
  scene.add(box, supply, part("Wires"));

  // แก้วฝ้าหน้ากล่อง: สว่างกลางดวง (เห็นไส้หลอดเป็นจุดจ้า) จางออกที่ขอบ
  const glowTex = stage.track(makeGlowTexture());
  const lampMat = new THREE.MeshBasicMaterial({ map: glowTex, toneMapped: true });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0435, 64), lampMat);
  lens.position.set(0, AXIS_Y, BOX_Z + 0.086);
  scene.add(lens);
  // แสงที่ตกบนโต๊ะ: วาดเป็นวงแสงบวกทับผิวไม้ (ไฟจริงที่อยู่ชิดวงแหวนโลหะจะสะท้อนจ้าเกินไป)
  // ช่วงก่อนถึงแผ่นสว่างคงที่ ช่วงหลังแผ่นหรี่ลงตามแสงที่ผ่านแผ่นโพลารอยด์ได้
  const poolTex = stage.track(makePoolTexture());
  const pool = (z0: number, z1: number, v0: number, v1: number) => {
    const geo = new THREE.PlaneGeometry(0.7, z1 - z0);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > 0.5 ? v0 : v1);
    const mat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: "#000" });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.0006, (z0 + z1) / 2);
    scene.add(m);
    return mat;
  };
  const POOL_START = BOX_Z + 0.09;
  const mid = 1 - (SHEET_Z[0] - POOL_START) / (0.49 - POOL_START);
  const poolNear = pool(POOL_START, SHEET_Z[0], 1, mid);
  const poolFar = pool(SHEET_Z[0], 0.49, mid, 0);
  const spill = new THREE.PointLight("#ffd9a0", 0, 0.3, 1.8);
  spill.position.set(0, AXIS_Y + 0.05, BOX_Z + 0.12);
  scene.add(spill);

  // ---------------------------------------------------------------- แผ่นโพลารอยด์สองชุด
  const dialTex = stage.track(makeDialTexture());
  dialTex.anisotropy = 8;
  const film1Center = new THREE.Vector3();
  const second = { value: PARALLEL_PASS };
  const useFirst = { value: 0 };

  const sheets = [1, 2].map((n) => {
    const group = new THREE.Group();
    const holder = part("Holder").clone(true);
    const rotor = new THREE.Group();
    rotor.position.y = AXIS_Y;
    rotor.add(part("Ring").clone(true));
    const dial = new THREE.Mesh(
      new THREE.RingGeometry(0.0478, 0.0605, 96, 1),
      new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.55, metalness: 0.1 })
    );
    dial.position.z = 0.0056;
    rotor.add(dial);

    const film = new THREE.Mesh(
      new THREE.CircleGeometry(FILM_R, 72),
      new THREE.ShaderMaterial({
        uniforms: {
          single: { value: SINGLE_PASS },
          second,
          useFirst: n === 2 ? useFirst : { value: 0 },
          c1: { value: film1Center },
          r1: { value: FILM_R },
        },
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
        // แผ่นทั้งสองขนานกับระนาบ xy: หาจุดที่แนวสายตาตัดระนาบของแผ่นแรก แล้วดูว่าอยู่ในวงกลมหรือไม่
        fragmentShader: `uniform float single, second, useFirst, r1; uniform vec3 c1; varying vec3 vW;
          void main(){
            vec3 d = vW - cameraPosition;
            float t = abs(d.z) < 1e-5 ? 1e5 : (c1.z - cameraPosition.z)/d.z;
            vec2 h = cameraPosition.xy + d.xy*t - c1.xy;
            float over = useFirst * (1. - smoothstep(r1-.0004, r1+.0004, length(h))) * step(0., t);
            float T = mix(single, second, over);
            gl_FragColor = vec4(T*vec3(.93,1.,.97), 1.);
          }`,
        blending: THREE.CustomBlending,
        blendSrc: THREE.ZeroFactor,
        blendDst: THREE.SrcColorFactor,
        blendEquation: THREE.AddEquation,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
    );
    film.renderOrder = 2 + n;
    // ผิวพลาสติกมันสะท้อนห้องบาง ๆ
    const sheen = new THREE.Mesh(
      new THREE.CircleGeometry(FILM_R, 72),
      new THREE.MeshStandardMaterial({ color: "#000", roughness: 0.12, metalness: 0, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    sheen.position.z = 0.0004;
    sheen.renderOrder = 2.5 + n;
    rotor.add(film, sheen);
    group.add(holder, rotor);
    group.position.set(PARK[n - 1][0], 0, PARK[n - 1][1]);
    group.rotation.y = 0.0;
    scene.add(group);
    // แสงที่กล่องส่งลงโต๊ะไม่ต้องให้ฟิล์มทึบบัง — เงาคิดเฉพาะวงแหวนและขาตั้ง
    film.castShadow = sheen.castShadow = dial.castShadow = false;
    return { n, group, rotor, target: new THREE.Vector3().copy(group.position) };
  });

  // ---------------------------------------------------------------- ปรับตามสถานะ
  const placed = (n: number) => state.sheets >= n;

  function applyLight() {
    const on = state.power;
    lampMat.color.setScalar(on ? 3.4 : 0.14);
    spill.intensity = on ? 0.004 : 0;
    applyPool();
    stage.setRoomLight(state.roomLight);
  }

  function applyPool() {
    const base = state.power ? 0.3 : 0;
    const through = state.sheets === 0 ? 1 : state.sheets === 1 ? SINGLE_PASS : SINGLE_PASS * second.value;
    poolNear.color.set("#ffdca6").multiplyScalar(base);
    poolFar.color.set("#ffdca6").multiplyScalar(base * through);
  }

  function applyAngles() {
    sheets[0].rotor.rotation.z = THREE.MathUtils.degToRad(state.angle1);
    sheets[1].rotor.rotation.z = THREE.MathUtils.degToRad(state.angle2);
    second.value = secondPass(state.angle2 + state.offset2 - state.angle1);
    applyPool();
  }

  const goalPos = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  let flying = false;

  function applyView(now = false) {
    const eye = state.view === "eye";
    const tall = camera.aspect < 1;
    camera.fov = eye ? (tall ? 42 : 32) : tall ? 56 : 32;
    camera.updateProjectionMatrix();
    controls.enabled = !eye;
    controls.minDistance = 0.3;
    controls.maxDistance = 1.25;
    if (eye) {
      goalPos.set(0, AXIS_Y + 0.006, 0.42);
      goalLook.set(0, AXIS_Y, 0);
    } else {
      goalPos.set(-0.42, 0.42, 0.72);
      goalLook.set(0.0, 0.07, -0.02);
    }
    flying = true;
    if (now) {
      camera.position.copy(goalPos);
      controls.target.copy(goalLook);
      camera.lookAt(goalLook);
      flying = false;
    }
    stage.invalidate();
  }

  function applySheets(now = false) {
    for (const s of sheets) {
      if (placed(s.n)) s.target.set(0, 0, SHEET_Z[s.n - 1]);
      else s.target.set(PARK[s.n - 1][0], 0, PARK[s.n - 1][1]);
      if (now) s.group.position.copy(s.target);
    }
    stage.invalidate();
  }

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  stage.onFrame((dt) => {
    let more = false;
    const k = calm ? 1 : 1 - Math.exp(-dt * 6);
    for (const s of sheets) {
      const d = s.group.position.distanceTo(s.target);
      if (d > 0.0003) {
        s.group.position.lerp(s.target, k);
        s.group.position.y = Math.min(0.03, Math.hypot(s.group.position.x - s.target.x, s.group.position.z - s.target.z) * 0.35); // ยกขึ้นแล้ววางลง
        more = true;
      } else s.group.position.copy(s.target);
    }
    if (flying) {
      camera.position.lerp(goalPos, k);
      controls.target.lerp(goalLook, k);
      camera.lookAt(controls.target);
      if (camera.position.distanceTo(goalPos) < 0.0008) flying = false;
      more = true;
    }
    sheets[0].rotor.getWorldPosition(film1Center);
    useFirst.value = 1;
    return more;
  });

  // ---------------------------------------------------------------- จับวงแหวนหมุนด้วยนิ้ว/เมาส์
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  let grab: { n: 1 | 2; last: number } | null = null;

  function polar(e: PointerEvent, s: (typeof sheets)[number]) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -s.group.position.z);
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    const dx = hit.x - s.group.position.x;
    const dy = hit.y - AXIS_Y;
    return { deg: THREE.MathUtils.radToDeg(Math.atan2(dy, dx)), r: Math.hypot(dx, dy) };
  }
  function down(e: PointerEvent) {
    // แผ่นหน้าสุดที่วางอยู่มาก่อน
    for (const s of [...sheets].reverse()) {
      if (!placed(s.n)) continue;
      const p = polar(e, s);
      if (!p || p.r > 0.075) continue;
      grab = { n: s.n as 1 | 2, last: p.deg };
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
      return;
    }
  }
  function move(e: PointerEvent) {
    if (!grab) return;
    const p = polar(e, sheets[grab.n - 1]);
    if (!p || p.r < 0.006) return;
    let d = p.deg - grab.last;
    d -= Math.round(d / 360) * 360;
    grab.last = p.deg;
    const now = grab.n === 1 ? state.angle1 : state.angle2;
    onTurn(grab.n, now + d);
  }
  function up() {
    if (!grab) return;
    grab = null;
    controls.enabled = state.view === "table";
  }
  // จับก่อน OrbitControls จะเริ่มหมุนกล้อง
  canvas.addEventListener("pointerdown", down, { capture: true });
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  applyLight();
  applyAngles();
  applySheets(true);
  stage.onResize(() => applyView(!flying));
  stage.start();
  applyView(true);

  return {
    update(next: PolarizerState) {
      const prev = { ...state };
      Object.assign(state, next);
      if (state.power !== prev.power || state.roomLight !== prev.roomLight) applyLight();
      if (state.sheets !== prev.sheets) applySheets();
      if (state.view !== prev.view) applyView();
      applyAngles();
      stage.invalidate();
    },
    dispose() {
      canvas.removeEventListener("pointerdown", down, { capture: true });
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      stage.dispose();
    },
  };
}

function canvas2d(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

function makeGlowTexture() {
  const [c, g] = canvas2d(512, 512);
  const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  r.addColorStop(0, "#fffdf5");
  r.addColorStop(0.22, "#fff3d4");
  r.addColorStop(0.6, "#f6cf8c");
  r.addColorStop(1, "#b5793a");
  g.fillStyle = r;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** วงแสงบนโต๊ะ: แคบและจ้าใกล้กล่อง (บนสุดของภาพ) บานออกและจางลงเมื่อไกล */
function makePoolTexture() {
  const [c, g] = canvas2d(256, 256);
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const far = y / 255;
    const half = 0.12 + far * 0.62;
    const down = Math.min(1, far / 0.14) * Math.pow(1 - far, 1.5);
    for (let x = 0; x < 256; x++) {
      const u = Math.abs(x - 127.5) / 127.5 / half;
      const v = Math.exp(-u * u * 2.6) * down * 255;
      img.data.set([v, v, v, 255], (y * 256 + x) * 4);
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

/** หน้าปัด 0–360° ขีดละ 5° เลขทุก 30° — หมุนไปกับวงแหวน อ่านค่าที่หัวลูกศรแดงด้านบน */
function makeDialTexture() {
  const S = 1536;
  const [c, g] = canvas2d(S, S);
  g.fillStyle = "#f4f2ea";
  g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  g.fillStyle = "#14161c";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "700 62px 'Barlow Semi Condensed', system-ui, sans-serif";
  for (let a = 0; a < 360; a += 5) {
    g.save();
    // วงแหวนหมุนทวนเข็มเมื่อมุมเพิ่ม ค่าที่อยู่บนสุดจึงต้องเรียงตามเข็ม
    g.rotate((a * Math.PI) / 180);
    const big = a % 30 === 0;
    g.fillRect(big ? -4 : -2, -S / 2, big ? 8 : 4, big ? 62 : a % 10 === 0 ? 46 : 30);
    if (big) g.fillText(String(a), 0, -S / 2 + 103);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
