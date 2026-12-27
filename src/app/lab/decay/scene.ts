import * as THREE from "three";
import type { Faces } from "@/lib/decay";
import { createStage } from "../_shared/stage";
import { CUBE_ROTATIONS, DICE, FPS, FRAMES, loadThrows, randomInt, shuffled, type Pose } from "./throws";

/**
 * ฉาก 3 มิติของกิจกรรม 20.1 / 20.2 — เทลูกบาศก์แต้มสีจากกล่องลงถาด
 * การกลิ้งมาจากการจำลองฟิสิกส์ใน Blender ส่วนหน้าที่หงายสุ่มใหม่ทุกครั้ง (ดู throws.ts)
 */
export type DiceView = "side" | "top";

const TRAY_X = 0.03;
const CUP_SCALE = 1.15;
const LIFT = 0.55; // วินาที: ยกกล่องและเขย่า
const UP = new THREE.Vector3(0, 1, 0);

type Die = { slot: number; face: THREE.Quaternion; now: Pose; from: Pose; to: Pose; painted: boolean; out: boolean };
const pose = (): Pose => ({ p: new THREE.Vector3(), q: new THREE.Quaternion() });

export async function createDecayScene(canvas: HTMLCanvasElement) {
  const stage = await createStage(canvas);
  const { scene, camera, controls } = stage;
  let part: (name: string) => THREE.Object3D;
  let throws: Awaited<ReturnType<typeof loadThrows>>;
  try {
    [part, throws] = await Promise.all([stage.loadModel("/labs/dice.glb"), loadThrows()]);
  } catch (e) {
    stage.dispose();
    throw e;
  }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const tray = part("Tray");
  tray.position.x = TRAY_X;
  const cup = part("Cup");
  cup.scale.setScalar(CUP_SCALE);
  scene.add(tray, cup);

  const instanced = (name: string) => {
    const src = part(name) as THREE.Mesh;
    const m = new THREE.InstancedMesh(src.geometry, src.material, DICE);
    m.castShadow = name === "DieBody";
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    scene.add(m);
    return m;
  };
  const body = instanced("DieBody");
  const paintTop = instanced("DiePaintTop");
  const paintBottom = instanced("DiePaintBottom");
  const meshes = [body, paintTop, paintBottom];

  // กล่องตอนวางอยู่ กับตอนเท (ปากกล่องหันไปทางถาด)
  const cupIdle = { p: new THREE.Vector3(-0.285, 0, 0.02), q: new THREE.Quaternion() };
  const cupPour = { p: new THREE.Vector3(TRAY_X - 0.125 - 0.03, 0.155, 0), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2) };
  const cupPourInv = cupPour.q.clone().invert();
  cup.position.copy(cupIdle.p);

  let dice: Die[] = [];
  let faces: Faces = 1;
  let removed = 0;
  type Step = { t: number; len: number; run: (k: number, t: number) => void; done: () => void };
  let step: Step | null = null;
  let dead = false;

  /** เล่นหนึ่งช่วงของการเคลื่อนไหว (len วินาที) */
  const play = (len: number, run: Step["run"]) =>
    new Promise<void>((done) => {
      if (dead) return;
      step = { t: 0, len: calm ? Math.min(len, 0.01) : len, run, done };
      stage.invalidate();
    });

  const m4 = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const q = new THREE.Quaternion();
  function draw() {
    dice.forEach((d, i) => {
      m4.compose(d.now.p, q.copy(d.now.q).multiply(d.face), one);
      for (const m of meshes) m.setMatrixAt(i, m4);
    });
    for (const m of meshes) {
      m.count = dice.length;
      m.instanceMatrix.needsUpdate = true;
    }
    paintBottom.visible = faces === 2;
    stage.invalidate();
  }

  const ease = (k: number) => k * k * (3 - 2 * k);

  /** ตำแหน่งเรียงในกล่อง (พิกัดของกล่อง) */
  function restInCup(i: number, out: Pose) {
    const layer = Math.floor(i / 25);
    const c = i % 25;
    out.p.set(((c % 5) - 2) * 0.0205, 0.0135 + layer * 0.0168, (Math.floor(c / 5) - 2) * 0.0205);
    out.q.setFromAxisAngle(UP, Math.sin(i * 12.9898 + layer) * 0.16);
    return out;
  }

  const inCup = pose();
  const atPour = pose();
  /** วางลูกบาศก์ตามกล่อง: k = 0 เรียงในกล่อง, k = 1 ตรงกับเฟรมแรกของการเท */
  function followCup(k: number, variant: number, order: Die[]) {
    order.forEach((d, i) => {
      restInCup(i, inCup);
      if (k > 0) {
        throws.pose(variant, d.slot, 0, atPour);
        atPour.p.x += TRAY_X;
        atPour.p.sub(cupPour.p).applyQuaternion(cupPourInv);
        atPour.q.premultiply(cupPourInv);
        inCup.p.lerp(atPour.p, k);
        inCup.q.slerp(atPour.q, k);
      }
      d.now.p.copy(inCup.p).applyQuaternion(cup.quaternion).add(cup.position);
      d.now.q.copy(cup.quaternion).multiply(inCup.q);
    });
  }

  function setCup(k: number, shake = 0) {
    cup.position.lerpVectors(cupIdle.p, cupPour.p, k);
    cup.position.y += Math.sin(k * Math.PI) * 0.05;
    cup.quaternion.slerpQuaternions(cupIdle.q, cupPour.q, Math.max(0, k * 1.6 - 0.6));
    if (shake) {
      cup.position.x += Math.sin(shake * 62) * 0.006;
      cup.position.y += Math.sin(shake * 47 + 1) * 0.005;
    }
  }

  const alive = () => dice.filter((d) => !d.out);

  /** เก็บลูกบาศก์ที่ยังเหลือกลับเข้ากล่อง */
  async function gather(speed: number) {
    const list = alive();
    setCup(0);
    list.forEach((d, i) => {
      d.from.p.copy(d.now.p);
      d.from.q.copy(d.now.q);
      restInCup(i, d.to).p.add(cupIdle.p);
    });
    await play(0.55 / speed, (k) => {
      list.forEach((d, i) => {
        const e = ease(Math.min(1, Math.max(0, k * 1.35 - (i / list.length) * 0.35)));
        d.now.p.lerpVectors(d.from.p, d.to.p, e);
        d.now.p.y += Math.sin(e * Math.PI) * 0.12;
        d.now.q.slerpQuaternions(d.from.q, d.to.q, e);
      });
    });
  }

  let onTray = false;
  const api = {
    /** เริ่มชุดใหม่: ลูกบาศก์ n ลูกอยู่ในกล่อง */
    reset(n: number, f: Faces) {
      faces = f;
      removed = 0;
      onTray = false;
      setCup(0);
      dice = Array.from({ length: n }, (_, i) => ({ slot: i, face: CUBE_ROTATIONS[randomInt(24)], now: pose(), from: pose(), to: pose(), painted: false, out: false }));
      followCup(0, 0, dice);
      draw();
    },

    /** ทอดลูกบาศก์ที่เหลือทั้งหมด คืนจำนวนลูกที่หงายหน้าแต้มสี */
    async roll(speed = 1): Promise<number> {
      if (onTray) await gather(speed);
      const list = alive();
      const variant = randomInt(throws.count);
      const slots = shuffled(DICE);
      const end = pose();
      list.forEach((d, i) => {
        d.slot = slots[i];
        d.face = CUBE_ROTATIONS[randomInt(24)];
        throws.pose(variant, d.slot, FRAMES - 1, end);
        const up = UP.clone().applyQuaternion(d.face).applyQuaternion(end.q).y;
        d.painted = faces === 2 ? Math.abs(up) > 0.9 : up > 0.9;
      });
      await play(LIFT / speed, (k, t) => {
        setCup(ease(k), k < 0.85 ? t * speed : 0);
        followCup(ease(k), variant, list);
      });
      await play((FRAMES - 1) / FPS / speed, (k) => {
        for (const d of list) {
          throws.pose(variant, d.slot, k * (FRAMES - 1), d.now);
          d.now.p.x += TRAY_X;
        }
        setCup(1 - ease(Math.min(1, k * 3)));
      });
      onTray = true;
      return list.filter((d) => d.painted).length;
    },

    /** คัดลูกที่หงายหน้าแต้มสีออกไปเรียงข้างถาด */
    async takeOut(speed = 1) {
      const list = alive().filter((d) => d.painted);
      for (const d of list) {
        const i = removed++;
        d.from.p.copy(d.now.p);
        d.to.p.set(0.267 + (i % 4) * 0.021, 0.008, -0.095 + Math.floor(i / 4) * 0.021);
      }
      await play(0.5 / speed, (k) => {
        for (const d of list) {
          d.now.p.lerpVectors(d.from.p, d.to.p, ease(k));
          d.now.p.y += Math.sin(k * Math.PI) * 0.07;
        }
      });
      for (const d of list) d.out = true;
    },

    setView(v: DiceView) {
      view = v;
      aim();
    },

    dispose() {
      dead = true;
      stage.dispose();
    },
  };

  // ---------------------------------------------------------------- กล้อง
  let view: DiceView = "side";
  const goal = new THREE.Vector3();
  const look = new THREE.Vector3();
  let flying = false;
  function aim(now = false) {
    // ให้เห็นทั้งกล่อง ถาด และแถวลูกที่คัดออก (กว้างราว 0.72 ม.) ทั้งจอตั้งและจอนอน
    camera.fov = 32;
    camera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(16));
    const d = view === "top" ? Math.max(0.21 / tan, 0.235 / (tan * camera.aspect)) : Math.max(0.225 / tan, 0.4 / (tan * camera.aspect));
    look.set(view === "top" ? TRAY_X : -0.01, 0.01, 0);
    goal.copy(view === "top" ? new THREE.Vector3(0, 1, 0.02) : new THREE.Vector3(0, 0.9, 0.44)).normalize().multiplyScalar(d).add(look);
    controls.minDistance = 0.25;
    controls.maxDistance = Math.max(1.4, d * 1.1);
    flying = true;
    if (now || calm) {
      camera.position.copy(goal);
      controls.target.copy(look);
      flying = false;
    }
    stage.invalidate();
  }
  controls.addEventListener("start", () => (flying = false));

  stage.onFrame((dt) => {
    if (flying) {
      const k = 1 - Math.exp(-dt * 6);
      camera.position.lerp(goal, k);
      controls.target.lerp(look, k);
      if (camera.position.distanceTo(goal) < 0.001) flying = false;
    }
    if (step) {
      const s = step;
      s.t += dt;
      const k = Math.min(1, s.t / s.len);
      s.run(k, s.t);
      draw();
      if (k >= 1) {
        step = null;
        s.done();
      }
    }
    return flying || step !== null;
  });

  stage.setRoomLight(true);
  stage.onResize(() => aim(true));
  stage.start();
  return api;
}

export type DecayScene = Awaited<ReturnType<typeof createDecayScene>>;
