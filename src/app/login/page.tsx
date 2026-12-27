"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SCHOOL_EMAIL_DOMAIN } from "@/lib/school";
import { authErrorMessage } from "@/lib/auth-error";
import { loginEmailsFor } from "@/lib/students/pin";
import AuthHashNotice from "@/app/AuthHashNotice";
import { ChipMark, PhysicsHero } from "@/components/PhysicsArt";
import VisitTotal from "@/components/VisitTotal";

const AUTH_ERRORS: Record<string, string> = {
  link_invalid: "ลิงก์ในอีเมลหมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่",
  otp_expired: "ลิงก์ในอีเมลหมดอายุหรือถูกใช้ไปแล้ว กรุณาขอลิงก์ใหม่",
  missing_code: "ลิงก์ไม่สมบูรณ์ กรุณาขอลิงก์ใหม่",
  access_denied: "ลิงก์ในอีเมลใช้ไม่ได้ กรุณาขอลิงก์ใหม่",
  not_school_email: `ต้องเข้าสู่ระบบด้วยบัญชี Google ของโรงเรียน (@${SCHOOL_EMAIL_DOMAIN}) เท่านั้น`,
};

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const authError = useSearchParams().get("auth_error");
  const linkError = authError
    ? AUTH_ERRORS[authError] ?? "ลิงก์ในอีเมลใช้ไม่ได้ กรุณาขอลิงก์ใหม่"
    : null;

  async function handleGoogleLogin() {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // hd = บอก Google ให้เสนอเฉพาะบัญชีในโดเมนโรงเรียน
        // เป็นเพียงคำใบ้ฝั่งหน้าจอ ด่านจริงอยู่ที่ /auth/callback ฝั่งเซิร์ฟเวอร์
        queryParams: { hd: SCHOOL_EMAIL_DOMAIN, prompt: "select_account" },
      },
    });
    if (error) {
      setLoading(false);
      setError(authErrorMessage(error));
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError(authErrorMessage(error));
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form
      onSubmit={handleLogin}
      className="w-full max-w-sm bg-white p-7 rounded-sm border-2 border-porcelain space-y-4"
    >
      <h2 className="font-display text-xl font-semibold text-slate-800">เข้าสู่ระบบ</h2>

      {linkError && (
        <div className="bg-amber-50 border border-amber-300 rounded-md p-3 space-y-1">
          <p className="text-sm text-amber-900">{linkError}</p>
          <Link href="/forgot-password" className="text-sm text-amber-900 underline underline-offset-2">
            ขอลิงก์ใหม่ →
          </Link>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 rounded-sm py-2.5 text-sm font-semibold bg-[oklch(50%_0.24_345)] text-[oklch(100%_0_0)] hover:bg-[oklch(55%_0.25_345)] disabled:opacity-50"
      >
        {/* โลโก้ Google บนวงกลมขาว ให้เห็นชัดบนปุ่มสีชมพู */}
        <span className="grid place-items-center size-6 rounded-full bg-[oklch(100%_0_0)]">
        <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
          <path fill="#4285F4" d="M45.1 24.5c0-1.6-.1-3.2-.4-4.7H24v8.9h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1c4.1-3.8 6.6-9.4 6.6-16.3z" />
          <path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.3l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.2 15.5 46 24 46z" />
          <path fill="#FBBC05" d="M11.8 28.3c-.4-1.3-.7-2.7-.7-4.3s.3-3 .7-4.3v-5.7H4.5A22 22 0 0 0 2 24c0 3.6.9 6.9 2.5 9.9l7.3-5.6z" />
          <path fill="#EA4335" d="M24 10.6c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.1 29.9 2 24 2 15.5 2 8.1 6.8 4.5 13.9l7.3 5.7c1.7-5.2 6.5-9 12.2-9z" />
        </svg>
        </span>
        เข้าสู่ระบบด้วย Google ของโรงเรียน
      </button>

      <p className="text-xs text-slate-400 text-center">
        นักเรียนใช้บัญชี @{SCHOOL_EMAIL_DOMAIN} ของโรงเรียน
      </p>

      <div className="flex items-center gap-3 pt-1">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs text-slate-400">หรือเข้าด้วยอีเมล (สำหรับครู)</span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <div className="space-y-1">
        <label className="text-sm text-slate-600">อีเมล</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-1">
        <label className="text-sm text-slate-600">รหัสผ่าน</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
        />
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full border-2 border-porcelain text-slate-800 rounded-sm py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50"
      >
        {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
      </button>

      <Link
        href="/forgot-password"
        className="block text-sm text-slate-500 hover:text-slate-800 hover:underline text-center"
      >
        ลืมรหัสผ่าน?
      </Link>
    </form>
  );
}

/**
 * นักเรียนทุกคนเข้าด้วยรหัสนักเรียน + PIN ได้ (ครูสร้าง PIN ให้ในแท็บ "นักเรียน")
 * ลองบัญชีอีเมลโรงเรียนก่อน (คนที่เคยเข้าด้วย Google) ไม่ผ่านจึงลองบัญชี PIN
 */
function PinLoginForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handlePin(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim();
    const p = pin.trim();
    if (!/^\d+$/.test(c)) return setError("รหัสนักเรียนต้องเป็นตัวเลข");
    if (!/^\d{6}$/.test(p)) return setError("PIN ต้องเป็นตัวเลข 6 หลัก");
    setLoading(true);
    setError(null);
    const supabase = createClient();
    let error: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>["error"] = null;
    for (const email of loginEmailsFor(c, SCHOOL_EMAIL_DOMAIN)) {
      ({ error } = await supabase.auth.signInWithPassword({ email, password: p }));
      // ผิดรหัส/ไม่มีบัญชีนี้ → ลองบัญชีถัดไป · ข้อผิดพลาดอื่น (เน็ต, ถูกจำกัด) หยุดเลย
      if (!error || !error.message.includes("Invalid login credentials")) break;
    }
    if (error) {
      setLoading(false);
      return setError(
        error.message.includes("Invalid login credentials")
          ? "รหัสนักเรียนหรือ PIN ไม่ถูกต้อง ถ้าจำ PIN ไม่ได้ ให้ขอ PIN ใหม่จากครู"
          : authErrorMessage(error)
      );
    }
    // ผูกกับรายชื่อวิชาที่ครูนำเข้าทีหลัง (ถ้ามี)
    await fetch("/api/students/link", { method: "POST" }).catch(() => null);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <details className="w-full max-w-sm group">
      <summary className="cursor-pointer list-none text-center text-sm text-slate-600 hover:text-slate-800">
        นักเรียน <span className="underline underline-offset-2">เข้าด้วยรหัสนักเรียน + PIN</span>
      </summary>
      <form onSubmit={handlePin} className="mt-3 bg-white p-5 rounded-sm border-2 border-slate-300 space-y-3">
        <p className="text-sm text-slate-600">ขอ PIN 6 หลักจากครูผู้สอน แล้วกรอกด้านล่าง</p>
        <div className="space-y-1">
          <label htmlFor="pin-code" className="text-sm text-slate-600">รหัสนักเรียน</label>
          <input
            id="pin-code"
            inputMode="numeric"
            autoComplete="username"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full border border-slate-300 rounded-sm px-3 py-2 text-sm font-num tnum"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="pin-pin" className="text-sm text-slate-600">PIN 6 หลัก</label>
          <input
            id="pin-pin"
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="w-full border border-slate-300 rounded-sm px-3 py-2 text-sm font-num tnum tracking-[0.3em]"
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full border-2 border-porcelain text-slate-800 rounded-sm py-2 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50"
        >
          {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบด้วย PIN"}
        </button>
      </form>
    </details>
  );
}

export default function LoginPage() {
  return (
    // หน้าแรกที่ทุกคนเห็น: ภาพฟิสิกส์ไซเบอร์พังค์เต็มที่ฝั่งซ้าย ฟอร์มเข้าสู่ระบบฝั่งขวา (มือถือ: ภาพอยู่บน)
    <div className="lg:min-h-screen lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* โลโก้อยู่บนสุดในลำดับปกติ (ไม่ลอย) — เดิมลอยทับหัวข้อเมื่อจอเตี้ย */}
      <section className="relative flex flex-col gap-6 px-6 pt-8 lg:px-14 lg:py-10 overflow-hidden">
        <div className="relative z-10 flex items-center gap-2.5">
          <ChipMark />
          <span className="font-display font-semibold uppercase tracking-[0.06em] text-[15px] text-slate-800">KruKhayan Physics</span>
        </div>
        <div className="flex flex-1 flex-col justify-center gap-4">
          <div className="relative z-10 space-y-3">
            {/* ระยะบรรทัด 1.25 เผื่อสระบนและวรรณยุกต์ของภาษาไทย ไม่ให้ชนบรรทัดบน */}
            <h1 className="font-display text-4xl sm:text-5xl font-bold leading-[1.25] text-slate-800">
              ห้องเรียน<span className="text-trace-magenta">ฟิสิกส์</span>
              <br />
              ของครูขยัน
            </h1>
            <p className="text-slate-600 max-w-md">คะแนน สื่อการสอน และข้อมูลจากเครื่องวัดจริง รวมไว้ในที่เดียว</p>
            {/* ห้องทดลองเปิดให้ทุกคนเข้าได้ ไม่ต้องล็อกอิน */}
            <Link
              href="/lab"
              className="neon-card inline-flex min-h-12 items-center gap-3 rounded-sm border-2 border-porcelain bg-white px-4 py-2 font-display font-semibold text-slate-800"
              style={{ "--neon": "var(--trace-cyan)" } as React.CSSProperties}
            >
              เข้าห้องทดลองเสมือน
              <span className="font-sans text-sm font-normal text-slate-600">ไม่ต้องล็อกอิน</span>
            </Link>
          </div>
          <PhysicsHero className="w-full max-w-[640px] h-auto -mx-2 max-lg:h-44 lg:max-h-[60vh]" />
        </div>
      </section>

      <section className="flex flex-col items-center justify-center gap-4 px-4 pt-2 pb-10 lg:py-12 lg:bg-slate-50/60 lg:border-l lg:border-slate-200">
        <AuthHashNotice />
        {/* useSearchParams ต้องอยู่ใต้ Suspense ไม่งั้นทั้งหน้าจะกลายเป็น dynamic */}
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
        <PinLoginForm />
        <VisitTotal className="text-center" />
      </section>
    </div>
  );
}
