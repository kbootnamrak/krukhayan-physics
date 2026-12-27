import type { Metadata } from "next";
import PhotoelectricLab from "./PhotoelectricLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: ปรากฏการณ์โฟโตอิเล็กทริก (แลปเสริม หัวข้อ 19.2)",
  description: "ฉายแสงความถี่ต่าง ๆ ลงบนโลหะ วัดความต่างศักย์หยุดยั้ง แล้วหาค่าคงตัวของพลังค์และฟังก์ชันงานจากกราฟ",
};

export default function PhotoelectricLabPage() {
  return <PhotoelectricLab />;
}
