import type { Metadata } from "next";
import ThemeToggle from "@/app/dashboard/ThemeToggle";
import { ChipMark } from "@/components/PhysicsArt";

/**
 * แนวข้อสอบกลางภาค วิทยาศาสตร์กายภาพ (ฟิสิกส์) 2 (ว30123) ม.6
 * หน้าสาธารณะ ไม่ต้องล็อกอิน — ครูแชร์ลิงก์ให้นักเรียนได้เลย (proxy กันเฉพาะ /dashboard)
 * บอกหัวข้อ สูตร และประเด็นที่ต้องทบทวน — ห้ามใส่โจทย์จริง ตัวเลขในโจทย์ หรือเฉลย
 */
export const metadata: Metadata = {
  title: "แนวข้อสอบกลางภาค วิทย์กายภาพ ม.6 · KruKhayan Physics",
  description: "หัวข้อและประเด็นที่ต้องทบทวน ก่อนสอบกลางภาค วิทยาศาสตร์กายภาพ (ฟิสิกส์) 2 (ว30123) ม.6",
};

type Topic = {
  title: string;
  count: string;
  color: string;
  points: string[];
  keywords: string[];
  formulas?: string[];
  warn?: string;
};

type Unit = { name: string; title: string; count: string; topics: Topic[] };

const UNITS: Unit[] = [
  {
    name: "หน่วยที่ 4",
    title: "ปรากฏการณ์ของคลื่นกล",
    count: "15 ข้อ",
    topics: [
      {
        title: "ความหมายและชนิดของคลื่น",
        count: "~2 ข้อ",
        color: "var(--trace-cyan)",
        points: [
          "คลื่นกลคืออะไร คลื่นพาอะไรไป และอนุภาคของตัวกลางเคลื่อนที่อย่างไร",
          "คลื่นตามขวางกับคลื่นตามยาวต่างกันอย่างไร พร้อมตัวอย่างของแต่ละชนิด",
        ],
        keywords: ["ตัวกลาง", "ตำแหน่งสมดุล", "คลื่นตามขวาง", "คลื่นตามยาว"],
      },
      {
        title: "ส่วนประกอบและอัตราเร็วของคลื่น",
        count: "~7 ข้อ",
        color: "var(--trace-magenta)",
        points: [
          "ความหมายของสันคลื่น ท้องคลื่น แอมพลิจูด ความยาวคลื่น คาบ และความถี่",
          "อ่านรูปคลื่นแล้วนับจำนวนลูกคลื่น",
          "คำนวณอัตราเร็ว ความถี่ และความยาวคลื่น โดยสลับหาได้ทุกตัว",
          "เปลี่ยนคาบเป็นความถี่ และหาจำนวนลูกคลื่นที่ผ่านจุดหนึ่งในเวลาที่กำหนด",
        ],
        keywords: ["สันคลื่น", "ความยาวคลื่น", "คาบ", "ความถี่"],
        formulas: ["v = fλ", "f = 1 / T", "จำนวนลูกคลื่น = f × t"],
        warn: "ถ้าโจทย์ให้คาบ ต้องเปลี่ยนเป็นความถี่ก่อนใช้ v = fλ",
      },
      {
        title: "พฤติกรรมของคลื่น",
        count: "~4 ข้อ",
        color: "var(--trace-yellow)",
        points: [
          "การสะท้อน การหักเห การเลี้ยวเบน และการรวมคลื่น: ดูจากสถานการณ์แล้วบอกได้ว่าเป็นแบบใด",
          "ทิศของคลื่นสะท้อนเมื่อคลื่นตกกระทบในมุมต่าง ๆ",
          "คลื่นน้ำผ่านบริเวณน้ำลึกและน้ำตื้น อัตราเร็วและทิศเปลี่ยนอย่างไร",
          "คลื่นนิ่งเกิดขึ้นได้อย่างไร",
        ],
        keywords: ["การสะท้อน", "การหักเห", "การเลี้ยวเบน", "การรวมคลื่น", "คลื่นนิ่ง"],
        warn: "วาดเส้นปกติทุกครั้งก่อนตอบเรื่องทิศของการหักเห",
      },
      {
        title: "ความถี่ธรรมชาติและการสั่นพ้อง",
        count: "~2 ข้อ",
        color: "var(--trace-lime)",
        points: [
          "ความถี่ธรรมชาติคืออะไร ของลูกตุ้มขึ้นกับอะไร",
          "การสั่นพ้องเกิดขึ้นเมื่อใด และสังเกตได้จากอะไร",
        ],
        keywords: ["ความถี่ธรรมชาติ", "การสั่นพ้อง", "แอมพลิจูด"],
      },
    ],
  },
  {
    name: "หน่วยที่ 5",
    title: "เสียง",
    count: "15 ข้อ",
    topics: [
      {
        title: "ธรรมชาติของเสียง",
        count: "~3 ข้อ",
        color: "var(--trace-cyan)",
        points: [
          "เสียงเป็นคลื่นชนิดใด และต้องอาศัยตัวกลางหรือไม่",
          "อนุภาคของอากาศสั่นอย่างไรเมื่อเสียงผ่าน",
          "ความถี่ของแหล่งกำเนิดเสียงหมายความว่าอย่างไร",
        ],
        keywords: ["คลื่นกล", "ส่วนอัด–ส่วนขยาย", "เฮิรตซ์"],
      },
      {
        title: "อัตราเร็วของเสียงในอากาศ",
        count: "~3 ข้อ",
        color: "var(--trace-magenta)",
        points: [
          "อัตราเร็วของเสียงในอากาศขึ้นกับอะไร",
          "คำนวณอัตราเร็วเสียงจากอุณหภูมิ และคำนวณย้อนกลับหาอุณหภูมิ",
        ],
        keywords: ["อัตราเร็วเสียง", "อุณหภูมิ"],
        formulas: ["v = 331 + 0.6T"],
        warn: "T ในสูตรนี้ใช้หน่วยองศาเซลเซียส ไม่ต้องแปลงเป็นเคลวิน",
      },
      {
        title: "พฤติกรรมและปรากฏการณ์ของเสียง",
        count: "~5 ข้อ",
        color: "var(--trace-yellow)",
        points: [
          "การสะท้อน การหักเห การเลี้ยวเบน และการรวมคลื่นของเสียงในชีวิตประจำวัน",
          "บีตเกิดจากเสียงสองเสียงที่เป็นอย่างไร",
          "เสียงสะท้อนกลับกับเสียงก้องกังวานต่างกันที่ช่วงเวลาเท่าใด",
          "การใช้ประโยชน์จากเสียงและการลดเสียงรบกวน",
        ],
        keywords: ["การสะท้อน", "การหักเห", "บีต", "เสียงก้อง", "อัลตราซาวด์"],
      },
      {
        title: "การได้ยินเสียง",
        count: "~4 ข้อ",
        color: "var(--trace-lime)",
        points: [
          "ช่วงความถี่และช่วงระดับเสียงที่มนุษย์ได้ยิน",
          "อินฟราโซนิกและอัลตราโซนิกคือเสียงช่วงใด",
          "ความดังกับระดับสูงต่ำของเสียงขึ้นกับปริมาณใด",
        ],
        keywords: ["เฮิรตซ์", "เดซิเบล", "อินฟราโซนิก", "อัลตราโซนิก", "ความเข้มเสียง"],
        warn: "ความถี่ → เสียงสูง/ต่ำ ส่วนความเข้ม → เสียงดัง/ค่อย อย่าสลับกัน",
      },
    ],
  },
];

const RULES = [
  "สอบวันที่ 6 มกราคม 2570 · เวลา 13.30–14.15 น. (45 นาที)",
  "ข้อสอบปรนัย 4 ตัวเลือกทั้งหมด ระบายคำตอบที่ถูกที่สุด",
  "ห้ามนำแบบทดสอบออกจากห้องสอบ",
];

const TIPS = [
  "มีทั้งข้อความเข้าใจและข้อคำนวณ สูตรมีไม่กี่สูตร จำให้แม่นแล้วฝึกสลับหาทุกตัวแปร",
  "คำที่คล้ายกันต้องแยกให้ออก: คาบ–ความถี่, หักเห–เลี้ยวเบน, อินฟราโซนิก–อัลตราโซนิก",
  "ฝึกโยงสถานการณ์ในชีวิตจริงเข้ากับชื่อพฤติกรรมของคลื่น",
  "มีเวลาเฉลี่ยข้อละ 1 นาทีครึ่ง ข้อที่ยังคิดไม่ออกให้ข้ามไปก่อนแล้วค่อยกลับมา",
];

export default function ScienceM6MidtermGuide() {
  return (
    <div className="flex-1">
      <header className="relative bg-slate-50 border-b border-slate-200">
        <span aria-hidden className="neon-soft route-glow absolute inset-x-0 -bottom-px h-px bg-trace-cyan text-trace-cyan opacity-60" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 whitespace-nowrap">
            <ChipMark />
            <span className="font-display font-semibold uppercase tracking-[0.06em] text-[15px] text-slate-800">
              KruKhayan Physics
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="px-4 sm:px-6 py-8 sm:py-10">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* หัวเรื่อง */}
          <section className="rounded-sm border-2 border-porcelain bg-white p-6 sm:p-8 space-y-4">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.08em] text-trace-cyan">
              แนวข้อสอบ · ไม่ใช่เฉลย
            </p>
            <h1 className="font-display text-[clamp(1.9rem,6vw,2.75rem)] font-bold leading-tight text-slate-900">
              กลางภาค วิทยาศาสตร์กายภาพ (ฟิสิกส์) 2
              <span className="block text-slate-600 text-[0.55em] font-semibold mt-1">ว30123 · มัธยมศึกษาปีที่ 6</span>
            </h1>
            <p className="text-slate-700 max-w-2xl">สรุปหัวข้อที่ออกสอบและประเด็นที่ต้องทบทวน เอาไว้เตรียมตัวก่อนสอบ</p>
            <dl className="grid grid-cols-3 gap-3 pt-2">
              {[
                ["ปรนัย", "30", "ข้อ"],
                ["คะแนนเต็ม", "30", "คะแนน"],
                ["เนื้อหา", "2", "หน่วย"],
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
            <ul className="space-y-1 text-sm text-slate-600">
              {RULES.map((r) => (
                <li key={r} className="flex gap-2">
                  <span aria-hidden className="text-slate-400">–</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>

          {UNITS.map((u) => (
            <section key={u.name} className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {u.name}{" "}
                <span className="text-slate-500 font-semibold">
                  · {u.title} · {u.count}
                </span>
              </h2>
              <ol className="space-y-4">
                {u.topics.map((t) => (
                  <li
                    key={t.title}
                    className="relative rounded-sm border-2 border-slate-200 bg-white p-5 sm:p-6 pl-6 sm:pl-7 space-y-3"
                  >
                    <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: t.color }} />
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900">{t.title}</h3>
                      <span className="text-sm text-slate-500 whitespace-nowrap">{t.count}</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-slate-700 marker:text-slate-400">
                      {t.points.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-2">
                      {t.keywords.map((k) => (
                        <span
                          key={k}
                          className="rounded-sm border border-slate-300 bg-slate-50 px-2.5 py-1 text-sm font-medium text-slate-800"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                    {t.formulas && (
                      <div className="flex flex-wrap gap-2">
                        {t.formulas.map((f) => (
                          <code
                            key={f}
                            className="inline-block rounded-sm border border-slate-300 bg-slate-50 px-2.5 py-1 font-num text-[17px] font-semibold text-slate-900 tnum"
                          >
                            {f}
                          </code>
                        ))}
                      </div>
                    )}
                    {t.warn && (
                      <p className="rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                        ⚠️ {t.warn}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}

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
      </main>
    </div>
  );
}
