import type { Metadata } from "next";
import Breadcrumbs from "../../Breadcrumbs";

/**
 * แนวข้อสอบกลางภาค ฟิสิกส์ 6 (ว33206) — เปิดได้หลังล็อกอิน (ลิงก์จากหน้าหลัก)
 * บอกหัวข้อ สูตร และจุดที่ต้องระวัง — ห้ามใส่โจทย์จริง ตัวเลขในโจทย์ หรือเฉลย
 */
export const metadata: Metadata = {
  title: "แนวข้อสอบกลางภาค ฟิสิกส์ 6 · KruKhayan Physics",
  description: "หัวข้อ สูตร และจุดที่ต้องทบทวน ก่อนสอบกลางภาค ฟิสิกส์ 6 (ว33206) ม.6",
};

type Topic = {
  title: string;
  count: string;
  color: string;
  points: string[];
  formulas: string[];
  warn?: string;
};

const TOPICS: Topic[] = [
  {
    title: "คลื่นแม่เหล็กไฟฟ้า สเปกตรัม และโพลาไรเซชัน",
    count: "~9 ข้อ",
    color: "var(--trace-cyan)",
    points: [
      "แนวคิดของแมกซ์เวลล์: คลื่นแม่เหล็กไฟฟ้าเกิดขึ้นได้อย่างไร",
      "ทิศของสนามไฟฟ้า สนามแม่เหล็ก และทิศที่คลื่นเคลื่อนที่ สัมพันธ์กันอย่างไร",
      "เรียงสเปกตรัมคลื่นแม่เหล็กไฟฟ้าตามความถี่และความยาวคลื่นให้ได้ทั้งสองทาง",
      "สมบัติที่คลื่นแม่เหล็กไฟฟ้าทุกชนิดมีเหมือนกันเมื่ออยู่ในสุญญากาศ",
      "การนำคลื่นแต่ละชนิดไปใช้ประโยชน์ ทั้งด้านการแพทย์ การสื่อสาร และชีวิตประจำวัน",
      "แสงไม่โพลาไรส์กับแสงโพลาไรส์ต่างกันอย่างไร และแผ่นโพลารอยด์ทำหน้าที่อะไร",
    ],
    formulas: ["c = fλ", "c = 3 × 10⁸ m/s"],
    warn: "ความถี่สูง = ความยาวคลื่นสั้น อย่าจำสลับกัน",
  },
  {
    title: "การสื่อสารด้วยคลื่นแม่เหล็กไฟฟ้า",
    count: "~6 ข้อ",
    color: "var(--trace-magenta)",
    points: [
      "คลื่นหรือตัวกลางที่ใช้ในระบบสื่อสารและอุปกรณ์แต่ละแบบ",
      "ระบบ AM กับ FM ต่างกันที่การเปลี่ยนแปลงส่วนใดของคลื่นพาหะ",
      "สัญญาณแอนะล็อกกับสัญญาณดิจิทัล: ลักษณะ ข้อดี และข้อจำกัด",
      "คำนวณความถี่หรือความยาวคลื่นของแสง",
    ],
    formulas: ["f = c / λ"],
    warn: "แปลงนาโนเมตรเป็นเมตรก่อนแทนค่า (1 nm = 10⁻⁹ m)",
  },
  {
    title: "สมมติฐานของพลังค์ วัตถุดำ และสเปกตรัม",
    count: "~5 ข้อ",
    color: "var(--trace-yellow)",
    points: [
      "วัตถุดำคืออะไรในความหมายของฟิสิกส์",
      "พลังงานของคลื่นแม่เหล็กไฟฟ้าตามสมมติฐานของพลังค์",
      "สเปกตรัมต่อเนื่องกับสเปกตรัมเส้นต่างกันอย่างไร แต่ละแบบเกิดจากแหล่งกำเนิดใด",
      "ทบทวนสมบัติของรังสีชนิดต่าง ๆ เช่น อำนาจทะลุผ่าน และการเบนในสนามแม่เหล็ก",
    ],
    formulas: ["E = nhf"],
  },
  {
    title: "แบบจำลองอะตอมของโบร์และอะตอมไฮโดรเจน",
    count: "~6 ข้อ",
    color: "var(--trace-lime)",
    points: [
      "แบบจำลองของโบร์ต่างจากของรัทเทอร์ฟอร์ดอย่างไร",
      "ความหมายของเลขควอนตัม n สถานะพื้น และสถานะกระตุ้น",
      "รัศมีวงโคจรและระดับพลังงานขึ้นกับ n อย่างไร",
      "อิเล็กตรอนเปลี่ยนระดับพลังงานแล้วเกิดเส้นสเปกตรัมได้อย่างไร และอนุกรมต่าง ๆ ของไฮโดรเจน",
    ],
    formulas: ["rₙ ∝ n²", "Eₙ = −13.6 / n² eV", "hf = |ΔE|"],
    warn: "ผลต่างพลังงานมาก → ความถี่สูง → ความยาวคลื่นสั้น",
  },
  {
    title: "ทวิภาวะของคลื่นและอนุภาค",
    count: "~4 ข้อ",
    color: "var(--trace-cyan)",
    points: [
      "สมมติฐานของเดอบรอยล์เสนอว่าอย่างไร",
      "ความยาวคลื่นเดอบรอยล์สัมพันธ์กับโมเมนตัมอย่างไร และทำไมวัตถุขนาดใหญ่จึงไม่เห็นสมบัติคลื่น",
      "แยกให้ออกว่าปรากฏการณ์ใดแสดงว่า “แสงเป็นอนุภาค” และปรากฏการณ์ใดแสดงว่า “อนุภาคเป็นคลื่น”",
    ],
    formulas: ["λ = h / p", "p = mv"],
  },
  {
    title: "ปรากฏการณ์โฟโตอิเล็กทริก",
    count: "~10 ข้อ",
    color: "var(--trace-magenta)",
    points: [
      "เงื่อนไขที่ทำให้อิเล็กตรอนหลุดจากผิวโลหะ",
      "ความหมายของฟังก์ชันงานและความถี่ขีดเริ่ม และค่าทั้งสองขึ้นกับอะไร",
      "เปลี่ยน “ความถี่แสง” กับเปลี่ยน “ความเข้มแสง” ให้ผลต่างกันอย่างไร",
      "ความต่างศักย์หยุดยั้งกับพลังงานจลน์สูงสุดของโฟโตอิเล็กตรอน",
      "อ่านกราฟพลังงานจลน์สูงสุดกับความถี่แสง",
      "คำนวณพลังงานโฟตอนและพลังงานจลน์สูงสุด ทั้งหน่วย J และ eV",
    ],
    formulas: ["E = hf = hc / λ", "W = hf₀", "Eₖ(max) = hf − W", "Eₖ(max) = eVₛ"],
    warn: "ดูหน่วยให้ตรงกันก่อนลบ: ใช้ J ทั้งหมด หรือ eV ทั้งหมด (1 eV = 1.6 × 10⁻¹⁹ J)",
  },
];

const TIPS = [
  "หัวข้อที่ออกมากที่สุดคือโฟโตอิเล็กทริกกับคลื่นแม่เหล็กไฟฟ้า ถ้าเวลาน้อยให้เริ่มจากสองเรื่องนี้",
  "ข้อแนวคิดมีมากกว่าข้อคำนวณ ต้องเข้าใจว่า “ทำไม” ไม่ใช่จำแค่สูตร",
  "ฝึกคิดแบบ “กี่เท่า”: ถ้าปริมาณหนึ่งเปลี่ยน อีกปริมาณหนึ่งเปลี่ยนอย่างไร",
  "ฝึกคูณหารเลขยกกำลังให้คล่อง และตรวจเลขชี้กำลังก่อนเลือกคำตอบ",
  "มีเวลาเฉลี่ยข้อละ 1 นาทีครึ่ง ข้อที่ยังคิดไม่ออกให้ข้ามไปก่อนแล้วค่อยกลับมา",
];

function Formula({ children }: { children: string }) {
  return (
    <code className="inline-block rounded-sm border border-slate-300 bg-slate-50 px-2.5 py-1 font-num text-[17px] font-semibold text-slate-900 tnum">
      {children}
    </code>
  );
}

export default function Physics6MidtermGuide() {
  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
        <div className="max-w-4xl mx-auto space-y-8">
          <Breadcrumbs items={[{ label: "หน้าหลัก", href: "/dashboard" }, { label: "แนวข้อสอบกลางภาค ฟิสิกส์ 6" }]} />

          {/* หัวเรื่อง */}
          <section className="rounded-sm border-2 border-porcelain bg-white p-6 sm:p-8 space-y-4">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.08em] text-trace-cyan">
              แนวข้อสอบ · ไม่ใช่เฉลย
            </p>
            <h1 className="font-display text-[clamp(1.9rem,6vw,2.75rem)] font-bold leading-tight text-slate-900">
              กลางภาค ฟิสิกส์ 6
              <span className="block text-slate-600 text-[0.55em] font-semibold mt-1">ว33206 · มัธยมศึกษาปีที่ 6</span>
            </h1>
            <p className="text-slate-700 max-w-2xl">
              สรุปหัวข้อที่ออกสอบ สูตรที่ต้องใช้ และจุดที่ต้องระวัง เอาไว้ทบทวนก่อนสอบ
            </p>
            <dl className="grid grid-cols-3 gap-3 pt-2">
              {[
                ["เวลา", "60", "นาที"],
                ["ปรนัย", "40", "ข้อ"],
                ["คะแนนเต็ม", "40", "คะแนน"],
              ].map(([label, n, unit]) => (
                <div key={label} className="rounded-sm border border-slate-200 bg-slate-50 px-3 py-3">
                  <dt className="text-sm text-slate-500">{label}</dt>
                  <dd>
                    <span className="font-num text-3xl font-semibold text-slate-900 tnum">{n}</span>{" "}
                    <span className="text-sm text-slate-600">{unit}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-slate-600">สอบวันที่ 8 มกราคม 2570 · เวลา 08.30–09.30 น.</p>
          </section>

          {/* หัวข้อ */}
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold text-slate-900">
              หัวข้อที่ออกสอบ <span className="text-slate-500 font-semibold">· ปรนัย 4 ตัวเลือก</span>
            </h2>
            <ol className="space-y-4">
              {TOPICS.map((t, i) => (
                <li
                  key={t.title}
                  className="relative rounded-sm border-2 border-slate-200 bg-white p-5 sm:p-6 pl-6 sm:pl-7 space-y-3"
                >
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: t.color }} />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900">
                      <span className="font-num text-slate-500 mr-2 tnum">{i + 1}.</span>
                      {t.title}
                    </h3>
                    <span className="text-sm text-slate-500 whitespace-nowrap">{t.count}</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-slate-700 marker:text-slate-400">
                    {t.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap gap-2">
                    {t.formulas.map((f) => (
                      <Formula key={f}>{f}</Formula>
                    ))}
                  </div>
                  {t.warn && (
                    <p className="rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      ⚠️ {t.warn}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>

          {/* เคล็ดลับ */}
          <section className="rounded-sm border-2 border-porcelain bg-white p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-xl font-bold text-slate-900">เคล็ดลับเตรียมสอบ</h2>
            <ul className="space-y-2 text-slate-700">
              {TIPS.map((t) => (
                <li key={t} className="flex gap-2.5">
                  <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-trace-lime" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className="text-center text-sm text-slate-500 pb-4">ครูขยัน · ตั้งใจทบทวน สู้ ๆ นะ 💪</p>
        </div>
    </div>
  );
}
