import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LAB_BOOKS } from "@/lib/labs";

export const metadata: Metadata = {
  title: "ห้องทดลองเสมือน ฟิสิกส์ ม.6",
  description: "ทดลองฟิสิกส์แบบ 3 มิติตามหนังสือเรียนฟิสิกส์ ม.6 เปิดใช้ได้เลยโดยไม่ต้องล็อกอิน",
};

export default function LabIndexPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-slate-800">ห้องทดลองเสมือน ฟิสิกส์ ม.6</h1>
        <p className="text-slate-600">เรียงตามเนื้อหาในหนังสือเรียน เลือกการทดลองแล้วเริ่มได้เลย ไม่ต้องล็อกอิน</p>
      </header>
      {LAB_BOOKS.filter((b) => b.labs.length > 0).map((book) => (
        <section key={book.id} aria-labelledby={book.id} className="space-y-3">
          <h2 id={book.id} className="font-display text-xl font-semibold text-slate-800">
            {book.title}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {book.labs.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="neon-card block h-full overflow-hidden rounded-sm border-2 border-slate-200 bg-white" style={{ "--neon": "var(--trace-cyan)" } as React.CSSProperties}>
                  <Image src={l.image} alt="" width={800} height={500} className="aspect-[8/5] w-full object-cover" />
                  <span className="block space-y-1 p-4">
                    <span className="block text-sm text-slate-500">
                      {l.act} · {l.chapter}
                    </span>
                    <span className="block font-display text-lg font-semibold text-slate-800">{l.title}</span>
                    <span className="block text-sm text-slate-600">{l.note}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
