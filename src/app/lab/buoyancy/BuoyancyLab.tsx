"use client";

import { useState } from "react";
import { BATHS, BOBS, G, buoyancy, weight, type Bath, type Bob } from "@/lib/matter";
import { Reading, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import type { BuoyancyView } from "./scene";

const BOB_IDS = Object.keys(BOBS) as Bob[];
const BATH_IDS = Object.keys(BATHS) as Bath[];
type Row3 = { air?: number; wet?: number; spill?: number };

export default function BuoyancyLab() {
  const [bob, setBob] = useState<Bob>("aluminium");
  const [bath, setBath] = useState<Bath>("water");
  const [down, setDown] = useState(0);
  const [view, setView] = useState<BuoyancyView>("table");
  const [rows, setRows] = useState<Record<string, Row3>>({});
  const ask = useAnswers();
  const { canvasRef, scene, failed } = useScene((c) => import("./scene").then((m) => m.createBuoyancyScene(c)));

  const key = `${bob} ${bath}`;
  const row = rows[key] ?? {};
  const save = (r: Row3) => setRows((o) => ({ ...o, [key]: { ...o[key], ...r } }));
  const swap = (b: Bob, l: Bath) => {
    setBob(b);
    setBath(l);
    setDown(0);
    scene?.set(b, l);
  };
  const list = BOB_IDS.flatMap((b) => BATH_IDS.map((l) => ({ b, l, r: rows[`${b} ${l}`] }))).filter((x) => x.r);
  const full = list.filter((x) => x.r.air !== undefined && x.r.wet !== undefined && x.r.spill !== undefined);
  const done = full.length >= 2;
  const air = weight(bob);
  const wet = air - buoyancy(BATHS[bath].rho, BOBS[bob].volume);
  const grams = BOBS[bob].volume * BATHS[bath].rho * 1000;

  return (
    <LabLayout
      title="แรงพยุง"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 17.6 หน้า 232–233"
      stage={
        <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของวัตถุแขวนกับเครื่องชั่งสปริงเหนือถ้วยยูเรกา มีบีกเกอร์บนเครื่องชั่งดิจิทัลรับน้ำที่ล้น" ready={scene !== null} failed={failed} hint={view === "scale" ? "ขีดเล็ก 0.1 N ประมาณค่าระหว่างขีดได้" : "ลากเพื่อหมุนดูรอบโต๊ะ"}>
          <Views
            options={[
              ["table", "มุมโต๊ะ"],
              ["scale", "ส่องเครื่องชั่งสปริง"],
            ]}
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
          <Pick legend="วัตถุ" options={BOB_IDS.map((b) => [b, BOBS[b].name] as [Bob, string])} value={bob} onPick={(b) => swap(b, bath)} />
          <Pick legend="ของเหลวในถ้วยยูเรกา" options={BATH_IDS.map((l) => [l, BATHS[l].name] as [Bath, string])} value={bath} onPick={(l) => swap(bob, l)} />
          <Row>
            <button
              type="button"
              disabled={!scene}
              onClick={() => {
                setDown(down ? 0 : 1);
                scene?.lower(down ? 0 : 1);
              }}
              className={chip(true)}
            >
              {down ? "ยกวัตถุขึ้น" : "หย่อนวัตถุลงในของเหลว"}
            </button>
            <button type="button" disabled={!scene || down === 1} onClick={() => scene?.set(bob, bath)} className={chip(false)}>
              เติมของเหลวให้เต็ม เทบีกเกอร์
            </button>
          </Row>
        </>
      }
    >
      <Panel title={`อ่านค่า: ${BOBS[bob].name}ใน${BATHS[bath].name}`}>
        <Reading
          key={`a${key}`}
          label="1. น้ำหนักในอากาศ"
          unit="N"
          disabled={down === 1}
          check={(v) => {
            if (Math.abs(v - air) > 0.06) return "ยังไม่ตรงกับเข็มแดง ส่องเครื่องชั่งสปริงแล้วอ่านอีกครั้ง";
            save({ air: v });
            return null;
          }}
        />
        <Reading
          key={`w${key}`}
          label="2. น้ำหนักขณะจมในของเหลว"
          unit="N"
          disabled={down === 0}
          check={(v) => {
            if (Math.abs(v - wet) > 0.06) return "ยังไม่ตรงกับเข็มแดง รอให้วัตถุจมมิดและเข็มนิ่งก่อนอ่าน";
            save({ wet: v });
            return null;
          }}
        />
        <Reading
          key={`s${key}`}
          label={`3. น้ำหนักของเหลวที่ล้น (มวลบนเครื่องชั่งดิจิทัล × ${G})`}
          unit="N"
          check={(v) => {
            const real = (grams / 1000) * G;
            if (Math.abs(v - grams) < 1.5) return "ค่านี้คือมวลหน่วยกรัม แปลงเป็นกิโลกรัมแล้วคูณ g ก่อน";
            if (Math.abs(v - real) > 0.025) return down ? "ยังไม่ตรง อ่านมวลเป็นกรัม หารด้วย 1000 แล้วคูณ 9.8" : "หย่อนวัตถุลงให้จมมิดก่อน แล้วอ่านมวลของเหลวในบีกเกอร์";
            save({ spill: v });
            return null;
          }}
        />
      </Panel>

      <Panel title="บันทึกผล">
        {list.length === 0 ? (
          <p className="text-sm text-slate-600">ยังไม่มีผล</p>
        ) : (
          <Table
            head={["วัตถุ / ของเหลว", "ในอากาศ (N)", "ในของเหลว (N)", "หายไป (N)", "ของเหลวที่ล้น (N)"]}
            rows={list.map(({ b, l, r }) => [
              <span key="n" className="font-sans">
                {BOBS[b].name} / {BATHS[l].name}
              </span>,
              r.air?.toFixed(2) ?? "–",
              r.wet?.toFixed(2) ?? "–",
              r.air !== undefined && r.wet !== undefined ? <b key="d">{(r.air - r.wet).toFixed(2)}</b> : "–",
              r.spill !== undefined ? <b key="s">{r.spill.toFixed(2)}</b> : "–",
            ])}
          />
        )}
        {row.air !== undefined && row.wet !== undefined && row.spill !== undefined && <p className="text-sm text-slate-600">ครบแล้วสำหรับคู่นี้ ลองเปลี่ยนวัตถุหรือของเหลว</p>}
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!done && <p className="text-sm text-slate-600">ตอบได้เมื่อบันทึกครบอย่างน้อย 2 แถว (ครบแล้ว {full.length})</p>}
        <Choice {...ask("น้ำหนักวัตถุในอากาศกับในน้ำเท่ากันหรือไม่")} disabled={!done} options={["เท่ากัน", "ในอากาศมากกว่า", "ในน้ำมากกว่า"]} right="ในอากาศมากกว่า" good="ถูกต้อง ของเหลวออกแรงพยุงขึ้น เครื่องชั่งจึงอ่านค่าได้น้อยลง" bad="เทียบสองช่องแรกในตาราง" />
        <Choice {...ask("น้ำหนักของเหลวที่ล้นออกมา เทียบกับน้ำหนักที่หายไป")} disabled={!done} options={["เท่ากันโดยประมาณ", "มากกว่า", "น้อยกว่า"]} right="เท่ากันโดยประมาณ" good="ถูกต้อง แรงพยุงเท่ากับน้ำหนักของของเหลวที่ถูกวัตถุแทนที่ ตามหลักของอาร์คิมีดีส" bad="เทียบสองช่องท้ายในตาราง" />
        <Choice {...ask("อะลูมิเนียมกับเหล็กที่ปริมาตรเท่ากัน จมในน้ำมิดทั้งก้อน แรงพยุงเป็นอย่างไร")} disabled={!done} options={["เท่ากัน", "เหล็กมากกว่า", "อะลูมิเนียมมากกว่า"]} right="เท่ากัน" good="ถูกต้อง แรงพยุงขึ้นกับปริมาตรส่วนที่จมและความหนาแน่นของของเหลว ไม่ขึ้นกับน้ำหนักวัตถุ" bad="ทดลองทั้งสองก้อนในน้ำ แล้วเทียบช่องน้ำหนักที่หายไป" />
      </Panel>
    </LabLayout>
  );
}
