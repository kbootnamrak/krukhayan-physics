/**
 * กิจกรรม 20.1 สถานการณ์จำลองการสลาย และ 20.2 สถานการณ์จำลองครึ่งชีวิต (สสวท. ฟิสิกส์ เล่ม 6)
 *
 * ลูกบาศก์ 1 ลูก = นิวเคลียส 1 นิวเคลียส · หงายหน้าแต้มสี = สลาย · ทอด 1 ครั้ง = เวลาผ่านไป 1 หน่วย
 */

export const THROWS = 5;
export const SET_SIZES = [30, 40, 50] as const;
export const START_COUNT = 40;
export const ROUNDS = 3;
export const LEVELS = [20, 10, 5] as const;

export type Faces = 1 | 2;

export const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;

/** ค่าเฉลี่ยจำนวนที่เหลือหลังทอดครั้งที่ 0, 1, 2, … ของทุกรอบ (รอบที่หมดก่อนนับเป็น 0) */
export function averageRemaining(rounds: number[][]): number[] {
  const len = Math.max(...rounds.map((r) => r.length));
  return Array.from({ length: len }, (_, i) => mean(rounds.map((r) => r[i] ?? 0)));
}

/** จำนวนครั้งที่ทอดเมื่อเส้นกราฟลงมาถึงระดับที่กำหนด (ลากเส้นตรงระหว่างจุด) */
export function crossing(avg: number[], level: number): number | null {
  for (let i = 1; i < avg.length; i++) {
    if (avg[i] <= level && avg[i - 1] > level) return i - 1 + (avg[i - 1] - level) / (avg[i - 1] - avg[i]);
  }
  return null;
}

/** ค่าที่กราฟ (เส้นตรงระหว่างจุด) ณ จำนวนครั้ง x */
export function valueAt(avg: number[], x: number): number {
  const i = Math.min(Math.floor(x), avg.length - 1);
  const next = avg[i + 1] ?? avg[i];
  return avg[i] + (next - avg[i]) * (x - i);
}

/** ครึ่งชีวิตตามทฤษฎี หน่วยเป็นจำนวนครั้งที่ทอด: (1 − p)ⁿ = 1/2 */
export function theoryHalfLife(faces: Faces): number {
  return Math.LN2 / -Math.log(1 - faces / 6);
}

/** อ่านตัวเลขที่นักเรียนพิมพ์ — ว่างหรือไม่ใช่ตัวเลขได้ null */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}
