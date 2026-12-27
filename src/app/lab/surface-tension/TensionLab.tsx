"use client";

import { useState } from "react";
import { FILMS, G, RING, RING_EDGE, gammaFrom, type Film } from "@/lib/matter";
import { Reading, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, Readout, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import type { TensionView } from "./scene";

type Trial = { film: Film; x: number; mass: number; gamma: number | null };
const PIECES = [1, 0.2, 0.05, 0.01]; // กรัม
const FILM_IDS = Object.keys(FILMS) as Film[];
const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;

export default function TensionLab() {
  const [film, setFilm] = useState<Film>("water");
  const [x, setX] = useState(0.1);
  const [mg, setMg] = useState(0); // มวลบนจาน หน่วย 0.01 g เก็บเป็นจำนวนเต็มกันเศษทศนิยม
  const [off, setOff] = useState(false);
  const [view, setView] = useState<TensionView>("table");
  const [trials, setTrials] = useState<Trial[]>([]);
  const ask = useAnswers();
  const { canvasRef, scene, failed } = useScene((c) => import("./scene").then((m) => m.createTensionScene(c, { broke: () => setOff(true) })));

  const put = (n: number) => {
    setMg(n);
    scene?.setMass(n * 1e-5);
  };
  const again = () => {
    setMg(0);
    setOff(false);
    scene?.reset();
  };
  const saved = off && trials.some((t) => t.gamma === null);
  const last = trials.find((t) => t.gamma === null);
  const byFilm = FILM_IDS.map((f) => ({ f, all: trials.filter((t) => t.film === f && t.gamma !== null).map((t) => t.gamma!) }));
  const done = byFilm.every((b) => b.all.length >= 1) && byFilm.some((b) => b.all.length >= 2);

  return (
    <LabLayout
      title="ความตึงผิวของของเหลว"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 17.3 หน้า 209–210"
      stage={
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของคานสมดุล จานใส่มวลอยู่ซ้าย ห่วงวงกลมแตะผิวของเหลวอยู่ขวา" ready={scene !== null} failed={failed} hint="ลากเพื่อหมุนดูรอบโต๊ะ">
            <Views
              options={[["table", "มุมโต๊ะ"], ["ring", "ดูใกล้ห่วง"]]}
              value={view}
              onPick={(v) => {
                setView(v);
                scene?.setView(v);
              }}
            />
          </SceneFrame>
      }
      controls={
        <>
        <Pick
          legend="ของเหลวในจาน"
          options={FILM_IDS.map((f) => [f, FILMS[f].name] as [Film, string])}
          value={film}
          onPick={(f) => {
            setFilm(f);
            setMg(0);
            setOff(false);
            scene?.setFilm(f);
          }}
        />
        <Pick
          legend="ระยะจากจุดหมุนถึงมวล x"
          options={[
            [0.1, "10 cm"],
            [0.15, "15 cm"],
          ]}
          value={x}
          onPick={(v) => {
            setX(v);
            setMg(0);
            setOff(false);
            scene?.setArm(v);
          }}
        />
          <Readout label={off ? "ห่วงหลุดจากผิวแล้ว" : "มวลบนจาน m"}>{(mg / 100).toFixed(2)} g</Readout>
          <Row>
              {PIECES.map((g) => (
                <button key={g} type="button" disabled={!scene || off} onClick={() => put(mg + Math.round(g * 100))} className={chip(false)}>
                  +{g} g
                </button>
              ))}
              <button type="button" disabled={!scene || (mg === 0 && !off)} onClick={again} className={chip(false)}>
                เอามวลออก วางห่วงใหม่
              </button>
              <button
                type="button"
                disabled={!off || saved}
                onClick={() => setTrials([{ film, x, mass: mg * 1e-5, gamma: null }, ...trials])}
                className={chip(off && !saved)}
              >
                บันทึกมวลนี้
              </button>
          </Row>
        </>
      }
    >
      <Panel title="คำนวณและบันทึกผล">
        <div className="space-y-1 text-sm text-slate-700">
          <p>
            โมเมนต์สมดุล: mgx = Fy โดย y = {RING.y * 100} cm และ g = {G} m/s²
          </p>
          <p>
            ความตึงผิว: γ = F/ℓ โดย ℓ = 2 × เส้นรอบวง = 2(2πr) = <span className="font-num">{RING_EDGE.toFixed(3)} m</span> (r = 2.0 cm)
          </p>
        </div>
        {last && (
          <Reading
            key={trials.length}
            label={`${FILMS[last.film].name} m = ${(last.mass * 1e3).toFixed(2)} g, x = ${last.x * 100} cm ได้ γ`}
            unit="×10⁻³ N/m"
            button="ตรวจ"
            check={(v) => {
              const real = gammaFrom(last.mass, last.x) * 1e3;
              if (Math.abs(v - real) > 0.025 * real) {
                if (Math.abs(v - 2 * real) < 0.05 * real) return "ใกล้แล้ว แต่ผิวของเหลวเกาะห่วงทั้งด้านในและด้านนอก ความยาว ℓ จึงเป็น 2 เท่าของเส้นรอบวง";
                return "ยังไม่ตรง หา F = mgx/y ก่อน (แปลงกรัมเป็นกิโลกรัม) แล้วหารด้วย ℓ";
              }
              setTrials(trials.map((t) => (t === last ? { ...t, gamma: v / 1e3 } : t)));
              return null;
            }}
          />
        )}
        {trials.length === 0 ? (
          <p className="text-sm text-slate-600">ยังไม่มีผล เพิ่มมวลจนห่วงหลุดแล้วกดบันทึก เมื่อใกล้หลุดให้เพิ่มครั้งละ 0.01 g จะละเอียดกว่า</p>
        ) : (
          <Table
            head={["ของเหลว", "x (cm)", "m (g)", "γ (10⁻³ N/m)"]}
            rows={trials.map((t) => [<span key="n" className="font-sans">{FILMS[t.film].name}</span>, (t.x * 100).toFixed(0), (t.mass * 1e3).toFixed(2), t.gamma === null ? "รอคำนวณ" : (t.gamma * 1e3).toFixed(1)])}
          />
        )}
        {byFilm.some((b) => b.all.length > 0) && (
          <ul className="text-sm text-slate-700">
            {byFilm
              .filter((b) => b.all.length > 0)
              .map((b) => (
                <li key={b.f}>
                  {FILMS[b.f].name} เฉลี่ย {b.all.length} ครั้ง <b className="font-num tnum text-slate-800">{(mean(b.all) * 1e3).toFixed(1)}×10⁻³ N/m</b>
                </li>
              ))}
          </ul>
        )}
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!done && <p className="text-sm text-slate-600">ตอบได้เมื่อคำนวณครบทั้ง 3 ชนิด และมีอย่างน้อย 1 ชนิดที่ทำซ้ำ 2 ครั้ง</p>}
        <Choice {...ask("ขณะห่วงกำลังจะหลุด มีผิวของเหลวสัมผัสห่วงกี่ด้าน")} disabled={!done} options={["1 ด้าน", "2 ด้าน"]} right="2 ด้าน" good="ถูกต้อง คือด้านในและด้านนอกของห่วง" bad="กดดูใกล้ห่วงขณะเพิ่มมวลจนเกือบหลุด" />
        <Choice {...ask("ความตึงผิวของของเหลวชนิดเดียวกัน แตกต่างกันหรือไม่")} disabled={!done} options={["เท่ากันโดยประมาณ", "ต่างกันมาก"]} right="เท่ากันโดยประมาณ" good="ถูกต้อง ค่าที่ต่างกันเล็กน้อยเกิดจากความคลาดเคลื่อนของการวัด" bad="เทียบค่า γ ของของเหลวเดียวกันในตาราง" />
        <Choice {...ask("ความตึงผิวของของเหลวต่างชนิดกัน แตกต่างกันหรือไม่")} disabled={!done} options={["เท่ากัน", "แตกต่างกัน"]} right="แตกต่างกัน" good="ถูกต้อง น้ำที่ 20 °C มีค่าประมาณ 72.8×10⁻³ N/m เติมน้ำยาล้างจานแล้วลดลงมาก" bad="เทียบค่าเฉลี่ยของของเหลวแต่ละชนิด" />
      </Panel>
    </LabLayout>
  );
}
