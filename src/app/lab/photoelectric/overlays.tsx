import { LINES, V_LIMIT, current, photonEnergy, type Curve } from "@/lib/photoelectric";

/** แผงข้อมูลที่ลอยบนภาพของแลปโฟโตอิเล็กทริก — กราฟ I–V และแท่งพลังงานของโฟตอน */

const ink = "oklch(95% 0.01 265)";
const faint = "oklch(72% 0.03 265)";
const rule = "oklch(100% 0 0 / 0.16)";

export function Float({ title, onHide, children }: { title: string; onHide?: () => void; children: React.ReactNode }) {
  return (
    <section
      aria-label={title}
      className="rounded-sm bg-[oklch(16%_0.03_265_/_0.86)] p-2 text-[oklch(95%_0.01_265)]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold">{title}</h2>
        {onHide && (
          <button type="button" onClick={onHide} className="-my-1.5 min-h-9 px-1 text-xs font-semibold text-[oklch(80%_0.03_265)] hover:text-[oklch(97%_0.01_265)]">
            ซ่อน
          </button>
        )}
      </div>
      {/* จอเล็ก: ภาพซ้าย ข้อความขวา เพื่อเหลือที่ให้หลอดทดลอง · ตัวอักษรในภาพใหญ่ขึ้นชดเชยภาพที่ย่อ */}
      <div className="flex items-start gap-3 max-sm:[&>svg]:w-[52%] max-sm:[&>svg]:shrink-0 max-sm:[&_svg_text]:text-[19px] sm:block">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------- กราฟกระแสกับความต่างศักย์
const DASH = [undefined, "7 4", "2 4", "10 3 2 3"];
const B = { w: 320, h: 214, l: 26, r: 8, t: 22, b: 42, iMax: 9 };
const X = (v: number) => B.l + ((v + V_LIMIT) / (2 * V_LIMIT)) * (B.w - B.l - B.r);
const Y = (i: number) => B.h - B.b - (i / B.iMax) * (B.h - B.b - B.t);

/** แสงสีเข้มมองบนพื้นมืดไม่เห็น จึงผสมขาว */
const curveColor = (line: number) => `color-mix(in oklch, ${LINES[line].color} 70%, white)`;
const curveName = (c: Curve) => `${LINES[c.line].nm} nm · ${c.intensity * 100}% · โลหะ ${c.metal}`;

export function CurrentGraph({ curves, volts, amps, live, onHide, onClear }: { curves: Curve[]; volts: number; amps: number; live: boolean; onHide: () => void; onClear: () => void }) {
  return (
    <Float title="กระแสกับความต่างศักย์" onHide={onHide}>
      <svg viewBox={`0 0 ${B.w} ${B.h}`} className="w-full" role="img" aria-label={`กราฟกระแสกับความต่างศักย์ มี ${curves.length} เส้น`}>
        {[2, 4, 6, 8].map((i) => (
          <g key={i}>
            <line x1={B.l} x2={B.w - B.r} y1={Y(i)} y2={Y(i)} stroke={rule} />
            <text x={B.l - 5} y={Y(i) + 4} textAnchor="end" fontSize="12" fill={faint} className="font-num">
              {i}
            </text>
          </g>
        ))}
        {[-2, -1, 0, 1, 2].map((v) => (
          <text key={v} x={X(v)} y={Y(0) + 18} textAnchor="middle" fontSize="12" fill={faint} className="font-num">
            {v < 0 ? `−${-v}` : v}
          </text>
        ))}
        <line x1={B.l} x2={B.w - B.r} y1={Y(0)} y2={Y(0)} stroke={faint} />
        <line x1={X(0)} x2={X(0)} y1={B.t} y2={Y(0)} stroke={faint} />
        <text x={B.l} y={15} fontSize="12" fill={faint}>
          I (µA)
        </text>
        <text x={B.w - B.r} y={B.h - 3} textAnchor="end" fontSize="12" fill={faint}>
          V (V)
        </text>
        {curves.map((c, n) => {
          const last = n === curves.length - 1;
          const steps = Math.max(1, Math.round((c.hi - c.lo) / 0.02));
          const d = Array.from({ length: steps + 1 }, (_, k) => {
            const v = c.lo + ((c.hi - c.lo) * k) / steps;
            return `${X(v).toFixed(1)},${Y(current(LINES[c.line].nm, c.metal, c.intensity, v)).toFixed(1)}`;
          }).join(" ");
          return <polyline key={curveName(c)} points={d} fill="none" stroke={curveColor(c.line)} strokeWidth={last ? 3 : 2} strokeDasharray={DASH[curves.length - 1 - n]} strokeLinejoin="round" />;
        })}
        {live && <circle cx={X(volts)} cy={Y(amps)} r="4.5" fill={ink} />}
      </svg>
      {curves.length === 0 ? (
        <p className="text-xs text-[oklch(82%_0.03_265)]">เปิดหลอดไอปรอทแล้วหมุนความต่างศักย์ กราฟจะวาดตาม</p>
      ) : (
        <div>
          <ul className="space-y-0.5 text-xs">
            {[...curves].reverse().map((c, i) => (
              <li key={curveName(c)} className="flex items-center gap-1.5">
                <svg width="26" height="6" aria-hidden className="shrink-0">
                  <line x1="0" x2="26" y1="3" y2="3" stroke={curveColor(c.line)} strokeWidth={i === 0 ? 3 : 2} strokeDasharray={DASH[i]} />
                </svg>
                <span className="font-num">{curveName(c)}</span>
              </li>
            ))}
          </ul>
          {curves.length > 1 && (
            <button type="button" onClick={onClear} className="min-h-9 text-xs font-semibold text-[oklch(80%_0.03_265)] underline underline-offset-2 hover:text-[oklch(97%_0.01_265)]">
              ล้างเส้นเก่า
            </button>
          )}
        </div>
      )}
    </Float>
  );
}

// ---------------------------------------------------------------- แท่งพลังงานของโฟตอนหนึ่งตัว
const E = { w: 320, h: 196, base: 168, top: 14, max: 4.2, bar: 62 };
const H = (ev: number) => (ev / E.max) * (E.base - E.top);
const W_COLOR = "oklch(70% 0.03 265)";
const K_COLOR = "oklch(80% 0.13 220)";

export function EnergyBars({ line, metal, w, fired, freed }: { line: number; metal: string; w: number; fired: number; freed: number }) {
  const hf = photonEnergy(LINES[line].nm);
  const k = hf - w;
  const out = k > 0;
  const x1 = 34;
  const x2 = 176;
  const label = (x: number, y: number, t: string, fill = ink) => (
    <text x={x} y={y} fontSize="14" fill={fill} className="font-num" fontWeight="600">
      {t}
    </text>
  );
  return (
    <Float title="พลังงานของโฟตอนหนึ่งตัว">
      <svg
        viewBox={`0 0 ${E.w} ${E.h}`}
        className="w-full"
        role="img"
        aria-label={`โฟตอนมีพลังงาน ${hf.toFixed(2)} อิเล็กตรอนโวลต์ ฟังก์ชันงานของ${metal} ${w.toFixed(1)} อิเล็กตรอนโวลต์ ${out ? `เหลือเป็นพลังงานจลน์สูงสุด ${k.toFixed(2)}` : `ขาดอีก ${(-k).toFixed(2)}`} อิเล็กตรอนโวลต์`}
      >
        <line x1="14" x2={E.w - 8} y1={E.base} y2={E.base} stroke={faint} />
        <rect x={x1} y={E.base - H(hf)} width={E.bar} height={H(hf)} fill={curveColor(line)} />
        {label(x1 + E.bar + 6, E.base - H(hf) / 2 + 5, hf.toFixed(2))}
        <text x={x1 + E.bar / 2} y={E.h - 6} textAnchor="middle" fontSize="13" fill={ink}>
          โฟตอน hf
        </text>
        <rect x={x2} y={E.base - H(Math.min(w, hf))} width={E.bar} height={H(Math.min(w, hf))} fill={W_COLOR} />
        {out ? (
          <>
            <rect x={x2} y={E.base - H(hf)} width={E.bar} height={H(k)} fill={K_COLOR} />
            {/* ส่วนพลังงานจลน์อาจเตี้ยมาก จึงวางตัวเลขเหนือขอบบน */}
            {label(x2 + E.bar + 6, E.base - H(w + k / 2) + 1, `Ek ${k.toFixed(2)}`, K_COLOR)}
          </>
        ) : (
          <rect x={x2 + 1} y={E.base - H(w)} width={E.bar - 2} height={H(-k)} fill="none" stroke={ink} strokeDasharray="4 3" strokeWidth="1.5" />
        )}
        {label(x2 + E.bar + 6, E.base - H(w) / 2 + 12, `W ${w.toFixed(1)}`)}
        <line x1="14" x2={x2 + E.bar + 10} y1={E.base - H(w)} y2={E.base - H(w)} stroke={ink} strokeDasharray="5 4" strokeWidth="1" />
        <text x={x2 + E.bar / 2} y={E.h - 6} textAnchor="middle" fontSize="13" fill={ink}>
          ใช้ไปเป็น
        </text>
        <text x={E.w - 6} y={E.h - 6} textAnchor="end" fontSize="12" fill={faint}>
          หน่วย eV
        </text>
      </svg>
      <div className="space-y-1">
        <p className={`text-xs font-semibold sm:text-sm ${out ? "text-[oklch(85%_0.13_220)]" : "text-[oklch(85%_0.14_80)]"}`}>
          {out
            ? `พลังงานพอ เหลือเป็นพลังงานจลน์สูงสุด ${k.toFixed(2)} eV`
            : `พลังงานไม่พอ ขาดอีก ${(-k).toFixed(2)} eV อิเล็กตรอนไม่หลุดแม้ยิงหลายตัว`}
        </p>
        <p role="status" className="font-num tnum text-xs sm:text-sm">
          โฟตอนชนแล้ว {fired} ตัว · อิเล็กตรอนหลุด {freed} ตัว
        </p>
      </div>
    </Float>
  );
}
