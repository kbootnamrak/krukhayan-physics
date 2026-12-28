/**
 * ห้องทดลองเสมือนทั้งหมด — เปิดได้โดยไม่ต้องล็อกอิน
 * เรียงตามลำดับเนื้อหาในหนังสือเรียน: เล่ม 5 (เทอม 1) แล้วเล่ม 6 (เทอม 2)
 */
export type Lab = { href: string; act: string; title: string; chapter: string; note: string; image: string };
export type LabBook = { id: string; title: string; labs: Lab[] };

export const LAB_BOOKS: LabBook[] = [
  {
    id: "book5",
    title: "ฟิสิกส์ เล่ม 5 (เทอม 1)",
    labs: [
      { href: "/lab/wire-field", act: "กิจกรรม 15.1", title: "สนามแม่เหล็กจากกระแสไฟฟ้าผ่านลวดตัวนำ", chapter: "บทที่ 15 แม่เหล็กและไฟฟ้า", note: "โรยผงเหล็กและวางเข็มทิศรอบลวดสามแบบ", image: "/labs/thumb-wire-field.jpg" },
      { href: "/lab/wire-force", act: "กิจกรรม 15.2", title: "แรงกระทำต่อลวดตัวนำในสนามแม่เหล็ก", chapter: "บทที่ 15 แม่เหล็กและไฟฟ้า", note: "กลับทิศกระแสและขั้วแม่เหล็ก แล้วดูทิศที่ลวดเคลื่อน", image: "/labs/thumb-wire-force.jpg" },
      { href: "/lab/induction", act: "กิจกรรม 15.3", title: "กระแสไฟฟ้าเหนี่ยวนำ", chapter: "บทที่ 15 แม่เหล็กและไฟฟ้า", note: "เคลื่อนแม่เหล็กเข้าออกขดลวด แล้วอ่านแกลแวนอมิเตอร์", image: "/labs/thumb-induction.jpg" },
      { href: "/lab/generator", act: "กิจกรรม 15.4", title: "เครื่องกำเนิดไฟฟ้า", chapter: "บทที่ 15 แม่เหล็กและไฟฟ้า", note: "เทียบวงแหวนแยกกับวงแหวนผ่าซีก ได้ไฟฟ้าต่างกันอย่างไร", image: "/labs/thumb-generator.jpg" },
      { href: "/lab/stress", act: "กิจกรรม 17.1", title: "ความเค้นและความเครียดตามยาว", chapter: "บทที่ 17 ของแข็งและของไหล", note: "แขวนถุงทรายดึงสายกีตาร์ อ่านระยะยืด แล้วหามอดุลัสของยังจากกราฟ", image: "/labs/thumb-stress.jpg" },
      { href: "/lab/surface-film", act: "กิจกรรม 17.2", title: "แรงดึงผิวของของเหลว", chapter: "บทที่ 17 ของแข็งและของไหล", note: "เจาะฟิล์มน้ำสบู่ในห่วงด้าย แล้วสังเกตรูปร่างของห่วง", image: "/labs/thumb-surface-film.jpg" },
      { href: "/lab/surface-tension", act: "กิจกรรม 17.3", title: "ความตึงผิวของของเหลว", chapter: "บทที่ 17 ของแข็งและของไหล", note: "เพิ่มมวลทีละน้อยจนห่วงหลุดจากผิวของเหลว แล้วคำนวณความตึงผิว", image: "/labs/thumb-surface-tension.jpg" },
      { href: "/lab/viscosity", act: "กิจกรรม 17.4", title: "ความหนืดของของเหลว", chapter: "บทที่ 17 ของแข็งและของไหล", note: "ปล่อยลูกเหล็กในของเหลวห้าชนิด แล้วเทียบอัตราเร็วและเวลา", image: "/labs/thumb-viscosity.jpg" },
      { href: "/lab/liquid-pressure", act: "กิจกรรม 17.5", title: "ความดันในของเหลว", chapter: "บทที่ 17 ของแข็งและของไหล", note: "จุ่มหลอดแก้วลงในของเหลว อ่านแมนอมิเตอร์ แล้วเขียนกราฟความดัน", image: "/labs/thumb-liquid-pressure.jpg" },
      { href: "/lab/buoyancy", act: "กิจกรรม 17.6", title: "แรงพยุง", chapter: "บทที่ 17 ของแข็งและของไหล", note: "ชั่งวัตถุในอากาศและในของเหลว แล้วเทียบกับน้ำหนักของเหลวที่ล้นออกมา", image: "/labs/thumb-buoyancy.jpg" },
    ],
  },
  {
    id: "book6",
    title: "ฟิสิกส์ เล่ม 6 (เทอม 2)",
    labs: [
      { href: "/lab/polarizer", act: "กิจกรรม 18.1", title: "ความสว่างของแสงเมื่อผ่านแผ่นโพลารอยด์", chapter: "บทที่ 18 คลื่นแม่เหล็กไฟฟ้า", note: "หมุนแผ่นโพลารอยด์ หามุมที่สว่างที่สุดและมืดที่สุด", image: "/labs/thumb-polarizer.jpg" },
      { href: "/lab/rutherford", act: "แลปเสริม หัวข้อ 19.1", title: "การกระเจิงของอนุภาคแอลฟา", chapter: "บทที่ 19 ฟิสิกส์อะตอม", note: "ยิงแอลฟาใส่แผ่นทองคำแบบรัทเทอร์ฟอร์ด นับที่มุมต่าง ๆ และดูการเบนใกล้นิวเคลียส", image: "/labs/thumb-rutherford.jpg" },
      { href: "/lab/spectrum", act: "กิจกรรม 19.1", title: "สเปกตรัมของแก๊สร้อน", chapter: "บทที่ 19 ฟิสิกส์อะตอม", note: "มองหลอดแก๊สผ่านเกรตติง แล้วคำนวณความยาวคลื่น", image: "/labs/thumb-spectrum.jpg" },
      { href: "/lab/bohr", act: "แลปเสริม หัวข้อ 19.1", title: "ระดับพลังงานของอะตอมไฮโดรเจน", chapter: "บทที่ 19 ฟิสิกส์อะตอม", note: "ให้อิเล็กตรอนเปลี่ยนวงโคจรตามทฤษฎีของโบร์ แล้วคำนวณความยาวคลื่นของแสง", image: "/labs/thumb-bohr.jpg" },
      { href: "/lab/photoelectric", act: "แลปเสริม หัวข้อ 19.2", title: "ปรากฏการณ์โฟโตอิเล็กทริก", chapter: "บทที่ 19 ฟิสิกส์อะตอม", note: "วัดความต่างศักย์หยุดยั้ง แล้วหาค่าคงตัวของพลังค์จากกราฟ", image: "/labs/thumb-photoelectric.jpg" },
      { href: "/lab/radiation", act: "แลปเสริม หัวข้อ 20.2", title: "รังสีแอลฟา บีตา และแกมมา", chapter: "บทที่ 20 ฟิสิกส์นิวเคลียร์", note: "วัดรังสีด้วยเครื่องไกเกอร์ ใส่แผ่นกั้น เปลี่ยนระยะ และดูการเบนในสนามแม่เหล็ก", image: "/labs/thumb-radiation.jpg" },
      { href: "/lab/decay", act: "กิจกรรม 20.1 และ 20.2", title: "การสลายและครึ่งชีวิต", chapter: "บทที่ 20 ฟิสิกส์นิวเคลียร์", note: "ทอดลูกบาศก์แต้มสีแทนนิวเคลียส แล้วหาครึ่งชีวิตจากกราฟ", image: "/labs/thumb-decay.jpg" },
    ],
  },
];
