import type { Metadata } from "next";
import ViscosityLab from "./ViscosityLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: ความหนืดของของเหลว (กิจกรรม 17.4)",
  description: "ปล่อยลูกเหล็กในของเหลวห้าชนิด แล้วเทียบอัตราเร็วและเวลา",
};

export default function Page() {
  return <ViscosityLab />;
}
