import * as THREE from "three";
import { FREE, LEVELS, absorb, energy, light, wavelength } from "@/lib/bohr";
import { createBench } from "../_shared/bench";
import { wavePacket } from "../_shared/counter";
import { solid } from "../_shared/glass";

/**
 * อะตอมไฮโดรเจนตามแบบจำลองของโบร์ รัศมีวงโคจรเป็นสัดส่วน n² (รูป 19.9)
 * ขนาดนิวเคลียส อิเล็กตรอน และอัตราเร็ว ไม่ตามสัดส่วน
 */
export type BohrView = "whole" | "inner";
export type BohrState = { view: BohrView };
/** photon = พลังงานของโฟตอนที่ปล่อยหรือยิงเข้าไป (eV) */
export type BohrEvent = { kind: "emit" | "absorb" | "pass" | "move"; from: number; to: number; photon: number };

const A0 = 0.0045;
const radius = (n: number) => (n === FREE ? 0.4 : A0 * n * n);

export async function createBohrScene(canvas: HTMLCanvasElement, initial: BohrState, onEvent: (e: BohrEvent) => void) {
  const stage = await createBench(
    canvas,
    {
      whole: { pos: [0, 0.34, 0.27], look: [0, 0, 0.018], hfov: 53, max: 0.8 },
      inner: { pos: [0, 0.09, 0.075], look: [0, 0, 0.002], hfov: 48, min: 0.06, max: 0.6 },
    },
    initial.view,
    { model: null, glow: true }
  );
  const { scene, camera } = stage;
  stage.setVoid("#0d1730");

  const nucleus = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 32, 20), solid("#ff5b45", 0.4));
  (nucleus.material as THREE.MeshStandardMaterial).emissive.set("#7a1a10");
  const electron = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color("#5fdcff").multiplyScalar(1.7) }));
  scene.add(nucleus, electron);

  const rings = LEVELS.map((n) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(radius(n), 0.00035 + 0.00008 * n, 10, 160).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#5a6c94" }));
    scene.add(m);
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 64;
    const ink = c.getContext("2d")!;
    ink.font = "600 40px sans-serif";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.lineWidth = 8;
    ink.strokeStyle = "#060a16";
    ink.strokeText(`n = ${n}`, 80, 32);
    ink.fillStyle = "#dfe8ff";
    ink.fillText(`n = ${n}`, 80, 32);
    const map = stage.track(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(stage.track(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, sizeAttenuation: false })));
    tag.scale.set(0.075, 0.03, 1);
    tag.position.set(radius(n) * 0.8, 0, radius(n) * 0.6);
    tag.renderOrder = 5;
    scene.add(tag);
    return { n, m, tag };
  });

  // ---------------------------------------------------------------- สถานะของอิเล็กตรอน
  let n = 1;
  let r = radius(1);
  let turn = 0.6;
  let move: { from: number; t: number } | null = null;
  type Photon = { mesh: THREE.Mesh; dir: THREE.Vector3; left: number; hit: (() => void) | null };
  let photons: Photon[] = [];

  const size = () => THREE.MathUtils.clamp(camera.position.length() / 0.43, 0.2, 1.4);
  const spot = () => new THREE.Vector3(Math.cos(turn) * r, 0, Math.sin(turn) * r);
  const mark = () => rings.forEach((g) => g.m.material.color.set(g.n === n ? "#5fdcff" : "#5a6c94"));

  function go(to: number) {
    move = { from: r, t: 0 };
    n = to;
    mark();
    stage.invalidate();
  }

  function photon(ev: number, color: string, at: THREE.Vector3, dir: THREE.Vector3, left: number, hit: Photon["hit"]) {
    // พลังงานมาก ความยาวคลื่นสั้น จึงเห็นลูกคลื่นถี่กว่า
    const k = size();
    const mesh = new THREE.Mesh(wavePacket(0.055 * k, 0.0065 * k, Math.round(THREE.MathUtils.clamp(2 + ev, 3, 14)), 0.0009 * k), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5) }));
    mesh.position.copy(at);
    // หันให้ระนาบคลื่นตั้งรับกล้อง
    mesh.rotation.set(-0.9, 0, 0);
    mesh.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir));
    scene.add(mesh);
    photons.push({ mesh, dir, left, hit });
    stage.invalidate();
  }

  const busy = () => photons.some((p) => p.hit);

  stage.onFrame((dt) => {
    const k = size();
    nucleus.scale.setScalar(k);
    electron.scale.setScalar(k);
    // วงในสุดเล็กกว่านิวเคลียสที่ขยายไว้ ป้ายจึงขึ้นเมื่อซูมเข้าไปแล้ว
    for (const g of rings) g.tag.visible = radius(g.n) > 0.014 * k;
    const wait = photons.some((p) => p.hit);
    if (move) {
      move.t = Math.min(1, move.t + dt / (n === FREE ? 1.1 : 0.55));
      const e = move.t * move.t * (3 - 2 * move.t);
      r = move.from + (radius(n) - move.from) * e;
      if (move.t >= 1) move = null;
    }
    if (n !== FREE && !wait) turn += (dt * 4.2) / Math.pow(Math.max(r / A0, 1), 0.6);
    electron.position.copy(spot());
    electron.visible = n !== FREE || move !== null;
    const speed = 0.36 * k;
    photons = photons.filter((p) => {
      const d = speed * dt;
      p.mesh.position.addScaledVector(p.dir, d);
      p.left -= d;
      if (p.left > 0) return true;
      const { hit } = p;
      p.hit = null;
      stage.remove(p.mesh);
      hit?.();
      return false;
    });
    return n !== FREE || move !== null || photons.length > 0;
  });
  stage.onResize(() => {
    // จอเล็กเหลือพื้นที่ภาพน้อย ป้ายจึงต้องใหญ่ขึ้นเมื่อเทียบกับภาพ
    const [top, , bottom] = (canvas.dataset.inset ?? "0 0 0").split(" ").map(Number);
    const k = THREE.MathUtils.clamp(480 / Math.max(canvas.clientHeight - top - bottom, 1), 1, 2.2);
    for (const g of rings) g.tag.scale.set(0.075 * k, 0.03 * k, 1);
  });
  mark();
  stage.start();

  let view = initial.view;
  return {
    set(s: BohrState) {
      if (s.view !== view) stage.fly((view = s.view));
    },
    recenter: () => stage.fly(),
    /** ย้ายไประดับที่กำหนด โดยไม่มีโฟตอน (กระตุ้นด้วยวิธีอื่น) */
    place(to: number) {
      if (busy() || to === n) return false;
      const from = n;
      if (from === FREE) r = radius(6) * 1.6;
      go(to);
      onEvent({ kind: "move", from, to, photon: 0 });
      return true;
    },
    /** ลงไประดับล่างและปล่อยโฟตอน */
    emit(to: number) {
      if (busy() || n === FREE || to >= n) return false;
      const from = n;
      const ev = energy(from) - energy(to);
      photon(ev, light(wavelength(from, to)).color, spot(), new THREE.Vector3(1, 0, -0.25).normalize(), 0.5 * size() + 0.1, null);
      go(to);
      onEvent({ kind: "emit", from, to, photon: ev });
      return true;
    },
    /** ยิงโฟตอนเข้าไปหาอิเล็กตรอน */
    shoot(ev: number) {
      if (busy() || n === FREE) return false;
      const from = n;
      const to = absorb(n, ev);
      const color = light(1240 / ev).color;
      const dir = new THREE.Vector3(1, 0, 0);
      const run = 0.3 * size();
      photon(ev, color, spot().addScaledVector(dir, -run), dir, run, () => {
        if (to === null) photon(ev, color, spot(), dir, 0.5 * size() + 0.1, null);
        else go(to);
        onEvent({ kind: to === null ? "pass" : "absorb", from, to: to ?? from, photon: ev });
      });
      return true;
    },
    dispose: () => stage.dispose(),
  };
}
