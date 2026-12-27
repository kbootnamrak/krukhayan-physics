import type { Metadata } from "next";
import DecayLab from "./DecayLab";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน: การสลายและครึ่งชีวิต (กิจกรรม 20.1 และ 20.2)",
  description: "ทอดลูกบาศก์แต้มสี 3 มิติแทนนิวเคลียสกัมมันตรังสี หาค่าคงตัวการสลายและครึ่งชีวิตจากกราฟ",
};

export default function DecayLabPage() {
  return <DecayLab />;
}
