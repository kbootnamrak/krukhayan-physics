/**
 * แลปเสริม รังสีแอลฟา บีตา และแกมมา (สสวท. ฟิสิกส์ เล่ม 6 หัวข้อ 20.2.2 หน้า 134–136)
 *
 * ต้นกำเนิดแต่ละชนิดคิดเฉพาะรังสีหลักที่ผ่านฝาครอบออกมา · ระยะเป็นเซนติเมตร · อัตรานับเป็นครั้งต่อวินาที
 */
export type Ray = "alpha" | "beta" | "gamma";
export const RAYS: Ray[] = ["alpha", "beta", "gamma"];
export const RAY_NAME: Record<Ray, string> = { alpha: "แอลฟา", beta: "บีตา", gamma: "แกมมา" };

export type SourceId = "none" | "am" | "sr" | "co" | "ra" | "x";
type Source = {
  label: string;
  name: string;
  /** อัตรานับที่ระยะ 3 cm เมื่อไม่มีแผ่นกั้น (รวมประสิทธิภาพของหัววัดแล้ว) */
  rate: Partial<Record<Ray, number>>;
  /** พลังงานของแอลฟา และพลังงานสูงสุดของบีตา (MeV) */
  alpha?: number;
  beta?: number;
  /** สัมประสิทธิ์การลดทอนรังสีแกมมาในตะกั่ว (ต่อ cm) */
  lead?: number;
};
export const SOURCES: Record<SourceId, Source> = {
  none: { label: "ไม่มีต้นกำเนิด", name: "", rate: {} },
  am: { label: "อะเมริเซียม-241", name: "Am-241", rate: { alpha: 90 }, alpha: 5.49 },
  sr: { label: "สตรอนเชียม-90", name: "Sr-90", rate: { beta: 140 }, beta: 2.28 },
  co: { label: "โคบอลต์-60", name: "Co-60", rate: { gamma: 120 }, lead: 0.66 },
  ra: { label: "เรเดียม-226", name: "Ra-226", rate: { alpha: 80, beta: 80, gamma: 60 }, alpha: 4.78, beta: 1.5, lead: 0.8 },
  // สารปริศนา = ซีเซียม-137
  x: { label: "สาร X", name: "X", rate: { beta: 100, gamma: 70 }, beta: 0.514, lead: 1.2 },
};
export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];

export type AbsorberId = "none" | "paper" | "aluminium" | "lead";
/** thick = ความหนา (cm) · mass = ความหนาเชิงมวล (g/cm²) */
export const ABSORBERS: Record<AbsorberId, { label: string; thick: number; mass: number }> = {
  none: { label: "ไม่มี", thick: 0, mass: 0 },
  paper: { label: "กระดาษ", thick: 0.01, mass: 0.008 },
  aluminium: { label: "อะลูมิเนียม 5 mm", thick: 0.5, mass: 1.35 },
  lead: { label: "ตะกั่ว 2 cm", thick: 2, mass: 22.7 },
};
export const ABSORBER_IDS = Object.keys(ABSORBERS) as AbsorberId[];

export const D_MIN = 3;
export const D_MAX = 30;
export const COUNT_SECONDS = 10;
/** รังสีพื้นหลังจากธรรมชาติ */
export const BACKGROUND = 0.4;
/** ระยะไกลสุดของแอลฟาในอากาศ (ตาราง 20.4: 3–5 cm) */
export const ALPHA_RANGE = 3.9;

const AIR = 0.0012;
const betaMu = (max: number) => 17 / max ** 1.14; // cm²/g
const betaRange = (max: number) => (max < 0.8 ? 0.407 * max ** 1.38 : 0.542 * max - 0.133); // g/cm²

/** สัดส่วนของรังสีที่ผ่านอากาศและแผ่นกั้นไปถึงระยะ d */
export function transmission(ray: Ray, source: SourceId, absorber: AbsorberId, d: number): number {
  const s = SOURCES[source];
  const a = ABSORBERS[absorber];
  if (ray === "alpha") return a.mass > 0 ? 0 : 1 / (1 + Math.exp((d - ALPHA_RANGE) / 0.12));
  if (ray === "beta") {
    const mass = a.mass + AIR * d;
    return mass >= betaRange(s.beta ?? 1) ? 0 : Math.exp(-betaMu(s.beta ?? 1) * mass);
  }
  if (absorber === "lead") return Math.exp(-(s.lead ?? 1) * a.thick);
  return absorber === "aluminium" ? 0.93 : 1;
}

/** อัตรานับเฉลี่ยที่หัววัด (ครั้งต่อวินาที) แปรผกผันกับกำลังสองของระยะ และรวมรังสีพื้นหลัง */
export function countRate(source: SourceId, absorber: AbsorberId, d: number): number {
  const { rate } = SOURCES[source];
  return BACKGROUND + RAYS.reduce((sum, r) => sum + (rate[r] ?? 0) * transmission(r, source, absorber, d), 0) * (D_MIN / d) ** 2;
}

/** สุ่มจำนวนครั้งที่นับได้เมื่อค่าเฉลี่ยเป็น mean (การแจกแจงปัวซง) */
export function poisson(mean: number, random = Math.random): number {
  // ค่าเฉลี่ยมากใช้การแจกแจงปกติแทน ผลเท่ากันแต่ไม่ต้องวนหลายล้านรอบ
  if (mean > 1000) return Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())));
  let left = mean;
  let n = 0;
  while (left > 0) {
    const part = Math.min(left, 30);
    left -= part;
    const floor = Math.exp(-part);
    for (let p = random(); p > floor; p *= random()) n++;
  }
  return n;
}

// ---------------------------------------------------------------- สนามแม่เหล็ก
export const FIELDS = [0, 0.01, 0.03, 0.5, 1] as const;
export const fieldLabel = (b: number) => (b === 0 ? "ไม่มีสนาม" : b < 0.1 ? `${b * 1000} mT` : `${b.toFixed(1)} T`);

/** รัศมีความโค้ง r = p/qB (เมตร) · energy = พลังงานจลน์ (MeV) */
export function radius(ray: "alpha" | "beta", energy: number, b: number): number {
  const rest = ray === "alpha" ? 3727.4 : 0.511;
  const p = Math.sqrt(energy * energy + 2 * energy * rest); // MeV/c
  return p / 299.79 / (ray === "alpha" ? 2 : 1) / b;
}

/** บีตาจากต้นกำเนิดเดียวกันมีพลังงานต่างกันตั้งแต่น้อยไปถึงค่าสูงสุด */
export const betaEnergy = (max: number, random = Math.random) => max * (0.18 + 0.62 * ((random() + random()) / 2));

/**
 * ตำแหน่งหลังเคลื่อนที่ได้ระยะ s ในสนาม เริ่มจากจุดกำเนิดพุ่งขึ้น (+y)
 * into = สนามพุ่งเข้าหาจอ → ประจุบวกเบนไปทางซ้าย (−x) ตามรูป 20.7
 */
export function path(ray: Ray, energy: number, b: number, into: boolean, s: number): [number, number] {
  if (ray === "gamma" || b === 0) return [0, s];
  const r = radius(ray, energy, b);
  const side = (ray === "alpha" ? -1 : 1) * (into ? 1 : -1);
  return [side * r * (1 - Math.cos(s / r)), r * Math.sin(s / r)];
}
