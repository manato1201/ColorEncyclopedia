import styles from "./PaletteWheelVisualizer.module.css";
import { deriveColorValues } from "@/lib/color-values";
import { formatHsv } from "@/lib/color-format";

export type PaletteVisualItem = { name: string; hex: string };

const C = 50;
const R = 40;

/** 色相(真上=0°・時計回り)と彩度(中心からの距離)の円の上の位置。 */
function position(h: number, s: number): [number, number] {
  const rad = (h * Math.PI) / 180;
  const r = (s / 100) * R;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)];
}

/**
 * 点を描く位置。同じ色相・彩度の色(無彩色の組など)は重なって番号が読めないので、
 * まとまりの中心のまわりに輪にして並べる。moved は本来の位置から動かした点。
 */
function spread(points: [number, number][]) {
  const groups: number[][] = [];
  points.forEach(([x, y], i) => {
    const near = groups.find((g) => Math.hypot(points[g[0]][0] - x, points[g[0]][1] - y) < 6);
    if (near) near.push(i);
    else groups.push([i]);
  });
  const placed = points.map(([x, y]) => ({ x, y, moved: false }));
  for (const group of groups) {
    if (group.length < 2) continue;
    const cx = group.reduce((a, i) => a + points[i][0], 0) / group.length;
    const cy = group.reduce((a, i) => a + points[i][1], 0) / group.length;
    const ring = Math.max(5, (group.length * 4.8) / Math.PI);
    group.forEach((i, k) => {
      const rad = (2 * Math.PI * k) / group.length - Math.PI / 2;
      placed[i] = { x: cx + ring * Math.cos(rad), y: cy + ring * Math.sin(rad), moved: true };
    });
  }
  return placed;
}

/**
 * パレットの色を、色相(角度)・彩度(中心からの距離)の円の上に並べ、明度を棒で見せる。
 * 複数色で見せる用語(グレーディング・光の用語、季節の配色)の可視化。数値はHEXからの単一の変換で出す。
 * 円の地は中立灰で、テーマ色で変えない。
 */
export function PaletteWheelVisualizer({
  items,
}: {
  items: PaletteVisualItem[];
}) {
  const values = items.map((item) => ({
    ...item,
    ...deriveColorValues(item.hex),
  }));
  const meanS = Math.round(
    values.reduce((a, v) => a + v.hsv.s, 0) / values.length,
  );
  const meanV = Math.round(
    values.reduce((a, v) => a + v.hsv.v, 0) / values.length,
  );

  const origins = values.map((v) => position(v.hsv.h, v.hsv.s));
  const dots = spread(origins);

  return (
    <div className={styles.visualizer}>
      <svg
        viewBox="0 0 100 100"
        className={styles.canvas}
        role="img"
        aria-label="パレットの色を色相と彩度で並べた円"
      >
        <circle cx={C} cy={C} r={R + 6} className={styles.stage} />
        {[0.5, 1].map((ratio) => (
          <circle
            key={ratio}
            cx={C}
            cy={C}
            r={R * ratio}
            className={styles.grid}
          />
        ))}
        {[0, 90, 180, 270].map((h) => {
          const [x, y] = position(h, 100);
          return (
            <line key={h} x1={C} y1={C} x2={x} y2={y} className={styles.grid} />
          );
        })}
        <text x={C} y={5} textAnchor="middle" className={`num ${styles.axis}`}>
          H 0°
        </text>
        <text
          x={97}
          y={C + 1.5}
          textAnchor="end"
          className={`num ${styles.axis}`}
        >
          90°
        </text>
        <text x={C} y={98} textAnchor="middle" className={`num ${styles.axis}`}>
          180°
        </text>
        <text
          x={3}
          y={C + 1.5}
          textAnchor="start"
          className={`num ${styles.axis}`}
        >
          270°
        </text>
        {values.map((v, index) => {
          const { x, y, moved } = dots[index];
          return (
            <g key={`${v.name}-${v.hex}`}>
              {moved ? (
                <line x1={origins[index][0]} y1={origins[index][1]} x2={x} y2={y} className={styles.leader} />
              ) : null}
              <circle
                cx={x}
                cy={y}
                r={4.4}
                fill={v.hex}
                className={styles.dot}
              />
              <text
                x={x}
                y={y + 1.2}
                textAnchor="middle"
                className={styles.dotLabel}
              >
                {index + 1}
              </text>
            </g>
          );
        })}
      </svg>

      <ol className={styles.list}>
        {values.map((v, index) => (
          <li key={`${v.name}-${v.hex}`} className={styles.item}>
            <span className={`num ${styles.index}`}>{index + 1}</span>
            <span className={styles.name}>{v.name}</span>
            <span className={`num ${styles.hex}`}>{v.hex}</span>
            <span className={`num ${styles.hsv}`}>{formatHsv(v.hsv)}</span>
            <span className={styles.bar} aria-hidden="true">
              <span
                className={styles.barFill}
                style={{ width: `${v.hsv.v}%` }}
              />
            </span>
          </li>
        ))}
      </ol>

      <p className={styles.summary}>
        彩度の平均 <span className="num">{meanS}%</span>、明度の平均{" "}
        <span className="num">{meanV}%</span>
        (HSV。棒は明度V)。円の中心に近いほど低彩度で、外側ほど鮮やかな色。
        {dots.some((d) => d.moved) ? "同じ位置に重なる色は、引き出し線でずらして並べています。" : ""}
      </p>
    </div>
  );
}
