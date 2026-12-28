import type { Metadata } from "next";
import BohrLab from "./BohrLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: ระดับพลังงานของอะตอมไฮโดรเจน (แลปเสริม หัวข้อ 19.1)",
  description: "ให้อิเล็กตรอนเปลี่ยนวงโคจรตามทฤษฎีอะตอมของโบร์ ดูแสงที่ปล่อยและดูดกลืน แล้วคำนวณความยาวคลื่นอนุกรมบัลเมอร์",
};

export default function BohrLabPage() {
  return <BohrLab />;
}
