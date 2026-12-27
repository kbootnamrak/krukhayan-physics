import type { Metadata } from "next";
import FilmLab from "./FilmLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: แรงดึงผิวของของเหลว (กิจกรรม 17.2)",
  description: "เจาะฟิล์มน้ำสบู่ในห่วงด้าย แล้วสังเกตรูปร่างของห่วง",
};

export default function Page() {
  return <FilmLab />;
}
