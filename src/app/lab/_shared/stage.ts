import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/**
 * เวทีร่วมของห้องทดลองเสมือน — ห้องแล็บและโต๊ะไม้ที่เรนเดอร์จาก Blender (tools/blender/lab_room.py)
 * หน่วยเมตร · ผิวโต๊ะคือ y = 0 · ผู้เรียนยืนด้าน +z หันหน้าไปทางกระดาน (-z)
 *
 * วาดภาพเฉพาะตอนมีอะไรเปลี่ยน (invalidate) เพื่อไม่ให้มือถือร้อนและกินแบตขณะนักเรียนนั่งคำนวณ
 *
 * depth / centerZ: ขยายโต๊ะตามแนวลึก สำหรับการทดลองที่ต้องใช้ระยะยาว
 * glow: วาดในช่วงความสว่างจริง (HDR) แล้วค่อยแปลงเป็นสีหน้าจอ — จำเป็นกับฉากที่แสงผ่านแผ่นกรอง
 */
export async function createStage(canvas: HTMLCanvasElement, { glow = false, depth = 1, centerZ = 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 30);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.485;

  let composer: EffectComposer | null = null;
  if (glow) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.5, 1));
    composer.addPass(new OutputPass());
  }

  const loaded: { dispose: () => void }[] = [];
  let disposed = false;
  let raf = 0;

  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    observer?.disconnect();
    canvas.removeEventListener("inset", resize);
    controls.dispose();
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) (m as THREE.Material).dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    loaded.forEach((t) => t.dispose());
    composer?.passes.forEach((p) => p.dispose());
    composer?.dispose();
    renderer.dispose();
  }

  let observer: ResizeObserver | null = null;
  const textures = new THREE.TextureLoader();
  let room: THREE.Texture;
  let wood: THREE.Texture;
  try {
    [room, wood] = await Promise.all([textures.loadAsync("/labs/room.jpg"), textures.loadAsync("/labs/wood.jpg")]);
  } catch (e) {
    dispose();
    throw e;
  }
  loaded.push(room, wood);
  room.mapping = THREE.EquirectangularReflectionMapping;
  room.colorSpace = wood.colorSpace = THREE.SRGBColorSpace;
  wood.anisotropy = 8;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(room);
  pmrem.dispose();
  loaded.push(env);
  scene.environment = env.texture;
  scene.background = room;
  // จุดที่ถ่ายภาพห้องหันกระดานไว้กลางภาพ — หมุนให้กระดานอยู่ทาง -z
  scene.backgroundRotation.y = scene.environmentRotation.y = Math.PI / 2;

  // แสงหลัก: หลอดบนเพดานและหน้าต่างด้านซ้าย
  const ceiling = new THREE.DirectionalLight("#fff6e8", 1.7);
  ceiling.position.set(-0.55, 1.5, centerZ + 0.55);
  ceiling.target.position.z = centerZ;
  ceiling.castShadow = true;
  ceiling.shadow.mapSize.set(2048, 2048);
  ceiling.shadow.radius = 5;
  ceiling.shadow.bias = -0.0004;
  ceiling.shadow.normalBias = 0.002;
  const half = 0.75 * Math.max(1, depth * 0.72);
  Object.assign(ceiling.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.3, far: 3.5 });
  scene.add(ceiling, ceiling.target);

  // ลายไม้หนึ่งภาพกินความลึก 1 เมตร โต๊ะที่ลึกกว่านั้นต่อลายแบบกลับด้านจึงไม่เห็นรอยต่อ
  wood.wrapT = THREE.MirroredRepeatWrapping;
  wood.repeat.y = depth;
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.04, depth),
    [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 2 ? { map: wood, roughness: 0.42 } : { color: "#5b3118", roughness: 0.5 }))
  );
  table.position.set(0, -0.02, centerZ);
  table.receiveShadow = true;
  scene.add(table);

  function setRoomLight(on: boolean) {
    ceiling.intensity = on ? 1.7 : 0.05;
    scene.environmentIntensity = on ? 0.9 : 0.12;
    scene.backgroundIntensity = on ? 0.85 : 0.07;
    invalidate();
  }

  /** มุมขยายระดับอะตอม: ซ่อนห้องกับโต๊ะ เหลือพื้นสีเดียว (null = กลับมาที่ห้อง) */
  function setVoid(color: string | null) {
    scene.background = color ? new THREE.Color(color) : room;
    table.visible = color === null;
    invalidate();
  }

  // ---------------------------------------------------------------- วนวาดเมื่อจำเป็น
  const frameFns: ((dt: number) => boolean | void)[] = [];
  const resizeFns: ((aspect: number) => void)[] = [];
  let before = 0;
  function frame(now: number) {
    raf = 0;
    const dt = Math.min((now - before) / 1000, 0.1);
    before = now;
    let more = controls.enabled && controls.update();
    for (const f of frameFns) if (f(dt)) more = true;
    if (composer) composer.render();
    else renderer.render(scene, camera);
    if (more) invalidate();
  }
  function invalidate() {
    if (disposed || raf) return;
    if (performance.now() - before > 100) before = performance.now() - 16;
    raf = requestAnimationFrame(frame);
  }
  controls.addEventListener("change", invalidate);

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    // แผงควบคุมซ้อนอยู่บนภาพ — จัดฉากให้อยู่กลางส่วนที่ไม่ถูกบัง (data-inset = บน ขวา ล่าง)
    const [top, right, bottom] = (canvas.dataset.inset ?? "0 0 0").split(" ").map(Number);
    const freeW = Math.max(w - right, w * 0.3);
    const freeH = Math.max(h - top - bottom, h * 0.2);
    camera.aspect = freeW / freeH;
    camera.setViewOffset(freeW, freeH, 0, -top, w, h);
    resizeFns.forEach((f) => f(camera.aspect));
    invalidate();
  }

  async function loadModel(url: string) {
    const gltf = await new GLTFLoader().loadAsync(url);
    const parts = new Map<string, THREE.Object3D>();
    for (const o of [...gltf.scene.children]) {
      parts.set(o.name, o);
      o.traverse((m) => {
        if (m instanceof THREE.Mesh) m.castShadow = m.receiveShadow = true;
      });
    }
    return (name: string) => {
      const o = parts.get(name);
      if (!o) throw new Error(`ไม่พบชิ้นส่วน ${name} ใน ${url}`);
      return o;
    };
  }

  return {
    scene,
    camera,
    controls,
    renderer,
    loadModel,
    setRoomLight,
    setVoid,
    invalidate,
    dispose,
    track: <T extends { dispose: () => void }>(x: T) => (loaded.push(x), x),
    onFrame: (f: (dt: number) => boolean | void) => void frameFns.push(f),
    onResize: (f: (aspect: number) => void) => void resizeFns.push(f),
    /** เรียกหลังประกอบฉากเสร็จ */
    start() {
      observer = new ResizeObserver(resize);
      observer.observe(canvas);
      canvas.addEventListener("inset", resize);
      resize();
    },
  };
}

export type Stage = Awaited<ReturnType<typeof createStage>>;
