import { FREE, LEVELS, energy, light, wavelength } from "@/lib/bohr";
import { Float } from "../photoelectric/overlays";

/** แผนภาพระดับพลังงานและแถบสเปกตรัมที่ตามองเห็น (รูป 19.10 และ 19.12) */
export type Jump = { from: number; to: number };

const ink = "oklch(95% 0.01 265)";
const faint = "oklch(72% 0.03 265)";
const cyan = "oklch(84% 0.13 215)";
const W = 320;
const Y: Record<number, number> = { [FREE]: 14, 6: 36, 5: 54, 4: 74, 3: 98, 2: 134, 1: 196 };
const L = 52;
const R = 244;
const nmX = (nm: number) => 10 + ((nm - 390) / (690 - 390)) * (W - 20);
const ev = (n: number) => energy(n).toFixed(2).replace("-", "−");

export function EnergyLevels({ n, jumps, onHide }: { n: number; jumps: Jump[]; onHide: () => void }) {
  const lines = jumps.filter((j) => light(wavelength(j.from, j.to)).visible);
  return (
    <Float title="ระดับพลังงาน" onHide={onHide}>
      <svg viewBox={`0 0 ${W} 266`} className="w-full" role="img" aria-label={n === FREE ? "อิเล็กตรอนหลุดออกจากอะตอมแล้ว" : `อิเล็กตรอนอยู่ที่ระดับ n เท่ากับ ${n} พลังงาน ${energy(n).toFixed(2)} อิเล็กตรอนโวลต์`}>
        <line x1={L} x2={R} y1={Y[FREE]} y2={Y[FREE]} stroke={faint} strokeDasharray="5 4" />
        <text x={L - 6} y={Y[FREE] + 5} textAnchor="end" fontSize="13" fill={faint}>
          หลุด
        </text>
        <text x={R + 6} y={Y[FREE] + 5} fontSize="13" fill={faint} className="font-num">
          0 eV
        </text>
        {LEVELS.map((m) => (
          <g key={m} fontWeight={m === n ? 700 : 400} fill={m === n ? cyan : ink}>
            <line x1={L} x2={R} y1={Y[m]} y2={Y[m]} stroke={m === n ? cyan : faint} strokeWidth={m === n ? 2.5 : 1.5} />
            <text x={L - 6} y={Y[m] + 5} textAnchor="end" fontSize="13" className="font-num">
              n = {m}
            </text>
            <text x={R + 6} y={Y[m] + 5} fontSize="13" className="font-num">
              {ev(m)}
            </text>
          </g>
        ))}
        {jumps.slice(-9).map((j, i) => {
          const x = L + 14 + i * 19;
          const c = light(wavelength(j.from, j.to)).color;
          return (
            <g key={`${j.from}-${j.to}`}>
              <line x1={x} x2={x} y1={Y[j.from]} y2={Y[j.to] - 6} stroke={c} strokeWidth="2" />
              <path d={`M${x - 4} ${Y[j.to] - 8}h8l-4 7z`} fill={c} />
            </g>
          );
        })}
        <circle cx={R - 8} cy={Y[n]} r="5" fill={cyan} />
        <rect x="10" y="212" width={W - 20} height="26" fill="oklch(8% 0.01 265)" stroke={faint} strokeWidth="0.5" />
        {lines.map((j) => {
          const nm = wavelength(j.from, j.to);
          return <rect key={j.from} x={nmX(nm) - 1.5} y="212" width="3" height="26" fill={light(nm).color} />;
        })}
        {[400, 500, 600].map((nm) => (
          <text key={nm} x={nmX(nm)} y="254" textAnchor="middle" fontSize="12" fill={faint} className="font-num">
            {nm}
          </text>
        ))}
        <text x={W - 10} y="254" textAnchor="end" fontSize="12" fill={faint}>
          nm
        </text>
      </svg>
      <p className="text-xs text-[oklch(82%_0.03_265)]">พลังงานเป็น eV ระยะห่างในภาพไม่ตามสัดส่วน แถบล่างคือแสงที่ตามองเห็น</p>
    </Float>
  );
}
