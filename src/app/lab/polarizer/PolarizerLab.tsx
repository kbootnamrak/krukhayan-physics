"use client";

import { useEffect, useState } from "react";
import { angleBetween, wrap360 } from "@/lib/polarizer";
import { parseNumber } from "@/lib/decay";
import { Choice, LabLayout, Panel, SceneFrame, Views, chip, field, useScene } from "../_shared/ui";
import type { PolarizerState, PolarizerView } from "./scene";

/**
 * ห้องทดลองเสมือน กิจกรรม 18.1 ความสว่างของแสงเมื่อผ่านแผ่นโพลารอยด์
 * นักเรียนมองหลอดโดยตรง → ผ่านแผ่นเดียวแล้วหมุนครบรอบ → เพิ่มแผ่นที่สองแล้วหมุนหาตำแหน่งสว่างที่สุดและมืดที่สุด
 */
const BINS = 24;
const start: PolarizerState = { power: false, roomLight: true, view: "table", sheets: 0, angle1: 0, angle2: 0, offset2: 0 };

/** ช่องมุม (ช่องละ 15°) ที่หมุนผ่านจาก a ไป b */
function sweep(seen: boolean[], a: number, b: number) {
  let d = b - a;
  d -= Math.round(d / 360) * 360;
  const next = [...seen];
  const n = Math.max(1, Math.ceil(Math.abs(d) / 5));
  for (let i = 0; i <= n; i++) next[Math.floor(wrap360(a + (d * i) / n) / (360 / BINS)) % BINS] = true;
  return next;
}
const share = (seen: boolean[]) => Math.round((seen.filter(Boolean).length / BINS) * 100);
const blank = () => Array<boolean>(BINS).fill(false);

export default function PolarizerLab() {
  // แผ่นจริงไม่มีเครื่องหมายบอกแนวโพลาไรซ์ แต่ละครั้งที่เปิดหน้านี้จึงเริ่มไม่เหมือนกัน
  const [offset2] = useState(() => 20 + Math.floor(Math.random() * 51) + (Math.random() < 0.5 ? 90 : 0));
  const [s, setS] = useState<PolarizerState>(start);
  const [active, setActive] = useState<1 | 2>(1);
  const [seen1, setSeen1] = useState(blank);
  const [seen2, setSeen2] = useState(blank);
  const [single, setSingle] = useState<{ level: string; turn: string }>({ level: "", turn: "" });
  const [bright, setBright] = useState<number | null>(null);
  const [darkest, setDarkest] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");

  function turn(sheet: 1 | 2, value: number) {
    const v = wrap360(Math.round(value * 10) / 10);
    // บันทึกตำแหน่งแล้วต้องไม่ขยับแผ่นที่ 1 ไม่อย่างนั้นมุมที่อ่านไว้ใช้เทียบกันไม่ได้
    if (sheet === 1 && s.sheets === 2) return;
    if (sheet === 1) {
      if (s.power && s.sheets === 1) setSeen1((x) => sweep(x, s.angle1, v));
      setS({ ...s, angle1: v });
    } else {
      if (s.power) setSeen2((x) => sweep(x, s.angle2, v));
      setS({ ...s, angle2: v });
    }
  }
  const { canvasRef, scene, failed } = useScene(async (canvas) => {
    const { createPolarizerScene } = await import("./scene");
    return createPolarizerScene(canvas, start, (sheet, angle) => window.dispatchEvent(new CustomEvent("lab-turn", { detail: { sheet, angle } })));
  });

  // ฉากส่งการหมุนด้วยนิ้วกลับมาทางเหตุการณ์ เพื่อให้ใช้สถานะล่าสุดเสมอ
  useEffect(() => {
    const on = (e: Event) => {
      const { sheet, angle } = (e as CustomEvent<{ sheet: 1 | 2; angle: number }>).detail;
      turn(sheet, angle);
    };
    window.addEventListener("lab-turn", on);
    return () => window.removeEventListener("lab-turn", on);
  });

  useEffect(() => {
    scene?.update({ ...s, offset2 });
  }, [scene, s, offset2]);

  function place(n: 0 | 1 | 2) {
    setS({ ...s, sheets: n });
    setActive(n === 2 ? 2 : 1);
    if (n < 2) {
      setBright(null);
      setDarkest(null);
      setAnswer("");
      setSeen2(blank());
    }
  }

  const angle = active === 1 ? s.angle1 : s.angle2;
  const setView = (view: PolarizerView) => setS({ ...s, view });
  const done1 = share(seen1) >= 100;
  const done2 = share(seen2) >= 100;
  const ans = parseNumber(answer);
  const measured = bright !== null && darkest !== null ? angleBetween(bright, darkest) : null;
  // ตำแหน่งที่บันทึกต้องเป็นจุดสว่าง/มืดที่สุดจริง ไม่ใช่แค่ต่างกัน 90° (ยอมให้คลาดได้ 10°)
  const found =
    bright !== null && darkest !== null && angleBetween(bright + offset2, s.angle1) <= 10 && angleBetween(darkest + offset2, s.angle1) >= 80;
  const ready = s.power && s.sheets === 2;

  return (
    <LabLayout
      title="ความสว่างของแสงเมื่อผ่านแผ่นโพลารอยด์"
      source="ฟิสิกส์ เล่ม 6 กิจกรรม 18.1"
      stage={
        <SceneFrame
          canvasRef={canvasRef}
          label="ภาพ 3 มิติของกล่องแสงและแผ่นโพลารอยด์บนโต๊ะทดลอง"
          ready={scene !== null}
          failed={failed}
          hint={s.sheets === 0 ? "ลากเพื่อหมุนดูรอบโต๊ะ" : "จับวงแหวนแล้วหมุนได้เลย อ่านมุมที่ลูกศรแดงด้านบน"}
        >
          <Views options={[["table", "มุมโต๊ะ"], ["eye", "มองที่หลอด"]]} value={s.view} onPick={setView} />
        </SceneFrame>
      }
      controls={
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={s.power} onClick={() => setS({ ...s, power: !s.power })} className={chip(s.power)}>
              หม้อแปลง 8 V: {s.power ? "เปิด" : "ปิด"}
            </button>
            <button type="button" aria-pressed={!s.roomLight} onClick={() => setS({ ...s, roomLight: !s.roomLight })} className={chip(!s.roomLight)}>
              ไฟห้อง: {s.roomLight ? "เปิด" : "ปิด"}
            </button>
          </div>
          <fieldset className="min-w-0 space-y-1.5">
            <legend className="text-sm text-slate-600">แผ่นโพลารอยด์หน้าหลอด</legend>
            <div className="flex flex-wrap gap-2">
              {([0, 1, 2] as const).map((n) => (
                <button key={n} type="button" aria-pressed={s.sheets === n} onClick={() => place(n)} className={chip(s.sheets === n)}>
                  {n === 0 ? "ไม่วาง" : `${n} แผ่น`}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="w-80 max-w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600">หมุนแผ่นที่ {active}</p>
            <p className="text-sm text-slate-600">
              อ่านสเกลได้ <b className="font-num tnum text-slate-800">{angle.toFixed(0)}°</b>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={!s.sheets} onClick={() => turn(active, angle - 1)} className={chip(false)} aria-label="หมุนกลับ 1 องศา">
              −1°
            </button>
            <input
              type="range"
              aria-label={`มุมของแผ่นโพลารอยด์ที่ ${active} (องศา)`}
              min={0}
              max={360}
              step={1}
              value={Math.round(angle)}
              disabled={!s.sheets}
              onChange={(e) => turn(active, Number(e.target.value) === 360 ? 359.9 : Number(e.target.value))}
              className="h-11 min-w-0 flex-1 accent-[var(--trace-cyan)] disabled:opacity-40"
            />
            <button type="button" disabled={!s.sheets} onClick={() => turn(active, angle + 1)} className={chip(false)} aria-label="หมุนไป 1 องศา">
              +1°
            </button>
          </div>
          {!s.sheets && <p className="text-xs text-slate-500">ยังไม่ได้วางแผ่นโพลารอยด์หน้าหลอด</p>}
          </div>
          {s.sheets === 2 && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={!ready || !done2} onClick={() => setBright(Math.round(s.angle2) % 360)} className={`${chip(bright !== null)} py-2`}>
              ตรงนี้สว่างที่สุด
              <span className="block font-num tnum">{bright === null ? "–" : `${bright}°`}</span>
            </button>
            <button type="button" disabled={!ready || !done2} onClick={() => setDarkest(Math.round(s.angle2) % 360)} className={`${chip(darkest !== null)} py-2`}>
              ตรงนี้มืดที่สุด
              <span className="block font-num tnum">{darkest === null ? "–" : `${darkest}°`}</span>
            </button>
          </div>
          )}
        </>
      }
    >
        <Panel title="ตอนที่ 1 มองผ่านแผ่นเดียว">
          <Progress value={share(seen1)} label="หมุนแผ่นที่ 1" />
          <Choice
            legend="เทียบกับมองโดยตรง แสงที่ผ่าน 1 แผ่น"
            options={["สว่างเท่าเดิม", "สว่างน้อยลง", "สว่างขึ้น"]}
            value={single.level}
            disabled={!done1}
            onPick={(level) => setSingle({ ...single, level })}
            right="สว่างน้อยลง"
            good="ใช่เลย แผ่นโพลารอยด์ยอมให้แสงผ่านแค่บางส่วน"
            bad="ลองสลับ “ไม่วาง” กับ “1 แผ่น” แล้วเทียบดูอีกครั้งนะ"
          />
          <Choice
            legend="ขณะหมุนแผ่นครบรอบ ความสว่าง"
            options={["เปลี่ยนไปมา", "ไม่เปลี่ยน"]}
            value={single.turn}
            disabled={!done1}
            onPick={(t) => setSingle({ ...single, turn: t })}
            right="ไม่เปลี่ยน"
            good="ถูกต้อง แสงจากหลอดไม่โพลาไรซ์ หมุนไปมุมไหนก็ผ่านได้เท่ากัน"
            bad="ลองหมุนช้า ๆ อีกรอบ แล้วดูที่กลางหลอด"
          />
          {!done1 && <p className="text-xs text-slate-500">ตอบได้เมื่อเปิดหลอด วาง 1 แผ่น และหมุนครบรอบแล้ว</p>}
        </Panel>

        <Panel title="ตอนที่ 2 มองผ่านสองแผ่น">
          <Progress value={share(seen2)} label="หมุนแผ่นที่ 2" />
          <p className="text-sm text-slate-700">
            สว่างที่สุด <b className="font-num tnum">{bright === null ? "–" : `${bright}°`}</b> · มืดที่สุด <b className="font-num tnum">{darkest === null ? "–" : `${darkest}°`}</b>
          </p>
          {!done2 && <p className="text-xs text-slate-500">หมุนแผ่นที่ 2 ให้ครบรอบก่อน แล้วกดบันทึกตำแหน่งที่แถบปุ่มใต้ภาพ</p>}
          <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-700">
            จากสว่างที่สุดถึงมืดที่สุดที่อยู่ถัดกัน หมุนไปกี่องศา
            <input inputMode="decimal" value={answer} disabled={measured === null} onChange={(e) => setAnswer(e.target.value)} className={`${field} w-24 disabled:opacity-40`} />
          </label>
          {measured !== null && ans !== null && <Verdict measured={measured} answer={ans} found={found} />}
        </Panel>
    </LabLayout>
  );
}

function Verdict({ measured, answer, found }: { measured: number; answer: number; found: boolean }) {
  if (Math.abs(answer - measured) > 1.5)
    return <p role="status" className="text-sm font-semibold text-red-700">ยังไม่ตรงกับสองค่าที่บันทึกไว้ ลองลบกันใหม่ (ถ้าได้เกิน 90° ให้หาตำแหน่งที่อยู่ใกล้กันกว่านี้)</p>;
  if (!found)
    return <p role="status" className="text-sm font-semibold text-amber-700">คิดเลขถูกแล้ว แต่ตำแหน่งยังคลาดอยู่ ลองปิดไฟห้องแล้วหาจุดมืดที่สุดกับสว่างที่สุดอีกครั้ง</p>;
  return (
    <p role="status" className="text-sm font-semibold text-green-700">
      เยี่ยมมาก วัดได้ {measured}° ใกล้ 90° ตามทฤษฎี: แสงที่ผ่านแผ่นแรกโพลาไรซ์แล้ว พอแนวของแผ่นที่สองตั้งฉากกัน แสงจึงแทบผ่านไม่ได้
    </p>
  );
}

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-slate-600">
      <span className="shrink-0">{label}</span>
      <span role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200">
        <span className="block h-full bg-[var(--trace-cyan)]" style={{ width: `${value}%` }} />
      </span>
      <span className="w-20 shrink-0 text-right font-num tnum">{value >= 100 ? "ครบรอบ" : `${value}%`}</span>
    </div>
  );
}
