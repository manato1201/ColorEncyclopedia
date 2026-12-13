import type { ShapeElement, ShapeElementState, ShapeFrame } from "./base.ts";

/**
 * zukan4 S3(図形・多角形敷き詰め20件)の作図ジェネレータ。
 * 座標系は0〜100(yは下向き)。図は各項目の数式・座標定義から計算する。
 * スペクターの辺の曲線のみ模式図(曲線の選び方に自由度があるため)。
 */

type Pt = [number, number];

const poly = (points: Pt[], state: ShapeElementState = "final"): ShapeElement => ({
  kind: "polygon",
  points,
  state,
});
const path = (points: Pt[], state: ShapeElementState = "final"): ShapeElement => ({
  kind: "polyline",
  points,
  state,
});
const line = (a: Pt, b: Pt, state: ShapeElementState = "final", dashed = false): ShapeElement => ({
  kind: "line",
  x1: a[0],
  y1: a[1],
  x2: b[0],
  y2: b[1],
  state,
  dashed: dashed || undefined,
});
const circle = (cx: number, cy: number, r: number, state: ShapeElementState = "guide"): ShapeElement => ({
  kind: "circle",
  cx,
  cy,
  r,
  state,
});
const dot = (p: Pt, r = 1.6): ShapeElement => ({ kind: "circle", cx: p[0], cy: p[1], r, state: "active" });
const label = (x: number, y: number, text: string): ShapeElement => ({ kind: "label", x, y, text });
const frame = (elements: ShapeElement[], description: string): ShapeFrame => ({ elements, description });

/** 真上を0°とし時計回りに測る極座標。 */
const polar = (cx: number, cy: number, r: number, deg: number): Pt => {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)];
};

/** 正n角形の頂点(1つ目は真上から startDeg ずらす)。 */
const regular = (n: number, cx = 50, cy = 50, r = 38, startDeg = 0): Pt[] =>
  Array.from({ length: n }, (_, i) => polar(cx, cy, r, startDeg + (360 * i) / n));

const centroid = (pts: Pt[]): Pt => [
  pts.reduce((a, p) => a + p[0], 0) / pts.length,
  pts.reduce((a, p) => a + p[1], 0) / pts.length,
];

/** 点集合を箱 [x0,x1]×[y0,y1] に収める相似変換(yは反転して数学座標を画面座標にする)。 */
function fitMapper(all: Pt[], x0: number, x1: number, y0: number, y1: number, mirrorX = false) {
  const minX = Math.min(...all.map((p) => p[0]));
  const maxX = Math.max(...all.map((p) => p[0]));
  const minY = Math.min(...all.map((p) => p[1]));
  const maxY = Math.max(...all.map((p) => p[1]));
  const s = Math.min((x1 - x0) / (maxX - minX), (y1 - y0) / (maxY - minY));
  const ox = (x0 + x1) / 2 - ((minX + maxX) / 2) * s;
  const oy = (y0 + y1) / 2 + ((minY + maxY) / 2) * s;
  return (p: Pt): Pt => [mirrorX ? x0 + x1 - (ox + p[0] * s) : ox + p[0] * s, oy - p[1] * s];
}

/** 正多角形の共通フレーム列。extra は最後のフレームに追加する要素と説明。 */
function regularSteps(
  n: number,
  interior: string,
  extra: (pts: Pt[]) => ShapeElement[],
  extraDesc: string,
  startDeg = 0,
): ShapeFrame[] {
  const pts = regular(n, 50, 50, 38, startDeg);
  const dots = pts.map((p) => dot(p));
  return [
    frame([circle(50, 50, 38), ...dots, dot([50, 50]), label(53, 47, "O")], `中心Oの円周上に${n}個の頂点を等間隔に置く(中心角${(360 / n).toFixed(360 % n === 0 ? 0 : 2)}°)`),
    frame([circle(50, 50, 38), ...dots, poly(pts)], `頂点を順に結ぶと正${n}角形。内角はすべて${interior}`),
    frame(
      [poly(pts), ...extra(pts), label(50, 96, `内角 ${interior}`)],
      extraDesc,
    ),
  ];
}

export function regularPentagonSteps(): ShapeFrame[] {
  return regularSteps(
    5,
    "108°",
    (pts) => {
      const order = [0, 2, 4, 1, 3, 0];
      return [path(order.map((i) => pts[i]), "guide"), label(50, 8, "対角線÷辺=φ≈1.618")];
    },
    "対角線を引くと五芒星が現れる。対角線と辺の比は黄金比φ≈1.618。内角108°は360°を割り切れないため単独では敷き詰められない",
  );
}

export function regularHexagonSteps(): ShapeFrame[] {
  const pts = regular(6, 50, 50, 34, 30);
  const spokes = pts.map((p) => line([50, 50], p, "guide"));
  // 頂点 (50,50) を共有する3枚の正六角形(頂点が上下に来る向き)。
  // 中心は共有頂点から距離 r の3方向(真上・左下・右下)に置くと、3枚は辺を共有して
  // 重なりも隙間もなく埋まる(中心間距離は √3 r で蜂の巣の隣接配置)。
  const r = 24;
  const hexAt = (cx: number, cy: number) => poly(regular(6, cx, cy, r, 0));
  const centers: Pt[] = [
    [50, 50 - r],
    [50 - (Math.sqrt(3) / 2) * r, 50 + r / 2],
    [50 + (Math.sqrt(3) / 2) * r, 50 + r / 2],
  ];
  return [
    frame([circle(50, 50, 34), poly(pts)], "円周上の6頂点を結ぶ。内角はすべて120°"),
    frame([poly(pts), ...spokes, dot([50, 50]), label(53, 47, "O")], "中心Oから頂点へ引くと正三角形6個に分かれる。一辺は外接円の半径に等しい"),
    frame(
      [
        ...centers.map(([cx, cy]) => hexAt(cx, cy)),
        dot([50, 50], 2),
        label(44, 40, "120°"),
        label(33, 60, "120°"),
        label(55, 60, "120°"),
        label(34, 95, "120°×3=360°"),
      ],
      "1つの頂点に3枚が集まり120°×3=360°でぴったり埋まる。だから正六角形は単独で敷き詰められる",
    ),
  ];
}

export function regularHeptagonSteps(): ShapeFrame[] {
  return regularSteps(
    7,
    "約128.57°",
    (pts) => pts.slice(2, 6).map((p) => line(pts[0], p, "guide", true)),
    "1つの頂点から対角線4本を引くと5つの三角形に分かれる。内角の和は900°。この図は座標計算で描いたもので、定規とコンパスでは正確に作図できない",
  );
}

export function regularOctagonSteps(): ShapeFrame[] {
  const pts = regular(8, 50, 50, 36, 22.5);
  const half = 36 * Math.cos(Math.PI / 8); // 正八角形の対辺間距離の半分
  const square: Pt[] = [[50 - half, 50 - half], [50 + half, 50 - half], [50 + half, 50 + half], [50 - half, 50 + half]];
  return [
    frame([poly(square, "guide")], "まず正方形を用意する"),
    frame(
      [poly(square, "guide"), poly(pts), ...pts.map((p) => dot(p, 1.3))],
      "4つの角を切り落とすと正八角形になる。内角はすべて135°",
    ),
    frame(
      [poly(pts), label(50, 96, "135°+135°+90°=360°")],
      "単独では敷き詰められないが、正方形と組む4.8.8では135°+135°+90°=360°で頂点が埋まる",
    ),
  ];
}

export function regularNonagonSteps(): ShapeFrame[] {
  return regularSteps(
    9,
    "140°",
    (pts) => [line([50, 50], pts[0], "guide"), line([50, 50], pts[1], "guide"), dot([50, 50]), label(58, 30, "40°")],
    "中心角は40°。これは120°の三等分に帰着し、定規とコンパスでは正確に作図できない(9=3²)。座標計算では描ける",
  );
}

export function regularDecagonSteps(): ShapeFrame[] {
  return regularSteps(
    10,
    "144°",
    (pts) => [
      poly([pts[0], pts[2], pts[4], pts[6], pts[8]], "guide"),
      label(50, 8, "一辺=半径÷φ"),
    ],
    "頂点を1つ置きに結ぶと正五角形が現れる。一辺は外接円の半径の1/φ≈0.618倍。ギリータイルの中心タイルでもある",
  );
}

export function regularDodecagonSteps(): ShapeFrame[] {
  return regularSteps(
    12,
    "150°",
    () => [label(50, 8, "150°+150°+60°=360°")],
    "内角150°は単独では360°を割り切れないが、正三角形と組む3.12.12では150°+150°+60°=360°で頂点が埋まる",
    15,
  );
}

export function convexPolygonSteps(): ShapeFrame[] {
  const pts: Pt[] = [[50, 12], [82, 28], [88, 62], [62, 88], [28, 84], [14, 48]];
  const a: Pt = [34, 36];
  const b: Pt = [70, 68];
  return [
    frame([poly(pts)], "すべての内角が180°未満の六角形(凸多角形)。辺や角は等しくなくてよい"),
    frame([poly(pts), dot(a), dot(b), line(a, b, "active")], "内部の2点を結ぶ線分は、どこを選んでも図形の外に出ない"),
    frame(
      [poly(pts), ...pts.slice(2, 5).map((p) => line(pts[0], p, "guide", true)), label(50, 96, "内角の和 720°")],
      "対角線はすべて内部を通り、4つの三角形に分かれる。内角の和は(6−2)×180°=720°",
    ),
  ];
}

export function concavePolygonSteps(): ShapeFrame[] {
  const pts: Pt[] = [[20, 15], [78, 50], [20, 85], [40, 50]];
  return [
    frame([poly(pts)], "へこみのある四角形(凹多角形)。へこみの頂点の内角は180°より大きい"),
    frame(
      [poly(pts), dot([40, 50], 2.2), label(46, 44, "優角>180°")],
      "へこみの頂点では、図形の内部側で測った角が180°を超える(優角)",
    ),
    frame(
      [poly(pts), line(pts[0], pts[2], "active", true), label(14, 50, "外に出る")],
      "対角線の一部は図形の外を通る。内角の和は凸の場合と同じ(4−2)×180°=360°",
    ),
  ];
}

export function equilateralTriangleSteps(): ShapeFrame[] {
  const a: Pt = [18, 78];
  const b: Pt = [82, 78];
  const c: Pt = [50, 78 - 32 * Math.sqrt(3)];
  const center: Pt = [50, 78 - (32 * Math.sqrt(3)) / 3];
  return [
    frame([poly([c, b, a]), label(50, 92, "一辺 a")], "3辺が等しい三角形。内角はすべて60°"),
    frame(
      [poly([c, b, a]), line(c, [50, 78], "guide", true), label(54, 62, "高さ √3/2 a")],
      "頂点から底辺への垂線(高さ)は√3/2 a≈0.866a。面積は√3/4 a²",
    ),
    frame(
      [poly([c, b, a]), circle(center[0], center[1], 64 / Math.sqrt(3)), dot(center), label(54, center[1] - 3, "中心")],
      "重心・外心・内心・垂心の四心が同じ点に一致する(傍心は一致しない)。外接円の半径はa/√3で、内接円の半径の2倍",
    ),
  ];
}

export function isoscelesTriangleSteps(): ShapeFrame[] {
  const apex: Pt = [50, 16];
  const left: Pt = [20, 80];
  const right: Pt = [80, 80];
  return [
    frame([poly([apex, right, left]), label(28, 44, "a"), label(72, 44, "a")], "等しい2辺aにはさまれた頂点が頂角。底辺の両端が底角"),
    frame(
      [poly([apex, right, left]), line(apex, [50, 80], "guide", true), label(54, 56, "対称軸")],
      "頂角の二等分線は対称軸で、底辺を垂直に二等分する",
    ),
    frame(
      [poly([apex, right, left]), label(30, 74, "底角"), label(70, 74, "底角")],
      "底角同士は等しい。底角=(180°−頂角)÷2",
    ),
  ];
}

export function rightTriangleSteps(): ShapeFrame[] {
  // 3:4:5 を13倍した座標。直角は左下。
  const o: Pt = [24, 74];
  const x: Pt = [76, 74];
  const y: Pt = [24, 35];
  const mid: Pt = [50, 54.5];
  return [
    frame(
      [poly([o, x, y]), path([[24, 64], [34, 64], [34, 74]], "active"), label(50, 82, "4"), label(16, 54, "3"), label(56, 48, "5")],
      "辺の比3:4:5の直角三角形。直角の向かい側が斜辺(5)",
    ),
    frame(
      [poly([o, x, y]), label(50, 90, "3²+4²=5²")],
      "三平方の定理:直角をはさむ2辺の2乗の和が斜辺の2乗に等しい。面積は3×4÷2=6(比の単位で)",
    ),
    frame(
      [circle(mid[0], mid[1], 32.5), poly([o, x, y]), dot(mid), label(54, 50, "斜辺の中点")],
      "斜辺を直径とする円を描くと直角の頂点は円周上に来る。斜辺の中点が外心",
    ),
  ];
}

export function rhombusSteps(): ShapeFrame[] {
  const pts: Pt[] = [[50, 20], [88, 50], [50, 80], [12, 50]];
  return [
    frame([poly(pts), label(72, 32, "a"), label(72, 72, "a"), label(24, 72, "a"), label(24, 32, "a")], "4辺がすべて等しい四角形(ひし形)。対辺は平行で対角は等しい"),
    frame(
      [poly(pts), line(pts[0], pts[2], "guide", true), line(pts[1], pts[3], "guide", true), dot([50, 50])],
      "2本の対角線は互いを垂直に二等分する",
    ),
    frame([poly(pts), label(50, 94, "面積 = d1×d2÷2")], "面積は対角線の積の半分。底辺×高さでも求められる"),
  ];
}

export function trapezoidSteps(): ShapeFrame[] {
  // 上底36・下底60・高さ28 を1.2倍した座標
  const pts: Pt[] = [[28.4, 33.2], [71.6, 33.2], [86, 66.8], [14, 66.8]];
  const midL: Pt = [(pts[0][0] + pts[3][0]) / 2, 50];
  const midR: Pt = [(pts[1][0] + pts[2][0]) / 2, 50];
  return [
    frame(
      [poly(pts), label(50, 28, "上底 36"), label(50, 76, "下底 60"), line([71.6, 33.2], [71.6, 66.8], "guide", true), label(76, 52, "高さ28")],
      "上底と下底が平行な台形。高さは平行な2辺の垂直距離で、脚の長さではない",
    ),
    frame(
      [poly(pts), line(midL, midR, "active"), dot(midL), dot(midR), label(50, 46, "48")],
      "脚の中点を結ぶ線分の長さは(36+60)÷2=48で、両底に平行",
    ),
    frame(
      [poly(pts), label(50, 90, "面積=(36+60)×28÷2=1344")],
      "面積は(上底+下底)×高さ÷2。平行四辺形を台形に含めるかは定義の流儀による",
    ),
  ];
}

export function kiteSteps(): ShapeFrame[] {
  const pts: Pt[] = [[50, 10], [78, 42], [50, 90], [22, 42]];
  return [
    frame(
      [poly(pts), label(68, 24, "a"), label(68, 70, "b"), label(28, 70, "b"), label(28, 24, "a")],
      "隣り合う辺の組が2組とも等しい四角形(凧形)。辺はa、b、b、aの順に並ぶ",
    ),
    frame(
      [poly(pts), line(pts[0], pts[2], "guide", true), line(pts[1], pts[3], "guide", true), label(54, 30, "対称軸")],
      "縦の対角線が対称軸で、横の対角線を垂直に二等分する",
    ),
    frame([poly(pts), label(50, 97, "面積 = d1×d2÷2")], "面積は対角線の積の半分で、ひし形と共通する公式"),
  ];
}

export function parallelogramSteps(): ShapeFrame[] {
  const pts: Pt[] = [[28, 28], [78, 28], [68, 72], [18, 72]];
  return [
    frame([poly(pts), label(53, 22, "a"), label(48, 80, "a")], "2組の対辺がそれぞれ平行な四角形。対辺・対角が等しい"),
    frame(
      [poly(pts), line(pts[0], pts[2], "guide", true), line(pts[1], pts[3], "guide", true), dot([48, 50])],
      "対角線は互いの中点で交わり、その点が点対称の中心になる",
    ),
    frame(
      [poly(pts), line([28, 28], [28, 72], "active", true), label(20, 52, "高さ")],
      "面積は底辺×高さ。高さは底辺と対辺の垂直距離で、斜めの辺の長さではない",
    ),
  ];
}

/** カイロ五角形(長い辺1、短い辺√3−1、内角120,120,90,120,90)の頂点。数学座標(y上向き)。 */
function cairoTile(): Pt[] {
  const c = Math.sqrt(3) - 1;
  return [[0, 0], [c, 0], [c + 0.5, Math.sqrt(3) / 2], [c / 2, Math.sqrt(3) / 2 + 0.5], [-0.5, Math.sqrt(3) / 2]];
}

/** 辺iの向こう側の隣接タイル。辺の対応は 短↔短、下辺↔上辺(鏡映ではない)。 */
function cairoNeighbor(tile: Pt[], i: number): Pt[] {
  const pair = [0, 2, 1, 4, 3];
  const base = cairoTile();
  const j = pair[i];
  const a = base[j];
  const b = base[(j + 1) % 5];
  const A = tile[(i + 1) % 5];
  const B = tile[i];
  const ang = Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  return base.map(([x, y]) => [A[0] + (x - a[0]) * ca - (y - a[1]) * sa, A[1] + (x - a[0]) * sa + (y - a[1]) * ca]);
}

export function cairoPentagonalTilingSteps(): ShapeFrame[] {
  const tiles: Pt[][] = [cairoTile()];
  const seen = new Set<string>([centroid(tiles[0]).map((v) => v.toFixed(5)).join(",")]);
  for (let head = 0; head < tiles.length && tiles.length < 25; head++) {
    for (let i = 0; i < 5 && tiles.length < 25; i++) {
      const nt = cairoNeighbor(tiles[head], i);
      const key = centroid(nt).map((v) => v.toFixed(5)).join(",");
      if (!seen.has(key)) {
        seen.add(key);
        tiles.push(nt);
      }
    }
  }
  const patch = tiles.slice(0, 19);
  const map = fitMapper(patch.flat(), 6, 94, 6, 94);
  const draw = (list: Pt[][]) => list.map((t) => poly(t.map(map)));
  const single = fitMapper(cairoTile(), 18, 82, 14, 86);
  const v90 = map(tiles[0][2]);
  const v120 = map(tiles[0][3]);
  return [
    frame(
      [poly(cairoTile().map(single)), label(50, 94, "内角 120,120,90,120,90")],
      "タイルは正五角形ではなく、内角120°・120°・90°・120°・90°、辺は4本が長く1本が短い(比1:√3−1)五角形",
    ),
    frame(draw(tiles.slice(0, 6)), "5辺それぞれの向こう側に、向きを変えた同じ五角形がぴったり合う"),
    frame(draw(patch), "繰り返すと隙間なく平面を埋める。スナブ正方形タイリングの双対である"),
    frame(
      [...draw(patch), dot(v90, 2.2), dot(v120, 2.2), label(v90[0] + 5, v90[1] - 4, "90°×4"), label(v120[0] - 4, v120[1] - 5, "120°×3")],
      "頂点は2種類。90°の角が4枚集まる点と、120°の角が3枚集まる点で、どちらも360°になる",
    ),
  ];
}

/** 帽子タイルの13頂点(六角格子座標 (a,b) → (a+b/2, √3/2 b))。 */
const HAT_CORNERS: Pt[] = [
  [0, 0], [-1, -1], [0, -2], [2, -2], [2, -1], [4, -2], [5, -1],
  [4, 0], [3, 0], [2, 2], [0, 3], [0, 2], [-1, 2],
];
const hexPt = ([a, b]: Pt): Pt => [a + b / 2, (Math.sqrt(3) / 2) * b];
/** 帽子を構成する8枚の凧形(六角格子座標)。 */
const HAT_KITES: Pt[][] = [
  [[0, 0], [2, -1], [2, 0], [1, 1]],
  [[0, 0], [1, 1], [0, 2], [-1, 2]],
  [[0, 0], [-1, -1], [0, -2], [1, -2]],
  [[0, 0], [1, -2], [2, -2], [2, -1]],
  [[4, -2], [5, -1], [4, 0], [3, 0]],
  [[4, -2], [3, 0], [2, 0], [2, -1]],
  [[2, 2], [0, 3], [0, 2], [1, 1]],
  [[2, 2], [1, 1], [2, 0], [3, 0]],
];

export function einsteinTileSteps(): ShapeFrame[] {
  const hat = HAT_CORNERS.map(hexPt);
  const map = fitMapper(hat, 14, 86, 16, 84);
  const kites = HAT_KITES.map((k) => poly(k.map((p) => map(hexPt(p))), "guide"));
  const outline = [...hat.map(map), map(hat[0])];
  const mapL = fitMapper(hat, 4, 46, 24, 76);
  const mapR = fitMapper(hat, 54, 96, 24, 76, true);
  return [
    frame(kites, "六角格子の凧形の小片を8枚組み合わせる"),
    frame(
      [...kites, path(outline, "active"), ...hat.map((p) => dot(map(p), 1.2)), label(50, 94, "13辺の帽子型")],
      "輪郭は13辺の多角形(帽子)。辺の長さは単位で1、√3、2の3種類",
    ),
    frame(
      [poly(hat.map(mapL)), poly(hat.map(mapR), "guide"), label(25, 86, "帽子"), label(75, 86, "鏡像")],
      "帽子だけで平面を埋められるが、敷き詰めには裏返した鏡像のコピーも少数必要で、周期的な繰り返しには決してならない",
    ),
  ];
}

/** Tile(1,1) の骨格:帽子の辺の長さ1と√3をどちらも1にそろえた多角形(長い辺2は中点で分けて14頂点)。 */
function spectreSkeleton(): Pt[] {
  const hat = HAT_CORNERS.map(hexPt);
  const pts: Pt[] = [hat[0]];
  for (let i = 0; i < hat.length; i++) {
    const p = hat[i];
    const q = hat[(i + 1) % hat.length];
    const vx = q[0] - p[0];
    const vy = q[1] - p[1];
    const len = Math.hypot(vx, vy);
    const target = len > 1.9 ? 2 : 1;
    const next: Pt = [pts[pts.length - 1][0] + (vx / len) * target, pts[pts.length - 1][1] + (vy / len) * target];
    if (target === 2) {
      pts.push([(pts[pts.length - 1][0] + next[0]) / 2, (pts[pts.length - 1][1] + next[1]) / 2]);
    }
    if (i < hat.length - 1) pts.push(next);
  }
  return pts;
}

/** 各辺をS字型の曲線に置き換えた模式図の点列(180°回転で重なる曲線)。 */
function spectreCurve(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const vx = q[0] - p[0];
    const vy = q[1] - p[1];
    const len = Math.hypot(vx, vy);
    const nx = -vy / len;
    const ny = vx / len;
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const off = Math.sin(2 * Math.PI * t) * 0.09 * len;
      out.push([p[0] + vx * t + nx * off, p[1] + vy * t + ny * off]);
    }
  }
  out.push(out[0]);
  return out;
}

export function spectreTileSteps(): ShapeFrame[] {
  const skeleton = spectreSkeleton();
  const curve = spectreCurve(skeleton);
  const map = fitMapper(curve, 14, 86, 16, 84);
  const mapL = fitMapper(curve, 4, 46, 24, 76);
  const mapR = fitMapper(curve, 54, 96, 24, 76, true);
  return [
    frame(
      [poly(skeleton.map(map)), ...skeleton.map((p) => dot(map(p), 1.2)), label(50, 94, "Tile(1,1) 14頂点")],
      "骨格は辺の長さがすべて等しい14頂点の多角形Tile(1,1)。うち1つの内角は180°",
    ),
    frame(
      [path(curve.map(map), "active")],
      "各辺をS字型の曲線に置き換えたものがスペクター(曲線は模式図)。鏡像同士がかみ合わなくなる",
    ),
    frame(
      [path(curve.map(mapL), "active"), path(curve.map(mapR), "guide"), label(25, 86, "スペクター"), label(66, 86, "鏡像は使わない")],
      "鏡像のコピーは敷き詰めに現れず、同じ手性のコピーだけで平面を埋め、しかも非周期になる",
    ),
  ];
}

/** 内角の列から、辺の長さ1のタイルをタートル法で作る(数学座標)。 */
function girihTile(angles: number[], startDeg: number): Pt[] {
  const pts: Pt[] = [[0, 0]];
  let dir = (startDeg * Math.PI) / 180;
  for (let i = 0; i < angles.length - 1; i++) {
    pts.push([pts[i][0] + Math.cos(dir), pts[i][1] + Math.sin(dir)]);
    dir += ((180 - angles[i + 1]) * Math.PI) / 180;
  }
  return pts;
}

/** 辺ABの外側に、正n角形を1辺共有して付ける。 */
function polygonOnEdge(a: Pt, b: Pt, outward: Pt, n: number): Pt[] {
  const side = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const apothem = side / (2 * Math.tan(Math.PI / n));
  const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const olen = Math.hypot(outward[0], outward[1]);
  const center: Pt = [mid[0] + (outward[0] / olen) * apothem, mid[1] + (outward[1] / olen) * apothem];
  const va: Pt = [a[0] - center[0], a[1] - center[1]];
  const vb: Pt = [b[0] - center[0], b[1] - center[1]];
  const sign = Math.sign(va[0] * vb[1] - va[1] * vb[0]) || 1;
  return Array.from({ length: n }, (_, k) => {
    const ang = (sign * 2 * Math.PI * k) / n;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    return [center[0] + va[0] * ca - va[1] * sa, center[1] + va[0] * sa + va[1] * ca] as Pt;
  });
}

/** 組紐の線:各辺の中点から、辺と54°をなす2本の線分を内側へ引く(模式)。 */
function strapwork(pts: Pt[], len: number): ShapeElement[] {
  const c = centroid(pts);
  const els: ShapeElement[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let nx = c[0] - mid[0];
    let ny = c[1] - mid[1];
    const nl = Math.hypot(nx, ny);
    nx /= nl;
    ny /= nl;
    for (const s of [1, -1]) {
      const ang = (s * 36 * Math.PI) / 180; // 法線から36° = 辺から54°
      const dx = nx * Math.cos(ang) - ny * Math.sin(ang);
      const dy = nx * Math.sin(ang) + ny * Math.cos(ang);
      els.push(line(mid, [mid[0] + dx * len, mid[1] + dy * len], "active"));
    }
  }
  return els;
}

export function girihTilesSteps(): ShapeFrame[] {
  const defs: { name: string; angles: number[]; start: number }[] = [
    { name: "十角形", angles: Array(10).fill(144), start: 0 },
    { name: "五角形", angles: Array(5).fill(108), start: 0 },
    { name: "細長い六角形", angles: [72, 144, 144, 72, 144, 144], start: 0 },
    { name: "蝶ネクタイ形", angles: [72, 72, 216, 72, 72, 216], start: 0 },
    { name: "ひし形", angles: [72, 108, 72, 108], start: 0 },
  ];
  const row: ShapeElement[] = [];
  defs.forEach((d, i) => {
    const tile = girihTile(d.angles, d.start);
    // 全タイル共通の縮尺で描き、辺の長さが等しいことを図でも保つ
    const c = centroid(tile);
    const s = 4.6;
    row.push(poly(tile.map(([x, y]): Pt => [10 + i * 20 + (x - c[0]) * s, 46 - (y - c[1]) * s])));
    row.push(label(10 + i * 20, 72, d.name));
  });

  const side = 13;
  const decRadius = side / (2 * Math.sin(Math.PI / 10));
  const decagon = regular(10, 50, 50, decRadius, 18);
  const pentagons = decagon.map((a, i) => {
    const b = decagon[(i + 1) % 10];
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return polygonOnEdge(a, b, [mid[0] - 50, mid[1] - 50], 5);
  });
  const flower = [poly(decagon), ...pentagons.map((p) => poly(p, "guide"))];
  const straps = [...strapwork(decagon, side * 0.55), ...pentagons.flatMap((p) => strapwork(p, side * 0.45))];

  return [
    frame(row, "5種のタイル。すべての辺の長さが等しく、内角はすべて36°の倍数"),
    frame([poly(decagon)], "中心になる正十角形。内角は144°"),
    frame(
      [poly(decagon), ...pentagons.filter((_, i) => i % 2 === 0).map((p) => poly(p, "guide"))],
      "辺に正五角形を合わせていく(図は1つ置き)。すべての辺に付けると、頂点では144°+108°+108°=360°になる",
    ),
    frame(flower, "10辺すべてに正五角形が付いた花形。隣り合う五角形同士も辺を共有する"),
    frame(
      [...flower, ...straps],
      "各辺の中点を54°で横切る組紐の線(模式)を引くと、合わせ目で線がつながり星紋様が現れる",
    ),
  ];
}

export const ZUKAN4_S3_VISUALIZERS: Record<string, () => ShapeFrame[]> = {
  "regular-pentagon": regularPentagonSteps,
  "regular-hexagon": regularHexagonSteps,
  "regular-heptagon": regularHeptagonSteps,
  "regular-octagon": regularOctagonSteps,
  "regular-nonagon": regularNonagonSteps,
  "regular-decagon": regularDecagonSteps,
  "regular-dodecagon": regularDodecagonSteps,
  "convex-polygon": convexPolygonSteps,
  "concave-polygon": concavePolygonSteps,
  "equilateral-triangle": equilateralTriangleSteps,
  "isosceles-triangle": isoscelesTriangleSteps,
  "right-triangle": rightTriangleSteps,
  rhombus: rhombusSteps,
  trapezoid: trapezoidSteps,
  "kite-geometry": kiteSteps,
  parallelogram: parallelogramSteps,
  "cairo-pentagonal-tiling": cairoPentagonalTilingSteps,
  "einstein-tile": einsteinTileSteps,
  "spectre-tile": spectreTileSteps,
  "girih-tiles": girihTilesSteps,
};
