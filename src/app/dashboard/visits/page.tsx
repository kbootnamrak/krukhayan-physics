import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { dbErrorMessage } from "@/lib/db-error";
import { pageName, type VisitStats } from "@/lib/visits";
import Breadcrumbs from "../Breadcrumbs";
import VisitReport from "./VisitReport";

export const metadata: Metadata = { title: "สถิติผู้เข้าเว็บ" };

const RANGES = [7, 30, 90];

export default async function VisitsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "teacher") redirect("/dashboard");

  const asked = Number((await searchParams).days);
  const days = RANGES.includes(asked) ? asked : 30;
  const { data, error } = await supabase.rpc("visit_stats", { p_days: days });
  const stats = data as VisitStats | null;

  return (
    <div className="px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <Breadcrumbs items={[{ label: "หน้าหลัก", href: "/dashboard" }, { label: "สถิติผู้เข้าเว็บ" }]} />
        <header className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-800">สถิติผู้เข้าเว็บ</h1>
          <p className="text-sm text-slate-600">นับหนึ่งเบราว์เซอร์เป็นหนึ่งคน รวมคนที่ไม่ได้ล็อกอิน ไม่เก็บชื่อหรือข้อมูลส่วนตัว</p>
        </header>
        <nav aria-label="ช่วงเวลา" className="flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/dashboard/visits?days=${r}`}
              aria-current={r === days ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-sm border-2 px-3 text-sm font-semibold ${r === days ? "border-[var(--trace-cyan)] text-slate-800" : "border-slate-200 text-slate-600 hover:text-slate-800"}`}
            >
              {r} วันล่าสุด
            </Link>
          ))}
        </nav>
        {error || !stats ? (
          <p role="alert" className="text-sm font-semibold text-red-700">
            โหลดสถิติไม่สำเร็จ: {dbErrorMessage(error)}
          </p>
        ) : (
          <VisitReport stats={stats} days={days} names={Object.fromEntries(stats.pages.map((p) => [p.page, pageName(p.page)]))} />
        )}
      </div>
    </div>
  );
}
