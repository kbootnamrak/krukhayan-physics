"use client";

import { useEffect, useRef, useState } from "react";
import { Choice, LabLayout, Panel, Pick, SceneButton, SceneFrame, chip, useScene } from "../_shared/ui";
import type { GenState, GenView } from "./scene";

const START: GenState = { ring: "slip", rev: 0 };
const SPAN = 6; // วินาทีที่แสดงบนกราฟ
const SPEEDS: [number, string][] = [
  [0, "หยุด"],
  [0.5, "ช้า"],
  [0.85, "ปานกลาง"],
  [1.2, "เร็ว"],
];

export default function GeneratorLab() {
  const [ring, setRing] = useState<GenState["ring"]>("slip");
  const [speed, setSpeed] = useState(0);
  const [clockwise, setClockwise] = useState(true);
  const [view, setView] = useState<GenView>("table");
  const [tried, setTried] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const plot = useRef<HTMLCanvasElement>(null);
  const trace = useRef<[number, number][]>([]);
  const { canvasRef, scene, failed } = useScene((c) =>
    import("./scene").then((m) =>
      m.createGeneratorScene(c, START, (t, div) => {
        const d = trace.current;
        d.push([t, div]);
        while (d.length && d[0][0] < t - SPAN) d.shift();
        if (plot.current) drawTrace(plot.current, d, t);
      })
    )
  );
  useEffect(() => scene?.update({ ring, rev: clockwise ? speed : -speed }), [scene, ring, speed, clockwise]);

  const note = (r: string, v: number, cw: boolean) => v > 0 && setTried((o) => (o.includes(`${r}${cw}`) ? o : [...o, `${r}${cw}`]));
  const look = (v: GenView) => {
    setView(v);
    scene?.look(v);
  };
  const ready = tried.length >= 4;
  const ask = (legend: string, right: string, options: string[], good: string, bad: string) => (
    <Choice legend={legend} options={options} right={right} good={good} bad={bad} disabled={!ready} value={answers[legend] ?? ""} onPick={(v) => setAnswers({ ...answers, [legend]: v })} />
  );

  return (
    <LabLayout
      title="เครื่องกำเนิดไฟฟ้า"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 15.4 หน้า 69–70"
      stage={
        <>
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของชุดเครื่องกำเนิดไฟฟ้าอย่างง่ายกับแกลแวนอมิเตอร์" ready={scene !== null} failed={failed} hint="ลากเพื่อหมุนดูรอบโต๊ะ">
            <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
              <SceneButton on={view === "table"} onClick={() => look("table")}>
                มุมโต๊ะ
              </SceneButton>
              <SceneButton on={view === "rings"} onClick={() => look("rings")}>
                ดูแปรงและวงแหวน
              </SceneButton>
            </div>
          </SceneFrame>
          <div className="space-y-3 rounded-sm border-2 border-slate-200 bg-white p-3">
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-700">กระแสที่แกลแวนอมิเตอร์อ่านได้ เทียบกับเวลา ({SPAN} วินาทีล่าสุด)</p>
              <canvas ref={plot} width={900} height={210} role="img" aria-label="กราฟกระแสกับเวลา" className="h-28 w-full" />
            </div>
            <fieldset className="min-w-0 space-y-1.5">
              <legend className="text-sm font-medium text-slate-700">หมุนเครื่องกำเนิดไฟฟ้า</legend>
              <div className="flex flex-wrap gap-2">
                {SPEEDS.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={speed === v}
                    onClick={() => {
                      setSpeed(v);
                      note(ring, v, clockwise);
                    }}
                    className={chip(speed === v)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </>
      }
    >
      <Panel title="จัดอุปกรณ์">
        <Pick
          legend="ตำแหน่งแปรงสัมผัส"
          options={[
            ["slip", "แตะวงแหวนแยก"],
            ["split", "แตะวงแหวนผ่าซีก"],
          ]}
          value={ring}
          onPick={(r: GenState["ring"]) => {
            setRing(r);
            note(r, speed, clockwise);
          }}
        />
        <Pick
          legend="ทิศการหมุนของขดลวด (มองจากด้านหน้า)"
          options={[
            [true, "ตามเข็มนาฬิกา"],
            [false, "ทวนเข็มนาฬิกา"],
          ]}
          value={clockwise}
          onPick={(cw: boolean) => {
            setClockwise(cw);
            note(ring, speed, cw);
          }}
        />
        <p className="text-sm text-slate-600">หมุนให้ครบทั้งวงแหวนสองแบบและสองทิศ สังเกตเข็มและเส้นกราฟ (ทำแล้ว {tried.length} จาก 4)</p>
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!ready && <p className="text-sm text-slate-600">ตอบได้เมื่อทดลองครบทั้ง 4 แบบ</p>}
        {ask("แปรงแตะวงแหวนแยก เข็มของแกลแวนอมิเตอร์เบนอย่างไร", "กลับไปมาสองข้าง", ["กลับไปมาสองข้าง", "ข้างเดียวตลอด"], "ถูกต้อง กระแสกลับทิศทุกครึ่งรอบ จึงเป็นไฟฟ้ากระแสสลับ", "เลือกวงแหวนแยก หมุนช้า ๆ แล้วดูเข็ม")}
        {ask("แปรงแตะวงแหวนผ่าซีก ได้ไฟฟ้าแบบใด", "กระแสตรง", ["กระแสตรง", "กระแสสลับ"], "ถูกต้อง วงแหวนผ่าซีกสลับแปรงทุกครึ่งรอบ กระแสในวงจรภายนอกจึงมีทิศเดียว แม้ขนาดจะขึ้นลง", "เลือกวงแหวนผ่าซีกแล้วดูว่าเส้นกราฟข้ามศูนย์ไปอีกข้างหรือไม่")}
        {ask("แปรงแตะวงแหวนผ่าซีก แล้วหมุนกลับทิศ เข็มเป็นอย่างไร", "เบนไปอีกข้าง", ["เบนไปอีกข้าง", "เบนข้างเดิม"], "ถูกต้อง กลับทิศการหมุน กระแสตรงที่ได้ก็กลับทิศ", "หมุนตามเข็มแล้วเปลี่ยนเป็นทวนเข็ม ดูว่าเส้นกราฟอยู่ข้างใดของศูนย์")}
        {ask("หมุนเร็วขึ้น กระแสสูงสุดเป็นอย่างไร", "มากขึ้น", ["มากขึ้น", "เท่าเดิม", "น้อยลง"], "ถูกต้อง ฟลักซ์เปลี่ยนเร็วขึ้น อีเอ็มเอฟเหนี่ยวนำจึงมากขึ้น", "เทียบความสูงของกราฟตอนหมุนช้ากับหมุนเร็ว")}
      </Panel>
    </LabLayout>
  );
}

function drawTrace(c: HTMLCanvasElement, d: [number, number][], t: number) {
  const g = c.getContext("2d")!;
  const css = getComputedStyle(c);
  const y = (v: number) => c.height / 2 - (v / 10) * (c.height / 2 - 8);
  g.clearRect(0, 0, c.width, c.height);
  g.strokeStyle = css.getPropertyValue("--c-slate-300") || "#64748b";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, y(0));
  g.lineTo(c.width, y(0));
  g.stroke();
  g.strokeStyle = css.getPropertyValue("--trace-cyan") || "#19d3ff";
  g.lineWidth = 4;
  g.lineJoin = "round";
  g.beginPath();
  d.forEach(([a, v], i) => g[i ? "lineTo" : "moveTo"](c.width - ((t - a) / SPAN) * c.width, y(v)));
  g.stroke();
}
