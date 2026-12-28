"use client";

import { useEffect, useRef, useState } from "react";
import { ANGLES, B_MAX, ENERGIES, FOILS, FOIL_IDS, closest, perMinute, type FoilId } from "@/lib/rutherford";
import { Graph, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, Readout, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import type { Model, RuthState } from "./scene";

/**
 * แลปเสริม การกระเจิงของอนุภาคแอลฟา (หน้า 59–62)
 * ตอนที่ 1 นับแอลฟาที่มุมต่าง ๆ · ตอนที่ 2 ดูการเบนใกล้นิวเคลียสและเทียบแบบจำลองอะตอม
 */
const START: RuthState = { view: "bench", foil: "gold", angle: 0, model: "nucleus", energy: 5.5, b: 20, beam: false };
const OFFSETS = [0, 10, 20, 50, 100, 150];
const fmt = (n: number) => n.toLocaleString("en-US");
const showAngle = (a: number) => `${a < 10 && a > 0 ? a.toFixed(1) : Math.round(a)}°`;

export default function RutherfordLab() {
  const [s, setS] = useState<RuthState>(START);
  const [part, setPart] = useState<1 | 2>(1);
  const [count, setCount] = useState<{ n: number; left: number; done: boolean } | null>(null);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [shot, setShot] = useState<{ b: number; angle: number } | null>(null);
  const [flying, setFlying] = useState(false);
  const [bends, setBends] = useState<Record<number, number>>({});
  const [note, setNote] = useState("");
  const pick = useAnswers();

  const events = useRef({
    onCount: (n: number, left: number, done: boolean) => setCount({ n, left, done }),
    onShot: (b: number, angle: number) => {
      setShot({ b, angle });
      setFlying(false);
    },
  });
  const { canvasRef, scene, failed } = useScene((canvas) =>
    import("./scene").then(({ createRutherfordScene }) => createRutherfordScene(canvas, START, { onCount: (...a) => events.current.onCount(...a), onShot: (...a) => events.current.onShot(...a) }))
  );
  useEffect(() => scene?.set(s), [scene, s]);

  const set = (next: Partial<RuthState>) => {
    setS({ ...s, ...next });
    setNote("");
    if ("view" in next || "foil" in next || "angle" in next) setCount(null);
    setShot(null);
    setFlying(false);
  };
  const bench = s.view === "bench";
  const counting = count !== null && !count.done;

  function recordCount() {
    if (!count) return;
    if (s.foil !== "gold") return setNote("ตารางนี้ใช้แผ่นทองคำ");
    setCounts({ ...counts, [s.angle]: count.n });
    setPart(1);
    setNote("บันทึกลงตารางตอนที่ 1 แล้ว");
  }
  function recordBend() {
    if (!shot) return;
    if (s.model !== "nucleus" || s.foil !== "gold" || s.energy !== 5.5) return setNote("ตารางนี้ใช้แบบจำลองมีนิวเคลียส แผ่นทองคำ และพลังงาน 5.5 MeV");
    if (!OFFSETS.includes(shot.b)) return setNote(`ตั้งระยะ b เป็น ${OFFSETS.join(", ")} fm`);
    setBends({ ...bends, [shot.b]: shot.angle });
    setPart(2);
    setNote("บันทึกลงตารางตอนที่ 2 แล้ว");
  }

  const done1 = ANGLES.every((a) => counts[a] !== undefined);
  const done2 = OFFSETS.every((b) => bends[b] !== undefined);
  const theory = Array.from({ length: 34 }, (_, i) => 15 + i * 4.1).map((a) => ({ x: a, y: Math.log10(perMinute("gold", a)) }));

  return (
    <LabLayout
      title="การกระเจิงของอนุภาคแอลฟา"
      source="แลปเสริม ฟิสิกส์ เล่ม 6 หัวข้อ 19.1.2 หน้า 59–62"
      stage={
        <SceneFrame
          canvasRef={canvasRef}
          label={bench ? "ภาพ 3 มิติของต้นกำเนิดแอลฟา แผ่นโลหะบาง และหัววัดที่หมุนรอบแผ่นได้" : "ภาพ 3 มิติขยายบริเวณรอบนิวเคลียสของอะตอมในแผ่นโลหะ"}
          ready={scene !== null}
          failed={failed}
          hint={bench ? "จุดสีคือแบบจำลองแอลฟา สุ่มให้เห็นตัวที่เบนบ่อยกว่าของจริง" : s.model === "nucleus" ? "ที่สเกลนี้ ขอบอะตอมอยู่ไกลออกไปกว่า 100 เมตร" : "แบบจำลองทอมสัน: ประจุบวกกระจายเต็มอะตอม ไม่มีนิวเคลียส"}
        >
          <Views
            options={[
              ["bench", "ชุดทดลอง"],
              ["atom", "ขยายในอะตอม"],
            ]}
            value={s.view}
            onPick={(view) => {
              if (view === s.view) return scene?.recenter();
              set({ view });
              setPart(view === "bench" ? 1 : 2);
            }}
          />
        </SceneFrame>
      }
      controls={
        <>
          {bench ? (
            <>
              <Row>
                <button
                  type="button"
                  disabled={!scene || counting}
                  onClick={() => {
                    setNote("");
                    setCount({ n: 0, left: 1, done: false });
                    scene?.count();
                  }}
                  className={chip(true)}
                >
                  {counting ? "กำลังนับ..." : "นับ 1 นาที"}
                </button>
              </Row>
              <Readout label="หัววัดนับได้">
                <span className="inline-block min-w-32">{count ? `${fmt(count.n)} ตัว` : "–"}</span>
              </Readout>
              <Row>
                <button type="button" disabled={!count?.done} onClick={recordCount} className={chip(false)}>
                  บันทึกค่านี้
                </button>
              </Row>
              <Pick legend="มุมของหัววัด (จากแนวเดิมของลำแอลฟา)" options={ANGLES.map((a) => [a, `${a}°`] as [number, string])} value={s.angle} onPick={(angle) => set({ angle })} />
            </>
          ) : (
            <>
              <Row>
                <button
                  type="button"
                  disabled={!scene || flying || s.beam}
                  onClick={() => {
                    setNote("");
                    setShot(null);
                    setFlying(true);
                    scene?.shoot();
                  }}
                  className={chip(true)}
                >
                  ยิง 1 ตัว
                </button>
                <button type="button" aria-pressed={s.beam} onClick={() => set({ beam: !s.beam })} className={chip(s.beam)}>
                  ยิงเป็นลำ: {s.beam ? "เปิด" : "ปิด"}
                </button>
              </Row>
              <div className="flex gap-5">
                <Readout label="มุมเบน">
                  <span className="inline-block min-w-14">{shot ? showAngle(shot.angle) : "–"}</span>
                </Readout>
                <Readout label="เข้าใกล้นิวเคลียสที่สุด">
                  <span className="inline-block min-w-16">{shot && s.model === "nucleus" ? `${closest(s.foil, s.energy, shot.b).toFixed(0)} fm` : "–"}</span>
                </Readout>
              </div>
              <Row>
                <button type="button" disabled={!shot} onClick={recordBend} className={chip(false)}>
                  บันทึกค่านี้
                </button>
                <button type="button" disabled={!scene} onClick={() => scene?.clearTracks()} className={chip(false)}>
                  ล้างรอย
                </button>
              </Row>
              <div className="space-y-1">
                <label htmlFor="ruth-b" className="block text-sm text-slate-600">
                  แนวยิงห่างจากนิวเคลียส b <b className="font-num tnum text-base text-slate-800">{s.b} fm</b>
                </label>
                <input id="ruth-b" type="range" min={0} max={B_MAX} step={5} value={s.b} disabled={s.beam || flying} onChange={(e) => set({ b: Number(e.target.value) })} className="h-11 w-56 accent-[var(--trace-cyan)] disabled:opacity-50 sm:h-9" />
              </div>
              <Pick
                legend="แบบจำลองอะตอม"
                options={
                  [
                    ["nucleus", "รัทเทอร์ฟอร์ด (มีนิวเคลียส)"],
                    ["thomson", "ทอมสัน"],
                  ] as [Model, string][]
                }
                value={s.model}
                onPick={(model) => set({ model })}
              />
              <Pick legend="พลังงานของแอลฟา" options={ENERGIES.map((e) => [e, `${e.toFixed(1)} MeV`] as [number, string])} value={s.energy} onPick={(energy) => set({ energy })} />
            </>
          )}
          <Pick legend="แผ่นโลหะ" options={FOIL_IDS.map((f) => [f, FOILS[f].label] as [FoilId, string])} value={s.foil} onPick={(foil) => set({ foil })} />
          {note && (
            <p role="status" className="w-full text-sm font-semibold text-amber-700">
              {note}
            </p>
          )}
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        {([[1, "ตอนที่ 1: นับที่มุมต่าง ๆ"], [2, "ตอนที่ 2: ในอะตอม"]] as [1 | 2, string][]).map(([p, label]) => (
          <button key={p} type="button" aria-pressed={part === p} onClick={() => setPart(p)} className={chip(part === p)}>
            {label}
          </button>
        ))}
      </div>

      {part === 1 ? (
        <Panel title="แอลฟาไปที่มุมใดมากน้อยเพียงใด" aside={<span className="font-num text-sm text-slate-600">{Object.keys(counts).length}/{ANGLES.length}</span>}>
          <p className="text-sm text-slate-600">ใช้แผ่นทองคำ นับมุมละ 1 นาที มุม 0° คือแนวเดิมของลำแอลฟา</p>
          <Table head={["มุม", "จำนวนที่นับได้ใน 1 นาที"]} rows={ANGLES.map((a) => [`${a}°`, counts[a] === undefined ? "–" : fmt(counts[a])])} />
          <Graph
            x={{ ticks: [0, 30, 60, 90, 120, 150], label: "มุมของหัววัด (องศา)" }}
            y={{ ticks: [0, 2, 4, 6, 8], label: "จำนวนที่นับได้ เขียนเป็น 10 ยกกำลัง" }}
            points={ANGLES.filter((a) => counts[a]).map((a) => ({ x: a, y: Math.log10(counts[a]) }))}
            lines={done1 ? [{ color: "var(--trace-cyan)", at: theory }] : []}
            label="กราฟจำนวนแอลฟาที่นับได้กับมุมของหัววัด"
          />
          {done1 && <p className="text-sm text-slate-600">เส้นคือค่าที่รัทเทอร์ฟอร์ดคำนวณจากแรงผลักของนิวเคลียสที่มีประจุบวก</p>}
          <Choice {...pick("แอลฟาส่วนใหญ่เป็นอย่างไรเมื่อผ่านแผ่นทองคำ")} options={["ผ่านไปแนวเดิม", "เบนเป็นมุมกว้าง", "สะท้อนกลับ"]} disabled={!done1} right="ผ่านไปแนวเดิม" good="ถูกต้อง แสดงว่าอะตอมส่วนใหญ่เป็นที่ว่าง" bad="เทียบจำนวนที่ 0° กับมุมอื่น" />
          <Choice {...pick("การพบแอลฟาบางตัวที่มุมมากกว่า 90° แสดงว่าอะไร")} options={["แอลฟาชนอิเล็กตรอน", "ประจุบวกและมวลรวมอยู่ในบริเวณเล็กมาก", "ประจุบวกกระจายทั่วอะตอม"]} disabled={!done1} right="ประจุบวกและมวลรวมอยู่ในบริเวณเล็กมาก" good="ถูกต้อง บริเวณนี้คือนิวเคลียส" bad="ลองดูมุม ขยายในอะตอม แล้วสลับแบบจำลองสองแบบ" />
          {!done1 && <p className="text-xs text-slate-600">ตอบได้เมื่อบันทึกครบทุกมุม</p>}
        </Panel>
      ) : (
        <Panel title="เฉียดนิวเคลียสแค่ไหนจึงเบนมาก" aside={<span className="font-num text-sm text-slate-600">{Object.keys(bends).length}/{OFFSETS.length}</span>}>
          <p className="text-sm text-slate-600">ใช้แผ่นทองคำ พลังงาน 5.5 MeV และแบบจำลองมีนิวเคลียส (1 fm = 10⁻¹⁵ m)</p>
          <Table head={["ระยะ b (fm)", "มุมเบน"]} rows={OFFSETS.map((b) => [b, bends[b] === undefined ? "–" : showAngle(bends[b])])} />
          <Choice {...pick("เมื่อแนวยิงเข้าใกล้นิวเคลียสมากขึ้น มุมเบนเป็นอย่างไร")} options={["มากขึ้น", "น้อยลง", "เท่าเดิม"]} disabled={!done2} right="มากขึ้น" good="ถูกต้อง เหมือนแม่เหล็ก B ที่พุ่งเข้าหาแม่เหล็ก A ในกิจกรรมลองทำดู" bad="เทียบมุมเบนที่ b = 10 กับ 100 fm" />
          <Choice {...pick("แรงใดทำให้แอลฟาเบน")} options={["แรงดึงดูดจากอิเล็กตรอน", "แรงผลักระหว่างประจุบวกกับประจุบวก", "แรงโน้มถ่วง"]} disabled={!done2} right="แรงผลักระหว่างประจุบวกกับประจุบวก" good="ถูกต้อง แอลฟาและนิวเคลียสมีประจุบวกทั้งคู่" bad="แอลฟามีประจุ +2e แล้วนิวเคลียสมีประจุชนิดใด" />
          <Choice {...pick("ถ้าอะตอมเป็นแบบของทอมสัน จะพบแอลฟาสะท้อนกลับหรือไม่")} options={["พบ", "ไม่พบ"]} disabled={!done2} right="ไม่พบ" good="ถูกต้อง ประจุบวกที่กระจายทั่วอะตอมให้แรงน้อยเกินกว่าจะทำให้แอลฟาเบนมาก" bad="เลือกแบบจำลองทอมสันแล้วยิงที่ b = 0" />
          <Choice {...pick("เมื่อเพิ่มพลังงานของแอลฟาโดยใช้ b เท่าเดิม มุมเบนเป็นอย่างไร")} options={["มากขึ้น", "น้อยลง", "เท่าเดิม"]} disabled={!done2} right="น้อยลง" good="ถูกต้อง แอลฟาที่เร็วกว่าถูกผลักให้เบนได้ยากกว่า" bad="ลองยิงที่ b = 20 fm ด้วย 4.0 และ 7.7 MeV" />
          {!done2 && <p className="text-xs text-slate-600">ตอบได้เมื่อบันทึกครบทุกระยะ</p>}
        </Panel>
      )}
    </LabLayout>
  );
}
