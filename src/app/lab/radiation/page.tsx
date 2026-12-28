import type { Metadata } from "next";
import RadiationLab from "./RadiationLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: รังสีแอลฟา บีตา และแกมมา (แลปเสริม หัวข้อ 20.2)",
  description: "วัดรังสีด้วยเครื่องนับแบบไกเกอร์ ใส่แผ่นกั้น เปลี่ยนระยะ ดูการเบนในสนามแม่เหล็ก แล้วหาว่าสารปริศนาแผ่รังสีชนิดใด",
};

export default function RadiationLabPage() {
  return <RadiationLab />;
}
