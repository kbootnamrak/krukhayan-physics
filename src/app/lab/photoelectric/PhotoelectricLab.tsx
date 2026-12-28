"use client";

import { useEffect, useState } from "react";
import { parseNumber } from "@/lib/decay";
import { LINES, METAL_IDS, PLANCK, V_LIMIT, WORK_TABLE, current, frequency, metalOf, misfit, planckFromSlope, trace, type Curve, type MetalId } from "@/lib/photoelectric";
import { Choice, LabLayout, Panel, SceneFrame, Views, chip, field, useScene } from "../_shared/ui";
import { CurrentGraph, EnergyBars } from "./overlays";
import type { PhotoState, PhotoView } from "./scene";

/**
 * แลปเสริม ปรากฏการณ์โฟโตอิเล็กทริก (หัวข้อ 19.2)
 * มุม "ยิงทีละโฟตอน" ใช้โลหะที่บอกชื่อจากตาราง 19.2 ไม่ใช่โลหะปริศนา เพราะแท่งพลังงานแสดงค่า W
 * ตอนที่ 1 เปลี่ยนความเข้มแสง → กระแสสูงสุดเปลี่ยน แต่ V_s เท่าเดิม
 * ตอนที่ 2 เปลี่ยนความถี่ → วัด V_s วาดกราฟ หาค่า h และฟังก์ชันงาน แล้วเทียบตารางว่าแคโทดเป็นโลหะใด
 */
const START: PhotoState = { power: false, roomLight: true, view: "table", electrons: true, metal: "A", line: 2, intensity: 1, volts: 0, fastest: false, knownW: WORK_TABLE[2].w };
const LEVELS = [0.25, 0.5, 1];
const MIN_POINTS = 3;

/** ค่า V_s ที่บันทึก (V) · "none" = ลองแล้วไม่มีโฟโตอิเล็กตรอน */
type Stop = number | "none" | null;
type Part2 = { stops: Stop[]; slope: number; f0: number; h: string; w: string; pick: string };
const emptyPart2 = (): Part2 => ({ stops: LINES.map(() => null), slope: 0.3, f0: 4.5, h: "", w: "", pick: "" });
type Part1 = { key: string | null; sat: (number | null)[]; stop: (number | null)[]; a: string; b: string };
const emptyPart1 = (): Part1 => ({ key: null, sat: LEVELS.map(() => null), stop: LEVELS.map(() => null), a: "", b: "" });

const signed = (v: number) => (v < 0 ? "−" : v > 0 ? "+" : "") + Math.abs(v).toFixed(2);
const lineName = (i: number) => `${LINES[i].nm} nm (${LINES[i].label})`;

export default function PhotoelectricLab() {
  const [s, setS] = useState<PhotoState>(START);
  const [part, setPart] = useState<1 | 2>(1);
  const [one, setOne] = useState<Part1>(emptyPart1);
  const [two, setTwo] = useState<Record<MetalId, Part2>>(() => ({ A: emptyPart2(), B: emptyPart2(), C: emptyPart2() }));
  const [note, setNote] = useState("");
  const [curves, setCurves] = useState<Curve[]>([]);
  const [graph, setGraph] = useState(true);
  const [tally, setTally] = useState({ fired: 0, freed: 0 });
  const { canvasRef, scene, failed } = useScene((canvas) =>
    import("./scene").then(({ createPhotoScene }) => createPhotoScene(canvas, START, (out) => setTally((t) => ({ fired: t.fired + 1, freed: t.freed + (out ? 1 : 0) }))))
  );

  useEffect(() => {
    scene?.update(s);
  }, [scene, s]);

  const set = (next: Partial<PhotoState>) => {
    const now = { ...s, ...next };
    setS(now);
    setCurves(trace(curves, s, now));
    if (now.line !== s.line || now.knownW !== s.knownW) setTally({ fired: 0, freed: 0 });
    setNote("");
  };
  const photon = s.view === "photon";
  const known = WORK_TABLE.find((m) => m.w === s.knownW)!;
  const setVolts = (v: number) => set({ volts: Math.max(-V_LIMIT, Math.min(V_LIMIT, Math.round(v * 100) / 100)) });
  const amps = s.power ? current(LINES[s.line].nm, s.metal, s.intensity, s.volts) : 0;
  const mine = two[s.metal];
  const setMine = (next: Partial<Part2>) => setTwo({ ...two, [s.metal]: { ...mine, ...next } });

  /** อ่าน V_s จากตำแหน่งปุ่มปัจจุบัน — คืนค่า null พร้อมคำแนะนำถ้ายังไม่ใช่จุดหยุดยั้ง */
  function readStop(): Stop {
    if (!s.power) return hint("เปิดหลอดไอปรอทก่อน");
    if (amps > 0) return hint("กระแสยังไม่เป็นศูนย์ หมุนแรงดันไปทางลบอีก");
    if (s.volts >= 0) return "none";
    if (current(LINES[s.line].nm, s.metal, s.intensity, 0) === 0) return hint("ลองหมุนแรงดันกลับมาที่ 0 ก่อน แล้วดูว่ามีกระแสไหม");
    if (current(LINES[s.line].nm, s.metal, s.intensity, s.volts + 0.02) === 0) return hint("กระแสเป็นศูนย์แล้ว แต่เลยจุดหยุดยั้งมา ค่อย ๆ หมุนกลับจนกระแสเกือบเริ่มไหล");
    return -s.volts;
  }
  function hint(text: string) {
    setNote(text);
    return null;
  }

  // ---------------------------------------------------------------- ตอนที่ 1
  const key = `${s.metal}${s.line}`;
  const level = LEVELS.indexOf(s.intensity);
  function recordOne(kind: "sat" | "stop") {
    if (one.key && one.key !== key) return void hint(`ตอนที่ 1 ต้องใช้แสงและโลหะเดิมตลอด คือโลหะ ${one.key[0]} กับแสง ${lineName(Number(one.key[1]))}`);
    if (level < 0) return;
    let value: number;
    if (kind === "sat") {
      if (!s.power) return void hint("เปิดหลอดไอปรอทก่อน");
      if (s.volts < V_LIMIT - 0.2) return void hint("หมุนแรงดันไปทางบวกจนสุดก่อน กระแสจึงจะสูงสุด");
      if (amps === 0) return void hint("แสงนี้ไม่ทำให้เกิดโฟโตอิเล็กตรอน ลองเปลี่ยนแสง");
      value = amps;
    } else {
      const v = readStop();
      if (v === null) return;
      if (v === "none") return void hint("แสงนี้ไม่ทำให้เกิดโฟโตอิเล็กตรอน ลองเปลี่ยนแสง");
      value = v;
    }
    setOne({ ...one, key, [kind]: one[kind].map((x, i) => (i === level ? value : x)) });
    setNote("");
  }
  const done1 = [...one.sat, ...one.stop].every((x) => x !== null);

  // ---------------------------------------------------------------- ตอนที่ 2
  function recordTwo() {
    const v = readStop();
    if (v !== null) setMine({ stops: mine.stops.map((x, i) => (i === s.line ? v : x)) });
  }
  const points = mine.stops.flatMap((v, i) => (typeof v === "number" ? [{ f: frequency(LINES[i].nm), v }] : []));
  const enough = points.length >= MIN_POINTS;
  const fits = enough && misfit(points, mine.slope, mine.f0) <= 0.02;

  return (
    <LabLayout
      title="ปรากฏการณ์โฟโตอิเล็กทริก"
      source="แลปเสริม ฟิสิกส์ เล่ม 6 หัวข้อ 19.2 หน้า 81–92"
      stage={
        <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของหลอดไอปรอท จานแผ่นกรองแสง หลอดโฟโต และมิเตอร์" ready={scene !== null} failed={failed} hint={s.view === "table" ? "ลากเพื่อหมุนดูรอบโต๊ะ" : "ภาพขยายแบบจำลอง จุดฟ้าคือโฟโตอิเล็กตรอน ของจริงมองไม่เห็น"}>
          <Views
            options={[
              ["table", "มุมโต๊ะ"],
              ["model", "ขยายในหลอด"],
              ["photon", "ยิงทีละโฟตอน"],
            ]}
            value={s.view}
            onPick={(v: PhotoView) => {
              setS({ ...s, view: v });
              setNote("");
              if (s.view === v) scene?.recenter();
            }}
          />
        </SceneFrame>
      }
      float={
        photon ? (
          <EnergyBars line={s.line} metal={known.name} w={known.w} fired={tally.fired} freed={tally.freed} />
        ) : (
          graph && <CurrentGraph curves={curves} volts={s.volts} amps={amps} live={s.power} onHide={() => setGraph(false)} onClear={() => setCurves(curves.slice(-1))} />
        )
      }
      controls={
        <>
          {photon ? (
            <div className="flex flex-wrap gap-2">
              {[1, 5].map((n) => (
                <button key={n} type="button" disabled={!scene} onClick={() => scene?.fire(n)} className={chip(false)}>
                  ยิงโฟตอน {n} ตัว
                </button>
              ))}
            </div>
          ) : (
            <>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={s.power} onClick={() => set({ power: !s.power })} className={chip(s.power)}>
                หลอดไอปรอท: {s.power ? "เปิด" : "ปิด"}
              </button>
              <button type="button" aria-pressed={graph} onClick={() => setGraph(!graph)} className={chip(graph)}>
                กราฟ I–V
              </button>
              {s.view === "table" ? (
                <button type="button" aria-pressed={!s.roomLight} onClick={() => set({ roomLight: !s.roomLight })} className={chip(!s.roomLight)}>
                  ไฟห้อง: {s.roomLight ? "เปิด" : "ปิด"}
                </button>
              ) : (
                <>
                  <button type="button" aria-pressed={s.electrons} onClick={() => set({ electrons: !s.electrons })} className={chip(s.electrons)}>
                    แสดงอิเล็กตรอน: {s.electrons ? "เปิด" : "ปิด"}
                  </button>
                  <button type="button" disabled={!s.electrons} aria-pressed={s.fastest} onClick={() => set({ fastest: !s.fastest })} className={chip(s.fastest)}>
                    เฉพาะพลังงานสูงสุด
                  </button>
                </>
              )}
            </div>
            <div className="w-80 max-w-full space-y-1">
            <div className="grid grid-cols-2 gap-2 text-sm text-slate-600">
              <p>
                ความต่างศักย์ <b className="block font-num tnum text-xl text-slate-800">{signed(s.volts)} V</b>
              </p>
              <p>
                กระแส <b className="block font-num tnum text-xl text-slate-800">{amps.toFixed(2)} µA</b>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setVolts(s.volts - 0.01)} className={chip(false)} aria-label="ลดความต่างศักย์ 0.01 โวลต์">
                −0.01
              </button>
              <input
                type="range"
                aria-label="ความต่างศักย์ระหว่างแอโนดกับแคโทด (โวลต์)"
                min={-V_LIMIT}
                max={V_LIMIT}
                step={0.01}
                value={s.volts}
                onChange={(e) => setVolts(Number(e.target.value))}
                className="h-11 min-w-0 flex-1 accent-[var(--trace-cyan)]"
              />
              <button type="button" onClick={() => setVolts(s.volts + 0.01)} className={chip(false)} aria-label="เพิ่มความต่างศักย์ 0.01 โวลต์">
                +0.01
              </button>
            </div>
            {note && (
              <p role="status" className="text-sm font-semibold text-amber-700">
                {note}
              </p>
            )}
            </div>
            {part === 1 ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => recordOne("sat")} className={`${chip(false)} py-2`}>
                  บันทึกกระแสสูงสุด
                </button>
                <button type="button" onClick={() => recordOne("stop")} className={`${chip(false)} py-2`}>
                  บันทึก V<sub>s</sub>
                </button>
              </div>
            ) : (
                <button type="button" onClick={recordTwo} className={chip(false)}>
                  บันทึกค่าของแสง {LINES[s.line].nm} nm
                </button>
            )}
            </>
          )}
          <Group legend="แผ่นกรองแสง (ความยาวคลื่น)">
            {LINES.map((l, i) => (
              <button key={l.nm} type="button" aria-pressed={s.line === i} onClick={() => set({ line: i })} className={chip(s.line === i)}>
                <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ background: l.color }} />
                {lineName(i)}
              </button>
            ))}
          </Group>
          {photon ? (
            <Group legend="โลหะที่ใช้ทำแคโทด (W จากตาราง 19.2)">
              {WORK_TABLE.map((m) => (
                <button key={m.symbol} type="button" aria-pressed={m === known} onClick={() => set({ knownW: m.w })} className={chip(m === known)}>
                  {m.name} {m.w.toFixed(1)} eV
                </button>
              ))}
            </Group>
          ) : (
            <>
              <Group legend="ความเข้มแสง (ปรับที่ม่านแสง)">
                {LEVELS.map((v) => (
                  <button key={v} type="button" aria-pressed={s.intensity === v} onClick={() => set({ intensity: v })} className={chip(s.intensity === v)}>
                    {v * 100}%
                  </button>
                ))}
              </Group>
              <Group legend="โลหะที่ใช้ทำแคโทด">
                {METAL_IDS.map((m) => (
                  <button key={m} type="button" aria-pressed={s.metal === m} onClick={() => set({ metal: m })} className={chip(s.metal === m)}>
                    โลหะ {m}
                  </button>
                ))}
              </Group>
            </>
          )}
        </>
      }
    >
        <div className="flex flex-wrap gap-2">
          {([1, 2] as const).map((n) => (
            <button key={n} type="button" aria-pressed={part === n} onClick={() => (setPart(n), setNote(""))} className={chip(part === n)}>
              ตอนที่ {n}: {n === 1 ? "ความเข้มแสง" : "ความถี่แสง"}
            </button>
          ))}
        </div>

        {part === 1 ? (
          <Panel title="ความเข้มแสงมีผลอย่างไร" aside={one.key && <Clear onClick={() => setOne(emptyPart1())} />}>
            <p className="text-sm text-slate-600">
              ใช้แสงและโลหะเดิม เปลี่ยนเฉพาะความเข้ม แต่ละความเข้มให้วัด 2 ค่า: กระแสสูงสุด (หมุนแรงดันไปทางบวกจนสุด) และความต่างศักย์หยุดยั้ง V<sub>s</sub> (หมุนไปทางลบจนกระแสเป็นศูนย์พอดี)
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-right text-xs text-slate-500">
                  <th className="py-1.5 text-left font-medium">ความเข้ม</th>
                  <th className="font-medium">กระแสสูงสุด (µA)</th>
                  <th className="font-medium">
                    V<sub>s</sub> (V)
                  </th>
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((v, i) => (
                  <tr key={v} className={`border-b border-slate-100 text-right font-num tnum text-base text-slate-800 ${i === level ? "bg-[color-mix(in_oklch,var(--trace-cyan)_10%,transparent)]" : ""}`}>
                    <td className="py-1.5 text-left">{v * 100}%</td>
                    <td>{one.sat[i]?.toFixed(2) ?? "–"}</td>
                    <td>{one.stop[i]?.toFixed(2) ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Choice
              legend="เมื่อเพิ่มความเข้มแสง กระแสสูงสุด"
              options={["เพิ่มขึ้น", "เท่าเดิม", "ลดลง"]}
              value={one.a}
              disabled={!done1}
              onPick={(a) => setOne({ ...one, a })}
              right="เพิ่มขึ้น"
              good="ถูกต้อง แสงเข้มขึ้นคือโฟตอนมากขึ้น โฟโตอิเล็กตรอนจึงหลุดออกมามากขึ้น"
              bad="ดูช่องกระแสสูงสุดในตารางอีกครั้ง"
            />
            <Choice
              legend="เมื่อเพิ่มความเข้มแสง ความต่างศักย์หยุดยั้ง"
              options={["เพิ่มขึ้น", "เท่าเดิม", "ลดลง"]}
              value={one.b}
              disabled={!done1}
              onPick={(b) => setOne({ ...one, b })}
              right="เท่าเดิม"
              good="ถูกต้อง พลังงานของโฟตอนแต่ละตัวเท่าเดิม พลังงานจลน์สูงสุดจึงไม่เปลี่ยน"
              bad="ดูช่อง V_s ในตารางอีกครั้ง ค่าต่างกันจริงไหม"
            />
            {!done1 && <p className="text-xs text-slate-500">ตอบได้เมื่อบันทึกครบทั้ง 3 ความเข้ม</p>}
          </Panel>
        ) : (
          <>
            <Panel title={`ความต่างศักย์หยุดยั้งของโลหะ ${s.metal}`} aside={mine.stops.some((v) => v !== null) && <Clear onClick={() => setTwo({ ...two, [s.metal]: emptyPart2() })} />}>
              <p className="text-sm text-slate-600">เปลี่ยนแผ่นกรองทีละสี หมุนแรงดันไปทางลบจนกระแสเป็นศูนย์พอดี แล้วบันทึก ถ้าที่ 0 V ก็ไม่มีกระแสเลย ให้บันทึกได้ทันที</p>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-right text-xs text-slate-500">
                    <th className="py-1.5 text-left font-medium">แสง</th>
                    <th className="font-medium">f (×10¹⁴ Hz)</th>
                    <th className="font-medium">
                      V<sub>s</sub> (V)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {LINES.map((l, i) => {
                    const v = mine.stops[i];
                    return (
                      <tr key={l.nm} className={`border-b border-slate-100 text-right font-num tnum text-base text-slate-800 ${i === s.line ? "bg-[color-mix(in_oklch,var(--trace-cyan)_10%,transparent)]" : ""}`}>
                        <td className="py-1.5 text-left">{lineName(i)}</td>
                        <td>{frequency(l.nm).toFixed(2)}</td>
                        <td>{v === null ? "–" : v === "none" ? <span className="text-sm">ไม่มีกระแส</span> : v.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Panel>

            <Panel title="หาค่าคงตัวของพลังค์จากกราฟ">
              {!enough ? (
                <p className="text-sm text-slate-600">
                  บันทึก V<sub>s</sub> ให้ได้อย่างน้อย {MIN_POINTS} สีก่อน แล้วกราฟจะขึ้นที่นี่
                </p>
              ) : (
                <>
                  <Graph points={points} slope={mine.slope} f0={mine.f0} />
                  <Slider label="จุดตัดแกน f (ความถี่ขีดเริ่ม f₀)" value={mine.f0} min={4} max={8} step={0.01} show={`${mine.f0.toFixed(2)} ×10¹⁴ Hz`} onChange={(f0) => setMine({ f0 })} />
                  <Slider label="ความชันของเส้น" value={mine.slope} min={0.2} max={0.6} step={0.001} show={`${mine.slope.toFixed(3)} V ต่อ 10¹⁴ Hz`} onChange={(slope) => setMine({ slope })} />
                  <p role="status" className={`text-sm font-semibold ${fits ? "text-green-700" : "text-amber-700"}`}>
                    {fits ? "เส้นผ่านแนวจุดทุกจุดแล้ว คำนวณต่อได้เลย" : "เลื่อนสองแถบนี้ให้เส้นผ่านแนวจุดทุกจุด"}
                  </p>
                  <Answers two={mine} metal={s.metal} ready={fits} onChange={setMine} />
                </>
              )}
            </Panel>
          </>
        )}
    </LabLayout>
  );
}

function Answers({ two, metal, ready, onChange }: { two: Part2; metal: MetalId; ready: boolean; onChange: (n: Partial<Part2>) => void }) {
  const h = parseNumber(two.h);
  const w = parseNumber(two.w);
  const hMine = planckFromSlope(two.slope);
  const wMine = two.slope * two.f0; // W/e = ความชัน × f₀
  const hOk = h !== null && Math.abs(h - hMine) <= 0.03 * hMine;
  const wOk = w !== null && Math.abs(w - wMine) <= 0.04;
  const real = metalOf(metal);
  const err = h === null ? 0 : (Math.abs(h - PLANCK * 1e34) / (PLANCK * 1e34)) * 100;
  return (
    <fieldset disabled={!ready} className="min-w-0 space-y-3 disabled:opacity-50">
      <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-700">
        <span>
          h = e × ความชัน <span className="text-slate-500">(e = 1.602×10⁻¹⁹ C)</span>
        </span>
        <span className="font-num text-base">
          <input inputMode="decimal" aria-label="ค่าคงตัวของพลังค์ที่คำนวณได้ หน่วย 10 กำลังลบ 34 จูลวินาที" value={two.h} onChange={(e) => onChange({ h: e.target.value })} className={`${field} w-20`} /> ×10⁻³⁴ J·s
        </span>
      </label>
      {h !== null && (
        <p role="status" className={`text-sm font-semibold ${hOk ? "text-green-700" : "text-red-700"}`}>
          {hOk ? `ถูกต้อง คลาดเคลื่อนจาก 6.626×10⁻³⁴ J·s อยู่ ${err.toFixed(1)}%` : "ยังไม่ตรงกับความชันของเส้น อย่าลืมว่าแกน f คูณ 10¹⁴ อยู่"}
        </p>
      )}
      <label className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-700">
        ฟังก์ชันงาน W = hf₀
        <span className="font-num text-base">
          <input inputMode="decimal" aria-label="ฟังก์ชันงาน หน่วยอิเล็กตรอนโวลต์" value={two.w} onChange={(e) => onChange({ w: e.target.value })} className={`${field} w-20`} /> eV
        </span>
      </label>
      {w !== null && (
        <p role="status" className={`text-sm font-semibold ${wOk ? "text-green-700" : "text-red-700"}`}>
          {wOk ? "ถูกต้อง เทียบกับตารางด้านล่างได้เลย" : "ยังไม่ตรง คูณ h กับ f₀ แล้วหารด้วย 1.602×10⁻¹⁹ เพื่อแปลงเป็น eV"}
        </p>
      )}
      <Choice
        legend={`เทียบตาราง 19.2 ในหนังสือหน้า 86 โลหะ ${metal} คือ`}
        options={WORK_TABLE.map((m) => `${m.name} ${m.w.toFixed(1)} eV`)}
        value={two.pick}
        disabled={!wOk}
        onPick={(pick) => onChange({ pick })}
        right={`${real.name} ${real.w.toFixed(1)} eV`}
        good={`ถูกต้อง โลหะ ${metal} คือ${real.name} (${real.symbol}) แสงที่ความถี่ต่ำกว่า f₀ จึงไม่ทำให้เกิดโฟโตอิเล็กตรอน`}
        bad="เทียบกับค่า W ที่คำนวณได้อีกครั้ง เลือกค่าที่ใกล้ที่สุด"
      />
    </fieldset>
  );
}

const G = { w: 420, h: 250, l: 38, r: 10, t: 10, b: 36, f0: 4, f1: 10, v1: 2 };
function Graph({ points, slope, f0 }: { points: { f: number; v: number }[]; slope: number; f0: number }) {
  const x = (f: number) => G.l + ((f - G.f0) / (G.f1 - G.f0)) * (G.w - G.l - G.r);
  const y = (v: number) => G.h - G.b - (v / G.v1) * (G.h - G.b - G.t);
  const end = Math.min(G.f1, f0 + G.v1 / slope);
  return (
    <svg viewBox={`0 0 ${G.w} ${G.h}`} className="w-full" role="img" aria-label={`กราฟความต่างศักย์หยุดยั้งกับความถี่แสง มี ${points.length} จุด`}>
      {[0, 0.5, 1, 1.5, 2].map((v) => (
        <g key={v}>
          <line x1={G.l} x2={G.w - G.r} y1={y(v)} y2={y(v)} stroke="var(--c-slate-200)" strokeWidth={v === 0 ? 1.5 : 1} strokeDasharray={v === 0 ? undefined : "3 3"} />
          <text x={G.l - 5} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--c-slate-600)" className="font-num">
            {v.toFixed(1)}
          </text>
        </g>
      ))}
      {[4, 5, 6, 7, 8, 9, 10].map((f) => (
        <text key={f} x={x(f)} y={G.h - G.b + 15} textAnchor="middle" fontSize="12" fill="var(--c-slate-600)" className="font-num">
          {f}
        </text>
      ))}
      <text x={(G.l + G.w - G.r) / 2} y={G.h - 4} textAnchor="middle" fontSize="12" fill="var(--c-slate-600)">
        f (×10¹⁴ Hz)
      </text>
      <text x={G.l + 6} y={G.t + 10} fontSize="12" fill="var(--c-slate-600)">
        Vs (V)
      </text>
      <line x1={x(f0)} y1={y(0)} x2={x(end)} y2={y(slope * (end - f0))} stroke="var(--trace-cyan)" strokeWidth="2" />
      <circle cx={x(f0)} cy={y(0)} r="4.5" fill="none" stroke="var(--trace-cyan)" strokeWidth="2" />
      {points.map((p) => (
        <circle key={p.f} cx={x(p.f)} cy={y(p.v)} r="4" fill="var(--trace-magenta)" />
      ))}
    </svg>
  );
}

function Slider(p: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      <span className="flex flex-wrap items-baseline justify-between gap-x-2">
        {p.label}
        <span className="font-num tnum text-base text-slate-800">{p.show}</span>
      </span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} className="h-11 w-full accent-[var(--trace-cyan)]" />
    </label>
  );
}

function Group({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-sm font-medium text-slate-700">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Clear({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={() => window.confirm("ล้างค่าที่บันทึกไว้ในตารางนี้?") && onClick()} className="min-h-11 rounded-sm px-2 text-sm text-slate-500 underline underline-offset-2 hover:text-slate-800 sm:min-h-0">
      ล้างตาราง
    </button>
  );
}
