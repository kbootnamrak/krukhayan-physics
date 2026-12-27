"use client";

import { useState } from "react";
import type { Pole } from "@/lib/magnetism";
import { Choice, LabLayout, Panel, Pick, SceneButton, SceneFrame, chip, useScene } from "../_shared/ui";
import type { Run } from "./scene";

const INSIDE = 0.035;
const OUTSIDE = 0.19;
const side = (v: number) => (Math.abs(v) < 0.15 ? "อยู่ที่ศูนย์" : v > 0 ? "เบนขวา" : "เบนซ้าย");

export default function InductionLab() {
  const [pole, setPole] = useState<Pole>("N");
  const [x, setX] = useState(INSIDE);
  const [div, setDiv] = useState(0);
  const [busy, setBusy] = useState(false);
  const [runs, setRuns] = useState<Run[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const { canvasRef, scene, failed } = useScene((c) =>
    import("./scene").then((m) =>
      m.createInductionScene(c, {
        needle: setDiv,
        position: setX,
        run: (r) => {
          setBusy(false);
          setRuns((o) => [r, ...o.filter((q) => q.pole !== r.pole || q.move !== r.move || q.fast !== r.fast)].slice(0, 8));
        },
      })
    )
  );

  const out = x > (INSIDE + OUTSIDE) / 2;
  const go = (fast: boolean) => {
    setBusy(true);
    scene?.move(out ? "in" : "out", fast);
  };
  const has = (f: (r: Run) => boolean) => runs.some(f);
  const ready = has((r) => r.move === "in") && has((r) => r.move === "out") && has((r) => r.fast) && has((r) => !r.fast);
  const ask = (legend: string, right: string, options: string[], good: string, bad: string) => (
    <Choice legend={legend} options={options} right={right} good={good} bad={bad} disabled={!ready} value={answers[legend] ?? ""} onPick={(v) => setAnswers({ ...answers, [legend]: v })} />
  );

  return (
    <LabLayout
      title="กระแสไฟฟ้าเหนี่ยวนำ"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 15.3 หน้า 62–63"
      stage={
        <>
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของแท่งแม่เหล็ก ขดลวดทองแดง และแกลแวนอมิเตอร์" ready={scene !== null} failed={failed} hint="ลากเพื่อหมุนดูรอบโต๊ะ">
            <div className="absolute left-2 top-2">
              <SceneButton on={false} onClick={() => scene?.recenter()}>
                กลับมุมเดิม
              </SceneButton>
            </div>
          </SceneFrame>
          <div className="space-y-3 rounded-sm border-2 border-slate-200 bg-white p-3">
            <p className="text-sm text-slate-600">
              เข็มแกลแวนอมิเตอร์{" "}
              <b className="font-num tnum text-xl text-slate-800">
                {side(div)} {Math.abs(div) >= 0.15 && `${Math.abs(div).toFixed(1)} ช่อง`}
              </b>
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy || !scene} onClick={() => go(false)} className={chip(false)}>
                เคลื่อน{out ? "เข้า" : "ออก"}ช้า ๆ
              </button>
              <button type="button" disabled={busy || !scene} onClick={() => go(true)} className={chip(false)}>
                เคลื่อน{out ? "เข้า" : "ออก"}เร็ว
              </button>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              หรือเลื่อนแม่เหล็กเอง (ซ้าย = เข้าไปในขดลวด)
              <input
                type="range"
                min={INSIDE}
                max={OUTSIDE}
                step={0.001}
                value={x}
                disabled={busy}
                onChange={(e) => {
                  setX(Number(e.target.value));
                  scene?.drag(Number(e.target.value));
                }}
                className="h-11 w-full accent-[var(--trace-cyan)]"
              />
            </label>
          </div>
        </>
      }
    >
      <Panel title="จัดอุปกรณ์">
        <Pick
          legend="ขั้วแม่เหล็กที่หันเข้าหาขดลวด"
          options={[
            ["N", "ขั้วเหนือ (N)"],
            ["S", "ขั้วใต้ (S)"],
          ]}
          value={pole}
          onPick={(p: Pole) => {
            if (busy) return;
            setPole(p);
            scene?.setPole(p);
          }}
        />
        <p className="text-sm text-slate-600">เริ่มจากวางแม่เหล็กนิ่ง ๆ ในขดลวดแล้วดูเข็ม จากนั้นเคลื่อนออกและเข้า ทั้งช้าและเร็ว</p>
      </Panel>

      <Panel title="บันทึกผล">
        {runs.length === 0 ? (
          <p className="text-sm text-slate-600">กดปุ่มเคลื่อนแม่เหล็ก ผลจะลงตารางให้เมื่อเข็มหยุดนิ่ง</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-1.5 font-medium">ขั้ว</th>
                <th className="font-medium">การเคลื่อน</th>
                <th className="font-medium">เข็ม</th>
                <th className="text-right font-medium">เบนสูงสุด (ช่อง)</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={`${r.pole}${r.move}${r.fast}`} className="border-b border-slate-100 text-slate-800">
                  <td className="py-2">{r.pole}</td>
                  <td>
                    {r.move === "in" ? "เข้า" : "ออก"} {r.fast ? "เร็ว" : "ช้า"}
                  </td>
                  <td>{side(r.peak)}</td>
                  <td className="text-right font-num tnum text-base">{Math.abs(r.peak).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!ready && <p className="text-sm text-slate-600">ตอบได้เมื่อทดลองครบทั้งเข้า ออก ช้า และเร็ว</p>}
        {ask("ขณะแม่เหล็กอยู่นิ่งในขดลวด มีกระแสไฟฟ้าหรือไม่", "ไม่มี", ["มี", "ไม่มี"], "ถูกต้อง ฟลักซ์แม่เหล็กไม่เปลี่ยนแปลง จึงไม่มีกระแสเหนี่ยวนำ", "ปล่อยแม่เหล็กไว้นิ่ง ๆ ในขดลวดแล้วดูเข็มอีกครั้ง")}
        {ask("กระแสขณะเคลื่อนเข้ากับเคลื่อนออก (ขั้วเดิม) มีทิศอย่างไร", "ตรงข้ามกัน", ["เหมือนกัน", "ตรงข้ามกัน"], "ถูกต้อง ฟลักซ์เพิ่มขึ้นกับลดลงทำให้กระแสมีทิศตรงข้ามกัน", "เทียบทิศที่เข็มเบนในตาราง โดยใช้ขั้วเดียวกัน")}
        {ask("เคลื่อนแม่เหล็กเร็วขึ้น กระแสเหนี่ยวนำเป็นอย่างไร", "มากขึ้น", ["มากขึ้น", "เท่าเดิม", "น้อยลง"], "ถูกต้อง ฟลักซ์เปลี่ยนเร็วขึ้น อีเอ็มเอฟเหนี่ยวนำจึงมากขึ้นตามกฎของฟาราเดย์", "เทียบค่าเบนสูงสุดของแถวช้ากับแถวเร็ว")}
      </Panel>
    </LabLayout>
  );
}
