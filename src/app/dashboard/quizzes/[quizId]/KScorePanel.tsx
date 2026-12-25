"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { dbErrorMessage } from "@/lib/db-error";
import { quizToK, type Quiz } from "@/lib/quiz";

type Row = { enrollmentId: string; score: number; maxScore: number };

/**
 * ส่งคะแนนแบบทดสอบเข้าช่อง K ของหน่วยที่ผูกไว้ — ครูกดเองหลังตรวจผลแล้ว
 * เทียบสัดส่วนตามคะแนนเต็มของช่อง ปัดเป็นจำนวนเต็ม (0.5 ปัดขึ้น)
 * ส่งเฉพาะคนที่ส่งข้อสอบแล้ว กดซ้ำได้เมื่อมีคนสอบเพิ่มหรือตรวจใหม่
 */
export default function KScorePanel({ quiz, rows, scope }: { quiz: Quiz; rows: Row[]; scope: string }) {
  const supabase = createClient();
  const [k, setK] = useState<{ id: string; max: number } | null>(null);
  const [current, setCurrent] = useState<Map<string, number | null>>(new Map());
  const [state, setState] = useState<"loading" | "ready" | "busy">("loading");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!quiz.unit_id) {
      setK(null);
      return setState("ready");
    }
    const { data: comp, error: cErr } = await supabase
      .from("unit_components")
      .select("id, max_score")
      .eq("unit_id", quiz.unit_id)
      .eq("category", "K")
      .maybeSingle();
    if (cErr || !comp) {
      setK(null);
      setError(cErr ? dbErrorMessage(cErr) : null);
      return setState("ready");
    }
    const { data, error: sErr } = await supabase
      .from("student_scores")
      .select("enrollment_id, score")
      .eq("source_type", "unit_component")
      .eq("source_id", comp.id);
    // อ่านคะแนนเดิมไม่ได้ = ไม่รู้ว่าจะทับของใคร จึงไม่ให้ส่ง
    setError(sErr ? dbErrorMessage(sErr) : null);
    setK(sErr ? null : { id: comp.id, max: Number(comp.max_score) });
    setCurrent(new Map((data ?? []).map((s) => [s.enrollment_id as string, s.score === null ? null : Number(s.score)])));
    setState("ready");
  }, [quiz.unit_id, supabase]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (state === "loading") return null;

  const planned = k ? rows.map((r) => ({ id: r.enrollmentId, next: quizToK(r.score, r.maxScore, k.max), old: current.get(r.enrollmentId) ?? null })) : [];
  const changes = planned.filter((p) => p.old !== p.next);
  const replaced = changes.filter((p) => p.old !== null).length;

  async function send() {
    if (!k || !changes.length) return;
    const msg =
      `ส่งคะแนนเข้าช่อง K (เต็ม ${k.max}) ${changes.length} คน?` +
      (replaced ? `\nมี ${replaced} คนที่มีคะแนน K อยู่แล้ว จะถูกแทนที่` : "") +
      `\nนักเรียนจะเห็นคะแนน K ในหน้า "คะแนนของฉัน" ทันที`;
    if (!window.confirm(msg)) return;
    setState("busy");
    setNotice(null);
    const { error: e } = await supabase.from("student_scores").upsert(
      changes.map((c) => ({ enrollment_id: c.id, source_type: "unit_component", source_id: k.id, score: c.next })),
      { onConflict: "enrollment_id,source_type,source_id" }
    );
    if (e) {
      setError(dbErrorMessage(e));
      return setState("ready");
    }
    const n = changes.length;
    await load();
    setNotice(`ส่งคะแนนเข้าช่อง K แล้ว ${n} คน`);
  }

  return (
    <div className="space-y-2 rounded-sm border-2 border-slate-200 bg-white px-4 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 text-sm text-slate-700">
          {!k
            ? "แบบทดสอบนี้ยังส่งคะแนนเข้าช่อง K ไม่ได้ — ต้องผูกกับหน่วยที่มีช่องคะแนน K ก่อน"
            : !rows.length
              ? `คะแนนเข้าช่อง K (เต็ม ${k.max}) — ยังไม่มีคนส่งข้อสอบ${scope}`
              : changes.length
                ? `คะแนนเข้าช่อง K (เต็ม ${k.max}) — ยังไม่ได้ส่งหรือไม่ตรงกับผลสอบ ${changes.length} คน จากที่ส่งข้อสอบแล้ว ${rows.length} คน${scope}`
                : `คะแนนในช่อง K (เต็ม ${k.max}) ตรงกับผลสอบครบ ${rows.length} คน${scope}`}
        </p>
        {k && changes.length > 0 && (
          <button
            type="button"
            disabled={state === "busy"}
            onClick={send}
            className="min-h-11 rounded-sm bg-[oklch(50%_0.24_345)] px-4 text-sm font-semibold text-[oklch(100%_0_0)] hover:bg-[oklch(55%_0.25_345)] disabled:opacity-50 sm:min-h-9"
          >
            {state === "busy" ? "กำลังส่ง..." : `ส่งคะแนนเข้า K (${changes.length})`}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && !error && (
        <p role="status" className="text-sm text-green-700">
          {notice}
        </p>
      )}
    </div>
  );
}
