"use client";

import { useState } from "react";
import { useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import type { FilmStage, FilmView } from "./scene";

const SAY: Record<FilmStage, string> = {
  empty: "เริ่มจากจุ่มห่วงลวดลงในน้ำสบู่ แล้วยกขึ้นให้มีฟิล์มติดมา",
  film: "มีฟิล์มน้ำสบู่เต็มวงแล้ว วางห่วงด้ายลงบนฟิล์ม",
  thread: "ห่วงด้ายลอยอยู่บนฟิล์ม รูปร่างบิดเบี้ยวตามที่วาง ลองเจาะฟิล์มด้วยเข็ม",
  round: "ฟิล์มในห่วงด้ายหายไป เหลือฟิล์มด้านนอกดึงเส้นด้ายฝั่งเดียว",
  burst: "ฟิล์มแตกทั้งแผ่น ไม่มีอะไรพยุงห่วงด้าย จึงห้อยลงมา จุ่มน้ำสบู่แล้วลองใหม่",
};

export default function FilmLab() {
  const [stage, setStage] = useState<FilmStage>("empty");
  const [view, setView] = useState<FilmView>("table");
  const [arrows, setArrows] = useState(false);
  const [rounds, setRounds] = useState(0); // จำนวนครั้งที่เจาะในห่วงสำเร็จ
  const ask = useAnswers();
  const { canvasRef, scene, failed } = useScene((c) =>
    import("./scene").then((m) =>
      m.createFilmScene(c, {
        stage: (s) => {
          setStage(s);
          if (s === "round") setRounds((n) => n + 1);
        },
      })
    )
  );
  const look = (v: FilmView) => {
    setView(v);
    scene?.setView(v);
  };
  const done = rounds > 0;

  return (
    <LabLayout
      title="แรงดึงผิวของของเหลว"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 17.2 หน้า 205"
      stage={
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของห่วงลวดที่มีฟิล์มน้ำสบู่ และห่วงด้ายวางอยู่บนฟิล์ม" ready={scene !== null} failed={failed} hint="ลากเพื่อหมุนดูรอบโต๊ะ">
            <Views options={[["table", "มุมโต๊ะ"], ["top", "มองจากด้านบน"]]} value={view} onPick={look} />
          </SceneFrame>
      }
      controls={
        <>
          <p role="status" className="basis-full text-sm font-medium text-slate-700">
            {SAY[stage]}
          </p>
          <Row>
              <button type="button" disabled={!scene} onClick={() => scene?.dip()} className={chip(false)}>
                จุ่มน้ำสบู่
              </button>
              <button type="button" disabled={stage !== "film" && stage !== "thread"} onClick={() => scene?.lay()} className={chip(false)}>
                {stage === "thread" ? "วางห่วงด้ายใหม่" : "วางห่วงด้าย"}
              </button>
              <button type="button" disabled={stage !== "thread"} onClick={() => scene?.poke("in")} className={chip(false)}>
                เจาะฟิล์มในห่วงด้าย
              </button>
              <button type="button" disabled={stage !== "thread"} onClick={() => scene?.poke("out")} className={chip(false)}>
                เจาะฟิล์มนอกห่วงด้าย
              </button>
        <button
          type="button"
          aria-pressed={arrows}
          disabled={!done}
          onClick={() => {
            setArrows(!arrows);
            scene?.setArrows(!arrows);
          }}
          className={chip(arrows)}
        >
          ลูกศรแรง: {arrows ? "แสดง" : "ซ่อน"}
        </button>
          </Row>
        </>
      }
    >
      <Panel title="แรงที่ฟิล์มกระทำต่อเส้นด้าย">
        {done ? (
          <ul className="space-y-1 text-sm text-slate-700">
            <li>
              <span className="mr-2 inline-block size-2.5 rounded-full bg-[#ff3d9a]" />
              แรงจากฟิล์มด้านนอก ดึงเส้นด้ายออก
            </li>
            <li>
              <span className="mr-2 inline-block size-2.5 rounded-full bg-[#ffd21f]" />
              แรงจากฟิล์มด้านใน ดึงเส้นด้ายเข้า (มีเฉพาะก่อนเจาะ)
            </li>
          </ul>
        ) : (
          <p className="text-sm text-slate-600">เจาะฟิล์มในห่วงด้ายให้สำเร็จก่อน จึงเปิดลูกศรแรงบนภาพได้</p>
        )}
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!done && <p className="text-sm text-slate-600">ตอบได้เมื่อเจาะฟิล์มในห่วงด้ายแล้ว</p>}
        <Choice {...ask("หลังเจาะฟิล์มในห่วงด้าย ห่วงด้ายมีรูปร่างอย่างไร")} disabled={!done} options={["บิดเบี้ยวเหมือนเดิม", "วงกลม", "วงรี"]} right="วงกลม" good="ถูกต้อง ไม่ว่าเริ่มจากรูปร่างใด ห่วงจะกลายเป็นวงกลม" bad="กดมองจากด้านบน แล้วดูรูปร่างของห่วงอีกครั้ง" />
        <Choice {...ask("แรงที่ฟิล์มกระทำต่อห่วงด้ายมีทิศทางอย่างไร")} disabled={!done} options={["ตั้งฉากกับเส้นด้าย", "ขนานกับเส้นด้าย", "ตั้งฉากกับผิวฟิล์ม"]} right="ตั้งฉากกับเส้นด้าย" good="ถูกต้อง แรงดึงผิวตั้งฉากกับขอบที่สัมผัส และอยู่ในแนวขนานกับผิวของเหลว" bad="เปิดลูกศรแรง แล้วเทียบกับแนวเส้นด้ายตรงจุดนั้น" />
        <Choice {...ask("ก่อนเจาะ ทำไมห่วงด้ายจึงคงรูปบิดเบี้ยวอยู่ได้")} disabled={!done} options={["ไม่มีแรงดึงผิว", "แรงดึงสองด้านหักล้างกัน"]} right="แรงดึงสองด้านหักล้างกัน" good="ถูกต้อง ฟิล์มทั้งในและนอกดึงเส้นด้ายด้วยแรงเท่ากันแต่ทิศตรงข้าม" bad="วางห่วงด้ายใหม่แล้วเปิดลูกศรแรง ดูว่ามีลูกศรกี่สีในแต่ละจุด" />
      </Panel>
    </LabLayout>
  );
}
