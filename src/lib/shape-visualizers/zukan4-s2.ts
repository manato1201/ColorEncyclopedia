import type { ShapeElement, ShapeFrame } from "./base.ts";
import {
  arcPts,
  circle,
  dist,
  dot,
  f1,
  frame,
  label,
  lerpPt,
  line,
  path,
  polar,
  poly,
  rect,
  regularPolygon,
  type Pt,
} from "./helpers.ts";

/**
 * zukan4 S2(作図・定理20件)のフレーム生成。
 * 交点・垂線の足・内心/外心/傍心・三等分線などは、すべて座標から実際に計算する。
 * 座標系は 0〜100(y は下向き)。
 */

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const scale = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k];
const unit = (a: Pt): Pt => scale(a, 1 / Math.hypot(a[0], a[1]));

/** 2直線 p-q と r-s の交点。 */
function intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt {
  const d1 = sub(q, p);
  const d2 = sub(s, r);
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  const t = ((r[0] - p[0]) * d2[1] - (r[1] - p[1]) * d2[0]) / den;
  return add(p, scale(d1, t));
}

/** 点 p から直線 a-b へ下ろした垂線の足。 */
function foot(p: Pt, a: Pt, b: Pt): Pt {
  const d = sub(b, a);
  const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1]);
  return add(a, scale(d, t));
}

/** 直線 p-q を両方向へ伸ばし、[lo,hi] の正方形で切り取った線分要素。 */
function extendedLine(p: Pt, q: Pt, state: "guide" | "active" | "final" = "guide", dashed = true): ShapeElement {
  const d = unit(sub(q, p));
  let a = add(p, scale(d, -200));
  let b = add(p, scale(d, 200));
  const lo = 2;
  const hi = 98;
  // Liang–Barsky で箱に切り取る
  const dir = sub(b, a);
  let t0 = 0;
  let t1 = 1;
  const ps = [-dir[0], dir[0], -dir[1], dir[1]];
  const qs = [a[0] - lo, hi - a[0], a[1] - lo, hi - a[1]];
  for (let i = 0; i < 4; i++) {
    if (Math.abs(ps[i]) < 1e-12) continue;
    const t = qs[i] / ps[i];
    if (ps[i] < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
  }
  a = add(a, scale(dir, t0));
  b = add(a, scale(dir, t1 - t0));
  return line(a, b, state, dashed);
}

/** 頂点 v で、辺 v→a と v→b の間に描く直角マーク。 */
function rightAngle(v: Pt, a: Pt, b: Pt, size = 4): ShapeElement {
  const u1 = scale(unit(sub(a, v)), size);
  const u2 = scale(unit(sub(b, v)), size);
  return path([add(v, u1), add(add(v, u1), u2), add(v, u2)], "guide");
}

/** 三角形の辺長 a=BC, b=CA, c=AB と面積・半周長。 */
function triMetrics(A: Pt, B: Pt, C: Pt) {
  const a = dist(B, C);
  const b = dist(C, A);
  const c = dist(A, B);
  const s = (a + b + c) / 2;
  const area = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2;
  return { a, b, c, s, area };
}

/** 外心と外接円半径。 */
function circumcenter(A: Pt, B: Pt, C: Pt): { O: Pt; R: number } {
  const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
  const a2 = A[0] ** 2 + A[1] ** 2;
  const b2 = B[0] ** 2 + B[1] ** 2;
  const c2 = C[0] ** 2 + C[1] ** 2;
  const O: Pt = [
    (a2 * (B[1] - C[1]) + b2 * (C[1] - A[1]) + c2 * (A[1] - B[1])) / d,
    (a2 * (C[0] - B[0]) + b2 * (A[0] - C[0]) + c2 * (B[0] - A[0])) / d,
  ];
  return { O, R: dist(O, A) };
}

const TRI: [Pt, Pt, Pt] = [
  [18, 78],
  [86, 70],
  [56, 16],
];
const triLabels = (A: Pt, B: Pt, C: Pt): ShapeElement[] => [
  label(A[0] - 5, A[1] + 4, "A"),
  label(B[0] + 3, B[1] + 4, "B"),
  label(C[0] - 2, C[1] - 4, "C"),
];

/** パップスの定理: 2直線上の3点ずつから作る3交点が一直線上に並ぶ。 */
export function pappusTheoremSteps(): ShapeFrame[] {
  const A: Pt = [14, 28];
  const B: Pt = [42, 20];
  const C: Pt = [72, 12];
  const A2: Pt = [20, 82];
  const B2: Pt = [50, 78];
  const C2: Pt = [80, 74];
  const P = intersect(A, B2, A2, B);
  const Q = intersect(A, C2, A2, C);
  const R = intersect(B, C2, B2, C);
  const base: ShapeElement[] = [
    extendedLine(A, C, "guide", false),
    extendedLine(A2, C2, "guide", false),
    ...[A, B, C, A2, B2, C2].map((p) => dot(p, "active", 1.6)),
    label(A[0] - 4, A[1] - 3, "A"),
    label(B[0] - 2, B[1] - 4, "B"),
    label(C[0] + 3, C[1] - 2, "C"),
    label(A2[0] - 6, A2[1] + 5, "A'"),
    label(B2[0] - 2, B2[1] + 6, "B'"),
    label(C2[0] + 3, C2[1] + 5, "C'"),
  ];
  const cross1 = [line(A, B2, "guide"), line(A2, B, "guide")];
  const cross2 = [line(A, C2, "guide"), line(A2, C, "guide")];
  const cross3 = [line(B, C2, "guide"), line(B2, C, "guide")];
  return [
    frame(base, "2本の直線上に、それぞれ3点 A,B,C と A',B',C' を取る"),
    frame(
      [...base, ...cross1, dot(P, "final", 1.8), label(P[0] - 6, P[1] - 3, "P")],
      "AB' と A'B の交点を P とする",
    ),
    frame(
      [...base, ...cross1, ...cross2, dot(P, "final", 1.8), dot(Q, "final", 1.8), label(Q[0] - 2, Q[1] - 4, "Q")],
      "AC' と A'C の交点を Q とする",
    ),
    frame(
      [
        ...base,
        ...cross1,
        ...cross2,
        ...cross3,
        dot(P, "final", 1.8),
        dot(Q, "final", 1.8),
        dot(R, "final", 1.8),
        label(P[0] - 6, P[1] - 3, "P"),
        label(Q[0] - 2, Q[1] - 4, "Q"),
        label(R[0] + 3, R[1] - 3, "R"),
        extendedLine(P, R, "active", false),
      ],
      "BC' と B'C の交点 R も、P・Q と同じ直線(パップス線)の上に乗る。射影幾何の基本定理の1つ",
    ),
  ];
}

/** デザルグの定理: 対応頂点を結ぶ直線が1点で交われば、対応辺の交点は一直線上。
 * 2三角形と交点 P・Q・R が互いに離れる配置(座標探索で選定)。 */
export function desarguesTheoremSteps(): ShapeFrame[] {
  const O: Pt = [43.6, 27.9];
  const T: Pt[] = [
    [20.2, 92.4],
    [78.5, 65],
    [71.2, 34],
  ];
  const factors = [0.4, -0.2, -1.14];
  const T2 = T.map((p, i) => add(O, scale(sub(p, O), factors[i])));
  const X = intersect(T[0], T[1], T2[0], T2[1]);
  const Y = intersect(T[1], T[2], T2[1], T2[2]);
  const Z = intersect(T[2], T[0], T2[2], T2[0]);
  const tri1 = poly(T, "final");
  const tri2 = poly(T2, "active");
  const rays = T.map((p, i) => line(T2[i], p, "guide", true));
  // 対応辺の延長は交点までの区間だけ破線で引く(枠いっぱいの延長線で網状にしない)
  const extP = [line(T2[0], X, "guide", true)];
  const extQ = [line(T[2], Y, "guide", true), line(T2[1], Y, "guide", true)];
  const extR = [line(T2[0], Z, "guide", true)];
  const labels: ShapeElement[] = [
    label(13, 95, "A"),
    label(82, 68, "B"),
    label(75, 32, "C"),
    label(28, 60, "A'"),
    label(39, 18, "B'"),
    label(5, 18, "C'"),
  ];
  const pqr: ShapeElement[] = [
    dot(X, "final", 1.8),
    dot(Y, "final", 1.8),
    dot(Z, "final", 1.8),
    label(24, 84, "P"),
    label(71, 17, "Q"),
    label(36, 70, "R"),
  ];
  return [
    frame([tri1, tri2, ...labels], "2つの三角形 ABC と A'B'C' を置く"),
    frame(
      [tri1, tri2, ...rays, dot(O, "final", 1.8), label(47, 25, "O"), ...labels],
      "対応する頂点を結ぶ AA'・BB'・CC' は、すべて1点 O を通る(点に関して透視的)",
    ),
    frame(
      [tri1, tri2, ...extP, dot(X, "final", 1.8), label(24, 84, "P"), ...labels],
      "対応する辺 AB と A'B' を伸ばすと点 P で交わる",
    ),
    frame(
      [
        tri1,
        tri2,
        ...rays,
        ...extP,
        ...extQ,
        ...extR,
        dot(O, "guide", 1.5),
        label(47, 25, "O"),
        line(lerpPt(X, Y, -0.06), lerpPt(X, Y, 1.06), "active"),
        ...pqr,
        ...labels,
      ],
      "BC と B'C' の交点 Q、CA と C'A' の交点 R も、P と同じ直線(デザルグ軸)の上に並ぶ。逆も成り立つ",
    ),
  ];
}

/** パスカルの定理: 円に内接する六角形の対辺の交点3つが一直線上。
 * 頂点が密集せず、交点 P・Q・R が縦に離れる配置(座標探索で選定)。 */
export function pascalTheoremSteps(): ShapeFrame[] {
  const O: Pt = [53.5, 50.2];
  const r = 26.4;
  const angs = [92, 121, 151, 280, 32, 62];
  const P = angs.map((a) => polar(O[0], O[1], r, a));
  const X = intersect(P[0], P[1], P[3], P[4]);
  const Y = intersect(P[1], P[2], P[4], P[5]);
  const Z = intersect(P[2], P[3], P[5], P[0]);
  const ring = path(arcPts(O[0], O[1], r, 0, 360, 90), "guide");
  const hex = poly(P, "final");
  // 頂点ラベルはパスカル線(右側の縦線)と重ならない位置に個別配置
  const labels: ShapeElement[] = [
    label(72, 50, "A"),
    label(70, 67, "B"),
    label(64, 80, "C"),
    label(20, 48, "D"),
    label(61, 24, "E"),
    label(69, 41, "F"),
  ];
  const dots = P.map((p) => dot(p, "active", 1.5));
  // 対辺の延長は交点までの区間だけ破線で引く
  const extP = [line(P[0], X, "guide", true), line(P[4], X, "guide", true)];
  const extQ = [line(P[1], Y, "guide", true), line(P[5], Y, "guide", true)];
  const extR = [line(P[2], Z, "guide", true), line(P[0], Z, "guide", true)];
  return [
    frame([ring, hex, ...dots, ...labels], "円に内接する六角形 ABCDEF を描く(円錐曲線でも成り立つ)"),
    frame(
      [ring, hex, ...extP, dot(X, "final", 1.8), label(83, 15, "P"), ...dots, ...labels],
      "対辺 AB と DE を伸ばした交点を P とする",
    ),
    frame(
      [
        ring,
        hex,
        ...extP,
        ...extQ,
        dot(X, "final", 1.8),
        dot(Y, "final", 1.8),
        label(83, 15, "P"),
        label(83, 48, "Q"),
        ...dots,
        ...labels,
      ],
      "対辺 BC と EF の交点を Q とする",
    ),
    frame(
      [
        ring,
        hex,
        ...extP,
        ...extQ,
        ...extR,
        line(lerpPt(X, Z, -0.05), lerpPt(X, Z, 1.05), "active"),
        dot(X, "final", 1.8),
        dot(Y, "final", 1.8),
        dot(Z, "final", 1.8),
        label(83, 15, "P"),
        label(83, 48, "Q"),
        label(82, 92, "R"),
        ...dots,
        ...labels,
      ],
      "対辺 CD と FA の交点 R も、P・Q と同じ直線(パスカル線)の上に乗る",
    ),
  ];
}

/** ブリアンションの定理: 円に外接する六角形の対角線3本が1点で交わる(パスカルの双対)。 */
export function brianchonTheoremSteps(): ShapeFrame[] {
  const O: Pt = [50, 52];
  const r = 30;
  const angs = [0, 50, 115, 180, 240, 305];
  const tp = angs.map((a) => polar(O[0], O[1], r, a));
  // 隣り合う接線同士の交点が六角形の頂点
  const V = tp.map((p, i) => {
    const q = tp[(i + 1) % 6];
    const d1: Pt = [-(p[1] - O[1]), p[0] - O[0]];
    const d2: Pt = [-(q[1] - O[1]), q[0] - O[0]];
    return intersect(p, add(p, d1), q, add(q, d2));
  });
  const center = intersect(V[0], V[3], V[1], V[4]);
  const ring = path(arcPts(O[0], O[1], r, 0, 360, 90), "guide");
  const hex = poly(V, "final");
  const names = ["A", "B", "C", "D", "E", "F"];
  const labels = V.map((p, i) => label(p[0] + (p[0] >= O[0] ? 3 : -6), p[1] + 2, names[i]));
  const touch = tp.map((p) => dot(p, "guide", 1.3));
  return [
    frame([ring, ...touch], "円のまわりに6本の接線を引く準備として、接点を6つ取る"),
    frame([ring, hex, ...touch, ...labels], "隣り合う接線の交点を頂点とする、円に外接する六角形 ABCDEF ができる"),
    frame(
      [ring, hex, line(V[0], V[3], "active"), line(V[1], V[4], "active"), ...labels],
      "向かい合う頂点を結ぶ対角線 AD と BE を引く",
    ),
    frame(
      [
        ring,
        hex,
        line(V[0], V[3], "active"),
        line(V[1], V[4], "active"),
        line(V[2], V[5], "active"),
        dot(center, "final", 1.9),
        label(center[0] + 3, center[1] - 3, "P"),
        ...labels,
      ],
      "3本目の対角線 CF も、AD・BE と同じ1点 P を通る。パスカルの定理の双対にあたる",
    ),
  ];
}

/** モーリーの定理: 内角の三等分線の交点が正三角形を作る。 */
export function morleyTheoremSteps(): ShapeFrame[] {
  const A: Pt = [18, 78];
  const B: Pt = [86, 72];
  const C: Pt = [54, 14];
  // 頂点 v で、辺 v→main に近い側の三等分線の向きの点
  const trisector = (v: Pt, main: Pt, other: Pt): Pt => {
    const a1 = Math.atan2(main[1] - v[1], main[0] - v[0]);
    const a2 = Math.atan2(other[1] - v[1], other[0] - v[0]);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    const a = a1 + diff / 3;
    return [v[0] + Math.cos(a), v[1] + Math.sin(a)];
  };
  const Pa = intersect(B, trisector(B, C, A), C, trisector(C, B, A));
  const Pb = intersect(C, trisector(C, A, B), A, trisector(A, C, B));
  const Pc = intersect(A, trisector(A, B, C), B, trisector(B, A, C));
  const side = dist(Pa, Pb);
  const tri = poly([A, B, C], "final");
  const rays: ShapeElement[] = [
    line(A, lerpPt(A, Pc, 1.3), "guide"),
    line(A, lerpPt(A, Pb, 1.3), "guide"),
    line(B, lerpPt(B, Pc, 1.3), "guide"),
    line(B, lerpPt(B, Pa, 1.3), "guide"),
    line(C, lerpPt(C, Pb, 1.3), "guide"),
    line(C, lerpPt(C, Pa, 1.3), "guide"),
  ];
  return [
    frame([tri, ...triLabels(A, B, C)], "形の決まっていない、ふつうの三角形 ABC から始める"),
    frame(
      [tri, ...rays, ...triLabels(A, B, C)],
      "3つの内角を、それぞれ3等分する線(三等分線)を引く。角の三等分は定規とコンパスでは一般に作図できないが、線そのものは存在する",
    ),
    frame(
      [
        tri,
        ...rays,
        dot(Pa, "active", 1.7),
        dot(Pb, "active", 1.7),
        dot(Pc, "active", 1.7),
        ...triLabels(A, B, C),
      ],
      "各辺に近い2本の三等分線の交点を3つ取る",
    ),
    frame(
      [
        tri,
        ...rays,
        poly([Pa, Pb, Pc], "final"),
        dot(Pa, "final", 1.6),
        dot(Pb, "final", 1.6),
        dot(Pc, "final", 1.6),
        label(44, 92, `一辺 ${f1(side)}`),
        ...triLabels(A, B, C),
      ],
      `3つの交点を結ぶと、必ず正三角形になる(3辺とも ${f1(side)})。もとの三角形がどんな形でも成り立つ`,
    ),
  ];
}

/** オイラー線: 外心・重心・九点円の中心・垂心が一直線上、比 1:2。
 * OH が長く O・G・N・H が離れる鋭角三角形を使う(座標探索で選定)。 */
export function eulerLineSteps(): ShapeFrame[] {
  const A: Pt = [8, 90];
  const B: Pt = [90, 79];
  const C: Pt = [76, 16];
  const { O, R } = circumcenter(A, B, C);
  const G: Pt = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
  const H: Pt = [A[0] + B[0] + C[0] - 2 * O[0], A[1] + B[1] + C[1] - 2 * O[1]];
  const N = lerpPt(O, H, 0.5);
  const tri = poly([A, B, C], "final");
  const og = dist(O, G);
  const gh = dist(G, H);
  const triLab: ShapeElement[] = [label(11, 95, "A"), label(93, 76, "B"), label(79, 14, "C")];
  // 外接円は半径が大きく枠からはみ出すので、枠内に入る弧だけを連続区間ごとに描く
  const circumArcs: ShapeElement[] = [];
  {
    let run: Pt[] = [];
    for (const p of arcPts(O[0], O[1], R, 0, 360, 180)) {
      if (p[0] >= 0 && p[0] <= 100 && p[1] >= 0 && p[1] <= 100) run.push(p);
      else if (run.length > 1) {
        circumArcs.push(path(run, "guide"));
        run = [];
      } else run = [];
    }
    if (run.length > 1) circumArcs.push(path(run, "guide"));
  }
  // O・G・N・H のラベルは直線の上下に振り分けて重ねない
  const labO = label(38, 52, "O");
  const labG = label(56, 70, "G");
  const labN = label(63, 58, "N");
  const labH = label(77, 80, "H");
  return [
    frame([tri, ...triLab], "三角形 ABC を置く"),
    frame(
      [
        tri,
        ...circumArcs,
        dot(O, "active", 1.8),
        labO,
        dot(G, "active", 1.8),
        labG,
        ...triLab,
      ],
      "外心 O(外接円の中心)と重心 G(中線の交点)を取る",
    ),
    frame(
      [
        tri,
        line(A, foot(A, B, C), "guide"),
        line(B, foot(B, C, A), "guide"),
        line(C, foot(C, A, B), "guide"),
        dot(H, "active", 1.8),
        labH,
        dot(O, "guide", 1.5),
        labO,
        dot(G, "guide", 1.5),
        labG,
        ...triLab,
      ],
      "垂心 H(3本の高さの交点)を取る",
    ),
    frame(
      [
        tri,
        // オイラー線は O-H の区間を少し伸ばしただけにし、枠いっぱいに引かない
        line(lerpPt(O, H, -0.22), lerpPt(O, H, 1.08), "active"),
        dot(O, "final", 1.8),
        dot(G, "final", 1.8),
        dot(N, "final", 1.6),
        dot(H, "final", 1.8),
        labO,
        labG,
        labN,
        labH,
        label(6, 12, `OG=${f1(og)} GH=${f1(gh)} (1:2)`),
        ...triLab,
      ],
      `O・G・N(九点円の中心)・H は一直線上に並び、OG:GH=1:2(${f1(og)}:${f1(gh)})。この直線がオイラー線`,
    ),
  ];
}

/** 垂足三角形: 点から3辺へ下ろした垂線の足を結ぶ。外接円上ではシムソン線。 */
export function pedalTriangleSteps(): ShapeFrame[] {
  const [A, B, C] = TRI;
  const { O, R } = circumcenter(A, B, C);
  const P: Pt = [52, 54];
  const feet = [foot(P, B, C), foot(P, C, A), foot(P, A, B)];
  const P2 = polar(O[0], O[1], R, 270);
  const feet2 = [foot(P2, B, C), foot(P2, C, A), foot(P2, A, B)];
  const tri = poly([A, B, C], "final");
  const dropLines = (p: Pt, fs: Pt[]) => fs.map((f) => line(p, f, "guide"));
  return [
    frame([tri, dot(P, "active", 1.8), label(P[0] + 3, P[1] - 3, "P"), ...triLabels(A, B, C)], "三角形 ABC と、内部の点 P を取る"),
    frame(
      [
        tri,
        ...dropLines(P, feet),
        ...feet.map((f) => dot(f, "active", 1.6)),
        rightAngle(feet[0], P, B),
        rightAngle(feet[2], P, A),
        dot(P, "active", 1.8),
        label(P[0] + 3, P[1] - 3, "P"),
        ...triLabels(A, B, C),
      ],
      "P から3辺へ垂線を下ろし、足を3つ取る",
    ),
    frame(
      [
        tri,
        ...dropLines(P, feet),
        poly(feet, "active"),
        ...feet.map((f) => dot(f, "final", 1.6)),
        dot(P, "active", 1.8),
        label(P[0] + 3, P[1] - 3, "P"),
        ...triLabels(A, B, C),
      ],
      "3つの足を結んだ三角形が、P の垂足三角形",
    ),
    frame(
      [
        tri,
        path(arcPts(O[0], O[1], R, 0, 360, 90), "guide"),
        ...dropLines(P2, feet2),
        extendedLine(feet2[0], feet2[2], "active", false),
        ...feet2.map((f) => dot(f, "final", 1.6)),
        dot(P2, "active", 1.8),
        label(P2[0] - 6, P2[1] - 3, "P"),
        ...triLabels(A, B, C),
      ],
      "P が外接円の上に来ると、3つの足は一直線上に並ぶ(シムソン線)。垂足三角形が線につぶれる特別な場合",
    ),
  ];
}

/** アポロニウスの円: 2点からの距離の比が一定の点の軌跡。 */
export function apolloniusCircleSteps(): ShapeFrame[] {
  const A: Pt = [16, 55];
  const B: Pt = [52, 55];
  const k = 2;
  // PA:PB = k:1。内分点と外分点が直径の両端
  const inner: Pt = [(A[0] + k * B[0]) / (1 + k), 55];
  const outer: Pt = [(-A[0] + k * B[0]) / (k - 1), 55];
  const center = lerpPt(inner, outer, 0.5);
  const r = dist(inner, outer) / 2;
  const samples = [40, 140, 230, 320].map((deg) => polar(center[0], center[1], r, deg));
  const base: ShapeElement[] = [
    line(A, B, "guide"),
    dot(A, "active", 1.8),
    dot(B, "active", 1.8),
    label(A[0] - 5, A[1] + 5, "A"),
    label(B[0] - 2, B[1] + 6, "B"),
  ];
  return [
    frame(base, "2点 A・B を固定し、PA:PB=2:1 になる点 P を探す"),
    frame(
      [
        ...base,
        dot(inner, "final", 1.8),
        dot(outer, "final", 1.8),
        label(inner[0] - 8, inner[1] - 5, "内分点"),
        label(outer[0] - 8, outer[1] + 6, "外分点"),
      ],
      `直線 AB 上で比が2:1になるのは、内分点(x=${f1(inner[0])})と外分点(x=${f1(outer[0])})の2つだけ`,
    ),
    frame(
      [
        ...base,
        circle(center[0], center[1], r, "final"),
        dot(center, "guide", 1.5),
        label(center[0] - 2, center[1] - r - 3, `半径 ${f1(r)}`),
      ],
      "内分点と外分点を直径の両端とする円が、比2:1の点すべての軌跡(アポロニウスの円)",
    ),
    frame(
      [
        ...base,
        circle(center[0], center[1], r, "guide"),
        ...samples.flatMap((p) => [line(p, A, "guide"), line(p, B, "guide"), dot(p, "final", 1.6)]),
        label(8, 10, `PA:PB=${f1(dist(samples[0], A))}:${f1(dist(samples[0], B))} など`),
      ],
      "円周上のどの点でも、A までの距離は B までの距離のちょうど2倍になる",
    ),
  ];
}

/** 角の三等分: 一般の角は定規とコンパスでは三等分できない。 */
export function angleTrisectionSteps(): ShapeFrame[] {
  const O: Pt = [22, 78];
  const len = 62;
  const ray = (degFromHorizontal: number): Pt => {
    const a = (degFromHorizontal * Math.PI) / 180;
    return [O[0] + len * Math.cos(a), O[1] - len * Math.sin(a)];
  };
  const base: ShapeElement[] = [
    line(O, ray(0), "final"),
    line(O, ray(60), "final"),
    path(arcPts(O[0], O[1], 26, 30, 90, 24), "guide"),
    dot(O, "active", 1.8),
    label(O[0] - 6, O[1] + 5, "O"),
    label(52, 62, "60°"),
  ];
  return [
    frame(base, "60°の角を置く。これを定規(目盛りなし)とコンパスだけで3等分できるか"),
    frame(
      [...base, line(O, ray(30), "guide", true), label(66, 46, "30°")],
      "2等分はできる。角の二等分線は基本作図の1つで、30°が得られる",
    ),
    frame(
      [
        ...base,
        line(O, ray(20), "active", true),
        line(O, ray(40), "active", true),
        label(84, 52, "20°"),
        label(74, 34, "40°"),
      ],
      "目標は20°と40°の線(破線)。しかし60°の三等分は、定規とコンパスでは不可能だと証明されている",
    ),
    frame(
      [
        ...base,
        line(O, ray(20), "active", true),
        line(O, ray(40), "active", true),
        label(34, 16, "cos20°: 次数3"),
        label(34, 24, "作図可能は2の累乗次数"),
      ],
      "cos20°は 8x³−6x−1=0 の解で次数3。作図可能な数の次数は2の累乗でなければならないため、届かない(目盛り付き定規など道具を変えれば可能)",
    ),
  ];
}

/** 立方体倍積問題: 体積2倍の立方体の一辺 ∛2 は作図できない。 */
export function doublingCubeSteps(): ShapeFrame[] {
  const cube = (x: number, y: number, side: number, state: "guide" | "active" | "final"): ShapeElement[] => {
    const d = side * 0.38;
    const front: Pt[] = [
      [x, y],
      [x + side, y],
      [x + side, y + side],
      [x, y + side],
    ];
    const back = front.map((p): Pt => [p[0] + d, p[1] - d]);
    return [
      poly(front, state),
      poly(back, state),
      ...front.map((p, i) => line(p, back[i], state)),
    ];
  };
  const s1 = 26;
  const s2 = s1 * Math.cbrt(2);
  return [
    frame(
      [...cube(14, 52, s1, "final"), label(16, 90, "一辺 1"), label(14, 36, "体積 1")],
      "一辺1の立方体(体積1)から始める。体積がちょうど2倍の立方体を作図できるか",
    ),
    frame(
      [
        ...cube(8, 56, s1, "guide"),
        ...cube(52, 44, s2, "active"),
        label(10, 92, "一辺 1"),
        label(54, 92, `一辺 ${Math.cbrt(2).toFixed(2)}`),
      ],
      `体積2倍には一辺 ∛2≈${Math.cbrt(2).toFixed(3)} が必要。一辺は約26%長くなるだけ`,
    ),
    frame(
      [
        // 最終フレームも立方体のまま比べ、下の数直線で ∛2 の位置を示す
        ...cube(8, 42, 23, "guide"),
        ...cube(54, 38, 23 * Math.cbrt(2), "active"),
        label(10, 28, "体積 1"),
        label(10, 72, "一辺 1"),
        label(56, 22, "体積 2"),
        label(54, 74, `一辺 ∛2≈${Math.cbrt(2).toFixed(2)}`),
        label(6, 12, "x³=2 の解 ∛2 は次数3"),
        // 数直線 0..2(x=14..86)。作図できる √2 と並べて ∛2 の位置を示す
        line([14, 88], [86, 88], "guide"),
        line([14, 85], [14, 91], "guide"),
        line([50, 85], [50, 91], "guide"),
        line([86, 85], [86, 91], "guide"),
        line([14 + 36 * Math.SQRT2, 85], [14 + 36 * Math.SQRT2, 91], "guide"),
        line([14 + 36 * Math.cbrt(2), 83], [14 + 36 * Math.cbrt(2), 91], "active"),
        label(13, 96, "0"),
        label(49, 96, "1"),
        label(85, 96, "2"),
        label(63, 96, "√2"),
        label(56, 82, "∛2"),
      ],
      "∛2 は x³−2=0 の解で次数3。2の累乗次数でないため、定規とコンパスでは作図できない(円錐曲線を使えば可能)",
    ),
  ];
}

/** 円積問題: 円と同面積の正方形の一辺 r√π は作図できない。 */
export function squaringCircleSteps(): ShapeFrame[] {
  const O: Pt = [27, 52];
  const r = 24;
  const side = r * Math.sqrt(Math.PI);
  const area = Math.PI * r * r;
  return [
    frame(
      [circle(O[0], O[1], r, "final"), line(O, [O[0] + r, O[1]], "guide"), dot(O, "active", 1.6), label(O[0] + 8, O[1] - 3, `r=${r}`)],
      `半径 ${r} の円。面積は πr²≈${f1(area)}`,
    ),
    frame(
      [
        circle(O[0], O[1], r, "guide"),
        rect(54, 52 - side / 2, side, side, "active"),
        label(54, 52 - side / 2 - 4, `一辺 r√π≈${f1(side)}`),
      ],
      `同じ面積の正方形の一辺は r√π≈${f1(side)}`,
    ),
    frame(
      [
        circle(O[0], O[1], r, "guide"),
        rect(54, 52 - side / 2, side, side, "active"),
        label(24, 12, "πは超越数"),
        label(24, 20, "√πは作図不可"),
      ],
      "πは代数方程式の解にならない超越数(リンデマン、1882年)。そのため √π は定規とコンパスで作図できず、円積は不可能",
    ),
  ];
}

/** 作図可能な正多角形: ガウス–ヴァンツェルの定理。 */
export function constructiblePolygonSteps(): ShapeFrame[] {
  const gon = (n: number, state: "guide" | "active" | "final") =>
    poly(regularPolygon(50, 54, 36, n), state);
  const dotsOf = (n: number) => regularPolygon(50, 54, 36, n).map((p) => dot(p, "active", 1.4));
  return [
    frame(
      [circle(50, 54, 36, "guide"), gon(5, "final"), ...dotsOf(5), label(44, 10, "正五角形")],
      "正五角形は作図できる。√5 を含む長さが定規とコンパスで作れるため",
    ),
    frame(
      [circle(50, 54, 36, "guide"), gon(17, "final"), ...dotsOf(17), label(42, 10, "正十七角形")],
      "正十七角形も作図できる(ガウス、1796年)。17はフェルマー素数 2^(2²)+1",
    ),
    frame(
      [circle(50, 54, 36, "guide"), gon(7, "active"), ...dotsOf(7), label(44, 10, "正七角形")],
      "正七角形は作図できない(図は座標で描いた模式)。7はフェルマー素数でないため",
    ),
    frame(
      [
        gon(15, "final"),
        ...dotsOf(15),
        label(16, 10, "n=2^k×フェルマー素数の積"),
        label(30, 96, "可: 3,4,5,6,8,10,15,17…"),
      ],
      "作図できるのは、辺の数 n が「2の累乗×異なるフェルマー素数の積」のときだけ(ガウス–ヴァンツェル)。正十五角形(3×5)も作図できる",
    ),
  ];
}

/** 垂直二等分線: 等距離の点の軌跡、作図手順。 */
export function perpendicularBisectorSteps(): ShapeFrame[] {
  const A: Pt = [22, 58];
  const B: Pt = [78, 58];
  const r = 40;
  const h = Math.sqrt(r * r - (dist(A, B) / 2) ** 2);
  const P: Pt = [50, 58 - h];
  const Q: Pt = [50, 58 + h];
  const M = lerpPt(A, B, 0.5);
  const base: ShapeElement[] = [
    line(A, B, "final"),
    dot(A, "active", 1.8),
    dot(B, "active", 1.8),
    label(A[0] - 5, A[1] + 5, "A"),
    label(B[0] + 3, B[1] + 5, "B"),
  ];
  return [
    frame(base, `線分 AB(長さ ${f1(dist(A, B))})を置く`),
    frame(
      [
        ...base,
        path(arcPts(A[0], A[1], r, 30, 150, 32), "guide"),
        path(arcPts(B[0], B[1], r, 210, 330, 32), "guide"),
        label(38, 12, `半径 ${r}`),
      ],
      "A と B を中心に、AB の半分より長い同じ半径で円弧を描く",
    ),
    frame(
      [
        ...base,
        path(arcPts(A[0], A[1], r, 30, 150, 32), "guide"),
        path(arcPts(B[0], B[1], r, 210, 330, 32), "guide"),
        dot(P, "active", 1.8),
        dot(Q, "active", 1.8),
        label(P[0] + 3, P[1] + 2, "P"),
        label(Q[0] + 3, Q[1] + 2, "Q"),
      ],
      "2つの円弧の交点 P・Q は、どちらも A・B から等しい距離にある",
    ),
    frame(
      [
        ...base,
        line(P, Q, "active"),
        dot(P, "guide", 1.5),
        dot(Q, "guide", 1.5),
        dot(M, "final", 1.8),
        label(M[0] + 3, M[1] + 6, "M"),
        rightAngle(M, B, P),
        label(56, 30, "AM=MB"),
      ],
      "P と Q を結ぶ直線が垂直二等分線。中点 M を通り、AB と直角に交わる",
    ),
  ];
}

/** 外接円: 垂直二等分線の交点が中心、R=abc/(4Δ)。 */
export function circumcircleSteps(): ShapeFrame[] {
  const [A, B, C] = TRI;
  const { O, R } = circumcenter(A, B, C);
  const { a, b, c, area } = triMetrics(A, B, C);
  const tri = poly([A, B, C], "final");
  const bisectors: ShapeElement[] = [
    extendedLine(lerpPt(B, C, 0.5), O),
    extendedLine(lerpPt(C, A, 0.5), O),
    extendedLine(lerpPt(A, B, 0.5), O),
  ];
  return [
    frame([tri, ...triLabels(A, B, C)], "三角形 ABC を置く"),
    frame(
      [tri, ...bisectors, dot(O, "active", 1.8), label(O[0] - 6, O[1] + 5, "O"), ...triLabels(A, B, C)],
      "3辺の垂直二等分線は1点 O(外心)で交わる",
    ),
    frame(
      [
        tri,
        circle(O[0], O[1], R, "active"),
        line(O, A, "guide"),
        line(O, B, "guide"),
        line(O, C, "guide"),
        dot(O, "final", 1.8),
        label(O[0] - 6, O[1] + 5, "O"),
        label(8, 10, "OA=OB=OC"),
        ...triLabels(A, B, C),
      ],
      `O から3頂点までの距離は等しく、半径 ${f1(R)} の円が3頂点を通る(外接円)`,
    ),
    frame(
      [
        tri,
        circle(O[0], O[1], R, "guide"),
        dot(O, "final", 1.8),
        label(8, 10, `R=abc/(4Δ)=${f1((a * b * c) / (4 * area))}`),
        ...triLabels(A, B, C),
      ],
      `半径は辺の長さと面積から R=abc/(4Δ)≈${f1((a * b * c) / (4 * area))} と求まる。鈍角三角形では O は三角形の外に出る`,
    ),
  ];
}

/** 内接円: 角の二等分線の交点が中心、r=Δ/s。 */
export function incircleSteps(): ShapeFrame[] {
  const [A, B, C] = TRI;
  const { a, b, c, s, area } = triMetrics(A, B, C);
  const I: Pt = [
    (a * A[0] + b * B[0] + c * C[0]) / (a + b + c),
    (a * A[1] + b * B[1] + c * C[1]) / (a + b + c),
  ];
  const r = area / s;
  const touches = [foot(I, B, C), foot(I, C, A), foot(I, A, B)];
  const tri = poly([A, B, C], "final");
  return [
    frame([tri, ...triLabels(A, B, C)], "三角形 ABC を置く"),
    frame(
      [
        tri,
        line(A, I, "guide"),
        line(B, I, "guide"),
        line(C, I, "guide"),
        dot(I, "active", 1.8),
        label(I[0] + 3, I[1] + 5, "I"),
        ...triLabels(A, B, C),
      ],
      "3つの角の二等分線は1点 I(内心)で交わる",
    ),
    frame(
      [
        tri,
        ...touches.map((t) => line(I, t, "guide")),
        ...touches.map((t) => dot(t, "active", 1.5)),
        rightAngle(touches[0], I, B),
        dot(I, "active", 1.8),
        label(I[0] + 3, I[1] + 5, "I"),
        label(8, 10, `距離=${f1(r)}`),
        ...triLabels(A, B, C),
      ],
      `I から3辺へ下ろした垂線の長さはすべて等しく ${f1(r)}`,
    ),
    frame(
      [
        tri,
        circle(I[0], I[1], r, "active"),
        ...touches.map((t) => dot(t, "final", 1.5)),
        dot(I, "final", 1.8),
        label(I[0] + 3, I[1] + 5, "I"),
        label(8, 10, `r=Δ/s=${f1(r)}`),
        ...triLabels(A, B, C),
      ],
      `I を中心とする半径 ${f1(r)} の円が、3辺すべてに接する(内接円)。半径は r=Δ/s(面積÷半周長)`,
    ),
  ];
}

/** 傍接円: 1辺と他の2辺の延長に接する円、傍心と半径 Δ/(s−a)。 */
export function excircleSteps(): ShapeFrame[] {
  const A: Pt = [50, 8];
  const B: Pt = [34, 36];
  const C: Pt = [66, 36];
  const { a, b, c, s, area } = triMetrics(A, B, C);
  const Ia: Pt = [
    (-a * A[0] + b * B[0] + c * C[0]) / (-a + b + c),
    (-a * A[1] + b * B[1] + c * C[1]) / (-a + b + c),
  ];
  const ra = area / (s - a);
  const touches = [foot(Ia, B, C), foot(Ia, C, A), foot(Ia, A, B)];
  const tri = poly([A, B, C], "final");
  const labels: ShapeElement[] = [
    label(A[0] - 2, A[1] - 3, "A"),
    label(B[0] - 6, B[1] + 2, "B"),
    label(C[0] + 3, C[1] + 2, "C"),
  ];
  return [
    frame([tri, ...labels], "三角形 ABC を置く。辺 BC の向かい側に、3辺(の延長)に接する円を探す"),
    frame(
      [
        tri,
        extendedLine(A, B),
        extendedLine(A, C),
        line(A, Ia, "guide"),
        dot(Ia, "active", 1.8),
        label(Ia[0] + 3, Ia[1] + 2, "Ia"),
        ...labels,
      ],
      "A の内角の二等分線と、B・C の外角の二等分線は1点 Ia(傍心)で交わる",
    ),
    frame(
      [
        tri,
        extendedLine(A, B),
        extendedLine(A, C),
        ...touches.map((t) => line(Ia, t, "guide")),
        ...touches.map((t) => dot(t, "active", 1.5)),
        dot(Ia, "active", 1.8),
        label(Ia[0] + 3, Ia[1] + 2, "Ia"),
        label(8, 14, `距離=${f1(ra)}`),
        ...labels,
      ],
      `Ia から直線 BC・CA・AB までの距離はすべて等しく ${f1(ra)}`,
    ),
    frame(
      [
        tri,
        extendedLine(A, B),
        extendedLine(A, C),
        circle(Ia[0], Ia[1], ra, "active"),
        ...touches.map((t) => dot(t, "final", 1.5)),
        dot(Ia, "final", 1.8),
        label(Ia[0] + 3, Ia[1] + 2, "Ia"),
        label(8, 14, `ra=Δ/(s−a)=${f1(ra)}`),
        ...labels,
      ],
      `Ia を中心とする円は、辺 BC と、辺 AB・AC の延長に接する(傍接円)。三角形には3つの傍接円がある`,
    ),
  ];
}

/** 重心と中線: 中線は重心で2:1、面積を6等分する。 */
export function centroidMedianSteps(): ShapeFrame[] {
  const [A, B, C] = TRI;
  const mids = [lerpPt(B, C, 0.5), lerpPt(C, A, 0.5), lerpPt(A, B, 0.5)];
  const G: Pt = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
  const tri = poly([A, B, C], "final");
  const ag = dist(A, G);
  const gm = dist(G, mids[0]);
  return [
    frame(
      [tri, ...mids.map((m) => dot(m, "active", 1.6)), ...triLabels(A, B, C)],
      "3辺の中点を取る",
    ),
    frame(
      [
        tri,
        line(A, mids[0], "active"),
        dot(mids[0], "active", 1.6),
        dot(G, "guide", 1.5),
        label(66, 52, "中線"),
        ...triLabels(A, B, C),
      ],
      "頂点と向かい合う辺の中点を結ぶ線が中線",
    ),
    frame(
      [
        tri,
        line(A, mids[0], "guide"),
        line(B, mids[1], "guide"),
        line(C, mids[2], "guide"),
        dot(G, "final", 1.9),
        label(G[0] + 3, G[1] + 5, "G"),
        label(8, 10, `AG=${f1(ag)} GM=${f1(gm)}`),
        ...triLabels(A, B, C),
      ],
      `3本の中線は1点 G(重心)で交わり、G は各中線を頂点側から2:1に分ける(${f1(ag)}:${f1(gm)})`,
    ),
    frame(
      [
        tri,
        line(A, mids[0], "guide"),
        line(B, mids[1], "guide"),
        line(C, mids[2], "guide"),
        poly([A, mids[2], G], "active"),
        poly([mids[2], B, G], "active"),
        dot(G, "final", 1.9),
        label(G[0] + 3, G[1] + 5, "G"),
        label(8, 10, "6つの小三角形は等面積"),
        ...triLabels(A, B, C),
      ],
      "中線で分けられる6つの小三角形は、すべて面積が等しい。重心は板を1点で支えてつり合う点でもある",
    ),
  ];
}

/** スチュワートの定理: 辺上の点への線分の長さの関係。最終フレームは一般形に全ラベルを付ける。 */
export function stewartTheoremSteps(): ShapeFrame[] {
  const [A, B, C] = TRI;
  const D = lerpPt(B, C, 0.38);
  const { a, b, c } = triMetrics(A, B, C);
  const m = dist(B, D);
  const n = dist(D, C);
  const d = dist(A, D);
  const lhs = b * b * m + c * c * n;
  const rhs = a * (d * d + m * n);
  const tri = poly([A, B, C], "final");
  // 辺・線分のラベル(a=BC, b=CA, c=AB, d=AD, m=BD, n=DC)。各線分の近くに置く
  const segLabels: ShapeElement[] = [
    label(54, 28, "a"),
    label(30, 50, "b"),
    label(50, 82, "c"),
    label(44, 58, "d"),
    label(84, 62, "m"),
    label(69, 35, "n"),
  ];
  const mid = lerpPt(B, C, 0.5);
  return [
    frame(
      [tri, dot(D, "active", 1.8), label(78, 47, "D"), ...triLabels(A, B, C)],
      "辺 BC 上に点 D を取る",
    ),
    frame(
      [tri, line(A, D, "active"), dot(D, "active", 1.8), label(78, 47, "D"), ...segLabels, ...triLabels(A, B, C)],
      `BD=m=${f1(m)}、DC=n=${f1(n)}、AD=d=${f1(d)} と置く(a=BC=${f1(a)}、b=CA=${f1(b)}、c=AB=${f1(c)})`,
    ),
    frame(
      [
        tri,
        line(A, mid, "active"),
        dot(mid, "final", 1.8),
        label(74, 41, "D"),
        ...segLabels,
        label(6, 10, "Dが中点: b²+c²=2d²+a²/2"),
        ...triLabels(A, B, C),
      ],
      "特殊な場合として D が中点のときは、中線定理(アポロニウスの定理)b²+c²=2d²+a²/2 になる",
    ),
    frame(
      [
        tri,
        line(A, D, "active"),
        dot(D, "final", 1.8),
        label(78, 47, "D"),
        ...segLabels,
        label(6, 10, `b²m+c²n=${Math.round(lhs)}`),
        label(6, 18, `a(d²+mn)=${Math.round(rhs)}`),
        ...triLabels(A, B, C),
      ],
      `一般に b²m+c²n と a(d²+mn) は等しくなる(どちらも約${Math.round(lhs)})。これがスチュワートの定理`,
    ),
  ];
}

/** ブリティッシュフラッグ定理: 長方形と任意の点で PA²+PC²=PB²+PD²。 */
export function britishFlagSteps(): ShapeFrame[] {
  const A: Pt = [16, 24];
  const B: Pt = [84, 24];
  const C: Pt = [84, 76];
  const D: Pt = [16, 76];
  const rectEl = poly([A, B, C, D], "final");
  const labels: ShapeElement[] = [
    label(A[0] - 5, A[1] - 3, "A"),
    label(B[0] + 3, B[1] - 3, "B"),
    label(C[0] + 3, C[1] + 5, "C"),
    label(D[0] - 5, D[1] + 5, "D"),
  ];
  const withP = (P: Pt): ShapeElement[] => {
    const pa2 = dist(P, A) ** 2;
    const pb2 = dist(P, B) ** 2;
    const pc2 = dist(P, C) ** 2;
    const pd2 = dist(P, D) ** 2;
    // 等式の2つの和を色で分ける: PA・PC は赤(active)、PB・PD は青(final)
    return [
      rectEl,
      line(P, A, "active"),
      line(P, C, "active"),
      line(P, B, "final"),
      line(P, D, "final"),
      dot(P, "active", 1.9),
      label(P[0] + 3, P[1] - 3, "P"),
      dot([9, 88], "active", 1.4),
      label(13, 90, `PA²+PC²=${Math.round(pa2 + pc2)}`),
      dot([55, 88], "final", 1.4),
      label(59, 90, `PB²+PD²=${Math.round(pb2 + pd2)}`),
      ...labels,
    ];
  };
  const P1: Pt = [38, 44];
  const P2: Pt = [66, 62];
  const sum1 = Math.round(dist(P1, A) ** 2 + dist(P1, C) ** 2);
  const sum2 = Math.round(dist(P2, A) ** 2 + dist(P2, C) ** 2);
  return [
    frame([rectEl, ...labels], "長方形 ABCD を置く(対角は A–C と B–D)"),
    frame(withP(P1), `内部の点 P から4頂点へ線を引く。PA²+PC² と PB²+PD² はどちらも ${sum1} で等しい`),
    frame(withP(P2), `P を動かしても、2つの和は等しいまま(どちらも ${sum2})。和そのものは P の位置で変わる`),
    frame(
      [
        rectEl,
        // 最終フレームでも4本の線分(赤の対 PA・PC、青の対 PB・PD)を残す
        line(P1, A, "active"),
        line(P1, C, "active"),
        line(P1, B, "final"),
        line(P1, D, "final"),
        line(P1, [P1[0], A[1]], "guide", true),
        line(P1, [A[0], P1[1]], "guide", true),
        dot(P1, "active", 1.9),
        label(P1[0] + 3, P1[1] - 3, "P"),
        dot([9, 88], "active", 1.4),
        label(13, 90, `PA²+PC²=${sum1}`),
        dot([55, 88], "final", 1.4),
        label(59, 90, `PB²+PD²=${sum1}`),
        ...labels,
      ],
      "座標で書くと PA²+PC² と PB²+PD² の差が消える。P が長方形の外にあっても成り立つ",
    ),
  ];
}

/** ピックの定理: 格子多角形の面積 = 内部の格子点 + 辺上の格子点/2 − 1。 */
export function pickTheoremSteps(): ShapeFrame[] {
  // 格子座標(0..8)で定義し、画面座標へ写す
  const gridPoly: Pt[] = [
    [1, 1],
    [7, 1],
    [8, 4],
    [5, 7],
    [2, 6],
  ];
  const toScreen = (p: Pt): Pt => [12 + p[0] * 9.5, 88 - p[1] * 9.5];
  const gcd = (x: number, y: number): number => (y === 0 ? Math.abs(x) : gcd(y, x % y));
  let boundary = 0;
  for (let i = 0; i < gridPoly.length; i++) {
    const p = gridPoly[i];
    const q = gridPoly[(i + 1) % gridPoly.length];
    boundary += gcd(q[0] - p[0], q[1] - p[1]);
  }
  let twice = 0;
  for (let i = 0; i < gridPoly.length; i++) {
    const p = gridPoly[i];
    const q = gridPoly[(i + 1) % gridPoly.length];
    twice += p[0] * q[1] - q[0] * p[1];
  }
  const area = Math.abs(twice) / 2;
  const onSegment = (p: Pt, a: Pt, b: Pt) =>
    (b[0] - a[0]) * (p[1] - a[1]) === (b[1] - a[1]) * (p[0] - a[0]) &&
    p[0] >= Math.min(a[0], b[0]) &&
    p[0] <= Math.max(a[0], b[0]) &&
    p[1] >= Math.min(a[1], b[1]) &&
    p[1] <= Math.max(a[1], b[1]);
  const inside = (p: Pt) => {
    let c = false;
    for (let i = 0, j = gridPoly.length - 1; i < gridPoly.length; j = i++) {
      const [xi, yi] = gridPoly[i];
      const [xj, yj] = gridPoly[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const interiorPts: Pt[] = [];
  const boundaryPts: Pt[] = [];
  for (let x = 0; x <= 8; x++) {
    for (let y = 0; y <= 8; y++) {
      const p: Pt = [x, y];
      const onEdge = gridPoly.some((a, i) => onSegment(p, a, gridPoly[(i + 1) % gridPoly.length]));
      if (onEdge) boundaryPts.push(p);
      else if (inside(p)) interiorPts.push(p);
    }
  }
  const gridDots: ShapeElement[] = [];
  for (let x = 0; x <= 8; x++) {
    for (let y = 0; y <= 8; y++) gridDots.push(dot(toScreen([x, y]), "guide", 0.8));
  }
  const shape = poly(gridPoly.map(toScreen), "final");
  return [
    frame(gridDots, "格子点(整数座標の点)を並べる"),
    frame([shape, ...gridDots], "頂点がすべて格子点の上にある多角形(格子多角形)を描く"),
    frame(
      [
        shape,
        ...interiorPts.map((p) => dot(toScreen(p), "active", 1.5)),
        label(8, 10, `内部の格子点 I=${interiorPts.length}`),
      ],
      `多角形の内部にある格子点を数えると I=${interiorPts.length} 個`,
    ),
    frame(
      [
        shape,
        ...interiorPts.map((p) => dot(toScreen(p), "guide", 1.2)),
        ...boundaryPts.map((p) => dot(toScreen(p), "active", 1.5)),
        label(8, 10, `辺上の格子点 B=${boundary}`),
      ],
      `辺の上にある格子点を数えると B=${boundary} 個(頂点も含む)`,
    ),
    frame(
      [
        shape,
        ...interiorPts.map((p) => dot(toScreen(p), "active", 1.3)),
        ...boundaryPts.map((p) => dot(toScreen(p), "final", 1.3)),
        label(8, 10, `面積=${interiorPts.length}+${boundary}/2−1=${area}`),
      ],
      `面積は I+B/2−1=${interiorPts.length}+${boundary}/2−1=${area}。点の数を数えるだけで面積が求まる(ピックの定理)`,
    ),
  ];
}

export const ZUKAN4_S2_VISUALIZERS: Record<string, () => ShapeFrame[]> = {
  "pappus-theorem": pappusTheoremSteps,
  "desargues-theorem": desarguesTheoremSteps,
  "pascal-theorem": pascalTheoremSteps,
  "brianchon-theorem": brianchonTheoremSteps,
  "morley-theorem": morleyTheoremSteps,
  "euler-line": eulerLineSteps,
  "pedal-triangle": pedalTriangleSteps,
  "apollonius-circle": apolloniusCircleSteps,
  "angle-trisection": angleTrisectionSteps,
  "doubling-the-cube": doublingCubeSteps,
  "squaring-the-circle": squaringCircleSteps,
  "constructible-polygon": constructiblePolygonSteps,
  "perpendicular-bisector": perpendicularBisectorSteps,
  circumcircle: circumcircleSteps,
  incircle: incircleSteps,
  excircle: excircleSteps,
  "centroid-median": centroidMedianSteps,
  "stewart-theorem": stewartTheoremSteps,
  "british-flag-theorem": britishFlagSteps,
  "pick-theorem": pickTheoremSteps,
};
