import type { Metadata } from "next";
import WireFieldLab from "./WireFieldLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: สนามแม่เหล็กจากกระแสไฟฟ้า (กิจกรรม 15.1)",
  description: "โรยผงเหล็กและวางเข็มทิศรอบลวดเส้นตรง ลวดวงกลม และโซเลนอยด์",
};

export default function Page() {
  return <WireFieldLab />;
}
