import type { Metadata, Viewport } from "next";
import { Anuphan, Barlow_Semi_Condensed, Chakra_Petch } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import PressFx from "@/components/PressFx";
import AppSplash from "@/components/AppSplash";
import VisitCounter from "@/components/VisitCounter";

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

// หัวข้อและป้าย: ทรงเหลี่ยมแบบไซเบอร์พังค์ และมีตัวอักษรไทยในตัว
const chakra = Chakra_Petch({
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-chakra",
  display: "swap",
});

const barlow = Barlow_Semi_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KruKhayan Physics",
  description: "เว็บไซต์จัดการเรียนการสอนวิชาฟิสิกส์ - ครูขยัน",
  // ชื่อใต้ไอคอนตอน "เพิ่มลงหน้าจอหลัก" บน iPhone (Android ใช้ short_name ใน manifest)
  appleWebApp: { capable: true, title: "ครูขยัน ฟิสิกส์", statusBarStyle: "black-translucent" },
};

// สีแถบด้านบนของเบราว์เซอร์มือถือ ให้กลืนกับพื้นกรมท่าของเว็บ
export const viewport: Viewport = {
  themeColor: "#0b1330",
};

// ตั้งธีมก่อนหน้าแสดงผล กันหน้ากระพริบจากมืดเป็นสว่าง — ค่าเริ่มต้นคือธีมมืด
// และจำว่าเปิดแอปแล้ว — หน้าเปิดแอปแบบอะตอมแสดงครั้งเดียวต่อการเปิด ไม่ขึ้นซ้ำตอนรีเฟรช
const THEME_SCRIPT = `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}try{if(sessionStorage.getItem("splashed"))document.documentElement.dataset.splashed="1"}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={`h-full antialiased ${anuphan.variable} ${chakra.variable} ${barlow.variable}`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans">
        {/* beforeInteractive = ฝังใน HTML แรกจากเซิร์ฟเวอร์ ทำงานก่อนโค้ดของ Next */}
        <Script id="theme" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <AppSplash />
        <PressFx />
        <VisitCounter />
        {children}
      </body>
    </html>
  );
}
