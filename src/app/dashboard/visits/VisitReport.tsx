"use client";

import { useState } from "react";
import type { VisitStats } from "@/lib/visits";

const n = (v: number) => v.toLocaleString("th-TH");
const thaiDay = (iso: string, year = false) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("th-TH", { day: "numeric", month: "short", timeZone: "UTC", ...(year && { year: "numeric" }) });

export default function VisitReport({ stats, days, names }: { stats: VisitStats; days: number; names: Record<string, string> }) {
  const [pick, setPick] = useState(stats.days.length - 1);
  const today = stats.days[stats.days.length - 1];
  const shown = stats.days[Math.min(pick, stats.days.length - 1)];
  const max = Math.max(1, ...stats.days.map((d) => d.people));
  const most = Math.max(1, ...stats.pages.map((p) => p.views));

  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Tile label="วันนี้" value={today.people} note={`เปิดหน้าเว็บ ${n(today.views)} ครั้ง`} />
        <Tile label={`${days} วันล่าสุด`} value={stats.range_people} note="นับคนเดิมครั้งเดียว" />
        <Tile label="ทั้งหมด" value={stats.total_people} note={stats.since ? `ตั้งแต่ ${thaiDay(stats.since, true)} · เปิด ${n(stats.total_views)} ครั้ง` : "ยังไม่มีผู้เข้าชม"} />
      </dl>

      <section className="space-y-3 rounded-sm border-2 border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-slate-800">จำนวนคนต่อวัน</h2>
          <p role="status" className="text-sm text-slate-600">
            {thaiDay(shown.day)}: <b className="font-num tnum text-slate-800">{n(shown.people)}</b> คน เปิด {n(shown.views)} ครั้ง
          </p>
        </div>
        <div className="flex h-40 items-stretch gap-px border-b border-slate-300">
          {stats.days.map((d, i) => (
            <button
              key={d.day}
              type="button"
              onMouseEnter={() => setPick(i)}
              onFocus={() => setPick(i)}
              onClick={() => setPick(i)}
              aria-label={`${thaiDay(d.day)} ${d.people} คน`}
              className="flex min-w-0 flex-1 items-end"
            >
              <span className="block w-full rounded-t-xs" style={{ height: `${(d.people / max) * 100}%`, minHeight: d.people ? 3 : 0, background: "var(--trace-cyan)", opacity: d.day === shown.day ? 1 : 0.6 }} />
            </button>
          ))}
        </div>
        <div className="flex justify-between text-xs text-slate-500">
          <span>{thaiDay(stats.days[0].day)}</span>
          <span>สูงสุด {n(Math.max(...stats.days.map((d) => d.people)))} คนต่อวัน</span>
          <span>วันนี้</span>
        </div>
      </section>

      <section className="space-y-3 rounded-sm border-2 border-slate-200 bg-white p-4">
        <h2 className="font-display text-lg font-semibold text-slate-800">หน้าที่เปิดบ่อย</h2>
        {stats.pages.length === 0 ? (
          <p className="text-sm text-slate-600">ยังไม่มีการเปิดหน้าเว็บในช่วงนี้</p>
        ) : (
          <ol className="space-y-2.5">
            {stats.pages.map((p) => (
              <li key={p.page} className="space-y-1">
                <span className="flex justify-between gap-3 text-sm text-slate-700">
                  <span className="min-w-0">{names[p.page]}</span>
                  <span className="font-num tnum shrink-0 text-slate-800">{n(p.views)} ครั้ง</span>
                </span>
                <span aria-hidden className="block h-1.5 rounded-xs" style={{ width: `${(p.views / most) * 100}%`, background: "var(--trace-cyan)" }} />
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-sm border-2 border-slate-200 bg-white p-4">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd>
        <span className="font-num tnum text-3xl font-bold text-slate-800">{n(value)}</span> <span className="text-slate-600">คน</span>
        <span className="block text-xs text-slate-500">{note}</span>
      </dd>
    </div>
  );
}
