import type { ShapeElement, ShapeElementState, ShapeFrame } from "./base.ts";
import {
  arcPts,
  circle,
  dot,
  fitTransform,
  frame,
  label,
  line,
  path,
  poly,
  rect,
  type Pt,
} from "./helpers.ts";

/**
 * zukan4 S4: 立体・多面体20件。
 * 3D登録はせず、頂点座標を回転して2Dへ正射影した図・展開図・断面図をフレームにする。
 * 多面体の辺は「頂点間距離の最小値に等しい組」として座標から計算する
 * (切頂系・斜方二十・十二面体でも全辺が等しいため、この方法で辺が復元できる)。
 * 面の多い立体(反角柱・ジョンソン・カタラン・切頂系)は、辺の接続から面を復元し、
 * 手前の面だけを面の種類で塗り分け、奥の辺は破線にする(ワイヤーフレームだけでは面が追えないため)。
 * ケプラー・ポアンソ多面体は、頂点集合から正五角形・五芒星・正三角形の面を選び出して投影する。
 */

type V3 = [number, number, number];

const PHI = (1 + Math.sqrt(5)) / 2;

/** 頂点間距離の最小値に等しい組を辺とする。 */
function edgesByMinDist(v: V3[]): [number, number][] {
  let min = Infinity;
  for (let i = 0; i < v.length; i++)
    for (let j = i + 1; j < v.length; j++) {
      const d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]);
      if (d < min) min = d;
    }
  const edges: [number, number][] = [];
  for (let i = 0; i < v.length; i++)
    for (let j = i + 1; j < v.length; j++) {
      const d = Math.hypot(v[i][0] - v[j][0], v[i][1] - v[j][1], v[i][2] - v[j][2]);
      if (Math.abs(d - min) < 1e-6) edges.push([i, j]);
    }
  return edges;
}

/** ヨー(Y軸まわり)→ピッチ(X軸まわり)に回転し、正射影する。奥の辺は破線。 */
function projectFrame(
  v: V3[],
  edges: [number, number][],
  yawDeg: number,
  pitchDeg: number,
  description: string,
  labelText?: string,
  showDots = true,
): ShapeFrame {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const rotated: V3[] = v.map(([x, y, z]) => {
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
    const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
    return [x1, y2, z2];
  });
  const flat: Pt[] = rotated.map(([x, y]) => [x, -y]);
  const fit = fitTransform(flat, 13);
  const pts = flat.map(fit);
  const els: ShapeElement[] = [];
  for (const [a, b] of edges) {
    const back = (rotated[a][2] + rotated[b][2]) / 2 < 0;
    els.push(line(pts[a], pts[b], back ? "guide" : "final", back));
  }
  if (showDots) for (const p of pts) els.push(dot(p, "active", 1.3));
  if (labelText) els.push(label(4, 8, labelText));
  return frame(els, description);
}

/** 3方向からの投影フレーム列。 */
function projectionFrames(
  v: V3[],
  descriptions: [string, string, string],
  labelText: string,
  showDots = true,
): ShapeFrame[] {
  const edges = edgesByMinDist(v);
  const angles: [number, number][] = [
    [-28, 18],
    [22, 12],
    [58, 30],
  ];
  return angles.map(([yaw, pitch], i) =>
    projectFrame(v, edges, yaw, pitch, descriptions[i], labelText, showDots),
  );
}

type Face = number[];

const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const centroid3 = (v: V3[], idx?: Face): V3 => {
  const pts = idx ? idx.map((i) => v[i]) : v;
  return [
    pts.reduce((s, p) => s + p[0], 0) / pts.length,
    pts.reduce((s, p) => s + p[1], 0) / pts.length,
    pts.reduce((s, p) => s + p[2], 0) / pts.length,
  ];
};

/**
 * 凸多面体の面を辺の接続から復元する。
 * 各頂点で隣接頂点を外向き軸のまわりに角度順に並べ、有向辺 a→b の次に
 * b で a の次の隣接頂点へ進むと、1つの面を一周する。
 * (切頂十二面体で面32=三角形20+十角形12、反角柱・カタラン等でも面数が一致することを確認済み)
 */
function convexFaces(v: V3[], edges: [number, number][]): Face[] {
  const adj: number[][] = v.map(() => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const center = centroid3(v);
  const order: number[][] = v.map((p, i) => {
    const axis = sub3(p, center);
    const len = Math.hypot(...axis) || 1;
    const ax: V3 = [axis[0] / len, axis[1] / len, axis[2] / len];
    const ref: V3 = Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u0 = cross3(ax, ref);
    const ul = Math.hypot(...u0) || 1;
    const u: V3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul];
    const w = cross3(ax, u);
    return [...adj[i]].sort((j, k) => {
      const dj = sub3(v[j], p);
      const dk = sub3(v[k], p);
      return Math.atan2(dot3(dj, w), dot3(dj, u)) - Math.atan2(dot3(dk, w), dot3(dk, u));
    });
  });
  const seen = new Set<string>();
  const faces: Face[] = [];
  for (const [a, b] of edges) {
    for (const start of [
      [a, b],
      [b, a],
    ] as [number, number][]) {
      const face: Face = [start[0], start[1]];
      let prev = start[0];
      let cur = start[1];
      for (let step = 0; step < 40; step++) {
        const nb = order[cur];
        const nxt = nb[(nb.indexOf(prev) + 1) % nb.length];
        if (nxt === face[0]) break;
        face.push(nxt);
        prev = cur;
        cur = nxt;
      }
      if (face.length < 3) continue;
      const key = [...face].sort((x, y) => x - y).join(",");
      if (!seen.has(key)) {
        seen.add(key);
        faces.push(face);
      }
    }
  }
  return faces;
}

/** z軸を上としてヨー(鉛直軸まわり)→ピッチ(水平軸まわり、カメラが上から見る向き)に回転する。 */
function rotateZUp(p: V3, yawDeg: number, pitchDeg: number): V3 {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const x1 = p[0] * Math.cos(yaw) - p[1] * Math.sin(yaw);
  const y1 = p[0] * Math.sin(yaw) + p[1] * Math.cos(yaw);
  // 戻り値は [画面x, 奥行き(正=奥), 上]
  return [x1, y1 * Math.cos(pitch) - p[2] * Math.sin(pitch), y1 * Math.sin(pitch) + p[2] * Math.cos(pitch)];
}

type FaceStateFn = (face: Face, centroid: V3, normal: V3) => ShapeElementState;

/** 既定の塗り分け: 三角形は赤(active)、それ以外の面は青(final)。 */
const triRed: FaceStateFn = (face) => (face.length === 3 ? "active" : "final");

/**
 * 多面体を面塗りで投影した要素列。手前の面だけを塗り、奥の辺は破線、頂点の丸は描かない。
 * box は中心と大きさ(並べて描くとき用)。faces を渡さなければ凸多面体として面を復元する。
 */
function solidElements(
  v: V3[],
  yawDeg: number,
  pitchDeg: number,
  opts: {
    box?: { cx: number; cy: number; size: number };
    faceState?: FaceStateFn;
    faces?: Face[];
    /** 面が交差する立体(ケプラー・ポアンソ)では奥の面も輪郭だけ描く */
    showBackFaces?: boolean;
  } = {},
): ShapeElement[] {
  const edges = edgesByMinDist(v);
  const faces = opts.faces ?? convexFaces(v, edges);
  const center = centroid3(v);
  const rotated = v.map((p) => rotateZUp(sub3(p, center), yawDeg, pitchDeg));
  const box = opts.box ?? { cx: 50, cy: 52, size: 78 };
  const xs = rotated.map((p) => p[0]);
  const ys = rotated.map((p) => -p[2]);
  const scale = box.size / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-9);
  const midX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const midY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const pts: Pt[] = rotated.map((p) => [box.cx + (p[0] - midX) * scale, box.cy + (-p[2] - midY) * scale]);

  const faceInfo = faces.map((face) => {
    const c = centroid3(v, face);
    // ニュウェル法で面の法線を求め、外向きにそろえる
    let n: V3 = [0, 0, 0];
    face.forEach((idx, i) => {
      const p = v[idx];
      const q = v[face[(i + 1) % face.length]];
      n = [
        n[0] + (p[1] - q[1]) * (p[2] + q[2]),
        n[1] + (p[2] - q[2]) * (p[0] + q[0]),
        n[2] + (p[0] - q[0]) * (p[1] + q[1]),
      ];
    });
    if (dot3(n, sub3(c, center)) < 0) n = [-n[0], -n[1], -n[2]];
    const rn = rotateZUp(n, yawDeg, pitchDeg);
    const rc = rotateZUp(sub3(c, center), yawDeg, pitchDeg);
    return { face, centroid: c, normal: n, front: rn[1] < -1e-6, depth: rc[1] };
  });

  // 辺→接する面の表裏
  const edgeFront = new Map<string, boolean>();
  for (const info of faceInfo) {
    info.face.forEach((a, i) => {
      const b = info.face[(i + 1) % info.face.length];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      edgeFront.set(key, (edgeFront.get(key) ?? false) || info.front);
    });
  }

  const els: ShapeElement[] = [];
  // 奥の辺(接する面がすべて裏)を破線で先に描く
  for (const [key, front] of edgeFront) {
    if (front) continue;
    const [a, b] = key.split("-").map(Number);
    els.push(line(pts[a], pts[b], "guide", true));
  }
  const faceState = opts.faceState ?? triRed;
  const drawable = faceInfo
    .filter((info) => info.front || opts.showBackFaces)
    .sort((a, b) => b.depth - a.depth);
  for (const info of drawable) {
    const state = info.front ? faceState(info.face, info.centroid, info.normal) : "guide";
    els.push(poly(info.face.map((i) => pts[i]), state));
  }
  // 手前の辺を青でそろえて重ねる(塗りの色と辺の色を分ける)
  for (const [key, front] of edgeFront) {
    if (!front) continue;
    const [a, b] = key.split("-").map(Number);
    els.push(line(pts[a], pts[b], "final"));
  }
  return els;
}

/** 面塗り投影のフレーム。 */
function solidFrame(
  v: V3[],
  yawDeg: number,
  pitchDeg: number,
  description: string,
  labelText?: string,
  opts: Parameters<typeof solidElements>[3] = {},
): ShapeFrame {
  const els = solidElements(v, yawDeg, pitchDeg, opts);
  if (labelText) els.push(label(4, 8, labelText));
  return frame(els, description);
}

/** 頂点Oのまわりに正n角形をcount枚、辺を共有しながら扇形に並べる(頂点配置の図)。 */
function vertexFan(n: number, count: number, description: string, labelText: string): ShapeFrame {
  const o: Pt = [50, 54];
  const interior = ((n - 2) * 180) / n;
  const s = n <= 4 ? 26 : 22;
  const els: ShapeElement[] = [];
  let heading = 90 + (interior * count) / 2; // 扇形が上向きに開くよう開始角を決める
  for (let i = 0; i < count; i++) {
    const pts: Pt[] = [];
    let pos: Pt = [o[0], o[1]];
    let h = heading;
    for (let k = 0; k < n; k++) {
      pts.push([pos[0], pos[1]]);
      pos = [pos[0] + s * Math.cos((h * Math.PI) / 180), pos[1] - s * Math.sin((h * Math.PI) / 180)];
      h += 360 / n;
    }
    els.push(poly(pts, i === 0 ? "active" : "final"));
    heading -= interior;
  }
  els.push(dot(o, "guide", 1.6), label(4, 8, labelText));
  return frame(els, description);
}

/** 頂点Oのまわりに種類の違う正多角形を順に並べる(頂点配置の図)。辺の長さは共通。 */
function mixedVertexFan(seq: number[], description: string, labelText: string): ShapeFrame {
  const o: Pt = [50, 54];
  const s = 22;
  const els: ShapeElement[] = [];
  let heading = 90 + seq.reduce((a, n) => a + ((n - 2) * 180) / n, 0) / 2;
  seq.forEach((n, i) => {
    heading -= ((n - 2) * 180) / n;
    const pts: Pt[] = [];
    let pos: Pt = [o[0], o[1]];
    let h = heading;
    for (let k = 0; k < n; k++) {
      pts.push([pos[0], pos[1]]);
      pos = [pos[0] + s * Math.cos((h * Math.PI) / 180), pos[1] - s * Math.sin((h * Math.PI) / 180)];
      h += 360 / n;
    }
    els.push(poly(pts, i === 0 ? "active" : "final"));
  });
  els.push(dot(o, "guide", 1.6), label(4, 8, labelText));
  return frame(els, description);
}

const signs = [1, -1];

/** 正四面体: (±1,±1,±1) のうち符号の積が正の4点。 */
const tetraV: V3[] = [
  [1, 1, 1],
  [1, -1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
];
const cubeV: V3[] = signs.flatMap((x) => signs.flatMap((y) => signs.map((z): V3 => [x, y, z])));
const octaV: V3[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
/** 正十二面体: 立方体の8点と、黄金比φを使う12点。 */
const dodecaV: V3[] = [
  ...cubeV,
  ...signs.flatMap((a) =>
    signs.flatMap((b): V3[] => [
      [0, a / PHI, b * PHI],
      [a / PHI, b * PHI, 0],
      [a * PHI, 0, b / PHI],
    ]),
  ),
];
/** 正二十面体: (0,±1,±φ) の巡回置換12点。 */
const icosaV: V3[] = signs.flatMap((a) =>
  signs.flatMap((b): V3[] => [
    [0, a, b * PHI],
    [a, b * PHI, 0],
    [a * PHI, 0, b],
  ]),
);

/** 正n角柱の頂点(底面半径1、高さh)。 */
function prismV(n: number, h: number): V3[] {
  const ring = (z: number): V3[] =>
    Array.from({ length: n }, (_, i) => {
      const t = (2 * Math.PI * i) / n;
      return [Math.cos(t), Math.sin(t), z] as V3;
    });
  return [...ring(-h / 2), ...ring(h / 2)];
}

/** 正n反角柱の頂点。上下の正n角形を180°/nずらし、全辺が等しくなる高さを解いて使う。 */
function antiprismV(n: number): V3[] {
  const side = 2 * Math.sin(Math.PI / n); // 半径1の正n角形の一辺
  const chord = 2 * Math.sin(Math.PI / (2 * n)); // ねじれた上下頂点の水平距離
  const h = Math.sqrt(Math.max(side * side - chord * chord, 0.01));
  const ring = (z: number, twist: number): V3[] =>
    Array.from({ length: n }, (_, i) => {
      const t = (2 * Math.PI * i) / n + twist;
      return [Math.cos(t), Math.sin(t), z] as V3;
    });
  return [...ring(-h / 2, 0), ...ring(h / 2, Math.PI / n)];
}

/** 切頂: 各頂点から出る辺上の、割合tの位置に新しい頂点を置く。 */
function truncatedV(v: V3[], t: number): V3[] {
  const edges = edgesByMinDist(v);
  const pts: V3[] = [];
  for (const [a, b] of edges) {
    pts.push([
      v[a][0] + t * (v[b][0] - v[a][0]),
      v[a][1] + t * (v[b][1] - v[a][1]),
      v[a][2] + t * (v[b][2] - v[a][2]),
    ]);
    pts.push([
      v[b][0] + t * (v[a][0] - v[b][0]),
      v[b][1] + t * (v[a][1] - v[b][1]),
      v[b][2] + t * (v[a][2] - v[b][2]),
    ]);
  }
  return pts;
}

function ellipsePts(cx: number, cy: number, rx: number, ry: number, steps = 48): Pt[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = (2 * Math.PI * i) / steps;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as Pt;
  });
}

/** 回転体の見取り図: 側面の輪郭+上下の楕円(底面を斜めから見た形)。 */
function revolutionFrame(
  topR: number,
  bottomR: number,
  topY: number,
  bottomY: number,
  description: string,
  labelText: string,
  apex = false,
): ShapeFrame {
  const cx = 50;
  const ry = 0.32;
  const els: ShapeElement[] = [];
  if (apex) {
    els.push(line([cx, topY], [cx - bottomR, bottomY], "final"));
    els.push(line([cx, topY], [cx + bottomR, bottomY], "final"));
    els.push(dot([cx, topY], "active", 1.6));
  } else {
    els.push(line([cx - topR, topY], [cx - bottomR, bottomY], "final"));
    els.push(line([cx + topR, topY], [cx + bottomR, bottomY], "final"));
    els.push(path(ellipsePts(cx, topY, topR, topR * ry), "final"));
  }
  els.push(path(ellipsePts(cx, bottomY, bottomR, bottomR * ry), "final"));
  els.push(line([cx, topY], [cx, bottomY], "guide", true));
  els.push(label(4, 8, labelText));
  return frame(els, description);
}

/** 点列を破線として描く(polylineには破線指定がないため短い線分に分ける)。 */
function dashedPath(pts: Pt[]): ShapeElement[] {
  const els: ShapeElement[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) els.push(line(pts[i], pts[i + 1], "guide", true));
  return els;
}

/** 楕円の半分(上半分=奥側、下半分=手前側)の点列。 */
function ellipseHalf(cx: number, cy: number, rx: number, ry: number, upper: boolean): Pt[] {
  return Array.from({ length: 33 }, (_, i) => {
    const t = Math.PI + ((upper ? 1 : -1) * Math.PI * i) / 32;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)] as Pt;
  });
}

/**
 * 円錐の見取り図(側面を塗り、底面の楕円の奥半分は破線)。
 * 三角形だけの図では底面の円が見えず円錐と読めないため、底面と寸法線まで描く。
 */
function coneFigure(withDims: boolean): ShapeElement[] {
  const apex: Pt = [50, 14];
  const cx = 50;
  const cy = 78;
  const rx = 30;
  const ry = rx * 0.32;
  const els: ShapeElement[] = [
    ...dashedPath(ellipseHalf(cx, cy, rx, ry, true)),
    poly([apex, [cx - rx, cy], ...ellipseHalf(cx, cy, rx, ry, false)], "final"),
    line(apex, [cx, cy], "guide", true),
    dot(apex, "active", 1.6),
    dot([cx, cy], "guide", 1.4),
  ];
  if (withDims) {
    els.push(
      line([cx, cy], [cx + rx, cy], "active"),
      label(53, 50, "h"),
      label(62, 74, "r"),
      label(69, 42, "l"),
    );
  }
  return els;
}

/** 円錐台の見取り図(側面を塗り、上面の円を赤、奥の弧は破線)。 */
function frustumFigure(withDims: boolean): ShapeElement[] {
  const cx = 50;
  const topY = 26;
  const botY = 78;
  const topR = 17;
  const botR = 34;
  const topRy = topR * 0.32;
  const botRy = botR * 0.32;
  const els: ShapeElement[] = [
    ...dashedPath(ellipseHalf(cx, botY, botR, botRy, true)),
    poly(
      [
        [cx - topR, topY],
        [cx - botR, botY],
        ...ellipseHalf(cx, botY, botR, botRy, false),
        [cx + topR, topY],
      ],
      "final",
    ),
    poly(ellipsePts(cx, topY, topR, topRy), "active"),
    line([cx, topY], [cx, botY], "guide", true),
    dot([cx, topY], "guide", 1.4),
    dot([cx, botY], "guide", 1.4),
  ];
  if (withDims) {
    els.push(
      line([cx, topY], [cx + topR, topY], "active"),
      line([cx, botY], [cx + botR, botY], "active"),
      label(57, 24, "r"),
      label(64, 74, "R"),
      label(53, 54, "h"),
      label(76, 50, "l"),
    );
  }
  return els;
}

// ---- 正多面体5種 ----

function tetrahedronSteps(): ShapeFrame[] {
  return [
    ...projectionFrames(
      tetraV,
      [
        "正四面体を斜めから見る。面は正三角形4枚、辺6本、頂点4個で、どの2頂点も辺で結ばれる",
        "向きを変えると、奥の辺(破線)が手前の面の向こうに隠れる様子がわかる",
        "さらに回す。向かい合う辺どうしは平行でなく、ねじれた位置にある",
      ],
      "F=4 E=6 V=4",
    ),
    vertexFan(3, 3, "1つの頂点には正三角形が3枚集まる(頂点配置3.3.3)。内角の和は60°×3=180°で、360°との差180°が立体のとがりになる", "60°×3=180°"),
  ];
}

function cubeSteps(): ShapeFrame[] {
  return [
    ...projectionFrames(
      cubeV,
      [
        "立方体(正六面体)。正方形6枚、辺12本、頂点8個。奥の辺は破線で示す",
        "向きを変える。向かい合う面は平行で、すべての二面角は90°",
        "体対角線は一辺aに対して√3·a。面の対角線√2·aより長い",
      ],
      "F=6 E=12 V=8",
    ),
    vertexFan(4, 3, "1つの頂点には正方形が3枚集まる(4.4.4)。内角の和は90°×3=270°", "90°×3=270°"),
  ];
}

function octahedronSteps(): ShapeFrame[] {
  return [
    ...projectionFrames(
      octaV,
      [
        "正八面体。頂点は座標軸の両端6個、面は正三角形8枚、辺12本",
        "立方体の各面の中心を結ぶと正八面体になる(双対)。面と頂点の数が立方体と入れ替わる",
        "上下の頂点を結ぶ軸で見ると、真ん中に正方形の断面が現れる",
      ],
      "F=8 E=12 V=6",
    ),
    vertexFan(3, 4, "1つの頂点には正三角形が4枚集まる(3.3.3.3)。内角の和は60°×4=240°", "60°×4=240°"),
  ];
}

function dodecahedronSteps(): ShapeFrame[] {
  return [
    ...projectionFrames(
      dodecaV,
      [
        "正十二面体。面は正五角形12枚、辺30本、頂点20個。頂点座標には黄金比φが現れる",
        "向きを変える。正二十面体とは双対で、面12と頂点20が入れ替わる",
        "五角形の面どうしの二面角は約116.6°で、正多面体の中では正二十面体の次に平たい",
      ],
      "F=12 E=30 V=20",
    ),
    vertexFan(5, 3, "1つの頂点には正五角形が3枚集まる(5.5.5)。内角の和は108°×3=324°で、360°に最も近い", "108°×3=324°"),
  ];
}

function icosahedronSteps(): ShapeFrame[] {
  return [
    ...projectionFrames(
      icosaV,
      [
        "正二十面体。面は正三角形20枚、辺30本、頂点12個",
        "向きを変える。1つの頂点のまわりに三角形が5枚集まり、球に最も近い正多面体になる",
        "頂点座標は(0,±1,±φ)の巡回置換で、黄金比φが形を決める",
      ],
      "F=20 E=30 V=12",
    ),
    vertexFan(3, 5, "1つの頂点には正三角形が5枚集まる(3.3.3.3.3)。内角の和は60°×5=300°。6枚だと360°で平らになってしまう", "60°×5=300°"),
  ];
}

// ---- 柱・錐・回転体 ----

function triangularPrismSteps(): ShapeFrame[] {
  // 一辺2の正三角形を底面とし、高さ2(全辺が等しい三角柱)
  const base: V3[] = [0, 1, 2].map((i) => {
    const t = (2 * Math.PI * i) / 3 + Math.PI / 2;
    const r = 2 / Math.sqrt(3);
    return [r * Math.cos(t), r * Math.sin(t), -1] as V3;
  });
  const v: V3[] = [...base, ...base.map(([x, y]): V3 => [x, y, 1])];
  const frames = projectionFrames(
    v,
    [
      "三角柱(図は直角柱)。三角形の底面2枚と長方形の側面3枚で、面5・辺9・頂点6",
      "向きを変える。側面はすべて長方形で、底面に垂直に立つ(直角柱)",
      "全辺が等しい場合は側面も正方形になり、一様多面体として数えられる",
    ],
    "F=5 E=9 V=6",
  );
  // 展開図: 正方形3枚の列+上下に正三角形
  const s = 22;
  const x0 = 50 - 1.5 * s;
  const y0 = 50 - s / 2;
  const triH = (s * Math.sqrt(3)) / 2;
  const net: ShapeElement[] = [
    rect(x0, y0, s, s, "final"),
    rect(x0 + s, y0, s, s, "active"),
    rect(x0 + 2 * s, y0, s, s, "final"),
    poly([[x0 + s, y0], [x0 + 2 * s, y0], [x0 + 1.5 * s, y0 - triH]], "final"),
    poly([[x0 + s, y0 + s], [x0 + 2 * s, y0 + s], [x0 + 1.5 * s, y0 + s + triH]], "final"),
    label(4, 8, "展開図"),
  ];
  frames.push(frame(net, "展開図。側面の正方形3枚を一列に並べ、真ん中の上下に底面の正三角形をつける"));
  return frames;
}

function squarePyramidSteps(): ShapeFrame[] {
  // 全辺2: 底面は一辺2の正方形、高さ√2(正八面体の半分)
  const h = Math.sqrt(2);
  const v: V3[] = [
    [-1, -1, -h / 2],
    [1, -1, -h / 2],
    [1, 1, -h / 2],
    [-1, 1, -h / 2],
    [0, 0, h / 2],
  ];
  const frames = projectionFrames(
    v,
    [
      "四角錐。底面の正方形1枚と三角形の側面4枚で、面5・辺8・頂点5",
      "全辺が等しい四角錐は正八面体を半分に切った形で、ジョンソンの立体J1",
      "向きを変える。頂点から底面の中心へ下ろした垂線が高さになる",
    ],
    "F=5 E=8 V=5",
  );
  const s = 26;
  const x0 = 50 - s / 2;
  const y0 = 50 - s / 2;
  const triH = (s * Math.sqrt(3)) / 2;
  const net: ShapeElement[] = [
    rect(x0, y0, s, s, "active"),
    poly([[x0, y0], [x0 + s, y0], [50, y0 - triH]], "final"),
    poly([[x0, y0 + s], [x0 + s, y0 + s], [50, y0 + s + triH]], "final"),
    poly([[x0, y0], [x0, y0 + s], [x0 - triH, 50]], "final"),
    poly([[x0 + s, y0], [x0 + s, y0 + s], [x0 + s + triH, 50]], "final"),
    label(4, 8, "展開図"),
  ];
  frames.push(frame(net, "展開図(全辺が等しい場合)。底面の正方形の4辺に、正三角形を1枚ずつつける"));
  return frames;
}

function coneSteps(): ShapeFrame[] {
  const r = 3;
  const h = 4;
  const l = Math.hypot(r, h); // 母線5
  const sectorDeg = (360 * r) / l; // 216°
  const frames: ShapeFrame[] = [
    frame(
      [...coneFigure(true), label(4, 8, "r=3 h=4 l=5")],
      "円錐。底面は半径rの円(斜めから見ると楕円、奥半分は破線)、頂点から底面の円周へ引いた線分が母線l、高さはh",
    ),
    frame(
      [
        poly([[50, 14], [22, 82], [78, 82]], "final"),
        line([50, 14], [50, 82], "guide", true),
        line([50, 82], [78, 82], "active"),
        label(53, 52, "h"),
        label(60, 79, "r"),
        label(70, 44, "l"),
        label(4, 8, "軸断面"),
      ],
      "軸を通る断面は二等辺三角形。r=3、h=4なら母線l=√(r²+h²)=5(3-4-5の直角三角形)",
    ),
  ];
  // 展開図: 半径lの扇形(中心角360r/l)+半径rの底面の円(同じ縮尺)
  const scale = 6;
  const cx = 34;
  const cy = 64;
  const arc = arcPts(cx, cy, l * scale, -sectorDeg / 2, sectorDeg / 2, 48);
  frames.push(
    frame(
      [
        poly([[cx, cy], ...arc], "final"),
        circle(76, 28, r * scale, "active"),
        dot([cx, cy], "active", 1.6),
        label(20, 40, "l"),
        label(74, 30, "r"),
        label(4, 8, `中心角 ${sectorDeg}°`),
      ],
      `側面の展開図は半径l=${l}の扇形で、中心角は360°×r/l=${sectorDeg}°。弧の長さが底面の円周2πrと等しくなる`,
    ),
  );
  frames.push(
    frame(
      [
        ...coneFigure(true),
        label(4, 8, "V=πr²h/3"),
        label(4, 96, "側面積 πrl"),
      ],
      "体積は、同じ底面・同じ高さの円柱のちょうど1/3。V=πr²h/3、側面積はπrl(lは母線で、高さhではない)",
    ),
  );
  return frames;
}

function cylinderSteps(): ShapeFrame[] {
  const frames: ShapeFrame[] = [
    revolutionFrame(28, 28, 22, 78, "円柱。上下の底面は合同な円で、側面は軸に平行な直線(母線)が集まった面", "r=2 h=5"),
    frame(
      [
        rect(24, 18, 52, 64, "final"),
        line([50, 18], [50, 82], "guide", true),
        line([50, 82], [76, 82], "active"),
        label(53, 52, "h"),
        label(60, 79, "r"),
        label(4, 8, "軸断面"),
      ],
      "直円柱では軸を通る断面は、幅2r・高さhの長方形。体積V=πr²h",
    ),
  ];
  // 展開図: 幅2πr・高さhの長方形+半径rの円2つ(r=2,h=5,縮尺4)
  const scale = 4;
  const w = 2 * Math.PI * 2 * scale;
  const hh = 5 * scale;
  const x0 = 50 - w / 2;
  const y0 = 50 - hh / 2;
  frames.push(
    frame(
      [
        rect(x0, y0, w, hh, "final"),
        circle(50, y0 - 2 * scale, 2 * scale, "active"),
        circle(50, y0 + hh + 2 * scale, 2 * scale, "active"),
        label(4, 8, "展開図"),
      ],
      "直円柱では側面を開くと、幅が底面の円周2πr、高さがhの長方形になる。側面積は2πrh",
    ),
  );
  return frames;
}

function sphereSteps(): ShapeFrame[] {
  const cx = 50;
  const cy = 52;
  const R = 36;
  const frames: ShapeFrame[] = [
    frame(
      [
        circle(cx, cy, R, "final"),
        path(ellipsePts(cx, cy, R, R * 0.32), "guide"),
        path(ellipsePts(cx, cy, R * 0.32, R), "guide"),
        dot([cx, cy], "active", 1.6),
        line([cx, cy], [cx + R * Math.cos(-0.6), cy + R * Math.sin(-0.6)], "active"),
        label(64, 34, "r"),
        label(4, 8, "半径 r"),
      ],
      "球。中心から距離rの点の集まりで、表面のどの点も中心から同じ距離にある",
    ),
  ];
  for (const d of [0, 0.6, 0.9]) {
    const secR = R * Math.sqrt(1 - d * d);
    const y = cy - d * R;
    frames.push(
      frame(
        [
          circle(cx, cy, R, "guide"),
          line([cx - secR, y], [cx + secR, y], "final"),
          line([cx, cy], [cx, y], "guide", true),
          label(4, 8, `d=${d}r`),
        ],
        d === 0
          ? "中心を通る平面で切ると、断面は半径rの大円になる"
          : `中心から${d}r離れた平面の断面は半径√(r²−d²)=${Math.sqrt(1 - d * d).toFixed(2)}rの円。中心から離れるほど小さくなる`,
      ),
    );
  }
  frames.push(
    frame(
      [
        circle(cx, cy, R, "final"),
        rect(cx - R, cy - R, 2 * R, 2 * R, "guide"),
        label(4, 8, "V=4πr³/3"),
      ],
      "球にぴったり入る円柱(半径r・高さ2r)と比べると、体積は2/3、表面積4πr²は円柱の側面積に等しい",
    ),
  );
  return frames;
}

function frustumSteps(): ShapeFrame[] {
  const R = 4;
  const r = 2;
  const h = 4;
  const l = Math.hypot(h, R - r); // 母線 √20
  const frames: ShapeFrame[] = [
    frame(
      [...frustumFigure(true), label(4, 8, "R=4 r=2 h=4")],
      "円錐台。円錐を底面に平行な平面で切り、上の小さい円錐を取り除いた形。上の円(赤)が半径r、下の円が半径R、斜めの辺が母線l",
    ),
    frame(
      [
        poly([[33, 22], [67, 22], [82, 82], [18, 82]], "final"),
        line([50, 22], [50, 82], "guide", true),
        line([50, 22], [67, 22], "active"),
        line([50, 82], [82, 82], "active"),
        label(56, 19, "r"),
        label(62, 79, "R"),
        label(53, 52, "h"),
        label(78, 50, "l"),
        label(4, 8, "軸断面"),
      ],
      `軸断面は等脚台形。母線l=√(h²+(R−r)²)=√20≈${l.toFixed(2)}`,
    ),
  ];
  // 展開図: 同心の扇形の差(円環の扇形)。外半径L=lR/(R-r)、中心角360R/L
  const L = (l * R) / (R - r);
  const sectorDeg = (360 * R) / L;
  const scale = 3.4;
  const cx = 36;
  const cy = 66;
  const outer = arcPts(cx, cy, L * scale, -sectorDeg / 2, sectorDeg / 2, 48);
  const inner = arcPts(cx, cy, (L - l) * scale, sectorDeg / 2, -sectorDeg / 2, 48);
  frames.push(
    frame(
      [
        poly([...outer, ...inner], "final"),
        line(outer[outer.length - 1], inner[0], "active"),
        dot([cx, cy], "guide", 1.4),
        circle(83, 30, 11, "final"),
        circle(83, 62, 5.5, "active"),
        label(80, 32, "R"),
        label(81, 64, "r"),
        label(58, 52, "l"),
        label(4, 8, "展開図"),
      ],
      `側面の展開図は、中心角約${sectorDeg.toFixed(0)}°の扇形から小さい扇形をくり抜いた帯で、帯の幅が母線l。上下の円(半径Rとr)を付けると円錐台に戻る。側面積はπ(R+r)l`,
    ),
  );
  frames.push(
    frame(
      [
        ...frustumFigure(true),
        label(4, 8, "V=πh(R²+Rr+r²)/3"),
        label(4, 96, "側面積 π(R+r)l"),
      ],
      "体積はπh(R²+Rr+r²)/3で、大きい円錐から小さい円錐を引いて得られる。側面積はπ(R+r)l",
    ),
  );
  return frames;
}

// ---- 角柱・反角柱 ----

function prismSteps(): ShapeFrame[] {
  return [3, 4, 5, 6].map((n) => {
    // 高さを底面の一辺(2sin(π/n))に等しくし、全辺が等しい角柱にする
    const v = prismV(n, 2 * Math.sin(Math.PI / n));
    return projectFrame(
      v,
      edgesByMinDist(v),
      -30,
      20,
      `正${n}角柱。底面の正${n}角形2枚と側面の長方形${n}枚で、面${n + 2}・辺${3 * n}・頂点${2 * n}`,
      `n=${n} F=${n + 2} E=${3 * n} V=${2 * n}`,
    );
  });
}

function antiprismSteps(): ShapeFrame[] {
  return [3, 4, 5, 6].map((n) => {
    const v = antiprismV(n);
    const note =
      n === 3
        ? "三角反角柱は正八面体そのものになる"
        : `上下の正${n}角形を${(180 / n).toFixed(0)}°ねじり、その間を三角形${2 * n}枚でつなぐ`;
    return solidFrame(
      v,
      15,
      34,
      n === 3
        ? `正3反角柱。${note}。面8・辺12・頂点6。三角形を青と白で交互に塗り分け、奥の辺は破線にした`
        : `正${n}反角柱。${note}。面${2 * n + 2}・辺${4 * n}・頂点${2 * n}。上の正${n}角形を赤、側面の三角形を青と白で交互に塗り分け、奥の辺は破線にした`,
      `n=${n} F=${2 * n + 2} E=${4 * n} V=${2 * n}`,
      {
        // 上下の正n角形は赤。三角形は向き(重心の高さ)で青/白に交互に塗る
        faceState: (face, centroid) =>
          face.length !== 3 ? "active" : centroid[2] > 0 ? "final" : "guide",
      },
    );
  });
}

// ---- 立体の族 ----

function johnsonSteps(): ShapeFrame[] {
  const examples: { v: V3[]; text: string; labelText: string }[] = [
    {
      v: [
        [-1, -1, -Math.SQRT2 / 2],
        [1, -1, -Math.SQRT2 / 2],
        [1, 1, -Math.SQRT2 / 2],
        [-1, 1, -Math.SQRT2 / 2],
        [0, 0, Math.SQRT2 / 2],
      ],
      text: "J1 四角錐。全辺が等しく、面は正三角形4枚と正方形1枚(面5・辺8・頂点5)",
      labelText: "J1 F=5 E=8 V=5",
    },
    {
      v: [
        ...[0, 1, 2].map((i): V3 => {
          const t = (2 * Math.PI * i) / 3;
          return [Math.cos(t), Math.sin(t), 0];
        }),
        [0, 0, Math.SQRT2],
        [0, 0, -Math.SQRT2],
      ],
      text: "J12 三角双錐。正三角形6枚だけだが、頂点の集まり方が一様でないため正多面体ではない(面6・辺9・頂点5)",
      labelText: "J12 F=6 E=9 V=5",
    },
    {
      v: [
        ...Array.from({ length: 5 }, (_, i): V3 => {
          const t = (2 * Math.PI * i) / 5;
          return [Math.cos(t), Math.sin(t), 0];
        }),
        [0, 0, 1 / PHI],
        [0, 0, -1 / PHI],
      ],
      text: "J13 五角双錐。正三角形10枚で、正二十面体の上下を切り取った形(面10・辺15・頂点7)",
      labelText: "J13 F=10 E=15 V=7",
    },
    {
      v: [
        ...signs.flatMap((x) => signs.map((y): V3 => [x, y, -2])),
        ...signs.flatMap((x) => signs.map((y): V3 => [x, y, 0])),
        [0, 0, Math.SQRT2],
      ],
      text: "J8 伸長四角錐。立方体の上に四角錐を載せた形で、屋根の正三角形4枚(赤)と壁・底の正方形5枚(青)からなる(面9・辺16・頂点9)。奥の辺は破線。このような立体が全部で92種ある",
      labelText: "J8 F=9 E=16 V=9",
    },
  ];
  const pitches = [-18, 15, 10, 22];
  return examples.map((e, i) =>
    solidFrame(e.v, -25, pitches[i], e.text, e.labelText, {
      // J1・J8は三角形を赤、正方形を青に。三角形だけのJ12・J13は上半分を青、下半分を赤に塗り分ける
      faceState:
        i === 1 || i === 2
          ? (_face, centroid) => (centroid[2] > 0 ? "final" : "active")
          : triRed,
    }),
  );
}

function catalanSteps(): ShapeFrame[] {
  // 立方八面体: (±1,±1,0) の全置換12点
  const cuboctaV: V3[] = [];
  for (const a of signs)
    for (const b of signs) {
      cuboctaV.push([a, b, 0], [a, 0, b], [0, a, b]);
    }
  // 菱形十二面体: 立方体の8点+座標軸上の6点
  const rhombicV: V3[] = [...cubeV, [2, 0, 0], [-2, 0, 0], [0, 2, 0], [0, -2, 0], [0, 0, 2], [0, 0, -2]];
  const rhombicState: FaceStateFn = (_face, centroid) =>
    centroid[0] < -0.5 && centroid[1] < -0.5 ? "active" : "final";
  return [
    solidFrame(
      cuboctaV,
      20,
      24,
      "半正多面体の立方八面体。正三角形8枚(赤)と正方形6枚(青)で、面14・辺24・頂点12。カタランの立体は、この双対として現れる",
      "立方八面体 F=14 V=12",
    ),
    solidFrame(
      rhombicV,
      20,
      24,
      "双対の菱形十二面体。面は合同な菱形12枚(手前の1枚を赤くした)で、頂点14・辺24。面と頂点の数が立方八面体と入れ替わる",
      "菱形十二面体 F=12 V=14",
      { faceState: rhombicState },
    ),
    solidFrame(
      rhombicV,
      55,
      30,
      "向きを変える。カタランの立体は13種あり、面はすべて合同だが正多角形ではない。奥の辺は破線",
      "全13種",
      { faceState: rhombicState },
    ),
    frame(
      [
        ...solidElements(cuboctaV, 20, 24, { box: { cx: 25, cy: 52, size: 42 } }),
        ...solidElements(rhombicV, 20, 24, {
          box: { cx: 75, cy: 52, size: 42 },
          faceState: rhombicState,
        }),
        line([47, 54], [53, 54], "active"),
        line([53, 54], [50.5, 51.5], "active"),
        line([53, 54], [50.5, 56.5], "active"),
        label(8, 16, "立方八面体"),
        label(62, 16, "菱形十二面体"),
        label(10, 84, "F=14 V=12"),
        label(62, 84, "F=12 V=14"),
        label(44, 92, "E=24"),
        label(4, 8, "双対: 面と頂点が入れ替わる"),
      ],
      "双対では、もとの面が頂点に、頂点が面に対応する。立方八面体(面14・頂点12)と菱形十二面体(面12・頂点14)では数が入れ替わり、辺24は変わらない。半正多面体13種の双対がカタランの立体13種になる",
    ),
  ];

}

/**
 * 頂点集合から「正m角形(五芒星を含む)の面」になる部分集合を選び出す。
 * 面の頂点は面の中心から等距離で同一平面上にあり、中心は原点方向にある。
 * 同じ頂点集合でも面の大きさが2通りある場合(大二十面体の三角形など)は大きい方を取る。
 * 検証: 正二十面体の頂点から五角形12組・大きい三角形20組、正十二面体の頂点から
 * 大きい五角形12組が得られ、4種の面数と一致する。
 */
function regularFaceSets(v: V3[], m: number, star: boolean): Face[] {
  const combos: Face[] = [];
  const pick = (start: number, acc: Face) => {
    if (acc.length === m) {
      combos.push([...acc]);
      return;
    }
    for (let i = start; i < v.length; i++) {
      acc.push(i);
      pick(i + 1, acc);
      acc.pop();
    }
  };
  pick(0, []);
  const groups = new Map<number, Face[]>();
  for (const idx of combos) {
    const c = centroid3(v, idx);
    if (Math.hypot(...c) < 1e-6) continue;
    const radii = idx.map((i) => Math.hypot(...sub3(v[i], c)));
    if (Math.max(...radii) - Math.min(...radii) > 1e-6) continue;
    // 面の平面は中心cを通り、法線は原点からcへの方向
    if (idx.some((i) => Math.abs(dot3(sub3(v[i], c), c)) > 1e-6)) continue;
    const key = Math.round(radii[0] * 1000);
    groups.set(key, [...(groups.get(key) ?? []), idx]);
  }
  const largest = [...groups.entries()].sort((a, b) => b[0] - a[0])[0]?.[1] ?? [];
  return largest.map((idx) => {
    const c = centroid3(v, idx);
    const cl = Math.hypot(...c);
    const ax: V3 = [c[0] / cl, c[1] / cl, c[2] / cl];
    const ref: V3 = Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u0 = cross3(ax, ref);
    const ul = Math.hypot(...u0) || 1;
    const u: V3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul];
    const w = cross3(ax, u);
    const around = [...idx].sort((i, j) => {
      const di = sub3(v[i], c);
      const dj = sub3(v[j], c);
      return Math.atan2(dot3(di, w), dot3(di, u)) - Math.atan2(dot3(dj, w), dot3(dj, u));
    });
    // 五芒星は1つ飛ばしに結ぶ順序にする
    return star && m === 5 ? [around[0], around[2], around[4], around[1], around[3]] : around;
  });
}

function keplerPoinsotSteps(): ShapeFrame[] {
  const yaw = 18;
  const pitch = 20;
  // カメラ方向(もとの座標系)。最も手前を向いた面を赤く塗るために使う
  const camDir: V3 = [
    -Math.sin((yaw * Math.PI) / 180) * Math.cos((pitch * Math.PI) / 180),
    -Math.cos((yaw * Math.PI) / 180) * Math.cos((pitch * Math.PI) / 180),
    Math.sin((pitch * Math.PI) / 180),
  ];
  const kinds: {
    v: V3[];
    faces: Face[];
    name: string;
    labelText: string;
    text: string;
  }[] = [
    {
      v: icosaV,
      faces: regularFaceSets(icosaV, 5, true),
      name: "小星型十二面体",
      labelText: "{5/2,5} F=12 E=30 V=12",
      text: "小星型十二面体{5/2,5}。面は五芒星12枚で、とがった頂点が12個ある。手前の五芒星の面を赤く塗った。面12・辺30・頂点12",
    },
    {
      v: icosaV,
      faces: regularFaceSets(icosaV, 5, false),
      name: "大十二面体",
      labelText: "{5,5/2} F=12 E=30 V=12",
      text: "大十二面体{5,5/2}。面は正五角形12枚だが、五角形どうしが内部で交差し、頂点のまわりで星形に並ぶ。面12・辺30・頂点12",
    },
    {
      v: dodecaV,
      faces: regularFaceSets(dodecaV, 5, true),
      name: "大星型十二面体",
      labelText: "{5/2,3} F=12 E=30 V=20",
      text: "大星型十二面体{5/2,3}。面は五芒星12枚で、1つの頂点に3枚集まる。とがりが20個ある。面12・辺30・頂点20",
    },
    {
      v: icosaV,
      faces: regularFaceSets(icosaV, 3, false),
      name: "大二十面体",
      labelText: "{3,5/2} F=20 E=30 V=12",
      text: "大二十面体{3,5/2}。面は正三角形20枚だが、正二十面体より大きな三角形が互いに交差する。頂点図形は五芒星になる。面20・辺30・頂点12",
    },
  ];
  const elementsOf = (kind: (typeof kinds)[number], box?: { cx: number; cy: number; size: number }) => {
    // 最もカメラを向いた面の中心方向を求め、その面だけ赤くする
    let best: V3 = [0, 0, 0];
    let bestDot = -Infinity;
    for (const face of kind.faces) {
      const c = centroid3(kind.v, face);
      const d = dot3(c, camDir) / (Math.hypot(...c) || 1);
      if (d > bestDot) {
        bestDot = d;
        best = c;
      }
    }
    return solidElements(kind.v, yaw, pitch, {
      box,
      faces: kind.faces,
      faceState: (_face, centroid) =>
        dot3(centroid, best) / ((Math.hypot(...centroid) || 1) * (Math.hypot(...best) || 1)) > 0.99
          ? "active"
          : "final",
    });
  };
  const frames = kinds.map((kind) =>
    frame([...elementsOf(kind), label(4, 8, kind.labelText)], kind.text),
  );
  // 最後に4種を並べ、星形の面か交差する面かを見比べられるようにする
  const summary: ShapeElement[] = [label(4, 8, "ケプラー・ポアンソ多面体は4種、辺はいずれも30本")];
  kinds.forEach((kind, i) => {
    const cx = i % 2 === 0 ? 27 : 73;
    const cy = i < 2 ? 32 : 70;
    summary.push(...elementsOf(kind, { cx, cy, size: 34 }));
    summary.push(label(cx - 16, cy + 21, `${kind.name} ${kind.labelText.split(" ")[0]}`));
  });
  frames.push(
    frame(
      summary,
      "4種のまとめ。小星型・大星型は五芒星の面、大十二面体は交差する正五角形、大二十面体は交差する正三角形。いずれも辺は30本で、面どうしが内部で交差する",
    ),
  );
  return frames;
}

// ---- 切頂系・斜方二十・十二面体 ----

/** 切頂系の3方向フレーム。三角形を赤、もとの面が広がった多角形を青に塗り分ける。 */
function truncatedFrames(
  v: V3[],
  descriptions: [string, string, string],
  labelText: string,
  angles: [number, number][],
): ShapeFrame[] {
  return angles.map(([yaw, pitch], i) => solidFrame(v, yaw, pitch, descriptions[i], labelText));
}

function truncatedTetrahedronSteps(): ShapeFrame[] {
  const v = truncatedV(tetraV, 1 / 3);
  return [
    solidFrame(tetraV, 20, 22, "もとの正四面体(面4・辺6・頂点4)。各頂点を切り落とす", "正四面体", {
      faceState: (_face, _centroid, normal) => (normal[2] > 0 ? "active" : "final"),
    }),
    ...truncatedFrames(
      v,
      [
        "切頂四面体。辺を3等分する位置で頂点を切ると、切り口の正三角形4枚(赤)と、もとの面が広がった正六角形4枚(青)になる(面8・辺18・頂点12)",
        "向きを変える。1つの頂点には三角形1枚と六角形2枚が集まる(3.6.6)。奥の辺は破線",
        "中央の赤い三角形が切り口、まわりの青い六角形がもとの面。内角の和は60°+120°+120°=300°。半正多面体の1つ",
      ],
      "F=8 E=18 V=12",
      [
        [20, 22],
        [-18, 38],
        [55, 32],
      ],
    ),
  ];
}

function truncatedCubeSteps(): ShapeFrame[] {
  // 切る割合 t=1/(2+√2) で、切り口の三角形の辺と残る辺が等しくなり正八角形になる
  const v = truncatedV(cubeV, 1 / (2 + Math.SQRT2));
  return [
    solidFrame(cubeV, 24, 20, "もとの立方体(面6・辺12・頂点8)。8つの頂点を切り落とす", "立方体"),
    ...truncatedFrames(
      v,
      [
        "切頂立方体。切り口の正三角形8枚(赤)と、もとの面が広がった正八角形6枚(青)で、面14・辺36・頂点24",
        "向きを変える。1つの頂点には三角形1枚と八角形2枚が集まる(3.8.8)。奥の辺は破線",
        "正面の青い八角形と、その角を埋める赤い三角形が見える。内角の和は60°+135°+135°=330°",
      ],
      "F=14 E=36 V=24",
      [
        [24, 20],
        [52, 32],
        [0, 20],
      ],
    ),
  ];
}

function truncatedDodecahedronSteps(): ShapeFrame[] {
  // 切る割合 t=1/(2+φ) で正十角形になる
  const v = truncatedV(dodecaV, 1 / (2 + PHI));
  return [
    solidFrame(dodecaV, 18, 22, "もとの正十二面体(面12・辺30・頂点20)。20の頂点を切り落とす", "正十二面体"),
    ...truncatedFrames(
      v,
      [
        "切頂十二面体。切り口の正三角形20枚(赤)と、もとの面が広がった正十角形12枚(青)で、面32・辺90・頂点60。手前の面だけを塗り、奥の辺は破線にした",
        "向きを変える。1つの頂点には三角形1枚と十角形2枚が集まる(3.10.10)",
        "正面の大きな青い十角形を、赤い三角形と隣の十角形が囲む。内角の和は60°+144°+144°=348°で、360°にかなり近い",
      ],
      "F=32 E=90 V=60",
      [
        [18, 22],
        [48, 32],
        [0, 26],
      ],
    ),
  ];
}

function rhombicosidodecahedronSteps(): ShapeFrame[] {
  // 一辺2の頂点座標: (1,1,φ³),(φ²,φ,2φ),(2+φ,0,φ²) の偶置換と符号の全組合せ
  const bases: V3[] = [
    [1, 1, PHI ** 3],
    [PHI ** 2, PHI, 2 * PHI],
    [2 + PHI, 0, PHI ** 2],
  ];
  const seen = new Set<string>();
  const v: V3[] = [];
  for (const [x, y, z] of bases)
    for (const p of [[x, y, z], [z, x, y], [y, z, x]] as V3[])
      for (const sx of signs)
        for (const sy of signs)
          for (const sz of signs) {
            const pt: V3 = [sx * p[0], sy * p[1], sz * p[2]];
            const key = pt.map((c) => c.toFixed(9)).join(",");
            if (!seen.has(key)) {
              seen.add(key);
              v.push(pt);
            }
          }
  return projectionFrames(
    v,
    [
      "斜方二十・十二面体。正三角形20枚・正方形30枚・正五角形12枚で、面62・辺120・頂点60",
      "向きを変える。1つの頂点には三角形・正方形・五角形・正方形がこの順に集まる(3.4.5.4)",
      "正十二面体の面を外へ広げ、すき間を正方形と三角形で埋めた形。内角の和は60°+90°+108°+90°=348°",
    ],
    "F=62 E=120 V=60",
    false,
  ).concat(
    mixedVertexFan([3, 4, 5, 4], "頂点配置3.4.5.4。三角形・正方形・五角形・正方形がこの順に集まり、正方形2枚は向かい合う。内角の和348°と360°の差12°が扇形のすき間になる(模式図)。「大」斜方二十・十二面体(切頂二十・十二面体)とは別の立体", "3.4.5.4"),
  );
}

export const ZUKAN4_S4_VISUALIZERS: Record<string, () => ShapeFrame[]> = {
  tetrahedron: tetrahedronSteps,
  cube: cubeSteps,
  octahedron: octahedronSteps,
  dodecahedron: dodecahedronSteps,
  icosahedron: icosahedronSteps,
  "triangular-prism": triangularPrismSteps,
  "square-pyramid": squarePyramidSteps,
  "cone-geometry": coneSteps,
  "cylinder-geometry": cylinderSteps,
  "sphere-geometry": sphereSteps,
  frustum: frustumSteps,
  prism: prismSteps,
  antiprism: antiprismSteps,
  "johnson-solids": johnsonSteps,
  "catalan-solids": catalanSteps,
  "kepler-poinsot-polyhedra": keplerPoinsotSteps,
  "truncated-tetrahedron": truncatedTetrahedronSteps,
  "truncated-cube": truncatedCubeSteps,
  "truncated-dodecahedron": truncatedDodecahedronSteps,
  rhombicosidodecahedron: rhombicosidodecahedronSteps,
};
