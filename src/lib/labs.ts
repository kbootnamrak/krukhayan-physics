/**
 * ห้องทดลองเสมือนทั้งหมด — เปิดได้โดยไม่ต้องล็อกอิน
 * เรียงตามลำดับเนื้อหาในหนังสือเรียน: เล่ม 5 (เทอม 1) แล้วเล่ม 6 (เทอม 2)
 * เล่มที่ยังไม่มีแลปจะไม่แสดงในหน้ารวม
 */
export type Lab = { href: string; act: string; title: string; chapter: string; note: string; image: string };
export type LabBook = { id: string; title: string; labs: Lab[] };

export const LAB_BOOKS: LabBook[] = [
  { id: "book5", title: "ฟิสิกส์ เล่ม 5 (เทอม 1)", labs: [] },
  {
    id: "book6",
    title: "ฟิสิกส์ เล่ม 6 (เทอม 2)",
    labs: [
      { href: "/lab/polarizer", act: "กิจกรรม 18.1", title: "ความสว่างของแสงเมื่อผ่านแผ่นโพลารอยด์", chapter: "บทที่ 18 คลื่นแม่เหล็กไฟฟ้า", note: "หมุนแผ่นโพลารอยด์ หามุมที่สว่างที่สุดและมืดที่สุด", image: "/labs/thumb-polarizer.jpg" },
      { href: "/lab/spectrum", act: "กิจกรรม 19.1", title: "สเปกตรัมของแก๊สร้อน", chapter: "บทที่ 19 ฟิสิกส์อะตอม", note: "มองหลอดแก๊สผ่านเกรตติง แล้วคำนวณความยาวคลื่น", image: "/labs/thumb-spectrum.jpg" },
      { href: "/lab/photoelectric", act: "แลปเสริม หัวข้อ 19.2", title: "ปรากฏการณ์โฟโตอิเล็กทริก", chapter: "บทที่ 19 ฟิสิกส์อะตอม", note: "วัดความต่างศักย์หยุดยั้ง แล้วหาค่าคงตัวของพลังค์จากกราฟ", image: "/labs/thumb-photoelectric.jpg" },
      { href: "/lab/decay", act: "กิจกรรม 20.1 และ 20.2", title: "การสลายและครึ่งชีวิต", chapter: "บทที่ 20 ฟิสิกส์นิวเคลียร์", note: "ทอดลูกบาศก์แต้มสีแทนนิวเคลียส แล้วหาครึ่งชีวิตจากกราฟ", image: "/labs/thumb-decay.jpg" },
    ],
  },
];
