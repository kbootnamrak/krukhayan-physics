import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LABS } from "@/lib/labs";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน ฟิสิกส์ 6",
  description: "ทดลองฟิสิกส์แบบ 3 มิติตามกิจกรรมในหนังสือเรียนฟิสิกส์ เล่ม 6 เปิดใช้ได้เลยโดยไม่ต้องล็อกอิน",
};

export default function LabIndexPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-slate-800">ห้องทดลองเสมือน ฟิสิกส์ 6</h1>
        <p className="text-slate-600">ทดลองตามกิจกรรมในหนังสือเรียนได้ทุกที่ ไม่ต้องล็อกอิน เลือกการทดลองแล้วเริ่มได้เลย</p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LABS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="neon-card block h-full overflow-hidden rounded-sm border-2 border-slate-200 bg-white" style={{ "--neon": "var(--trace-cyan)" } as React.CSSProperties}>
              <Image src={l.image} alt="" width={800} height={500} className="aspect-[8/5] w-full object-cover" />
              <span className="block space-y-1 p-4">
                <span className="block text-sm text-slate-500">
                  กิจกรรม {l.act} · {l.chapter}
                </span>
                <span className="block font-display text-lg font-semibold text-slate-800">{l.title}</span>
                <span className="block text-sm text-slate-600">{l.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
