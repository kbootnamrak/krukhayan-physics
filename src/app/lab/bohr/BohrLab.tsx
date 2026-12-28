"use client";

import { useRef, useState, useEffect } from "react";
import { FREE, LEVELS, PHOTONS, energy, light, wavelength } from "@/lib/bohr";
import { Reading, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, Readout, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import { EnergyLevels, type Jump } from "./EnergyLevels";
import type { BohrEvent, BohrView } from "./scene";

/**
 * แลปเสริม ระดับพลังงานของอะตอมไฮโดรเจน (หน้า 66–76)
 * ตอนที่ 1 คำนวณระดับพลังงาน · ตอนที่ 2 อนุกรมบัลเมอร์ · ตอนที่ 3 การดูดกลืนโฟตอน
 */
const BALMER = [3, 4, 5, 6];
const GROUND = PHOTONS.filter((e) => e >= 5); // โฟตอนที่ให้ลองยิงจากสถานะพื้น
const minus = (v: number) => v.toFixed(2).replace("-", "−");

function describe(e: BohrEvent | null, n: number): string {
  if (!e) return "อิเล็กตรอนอยู่ที่สถานะพื้น n = 1";
  if (e.kind === "emit") {
    const l = light(wavelength(e.from, e.to));
    return `ปล่อยโฟตอน ${e.photon.toFixed(2)} eV · ${l.visible ? `แสงสี${l.name}` : `${l.name} ตามองไม่เห็น`}`;
  }
  if (e.kind === "pass") return `โฟตอน ${e.photon.toFixed(2)} eV ผ่านไป ไม่ถูกดูดกลืน`;
  if (e.kind === "absorb") return e.to === FREE ? `ดูดกลืน ${e.photon.toFixed(2)} eV อิเล็กตรอนหลุดจากอะตอม` : `ดูดกลืน ${e.photon.toFixed(2)} eV ขึ้นไปที่ n = ${e.to}`;
  return `อิเล็กตรอนอยู่ที่ n = ${n}`;
}

export default function BohrLab() {
  const [view, setView] = useState<BohrView>("whole");
  const [n, setN] = useState(1);
  const [last, setLast] = useState<BohrEvent | null>(null);
  const [aiming, setAiming] = useState(false);
  const [ev, setEv] = useState(10.2);
  const [jumps, setJumps] = useState<Jump[]>([]);
  const [levels, setLevels] = useState<Record<number, number>>({ 1: -13.6 });
  const [waves, setWaves] = useState<Record<number, number>>({});
  const [taken, setTaken] = useState<Record<string, string>>({});
  const [graph, setGraph] = useState(true);
  const [part, setPart] = useState<1 | 2 | 3>(1);
  const pick = useAnswers();

  const onEvent = useRef((e: BohrEvent) => {
    setLast(e);
    setN(e.to);
    setAiming(false);
    if (e.kind === "emit") setJumps((o) => [...o.filter((j) => j.from !== e.from || j.to !== e.to), { from: e.from, to: e.to }]);
    if (e.from === 1 && (e.kind === "absorb" || e.kind === "pass")) setTaken((o) => ({ ...o, [e.photon]: e.kind === "pass" ? "ผ่านไป" : e.to === FREE ? "อิเล็กตรอนหลุด" : `ขึ้นไป n = ${e.to}` }));
  });
  const { canvasRef, scene, failed } = useScene((canvas) => import("./scene").then(({ createBohrScene }) => createBohrScene(canvas, { view: "whole" }, (e) => onEvent.current(e))));
  useEffect(() => scene?.set({ view }), [scene, view]);

  const free = n === FREE;
  const off = !scene || aiming;
  const seen = BALMER.filter((m) => jumps.some((j) => j.from === m && j.to === 2));
  const nextWave = seen.find((m) => waves[m] === undefined);
  const nextLevel = [2, 3, 4].find((m) => levels[m] === undefined);
  const done2 = BALMER.every((m) => waves[m] !== undefined);
  const done3 = GROUND.every((e) => taken[e]);

  return (
    <LabLayout
      title="ระดับพลังงานของอะตอมไฮโดรเจน"
      source="แลปเสริม ฟิสิกส์ เล่ม 6 หัวข้อ 19.1.2 หน้า 66–76"
      stage={
        <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของอะตอมไฮโดรเจนตามแบบจำลองของโบร์ มีวงโคจร n เท่ากับ 1 ถึง 6" ready={scene !== null} failed={failed} hint="รัศมีวงโคจรตามสัดส่วน n² แต่ขยายขนาดอนุภาคให้มองเห็น">
          <Views
            options={[
              ["whole", "ทั้งอะตอม"],
              ["inner", "วงโคจรชั้นใน"],
            ]}
            value={view}
            onPick={(v) => (v === view ? scene?.recenter() : setView(v))}
          />
        </SceneFrame>
      }
      float={graph && <EnergyLevels n={n} jumps={jumps} onHide={() => setGraph(false)} />}
      controls={
        <>
          <Readout label="อิเล็กตรอน">
            <span className="inline-block min-w-36">{free ? "หลุดแล้ว" : `n = ${n} · ${minus(energy(n))} eV`}</span>
          </Readout>
          <p role="status" className="min-w-0 text-sm font-semibold text-slate-800 sm:min-w-72">
            {describe(last, n)}
          </p>
          <Pick
            legend={free ? "เริ่มอะตอมใหม่ที่ n" : "กระตุ้นอิเล็กตรอนไปที่ n"}
            options={LEVELS.map((m) => [m, String(m)] as [number, string])}
            value={n}
            onPick={(m) => {
              if (!off) scene.place(m);
            }}
          />
          <fieldset disabled={off || free || n === 1} className="min-w-0 space-y-1 disabled:opacity-50">
            <legend className="text-sm text-slate-600">ปล่อยแสงแล้วลงไปที่ n</legend>
            <Row>
              {LEVELS.slice(0, 5).map((m) => (
                <button key={m} type="button" disabled={m >= n} onClick={() => scene?.emit(m)} className={chip(false)}>
                  {m}
                </button>
              ))}
            </Row>
          </fieldset>
          <Pick legend="พลังงานของโฟตอนที่จะยิง (eV)" options={PHOTONS.map((e) => [e, e.toFixed(2)] as [number, string])} value={ev} onPick={setEv} />
          <Row>
            <button type="button" disabled={off || free} onClick={() => scene?.shoot(ev) && setAiming(true)} className={chip(true)}>
              ยิงโฟตอน
            </button>
            {!graph && (
              <button type="button" onClick={() => setGraph(true)} className={chip(false)}>
                แสดงระดับพลังงาน
              </button>
            )}
            {jumps.length > 0 && (
              <button type="button" onClick={() => setJumps([])} className={chip(false)}>
                ล้างเส้นสเปกตรัม
              </button>
            )}
          </Row>
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        {([[1, "ตอนที่ 1: ระดับพลังงาน"], [2, "ตอนที่ 2: บัลเมอร์"], [3, "ตอนที่ 3: ดูดกลืน"]] as [1 | 2 | 3, string][]).map(([p, label]) => (
          <button key={p} type="button" aria-pressed={part === p} onClick={() => setPart(p)} className={chip(part === p)}>
            {label}
          </button>
        ))}
      </div>

      {part === 1 && (
        <Panel title="พลังงานของอิเล็กตรอนในแต่ละวง">
          <p className="text-sm text-slate-600">
            ใช้ E<sub>n</sub> = −13.6 eV / n² คำนวณแล้วตรวจกับแผนภาพ
          </p>
          <Table head={["n", "รัศมีวงโคจร", "พลังงาน (eV)"]} rows={[1, 2, 3, 4].map((m) => [m, m === 1 ? "a₀" : `${m * m} a₀`, levels[m] === undefined ? "–" : minus(levels[m])])} />
          {nextLevel && (
            <Reading
              key={nextLevel}
              label={`ขนาดของพลังงานที่ n = ${nextLevel} (ไม่ต้องใส่เครื่องหมายลบ)`}
              unit="eV"
              check={(v) => {
                if (Math.abs(Math.abs(v) + energy(nextLevel)) > 0.011) return `ยังไม่ถูก ใช้ 13.6 หารด้วย ${nextLevel}²`;
                setLevels({ ...levels, [nextLevel]: energy(nextLevel) });
                return null;
              }}
            />
          )}
          <Choice {...pick("พลังงานเป็นลบหมายความว่าอะไร")} options={["อิเล็กตรอนมีประจุลบ", "อิเล็กตรอนถูกยึดไว้กับอะตอม", "อิเล็กตรอนหยุดนิ่ง"]} disabled={nextLevel !== undefined} right="อิเล็กตรอนถูกยึดไว้กับอะตอม" good="ถูกต้อง ต้องให้พลังงานจึงจะหลุดออกไปได้" bad="ที่ 0 eV อิเล็กตรอนหลุดพอดี แล้วค่าที่ต่ำกว่านั้นหมายถึงอะไร" />
          <Choice {...pick("พลังงานไอออไนเซชันจากสถานะพื้นมีค่าเท่าใด")} options={["3.40 eV", "10.20 eV", "13.6 eV"]} disabled={nextLevel !== undefined} right="13.6 eV" good="ถูกต้อง เท่ากับขนาดของพลังงานที่ n = 1" bad="ดูระยะจาก n = 1 ขึ้นไปถึง 0 eV" />
        </Panel>
      )}

      {part === 2 && (
        <Panel title="แสงที่ตามองเห็นจากไฮโดรเจน" aside={<span className="font-num text-sm text-slate-600">{Object.keys(waves).length}/{BALMER.length}</span>}>
          <p className="text-sm text-slate-600">กระตุ้นอิเล็กตรอนไปที่ n = 3, 4, 5, 6 แล้วให้ลงมาที่ n = 2 ทีละครั้ง จากนั้นคำนวณความยาวคลื่น</p>
          <p className="text-sm text-slate-600">
            1/λ = R<sub>H</sub> (1/2² − 1/n²) เมื่อ R<sub>H</sub> = 1.0974 × 10⁷ m⁻¹
          </p>
          <Table
            head={["จาก → ไป", "ผลต่างพลังงาน (eV)", "λ (nm)", "สี"]}
            rows={BALMER.map((m) => (seen.includes(m) || waves[m] ? [`${m} → 2`, (energy(m) - energy(2)).toFixed(2), waves[m]?.toFixed(1) ?? "–", light(wavelength(m, 2)).name] : [`${m} → 2`, "–", "–", "–"]))}
          />
          {nextWave ? (
            <Reading
              key={nextWave}
              label={`ความยาวคลื่นเมื่อเปลี่ยนจาก n = ${nextWave} ไป n = 2`}
              unit="nm"
              check={(v) => {
                if (Math.abs(v / wavelength(nextWave, 2) - 1) > 0.01) return v > 0 && v < 1e-3 ? "ตอบเป็นนาโนเมตร (1 nm = 10⁻⁹ m)" : `ยังไม่ถูก แทน n = ${nextWave} แล้วกลับเศษเป็นส่วน`;
                setWaves({ ...waves, [nextWave]: wavelength(nextWave, 2) });
                return null;
              }}
            />
          ) : (
            !done2 && <p className="text-xs text-slate-600">ปล่อยแสงลงมาที่ n = 2 ก่อน จึงจะกรอกความยาวคลื่นได้</p>
          )}
          <Choice {...pick("เส้นใดมีความยาวคลื่นมากที่สุด")} options={["3 → 2", "4 → 2", "6 → 2"]} disabled={!done2} right="3 → 2" good="ถูกต้อง ผลต่างพลังงานน้อยที่สุด ความยาวคลื่นจึงมากที่สุด" bad="เทียบผลต่างพลังงานกับ λ ในตาราง" />
          <Choice {...pick("ทำไมสเปกตรัมของไฮโดรเจนเป็นเส้น ไม่ต่อเนื่อง")} options={["ระดับพลังงานมีเฉพาะบางค่า", "แสงบางสีถูกแก้วดูดกลืน", "อิเล็กตรอนมีตัวเดียว"]} disabled={!done2} right="ระดับพลังงานมีเฉพาะบางค่า" good="ถูกต้อง ผลต่างพลังงาน hf = Ei − Ef จึงมีเฉพาะบางค่าด้วย" bad="อิเล็กตรอนอยู่ระหว่างสองวงโคจรได้หรือไม่" />
          <Choice {...pick("เมื่อลงมาที่ n = 1 ได้แสงชนิดใด")} options={["แสงที่ตามองเห็น", "อัลตราไวโอเลต", "อินฟราเรด"]} disabled={!done2} right="อัลตราไวโอเลต" good="ถูกต้อง ผลต่างพลังงานอย่างน้อย 10.2 eV มากกว่าแสงที่ตามองเห็น" bad="ลองให้อิเล็กตรอนจาก n = 2 ลงไป n = 1" />
        </Panel>
      )}

      {part === 3 && (
        <Panel title="โฟตอนแบบใดถูกดูดกลืน" aside={<span className="font-num text-sm text-slate-600">{Object.keys(taken).length}/{GROUND.length}</span>}>
          <p className="text-sm text-slate-600">ให้อิเล็กตรอนอยู่ที่ n = 1 แล้วยิงโฟตอนทีละค่า ผลจะลงตารางให้เอง</p>
          <Table head={["พลังงานโฟตอน (eV)", "ผล"]} rows={GROUND.map((e) => [e.toFixed(2), taken[e] ?? "–"])} />
          <Choice {...pick("ทำไมโฟตอน 11.00 eV ไม่ถูกดูดกลืน")} options={["พลังงานน้อยเกินไป", "ไม่ตรงกับผลต่างของระดับพลังงาน", "พลังงานมากเกินไป"]} disabled={!done3} right="ไม่ตรงกับผลต่างของระดับพลังงาน" good="ถูกต้อง โฟตอน 10.20 eV มีพลังงานน้อยกว่าแต่ถูกดูดกลืนได้" bad="โฟตอน 10.20 และ 12.09 eV ถูกดูดกลืนทั้งคู่ แล้วค่าระหว่างกลางล่ะ" />
          <Choice {...pick("โฟตอน 14.00 eV ทำให้เกิดอะไร และเหลือพลังงานเท่าใด")} options={["ขึ้นไป n = 6 ไม่เหลือ", "หลุดจากอะตอม เหลือ 0.40 eV", "ผ่านไปโดยไม่เกิดอะไร"]} disabled={!done3} right="หลุดจากอะตอม เหลือ 0.40 eV" good="ถูกต้อง ใช้ 13.6 eV ที่เหลือเป็นพลังงานจลน์ของอิเล็กตรอน" bad="เทียบ 14.00 eV กับพลังงานไอออไนเซชัน" />
          {!done3 && <p className="text-xs text-slate-600">ตอบได้เมื่อยิงครบทุกค่า</p>}
        </Panel>
      )}
    </LabLayout>
  );
}
