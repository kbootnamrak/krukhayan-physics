/** ฟิสิกส์ของแลปบทที่ 15 (กิจกรรม 15.1–15.4) — พิกัดเมตร แกน y ชี้ขึ้น ผู้เรียนอยู่ทาง +z */
export type Vec = [number, number, number];

// ------------------------------------------------------------------ 15.1 สนามแม่เหล็กรอบลวดตัวนำ
export type WireShape = "straight" | "loop" | "solenoid";
export const LOOP_R = 0.045;
export const SOLENOID = { r: 0.03, half: 0.05, turns: 9 };

/** แนวลวดเทียบกับกลางแผ่นกระดาษ (กระดาษอยู่ที่ y = 0) เรียงตามทิศที่กระแสไหลเมื่อยังไม่กลับขั้ว */
export function wirePath(shape: WireShape): Vec[] {
  if (shape === "straight") return [[0, -0.073, 0], [0, 0.125, 0]];
  if (shape === "loop") {
    const gap = 0.14; // เว้นช่องเล็ก ๆ ด้านล่างให้ต่อสายไฟ
    return Array.from({ length: 65 }, (_, i) => {
      const a = -Math.PI / 2 + gap + ((2 * Math.PI - 2 * gap) * i) / 64;
      return [LOOP_R * Math.cos(a), LOOP_R * Math.sin(a), 0] as Vec;
    });
  }
  const { r, half, turns } = SOLENOID;
  const n = turns * 24;
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * turns * i) / n;
    return [-half + (2 * half * i) / n, r * Math.sin(a), r * Math.cos(a)] as Vec;
  });
}

/** กฎของบีโอต์–ซาวาร์ตแบบรวมทีละท่อน (หน่วยเทียบ ใช้ดูทิศและความแรงสัมพัทธ์) */
export function fieldAt(path: Vec[], [px, py, pz]: Vec): Vec {
  const b: Vec = [0, 0, 0];
  if (path.length === 2) {
    // ลวดตรงยาวมาก: วนรอบลวดและแปรผกผันกับระยะ
    const d2 = Math.max(px * px + pz * pz, 1e-8);
    const s = Math.sign(path[1][1] - path[0][1]) * 2;
    return [(s * pz) / d2, 0, (-s * px) / d2];
  }
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const c = path[i];
    const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
    const rx = px - (a[0] + c[0]) / 2, ry = py - (a[1] + c[1]) / 2, rz = pz - (a[2] + c[2]) / 2;
    const k = 1 / Math.max((rx * rx + ry * ry + rz * rz) ** 1.5, 1e-9);
    b[0] += (dy * rz - dz * ry) * k;
    b[1] += (dz * rx - dx * rz) * k;
    b[2] += (dx * ry - dy * rx) * k;
  }
  return b;
}

// ------------------------------------------------------------------ 15.2 แรงกระทำต่อลวด
/** ทิศที่ลวดเคลื่อน (+1 = ไปทางขวา) · aToB = กระแสจากราง A (ด้านหน้า) ไปราง B (ด้านหลัง) · F = I L × B */
export const rodDirection = (aToB: boolean, fieldUp: boolean): 1 | -1 => (aToB === fieldUp ? 1 : -1);

// ------------------------------------------------------------------ 15.3 / 15.4 แกลแวนอมิเตอร์
/** เข็มตอบสนองแบบสปริงมีความหน่วง — คิดเป็นช่องสเกล (เต็มสเกล 10) */
export function createNeedle() {
  let x = 0;
  let v = 0;
  const w = 16;
  return {
    get value() {
      return x;
    },
    step(target: number, dt: number) {
      v += (w * w * (target - x) - 2 * 0.72 * w * v) * dt;
      x += v * dt;
      if (Math.abs(x) > 10.6) {
        x = Math.sign(x) * 10.6; // ชนหมุดกั้น
        v = 0;
      }
    },
    still: () => Math.abs(x) < 0.03 && Math.abs(v) < 0.05,
  };
}

export type Pole = "N" | "S";
export const COIL_R = 0.0235;
const FLUX = 0.82;
/** ฟลักซ์ผ่านขดลวดเมื่อขั้วแม่เหล็กอยู่ห่างกลางขดลวด d เมตร (d > 0 = อยู่นอก) */
export function coilFlux(d: number, pole: Pole) {
  const u = -d / COIL_R;
  return (pole === "N" ? 1 : -1) * FLUX * 0.5 * (1 + u / Math.sqrt(1 + u * u));
}

/** กระแสจากเครื่องกำเนิดไฟฟ้า (ช่องสเกล) · angle = มุมขดลวดวัดจากระนาบขนานสนาม · rev = รอบ/วินาที */
export function generatorCurrent(angle: number, rev: number, ring: "slip" | "split") {
  const c = Math.cos(angle);
  return 7 * rev * (ring === "slip" ? c : Math.abs(c));
}
