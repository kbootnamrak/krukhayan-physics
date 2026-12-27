"use client";

import { useMemo, useState } from "react";
import { LIQUIDS, drop, type Liquid } from "@/lib/matter";
import { Graph, Table, useAnswers } from "../_shared/sheet";
import { Choice, LabLayout, Panel, Pick, Readout, Row, SceneFrame, Views, chip, useScene } from "../_shared/ui";

const ALL = Object.keys(LIQUIDS) as Liquid[];

export default function ViscosityLab() {
  const [picked, setPicked] = useState<Liquid | "all">("all");
  const [slow, setSlow] = useState(false);
  const [clock, setClock] = useState(0);
  const [falling, setFalling] = useState<Liquid[]>([]);
  const [times, setTimes] = useState<Partial<Record<Liquid, number>>>({});
  const [shown, setShown] = useState<Liquid>("glycerin");
  const ask = useAnswers();
  const runs = useMemo(() => Object.fromEntries(ALL.map((l) => [l, drop(l)])) as Record<Liquid, ReturnType<typeof drop>>, []);
  const { canvasRef, scene, failed } = useScene((c) =>
    import("./scene").then((m) =>
      m.createViscosityScene(c, {
        clock: setClock,
        landed: (l) => {
          setFalling((o) => o.filter((x) => x !== l));
          setTimes((o) => ({ ...o, [l]: runs[l].t }));
          setShown(l);
        },
      })
    )
  );
  const have = ALL.filter((l) => times[l] !== undefined);
  const done = have.length === ALL.length;
  const run = runs[shown];
  const T = [0.6, 1, 2, 4, 6].find((t) => t >= run.t) ?? 6;
  const V = [0.1, 0.2, 0.3, 0.6, 1.2].find((v) => v >= run.terminal * 1.02) ?? 1.2;

  return (
    <LabLayout
      title="ความหนืดของของเหลว"
      source="ฟิสิกส์ เล่ม 5 กิจกรรม 17.4 หน้า 213–214"
      stage={
        <SceneFrame canvasRef={canvasRef} label="ภาพ 3 มิติของกระบอกใสสูงห้าใบใส่ของเหลวต่างชนิด มีลูกเหล็กที่ผิวของเหลว" ready={scene !== null} failed={failed} hint="จุดสีชมพูคือตำแหน่งลูกเหล็กทุก 0.1 วินาที">
          <Views options={[["table", "กลับมุมเดิม"]]} value={"table"} onPick={() => scene?.recenter()} />
        </SceneFrame>
      }
      controls={
        <>
          <Pick legend="ปล่อยลูกเหล็กใน" options={[["all", "ทุกกระบอกพร้อมกัน"], ...ALL.map((l) => [l, LIQUIDS[l].name] as [Liquid, string])] as [Liquid | "all", string][]} value={picked} onPick={setPicked} />
          <Readout label="นาฬิกาจับเวลา">{(falling.length ? clock : (times[shown] ?? 0)).toFixed(2)} s</Readout>
          <Row>
            <button
              type="button"
              disabled={!scene || falling.length > 0}
              onClick={() => {
                const ids = picked === "all" ? ALL : [picked];
                setFalling(ids);
                scene?.release(ids);
              }}
              className={chip(true)}
            >
              ปล่อยลูกเหล็ก
            </button>
            <button
              type="button"
              aria-pressed={slow}
              onClick={() => {
                setSlow(!slow);
                scene?.setRate(slow ? 1 : 0.2);
              }}
              className={chip(slow)}
            >
              ดูช้าลง 5 เท่า
            </button>
          </Row>
        </>
      }
    >
      <Panel title="บันทึกผล">
        <p className="text-sm text-slate-600">เวลาจากผิวถึงก้นกระบอก ลึก 50 cm ลูกเหล็กเส้นผ่านศูนย์กลาง 8 mm ความหนืดที่ 20 °C จากตาราง 17.3 ส่วนน้ำยาล้างจานเป็นค่าประมาณ</p>
        {have.length === 0 ? (
          <p className="text-sm text-slate-600">ยังไม่มีผล กดปล่อยลูกเหล็ก</p>
        ) : (
          <Table
            head={["ของเหลว", "ความหนืด (10⁻³ Pa·s)", "เวลา (s)", "อัตราเร็วที่ก้น (m/s)"]}
            rows={have.map((l) => [<span key="n" className="font-sans">{LIQUIDS[l].name}</span>, `${l === "dish" ? "≈" : ""}${(LIQUIDS[l].eta * 1e3).toFixed(l === "water" ? 1 : 0)}`, times[l]!.toFixed(2), runs[l].terminal.toFixed(2)])}
          />
        )}
      </Panel>

      <Panel title="อัตราเร็วเทียบกับเวลา">
        {have.length === 0 ? (
          <p className="text-sm text-slate-600">กราฟจะขึ้นหลังลูกเหล็กถึงก้นกระบอก</p>
        ) : (
          <>
            <Pick legend="ดูกราฟของ" options={have.map((l) => [l, LIQUIDS[l].name] as [Liquid, string])} value={shown} onPick={setShown} />
            <Graph
              label={`กราฟอัตราเร็วกับเวลาของลูกเหล็กใน${LIQUIDS[shown].name}`}
              x={{ ticks: [0, 1, 2, 3, 4].map((i) => (i * T) / 4), label: "เวลา (s)", digits: 2 }}
              y={{ ticks: [0, 1, 2, 3, 4].map((i) => (i * V) / 4), label: "อัตราเร็ว (m/s)", digits: V < 0.4 ? 3 : 2 }}
              lines={[{ color: "var(--trace-cyan)", at: run.samples.filter((_, i, a) => i < 40 || i % 8 === 0 || i === a.length - 1).map((s) => ({ x: s.t, y: s.v })) }]}
            />
          </>
        )}
      </Panel>

      <Panel title="คำถามท้ายกิจกรรม">
        {!done && <p className="text-sm text-slate-600">ตอบได้เมื่อปล่อยลูกเหล็กครบทั้ง 5 ชนิด (ทำแล้ว {have.length})</p>}
        <Choice {...ask("อัตราเร็วของลูกเหล็กขณะจมเปลี่ยนแปลงอย่างไร")} disabled={!done} options={["เพิ่มขึ้นตลอด", "เพิ่มในช่วงแรก แล้วคงตัว", "คงตัวตั้งแต่ต้น"]} right="เพิ่มในช่วงแรก แล้วคงตัว" good="ถูกต้อง เมื่อแรงหนืดรวมกับแรงพยุงเท่ากับน้ำหนัก แรงลัพธ์เป็นศูนย์ อัตราเร็วจึงคงตัว" bad="ดูระยะห่างของจุดสีชมพู หรือความชันของกราฟช่วงแรกกับช่วงท้าย" />
        <Choice {...ask("เวลาที่ใช้จมในของเหลวต่างชนิดกันที่ลึกเท่ากัน ต่างกันหรือไม่")} disabled={!done} options={["เท่ากัน", "ต่างกัน"]} right="ต่างกัน" good="ถูกต้อง ของเหลวที่หนืดกว่ามีแรงหนืดมากกว่า ลูกเหล็กจึงใช้เวลานานกว่า" bad="เทียบเวลาในตาราง" />
        <Choice {...ask("ของเหลวชนิดใดมีความหนืดมากที่สุด")} disabled={!done} options={ALL.map((l) => LIQUIDS[l].name)} right={LIQUIDS.glycerin.name} good="ถูกต้อง ลูกเหล็กใช้เวลานานที่สุดในกลีเซอรีน" bad="ดูว่ากระบอกใดใช้เวลานานที่สุด" />
      </Panel>
    </LabLayout>
  );
}
