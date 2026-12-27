import type { Metadata } from "next";
import PressureLab from "./PressureLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: ความดันในของเหลว (กิจกรรม 17.5)",
  description: "จุ่มหลอดแก้วลงในของเหลว อ่านแมนอมิเตอร์ แล้วเขียนกราฟความดัน",
};

export default function Page() {
  return <PressureLab />;
}
