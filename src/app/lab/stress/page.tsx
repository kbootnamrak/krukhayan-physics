import type { Metadata } from "next";
import StressLab from "./StressLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: ความเค้นและความเครียดตามยาว (กิจกรรม 17.1)",
  description: "แขวนถุงทรายดึงสายกีตาร์ อ่านระยะยืด แล้วหามอดุลัสของยังจากกราฟ",
};

export default function Page() {
  return <StressLab />;
}
