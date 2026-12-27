import * as THREE from "three";

/**
 * ท่าทางการกลิ้งของลูกบาศก์ 50 ลูก จำลองฟิสิกส์ไว้ล่วงหน้าใน Blender (tools/blender/dice_throws.py)
 * ไฟล์เป็น int16 เรียง [แบบ][เฟรม][ลูก][x y z qx qy qz qw]
 *
 * ไฟล์กำหนดแค่ "การเคลื่อนที่" ไม่ได้กำหนดผล: ทุกครั้งที่ทอด แต่ละลูกถูกสุ่มวางหน้าใหม่ 1 ใน 24 ท่า
 * ที่เป็นไปได้ของลูกบาศก์อย่างอิสระ หน้าแต้มสีจึงหงายด้วยโอกาส 1/6 ต่อหน้าเสมอ
 */
export const DICE = 50;
export const FRAMES = 62;
export const FPS = 30;
const STRIDE = 7;
const PER_THROW = FRAMES * DICE * STRIDE;

export type Pose = { p: THREE.Vector3; q: THREE.Quaternion };

export async function loadThrows() {
  const res = await fetch("/labs/throws.bin");
  if (!res.ok) throw new Error(`throws.bin ${res.status}`);
  const data = new Int16Array(await res.arrayBuffer());
  const count = Math.floor(data.length / PER_THROW);
  if (!count) throw new Error("throws.bin ว่าง");

  const p2 = new THREE.Vector3();
  const q2 = new THREE.Quaternion();
  const read = (o: number, p: THREE.Vector3, q: THREE.Quaternion) => {
    p.set(data[o], data[o + 1], data[o + 2]).divideScalar(32767);
    q.set(data[o + 3], data[o + 4], data[o + 5], data[o + 6]).normalize();
  };
  return {
    count,
    pose(variant: number, slot: number, frame: number, out: Pose) {
      const f = Math.min(Math.max(frame, 0), FRAMES - 1);
      const f0 = Math.floor(f);
      const at = (n: number) => variant * PER_THROW + (n * DICE + slot) * STRIDE;
      read(at(f0), out.p, out.q);
      if (f > f0) {
        read(at(f0 + 1), p2, q2);
        out.p.lerp(p2, f - f0);
        out.q.slerp(q2, f - f0);
      }
      return out;
    },
  };
}

/** 24 ท่าของลูกบาศก์ */
export const CUBE_ROTATIONS: THREE.Quaternion[] = (() => {
  const list: THREE.Quaternion[] = [];
  const h = Math.PI / 2;
  for (const [x, z] of [[0, 0], [h, 0], [2 * h, 0], [3 * h, 0], [0, h], [0, 3 * h]]) {
    for (let k = 0; k < 4; k++) {
      list.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), k * h)));
    }
  }
  return list;
})();

/** จำนวนเต็มสุ่ม 0..n-1 แบบไม่ลำเอียง */
export function randomInt(n: number): number {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

export function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
