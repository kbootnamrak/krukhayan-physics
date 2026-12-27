import type { Metadata } from "next";
import WireForceLab from "./WireForceLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: แรงกระทำต่อลวดตัวนำในสนามแม่เหล็ก (กิจกรรม 15.2)",
  description: "เปิดกระแสผ่านลวดระหว่างขั้วแม่เหล็ก แล้วดูทิศที่ลวดเคลื่อน",
};

export default function Page() {
  return <WireForceLab />;
}
