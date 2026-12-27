import type { Metadata } from "next";
import GeneratorLab from "./GeneratorLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: เครื่องกำเนิดไฟฟ้า (กิจกรรม 15.4)",
  description: "หมุนขดลวดในสนามแม่เหล็ก เปรียบเทียบไฟฟ้ากระแสสลับกับกระแสตรง",
};

export default function Page() {
  return <GeneratorLab />;
}
