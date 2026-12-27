"use client";

import { useEffect, useState } from "react";
import type { WireShape } from "@/lib/magnetism";
import { Choice, LabLayout, Panel, Pick, SceneButton, SceneFrame, chip, useScene } from "../_shared/ui";
import type { FieldState, FieldView } from "./scene";

const START: FieldState = { shape: "straight", on: false, reversed: false, arrows: true };
const SHAPES: [WireShape, string][] = [
  ["straight", "ลวดเส้นตรง"],
  ["loop", "ลวดวงกลม"],
  ["solenoid", "โซเลนอยด์"],
];

type Question = { legend: string; options: string[]; right: string; good: string; bad: string };
const QUESTIONS: Record<WireShape, Question[]> = {
  straight: [
    {
      legend: "ผงเหล็กรอบลวดเส้นตรงเรียงตัวเป็นรูปใด",
      options: ["วงกลมรอบลวด", "เส้นตรงขนานกัน", "เส้นตรงพุ่งออกจากลวด"],
      right: "วงกลมรอบลวด",
      good: "ถูกต้อง เส้นสนามแม่เหล็กเป็นวงกลมล้อมรอบลวด",
      bad: "โรยผงเหล็ก เปิดสวิตช์ เคาะกระดาษ แล้วมองจากด้านบน",
    },
    {
      legend: "เมื่อกระแสไหลขึ้น มองจากด้านบน ขั้วเหนือของเข็มทิศชี้วนทางใด",
      options: ["ทวนเข็มนาฬิกา", "ตามเข็มนาฬิกา"],
      right: "ทวนเข็มนาฬิกา",
      good: "ถูกต้อง ตรงกับการกำมือขวา หัวแม่มือชี้ตามกระแส นิ้วทั้งสี่วนตามสนาม",
      bad: "ดูลูกศรฟ้าให้กระแสไหลขึ้น แล้วไล่ดูปลายสีแดงของเข็มทิศทีละอันจากด้านบน",
    },
  ],
  loop: [
    {
      legend: "ที่กลางวงลวด สนามแม่เหล็กมีทิศอย่างไร",
      options: ["ตั้งฉากกับระนาบของวงลวด", "ขนานกับระนาบของวงลวด"],
      right: "ตั้งฉากกับระนาบของวงลวด",
      good: "ถูกต้อง สนามพุ่งทะลุวงลวดในแนวตั้งฉาก",
      bad: "ดูเข็มทิศที่อยู่กลางวงลวดจากด้านบน",
    },
    {
      legend: "เมื่อกลับทิศกระแส เข็มทิศกลางวงลวดเป็นอย่างไร",
      options: ["กลับทิศ", "ชี้ทางเดิม"],
      right: "กลับทิศ",
      good: "ถูกต้อง ทิศของสนามแม่เหล็กขึ้นกับทิศของกระแส",
      bad: "ลองกดกลับขั้วแบตเตอรี่ขณะเปิดสวิตช์",
    },
  ],
  solenoid: [
    {
      legend: "สนามแม่เหล็กภายในโซเลนอยด์มีลักษณะอย่างไร",
      options: ["ขนานกับแกนของโซเลนอยด์", "วนเป็นวงกลมรอบแกน"],
      right: "ขนานกับแกนของโซเลนอยด์",
      good: "ถูกต้อง และค่อนข้างสม่ำเสมอตลอดภายในขดลวด",
      bad: "ดูแนวผงเหล็กที่อยู่ระหว่างขดลวดจากด้านบน",
    },
    {
      legend: "สนามแม่เหล็กภายนอกโซเลนอยด์คล้ายกับของสิ่งใด",
      options: ["แท่งแม่เหล็ก", "ลวดเส้นตรง"],
      right: "แท่งแม่เหล็ก",
      good: "ถูกต้อง ปลายหนึ่งเป็นขั้วเหนือ อีกปลายเป็นขั้วใต้ กลับทิศกระแสแล้วขั้วสลับกัน",
      bad: "ลองลากเข็มทิศไล่จากปลายหนึ่งอ้อมไปอีกปลายหนึ่ง",
    },
  ],
};

export default function WireFieldLab() {
  const [s, setS] = useState(START);
  const [view, setView] = useState<FieldView>("table");
  const [iron, setIron] = useState<"none" | "loose" | "lined">("none");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const { canvasRef, scene, failed } = useScene((c) => import("./scene").then((m) => m.createFieldScene(c, START)));
  useEffect(() => scene?.update(s), [scene, s]);

  const look = (v: FieldView) => {
    setView(v);
    scene?.look(v);
  };

  return (
    <LabLayout
      title="สนามแม่เหล็กที่เกิดจากกระแสไฟฟ้าผ่านลวดตัวนำ"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 15.1 หน้า 16–17"
      stage={
        <>
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของลวดตัวนำทะลุกระดาษแข็ง เข็มทิศ แบตเตอรี่ และสวิตช์" ready={scene !== null} failed={failed} hint="ลากเข็มทิศเพื่อย้ายที่ ลากที่ว่างเพื่อหมุนดู">
            <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
              <SceneButton on={view === "table"} onClick={() => look("table")}>
                มุมโต๊ะ
              </SceneButton>
              <SceneButton on={view === "top"} onClick={() => look("top")}>
                มองจากด้านบน
              </SceneButton>
            </div>
          </SceneFrame>
          <div className="flex flex-wrap gap-2 rounded-sm border-2 border-slate-200 bg-white p-3">
            <button type="button" aria-pressed={s.on} onClick={() => setS({ ...s, on: !s.on })} className={chip(s.on)}>
              สวิตช์: {s.on ? "เปิด" : "ปิด"}
            </button>
            <button
              type="button"
              onClick={() => {
                scene?.sprinkle();
                setIron("loose");
              }}
              className={chip(false)}
            >
              โรยผงเหล็ก
            </button>
            <button
              type="button"
              disabled={iron === "none"}
              onClick={() => {
                scene?.tap();
                setIron(s.on ? "lined" : "loose");
              }}
              className={chip(false)}
            >
              เคาะกระดาษ
            </button>
            <button
              type="button"
              disabled={iron === "none"}
              onClick={() => {
                scene?.clear();
                setIron("none");
              }}
              className={chip(false)}
            >
              เก็บผงเหล็ก
            </button>
            <p role="status" className="w-full text-sm text-slate-600">
              {!s.on
                ? "ยังไม่มีกระแส เข็มทิศทุกอันชี้ทิศเหนือ"
                : iron === "lined"
                  ? "ผงเหล็กเรียงตามแนวสนามแม่เหล็ก ดูจากด้านบนจะชัดที่สุด"
                  : iron === "loose"
                    ? "เคาะกระดาษเบา ๆ ให้ผงเหล็กเรียงตัว"
                    : "มีกระแสผ่านลวด ปลายสีแดงของเข็มทิศชี้ตามทิศสนามแม่เหล็ก"}
            </p>
          </div>
        </>
      }
    >
      <Panel title="จัดอุปกรณ์">
        <Pick
          legend="รูปแบบของลวดตัวนำ"
          options={SHAPES}
          value={s.shape}
          onPick={(shape) => {
            setS({ ...s, shape });
            if (shape !== s.shape) setIron("none");
          }}
        />
        <Pick
          legend="ขั้วแบตเตอรี่ (6 V)"
          options={[
            [false, "ต่อปกติ"],
            [true, "กลับขั้ว"],
          ]}
          value={s.reversed}
          onPick={(reversed) => setS({ ...s, reversed })}
        />
        <button type="button" aria-pressed={s.arrows} onClick={() => setS({ ...s, arrows: !s.arrows })} className={chip(s.arrows)}>
          ลูกศรทิศกระแส: {s.arrows ? "แสดง" : "ซ่อน"}
        </button>
      </Panel>

      <Panel title="วิธีทดลอง">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>โรยผงเหล็กบนกระดาษ เปิดสวิตช์ แล้วเคาะกระดาษ สังเกตแนวการเรียงตัว</li>
          <li>ลากเข็มทิศไปวางหลาย ๆ ตำแหน่ง ดูว่าปลายสีแดงชี้ทางใด</li>
          <li>กลับขั้วแบตเตอรี่แล้วสังเกตอีกครั้ง</li>
          <li>เปลี่ยนเป็นลวดวงกลมและโซเลนอยด์ แล้วทำซ้ำ</li>
        </ol>
        <p className="text-xs text-slate-500">ขณะมีกระแส แลปนี้ไม่คิดผลของสนามแม่เหล็กโลก ของจริงเข็มทิศที่อยู่ไกลลวดจะเบนน้อยกว่านี้</p>
      </Panel>

      <Panel title={`คำถามท้ายกิจกรรม: ${SHAPES.find(([v]) => v === s.shape)![1]}`}>
        {QUESTIONS[s.shape].map((q) => (
          <Choice key={q.legend} {...q} disabled={false} value={answers[q.legend] ?? ""} onPick={(v) => setAnswers({ ...answers, [q.legend]: v })} />
        ))}
      </Panel>
    </LabLayout>
  );
}
