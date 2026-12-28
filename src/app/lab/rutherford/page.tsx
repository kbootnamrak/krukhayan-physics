import type { Metadata } from "next";
import RutherfordLab from "./RutherfordLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: การกระเจิงของอนุภาคแอลฟา (แลปเสริม หัวข้อ 19.1)",
  description: "ยิงอนุภาคแอลฟาใส่แผ่นทองคำ นับที่มุมต่าง ๆ และดูการเบนใกล้นิวเคลียส เทียบแบบจำลองอะตอมของทอมสันกับรัทเทอร์ฟอร์ด",
};

export default function RutherfordLabPage() {
  return <RutherfordLab />;
}
