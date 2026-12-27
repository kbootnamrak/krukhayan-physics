"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** ยอดเข้าชมรวมของเว็บที่ทุกคนเห็น — โหลดไม่สำเร็จก็ไม่แสดง ไม่รบกวนหน้าเว็บ */
export default function VisitTotal({ className = "" }: { className?: string }) {
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    let gone = false;
    createClient()
      .rpc("visit_total")
      .then(({ data }) => {
        if (!gone && typeof data === "number") setTotal(data);
      }, () => {});
    return () => {
      gone = true;
    };
  }, []);
  // จองความสูงไว้ก่อน หน้าจะได้ไม่ขยับตอนตัวเลขมา
  return (
    <p className={`min-h-5 text-sm text-slate-600 print:hidden ${className}`}>
      {total !== null && (
        <>
          เข้าชมแล้ว <b className="font-num tnum text-base text-slate-800">{total.toLocaleString("th-TH")}</b> ครั้ง
        </>
      )}
    </p>
  );
}
