import type { Metadata } from "next";
import InductionLab from "./InductionLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: กระแสไฟฟ้าเหนี่ยวนำ (กิจกรรม 15.3)",
  description: "เคลื่อนแท่งแม่เหล็กเข้าออกขดลวด แล้วอ่านแกลแวนอมิเตอร์",
};

export default function Page() {
  return <InductionLab />;
}
