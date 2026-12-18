import { MARK_COLORS } from "@/lib/mark";
import styles from "./BrandMark.module.css";

/** 色相環の 6 つの弧。開始の角度(度)と色(src/lib/mark.tsx と同じ)。 */
const RING = [
  { rot: -90, color: "#cf4b3a" },
  { rot: -30, color: "#d9a441" },
  { rot: 30, color: "#5d9c59" },
  { rot: 90, color: "#3f9aa5" },
  { rot: 150, color: "#4a6fc5" },
  { rot: 210, color: "#9a5fb8" },
] as const;

/**
 * ヘッダーのブランドの頭に置くマーク。ページを開いたときに、色相環が 1 回だけ回って元の位置で止まる
 * (動きを減らす設定では止まる)。色は色見本なのでテーマ色にしない。
 */
export function BrandMark() {
  return (
    <svg className={styles.mark} width="22" height="22" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="7" fill={MARK_COLORS.tile} />
      <g className={styles.ring} fill="none" strokeWidth="3.6">
        {RING.map((a) => (
          <circle key={a.rot} cx="16" cy="16" r="8.6" stroke={a.color} strokeDasharray="7.8 46.2" transform={`rotate(${a.rot} 16 16)`} />
        ))}
      </g>
      <circle cx="16" cy="16" r="2.3" fill={MARK_COLORS.ink} />
    </svg>
  );
}
