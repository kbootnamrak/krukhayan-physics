"use client";

import { useEffect, useRef, useState } from "react";
import { Choice, LabLayout, Panel, Pick, SceneButton, SceneFrame, chip, useScene } from "../_shared/ui";
import type { ForceState, ForceView } from "./scene";

const START: ForceState = { on: false, aToB: true, fieldUp: true, arrows: false };
const CASES = [
  { aToB: true, fieldUp: true },
  { aToB: false, fieldUp: true },
  { aToB: true, fieldUp: false },
  { aToB: false, fieldUp: false },
];
const flow = (aToB: boolean) => (aToB ? "A ไป B" : "B ไป A");
const field = (up: boolean) => (up ? "ขึ้น" : "ลง");
const side = (d: 1 | -1) => (d === 1 ? "ขวา" : "ซ้าย");

export default function WireForceLab() {
  const [s, setS] = useState(START);
  const [view, setView] = useState<ForceView>("table");
  const [seen, setSeen] = useState<Record<string, 1 | -1>>({});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const now = useRef(s);
  useEffect(() => void (now.current = s), [s]);
  const { canvasRef, scene, failed } = useScene((c) =>
    import("./scene").then((m) => m.createForceScene(c, START, (dir) => setSeen((o) => ({ ...o, [`${now.current.aToB}${now.current.fieldUp}`]: dir }))))
  );
  useEffect(() => scene?.update(s), [scene, s]);

  const look = (v: ForceView) => {
    setView(v);
    scene?.look(v);
  };
  /** เปลี่ยนการต่อต้องเปิดวงจรก่อน และวางลวดกลับกลางราง */
  const rig = (next: Partial<ForceState>) => {
    setS({ ...s, ...next, on: false });
    scene?.center();
  };
  const done = Object.keys(seen).length;
  const ask = (legend: string, right: string, options: string[], good: string, bad: string) => (
    <Choice legend={legend} options={options} right={right} good={good} bad={bad} disabled={done < 4} value={answers[legend] ?? ""} onPick={(v) => setAnswers({ ...answers, [legend]: v })} />
  );

  return (
    <LabLayout
      title="แรงกระทำต่อลวดตัวนำที่มีกระแสไฟฟ้าผ่านในสนามแม่เหล็ก"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 15.2 หน้า 39–40"
      stage={
        <>
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของลวดตัวนำบนรางระหว่างแม่เหล็กขั้วข้าง แบตเตอรี่ และสวิตช์" ready={scene !== null} failed={failed} hint="ราง A อยู่ใกล้ตัว ราง B อยู่ด้านหลัง">
            <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
              <SceneButton on={view === "table"} onClick={() => look("table")}>
                มุมโต๊ะ
              </SceneButton>
              <SceneButton on={view === "front"} onClick={() => look("front")}>
                ดูใกล้ ๆ
              </SceneButton>
            </div>
          </SceneFrame>
          <div className="flex flex-wrap items-center gap-2 rounded-sm border-2 border-slate-200 bg-white p-3">
            <button type="button" aria-pressed={s.on} onClick={() => setS({ ...s, on: !s.on })} className={chip(s.on)}>
              สวิตช์: {s.on ? "เปิด" : "ปิด"}
            </button>
            <button type="button" onClick={() => rig({})} className={chip(false)}>
              วางลวดกลับกลางราง
            </button>
            <button type="button" aria-pressed={s.arrows} onClick={() => setS({ ...s, arrows: !s.arrows })} className={chip(s.arrows)}>
              ลูกศรบอกทิศ: {s.arrows ? "แสดง" : "ซ่อน"}
            </button>
            {s.arrows && (
              <p className="flex w-full flex-wrap gap-x-4 text-sm text-slate-600">
                {[
                  ["#19d3ff", "กระแส I"],
                  ["#ffd21a", "สนามแม่เหล็ก B"],
                  ["#ff3fa4", "แรง F"],
                ].map(([c, t]) => (
                  <span key={t}>
                    <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full" style={{ background: c }} />
                    {t}
                  </span>
                ))}
              </p>
            )}
          </div>
        </>
      }
    >
      <Panel title="จัดอุปกรณ์">
        <Pick
          legend="ทิศของกระแสในลวด (สลับขั้วแบตเตอรี่)"
          options={[
            [true, "จาก A ไป B"],
            [false, "จาก B ไป A"],
          ]}
          value={s.aToB}
          onPick={(aToB) => rig({ aToB })}
        />
        <Pick
          legend="ทิศของสนามแม่เหล็ก (กลับขั้วแม่เหล็ก)"
          options={[
            [true, "ชี้ขึ้น"],
            [false, "ชี้ลง"],
          ]}
          value={s.fieldUp}
          onPick={(fieldUp) => rig({ fieldUp })}
        />
      </Panel>

      <Panel title="บันทึกผล">
        <p className="text-sm text-slate-600">เปิดสวิตช์ในแต่ละกรณี ผลจะลงตารางเมื่อลวดเคลื่อนไปสุดราง</p>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="py-1.5 font-medium">กระแส</th>
              <th className="font-medium">สนามแม่เหล็ก</th>
              <th className="font-medium">ลวดเคลื่อนไปทาง</th>
            </tr>
          </thead>
          <tbody>
            {CASES.map((c) => {
              const d = seen[`${c.aToB}${c.fieldUp}`];
              const here = c.aToB === s.aToB && c.fieldUp === s.fieldUp;
              return (
                <tr key={`${c.aToB}${c.fieldUp}`} className={`border-b border-slate-100 text-slate-800 ${here ? "bg-[color-mix(in_oklch,var(--trace-cyan)_10%,transparent)]" : ""}`}>
                  <td className="py-2">{flow(c.aToB)}</td>
                  <td>{field(c.fieldUp)}</td>
                  <td className="font-semibold">{d ? side(d) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {done < 4 && <p className="text-sm text-slate-600">ตอบได้เมื่อทดลองครบทั้ง 4 กรณี (ทำแล้ว {done})</p>}
        {ask("เมื่อกลับทิศกระแสอย่างเดียว ลวดเคลื่อนที่อย่างไร", "กลับทิศ", ["กลับทิศ", "ทิศเดิม"], "ถูกต้อง ทิศของแรงขึ้นกับทิศของกระแส", "เทียบแถวที่ 1 กับแถวที่ 2 ในตาราง")}
        {ask("เมื่อกลับทั้งทิศกระแสและสนามแม่เหล็กพร้อมกัน ลวดเคลื่อนที่อย่างไร", "ทิศเดิม", ["กลับทิศ", "ทิศเดิม"], "ถูกต้อง กลับสองครั้งจึงได้ทิศเดิม", "เทียบแถวที่ 1 กับแถวที่ 4 ในตาราง")}
        {ask(
          "แรงที่กระทำต่อลวดมีทิศสัมพันธ์กับกระแสและสนามแม่เหล็กอย่างไร",
          "ตั้งฉากกับทั้งสอง",
          ["ตั้งฉากกับทั้งสอง", "ขนานกับกระแส", "ขนานกับสนามแม่เหล็ก"],
          "ถูกต้อง หาได้ด้วยมือขวา นิ้วทั้งสี่ชี้ตามกระแสแล้ววนไปหาสนาม หัวแม่มือคือทิศของแรง",
          "เปิดลูกศรบอกทิศแล้วดูแนวของลูกศรทั้งสาม"
        )}
      </Panel>
    </LabLayout>
  );
}
