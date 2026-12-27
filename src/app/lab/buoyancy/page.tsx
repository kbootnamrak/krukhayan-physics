import type { Metadata } from "next";
import BuoyancyLab from "./BuoyancyLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: แรงพยุง (กิจกรรม 17.6)",
  description: "ชั่งวัตถุในอากาศและในของเหลว แล้วเทียบกับน้ำหนักของเหลวที่ล้นออกมา",
};

export default function Page() {
  return <BuoyancyLab />;
}
