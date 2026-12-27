"use client";

import { useState } from "react";
import { AREA, BAGS, STRING, load, slopeOf, stress, stretch } from "@/lib/matter";
import { Graph, Reading, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Readout, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";
import type { StressView } from "./scene";

export default function StressLab() {
  const [n, setN] = useState(0);
  const [view, setView] = useState<StressView>("table");
  const [reads, setReads] = useState<(number | null)[]>(BAGS.map(() => null));
  const [young, setYoung] = useState<number | null>(null);
  const ask = useAnswers();
  const { canvasRef, scene, failed } = useScene((c) => import("./scene").then((m) => m.createStressScene(c)));

  const look = (v: StressView) => {
    setView(v);
    scene?.setView(v);
  };
  const hang = (k: number) => {
    setN(k);
    scene?.setBags(k);
  };
  const rows = reads.flatMap((mm, i) => (mm === null ? [] : [{ n: i + 1, F: load(i + 1), mm, sigma: stress(load(i + 1)), eps: mm / 1000 / STRING.L0 }]));
  const points = rows.map((r) => ({ x: r.eps * 1e3, y: r.sigma / 1e6 }));
  const done = rows.length === BAGS.length;
  const slope = rows.length >= 3 ? slopeOf(points) : undefined; // หน่วย 10⁹ Pa

  return (
    <LabLayout
      title="ความเค้นและความเครียดตามยาวของวัสดุ"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 17.1 หน้า 197–198"
      stage={
          <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของสายกีตาร์บนรางไม้ พาดรอกที่ขอบโต๊ะและแขวนถุงทราย" ready={scene !== null} failed={failed} hint={view === "ruler" ? "อ่านตำแหน่งเส้นด้ายสีแดง เริ่มต้นที่ขีด 50 cm" : "ลากเพื่อหมุนดูรอบโต๊ะ"}>
            <Views options={[["table", "มุมโต๊ะ"], ["ruler", "ส่องไม้บรรทัด"]]} value={view} onPick={look} />
          </SceneFrame>
      }
      controls={
        <>
          <Readout label="แขวนแล้ว">{n} ถุง</Readout>
          <Readout label="น้ำหนักรวม">{load(n).toFixed(1)} N</Readout>
          <Row>
              <button type="button" disabled={!scene || n === BAGS.length} onClick={() => hang(n + 1)} className={chip(false)}>
                {n < BAGS.length ? `แขวนถุงที่ ${n + 1} (${BAGS[n].toFixed(1)} N)` : "แขวนครบ 6 ถุงแล้ว"}
              </button>
              <button type="button" disabled={!scene || n === 0} onClick={() => hang(n - 1)} className={chip(false)}>
                เอาออก 1 ถุง
              </button>
          </Row>
        </>
      }
    >
      <Panel title="บันทึกผล">
        <p className="text-sm text-slate-600">
          สายกีตาร์ E1 เส้นผ่านศูนย์กลาง 0.254 mm พื้นที่หน้าตัด A = {(AREA * 1e8).toFixed(2)}×10⁻⁸ m² ความยาวเดิม L₀ = 50.0 cm
        </p>
        <Reading
          label={n ? `ระยะยืดเมื่อแขวน ${n} ถุง` : "แขวนถุงทรายก่อน แล้วอ่านระยะยืด"}
          unit="mm"
          disabled={n === 0}
          check={(v) => {
            const real = stretch(load(n)) * 1000;
            if (Math.abs(v - real) > 0.2) return v > 40 ? "กรอกเฉพาะระยะที่เลื่อนจากขีด 50 cm หน่วยมิลลิเมตร" : "ยังไม่ตรงกับตำแหน่งเส้นด้าย ลองส่องไม้บรรทัดอ่านอีกครั้ง ช่องเล็กสุดคือ 1 mm";
            setReads(reads.map((r, i) => (i === n - 1 ? v : r)));
            return null;
          }}
        />
        {rows.length > 0 && (
          <Table
            head={["ถุง", "F (N)", "ΔL (mm)", "ความเค้น F/A (10⁶ Pa)", "ความเครียด ΔL/L₀ (10⁻³)"]}
            rows={rows.map((r) => [r.n, r.F.toFixed(1), r.mm.toFixed(1), (r.sigma / 1e6).toFixed(0), (r.eps * 1e3).toFixed(1)])}
          />
        )}
        <Graph
          label={`กราฟความเค้นกับความเครียด มี ${points.length} จุด`}
          x={{ ticks: [0, 1, 2, 3, 4, 5, 6, 7], label: "ความเครียดตามยาว (×10⁻³)" }}
          y={{ ticks: [0, 300, 600, 900, 1200, 1500], label: "ความเค้นตามยาว (×10⁶ Pa)" }}
          points={points}
          slope={slope}
        />
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!done && <p className="text-sm text-slate-600">ตอบได้เมื่อบันทึกครบ 6 ถุง (บันทึกแล้ว {rows.length})</p>}
        <Choice {...ask("กราฟที่ได้มีลักษณะอย่างไร")} disabled={!done} options={["เส้นตรงผ่านจุดกำเนิด", "เส้นโค้ง", "เส้นนอน"]} right="เส้นตรงผ่านจุดกำเนิด" good="ถูกต้อง จุดทั้งหมดเรียงตามเส้นตรงที่ผ่านจุดกำเนิด" bad="ดูแนวของจุดเทียบกับเส้นสีฟ้าอีกครั้ง" />
        <Choice {...ask("ความเค้นกับความเครียดสัมพันธ์กันอย่างไร")} disabled={!done} options={["แปรผันตรง", "แปรผกผัน", "ไม่สัมพันธ์กัน"]} right="แปรผันตรง" good="ถูกต้อง ในช่วงแปรผันตรง อัตราส่วนความเค้นต่อความเครียดคงตัว เรียกว่ามอดุลัสของยัง" bad="เมื่อความเค้นเพิ่มเป็น 2 เท่า ความเครียดเป็นกี่เท่า ดูจากตาราง" />
        <Reading
          label="มอดุลัสของยัง Y = ความเค้น / ความเครียด"
          unit="×10¹¹ Pa"
          button="ตรวจ"
          disabled={!done}
          check={(v) => {
            const mine = (slope ?? 0) / 100;
            if (Math.abs(v - mine) > 0.06 * mine) return "ยังไม่ตรงกับความชันของเส้น ระวังเลขยกกำลัง: แกนตั้งคูณ 10⁶ แกนนอนคูณ 10⁻³";
            setYoung(v);
            return null;
          }}
        />
        {young !== null && (
          <p role="status" className="text-sm font-semibold text-green-700">
            ถูกต้อง ได้ {young.toFixed(2)}×10¹¹ Pa ใกล้เคียงเหล็กกล้า ซึ่งมีค่าประมาณ 2.0×10¹¹ Pa
          </p>
        )}
      </Panel>
    </LabLayout>
  );
}
