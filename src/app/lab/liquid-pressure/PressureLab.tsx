"use client";

import { useState } from "react";
import { DEEP, G, manometer, pressure, slopeOf, type Deep } from "@/lib/matter";
import { Graph, Reading, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, SceneFrame, Views, useScene } from "../_shared/ui";
import type { PressureView } from "./scene";

const IDS = Object.keys(DEEP) as Deep[];
const DEPTHS = [4, 8, 12, 16, 20]; // cm
const SAME = 12; // ความลึกคงตัวของตอนที่ 2

export default function PressureLab() {
  const [liquid, setLiquid] = useState<Deep>("water");
  const [h, setH] = useState(0);
  const [view, setView] = useState<PressureView>("table");
  const [reads, setReads] = useState<Record<string, number>>({}); // "ของเหลว ความลึก" → ผลต่างระดับ (cm)
  const ask = useAnswers();
  const { canvasRef, scene, failed } = useScene((c) => import("./scene").then((m) => m.createPressureScene(c)));

  const kPa = (cm: number) => pressure(cm / 100) / 1000;
  const one = DEPTHS.flatMap((d) => (reads[`water ${d}`] === undefined ? [] : [{ x: d, y: kPa(reads[`water ${d}`]) }]));
  const two = IDS.flatMap((l) => (reads[`${l} ${SAME}`] === undefined ? [] : [{ l, x: DEEP[l].rho / 1000, y: kPa(reads[`${l} ${SAME}`]) }]));
  const done1 = one.length === DEPTHS.length;
  const done2 = two.length === IDS.length;
  const useful = h > 0 && (liquid === "water" || h === SAME);

  return (
    <LabLayout
      title="ความดันในของเหลว"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 17.5 หน้า 218–219"
      stage={
        <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของแมนอมิเตอร์รูปตัวยูต่อสายยางกับหลอดแก้วที่จุ่มในกระบอกตวง" ready={scene !== null} failed={failed} hint={view === "scale" ? "อ่านผลต่างระดับน้ำสีแดงของสองแขน หน่วย cm" : "แผ่นสีชมพูคือผิวของเหลวในหลอด ความลึก h วัดถึงตรงนี้"}>
          <Views
            options={[
              ["table", "มุมโต๊ะ"],
              ["scale", "ส่องสเกลแมนอมิเตอร์"],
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
          <Pick
            legend="ของเหลวในกระบอกตวง"
            options={IDS.map((l) => [l, DEEP[l].name] as [Deep, string])}
            value={liquid}
            onPick={(l) => {
              setLiquid(l);
              scene?.setLiquid(l);
            }}
          />
          <Pick
            legend="ความลึก h (cm)"
            options={[0, ...DEPTHS].map((d) => [d, String(d)] as [number, string])}
            value={h}
            onPick={(d) => {
              setH(d);
              scene?.setDepth(d / 100);
            }}
          />
        </>
      }
    >
      <Panel title="บันทึกผล">
        <Reading
          key={`${liquid}${h}`}
          label={useful ? `${DEEP[liquid].name} ลึก ${h} cm ระดับน้ำสองแขนต่างกัน` : h === 0 ? "เลือกความลึกก่อน แล้วอ่านแมนอมิเตอร์" : `ตอนที่ 2 ใช้ความลึก ${SAME} cm เท่ากันทุกชนิด`}
          unit="cm"
          disabled={!useful}
          check={(v) => {
            const real = manometer(DEEP[liquid].rho, h / 100) * 100;
            if (Math.abs(v - real / 2) < 0.25) return "อ่านแขนเดียว ต้องใช้ผลต่างของสองแขน คือค่าเหนือศูนย์บวกค่าใต้ศูนย์";
            if (Math.abs(v - real) > 0.4) return "ยังไม่ตรง ส่องสเกลแล้วอ่านระดับน้ำทั้งสองแขนอีกครั้ง";
            setReads({ ...reads, [`${liquid} ${h}`]: v });
            return null;
          }}
        />
        <p className="text-sm text-slate-600">
          ความดันจากแมนอมิเตอร์น้ำ P = ρ<sub>น้ำ</sub>gΔ = 1000 × {G} × ผลต่างระดับ (m)
        </p>
      </Panel>

      <Panel title="ตอนที่ 1 ความดันกับความลึก (น้ำ)">
        <Table head={["h (cm)", ...DEPTHS.map(String)]} rows={[["ผลต่างระดับ (cm)", ...DEPTHS.map((d) => reads[`water ${d}`]?.toFixed(1) ?? "–")], ["P (kPa)", ...DEPTHS.map((d) => (reads[`water ${d}`] === undefined ? "–" : kPa(reads[`water ${d}`]).toFixed(2)))]]} />
        <Graph label={`กราฟความดันกับความลึก มี ${one.length} จุด`} x={{ ticks: [0, 4, 8, 12, 16, 20], label: "ความลึก h (cm)" }} y={{ ticks: [0, 0.5, 1, 1.5, 2, 2.5], label: "P (kPa)", digits: 1 }} points={one} slope={one.length >= 3 ? slopeOf(one) : undefined} />
        <Choice {...ask("ความดัน P กับความลึก h สัมพันธ์กันอย่างไร")} disabled={!done1} options={["แปรผันตรง", "แปรผกผัน", "ไม่ขึ้นต่อกัน"]} right="แปรผันตรง" good="ถูกต้อง กราฟเป็นเส้นตรงผ่านจุดกำเนิด ความชันคือ ρg" bad="ดูแนวของจุดในกราฟ เมื่อ h เป็น 2 เท่า P เป็นกี่เท่า" />
      </Panel>

      <Panel title={`ตอนที่ 2 ความดันกับความหนาแน่น (h = ${SAME} cm)`}>
        <Table
          head={["ของเหลว", "ρ (10³ kg/m³)", "P (kPa)"]}
          rows={IDS.map((l) => [<span key="n" className="font-sans">{DEEP[l].name}</span>, (DEEP[l].rho / 1000).toFixed(2), reads[`${l} ${SAME}`] === undefined ? "–" : kPa(reads[`${l} ${SAME}`]).toFixed(2)])}
        />
        <Graph label={`กราฟความดันกับความหนาแน่น มี ${two.length} จุด`} x={{ ticks: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], label: "ความหนาแน่น ρ (×10³ kg/m³)", digits: 2 }} y={{ ticks: [0, 0.5, 1, 1.5, 2], label: "P (kPa)", digits: 1 }} points={two} slope={done2 ? slopeOf(two) : undefined} />
        <Choice {...ask("ความดัน P กับความหนาแน่น ρ สัมพันธ์กันอย่างไร")} disabled={!done2} options={["แปรผันตรง", "แปรผกผัน", "ไม่ขึ้นต่อกัน"]} right="แปรผันตรง" good="ถูกต้อง เมื่อรวมกับตอนที่ 1 จะได้ความดันเกจ P = ρgh" bad="เทียบความดันของน้ำกับกลีเซอรอลที่ความลึกเท่ากัน" />
      </Panel>
    </LabLayout>
  );
}
