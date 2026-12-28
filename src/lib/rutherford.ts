/**
 * แลปเสริม การกระเจิงของอนุภาคแอลฟา (สสวท. ฟิสิกส์ เล่ม 6 หน้า 59–62)
 * ระยะระดับนิวเคลียสเป็นเฟมโตเมตร (1 fm = 10⁻¹⁵ m) พลังงานเป็น MeV
 */
export type FoilId = "gold" | "silver" | "aluminium";
export const FOILS: Record<FoilId, { label: string; z: number; radius: number }> = {
  gold: { label: "ทองคำ (Z = 79)", z: 79, radius: 7.3 },
  silver: { label: "เงิน (Z = 47)", z: 47, radius: 5.9 },
  aluminium: { label: "อะลูมิเนียม (Z = 13)", z: 13, radius: 3.8 },
};
export const FOIL_IDS = Object.keys(FOILS) as FoilId[];
export const ENERGIES = [4, 5.5, 7.7];
export const B_MAX = 150;

const KE2 = 1.44; // ke² (MeV·fm)
/** ระยะใกล้สุดเมื่อพุ่งชนตรง ๆ (fm) */
export const headOn = (foil: FoilId, energy: number) => (2 * FOILS[foil].z * KE2) / energy;
const deg = 180 / Math.PI;
/** มุมเบน (องศา) เมื่อแนวการยิงห่างจากนิวเคลียส b */
export const deflection = (foil: FoilId, energy: number, b: number) => 2 * Math.atan2(headOn(foil, energy), 2 * b) * deg;
/** ระยะใกล้นิวเคลียสที่สุดของแนวการเคลื่อนที่ */
export const closest = (foil: FoilId, energy: number, b: number) => {
  const d = headOn(foil, energy);
  return (d + Math.sqrt(d * d + 4 * b * b)) / 2;
};

/** แนวการเคลื่อนที่ในระนาบ (x ตามแนวยิง) เฉพาะช่วงที่อยู่ในกรอบ ±half */
export function track(foil: FoilId, energy: number, b: number, half: number): [number, number][] {
  const k = 2 * FOILS[foil].z * KE2;
  let x = -20000;
  let y = b;
  let vx = Math.sqrt(2 * (energy - k / Math.hypot(x, y)));
  let vy = 0;
  const out: [number, number][] = [];
  for (let i = 0; i < 20000; i++) {
    const r = Math.hypot(x, y);
    const inside = Math.abs(x) <= half && Math.abs(y) <= half;
    if (inside) out.push([x, y]);
    else if (out.length > 0) break;
    const h = Math.min(inside ? 1.5 : r * 0.02, r * 0.02) / Math.max(Math.hypot(vx, vy), 0.4);
    const a = k / r ** 3;
    const hx = vx + (a * x * h) / 2;
    const hy = vy + (a * y * h) / 2;
    x += hx * h;
    y += hy * h;
    const a2 = k / Math.hypot(x, y) ** 3;
    vx = hx + (a2 * x * h) / 2;
    vy = hy + (a2 * y * h) / 2;
  }
  return out;
}

// ---------------------------------------------------------------- ชุดทดลองบนโต๊ะ
export const ANGLES = [0, 15, 30, 60, 90, 120, 150];
/** จำนวนแอลฟาในลำต่อหนึ่งนาที และจำนวนที่กระเจิงมาที่ 180° ของแผ่นทองคำ (แผ่นหนาประมาณ 1 µm) */
const BEAM = 4.75e7;
const BACK = 3;
/** จำนวนเฉลี่ยที่หัววัดนับได้ใน 1 นาที แปรผกผันกับ sin⁴(θ/2) */
export function perMinute(foil: FoilId, angle: number): number {
  if (angle === 0) return BEAM;
  return (BACK * (FOILS[foil].z / FOILS.gold.z) ** 2) / Math.sin(angle / 2 / deg) ** 4;
}
