/** ฟิสิกส์ของกิจกรรม 17.1–17.6 (ของแข็งและของไหล) หน่วย SI ทั้งหมดถ้าไม่ได้ระบุ */
export const G = 9.8;

// ------------------------------------------------------------------ 17.1 ความเค้นและความเครียดตามยาว
/** สายกีตาร์ E1: ลวดเหล็กกล้าเส้นผ่านศูนย์กลาง 0.254 mm วัดจากท่อนไม้ถึงปมด้าย 50 cm */
export const STRING = { d: 0.254e-3, L0: 0.5, Y: 2.0e11 };
export const AREA = (Math.PI * STRING.d ** 2) / 4;
/** น้ำหนักถุงทรายแต่ละถุง (N) */
export const BAGS = [9.8, 9.6, 10.1, 9.7, 9.9, 10.0];
export const load = (n: number) => BAGS.slice(0, n).reduce((a, b) => a + b, 0);
export const stress = (F: number) => F / AREA;
export const stretch = (F: number) => (stress(F) / STRING.Y) * STRING.L0;

/** ความชันของเส้นตรงผ่านจุดกำเนิดที่ใกล้ทุกจุดที่สุด */
export const slopeOf = (p: { x: number; y: number }[]) => p.reduce((a, q) => a + q.x * q.y, 0) / p.reduce((a, q) => a + q.x * q.x, 0);

// ------------------------------------------------------------------ 17.3 ความตึงผิว
export type Film = "water" | "brine" | "soap";
export const FILMS: Record<Film, { name: string; gamma: number }> = {
  water: { name: "น้ำ", gamma: 0.0728 },
  brine: { name: "น้ำเกลือเข้มข้น", gamma: 0.079 },
  soap: { name: "น้ำยาล้างจานผสมน้ำ", gamma: 0.03 },
};
/** ห่วงวงกลมเส้นผ่านศูนย์กลาง 4.0 cm · แขนคานด้านห่วงยาว y = 15 cm */
export const RING = { r: 0.02, y: 0.15 };
export const RING_EDGE = 2 * 2 * Math.PI * RING.r;
/** มวล (kg) ที่แขวนห่างจุดหมุน x แล้วห่วงหลุดจากผิวพอดี: mgx = Fy */
export const breakMass = (gamma: number, x: number) => (gamma * RING_EDGE * RING.y) / (G * x);
export const gammaFrom = (m: number, x: number) => (m * G * x) / RING.y / RING_EDGE;

// ------------------------------------------------------------------ 17.4 ความหนืด
export type Liquid = "water" | "olive" | "dish" | "castor" | "glycerin";
/** ความหนืดจากตาราง 17.3 ในหนังสือ ยกเว้นน้ำยาล้างจานซึ่งเป็นค่าประมาณ */
export const LIQUIDS: Record<Liquid, { name: string; eta: number; rho: number; color: string; opacity: number }> = {
  water: { name: "น้ำ", eta: 1.005e-3, rho: 998, color: "#8fd0ea", opacity: 0.32 },
  olive: { name: "น้ำมันมะกอก", eta: 84e-3, rho: 911, color: "#a08a08", opacity: 0.55 },
  dish: { name: "น้ำยาล้างจาน", eta: 350e-3, rho: 1030, color: "#17a03c", opacity: 0.5 },
  castor: { name: "น้ำมันละหุ่ง", eta: 985e-3, rho: 961, color: "#e0b83a", opacity: 0.45 },
  glycerin: { name: "กลีเซอรีน", eta: 1412e-3, rho: 1261, color: "#d5dfee", opacity: 0.34 },
};
export const BALL = { r: 0.004, rho: 7800 };
export const DEPTH = 0.5;

/** ความเร่งของลูกเหล็ก: น้ำหนัก − แรงพยุง − แรงหนืด (Schiller–Naumann ใช้ได้ทั้งไหลช้าและเร็ว) รวมมวลของเหลวที่ถูกพาไปด้วย */
function acceleration(v: number, { eta, rho }: { eta: number; rho: number }) {
  const V = (4 / 3) * Math.PI * BALL.r ** 3;
  const Re = (rho * v * 2 * BALL.r) / eta;
  const drag = Re > 1000 ? 0.5 * 0.44 * rho * Math.PI * BALL.r ** 2 * v * v : 6 * Math.PI * eta * BALL.r * v * (1 + 0.15 * Re ** 0.687);
  return (V * (BALL.rho - rho) * G - drag) / (V * (BALL.rho + rho / 2));
}

export type Drop = { t: number; samples: { t: number; s: number; v: number }[]; terminal: number };
/** ปล่อยลูกเหล็กจากผิวของเหลวจนถึงก้นกระบอก — samples ทุก 5 ms */
export function drop(liquid: Liquid): Drop {
  const q = LIQUIDS[liquid];
  const h = 5e-5;
  let s = 0;
  let v = 0;
  let i = 0;
  const samples = [{ t: 0, s, v }];
  while (s < DEPTH) {
    // จุดกึ่งกลาง (RK2)
    const mid = v + (acceleration(v, q) * h) / 2;
    s += mid * h;
    v += acceleration(mid, q) * h;
    if (++i % 100 === 0) samples.push({ t: i * h, s, v });
  }
  samples.push({ t: i * h, s: DEPTH, v });
  return { t: i * h, samples, terminal: v };
}
export function fallen(d: Drop, t: number) {
  if (t >= d.t) return DEPTH;
  const i = Math.min(Math.floor(t / 0.005), d.samples.length - 2);
  const a = d.samples[i];
  const b = d.samples[i + 1];
  return a.s + ((b.s - a.s) * (t - a.t)) / (b.t - a.t);
}

// ------------------------------------------------------------------ 17.5 ความดันในของเหลว
export type Deep = "water" | "brine" | "glycerol";
export const DEEP: Record<Deep, { name: string; rho: number; color: string; opacity: number }> = {
  water: { name: "น้ำ", rho: 1000, color: "#3fa9d8", opacity: 0.4 },
  brine: { name: "น้ำเกลือ", rho: 1100, color: "#4fbfae", opacity: 0.42 },
  glycerol: { name: "กลีเซอรอล", rho: 1260, color: "#d9c77a", opacity: 0.42 },
};
/** แมนอมิเตอร์ใช้น้ำ: ระดับสองแขนต่างกัน (m) เมื่อผิวของเหลวในหลอดวัดอยู่ลึก h */
export const manometer = (rho: number, h: number) => (rho * h) / 1000;
export const pressure = (diff: number) => 1000 * G * diff;

// ------------------------------------------------------------------ 17.6 แรงพยุง
export type Bob = "aluminium" | "steel" | "stone";
export const BOBS: Record<Bob, { name: string; volume: number; rho: number }> = {
  aluminium: { name: "อะลูมิเนียม", volume: 60e-6, rho: 2700 },
  steel: { name: "เหล็ก", volume: 60e-6, rho: 7850 },
  stone: { name: "ก้อนหิน", volume: 90e-6, rho: 2600 },
};
export type Bath = "water" | "brine";
export const BATHS: Record<Bath, { name: string; rho: number }> = { water: { name: "น้ำ", rho: 1000 }, brine: { name: "น้ำเกลือเข้มข้น", rho: 1180 } };
export const weight = (b: Bob) => BOBS[b].volume * BOBS[b].rho * G;
export const buoyancy = (rho: number, submerged: number) => rho * submerged * G;
