"use client";

import { useState } from "react";
import { parseNumber } from "@/lib/game";
import { chip, field } from "./ui";

/** ใบบันทึกผลของกิจกรรมบทที่ 17: ช่องกรอกค่าที่อ่านได้ และกราฟ */

/** กรอกค่าที่อ่านหรือคำนวณได้ — check คืนข้อความเมื่อยังไม่ถูก หรือ null เมื่อรับค่าแล้ว */
export function Reading({ label, unit, button = "บันทึก", disabled = false, check }: { label: React.ReactNode; unit: string; button?: string; disabled?: boolean; check: (v: number) => string | null }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  return (
    <form
      className="space-y-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        const v = parseNumber(text);
        const bad = v === null ? "กรอกเป็นตัวเลข" : check(v);
        setNote(bad ?? "");
        if (!bad) setText("");
      }}
    >
      <fieldset disabled={disabled} className="min-w-0 disabled:opacity-50">
        <label className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
          <span className="min-w-0 flex-1 basis-40">{label}</span>
          <span className="flex items-center gap-2 font-num text-base">
            <input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} className={`${field} w-24`} />
            <span>{unit}</span>
            <button type="submit" className={chip(false)}>
              {button}
            </button>
          </span>
        </label>
      </fieldset>
      {note && (
        <p role="status" className="text-sm font-semibold text-amber-700">
          {note}
        </p>
      )}
    </form>
  );
}

type Axis = { ticks: number[]; label: string; digits?: number };
type P = { x: number; y: number };
const G = { w: 420, h: 250, l: 44, r: 12, t: 24, b: 36 };
export function Graph({ x, y, points = [], slope, lines = [], label }: { x: Axis; y: Axis; points?: P[]; slope?: number; lines?: { color: string; at: P[] }[]; label: string }) {
  const X = x.ticks[x.ticks.length - 1];
  const Y = y.ticks[y.ticks.length - 1];
  const px = (v: number) => G.l + (v / X) * (G.w - G.l - G.r);
  const py = (v: number) => G.h - G.b - (v / Y) * (G.h - G.b - G.t);
  const end = slope ? Math.min(X, Y / slope) : 0;
  return (
    <svg viewBox={`0 0 ${G.w} ${G.h}`} className="w-full" role="img" aria-label={label}>
      {y.ticks.map((v) => (
        <g key={v}>
          <line x1={G.l} x2={G.w - G.r} y1={py(v)} y2={py(v)} stroke="var(--c-slate-200)" strokeWidth={v === 0 ? 1.5 : 1} strokeDasharray={v === 0 ? undefined : "3 3"} />
          <text x={G.l - 5} y={py(v) + 4} textAnchor="end" fontSize="12" fill="var(--c-slate-600)" className="font-num">
            {v.toFixed(y.digits ?? 0)}
          </text>
        </g>
      ))}
      {x.ticks.map((v) => (
        <text key={v} x={px(v)} y={G.h - G.b + 15} textAnchor="middle" fontSize="12" fill="var(--c-slate-600)" className="font-num">
          {v.toFixed(x.digits ?? 0)}
        </text>
      ))}
      <text x={(G.l + G.w - G.r) / 2} y={G.h - 4} textAnchor="middle" fontSize="12" fill="var(--c-slate-600)">
        {x.label}
      </text>
      <text x={6} y={12} fontSize="12" fill="var(--c-slate-600)">
        {y.label}
      </text>
      {slope !== undefined && <line x1={px(0)} y1={py(0)} x2={px(end)} y2={py(slope * end)} stroke="var(--trace-cyan)" strokeWidth="2" />}
      {lines.map((l, i) => (
        <polyline key={i} points={l.at.map((p) => `${px(Math.min(p.x, X)).toFixed(1)},${py(Math.min(p.y, Y)).toFixed(1)}`).join(" ")} fill="none" stroke={l.color} strokeWidth="2" strokeLinejoin="round" />
      ))}
      {points.map((p, i) => (
        <circle key={i} cx={px(p.x)} cy={py(p.y)} r="4" fill="var(--trace-magenta)" />
      ))}
    </svg>
  );
}

export const th = "py-1.5 pr-2 font-medium";
export function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
            {head.map((h) => (
              <th key={h} className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-100 text-slate-800">
              {r.map((c, j) => (
                <td key={j} className="py-2 pr-2 font-num tnum">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** ชุดคำถามท้ายกิจกรรมใช้คำตอบร่วมกันในหน้าเดียว */
export function useAnswers() {
  const [answers, set] = useState<Record<string, string>>({});
  return (legend: string) => ({ legend, value: answers[legend] ?? "", onPick: (v: string) => set((o) => ({ ...o, [legend]: v })) });
}
