"use client";

import Link from "next/link";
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

/**
 * โครงหน้าแลปแบบเต็มจอ: ภาพ 3 มิติเต็มพื้นที่ ปุ่มที่ใช้ทดลองซ้อนอยู่ด้านล่าง
 * ตารางบันทึกผล กราฟ และคำถาม (children) อยู่ในแผงที่เปิดเมื่อต้องใช้ วิธีทดลองดูจากหนังสือเรียน
 * float = แผงข้อมูลที่ลอยบนภาพ (ไม่ใส่ก็ได้) จอเล็กอยู่ด้านบนเต็มความกว้าง จออื่นอยู่มุมขวาบน ฉากจะเลื่อนหลบให้เอง
 */
export function LabLayout({ title, source, stage, controls, float, children }: { title: string; source: string; stage: React.ReactNode; controls: React.ReactNode; float?: React.ReactNode; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const floating = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [bare, setBare] = useState(false);
  const [full, setFull] = useState(false);
  const [canFull, setCanFull] = useState(false);

  // บอกฉากว่าขอบไหนถูกแผงบังอยู่เท่าไร
  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector("canvas");
    if (!el || !canvas) return;
    const measure = () => {
      const side = window.matchMedia("(min-width: 1024px)").matches;
      const s = open ? sheet.current?.getBoundingClientRect() : undefined;
      const under = deck.current?.offsetHeight ?? 0;
      const bottom = Math.max(under + 12, s && !side ? s.height : 0);
      const card = floating.current?.getBoundingClientRect();
      const shown = card !== undefined && card.height > 0;
      const wide = window.matchMedia("(min-width: 640px)").matches;
      const top = shown && !wide ? Math.round(card.bottom - el.getBoundingClientRect().top) : 52;
      const right = (s && side ? s.width : 0) + (shown && wide ? card.width + 8 : 0);
      const inset = `${top} ${Math.round(right)} ${Math.round(bottom)}`;
      el.style.setProperty("--deck", `${Math.round(bottom)}px`);
      if (canvas.dataset.inset === inset) return;
      canvas.dataset.inset = inset;
      canvas.dispatchEvent(new Event("inset"));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    if (deck.current) watch.observe(deck.current);
    if (sheet.current) watch.observe(sheet.current);
    if (floating.current) watch.observe(floating.current);
    return () => watch.disconnect();
  }, [open, bare]);

  useEffect(() => {
    const sync = () => {
      setCanFull(document.fullscreenEnabled === true);
      setFull(document.fullscreenElement !== null);
    };
    const first = requestAnimationFrame(sync);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      cancelAnimationFrame(first);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, []);

  return (
    <div ref={root} className="fixed inset-0 z-30 overflow-hidden bg-[oklch(20%_0.02_265)]">
      {stage}
      <div
        ref={floating}
        className={`absolute inset-x-2 top-[112px] max-h-[calc(100dvh-var(--deck,0px)-68px)] overflow-y-auto sm:left-auto sm:top-[60px] sm:w-80 ${open ? "max-lg:hidden lg:right-[26.5rem]" : ""}`}
      >
        {float}
      </div>
      <header className="absolute inset-x-0 top-0 flex items-center gap-2 bg-[oklch(16%_0.03_265_/_0.82)] px-2 py-1 text-[oklch(97%_0.01_265)]">
        <Link href="/lab" className="inline-flex min-h-11 shrink-0 items-center rounded-sm px-2 text-sm font-semibold hover:bg-[oklch(100%_0_0_/_0.12)]">
          <span aria-hidden className="mr-1.5">
            ←
          </span>
          แลปทั้งหมด
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-display text-base font-bold max-sm:sr-only sm:text-lg">{title}</h1>
        <span className="flex-1 sm:hidden" />
        {canFull && (
          <button
            type="button"
            onClick={() => void (full ? document.exitFullscreen() : root.current?.requestFullscreen())?.catch(() => {})}
            className="min-h-11 shrink-0 rounded-sm px-2 text-sm font-semibold hover:bg-[oklch(100%_0_0_/_0.12)]"
          >
            {full ? "ออกจากเต็มจอ" : "เต็มจอ"}
          </button>
        )}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`min-h-9 shrink-0 rounded-sm border-2 px-3 text-sm font-semibold ${open ? "border-[oklch(83%_0.14_205)]" : "border-[oklch(70%_0.03_265)] hover:border-[oklch(90%_0.02_265)]"}`}
        >
          {open ? "ปิดบันทึกผล" : "บันทึกผล"}
        </button>
      </header>

      <div className={`pointer-events-none absolute bottom-0 left-0 right-0 flex justify-center p-2 ${open ? "max-lg:invisible lg:right-[26rem]" : ""}`}>
        <div ref={deck} className={`pointer-events-auto relative max-h-[44dvh] max-w-full overflow-y-auto rounded-sm border-2 border-slate-300 bg-[color-mix(in_oklch,var(--color-white)_90%,transparent)] p-2.5 ${float ? "max-sm:max-h-[36dvh]" : ""}`}>
          <div className={bare ? "hidden" : "flex flex-wrap items-end gap-x-5 gap-y-2 pr-14"}>{controls}</div>
          <button
            type="button"
            aria-expanded={!bare}
            onClick={() => setBare(!bare)}
            className={`min-h-9 rounded-sm px-2 text-sm font-semibold text-slate-600 hover:text-slate-800 ${bare ? "" : "absolute right-1 top-1"}`}
          >
            {bare ? "แสดงปุ่มทดลอง" : "ซ่อน"}
          </button>
        </div>
      </div>

      <aside
        ref={sheet}
        aria-label="บันทึกผลและคำถาม"
        hidden={!open}
        className="absolute bottom-0 right-0 space-y-4 overflow-y-auto border-slate-300 bg-slate-50 p-4 max-lg:left-0 max-lg:h-[56dvh] max-lg:border-t-2 lg:top-[52px] lg:w-[26rem] lg:border-l-2"
      >
        <div className="space-y-0.5">
          <p className="font-display text-xl font-bold text-slate-800">{title}</p>
          <p className="text-sm text-slate-600">{source}</p>
        </div>
        {children}
      </aside>
    </div>
  );
}

/** ค่าที่อ่านได้ตอนนี้ แสดงในแถบควบคุม */
export function Readout({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <p className="text-sm text-slate-600">
      {label}
      <b className="block font-num tnum text-xl leading-tight text-slate-800">{children}</b>
    </p>
  );
}

/** แถวปุ่มในแถบควบคุม */
export const Row = ({ children }: { children: React.ReactNode }) => <div className="flex flex-wrap items-center gap-2">{children}</div>;

/** ปุ่มเปลี่ยนมุมมองที่มุมซ้ายบนของภาพ */
export function Views<T extends string>({ options, value, onPick }: { options: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="absolute left-2 top-[60px] flex flex-wrap gap-1.5">
      {options.map(([v, label]) => (
        <SceneButton key={v} on={options.length > 1 && v === value} onClick={() => onPick(v)}>
          {label}
        </SceneButton>
      ))}
    </div>
  );
}

/** กลุ่มปุ่มเลือกหนึ่งอย่าง */
export function Pick<T extends string | number | boolean>({ legend, options, value, onPick }: { legend: string; options: [T, string][]; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className="min-w-0 space-y-1">
      <legend className="text-sm text-slate-600">{legend}</legend>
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
    <div className="absolute inset-0">
      <canvas ref={canvasRef} role="img" aria-label={label} className="block h-full w-full cursor-grab touch-none" />
      {!ready && (
        <p role="status" className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-[oklch(90%_0.02_265)]">
          {failed ? "เปิดภาพ 3 มิติไม่สำเร็จ ลองโหลดหน้านี้ใหม่ หรือเปิดด้วย Chrome หรือ Safari รุ่นใหม่" : "กำลังจัดโต๊ะทดลอง..."}
        </p>
      )}
      {ready && children}
      {ready && (
        <p className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--deck,0px)+10px)] px-2 text-center text-xs">
          <span className="rounded-sm bg-[oklch(16%_0.03_265_/_0.75)] px-2 py-1 text-[oklch(95%_0.01_265)]">{hint}</span>
        </p>
      )}
    </div>
  );
}
