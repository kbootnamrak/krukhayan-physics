import Link from "next/link";
import VisitTotal from "@/components/VisitTotal";

/** ทุกหน้าใน /lab เปิดได้โดยไม่ต้องล็อกอิน จึงไม่แตะข้อมูลผู้ใช้ที่นี่ */
export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-50">
      {/* แอปที่ติดตั้งบนมือถือไม่มีปุ่มย้อนกลับของเบราว์เซอร์ — ต้องมีทางกลับด้านบน */}
      <nav aria-label="ห้องทดลอง" className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 px-4 pt-3 text-sm font-semibold text-slate-600">
        <Link href="/lab" className="inline-flex min-h-11 items-center hover:text-slate-800">
          ห้องทดลองทั้งหมด
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center hover:text-slate-800">
          หน้าแรก
        </Link>
        <VisitTotal className="ml-auto font-normal" />
      </nav>
      {children}
    </main>
  );
}
