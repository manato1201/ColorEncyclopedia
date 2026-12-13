import styles from "./ColorPatternVisualizer.module.css";
import { COLOR_PATTERN_SCENES, type ColorPatternKind } from "@/lib/color-pattern-scenes";

/**
 * 模様の構造(縞・線・輪郭・注視点)そのもので見え方を確かめる可視化。
 * タイル型(ColorEffectVisualizer)では逆向きの対比になってしまう錯視のために作った。
 * 描画はSVGの決定的な図形だけで、色は自作の見本。
 */
export function ColorPatternVisualizer({ id }: { id: string }) {
  const scenes = COLOR_PATTERN_SCENES[id] ?? [];
  if (scenes.length === 0) return null;
  return (
    <div className={styles.visualizer}>
      {scenes.map((scene) => (
        <figure key={scene.kind} className={styles.figure}>
          <PatternSvg kind={scene.kind} />
          <figcaption className={styles.description}>{scene.description}</figcaption>
        </figure>
      ))}
      <p className={styles.note}>
        見本の色は自作で、見え方には個人差と表示条件による差があります。画面上の色は環境により異なります。
      </p>
    </div>
  );
}

function PatternSvg({ kind }: { kind: ColorPatternKind }) {
  switch (kind) {
    case "white-stripes":
      return <WhiteStripes />;
    case "munker-stripes":
      return <MunkerStripes />;
    case "mach-bands":
      return <MachBands />;
    case "neon-spreading":
      return <NeonSpreading />;
    case "watercolor":
      return <Watercolor />;
    case "troxler":
      return <Troxler />;
    case "bezold-lines":
      return <BezoldLines />;
  }
}

/** 黒白の横縞に、同じ灰色の短冊を黒縞の列と白縞の列へ埋め込む(置き換える)。 */
function WhiteStripes() {
  const rows = 10;
  const h = 200 / rows;
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="黒と白の縞に埋め込まれた同じ灰色の短冊" className={styles.svg}>
      {Array.from({ length: rows }, (_, i) => (
        <rect key={i} x={0} y={i * h} width={400} height={h} fill={i % 2 === 0 ? "#111111" : "#EEEEEE"} />
      ))}
      {/* 左: 黒縞(偶数行)の一部を置き換えた灰色。上下は白縞に挟まれる */}
      {[2, 4, 6].map((row) => (
        <rect key={row} x={60} y={row * h} width={110} height={h} fill="#808080" />
      ))}
      {/* 右: 白縞(奇数行)の一部を置き換えた同じ灰色。上下は黒縞に挟まれる */}
      {[3, 5, 7].map((row) => (
        <rect key={row} x={230} y={row * h} width={110} height={h} fill="#808080" />
      ))}
    </svg>
  );
}

/** 青・黄が交互に並ぶ横縞に、同じ灰色の短冊を青縞の列と黄縞の列へ埋め込む。 */
function MunkerStripes() {
  const rows = 12;
  const h = 16;
  const y0 = (200 - rows * h) / 2;
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="青と黄の縞に埋め込まれた同じ灰色の短冊" className={styles.svg}>
      <rect x={0} y={0} width={400} height={200} fill="#FFFFFF" />
      {Array.from({ length: rows }, (_, i) => (
        <rect key={i} x={0} y={y0 + i * h} width={400} height={h} fill={i % 2 === 0 ? "#2B5FAE" : "#E8C43A"} />
      ))}
      {/* 左: 青縞(偶数行)の一部を置き換えた灰色。上下は黄縞に挟まれる */}
      {[2, 4, 6, 8].map((row) => (
        <rect key={row} x={60} y={y0 + row * h} width={110} height={h} fill="#9A9A9A" />
      ))}
      {/* 右: 黄縞(奇数行)の一部を置き換えた同じ灰色。上下は青縞に挟まれる */}
      {[3, 5, 7, 9].map((row) => (
        <rect key={row} x={230} y={y0 + row * h} width={110} height={h} fill="#9A9A9A" />
      ))}
    </svg>
  );
}

/** 明るさの階段を隙間なく並べる(境目の帯は描かれていない)。 */
function MachBands() {
  const steps = ["#2E2E2E", "#4A4A4A", "#666666", "#828282", "#9E9E9E", "#BABABA", "#D6D6D6", "#F0F0F0"];
  const w = 400 / steps.length;
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="明るさが階段状に変わる面" className={styles.svg}>
      {steps.map((fill, i) => (
        <rect key={fill} x={i * w} y={0} width={w} height={200} fill={fill} />
      ))}
    </svg>
  );
}

/** 黒い放射線(エーレンシュタイン図形)の内側を、同じ太さの赤い線分に置き換える。 */
function NeonSpreading() {
  const cx = 200;
  const cy = 100;
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    return {
      // 赤は中心から境目(r=38)まで、黒は境目から外側まで。同幅で一直線につながる
      red: { x1: cx, y1: cy, x2: cx + 38 * ux, y2: cy + 38 * uy },
      black: { x1: cx + 38 * ux, y1: cy + 38 * uy, x2: cx + 92 * ux, y2: cy + 92 * uy },
    };
  });
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="黒い放射線の内側を赤い線分に置き換えた図" className={styles.svg}>
      <rect x={0} y={0} width={400} height={200} fill="#FFFFFF" />
      {arms.map((arm, i) => (
        <line key={`black-${i}`} {...arm.black} stroke="#111111" strokeWidth={7} />
      ))}
      {arms.map((arm, i) => (
        <line key={`red-${i}`} {...arm.red} stroke="#D62A1F" strokeWidth={7} />
      ))}
    </svg>
  );
}

/** 波打つ二重輪郭(外:暗い紫、内:明るい橙)。内側は白のまま。 */
function Watercolor() {
  const wavy = (rx: number, ry: number, phase: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const wobble = 1 + 0.06 * Math.sin(5 * a + phase);
      pts.push(`${(200 + rx * wobble * Math.cos(a)).toFixed(1)},${(100 + ry * wobble * Math.sin(a)).toFixed(1)}`);
    }
    return pts.join(" ");
  };
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="暗い紫と明るい橙の二重輪郭に囲まれた白い面" className={styles.svg}>
      <rect x={0} y={0} width={400} height={200} fill="#FFFFFF" />
      <polygon points={wavy(150, 78, 0)} fill="#FFFFFF" stroke="#4B2E6B" strokeWidth={7} />
      <polygon points={wavy(143, 71, 0)} fill="#FFFFFF" stroke="#E8872B" strokeWidth={6} />
    </svg>
  );
}

/** 灰色の地に、輪郭のぼやけた淡い色面と中央の注視点。 */
function Troxler() {
  const blobs: [number, number, string][] = [
    [75, 52, "#D98A8A"],
    [325, 52, "#8AB4D9"],
    [75, 148, "#9AD98A"],
    [325, 148, "#D9C98A"],
    [200, 34, "#C48AD9"],
    [200, 166, "#8AD9C9"],
  ];
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="灰色の地の淡い色面と中央の注視点" className={styles.svg}>
      <defs>
        {blobs.map(([, , fill], i) => (
          <radialGradient key={i} id={`troxler-blob-${i}`}>
            <stop offset="0%" stopColor={fill} stopOpacity={0.55} />
            <stop offset="70%" stopColor={fill} stopOpacity={0.35} />
            <stop offset="100%" stopColor={fill} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      <rect x={0} y={0} width={400} height={200} fill="#B8B8B8" />
      {blobs.map(([x, y], i) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={30} fill={`url(#troxler-blob-${i})`} />
      ))}
      <path d="M192 100 H208 M200 92 V108" stroke="#222222" strokeWidth={3} />
    </svg>
  );
}

/** 同じ灰色の地に細い赤線・青線を入れた2面。 */
function BezoldLines() {
  const panel = (x0: number, line: string) => (
    <g key={x0}>
      <rect x={x0} y={0} width={190} height={200} fill="#808080" />
      {Array.from({ length: 22 }, (_, i) => (
        <rect key={i} x={x0} y={4 + i * 9} width={190} height={2} fill={line} />
      ))}
    </g>
  );
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label="灰色の地に入った細い赤線と青線" className={styles.svg}>
      <rect x={0} y={0} width={400} height={200} fill="#FFFFFF" />
      {panel(5, "#C0392B")}
      {panel(205, "#2B5FAE")}
    </svg>
  );
}
