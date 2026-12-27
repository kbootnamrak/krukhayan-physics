"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { COUNTED_HOST, pageKey } from "@/lib/visits";

/** นับการเปิดหน้า — ส่งแค่รหัสสุ่มของเบราว์เซอร์กับชื่อส่วนของเว็บ ไม่ส่งข้อมูลส่วนตัว */
export default function VisitCounter() {
  const page = pageKey(usePathname());
  useEffect(() => {
    if (window.location.hostname !== COUNTED_HOST) return;
    let id: string | null = null;
    try {
      id = localStorage.getItem("visitor");
      if (!id) localStorage.setItem("visitor", (id = crypto.randomUUID()));
    } catch {
      return; // ปิดการเก็บข้อมูลไว้ — ไม่นับ ดีกว่านับซ้ำทุกหน้า
    }
    // นับไม่สำเร็จก็ไม่เป็นไร ไม่ต้องรบกวนผู้ใช้
    createClient().rpc("track_visit", { p_visitor: id, p_page: page }).then(undefined, () => {});
  }, [page]);
  return null;
}
