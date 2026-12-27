import type { Metadata } from "next";
import TensionLab from "./TensionLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: ความตึงผิวของของเหลว (กิจกรรม 17.3)",
  description: "เพิ่มมวลทีละน้อยจนห่วงหลุดจากผิวของเหลว แล้วคำนวณความตึงผิว",
};

export default function Page() {
  return <TensionLab />;
}
