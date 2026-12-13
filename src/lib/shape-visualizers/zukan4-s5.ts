import type { ShapeElement, ShapeFrame } from "./base.ts";
import {
  circle,
  dot,
  f1,
  fitTransform,
  frame,
  label,
  line,
  path,
  poly,
  rect,
  seededRandom,
  type Pt,
} from "./helpers.ts";

/**
 * zukan4 S5: 図形・フラクタル/位相/錯視 20件の作図ジェネレータ。
 * 図はすべて定義式・作図手順・パラメータ表示から計算する。
 * 乱数を使うもの(シダ・カオスゲーム・トゥルシェ)は決定的な疑似乱数で再現可能にする。
 */

/** 数学の角度(反時計回り、y上向き)で円弧の点列を作る。画面座標に変換済み。 */
function arcMath(cx: number, cy: number, r: number, a0: number, a1: number, steps = 40): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / steps;
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)] as Pt;
  });
}

/** 画面の角度(y下向き)で円弧の点列を作る。 */
function arcScreen(cx: number, cy: number, r: number, a0: number, a1: number, steps = 24): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / steps;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
}

/** 中心c・半径rで、点pから点qへの短い方の円弧(ルーロー型の弧)。 */
function arcBetween(c: Pt, p: Pt, q: Pt, r: number, steps = 36): Pt[] {
  const a0 = Math.atan2(-(p[1] - c[1]), p[0] - c[0]);
  let d = Math.atan2(-(q[1] - c[1]), q[0] - c[0]) - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return arcMath(c[0], c[1], r, a0, a0 + d, steps);
}

const centroid = (pts: Pt[]): Pt => [
  pts.reduce((s, p) => s + p[0], 0) / pts.length,
  pts.reduce((s, p) => s + p[1], 0) / pts.length,
];

/* ------------------------------------------------------------------ */
/* ジュリア集合: c=-0.123+0.745i(ドゥアディのウサギ)を固定し、z0を変える */
/* ------------------------------------------------------------------ */
export function juliaSetSteps(): ShapeFrame[] {
  const c: [number, number] = [-0.123, 0.745];
  const N = 44;
  const lo = -1.6;
  const hi = 1.6;
  const cell = 84 / N;
  const make = (iter: number): ShapeFrame => {
    const els: ShapeElement[] = [];
    let inside = 0;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        let zr = lo + ((i + 0.5) / N) * (hi - lo);
        let zi = hi - ((j + 0.5) / N) * (hi - lo);
        let escaped = false;
        for (let k = 0; k < iter; k++) {
          const nr = zr * zr - zi * zi + c[0];
          zi = 2 * zr * zi + c[1];
          zr = nr;
          if (zr * zr + zi * zi > 4) {
            escaped = true;
            break;
          }
        }
        if (!escaped) {
          inside++;
          els.push(rect(8 + i * cell, 8 + j * cell, cell, cell, "final"));
        }
      }
    }
    return frame(
      els,
      `c=-0.123+0.745i を固定し、各マスの中心を z0 として z→z²+c を ${iter} 回繰り返しても |z|≤2 のマス(${inside}マス)。回数を増やすほど境界が細かく切り出される`,
    );
  };
  return [2, 3, 5, 10, 40].map(make);
}

/* ------------------------------------------------------------------ */
/* バーンズリーのシダ: 4つのアフィン変換を確率で選ぶIFS                */
/* ------------------------------------------------------------------ */
export function barnsleyFernSteps(): ShapeFrame[] {
  const rnd = seededRandom(20261213);
  const pts: Pt[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < 1000; i++) {
    const r = rnd();
    let nx: number;
    let ny: number;
    if (r < 0.01) {
      nx = 0;
      ny = 0.16 * y;
    } else if (r < 0.86) {
      nx = 0.85 * x + 0.04 * y;
      ny = -0.04 * x + 0.85 * y + 1.6;
    } else if (r < 0.93) {
      nx = 0.2 * x - 0.26 * y;
      ny = 0.23 * x + 0.22 * y + 1.6;
    } else {
      nx = -0.15 * x + 0.28 * y;
      ny = 0.26 * x + 0.24 * y + 0.44;
    }
    x = nx;
    y = ny;
    // x∈[-2.3,2.8]、y∈[0,10] を画面に写す(等倍)
    pts.push([50 + (x - 0.24) * 8.4, 92 - y * 8.4]);
  }
  const counts = [120, 350, 700, 1000];
  return counts.map((n, idx) =>
    frame(
      pts.slice(0, n).map((p) => rect(p[0] - 0.5, p[1] - 0.5, 1, 1, "final")),
      idx === 0
        ? `${n}点。4つのアフィン変換を確率1%・85%・7%・7%でランダムに選んで点を移す(疑似乱数で再現可能)`
        : `${n}点。85%の変換が全体を少し縮めて上へずらすため、小葉が積み重なったシダの形が浮かび上がる`,
    ),
  );
}

/* ------------------------------------------------------------------ */
/* カオスゲーム: 頂点をランダムに選び、中点へ跳ぶ                       */
/* ------------------------------------------------------------------ */
export function chaosGameSteps(): ShapeFrame[] {
  const V: Pt[] = [
    [50, 10],
    [90, 82],
    [10, 82],
  ];
  const rnd = seededRandom(777);
  const jumps: { from: Pt; vertex: Pt; to: Pt }[] = [];
  let p: Pt = centroid(V);
  const pts: Pt[] = [];
  for (let i = 0; i < 800; i++) {
    const v = V[Math.floor(rnd() * 3)];
    const to: Pt = [(p[0] + v[0]) / 2, (p[1] + v[1]) / 2];
    jumps.push({ from: p, vertex: v, to });
    pts.push(to);
    p = to;
  }
  const tri = V.map((v, i) => line(v, V[(i + 1) % 3], "guide"));
  const pointEls = (n: number): ShapeElement[] =>
    pts.slice(0, n).map((q) => rect(q[0] - 0.45, q[1] - 0.45, 0.9, 0.9, "final"));
  const firstJumps: ShapeElement[] = [...tri, dot(centroid(V), "active", 1.8)];
  for (const j of jumps.slice(0, 6)) {
    firstJumps.push(line(j.from, j.vertex, "guide", true), dot(j.to, "active", 1.6));
  }
  return [
    frame([...tri, dot(centroid(V), "active", 1.8), label(54, 52, "出発点")], "三角形の頂点を3つ置き、内部の点を出発点にする"),
    frame(firstJumps, "頂点をランダムに1つ選び、現在地とその頂点の中点へ跳んで点を打つ。これを繰り返す"),
    frame([...tri, ...pointEls(60)], "60点。点は中央の逆向き三角形には決して入らない"),
    frame([...tri, ...pointEls(250)], "250点。シェルピンスキーの三角形の穴が浮かび上がる"),
    frame([...tri, ...pointEls(800)], "800点。ランダムな跳躍だけから、自己相似なフラクタル(次元 log3/log2≈1.585)が現れる"),
  ];
}

/* ------------------------------------------------------------------ */
/* Lシステム: 植物の書き換え規則とタートル描画                          */
/* ------------------------------------------------------------------ */
export function lSystemSteps(): ShapeFrame[] {
  const rules: Record<string, string> = { X: "F+[[X]-X]-F[-FX]+X", F: "FF" };
  const angle = 25;
  const turtle = (s: string): Pt[][] => {
    const strokes: Pt[][] = [];
    let pos: Pt = [0, 0];
    let heading = -90; // 上向き(画面座標)
    let current: Pt[] = [pos];
    const stack: { pos: Pt; heading: number; current: Pt[] }[] = [];
    for (const ch of s) {
      if (ch === "F") {
        const rad = (heading * Math.PI) / 180;
        pos = [pos[0] + Math.cos(rad), pos[1] + Math.sin(rad)];
        current.push(pos);
      } else if (ch === "+") {
        heading -= angle;
      } else if (ch === "-") {
        heading += angle;
      } else if (ch === "[") {
        stack.push({ pos, heading, current });
        current = [pos];
      } else if (ch === "]") {
        strokes.push(current);
        const saved = stack.pop()!;
        pos = saved.pos;
        heading = saved.heading;
        current = saved.current;
      }
    }
    strokes.push(current);
    return strokes.filter((st) => st.length > 1);
  };
  const frames: ShapeFrame[] = [];
  let s = "X";
  for (let gen = 1; gen <= 5; gen++) {
    s = [...s].map((ch) => rules[ch] ?? ch).join("");
    const strokes = turtle(s);
    const tf = fitTransform(strokes.flat(), 8);
    const fCount = (s.match(/F/g) ?? []).length;
    frames.push(
      frame(
        strokes.map((st) => path(st.map(tf), "final")),
        `${gen}世代: 文字列の長さ${s.length}、線分Fは${fCount}本。X→F+[[X]-X]-F[-FX]+X、F→FF と書き換え、+と-で${angle}°曲がり、[ ]で枝分かれを保存・復帰する(全体が収まるよう縮小)`,
      ),
    );
  }
  return frames;
}

/* ------------------------------------------------------------------ */
/* トゥルシェタイル: 四分円2つのタイルの回転で模様を作る               */
/* ------------------------------------------------------------------ */
export function truchetTilesSteps(): ShapeFrame[] {
  const tileArcs = (x: number, y: number, size: number, orient: 0 | 1): ShapeElement[] => {
    const r = size / 2;
    if (orient === 0) {
      return [
        path(arcScreen(x, y, r, 0, Math.PI / 2), "final"),
        path(arcScreen(x + size, y + size, r, Math.PI, (3 * Math.PI) / 2), "final"),
      ];
    }
    return [
      path(arcScreen(x + size, y, r, Math.PI / 2, Math.PI), "final"),
      path(arcScreen(x, y + size, r, (3 * Math.PI) / 2, 2 * Math.PI), "final"),
    ];
  };
  const grid = (n: number, seed: number): ShapeElement[] => {
    const rnd = seededRandom(seed);
    const size = 80 / n;
    const els: ShapeElement[] = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x = 10 + i * size;
        const y = 10 + j * size;
        els.push(rect(x, y, size, size, "guide"));
        els.push(...tileArcs(x, y, size, rnd() < 0.5 ? 0 : 1));
      }
    }
    return els;
  };
  return [
    frame(
      [rect(30, 30, 40, 40, "guide"), ...tileArcs(30, 30, 40, 0)],
      "タイル1枚。対角の隅を中心とする四分円2つが、辺の中点どうしを結ぶ",
    ),
    frame(
      [rect(30, 30, 40, 40, "guide"), ...tileArcs(30, 30, 40, 1)],
      "90°回転させると、結ばれる辺の中点の組が入れ替わる。向きはこの2通りだけ",
    ),
    frame(grid(4, 11), "4×4に並べ、各タイルの向きをランダムに選ぶ。弧は隣のタイルへ途切れずにつながる"),
    frame(grid(8, 42), "8×8。迷路のような曲線の網が現れる"),
    frame(grid(8, 1234), "同じタイルでも向きの選び方で模様は変わる。8×8では2^64通りの配置がある"),
  ];
}

/* ------------------------------------------------------------------ */
/* タングラム: 正方形を7片に分ける(辺4の正方形、面積16)               */
/* ------------------------------------------------------------------ */
export function tangramSteps(): ShapeFrame[] {
  const S = 19;
  const O = 12;
  const T = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [O + x * S, O + y * S] as Pt);
  const pieces: { name: string; area: number; pts: Pt[]; state: "final" | "active" | "guide" }[] = [
    { name: "大三角形", area: 4, pts: [[0, 0], [4, 0], [2, 2]], state: "final" },
    { name: "大三角形", area: 4, pts: [[0, 0], [2, 2], [0, 4]], state: "final" },
    { name: "中三角形", area: 2, pts: [[4, 2], [4, 4], [2, 4]], state: "active" },
    { name: "正方形", area: 2, pts: [[2, 2], [3, 3], [2, 4], [1, 3]], state: "active" },
    { name: "小三角形", area: 1, pts: [[0, 4], [2, 4], [1, 3]], state: "guide" },
    { name: "小三角形", area: 1, pts: [[2, 2], [3, 1], [3, 3]], state: "guide" },
    { name: "平行四辺形", area: 2, pts: [[3, 1], [4, 0], [4, 2], [3, 3]], state: "guide" },
  ];
  const outline = rect(O, O, 4 * S, 4 * S, "guide");
  const draw = (n: number): ShapeElement[] => pieces.slice(0, n).map((p) => poly(T(p.pts), p.state));
  const areaLabels: ShapeElement[] = pieces.map((p) => {
    const c = centroid(T(p.pts));
    return label(c[0] - 2, c[1] + 1.5, String(p.area));
  });
  return [
    frame([outline], "辺の長さ4、面積16の正方形から始める"),
    frame([outline, ...draw(2)], "大三角形2枚(面積4ずつ)。全体の半分を占める"),
    frame([outline, ...draw(4)], "中三角形と正方形の片(面積2ずつ)を加える"),
    frame([outline, ...draw(7)], "小三角形2枚(面積1ずつ)と平行四辺形(面積2)で7片が揃う"),
    frame(
      [...draw(7), ...areaLabels],
      "各片の面積。4+4+2+2+1+1+2=16。平行四辺形だけは裏返す必要がある場合がある(鏡像と重ならない)",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* ペントミノ(12種)とテトロミノ(5種)                                   */
/* ------------------------------------------------------------------ */
type Cells = [number, number][];
const PENTOMINOES: Record<string, Cells> = {
  F: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
  I: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  L: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]],
  P: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
  N: [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3]],
  T: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]],
  U: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  V: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  W: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]],
  X: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  Y: [[1, 0], [0, 1], [1, 1], [1, 2], [1, 3]],
  Z: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]],
};

function drawCells(cells: Cells, cx: number, cy: number, size: number, state: "final" | "active" | "guide"): ShapeElement[] {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const w = (Math.max(...xs) - Math.min(...xs) + 1) * size;
  const h = (Math.max(...ys) - Math.min(...ys) + 1) * size;
  return cells.map(([x, y]) =>
    rect(cx - w / 2 + (x - Math.min(...xs)) * size, cy - h / 2 + (y - Math.min(...ys)) * size, size, size, state),
  );
}

export function pentominoSteps(): ShapeFrame[] {
  const names = Object.keys(PENTOMINOES);
  const layout = (list: string[]): ShapeElement[] => {
    const els: ShapeElement[] = [];
    list.forEach((name, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx = 13.5 + col * 24.5;
      const cy = 15 + row * 31;
      els.push(...drawCells(PENTOMINOES[name], cx, cy, 4.2, "final"));
      els.push(label(cx - 1.5, cy + 13.5, name));
    });
    return els;
  };
  return [
    frame(
      [...drawCells(PENTOMINOES.P, 50, 46, 13, "final"), label(47, 82, "P")],
      "正方形5個を辺どうしでつないだ形がペントミノ。これはPペントミノ",
    ),
    frame(layout(names.slice(0, 6)), "回転・裏返しで重なるものを同じと数えると、まずF・I・L・P・N・Tの6種"),
    frame(layout(names), "全部で12種(F I L P N T U V W X Y Z)。これ以上も以下もない"),
    frame(
      layout(names),
      "12種すべてを使うと合計60マス。6×10などの長方形を隙間なく埋めることができる(図は12種の一覧で、敷き詰め自体は描いていない)",
    ),
  ];
}

const TETROMINOES: Record<string, Cells> = {
  I: [[0, 0], [1, 0], [2, 0], [3, 0]],
  O: [[0, 0], [1, 0], [0, 1], [1, 1]],
  T: [[0, 0], [1, 0], [2, 0], [1, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  L: [[0, 0], [0, 1], [0, 2], [1, 2]],
};

export function tetrominoSteps(): ShapeFrame[] {
  const names = Object.keys(TETROMINOES);
  const row = (list: { name: string; cells: Cells; state: "final" | "active" | "guide" }[], cy: number, size = list.length >= 5 ? 4.4 : 5.2): ShapeElement[] => {
    const els: ShapeElement[] = [];
    list.forEach((item, i) => {
      const cx = ((i + 0.5) * 100) / list.length;
      els.push(...drawCells(item.cells, cx, cy, size, item.state));
      els.push(label(cx - 1.5, cy + 17, item.name));
    });
    return els;
  };
  const mirror = (cells: Cells): Cells => cells.map(([x, y]) => [-x, y] as [number, number]);
  return [
    frame(
      [...drawCells(TETROMINOES.T, 50, 44, 14, "final"), label(47, 72, "T")],
      "正方形4個を辺どうしでつないだ形がテトロミノ。これはT",
    ),
    frame(
      row(names.map((name) => ({ name, cells: TETROMINOES[name], state: "final" as const })), 42),
      "回転・裏返しで重なるものを同じと数えると、I・O・T・S・Lの5種だけ",
    ),
    frame(
      row(
        [
          { name: "S", cells: TETROMINOES.S, state: "final" },
          { name: "Z", cells: mirror(TETROMINOES.S), state: "active" },
          { name: "L", cells: TETROMINOES.L, state: "final" },
          { name: "J", cells: mirror(TETROMINOES.L), state: "active" },
        ],
        42,
      ),
      "SとZ、LとJは鏡像の組。平面内の回転では重ならず、裏返すと重なる",
    ),
    frame(
      row(
        [
          ...names.map((name) => ({ name, cells: TETROMINOES[name], state: "final" as const })),
          { name: "Z", cells: mirror(TETROMINOES.S), state: "active" as const },
          { name: "J", cells: mirror(TETROMINOES.L), state: "active" as const },
        ],
        42,
        3.2,
      ),
      "裏返しを区別すると、鏡像のZとJを加えた7種になり、落ちものパズルの7種のブロックに対応する",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* アルベロス: 3つの半円に囲まれた靴職人のナイフ形                      */
/* r1=31.5, r2=10.5(比3:1)。本文の例 r1=3, r2=1 と同じ比。             */
/* ------------------------------------------------------------------ */
export function arbelosSteps(): ShapeFrame[] {
  const cy = 70;
  const A: Pt = [8, cy];
  const C: Pt = [71, cy];
  const B: Pt = [92, cy];
  const r1 = 31.5;
  const r2 = 10.5;
  const outer = arcMath(50, cy, 42, Math.PI, 0, 64);
  const innerL = arcMath(39.5, cy, r1, 0, Math.PI, 48);
  const innerR = arcMath(81.5, cy, r2, 0, Math.PI, 32);
  const region: Pt[] = [...outer, ...innerR, ...innerL];
  const h = 2 * Math.sqrt(r1 * r2);
  const base: ShapeElement[] = [
    line(A, B, "guide"),
    dot(A, "guide", 1.6),
    dot(C, "active", 1.8),
    dot(B, "guide", 1.6),
    label(5, 79, "A"),
    label(69, 79, "C"),
    label(91, 79, "B"),
  ];
  return [
    frame(base, "直線上にA・C・Bを取る。AC=63、CB=21(半径でいうとr1=31.5、r2=10.5、比は3:1)"),
    frame([...base, path(outer, "final")], "ABを直径とする大きな半円を上側に描く(半径42)"),
    frame(
      [...base, path(outer, "final"), path(innerL, "active"), path(innerR, "active")],
      "ACとCBを直径とする半円も同じ側に描く",
    ),
    frame(
      [poly(region, "final"), ...base],
      `大きな半円から2つの小さな半円を除いた部分がアルベロス。面積は π·r1·r2=${f1(Math.PI * r1 * r2)}`,
    ),
    frame(
      [
        poly(region, "final"),
        ...base,
        line(C, [C[0], cy - h], "active"),
        path(arcMath(C[0], cy - h / 2, h / 2, 0, 2 * Math.PI, 64), "guide"),
        label(56, 90, "面積の等しい円"),
      ],
      `Cから立てた垂線が大きな半円と交わるまでの長さは 2√(r1·r2)=${f1(h)}。これを直径とする円の面積がアルベロスと等しい`,
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* サリノン: 4つの半円。R=39, r=13, s=13(比3:1:1)。本文例 R=3,r=1。   */
/* ------------------------------------------------------------------ */
export function salinonSteps(): ShapeFrame[] {
  const cy = 55;
  const A: Pt = [11, cy];
  const D: Pt = [37, cy];
  const E: Pt = [63, cy];
  const B: Pt = [89, cy];
  const outer = arcMath(50, cy, 39, Math.PI, 0, 64);
  const sideR = arcMath(76, cy, 13, 0, Math.PI, 36); // B→E、上側(えぐれ)
  const middle = arcMath(50, cy, 13, 0, -Math.PI, 36); // E→D、下側(ふくらみ)
  const sideL = arcMath(24, cy, 13, 0, Math.PI, 36); // D→A、上側(えぐれ)
  const region: Pt[] = [...outer, ...sideR, ...middle, ...sideL];
  const base: ShapeElement[] = [
    line(A, B, "guide"),
    dot(A, "guide", 1.6),
    dot(D, "active", 1.6),
    dot(E, "active", 1.6),
    dot(B, "guide", 1.6),
    label(8, 50, "A"),
    label(35, 50, "D"),
    label(61, 50, "E"),
    label(90, 50, "B"),
  ];
  return [
    frame(base, "直線上にA・D・E・Bを取る。AD=EB=26、DE=26、AB=78(半径でR=39、r=13)"),
    frame([...base, path(outer, "final")], "ABを直径とする大きな半円を上側に描く"),
    frame(
      [...base, path(outer, "final"), path(sideL, "active"), path(sideR, "active"), path(middle, "active")],
      "ADとEBを直径とする半円を上側に(えぐれ)、DEを直径とする半円を下側に(ふくらみ)描く",
    ),
    frame(
      [poly(region, "final"), ...base],
      "4つの半円に囲まれた図形がサリノン。左右対称で、塩壺のような形をしている",
    ),
    frame(
      [poly(region, "final"), ...base, circle(50, cy, 26, "guide"), label(56, 90, "面積の等しい円")],
      "面積は半径 (R+r)/2=26 の円と等しい。半円の足し引きで確かめられる",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* ルーローの三角形: 一辺70の正三角形の頂点を中心とする3つの円弧        */
/* ------------------------------------------------------------------ */
export function reuleauxTriangleSteps(): ShapeFrame[] {
  const s = 70;
  const V: Pt[] = [
    [50, 14],
    [85, 14 + (s * Math.sqrt(3)) / 2],
    [15, 14 + (s * Math.sqrt(3)) / 2],
  ];
  const arcs = [0, 1, 2].map((i) => arcBetween(V[i], V[(i + 1) % 3], V[(i + 2) % 3], s, 48));
  // 境界の順: V0→V1(中心V2)、V1→V2(中心V0)、V2→V0(中心V1)
  const region: Pt[] = [
    ...arcBetween(V[2], V[0], V[1], s, 48),
    ...arcBetween(V[0], V[1], V[2], s, 48),
    ...arcBetween(V[1], V[2], V[0], s, 48),
  ];
  const tri = V.map((v, i) => line(v, V[(i + 1) % 3], "guide"));
  const widthSegs: ShapeElement[] = V.map((v, i) => {
    const arcMid = arcs[i][Math.floor(arcs[i].length / 2)];
    return line(v, arcMid, "active");
  });
  return [
    frame([...tri, ...V.map((v) => dot(v, "guide", 1.6))], "一辺70の正三角形を描く"),
    frame(
      [...tri, path(arcs[0], "final")],
      "上の頂点を中心に、半径70で向かい合う2頂点を結ぶ円弧を描く",
    ),
    frame(
      [poly(region, "final"), ...tri],
      "3つの頂点すべてで同じことをすると、ルーローの三角形ができる。円ではないのに定幅曲線",
    ),
    frame(
      [poly(region, "final"), ...widthSegs, label(53, 52, "幅70")],
      "どの頂点から向かいの弧までの距離も70。どの方向で測っても幅は70で一定",
    ),
    frame(
      [rect(15, 14, 70, 70, "guide"), poly(region, "final")],
      "一辺70の正方形の中で回転させても、常に4辺すべてに接する(四角い穴をあけるドリルの原理)",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* 定幅曲線: ルーローの五角形(幅=正五角形の対角線)                    */
/* ------------------------------------------------------------------ */
export function constantWidthSteps(): ShapeFrame[] {
  const R = 36.8;
  const V: Pt[] = Array.from({ length: 5 }, (_, i) => {
    const a = ((-90 + 72 * i) * Math.PI) / 180;
    return [50 + R * Math.cos(a), 50 + R * Math.sin(a)] as Pt;
  });
  const diag = Math.hypot(V[0][0] - V[2][0], V[0][1] - V[2][1]);
  // 辺(Vk,Vk+1)に対する弧の中心は、その辺と隣り合わない頂点 V(k+3)
  const arcs = [0, 1, 2, 3, 4].map((k) => arcBetween(V[(k + 3) % 5], V[k], V[(k + 1) % 5], diag, 40));
  const region: Pt[] = arcs.flat();
  const pentagon = V.map((v, i) => line(v, V[(i + 1) % 5], "guide"));
  const supportLines = (deg: number): ShapeElement[] => {
    const t = (deg * Math.PI) / 180;
    const n: Pt = [Math.cos(t), Math.sin(t)];
    const proj = region.map((p) => p[0] * n[0] + p[1] * n[1]);
    const idxMin = proj.indexOf(Math.min(...proj));
    const idxMax = proj.indexOf(Math.max(...proj));
    const dir: Pt = [-n[1], n[0]];
    return [idxMin, idxMax].map((idx) => {
      const p = region[idx];
      return line([p[0] - dir[0] * 27, p[1] - dir[1] * 27], [p[0] + dir[0] * 27, p[1] + dir[1] * 27], "active");
    });
  };
  const widthAt = (deg: number): number => {
    const t = (deg * Math.PI) / 180;
    const proj = region.map((p) => p[0] * Math.cos(t) + p[1] * Math.sin(t));
    return Math.max(...proj) - Math.min(...proj);
  };
  return [
    frame([...pentagon, ...V.map((v) => dot(v, "guide", 1.5))], `正五角形を描く。対角線の長さは約${f1(diag)}`),
    frame(
      [...pentagon, path(arcs[2], "final")],
      "1つの頂点を中心に、対角線を半径として向かい合う辺の両端を結ぶ円弧を描く",
    ),
    frame(
      [...pentagon, ...arcs.slice(0, 3).map((a) => path(a, "final"))],
      "5つの頂点すべてで同じ円弧を描いていく",
    ),
    frame(
      [poly(region, "final")],
      `5つの円弧で閉じたルーローの五角形。どの方向の幅も対角線の長さ約${f1(diag)}に等しい`,
    ),
    frame(
      [
        poly(region, "final"),
        ...supportLines(10),
        ...supportLines(46),
        label(54, 6, `幅${f1(widthAt(10))}`),
        label(64, 96, `幅${f1(widthAt(46))}`),
      ],
      "向きの違う2組の平行線で挟んでも、間隔(幅)は同じ。定幅曲線は円とルーローの三角形だけではない",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* モアレ: 周期模様の重なり                                             */
/* ------------------------------------------------------------------ */
export function moirePatternSteps(): ShapeFrame[] {
  const box = { min: 8, max: 92 };
  const clipSegment = (p: Pt, dir: Pt): [Pt, Pt] | null => {
    let t0 = -Infinity;
    let t1 = Infinity;
    for (const axis of [0, 1] as const) {
      if (Math.abs(dir[axis]) < 1e-9) {
        if (p[axis] < box.min || p[axis] > box.max) return null;
      } else {
        let ta = (box.min - p[axis]) / dir[axis];
        let tb = (box.max - p[axis]) / dir[axis];
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
      }
    }
    if (t0 > t1) return null;
    return [
      [p[0] + dir[0] * t0, p[1] + dir[1] * t0],
      [p[0] + dir[0] * t1, p[1] + dir[1] * t1],
    ];
  };
  const grating = (deg: number, spacing: number, state: "final" | "active"): ShapeElement[] => {
    const t = (deg * Math.PI) / 180;
    const dir: Pt = [Math.cos(t), Math.sin(t)];
    const n: Pt = [-dir[1], dir[0]];
    const els: ShapeElement[] = [];
    for (let k = -12; k <= 12; k++) {
      const p: Pt = [50 + n[0] * k * spacing, 50 + n[1] * k * spacing];
      const seg = clipSegment(p, dir);
      if (seg) els.push(line(seg[0], seg[1], state));
    }
    return els;
  };
  const d = 6;
  const period = (deg: number) => d / (2 * Math.sin(((deg / 2) * Math.PI) / 180));
  const rings = (cx: number, state: "final" | "active"): ShapeElement[] =>
    [4, 8, 12, 16, 20, 24, 28, 32, 36, 40].map((r) => circle(cx, 50, r, state));
  return [
    frame(grating(0, d, "final"), `間隔${d}の平行線(格子A)`),
    frame(grating(10, d, "active"), "同じ間隔で10°傾けた平行線(格子B)"),
    frame(
      [...grating(0, d, "final"), ...grating(10, d, "active")],
      `重ねると、もとの間隔よりずっと大きな周期約${f1(period(10))}の縞(モアレ)が現れる`,
    ),
    frame(
      [...grating(0, d, "final"), ...grating(5, d, "active")],
      `傾きを5°に半分にすると、縞の周期は約${f1(period(5))}とほぼ2倍に広がる`,
    ),
    frame(
      [...rings(44, "final"), ...rings(56, "active")],
      "同心円どうしを中心をずらして重ねると、2つの中心からの距離の差が一定になる双曲線状のモアレの縞が現れる",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* 不可能三角形(ペンローズの三角形): 外側・内側の三角形とねじれた接続   */
/* ------------------------------------------------------------------ */
export function impossibleTriangleSteps(): ShapeFrame[] {
  const A: Pt = [50, 8];
  const B: Pt = [92, 82];
  const C: Pt = [8, 82];
  const a: Pt = [50, 38];
  const b: Pt = [70, 72];
  const c: Pt = [30, 72];
  const outer = [line(A, B, "final"), line(B, C, "final"), line(C, A, "final")];
  const inner = [line(a, b, "final"), line(b, c, "final"), line(c, a, "final")];
  const connectors = [line(A, b, "active"), line(B, c, "active"), line(C, a, "active")];
  const vertexLabels: ShapeElement[] = [
    label(47, 6, "A"),
    label(93, 87, "B"),
    label(3, 87, "C"),
    label(52, 36, "a"),
    label(72, 70, "b"),
    label(24, 70, "c"),
  ];
  const bars: ShapeElement[] = [
    poly([A, B, c, b], "final"),
    poly([B, C, a, c], "active"),
    poly([C, A, b, a], "guide"),
  ];
  return [
    frame([...outer, ...vertexLabels.slice(0, 3)], "大きな三角形を描く"),
    frame([...outer, ...inner, ...vertexLabels], "内側に小さな三角形を描く。ここまではただの三角形の枠"),
    frame(
      [...outer, ...inner, connectors[0], ...vertexLabels],
      "頂点Aを、対応する内側の頂点aではなく、ずれた頂点bへ結ぶ",
    ),
    frame(
      [...outer, ...inner, ...connectors, ...vertexLabels],
      "Bはcへ、Cはaへと、同じ向きにずらして結ぶ。このねじれが不可能さの正体",
    ),
    frame(
      bars,
      "3本の棒として塗り分けると、各棒は立体らしく見えるのに、全体としては3次元に存在できない形になる",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* ネッカーの立方体: 線画の立方体の反転                                 */
/* ------------------------------------------------------------------ */
export function neckerCubeSteps(): ShapeFrame[] {
  const front: Pt[] = [
    [18, 38],
    [58, 38],
    [58, 78],
    [18, 78],
  ];
  const back: Pt[] = front.map(([x, y]) => [x + 24, y - 24] as Pt);
  const square = (pts: Pt[], state: "final" | "active" | "guide"): ShapeElement[] =>
    pts.map((p, i) => line(p, pts[(i + 1) % 4], state));
  const connectors = front.map((p, i) => line(p, back[i], "final"));
  return [
    frame(square(front, "final"), "正方形を1つ描く"),
    frame(
      [...square(front, "final"), ...square(back, "active")],
      "同じ大きさの正方形を、斜め上にずらしてもう1つ描く",
    ),
    frame(
      [...square(front, "final"), ...square(back, "final"), ...connectors],
      "対応する頂点どうしを結ぶと、立方体の線画(ネッカーの立方体)になる",
    ),
    frame(
      [...square(front, "active"), ...square(back, "guide"), ...connectors, label(30, 60, "手前")],
      "左下の正方形を手前の面と見ると、立方体は右上へ奥まって見える",
    ),
    frame(
      [...square(front, "guide"), ...square(back, "active"), ...connectors, label(60, 30, "手前")],
      "右上の正方形を手前の面と見ると、向きが反転して見える。図は同じで、解釈だけが入れ替わる",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* テッセラクト: 4次元立方体の回転と投影                                */
/* ------------------------------------------------------------------ */
export function tesseractSteps(): ShapeFrame[] {
  const verts: number[][] = [];
  for (let i = 0; i < 16; i++) {
    verts.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  }
  const edges: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      const diff = verts[i].filter((v, k) => v !== verts[j][k]).length;
      if (diff === 1) edges.push([i, j]);
    }
  }
  const project = (deg: number): Pt[] => {
    const t = (deg * Math.PI) / 180;
    return verts.map(([x, y, z, w]) => {
      const xr = x * Math.cos(t) - w * Math.sin(t);
      const wr = x * Math.sin(t) + w * Math.cos(t);
      const s = 1 / (2.6 - wr); // 4次元から3次元への透視投影
      const X = xr * s;
      const Y = y * s;
      const Z = z * s;
      return [X + 0.4 * Z, -Y + 0.28 * Z] as Pt; // 3次元から2次元への斜投影
    });
  };
  const angles = [0, 25, 50, 75, 90];
  const allPts = angles.flatMap(project);
  const tf = fitTransform(allPts, 10);
  return angles.map((deg) => {
    const pts = project(deg).map(tf);
    return frame(
      edges.map(([i, j]) => line(pts[i], pts[j], "final")),
      deg === 0
        ? "4次元立方体(テッセラクト)の投影。頂点16・辺32。外側と内側の立方体と、対応する頂点を結ぶ辺が見える"
        : `x-w平面内で${deg}°回転させた投影。内側と外側の立方体が入れ替わるように変形する(実際の4次元では剛体回転)`,
    );
  });
}

/* ------------------------------------------------------------------ */
/* クラインの壺: 基本多角形の貼り合わせと、3次元への没入のワイヤーフレーム */
/* ------------------------------------------------------------------ */
export function kleinBottleSteps(): ShapeFrame[] {
  const arrow = (from: Pt, to: Pt, state: "active" | "final" = "active"): ShapeElement[] => {
    const ang = Math.atan2(to[1] - from[1], to[0] - from[0]);
    const head = (da: number): Pt => [to[0] - 3.2 * Math.cos(ang + da), to[1] - 3.2 * Math.sin(ang + da)];
    return [line(from, to, state), line(to, head(0.45), state), line(to, head(-0.45), state)];
  };
  // 基本多角形: aの組は同じ向き、bの組は逆向きに貼る
  const fundamental = (x0: number, y0: number, size: number): ShapeElement[] => {
    const sq: Pt[] = [
      [x0, y0],
      [x0 + size, y0],
      [x0 + size, y0 + size],
      [x0, y0 + size],
    ];
    const m = size / 2;
    return [
      poly(sq, "guide"),
      ...arrow([x0 + m - size * 0.22, y0], [x0 + m + size * 0.22, y0]),
      ...arrow([x0 + m - size * 0.22, y0 + size], [x0 + m + size * 0.22, y0 + size]),
      ...arrow([x0, y0 + m + size * 0.22], [x0, y0 + m - size * 0.22], "final"),
      ...arrow([x0 + size, y0 + m - size * 0.22], [x0 + size, y0 + m + size * 0.22], "final"),
      label(x0 + m - 2, y0 - 3, "a"),
      label(x0 + m - 2, y0 + size + 7, "a"),
      label(x0 - 6, y0 + m + 2, "b"),
      label(x0 + size + 3, y0 + m + 2, "b"),
    ];
  };

  // 没入のパラメータ表示(8の字型)。線を間引いて交差の様子だけ示す
  const param = (u: number, v: number): [number, number, number] => {
    const a = 2.6;
    const r = a + Math.cos(u / 2) * Math.sin(v) - Math.sin(u / 2) * Math.sin(2 * v);
    return [r * Math.cos(u), r * Math.sin(u), Math.sin(u / 2) * Math.sin(v) + Math.cos(u / 2) * Math.sin(2 * v)];
  };
  const wireframe = (phiDeg: number): Pt[][] => {
    const phi = (phiDeg * Math.PI) / 180;
    const tilt = (58 * Math.PI) / 180;
    const proj = (u: number, v: number): Pt => {
      const [x, y, z] = param(u, v);
      const X = x * Math.cos(phi) - y * Math.sin(phi);
      const Y = x * Math.sin(phi) + y * Math.cos(phi);
      const depth = Y * Math.cos(tilt) - z * Math.sin(tilt);
      const up = Y * Math.sin(tilt) + z * Math.cos(tilt);
      return [X + 0.22 * depth, -up];
    };
    const curves: Pt[][] = [];
    for (let i = 0; i < 6; i++) {
      const u = (i / 6) * 2 * Math.PI;
      curves.push(Array.from({ length: 49 }, (_, j) => proj(u, (j / 48) * 2 * Math.PI)));
    }
    for (let j = 0; j < 3; j++) {
      const v = (j / 3) * 2 * Math.PI;
      curves.push(Array.from({ length: 65 }, (_, i) => proj((i / 64) * 2 * Math.PI, v)));
    }
    return curves;
  };
  const wireTf = fitTransform(wireframe(30).flat(), 10);

  // 壺形の模式図: 胴体+首の管。首が曲がって壁を貫き、内側で底につながる
  const smooth = (pts: Pt[], closed = false): Pt[] => {
    const out: Pt[] = [];
    const get = (i: number): Pt =>
      closed ? pts[((i % pts.length) + pts.length) % pts.length] : pts[Math.max(0, Math.min(pts.length - 1, i))];
    const segCount = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const p0 = get(i - 1);
      const p1 = get(i);
      const p2 = get(i + 1);
      const p3 = get(i + 2);
      for (let k = 0; k < 8; k++) {
        const t = k / 8;
        const t2 = t * t;
        const t3 = t2 * t;
        out.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        ]);
      }
    }
    if (!closed) out.push(pts[pts.length - 1]);
    return out;
  };
  const bottle = (stage: 1 | 2, scale = 1, ox = 0, oy = 0): ShapeElement[] => {
    const P = (p: Pt): Pt => [p[0] * scale + ox, p[1] * scale + oy];
    const bodyPts: Pt[] = [
      [36, 47],
      [28, 52],
      [25, 64],
      [28, 80],
      [38, 89],
      [56, 89],
      [67, 83],
      [71, 70],
      [69, 56],
      [62, 47],
      [52, 44],
      [44, 44],
    ];
    // 首の中心線と半幅。末端は底で広がって胴体の底につながる
    const neckAll: { p: Pt; w: number }[] = [
      { p: [44, 50], w: 4.4 },
      { p: [43, 32], w: 3.6 },
      { p: [44, 19], w: 3.4 },
      { p: [50, 12], w: 3.4 },
      { p: [58, 13], w: 3.4 },
      { p: [63, 20], w: 3.4 },
      { p: [64, 32], w: 3.4 },
      { p: [63, 44], w: 3.4 },
      { p: [61, 55], w: 3.6 },
      { p: [57, 66], w: 4.0 },
      { p: [53, 77], w: 5.2 },
      { p: [51, 87], w: 7.5 },
    ];
    const neck = stage === 1 ? neckAll.slice(0, 7) : neckAll;
    const center = smooth(neck.map((n) => n.p));
    const widths = neck.flatMap((n, i) => (i < neck.length - 1 ? Array(8).fill(n.w) : [n.w]));
    const left: Pt[] = [];
    const right: Pt[] = [];
    center.forEach((p, i) => {
      const q = center[Math.min(i + 1, center.length - 1)];
      const r = center[Math.max(i - 1, 0)];
      const dx = q[0] - r[0];
      const dy = q[1] - r[1];
      const len = Math.hypot(dx, dy) || 1;
      const w = widths[Math.min(i, widths.length - 1)];
      left.push(P([p[0] - (dy / len) * w, p[1] + (dx / len) * w]));
      right.push(P([p[0] + (dy / len) * w, p[1] - (dx / len) * w]));
    });
    const els: ShapeElement[] = [
      poly(smooth(bodyPts, true).map(P), "final"),
      poly([...left, ...right.reverse()], "active"),
    ];
    if (stage === 1) {
      // 曲げた首の切り口
      const end = P(neck[neck.length - 1].p);
      els.push(dot(end, "active", 2.2));
    }
    return els;
  };

  return [
    frame(
      [
        ...fundamental(26, 24, 48),
        label(40, 14, "a: 同じ向き"),
        label(40, 90, "b: 逆向き"),
      ],
      "正方形の向かい合う辺を貼り合わせる。aの組は同じ向き、bの組は逆向きに貼るのがクラインの壺(トーラスは両方の組とも同じ向きに貼る)",
    ),
    frame(
      [
        ...wireframe(30).map((c, i) => path(c.map(wireTf), i < 6 ? "final" : "guide")),
        label(4, 8, "没入(自己交差あり)"),
      ],
      "パラメータ表示による3次元への没入。曲面が自分自身と交差している。自己交差は避けられない——3次元空間には交差なしでは置けない曲面",
    ),
    frame(
      [...bottle(1), label(24, 14, "首"), label(4, 8, "壺形の模式図")],
      "壺の形で描くと、胴体から伸びた首を曲げて戻すところまでは普通の壺と同じ。ここから首を胴体の壁へ差し込む",
    ),
    frame(
      [
        ...bottle(2),
        line([62, 50], [72, 42], "guide"),
        label(24, 14, "首"),
        label(73, 41, "壁を貫く"),
        label(60, 86, "底につながる"),
        label(4, 8, "壺形の模式図"),
      ],
      "首が胴体の壁を貫いて内側に入り、底につながる。貫く部分が自己交差で、内側と外側の区別がなくなる(模式図)",
    ),
    frame(
      [
        ...bottle(2, 0.78, -6, 2),
        ...fundamental(64, 34, 28),
        label(4, 8, "クラインの壺(模式図)"),
        label(62, 26, "貼り合わせ"),
        label(60, 74, "a: 同じ向き"),
        label(60, 82, "b: 逆向き"),
        label(8, 80, "首が壁を貫く"),
      ],
      "まとめ。壺形の模式図では首が壁を貫いて底につながり、貼り合わせではaの組を同じ向き、bの組を逆向きに貼る。境界のない閉曲面で、内側と外側の区別がない",
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* メビウスの帯: パラメータ表示で帯を育て、境界が1本であることを示す   */
/* ------------------------------------------------------------------ */
export function mobiusStripSteps(): ShapeFrame[] {
  const param = (u: number, v: number): [number, number, number] => {
    const r = 1 + (v / 2) * Math.cos(u / 2);
    return [r * Math.cos(u), r * Math.sin(u), (v / 2) * Math.sin(u / 2)];
  };
  const tilt = (58 * Math.PI) / 180;
  const proj = (u: number, v: number): Pt => {
    const [x, y, z] = param(u, v);
    const Y = y * Math.cos(tilt) - z * Math.sin(tilt);
    const Z = y * Math.sin(tilt) + z * Math.cos(tilt);
    return [x + 0.22 * Y, -Z] as Pt;
  };
  const stripCurves = (uMax: number): Pt[][] => {
    const curves: Pt[][] = [];
    for (const v of [-1, -0.5, 0, 0.5, 1]) {
      curves.push(Array.from({ length: 65 }, (_, i) => proj((i / 64) * uMax, v)));
    }
    for (let k = 0; k <= 12; k++) {
      const u = (k / 12) * uMax;
      curves.push([proj(u, -1), proj(u, 1)]);
    }
    return curves;
  };
  const boundary: Pt[] = Array.from({ length: 129 }, (_, i) => proj((i / 128) * 4 * Math.PI, 1));
  const tf = fitTransform([...stripCurves(2 * Math.PI).flat(), ...boundary], 9);
  const drawStrip = (uMax: number, centerState: "active" | "guide" = "active"): ShapeElement[] =>
    stripCurves(uMax).map((c, i) => path(c.map(tf), i === 2 ? centerState : "final"));
  const frames: ShapeFrame[] = [Math.PI / 2, Math.PI, (3 * Math.PI) / 2, 2 * Math.PI].map((uMax) =>
    frame(
      drawStrip(uMax),
      uMax < 2 * Math.PI
        ? `帯を角度${Math.round((uMax * 180) / Math.PI)}°まで描く。進むにつれて帯の向きが少しずつねじれていく`
        : "一周してつながったメビウスの帯。半回転(180°)のねじれが入っている",
    ),
  );
  frames.push(
    frame(
      [...drawStrip(2 * Math.PI, "guide"), path(boundary.map(tf), "active")],
      "縁をたどると、二周して初めて出発点に戻る。境界は2本ではなく1本で、表と裏も1つにつながっている",
    ),
  );
  return frames;
}

/* ------------------------------------------------------------------ */
/* 三葉結び目: パラメータ曲線                                           */
/* ------------------------------------------------------------------ */
export function trefoilKnotSteps(): ShapeFrame[] {
  const param = (t: number): [number, number, number] => [
    (2 + Math.cos(3 * t)) * Math.cos(2 * t),
    (2 + Math.cos(3 * t)) * Math.sin(2 * t),
    Math.sin(3 * t),
  ];
  // 画面座標と奥行き(正=奥)を返す。交点でどちらが下かは奥行きで決める
  const project = (phiDeg: number) => {
    const phi = (phiDeg * Math.PI) / 180;
    return (t: number): [number, number, number] => {
      const [x, y, z] = param(t);
      const X = x * Math.cos(phi) - y * Math.sin(phi);
      const Y = x * Math.sin(phi) + y * Math.cos(phi);
      const tilt = (58 * Math.PI) / 180;
      const depth = Y * Math.cos(tilt) - z * Math.sin(tilt);
      const up = Y * Math.sin(tilt) + z * Math.cos(tilt);
      return [X + 0.22 * depth, -up, depth];
    };
  };
  const N = 360;
  const samples = (phiDeg: number, tMax: number) => {
    const proj = project(phiDeg);
    return Array.from({ length: N + 1 }, (_, i) => proj((i / N) * tMax));
  };
  const tf = fitTransform(
    [...samples(0, 2 * Math.PI), ...samples(45, 2 * Math.PI)].map(([x, y]) => [x, y] as Pt),
    10,
  );
  /**
   * 曲線を描く。投影で交わる点では、奥行きの大きい(下を通る)側に切れ目を入れる。
   * 切れ目がないとただの輪に見え、結び目であることが図から分からないため。
   * 交点は φ=0° でも45°でも3つで、下側の切れ目も3か所になることを座標で確認済み。
   */
  const knotElements = (phiDeg: number, tMax: number): ShapeElement[] => {
    const pts = samples(phiDeg, tMax);
    const closed = tMax >= 2 * Math.PI - 1e-9;
    const segCount = closed ? N : N;
    const cut = new Set<number>();
    const intersect = (a: number, b: number): [number, number] | null => {
      const p1 = pts[a];
      const p2 = pts[a + 1];
      const p3 = pts[b];
      const p4 = pts[b + 1];
      const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
      if (Math.abs(d) < 1e-12) return null;
      const s = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
      const t = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
      return s >= 0 && s < 1 && t >= 0 && t < 1 ? [s, t] : null;
    };
    for (let i = 0; i < segCount; i++) {
      for (let j = i + 2; j < segCount; j++) {
        if (closed && i === 0 && j === segCount - 1) continue;
        const hit = intersect(i, j);
        if (!hit) continue;
        const depthI = pts[i][2] + hit[0] * (pts[i + 1][2] - pts[i][2]);
        const depthJ = pts[j][2] + hit[1] * (pts[j + 1][2] - pts[j][2]);
        const under = depthI > depthJ ? i : j;
        // 下を通る側の前後±4サンプルを消して切れ目にする
        for (let k = -4; k <= 5; k++) {
          const idx = under + k;
          cut.add(closed ? ((idx % N) + N) % N : idx);
        }
      }
    }
    const els: ShapeElement[] = [];
    let run: Pt[] = [];
    const flush = () => {
      if (run.length > 1) els.push(path(run, "final"));
      run = [];
    };
    for (let i = 0; i <= N; i++) {
      const idx = closed ? i % N : i;
      if (cut.has(idx)) {
        flush();
      } else {
        run.push(tf([pts[i][0], pts[i][1]]));
      }
    }
    flush();
    return els;
  };
  const frames: ShapeFrame[] = [(2 * Math.PI) / 3, (4 * Math.PI) / 3, 2 * Math.PI].map((tMax) =>
    frame(
      [
        ...knotElements(0, tMax),
        ...(tMax >= 2 * Math.PI - 1e-9 ? [label(4, 8, "交点3つ")] : []),
      ],
      tMax < 2 * Math.PI
        ? `パラメータ曲線を${Math.round((tMax * 180) / Math.PI)}°まで描く。交わるところでは下を通る側に切れ目を入れる`
        : "閉じた曲線が三葉結び目。交点は3つで、切れ目のある側が下を通る。これが最も単純な結び目(自明でない結び目)",
    ),
  );
  frames.push(
    frame(
      [...knotElements(45, 2 * Math.PI), label(4, 8, "交点3つ")],
      "視点を変えても交点は3つで、切れ目の上下関係を保ったままでは切らずにほどくことはできない。鏡像とは重ならない(キラリティを持つ)",
    ),
  );
  return frames;
}

/* ------------------------------------------------------------------ */
/* ボロメオの輪: 3つの円、上下関係を循環させる                          */
/* AがBの上、BがCの上、CがAの上。どの2つも絡んでいない。                */
/* ------------------------------------------------------------------ */
export function borromeanRingsSteps(): ShapeFrame[] {
  const R = 27;
  const centers: Pt[] = [
    [50, 35],
    [50 - 17 * Math.cos(Math.PI / 6), 52 + 17 * Math.sin(Math.PI / 6)],
    [50 + 17 * Math.cos(Math.PI / 6), 52 + 17 * Math.sin(Math.PI / 6)],
  ];
  // over[i] = 輪iの上に来る輪の番号
  const over = [2, 0, 1];
  const states = ["final", "active", "guide"] as const;
  const ring = (i: number, present: number[]): ShapeElement[] => {
    const gaps: number[] = [];
    if (present.includes(over[i])) {
      const c = centers[i];
      const o = centers[over[i]];
      const d = Math.hypot(o[0] - c[0], o[1] - c[1]);
      const alpha = Math.atan2(o[1] - c[1], o[0] - c[0]);
      const beta = Math.acos(d / (2 * R));
      gaps.push(alpha + beta, alpha - beta);
    }
    const gapHalf = 0.17;
    const els: ShapeElement[] = [];
    let current: Pt[] = [];
    const N = 220;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * 2 * Math.PI;
      const inGap = gaps.some((g) => {
        let diff = Math.abs(a - g) % (2 * Math.PI);
        if (diff > Math.PI) diff = 2 * Math.PI - diff;
        return diff < gapHalf;
      });
      if (inGap) {
        if (current.length > 1) els.push(path(current, states[i]));
        current = [];
      } else {
        current.push([centers[i][0] + R * Math.cos(a), centers[i][1] + R * Math.sin(a)]);
      }
    }
    if (current.length > 1) els.push(path(current, states[i]));
    return els;
  };
  const draw = (present: number[]): ShapeElement[] => present.flatMap((i) => ring(i, present));
  return [
    frame(draw([0]), "輪を1つ置く"),
    frame(draw([0, 1]), "2つ目の輪を加える。交点ではどちらも同じ輪が上——この2つは絡んでいない"),
    frame(
      draw([0, 1, 2]),
      "3つ目を加え、上下関係を循環させるとボロメオの輪になる。全体は離れないのに、どの2つも絡んでいない",
    ),
    frame(draw([1, 2]), "輪を1つ取り除くと、残りの2つは上下関係が一方向だけになり、自由に離れる"),
    frame(
      [...draw([0, 1, 2]), label(48, 12, "A"), label(14, 82, "B"), label(82, 82, "C")],
      "AはBの上、BはCの上、CはAの上。この循環が3つ全体を結びつけている(平面図は模式図)",
    ),
  ];
}

export const ZUKAN4_S5_VISUALIZERS: Record<string, () => ShapeFrame[]> = {
  "julia-set": juliaSetSteps,
  "barnsley-fern": barnsleyFernSteps,
  "chaos-game": chaosGameSteps,
  "l-system": lSystemSteps,
  "truchet-tiles": truchetTilesSteps,
  tangram: tangramSteps,
  pentomino: pentominoSteps,
  tetromino: tetrominoSteps,
  arbelos: arbelosSteps,
  salinon: salinonSteps,
  "reuleaux-triangle": reuleauxTriangleSteps,
  "constant-width": constantWidthSteps,
  "moire-pattern": moirePatternSteps,
  "impossible-triangle": impossibleTriangleSteps,
  "necker-cube": neckerCubeSteps,
  tesseract: tesseractSteps,
  "klein-bottle": kleinBottleSteps,
  "mobius-strip": mobiusStripSteps,
  "trefoil-knot": trefoilKnotSteps,
  "borromean-rings": borromeanRingsSteps,
};
