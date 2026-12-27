import type { Metadata } from "next";
import PolarizerLab from "./PolarizerLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: แผ่นโพลารอยด์ (กิจกรรม 18.1)",
  description: "หมุนแผ่นโพลารอยด์ 3 มิติหน้ากล่องแสง สังเกตความสว่าง และวัดมุมระหว่างตำแหน่งสว่างที่สุดกับมืดที่สุด",
};

export default function PolarizerLabPage() {
  return <PolarizerLab />;
}
