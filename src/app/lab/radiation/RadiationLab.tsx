"use client";

import { useEffect, useRef, useState } from "react";
import { ABSORBERS, ABSORBER_IDS, COUNT_SECONDS, D_MAX, D_MIN, FIELDS, RAYS, RAY_NAME, SOURCES, SOURCE_IDS, fieldLabel, type AbsorberId, type SourceId } from "@/lib/radiation";
import { Graph, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, Readout, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import type { RadState } from "./scene";

/**
 * แลปเสริม รังสีแอลฟา บีตา และแกมมา (หัวข้อ 20.2)
 * ตอนที่ 1 การเบนในสนามแม่เหล็ก · ตอนที่ 2 แผ่นกั้นและสารปริศนา · ตอนที่ 3 ระยะกับการป้องกันรังสี
 */
const START: RadState = { view: "bench", source: "am", absorber: "none", distance: D_MIN, field: 0, into: true, rays: true, roomLight: true };
const DOT = { alpha: "bg-[#ff5a3c]", beta: "bg-[#4be07a]", gamma: "bg-[#d977ff]" } as const;

const ROWS: SourceId[] = ["none", "am", "sr", "co", "x"];
const SPOTS = [5, 10, 15, 20, 30];
type Cell = { n: number; d: number };
type Part = 1 | 2 | 3;

export default function RadiationLab() {
  const [s, setS] = useState<RadState>(START);
  const [part, setPart] = useState<Part>(2);
  const [count, setCount] = useState<{ n: number; left: number; done: boolean } | null>(null);
  const [sheet, setSheet] = useState<Partial<Record<string, Cell>>>({});
  const [far, setFar] = useState<Record<number, number>>({});
  const [note, setNote] = useState("");
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const loud = useRef(false);
  const pick = useAnswers();

  const click = () => {
    const a = audio.current;
    if (!a || !loud.current) return;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = "square";
    o.frequency.value = 1700;
    g.gain.setValueAtTime(0.05, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.012);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + 0.015);
  };
  const events = useRef({ onCount: (n: number, left: number, done: boolean) => setCount({ n, left, done }), onClick: click });
  const { canvasRef, scene, failed } = useScene((canvas) => import("./scene").then(({ createRadiationScene }) => createRadiationScene(canvas, START, { onCount: (...a) => events.current.onCount(...a), onClick: () => events.current.onClick() })));

  useEffect(() => scene?.set(s), [scene, s]);
  useEffect(() => () => void audio.current?.close(), []);

  const set = (next: Partial<RadState>) => {
    setS({ ...s, ...next });
    setNote("");
    if ("source" in next || "absorber" in next || "distance" in next || "view" in next) setCount(null);
  };
  const counting = count !== null && !count.done;
  const ready = count?.done === true;
  const key = (src: SourceId, a: AbsorberId) => `${src}/${a}`;

  function recordSheet() {
    if (!count) return;
    if (s.source === "ra") return setNote("ตารางนี้ใช้กับต้นกำเนิดอื่น เรเดียมให้ดูในสนามแม่เหล็ก");
    if (s.source === "none" && s.absorber !== "none") return setNote("วัดรังสีพื้นหลังโดยไม่ใส่แผ่นกั้น");
    const other = ABSORBER_IDS.map((a) => (a === s.absorber ? undefined : sheet[key(s.source, a)])).find((c) => c && c.d !== s.distance);
    if (other) return setNote(`แถวนี้วัดที่ ${other.d} cm ให้ใช้ระยะเดิมจึงเทียบกันได้`);
    setSheet({ ...sheet, [key(s.source, s.absorber)]: { n: count.n, d: s.distance } });
    setPart(2);
    setNote("บันทึกลงตารางตอนที่ 2 แล้ว");
  }
  function recordFar() {
    if (!count) return;
    if (s.source !== "co" || s.absorber !== "none") return setNote("ตอนที่ 3 ใช้โคบอลต์-60 และไม่ใส่แผ่นกั้น");
    if (!SPOTS.includes(s.distance)) return setNote(`เลื่อนหัววัดไปที่ ${SPOTS.join(", ")} cm`);
    setFar({ ...far, [s.distance]: count.n });
    setPart(3);
    setNote("บันทึกลงตารางตอนที่ 3 แล้ว");
  }

  const need = ROWS.flatMap((r) => (r === "none" ? [key(r, "none")] : ABSORBER_IDS.filter((a) => !(r === "am" && a === "lead")).map((a) => key(r, a))));
  const got = need.filter((k) => sheet[k]).length;
  const done2 = got === need.length;
  const done3 = SPOTS.every((d) => far[d] !== undefined);
  const top = Math.max(200, ...Object.values(far));
  const unit = top > 400 ? 200 : 100;
  const ticks = Array.from({ length: Math.ceil(top / unit) + 1 }, (_, i) => i * unit);
  const bench = s.view === "bench";
  const emitted = s.source === "x" ? [] : RAYS.filter((r) => SOURCES[s.source].rate[r] !== undefined);

  return (
    <LabLayout
      title="รังสีแอลฟา บีตา และแกมมา"
      source="แลปเสริม ฟิสิกส์ เล่ม 6 หัวข้อ 20.2 หน้า 134–136"
      stage={
        <SceneFrame
          canvasRef={canvasRef}
          label={bench ? "ภาพ 3 มิติของต้นกำเนิดรังสีในภาชนะตะกั่ว แผ่นกั้น และหัววัดไกเกอร์บนรางมีสเกล" : "ภาพ 3 มิติของกล่องสุญญากาศในสนามแม่เหล็ก มีฟิล์มอยู่ด้านบน"}
          ready={scene !== null}
          failed={failed}
          hint={s.source === "x" ? "สาร X ไม่แสดงจุดสี ต้องสรุปจากค่าที่วัดและรอยบนฟิล์ม" : s.rays && emitted.length > 0 ? "จุดสีคือแบบจำลองรังสี ของจริงมองไม่เห็น" : "ลากเพื่อหมุนดูรอบโต๊ะ"}
        >
          <Views
            options={[
              ["bench", "วัดด้วยไกเกอร์"],
              ["field", "ในสนามแม่เหล็ก"],
            ]}
            value={s.view}
            onPick={(v) => {
              if (v === s.view) return scene?.recenter();
              set({ view: v });
              setPart(v === "field" ? 1 : 2);
            }}
          />
          {s.rays && emitted.length > 0 && (
            <ul className="pointer-events-none absolute left-2 top-[112px] space-y-1 rounded-sm bg-[oklch(16%_0.03_265_/_0.82)] px-2.5 py-1.5 text-sm text-[oklch(97%_0.01_265)] sm:top-[104px]">
              {emitted.map((r) => (
                <li key={r} className="flex items-center gap-2">
                  <span aria-hidden className={`size-2.5 rounded-full ${DOT[r]}`} />
                  {RAY_NAME[r]}
                </li>
              ))}
            </ul>
          )}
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
                    setCount({ n: 0, left: COUNT_SECONDS, done: false });
                    scene?.count();
                  }}
                  className={chip(true)}
                >
                  {counting ? "กำลังนับ..." : `นับ ${COUNT_SECONDS} วินาที`}
                </button>
              </Row>
              <div className="flex gap-5">
                <Readout label="นับได้">
                  <span className="inline-block min-w-20">{count ? `${count.n} ครั้ง` : "–"}</span>
                </Readout>
                <Readout label="เหลือเวลา">
                  <span className="inline-block min-w-14">{(count?.left ?? COUNT_SECONDS).toFixed(1)} s</span>
                </Readout>
              </div>
              <Row>
                <button type="button" disabled={!ready} onClick={recordSheet} className={chip(false)}>
                  บันทึกตารางแผ่นกั้น
                </button>
                <button type="button" disabled={!ready} onClick={recordFar} className={chip(false)}>
                  บันทึกตารางระยะ
                </button>
              </Row>
            </>
          ) : (
            <Row>
              <button type="button" disabled={!scene} onClick={() => scene?.newFilm()} className={chip(false)}>
                เปลี่ยนฟิล์มใหม่
              </button>
            </Row>
          )}
          <Pick legend="ต้นกำเนิดรังสี" options={SOURCE_IDS.map((id) => [id, SOURCES[id].label] as [SourceId, string])} value={s.source} onPick={(source) => set({ source })} />
          {bench ? (
            <>
              <Pick legend="แผ่นกั้น" options={ABSORBER_IDS.map((id) => [id, ABSORBERS[id].label] as [AbsorberId, string])} value={s.absorber} onPick={(absorber) => set({ absorber })} />
              <div className="space-y-1">
                <label htmlFor="rad-distance" className="block text-sm text-slate-600">
                  ระยะจากต้นกำเนิดถึงหัววัด <b className="font-num tnum text-base text-slate-800">{s.distance.toFixed(1)} cm</b>
                </label>
                <Row>
                  <button type="button" aria-label="ลดระยะ 0.5 เซนติเมตร" disabled={s.distance <= D_MIN} onClick={() => set({ distance: s.distance - 0.5 })} className={chip(false)}>
                    −0.5
                  </button>
                  <input id="rad-distance" type="range" min={D_MIN} max={D_MAX} step={0.5} value={s.distance} onChange={(e) => set({ distance: Number(e.target.value) })} className="h-11 w-36 accent-[var(--trace-cyan)] sm:h-9 sm:w-44" />
                  <button type="button" aria-label="เพิ่มระยะ 0.5 เซนติเมตร" disabled={s.distance >= D_MAX} onClick={() => set({ distance: s.distance + 0.5 })} className={chip(false)}>
                    +0.5
                  </button>
                </Row>
              </div>
            </>
          ) : (
            <>
              <Pick legend="ขนาดสนามแม่เหล็ก B" options={FIELDS.map((b) => [b, fieldLabel(b)] as [number, string])} value={s.field} onPick={(field) => set({ field })} />
              <Pick
                legend="ทิศของสนาม"
                options={[
                  [true, "พุ่งเข้าหาจอ"],
                  [false, "พุ่งออกจากจอ"],
                ]}
                value={s.into}
                onPick={(into) => set({ into })}
              />
            </>
          )}
          <Row>
            <button type="button" aria-pressed={s.rays} onClick={() => set({ rays: !s.rays })} className={chip(s.rays)}>
              แสดงรังสี: {s.rays ? "เปิด" : "ปิด"}
            </button>
            <button type="button" aria-pressed={!s.roomLight} onClick={() => set({ roomLight: !s.roomLight })} className={chip(!s.roomLight)}>
              ไฟห้อง: {s.roomLight ? "เปิด" : "ปิด"}
            </button>
            {bench && (
              <button
                type="button"
                aria-pressed={sound}
                onClick={() => {
                  audio.current ??= new AudioContext();
                  void audio.current.resume();
                  loud.current = !sound;
                  setSound(!sound);
                }}
                className={chip(sound)}
              >
                เสียงเครื่องนับ: {sound ? "เปิด" : "ปิด"}
              </button>
            )}
          </Row>
          {note && (
            <p role="status" className="w-full text-sm font-semibold text-amber-700">
              {note}
            </p>
          )}
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        {([[1, "ตอนที่ 1: สนามแม่เหล็ก"], [2, "ตอนที่ 2: แผ่นกั้น"], [3, "ตอนที่ 3: ระยะ"]] as [Part, string][]).map(([p, label]) => (
          <button key={p} type="button" aria-pressed={part === p} onClick={() => setPart(p)} className={chip(part === p)}>
            {label}
          </button>
        ))}
      </div>

      {part === 1 && (
        <Panel title="รังสีเบนในสนามแม่เหล็กอย่างไร">
          <p className="text-sm text-slate-600">ใช้เรเดียม-226 ซึ่งแผ่รังสีทั้งสามชนิด ลองสนามอ่อน (mT) แล้วเทียบกับสนามแรง (T) ดูแนวรังสีและรอยบนฟิล์ม</p>
          <Choice {...pick("รังสีที่ไม่เบนเลยไม่ว่าสนามแรงเท่าใด")} options={["แอลฟา", "บีตา", "แกมมา"]} disabled={false} right="แกมมา" good="ถูกต้อง แกมมาเป็นคลื่นแม่เหล็กไฟฟ้า ไม่มีประจุ" bad="ลองเพิ่มสนามเป็น 1.0 T แล้วดูว่าแนวใดยังตรง" />
          <Choice {...pick("เมื่อสนามพุ่งเข้าหาจอ แอลฟาเบนไปทางใด")} options={["ซ้าย", "ขวา"]} disabled={false} right="ซ้าย" good="ถูกต้อง แรงแม่เหล็กบนประจุบวกชี้ไปทางซ้าย" bad="เลือกสนาม 1.0 T พุ่งเข้าหาจอ แล้วดูแนวสีแดง" />
          <Choice {...pick("บีตาเบนตรงข้ามกับแอลฟา แสดงว่าอะไร")} options={["มวลต่างกัน", "ประจุต่างชนิดกัน", "เร็วไม่เท่ากัน"]} disabled={false} right="ประจุต่างชนิดกัน" good="ถูกต้อง แอลฟามีประจุ +2e ส่วนบีตามีประจุ −1e" bad="ทิศของแรงแม่เหล็กขึ้นกับเครื่องหมายของประจุ" />
          <Choice {...pick("ในสนามเดียวกัน รังสีใดเบนมากกว่า")} options={["แอลฟา", "บีตา"]} disabled={false} right="บีตา" good="ถูกต้อง บีตามีโมเมนตัมน้อยกว่ามาก รัศมีความโค้ง r = mv/qB จึงเล็กกว่า" bad="เทียบที่สนาม 30 mT ว่าแนวใดเบนออกจากเส้นตรงแล้ว" />
          <p className="text-sm text-slate-600">รูป 20.7 ในหนังสือวาดให้เห็นการเบนพร้อมกัน แต่ของจริงแอลฟาต้องใช้สนามแรงกว่าหลายสิบเท่าจึงเห็นการเบน</p>
        </Panel>
      )}

      {part === 2 && (
        <>
          <Panel title="แผ่นกั้นชนิดใดหยุดรังสีได้" aside={<span className="font-num text-sm text-slate-600">{got}/{need.length}</span>}>
            <p className="text-sm text-slate-600">จำนวนครั้งที่นับได้ใน {COUNT_SECONDS} วินาที แต่ละแถวใช้ระยะเดียวกัน แนะนำ {D_MIN} cm</p>
            <Table
              head={["ต้นกำเนิด", "ไม่มี", "กระดาษ", "อะลูมิเนียม", "ตะกั่ว"]}
              rows={ROWS.map((r) => [r === "none" ? "พื้นหลัง" : SOURCES[r].name === "X" ? "สาร X" : SOURCES[r].name, ...ABSORBER_IDS.map((a) => (need.includes(key(r, a)) ? (sheet[key(r, a)]?.n ?? "–") : ""))])}
            />
            {got > 0 && (
              <button type="button" onClick={() => window.confirm("ล้างค่าในตารางนี้?") && setSheet({})} className="min-h-11 text-sm text-slate-500 underline underline-offset-2 hover:text-slate-800 sm:min-h-0">
                ล้างตาราง
              </button>
            )}
          </Panel>
          <Panel title="สรุปจากตาราง">
            <Choice {...pick("แผ่นที่บางที่สุดซึ่งหยุดแอลฟาได้")} options={["กระดาษ", "อะลูมิเนียม", "ตะกั่ว"]} disabled={!done2} right="กระดาษ" good="ถูกต้อง ค่าที่เหลือใกล้เคียงรังสีพื้นหลัง" bad="ดูแถว Am-241 ว่าค่าลดเหลือเท่าพื้นหลังตั้งแต่แผ่นใด" />
            <Choice {...pick("แผ่นที่บางที่สุดซึ่งหยุดบีตาจาก Sr-90 ได้")} options={["กระดาษ", "อะลูมิเนียม", "ตะกั่ว"]} disabled={!done2} right="อะลูมิเนียม" good="ถูกต้อง บีตาผ่านกระดาษได้ แต่ไม่ผ่านแผ่นโลหะ" bad="ดูแถว Sr-90 ว่าค่าลดเหลือเท่าพื้นหลังตั้งแต่แผ่นใด" />
            <Choice {...pick("ตะกั่ว 2 cm มีผลต่อแกมมาอย่างไร")} options={["หยุดได้หมด", "ลดลงแต่ยังเหลือ", "ไม่มีผล"]} disabled={!done2} right="ลดลงแต่ยังเหลือ" good="ถูกต้อง ยิ่งตะกั่วหนา แกมมายิ่งเหลือน้อย จึงต้องใช้ตะกั่วหนาพอ" bad="เทียบค่าแถว Co-60 กับรังสีพื้นหลัง" />
            <Choice {...pick("สาร X แผ่รังสีชนิดใด")} options={["แอลฟาอย่างเดียว", "บีตาอย่างเดียว", "แอลฟาและแกมมา", "บีตาและแกมมา"]} disabled={!done2} right="บีตาและแกมมา" good="ถูกต้อง กระดาษหยุดไม่ได้ อะลูมิเนียมลดลงบางส่วน และที่เหลือผ่านไปถึงตะกั่ว" bad="ดูว่าค่าลดลงมากที่แผ่นใด และหลังอะลูมิเนียมยังเหลือมากกว่าพื้นหลังหรือไม่" />
            {!done2 && <p className="text-xs text-slate-600">ตอบได้เมื่อบันทึกครบทุกช่อง</p>}
          </Panel>
        </>
      )}

      {part === 3 && (
        <Panel title="ยิ่งไกล รังสียิ่งน้อยลงเท่าใด" aside={<span className="font-num text-sm text-slate-600">{Object.keys(far).length}/{SPOTS.length}</span>}>
          <p className="text-sm text-slate-600">
            ใช้โคบอลต์-60 ไม่ใส่แผ่นกั้น นับที่ระยะ {SPOTS.join(", ")} cm
          </p>
          <Table head={["ระยะ (cm)", "จำนวนครั้งใน 10 s"]} rows={SPOTS.map((d) => [d, far[d] ?? "–"])} />
          <Graph x={{ ticks: [0, 5, 10, 15, 20, 25, 30], label: "ระยะ (cm)" }} y={{ ticks, label: "จำนวนครั้ง" }} points={SPOTS.filter((d) => far[d] !== undefined).map((d) => ({ x: d, y: far[d] }))} label="กราฟจำนวนครั้งที่นับได้กับระยะ" />
          <Choice {...pick("เมื่อระยะเพิ่มเป็น 2 เท่า จำนวนครั้งเหลือประมาณเท่าใด")} options={["ครึ่งหนึ่ง", "หนึ่งในสี่", "เท่าเดิม"]} disabled={!done3} right="หนึ่งในสี่" good="ถูกต้อง รังสีกระจายออกทุกทิศ จึงแปรผกผันกับกำลังสองของระยะ" bad="เทียบค่าที่ 5 cm กับ 10 cm หรือ 10 cm กับ 20 cm" />
          <Choice {...pick("วิธีลดปริมาณรังสีที่ได้รับ ข้อใดครบที่สุด")} options={["อยู่ให้ไกล", "ใช้เครื่องกำบัง", "ใช้เวลาสั้น อยู่ไกล และใช้เครื่องกำบัง"]} disabled={!done3} right="ใช้เวลาสั้น อยู่ไกล และใช้เครื่องกำบัง" good="ถูกต้อง ใช้หลักเวลา ระยะทาง และเครื่องกำบังร่วมกัน" bad="ยังมีวิธีอื่นที่ใช้ร่วมกันได้อีก" />
          {!done3 && <p className="text-xs text-slate-600">ตอบได้เมื่อบันทึกครบทุกระยะ</p>}
        </Panel>
      )}
    </LabLayout>
  );
}
