"use client";

import { useEffect, useRef, useState } from "react";

/** ชิ้นส่วนหน้าจอที่ห้องทดลองเสมือนใช้ร่วมกัน */

export const chip = (on: boolean) =>
  `min-h-11 rounded-sm border-2 px-3 text-sm font-semibold disabled:opacity-40 sm:min-h-9 ${
    on ? "border-trace-cyan bg-[color-mix(in_oklch,var(--trace-cyan)_14%,transparent)] text-slate-800" : "border-slate-300 text-slate-600 hover:border-slate-400"
  }`;

export const primary =
  "min-h-12 w-full rounded-sm bg-[oklch(50%_0.24_345)] px-4 font-display text-base font-bold text-[oklch(100%_0_0)] hover:bg-[oklch(55%_0.25_345)] disabled:opacity-40";

export const field = "h-11 rounded-sm border-2 border-slate-300 bg-white px-2 text-right font-num text-base text-slate-800";

/** ปุ่มบนภาพ 3 มิติ — ฉากสว่างหรือมืดก็ต้องอ่านออก */
export function SceneButton({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-sm border-2 bg-[oklch(16%_0.03_265_/_0.82)] px-3 text-sm font-semibold text-[oklch(97%_0.01_265)] sm:min-h-9 ${
        on ? "border-[oklch(83%_0.14_205)]" : "border-transparent hover:border-[oklch(70%_0.03_265)]"
      }`}
    >
      {children}
    </button>
  );
}

export function Panel({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-sm border-2 border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-slate-800">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** คำถามเลือกตอบ พร้อมคำอธิบายทันที */
export function Choice(p: { legend: string; options: string[]; value: string; disabled: boolean; onPick: (v: string) => void; right: string; good: string; bad: string }) {
  return (
    <fieldset disabled={p.disabled} className="min-w-0 space-y-1.5">
      <legend className="text-sm font-medium text-slate-700">{p.legend}</legend>
      <div className="flex flex-wrap gap-2">
        {p.options.map((o) => (
          <button key={o} type="button" aria-pressed={p.value === o} onClick={() => p.onPick(o)} className={chip(p.value === o)}>
            {o}
          </button>
        ))}
      </div>
      {p.value && (
        <p role="status" className={`text-sm font-semibold ${p.value === p.right ? "text-green-700" : "text-amber-700"}`}>
          {p.value === p.right ? p.good : p.bad}
        </p>
      )}
    </fieldset>
  );
}

/** โครงหน้าแลป: ภาพกับปุ่มควบคุมอยู่ซ้าย (ค้างบนจอใหญ่) ใบกิจกรรมอยู่ขวา */
export function LabLayout({ title, source, stage, children }: { title: React.ReactNode; source: string; stage: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:py-6">
      <div className="space-y-3 lg:sticky lg:top-4">{stage}</div>
      <div className="space-y-4">
        <header className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-800">{title}</h1>
          <p className="text-sm text-slate-600">{source}</p>
        </header>
        {children}
      </div>
    </div>
  );
}

/** กลุ่มปุ่มเลือกหนึ่งอย่าง */
export function Pick<T extends string | number | boolean>({ legend, options, value, onPick }: { legend: string; options: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-sm font-medium text-slate-700">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <button key={String(v)} type="button" aria-pressed={v === value} onClick={() => onPick(v)} className={chip(v === value)}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

type Controller = { dispose: () => void };

/** สร้างฉากครั้งเดียว และเก็บกวาดให้ถูกต้องแม้ออกจากหน้าระหว่างที่ยังโหลดโมเดลไม่เสร็จ */
export function useScene<T extends Controller>(create: (canvas: HTMLCanvasElement) => Promise<T>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const createRef = useRef(create);
  const [scene, setScene] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    let made: T | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    createRef
      .current(canvas)
      .then((s) => {
        if (gone) return s.dispose();
        made = s;
        setScene(s);
      })
      .catch((e) => {
        console.error(e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      made?.dispose();
    };
  }, []);

  return { canvasRef, scene, failed };
}

export function SceneFrame({
  canvasRef,
  label,
  ready,
  failed,
  hint,
  children,
}: {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  label: string;
  ready: boolean;
  failed: boolean;
  hint: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-sm border-2 border-slate-300 bg-[oklch(20%_0.02_265)]">
      <canvas ref={canvasRef} role="img" aria-label={label} className="block h-[46dvh] min-h-[280px] w-full cursor-grab touch-none lg:h-[62dvh]" />
      {!ready && (
        <p role="status" className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-[oklch(90%_0.02_265)]">
          {failed ? "เปิดภาพ 3 มิติไม่สำเร็จ ลองโหลดหน้านี้ใหม่ หรือเปิดด้วย Chrome หรือ Safari รุ่นใหม่" : "กำลังจัดโต๊ะทดลอง..."}
        </p>
      )}
      {ready && children}
      {ready && (
        <p className="pointer-events-none absolute inset-x-0 bottom-2 px-2 text-center text-xs">
          <span className="rounded-sm bg-[oklch(16%_0.03_265_/_0.75)] px-2 py-1 text-[oklch(95%_0.01_265)]">{hint}</span>
        </p>
      )}
    </div>
  );
}
