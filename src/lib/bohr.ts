/** แลปเสริม ระดับพลังงานของอะตอมไฮโดรเจนตามทฤษฎีของโบร์ (สสวท. ฟิสิกส์ เล่ม 6 หน้า 66–76) */
export const LEVELS = [1, 2, 3, 4, 5, 6];
/** n = 0 หมายถึงอิเล็กตรอนหลุดออกจากอะตอมแล้ว */
export const FREE = 0;
export const energy = (n: number) => (n === FREE ? 0 : -13.6 / (n * n));
const RYDBERG = 1.0974e7;
/** ความยาวคลื่น (nm) ของแสงที่ปล่อยเมื่อเปลี่ยนจากระดับ from ลงไป to */
export const wavelength = (from: number, to: number) => 1e9 / (RYDBERG * (1 / to ** 2 - 1 / from ** 2));

export const PHOTONS = [1.89, 2.55, 5, 10.2, 11, 12.09, 12.75, 14];
/** ผลของโฟตอนพลังงาน e ต่ออะตอมที่ระดับ n: ระดับใหม่ หรือ null ถ้าไม่ถูกดูดกลืน */
export function absorb(n: number, e: number): number | null {
  if (n === FREE) return null;
  if (e >= -energy(n)) return FREE;
  return LEVELS.find((m) => m > n && Math.abs(energy(m) - energy(n) - e) < 0.011) ?? null;
}

export type Light = { color: string; name: string; visible: boolean };
export function light(nm: number): Light {
  if (nm < 400) return { color: "#b9a6ff", name: "อัลตราไวโอเลต", visible: false };
  if (nm > 700) return { color: "#c4705a", name: "อินฟราเรด", visible: false };
  if (nm > 600) return { color: "#ff4f3d", name: "แดง", visible: true };
  if (nm > 470) return { color: "#3fd6ff", name: "น้ำเงินเขียว", visible: true };
  if (nm > 420) return { color: "#6f78ff", name: "น้ำเงินม่วง", visible: true };
  return { color: "#ab62ff", name: "ม่วง", visible: true };
}
