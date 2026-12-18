// サイトのマーク(暗い角丸タイルに、6 つの色相の弧でできた色相環と、中心の点)。icon.svg と同じ図形を、ImageResponse(apple-icon・PWA・OGP)でも使う。
// 図形を変えるときは icon.svg も同じにする(DESIGN.md「アイコン」)。環の色は色見本なので、テーマ色では置き換えない。

export const MARK_COLORS = { tile: "#1d1d1d", ink: "#e5e4e0" } as const;

/** 色相環の 6 つの弧。開始の角度(度)と色。 */
const RING = [
  { rot: -90, color: "#cf4b3a" },
  { rot: -30, color: "#d9a441" },
  { rot: 30, color: "#5d9c59" },
  { rot: 90, color: "#3f9aa5" },
  { rot: 150, color: "#4a6fc5" },
  { rot: 210, color: "#9a5fb8" },
] as const;

/**
 * 32x32 の格子で描いたマーク。`rx` はタイルの角丸。
 * `inset` は、全面を塗るアイコン(iOS・maskable)で、マークを内側へ縮める割合(0〜0.3)。
 */
export function MarkSvg({
  size,
  rx = 7,
  inset = 0,
  colors = MARK_COLORS,
}: {
  size: number;
  rx?: number;
  inset?: number;
  colors?: { tile: string; ink: string };
}) {
  const s = 1 - inset * 2;
  const t = 16 * (1 - s);
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <rect width="32" height="32" rx={rx} fill={colors.tile} />
      <g transform={`translate(${t} ${t}) scale(${s})`}>
        <g fill="none" strokeWidth="3.6">
          {RING.map((a) => (
            <circle key={a.rot} cx="16" cy="16" r="8.6" stroke={a.color} strokeDasharray="7.8 46.2" transform={`rotate(${a.rot} 16 16)`} />
          ))}
        </g>
        <circle cx="16" cy="16" r="2.3" fill={colors.ink} />
      </g>
    </svg>
  );
}
