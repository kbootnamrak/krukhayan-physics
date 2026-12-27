import { LAB_BOOKS } from "./labs";

/** ตัวเว็บจริงเท่านั้นที่นับ — เครื่องพัฒนาและหน้าตัวอย่างของ Vercel ไม่นับ */
export const COUNTED_HOST = "phyzix.app";

export type VisitStats = {
  since: string | null;
  total_people: number;
  total_views: number;
  range_people: number;
  days: { day: string; people: number; views: number }[];
  pages: { page: string; views: number }[];
};

/**
 * ย่อที่อยู่หน้าให้เหลือระดับส่วนของเว็บ เช่น /dashboard/courses/<id>/… → /dashboard/courses
 * ไม่ให้รหัสวิชาหรือรหัสงานไปอยู่ในสถิติ
 */
export function pageKey(pathname: string) {
  const [a, b] = pathname.toLowerCase().split("/").filter(Boolean);
  if (!a) return "/";
  return b && (a === "lab" || a === "dashboard") ? `/${a}/${b}` : `/${a}`;
}

const NAMES: Record<string, string> = {
  "/": "หน้าแรก",
  "/login": "เข้าสู่ระบบ",
  "/launch": "หน้าเปิดแอป",
  "/lab": "ห้องทดลองเสมือน (หน้ารวม)",
  "/dashboard": "หน้าหลักหลังล็อกอิน",
  "/dashboard/courses": "รายวิชา",
  "/dashboard/assignments": "งานที่มอบหมาย",
  "/dashboard/quizzes": "แบบทดสอบ",
  "/dashboard/games": "เกมภารกิจ",
  "/dashboard/guide": "แนวข้อสอบ",
  "/dashboard/iot": "เครื่องวัดอุณหภูมิและความชื้น",
  "/dashboard/account": "บัญชีของฉัน",
  "/dashboard/admin": "จัดการวิชา / ปีการศึกษา",
  "/dashboard/visits": "สถิติผู้เข้าเว็บ",
  ...Object.fromEntries(LAB_BOOKS.flatMap((b) => b.labs.map((l) => [l.href, `แลป: ${l.title}`]))),
};
export const pageName = (page: string) => NAMES[page] ?? page;
