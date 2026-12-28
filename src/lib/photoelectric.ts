/**
 * ฟิสิกส์ของแลปเสริม ปรากฏการณ์โฟโตอิเล็กทริก (สสวท. ฟิสิกส์ เล่ม 6 หัวข้อ 19.2)
 *
 * E_k(max) = hf − W = eV_s · กระแสอิ่มตัวขึ้นกับความเข้มแสงอย่างเดียว
 * ความต่างศักย์เป็นลบ = ต่อกลับขั้ว (ต้านโฟโตอิเล็กตรอน)
 */
export const PLANCK = 6.626e-34; // ค่าที่หนังสือใช้
export const E_CHARGE = 1.602e-19;
const LIGHT_SPEED = 2.998e8;

/** เส้นสว่างของหลอดไอปรอทที่แผ่นกรองแสงเลือกออกมา */
export const LINES = [
  { nm: 313, label: "UV", color: "#6a3df0" },
  { nm: 365, label: "UV", color: "#6f35ff" },
  { nm: 405, label: "ม่วง", color: "#7b2cff" },
  { nm: 436, label: "น้ำเงิน", color: "#2447ff" },
  { nm: 546, label: "เขียว", color: "#45ff2a" },
  { nm: 578, label: "เหลือง", color: "#ffd21a" },
] as const;

/** ความถี่ในหน่วย 10¹⁴ Hz */
export const frequency = (nm: number) => LIGHT_SPEED / (nm * 1e-9) / 1e14;

/** ฟังก์ชันงาน (eV) ห้าค่าแรกจากตาราง 19.2 หน้า 86 */
export const WORK_TABLE = [
  { name: "ซีเซียม", symbol: "Cs", w: 2.1 },
  { name: "โพแทสเซียม", symbol: "K", w: 2.3 },
  { name: "โซเดียม", symbol: "Na", w: 2.4 },
  { name: "แบเรียม", symbol: "Ba", w: 2.6 },
  { name: "แคลเซียม", symbol: "Ca", w: 2.9 },
] as const;

/** โลหะปริศนาของแคโทด — นักเรียนหาฟังก์ชันงานแล้วเทียบตารางเอง */
export type MetalId = "A" | "B" | "C";
const METALS: Record<MetalId, (typeof WORK_TABLE)[number]["symbol"]> = { A: "K", B: "Cs", C: "Ca" };
export const METAL_IDS = Object.keys(METALS) as MetalId[];
export const metalOf = (id: MetalId) => WORK_TABLE.find((m) => m.symbol === METALS[id])!;

/** พลังงานของโฟตอนหนึ่งตัว hf (eV) */
export const photonEnergy = (nm: number) => (PLANCK * frequency(nm) * 1e14) / E_CHARGE;

/** พลังงานจลน์สูงสุดของโฟโตอิเล็กตรอน (eV) — ไม่เกิน 0 แปลว่าไม่มีอิเล็กตรอนหลุดออกมา */
export const maxKinetic = (nm: number, metal: MetalId) => photonEnergy(nm) - metalOf(metal).w;

export const V_LIMIT = 2.5;
const SATURATION = 8; // µA ที่ความเข้ม 100%

/** กระแสที่ไมโครแอมมิเตอร์อ่านได้ (µA ทศนิยม 2 ตำแหน่ง) */
export function current(nm: number, metal: MetalId, intensity: number, volts: number): number {
  const over = maxKinetic(nm, metal) + volts;
  if (maxKinetic(nm, metal) <= 0 || over <= 0) return 0;
  return Math.round(SATURATION * intensity * (1 - Math.exp(-2 * over)) * 100) / 100;
}

/** h (หน่วย 10⁻³⁴ J·s) จากความชันของกราฟ V_s–f ที่อ่านเป็นโวลต์ต่อ 10¹⁴ Hz */
export const planckFromSlope = (slope: number) => slope * E_CHARGE * 1e20;

/** ระยะห่างเฉลี่ยแบบ RMS (V) ระหว่างจุดกับเส้น V_s = slope·(f − f0) */
export function misfit(points: { f: number; v: number }[], slope: number, f0: number): number {
  return Math.sqrt(points.reduce((s, p) => s + (p.v - slope * (p.f - f0)) ** 2, 0) / points.length);
}

/** เส้นกราฟ I–V หนึ่งเงื่อนไข วาดเฉพาะช่วงแรงดันที่นักเรียนหมุนผ่านแล้ว (lo ถึง hi) */
export type Curve = { metal: MetalId; line: number; intensity: number; lo: number; hi: number };
type Setting = { power: boolean; metal: MetalId; line: number; intensity: number; volts: number };
const same = (a: Omit<Curve, "lo" | "hi">, b: Omit<Curve, "lo" | "hi">) => a.metal === b.metal && a.line === b.line && a.intensity === b.intensity;
export const MAX_CURVES = 4;

/** ต่อเส้นกราฟตามการหมุนแรงดัน เส้นของเงื่อนไขปัจจุบันอยู่ท้ายสุดเสมอ เส้นก่อนหน้าเก็บไว้เทียบถ้ายาวพอ */
export function trace(curves: Curve[], prev: Setting, next: Setting): Curve[] {
  if (!next.power) return curves;
  const old = curves.find((c) => same(c, next));
  const seen = [next.volts, ...(old ? [old.lo, old.hi] : []), ...(prev.power && same(prev, next) ? [prev.volts] : [])];
  const { metal, line, intensity } = next;
  return [...curves.filter((c) => c !== old && c.hi - c.lo >= 0.3), { metal, line, intensity, lo: Math.min(...seen), hi: Math.max(...seen) }].slice(-MAX_CURVES);
}
