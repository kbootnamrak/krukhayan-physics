"use client";

import { useState } from "react";
import {
  LEVELS,
  ROUNDS,
  SET_SIZES,
  START_COUNT,
  THROWS,
  averageRemaining,
  crossing,
  mean,
  parseNumber,
  theoryHalfLife,
  valueAt,
  type Faces,
} from "@/lib/decay";
import { Panel, SceneButton, SceneFrame, chip, field, primary, useScene } from "../_shared/ui";
import type { DecayScene, DiceView } from "./scene";

/**
 * ห้องทดลองเสมือน กิจกรรม 20.1 (ค่าคงตัวการสลาย) และ 20.2 (ครึ่งชีวิต)
 * ลูกบาศก์แต้มสีแทนนิวเคลียส ทอดแล้วลูกที่หงายหน้าแต้มสีคือลูกที่ "สลาย"
 */
type Tab = "20.1" | "20.2";
type Set1 = { counts: number[]; avg: string; ratio: string };
type Part2 = { rounds: number[][]; reads: (number | null)[] };

const emptySets = (): Set1[] => SET_SIZES.map(() => ({ counts: [], avg: "", ratio: "" }));
const emptyPart = (): Part2 => ({ rounds: [[START_COUNT]], reads: LEVELS.map(() => null) });

export default function DecayLab() {
  const [tab, setTab] = useState<Tab>("20.1");
  const [view, setView] = useState<DiceView>("side");
  const [busy, setBusy] = useState(false);

  // 20.1
  const [setIdx, setSetIdx] = useState(0);
  const [sets, setSets] = useState(emptySets);
  const [pending, setPending] = useState<number | null>(null); // ผลที่ทอดได้ รอนักเรียนนับ
  const [guess, setGuess] = useState("");
  const [wrong, setWrong] = useState(false);
  const [counted, setCounted] = useState(0); // นับถูกเองกี่ครั้งแล้ว

  // 20.2
  const [faces, setFaces] = useState<Faces>(1);
  const [parts, setParts] = useState<Record<Faces, Part2>>({ 1: emptyPart(), 2: emptyPart() });
  const [shown, setShown] = useState<number | null>(null); // จำนวนที่หงายหน้าสี รอคัดออก
  const [cursor, setCursor] = useState(0);

  const { canvasRef, scene, failed } = useScene<DecayScene>(async (canvas) => {
    const { createDecayScene } = await import("./scene");
    const s = await createDecayScene(canvas);
    s.reset(SET_SIZES[0], 1);
    return s;
  });

  /** กดมุมเดิมซ้ำ = จัดกล้องกลับที่หลังลากไปมา */
  function look(v: DiceView) {
    setView(v);
    scene?.setView(v);
  }

  const part = parts[faces];
  const roundNo = part.rounds.length;
  const round = part.rounds[roundNo - 1];
  const left = round[round.length - 1];
  const roundDone = left === 0;
  const allDone = roundNo === ROUNDS && roundDone;

  /** จัดลูกบาศก์บนโต๊ะให้ตรงกับงานที่เลือก (20.2 กลับมาทำต่อ = เหลือเท่าที่ค้างไว้) */
  function lay(t: Tab, idx: number, f: Faces) {
    const r = parts[f].rounds[parts[f].rounds.length - 1];
    scene?.reset(t === "20.1" ? SET_SIZES[idx] : r[r.length - 1], t === "20.1" ? 1 : f);
    setPending(null);
    setShown(null);
    setGuess("");
    setWrong(false);
    setCursor(0);
  }

  // ---------------------------------------------------------------- 20.1
  const cur = sets[setIdx];
  const full = cur.counts.length >= THROWS;

  async function throwSet() {
    if (!scene || busy) return;
    setBusy(true);
    const n = await scene.roll();
    setBusy(false);
    setGuess("");
    setWrong(false);
    setPending(n);
    look("top"); // นับจากด้านบนชัดที่สุด
  }
  function record(n: number) {
    setSets((list) => list.map((x, i) => (i === setIdx ? { ...x, counts: [...x.counts, n] } : x)));
    setPending(null);
    setGuess("");
    setWrong(false);
  }
  function submitCount(e: React.FormEvent) {
    e.preventDefault();
    if (pending === null) return;
    if (parseNumber(guess) !== pending) return setWrong(true);
    setCounted((c) => c + 1);
    record(pending);
  }

  // ---------------------------------------------------------------- 20.2
  function pushRemaining(f: Faces, value: number) {
    setParts((p) => ({ ...p, [f]: { ...p[f], rounds: p[f].rounds.map((r, i, a) => (i === a.length - 1 ? [...r, value] : r)) } }));
  }
  async function throwRound() {
    if (!scene || busy) return;
    setBusy(true);
    setShown(await scene.roll());
    setBusy(false);
  }
  async function takeOut() {
    if (!scene || busy || shown === null) return;
    setBusy(true);
    await scene.takeOut();
    pushRemaining(faces, left - shown);
    setShown(null);
    setBusy(false);
  }
  async function autoRound() {
    if (!scene || busy) return;
    setBusy(true);
    let n = left;
    if (shown !== null) {
      await scene.takeOut(4);
      n -= shown;
      pushRemaining(faces, n);
      setShown(null);
    }
    while (n > 0) {
      const k = await scene.roll(4);
      await scene.takeOut(4);
      n -= k;
      pushRemaining(faces, n);
    }
    setBusy(false);
  }
  function nextRound() {
    setParts((p) => ({ ...p, [faces]: { ...p[faces], rounds: [...p[faces].rounds, [START_COUNT]] } }));
    scene?.reset(START_COUNT, faces);
  }

  const setsDone = sets.every((x, i) => {
    if (x.counts.length < THROWS) return false;
    const a = mean(x.counts);
    const r = parseNumber(x.ratio);
    return r !== null && Math.abs(r - a / SET_SIZES[i]) <= 0.006;
  });

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:py-6">
      <div className="space-y-3 lg:sticky lg:top-4">
        <SceneFrame
          canvasRef={canvasRef}
          label="ภาพ 3 มิติของกล่อง ถาด และลูกบาศก์แต้มสี"
          ready={scene !== null}
          failed={failed}
          hint="ลากเพื่อหมุนดู · ถ่างนิ้วหรือหมุนล้อเมาส์เพื่อซูม"
        >
          <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
            <SceneButton on={view === "side"} onClick={() => look("side")}>
              มุมโต๊ะ
            </SceneButton>
            <SceneButton on={view === "top"} onClick={() => look("top")}>
              มองจากด้านบน
            </SceneButton>
          </div>
        </SceneFrame>

        {/* ปุ่มหลักอยู่ติดภาพ กดทอดซ้ำได้โดยไม่ต้องเลื่อนจอ */}
        <div className="space-y-3 rounded-sm border-2 border-slate-200 bg-white p-3" aria-live="polite">
          {tab === "20.1" ? (
            pending === null ? (
              <>
                <button type="button" onClick={throwSet} disabled={!scene || busy || full} className={primary}>
                  {full ? `ทอด ${SET_SIZES[setIdx]} ลูกครบ ${THROWS} ครั้งแล้ว` : `ทอด ${SET_SIZES[setIdx]} ลูก ครั้งที่ ${cur.counts.length + 1}`}
                </button>
                {full && <p className="text-sm text-slate-600">คำนวณค่าเฉลี่ยและอัตราส่วนในตาราง แล้วเลือกจำนวนลูกบาศก์ชุดต่อไป</p>}
              </>
            ) : (
              <form onSubmit={submitCount} className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="count" className="min-w-0 flex-1 text-sm font-medium text-slate-700">
                    นับลูกที่หงายหน้าสีแดงได้กี่ลูก
                  </label>
                  <input id="count" inputMode="numeric" autoComplete="off" value={guess} onChange={(e) => (setGuess(e.target.value), setWrong(false))} className={`${field} w-20`} />
                  <button type="submit" disabled={!guess.trim()} className={chip(true)}>
                    บันทึก
                  </button>
                </div>
                {wrong && <p className="text-sm font-semibold text-amber-700">ยังไม่ตรง ลองมองจากด้านบนแล้วนับใหม่อีกครั้งนะ</p>}
                {counted >= 3 && (
                  <button type="button" onClick={() => record(pending)} className={chip(false)}>
                    นับเก่งแล้ว ให้ระบบนับให้
                  </button>
                )}
              </form>
            )
          ) : allDone ? (
            <p className="text-sm text-slate-600">ทอดครบ {ROUNDS} รอบแล้ว อ่านค่าจากกราฟได้เลย</p>
          ) : roundDone ? (
            <button type="button" onClick={nextRound} disabled={busy} className={primary}>
              เริ่มรอบที่ {roundNo + 1} ด้วย {START_COUNT} ลูก
            </button>
          ) : (
            <>
              <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-slate-600">
                <span>
                  รอบที่ {roundNo} · ทอดไปแล้ว <b className="font-num tnum text-slate-800">{round.length - 1}</b> ครั้ง
                </span>
                <span>
                  เหลือ <b className="font-num tnum text-lg text-slate-800">{left}</b> ลูก
                </span>
              </p>
              {shown === null ? (
                <button type="button" onClick={throwRound} disabled={!scene || busy} className={primary}>
                  ทอด {left} ลูก
                </button>
              ) : (
                <button type="button" onClick={takeOut} disabled={busy} className={primary}>
                  หงายหน้าสี {shown} ลูก คัดออก
                </button>
              )}
              <button type="button" onClick={autoRound} disabled={!scene || busy} className={`${chip(false)} w-full`}>
                ทอดต่อเนื่องจนจบรอบ
              </button>
            </>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <header className="space-y-2">
          <div className="flex gap-2">
            {(["20.1", "20.2"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                disabled={busy}
                onClick={() => {
                  setTab(t);
                  lay(t, setIdx, faces);
                }}
                className={chip(tab === t)}
              >
                กิจกรรม {t}
              </button>
            ))}
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-800">
            {tab === "20.1" ? "กิจกรรม 20.1 สถานการณ์จำลองการสลายของนิวเคลียสกัมมันตรังสี" : "กิจกรรม 20.2 สถานการณ์จำลองครึ่งชีวิต"}
          </h1>
          <p className="text-sm text-slate-600">
            ฟิสิกส์ 6 บทที่ 20 · ลูกบาศก์ 1 ลูกแทนนิวเคลียส 1 นิวเคลียส หงายหน้าแต้มสีแปลว่าสลาย
          </p>
        </header>

        {tab === "20.1" ? (
          <>
            <Panel title="ตารางบันทึกผล">
              <p className="text-sm text-slate-600">ทอดชุดละ {THROWS} ครั้ง แล้วคำนวณค่าเฉลี่ย และหารด้วยจำนวนลูกบาศก์ (ตอบทศนิยม 2–3 ตำแหน่ง)</p>
              <div className="flex flex-wrap gap-2">
                {SET_SIZES.map((n, i) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={setIdx === i}
                    disabled={busy}
                    onClick={() => {
                      setSetIdx(i);
                      lay("20.1", i, 1);
                    }}
                    className={chip(setIdx === i)}
                  >
                    {n} ลูก ({sets[i].counts.length}/{THROWS})
                  </button>
                ))}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-1.5 text-left font-medium">ครั้งที่</th>
                      {SET_SIZES.map((n) => (
                        <th key={n} className="px-2 py-1.5 text-right font-medium">
                          {n} ลูก
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: THROWS }, (_, r) => (
                      <tr key={r} className="border-b border-slate-100">
                        <td className="py-1.5 font-num tnum text-slate-700">{r + 1}</td>
                        {sets.map((x, i) => (
                          <td key={i} className="px-2 py-1.5 text-right font-num tnum text-base text-slate-800">
                            {x.counts[r] ?? "–"}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {(["avg", "ratio"] as const).map((key) => (
                      <tr key={key} className="border-b border-slate-100">
                        <td className="py-1.5 pr-2 text-slate-700">{key === "avg" ? "ค่าเฉลี่ย" : "อัตราส่วน"}</td>
                        {sets.map((x, i) => {
                          const ok = x.counts.length >= THROWS;
                          const v = parseNumber(x[key]);
                          const right = ok ? mean(x.counts) / (key === "avg" ? 1 : SET_SIZES[i]) : 0;
                          const good = v !== null && Math.abs(v - right) <= (key === "avg" ? 0.051 : 0.006);
                          return (
                            <td key={i} className="py-1.5 pl-2 text-right">
                              <input
                                inputMode="decimal"
                                autoComplete="off"
                                aria-label={`${key === "avg" ? "ค่าเฉลี่ย" : "อัตราส่วน"} ชุด ${SET_SIZES[i]} ลูก`}
                                value={x[key]}
                                disabled={!ok}
                                onChange={(e) => setSets((list) => list.map((y, k) => (k === i ? { ...y, [key]: e.target.value } : y)))}
                                className={`${field} w-full max-w-24 disabled:opacity-40`}
                              />
                              <span className={`block min-h-4 text-xs font-semibold ${good ? "text-green-700" : "text-red-700"}`}>{ok && v !== null ? (good ? "ถูกต้อง" : "คิดใหม่") : ""}</span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
            {setsDone && (
              <Panel title="สรุปผล">
                <p className="text-sm text-slate-700">
                  อัตราส่วนทั้งสามชุดอยู่ใกล้ 1/6 ≈ 0.167 ไม่ว่าจะเริ่มด้วยกี่ลูก เพราะแต่ละลูกมีโอกาสหงายหน้าสีเท่ากันทุกครั้ง
                  นิวเคลียสกัมมันตรังสีก็เช่นกัน โอกาสที่จะสลายในหนึ่งหน่วยเวลาคงที่ เรียกว่าค่าคงตัวการสลาย λ
                </p>
                <p className="text-xs text-slate-500">ค่าของเราไม่ตรง 0.167 พอดีเป็นเรื่องปกติของการสุ่ม ลองเทียบกับเพื่อนดู</p>
              </Panel>
            )}
          </>
        ) : (
          <>
            <Panel title="ตารางบันทึกผล">
              <div className="flex flex-wrap gap-2">
                {([1, 2] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={faces === f}
                    disabled={busy}
                    onClick={() => {
                      setFaces(f);
                      lay("20.2", setIdx, f);
                    }}
                    className={chip(faces === f)}
                  >
                    ตอนที่ {f}: แต้มสี {f} หน้า
                  </button>
                ))}
              </div>
              <RoundTable rounds={part.rounds} complete={allDone} />
            </Panel>
            {allDone && (
              <GraphPanel
                key={faces}
                avg={averageRemaining(part.rounds)}
                reads={part.reads}
                cursor={cursor}
                onCursor={setCursor}
                onRead={(i) => setParts((p) => ({ ...p, [faces]: { ...p[faces], reads: p[faces].reads.map((r, k) => (k === i ? cursor : r)) } }))}
              />
            )}
            <HalfLifeSummary parts={parts} />
          </>
        )}
      </div>
    </div>
  );
}

function RoundTable({ rounds, complete }: { rounds: number[][]; complete: boolean }) {
  const rows = Math.max(...rounds.map((r) => r.length));
  const avg = complete ? averageRemaining(rounds) : null;
  return (
    <div className="max-h-80 overflow-y-auto" tabIndex={0} role="region" aria-label="ตารางจำนวนลูกบาศก์ที่เหลือ">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-white">
          <tr className="border-b border-slate-200 text-xs text-slate-500">
            <th className="py-1.5 text-left font-medium">ทอดครั้งที่</th>
            {Array.from({ length: ROUNDS }, (_, i) => (
              <th key={i} className="px-2 py-1.5 text-right font-medium">
                รอบ {i + 1}
              </th>
            ))}
            <th className="py-1.5 pl-2 text-right font-medium">เฉลี่ย</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, n) => (
            <tr key={n} className="border-b border-slate-100 font-num tnum text-base text-slate-800">
              <td className="py-1 text-slate-600">{n}</td>
              {Array.from({ length: ROUNDS }, (_, i) => (
                <td key={i} className="px-2 py-1 text-right">
                  {rounds[i]?.[n] ?? (rounds[i]?.at(-1) === 0 ? 0 : "–")}
                </td>
              ))}
              <td className="py-1 pl-2 text-right font-semibold">{avg ? avg[n].toFixed(1) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const G = { w: 360, h: 240, l: 34, r: 10, t: 10, b: 34 };

function GraphPanel({ avg, reads, cursor, onCursor, onRead }: { avg: number[]; reads: (number | null)[]; cursor: number; onCursor: (x: number) => void; onRead: (i: number) => void }) {
  const maxX = avg.length - 1;
  const x = (n: number) => G.l + (n / maxX) * (G.w - G.l - G.r);
  const y = (n: number) => G.t + (1 - n / START_COUNT) * (G.h - G.t - G.b);
  const at = valueAt(avg, cursor);
  const stepX = maxX > 14 ? 5 : maxX > 7 ? 2 : 1;
  return (
    <Panel title="กราฟจำนวนที่เหลือกับจำนวนครั้งที่ทอด">
      <svg viewBox={`0 0 ${G.w} ${G.h}`} className="w-full" role="img" aria-label={`กราฟค่าเฉลี่ยจำนวนลูกบาศก์ที่เหลือ เริ่มที่ ${START_COUNT} ลูก ลดลงจนหมดในครั้งที่ ${maxX}`}>
        {[0, 5, 10, 20, 30, 40].map((v) => (
          <g key={v}>
            <line x1={G.l} x2={G.w - G.r} y1={y(v)} y2={y(v)} stroke="var(--c-slate-200)" strokeWidth={v === 0 ? 1.5 : 1} strokeDasharray={v === 0 ? undefined : "3 3"} />
            <text x={G.l - 5} y={y(v) + 3.5} textAnchor="end" fontSize="11" fill="var(--c-slate-600)" className="font-num">
              {v}
            </text>
          </g>
        ))}
        {Array.from({ length: Math.floor(maxX / stepX) + 1 }, (_, i) => i * stepX).map((v) => (
          <text key={v} x={x(v)} y={G.h - G.b + 14} textAnchor="middle" fontSize="11" fill="var(--c-slate-600)" className="font-num">
            {v}
          </text>
        ))}
        <text x={(G.l + G.w - G.r) / 2} y={G.h - 4} textAnchor="middle" fontSize="11" fill="var(--c-slate-600)">
          จำนวนครั้งที่ทอด
        </text>
        <polyline points={avg.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--trace-magenta)" strokeWidth="2" strokeLinejoin="round" />
        {avg.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="var(--trace-magenta)" />
        ))}
        <path d={`M${x(cursor)} ${y(0)}V${y(at)}H${G.l}`} fill="none" stroke="var(--trace-cyan)" strokeWidth="1.5" />
        <circle cx={x(cursor)} cy={y(at)} r="4.5" fill="none" stroke="var(--trace-cyan)" strokeWidth="2" />
      </svg>
      <label className="block text-sm font-medium text-slate-700">
        <span className="flex items-baseline justify-between gap-2">
          เลื่อนเส้นอ่านค่าไปตามกราฟ
          <span className="font-num tnum text-base text-slate-800">
            ครั้งที่ {cursor.toFixed(1)} · เหลือ {at.toFixed(1)}
          </span>
        </span>
        <input type="range" min={0} max={maxX} step={0.1} value={cursor} onChange={(e) => onCursor(Number(e.target.value))} className="h-11 w-full accent-[var(--trace-cyan)]" />
      </label>
      <div className="grid grid-cols-3 gap-2">
        {LEVELS.map((lv, i) => {
          const r = reads[i];
          const t = crossing(avg, lv);
          const ok = r !== null && t !== null && Math.abs(r - t) <= 0.35;
          return (
            <button key={lv} type="button" onClick={() => onRead(i)} className={`${chip(ok)} py-2`}>
              เหลือ {lv} ลูก
              <span className="block font-num tnum text-lg">{r === null ? "–" : r.toFixed(1)}</span>
              <span className={`block min-h-4 text-xs ${ok ? "text-green-700" : "text-amber-700"}`}>{r === null ? "" : ok ? "ถูกต้อง" : "เลื่อนใหม่"}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-slate-500">เลื่อนเส้นให้ “เหลือ” ตรงกับ 20, 10 และ 5 แล้วกดปุ่มเพื่อบันทึกจำนวนครั้ง</p>
    </Panel>
  );
}

function HalfLifeSummary({ parts }: { parts: Record<Faces, Part2> }) {
  const rows = ([1, 2] as const).map((f) => {
    const { rounds, reads } = parts[f];
    if (rounds.length < ROUNDS || rounds[ROUNDS - 1].at(-1) !== 0) return null;
    const avg = averageRemaining(rounds);
    const ok = reads.every((r, i) => {
      const t = crossing(avg, LEVELS[i]);
      return r !== null && t !== null && Math.abs(r - t) <= 0.35;
    });
    if (!ok) return null;
    const [a, b, c] = reads as number[];
    return { f, spans: [a, b - a, c - b], half: c / 3 };
  });
  if (!rows.some(Boolean)) return null;
  return (
    <Panel title="ครึ่งชีวิตที่ได้">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-right text-xs text-slate-500">
            <th className="py-1.5 text-left font-medium">แต้มสี</th>
            <th className="px-1 font-medium">40→20</th>
            <th className="px-1 font-medium">20→10</th>
            <th className="px-1 font-medium">10→5</th>
            <th className="px-1 font-medium">เฉลี่ย</th>
            <th className="pl-1 font-medium">ทฤษฎี</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(
            (r) =>
              r && (
                <tr key={r.f} className="border-b border-slate-100 text-right font-num tnum text-base text-slate-800">
                  <td className="py-1.5 text-left font-sans text-sm">{r.f} หน้า</td>
                  {r.spans.map((v, i) => (
                    <td key={i} className="px-1">
                      {v.toFixed(1)}
                    </td>
                  ))}
                  <td className="px-1 font-semibold">{r.half.toFixed(1)}</td>
                  <td className="pl-1">{theoryHalfLife(r.f).toFixed(1)}</td>
                </tr>
              )
          )}
        </tbody>
      </table>
      <p className="text-sm text-slate-700">
        จำนวนครั้งที่ทำให้ลูกบาศก์ลดลงครึ่งหนึ่งคือครึ่งชีวิต ตามทฤษฎีต้องเท่ากันทุกช่วง ไม่ว่าจะเริ่มจาก 40, 20 หรือ 10 ลูก
        {rows.every(Boolean)
          ? " และเมื่อแต้มสีสองหน้า โอกาสสลายมากขึ้น ครึ่งชีวิตจึงสั้นลง"
          : " ลองทำอีกตอนแล้วเทียบกันดูว่าครึ่งชีวิตเปลี่ยนไปอย่างไร"}
      </p>
      <p className="text-xs text-slate-500">หน่วยเป็นจำนวนครั้งที่ทอด · จำนวนลูกบาศก์น้อย ค่าที่ได้จึงแกว่งจากทฤษฎีได้</p>
    </Panel>
  );
}
