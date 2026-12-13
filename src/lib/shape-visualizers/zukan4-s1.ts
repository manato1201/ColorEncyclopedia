import type { ShapeElement, ShapeFrame } from "./base.ts";
import { circle, dot, fitTransform, frame, label, line, path, type Pt } from "./helpers.ts";

/**
 * zukan4 S1(図形・曲線20件)の作図ジェネレータ。
 * 全て数式・作図手順から計算する。数学座標(y上向き)で点列を作り、
 * flip で画面座標(y下向き)に直してから fitTransform で 0〜100 に収める。
 */

const sample = (n: number, from: number, to: number, fn: (t: number) => Pt): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => fn(from + ((to - from) * i) / n));

/** 数学座標の点列を画面座標へ(y反転)。 */
const flip = (pts: Pt[]): Pt[] => pts.map(([x, y]): Pt => [x, -y]);
const flipPt = (p: Pt): Pt => [p[0], -p[1]];

/** 複数の点列をまとめて枠に収める変換を作る(入力は画面座標)。 */
function fitAll(sets: Pt[][], margin = 9): (p: Pt) => Pt {
  return fitTransform(sets.flat(), margin);
}
const mapPts = (fit: (p: Pt) => Pt, pts: Pt[]): Pt[] => pts.map(fit);

/** エピサイクロイド。固定円の外側を円が転がる。R=3r(尖点3つ)を描き、最後に比の違いを比べる。 */
export function epicycloidSteps(): ShapeFrame[] {
  const r = 1;
  const epi = (R: number, t: number): Pt => [
    (R + r) * Math.cos(t) - r * Math.cos(((R + r) / r) * t),
    (R + r) * Math.sin(t) - r * Math.sin(((R + r) / r) * t),
  ];
  const R = 3;
  const full = flip(sample(360, 0, 2 * Math.PI, (t) => epi(R, t)));
  const fit = fitAll([full]);
  const fixed: ShapeElement = (() => {
    const c = fit([0, 0]);
    const edge = fit([R, 0]);
    return circle(c[0], c[1], Math.abs(edge[0] - c[0]), "guide");
  })();
  const frames: ShapeFrame[] = [];
  for (const [t, text] of [
    [Math.PI / 2, "半径rの円が、半径R=3rの固定円の外側を滑らずに転がる。円周上の点の軌跡を追う"],
    [Math.PI, "半周。軌跡は尖点(とがった点)を1つ作って膨らむ"],
    [(3 * Math.PI) / 2, "3/4周。尖点は等間隔に現れる"],
    [2 * Math.PI, "1周で閉じる。尖点は R/r = 3 個。弧長は 8(R+r)、面積は π(R+r)(R+2r)"],
  ] as [number, string][]) {
    const trace = mapPts(fit, flip(sample(240, 0, t, (u) => epi(R, u))));
    const center: Pt = [(R + r) * Math.cos(t), (R + r) * Math.sin(t)];
    const cScr = fit(flipPt(center));
    const rScr = Math.abs(fit([r, 0])[0] - fit([0, 0])[0]);
    frames.push(
      frame(
        [fixed, circle(cScr[0], cScr[1], rScr, "guide"), path(trace, "final"), dot(fit(flipPt(epi(R, t))), "active", 1.5)],
        text,
      ),
    );
  }
  // 比の比較: R=r(カージオイド)、R=2r(ネフロイド)
  const variants = [1, 2].map((k) => flip(sample(300, 0, 2 * Math.PI, (t) => epi(k, t))));
  const fitV = fitAll(variants);
  frames.push(
    frame(
      [
        path(mapPts(fitV, variants[0]), "active"),
        path(mapPts(fitV, variants[1]), "final"),
        label(4, 8, "R=r(尖点1)"),
        label(4, 95, "R=2r(尖点2)"),
      ],
      "比 R/r が整数なら尖点はその個数。R=r がカージオイド、R=2r がネフロイドという特別な場合",
    ),
  );
  return frames;
}

/** ハイポサイクロイド。固定円の内側を円が転がる。R=5r(尖点5つ)。 */
export function hypocycloidSteps(): ShapeFrame[] {
  const r = 1;
  const hypo = (R: number, t: number): Pt => [
    (R - r) * Math.cos(t) + r * Math.cos(((R - r) / r) * t),
    (R - r) * Math.sin(t) - r * Math.sin(((R - r) / r) * t),
  ];
  const R = 5;
  const full = flip(sample(400, 0, 2 * Math.PI, (t) => hypo(R, t)));
  const fit = fitAll([full]);
  const c0 = fit([0, 0]);
  const fixed = circle(c0[0], c0[1], Math.abs(fit([R, 0])[0] - c0[0]), "guide");
  const frames: ShapeFrame[] = [];
  for (const [t, text] of [
    [(2 * Math.PI) / 5, "半径rの円が、半径R=5rの固定円の内側を滑らずに転がる。円周上の点の軌跡を追う"],
    [(4 * Math.PI) / 5, "尖点が等間隔に現れる。内側を転がるので、膨らみは内向き"],
    [2 * Math.PI, "1周で閉じる。尖点は R/r = 5 個。弧長は 8(R-r)、面積は π(R-r)(R-2r)"],
  ] as [number, string][]) {
    const trace = mapPts(fit, flip(sample(300, 0, t, (u) => hypo(R, u))));
    const center: Pt = [(R - r) * Math.cos(t), (R - r) * Math.sin(t)];
    const cScr = fit(flipPt(center));
    const rScr = Math.abs(fit([r, 0])[0] - c0[0]);
    frames.push(
      frame(
        [fixed, circle(cScr[0], cScr[1], rScr, "guide"), path(trace, "final"), dot(fit(flipPt(hypo(R, t))), "active", 1.5)],
        text,
      ),
    );
  }
  const variants = [3, 4].map((k) => flip(sample(300, 0, 2 * Math.PI, (t) => hypo(k, t))));
  const fitV = fitAll(variants);
  frames.push(
    frame(
      [
        path(mapPts(fitV, variants[0]), "active"),
        path(mapPts(fitV, variants[1]), "final"),
        label(4, 8, "R=3r(尖点3)"),
        label(4, 95, "R=4r(尖点4)"),
      ],
      "R=3r がデルトイド、R=4r がアステロイド。R=2r では直径の上を往復する線分に潰れる(トゥースィーの対円)",
    ),
  );
  return frames;
}

/** トラクトリクス。接線の長さ(点から漸近線まで)が一定 a。尾を短めに切り、図を大きくする。 */
export function tractrixSteps(): ShapeFrame[] {
  const a = 1;
  const pt = (t: number): Pt => [a * (t - Math.tanh(t)), a / Math.cosh(t)];
  const right = flip(sample(160, 0, 2.2, pt));
  const left = flip(sample(160, -2.2, 0, pt));
  const fit = fitAll([right, left, flip([[-1.3, 0], [1.3, 0]])], 6);
  const curve: ShapeElement[] = [path(mapPts(fit, [...left, ...right.slice(1)]), "final")];
  const asymptote = line(fit([-1.3, 0]), fit([1.3, 0]), "guide", true);
  // 尖点 (0,a) から漸近線までの高さ a(破線)。接線の長さと等しいことを比べられるようにする
  const height: ShapeElement[] = [
    line(fit(flipPt([0, a])), fit([0, 0]), "guide", true),
    dot(fit(flipPt([0, a])), "active", 1.5),
    label(45, 40, "a"),
  ];
  const tangent = (t: number): ShapeElement[] => {
    const p = pt(t);
    // 接線が漸近線(y=0)と交わる点 q。p から q までの距離はちょうど a
    const q: Pt = [p[0] + a * Math.tanh(t), 0];
    return [line(fit(flipPt(p)), fit(flipPt(q)), "active"), dot(fit(flipPt(p)), "active", 1.5)];
  };
  const frames: ShapeFrame[] = [
    frame(
      [...curve, asymptote, ...height, label(76, 76, "漸近線")],
      "x=a(t-tanh t), y=a/cosh t。原点の真上 (0,a) に尖点をもち、両側へなだらかに伸びて x軸に近づく",
    ),
  ];
  for (const t of [0.7, 1.0, 1.25]) {
    frames.push(
      frame(
        [...curve, asymptote, ...height, ...tangent(t), label(34, 16, "接線の長さ = a(一定)")],
        `点から漸近線までの接線の長さは、どこでもちょうど a。重い物を紐で引くときの軌跡(牽引曲線)`,
      ),
    );
  }
  frames.push(
    frame(
      [
        ...curve,
        asymptote,
        ...height,
        ...tangent(1.0),
        label(70, 42, "接線 = a"),
        label(76, 76, "漸近線"),
        label(14, 76, "囲む面積 = πa²/2"),
      ],
      "曲線と漸近線の間の面積は πa²/2。漸近線のまわりに回すと、負の定曲率をもつ擬球面(シュードスフィア)ができる",
    ),
  );
  return frames;
}

/** 最速降下線。サイクロイド・円弧・直線を同じ時刻の球の位置で比べる(時間は解析式と置換積分)。 */
export function brachistochroneSteps(): ShapeFrame[] {
  const R = 1;
  const thEnd = 4.0;
  const cyc = (t: number): Pt => [R * (t - Math.sin(t)), R * (1 - Math.cos(t))]; // 画面座標(y下向き=落下方向)
  const B = cyc(thEnd);
  const A: Pt = [0, 0];
  // 直線
  const linePt = (s: number): Pt => [B[0] * s, B[1] * s];
  // 円弧: Aで接線が鉛直になる円(中心 (Rc,0))
  const Rc = (B[0] ** 2 + B[1] ** 2) / (2 * B[0]);
  const phiB = Math.acos(1 - B[0] / Rc);
  const arcPt = (phi: number): Pt => [Rc * (1 - Math.cos(phi)), Rc * Math.sin(phi)];
  // 落下時間(g=1、単位は √(R/g))。始点で速度0のため dt=ds/√(2h) は特異で、
  // 素朴な数値積分では数%ずれる。サイクロイド t=θ、直線 t=L√(2u/By) は解析式、
  // 円弧 t=∫√(Rc/(2 sinφ))dφ は φ=v² と置換して特異性を消してから積分する。
  const N = 400;
  const cycPts = sample(N, 0, thEnd, cyc);
  const arcPts = sample(N, 0, phiB, arcPt);
  const linePts = sample(N, 0, 1, linePt);
  const cycTimes = cycPts.map((_, i) => (thEnd * i) / N);
  const lineLen = Math.hypot(B[0], B[1]);
  const lineTimes = linePts.map((_, i) => lineLen * Math.sqrt((2 * (i / N)) / B[1]));
  const arcTimeAt = (phi: number): number => {
    // ∫0^phi √(Rc/(2 sin u)) du、u=v² 置換: ∫0^√phi 2v√(Rc/(2 sin v²)) dv(シンプソン法)
    const M = 200;
    const vmax = Math.sqrt(phi);
    const f = (v: number): number =>
      v === 0 ? Math.sqrt(2 * Rc) : 2 * v * Math.sqrt(Rc / (2 * Math.sin(v * v)));
    let sum = f(0) + f(vmax);
    for (let i = 1; i < M; i++) sum += (i % 2 === 0 ? 2 : 4) * f((vmax * i) / M);
    return (sum * vmax) / (3 * M);
  };
  const arcTimes = arcPts.map((_, i) => arcTimeAt((phiB * i) / N));
  const times = [cycTimes, arcTimes, lineTimes];
  const total = times.map((t) => t[t.length - 1]);
  const posAt = (pts: Pt[], ts: number[], time: number): Pt => {
    if (time >= ts[ts.length - 1]) return pts[pts.length - 1];
    let i = 1;
    while (ts[i] < time) i++;
    const f = (time - ts[i - 1]) / (ts[i] - ts[i - 1]);
    return [pts[i - 1][0] + f * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + f * (pts[i][1] - pts[i - 1][1])];
  };
  const fit = fitAll([cycPts, arcPts, linePts], 10);
  const tracks: ShapeElement[] = [
    path(mapPts(fit, linePts), "guide"),
    path(mapPts(fit, arcPts), "idle"),
    path(mapPts(fit, cycPts), "final"),
    dot(fit(A), "active", 1.6),
    dot(fit(B), "active", 1.6),
    label(4, 8, "A"),
    label(92, 52, "B"),
  ];
  const frames: ShapeFrame[] = [
    frame(
      [...tracks, label(28, 20, "直線"), label(62, 84, "円弧"), label(36, 44, "サイクロイド")],
      "AからBへ重力で滑り降りる3つのコース。直線が最短距離だが、最速とは限らない",
    ),
  ];
  for (const frac of [0.35, 0.7, 1.0]) {
    const time = total[0] * frac;
    const balls: ShapeElement[] = [
      dot(fit(posAt(linePts, times[2], time)), "guide", 1.8),
      dot(fit(posAt(arcPts, times[1], time)), "idle", 1.8),
      dot(fit(posAt(cycPts, times[0], time)), "active", 1.8),
    ];
    const text =
      frac < 1
        ? `同じ時刻の球の位置(時間は積分で計算)。サイクロイドは最初に急降下して速度を稼ぐ`
        : `サイクロイドの球が先にBへ到着。この配置の計算例では所要時間はサイクロイド ${total[0].toFixed(2)}、円弧 ${total[1].toFixed(2)}、直線 ${total[2].toFixed(2)}(単位は √(R/g))`;
    frames.push(frame([...tracks, ...balls], text));
  }
  frames.push(
    frame(
      [...tracks],
      "最速のコースは、円を転がして描くサイクロイドを上下反転したもの。Bより下まで潜ってから登る形になることもある(1696年、ヨハン・ベルヌーイの問題)",
    ),
  );
  return frames;
}

/** 等時曲線。サイクロイドの谷では、どこから離しても最下点までの時間が同じ。 */
export function tautochroneSteps(): ShapeFrame[] {
  const R = 1;
  const cyc = (t: number): Pt => [R * (t - Math.sin(t)), R * (1 - Math.cos(t))]; // 画面座標(y下向き)
  const pts = sample(300, 0, 2 * Math.PI, cyc);
  const fit = fitAll([pts], 6);
  const track = path(mapPts(fit, pts), "final");
  const bottom = fit(cyc(Math.PI));
  const starts = [0.6, 1.5, 2.4]; // 左半分の出発点(パラメータ θ)
  // 運動: cos(θ/2)=cos(θ0/2)cos(ωt)、ω=sqrt(g/(4R))。到達時刻 t=π/(2ω) は θ0 によらない
  const thetaAt = (th0: number, frac: number): number =>
    2 * Math.acos(Math.min(1, Math.cos(th0 / 2) * Math.cos((Math.PI / 2) * frac)));
  const frames: ShapeFrame[] = [
    frame(
      [track, ...starts.map((s) => dot(fit(cyc(s)), "active", 1.8)), dot(bottom, "guide", 1.6)],
      "サイクロイドの谷の3か所から、同時に球を離す。出発点の高さはばらばら",
    ),
  ];
  for (const frac of [0.4, 0.75, 1.0]) {
    const balls = starts.map((s) => dot(fit(cyc(thetaAt(s, frac))), "active", 1.8));
    const text =
      frac < 1
        ? "高い所から離した球ほど速く進む。位置は cos(θ/2)=cos(θ0/2)cos(ωt) で計算している"
        : "3つの球は同時に最下点へ到着する。降下時間は π√(R/g) で、出発点の高さによらない(等時性)";
    frames.push(frame([track, ...balls, dot(bottom, "guide", 1.6)], text));
  }
  // 最終フレーム: 出発点(赤)・途中の位置(灰)・同時到着の最下点を1枚に重ねて等時性を示す
  frames.push(
    frame(
      [
        track,
        line([bottom[0], 30], bottom, "guide", true),
        ...starts.map((s) => dot(fit(cyc(s)), "active", 1.8)),
        ...starts.map((s) => dot(fit(cyc(thetaAt(s, 0.55))), "guide", 1.6)),
        dot(bottom, "active", 2.2),
        line(bottom, [55, 76], "guide", true),
        label(6, 14, "出発の高さはばらばら"),
        label(56, 80, "同時に到着"),
      ],
      "ホイヘンスはこの性質で、振幅によらず周期が一定のサイクロイド振り子を設計した(1673年)。最速降下線と同じサイクロイドが答えになる",
    ),
  );
  return frames;
}

/** クロソイド。曲率が弧長に比例して増える。フレネル積分を数値積分する。 */
export function clothoidSteps(): ShapeFrame[] {
  const N = 600;
  const tMax = 3.4;
  const pts: Pt[] = [[0, 0]];
  let x = 0;
  let y = 0;
  for (let i = 1; i <= N; i++) {
    const t0 = (tMax * (i - 1)) / N;
    const t1 = (tMax * i) / N;
    const tm = (t0 + t1) / 2;
    x += Math.cos((tm * tm) / 2) * (t1 - t0);
    y += Math.sin((tm * tm) / 2) * (t1 - t0);
    pts.push([x, y]);
  }
  const neg = pts.map(([px, py]): Pt => [-px, -py]);
  const all = flip([...neg.slice().reverse(), ...pts.slice(1)]);
  const circBounds: Pt[] = [];
  for (const t of [0.8, 1.6, 2.4]) {
    const idx = Math.round((t / tMax) * N);
    const p = pts[idx];
    const ang = (t * t) / 2;
    const cx = p[0] - Math.sin(ang) / t;
    const cy = p[1] + Math.cos(ang) / t;
    circBounds.push([cx - 1 / t, -(cy - 1 / t)], [cx + 1 / t, -(cy + 1 / t)]);
  }
  const fit = fitAll([all, circBounds], 9);
  const curve = path(mapPts(fit, all), "final");
  const frames: ShapeFrame[] = [
    frame([curve, dot(fit([0, 0]), "active", 1.6)], "クロソイド(オイラー螺旋)。中心ではまっすぐで、外へ行くほどきつく曲がり、渦を巻く"),
  ];
  // 曲率円: 弧長 s=t の点で曲率 κ=t、半径 1/t。接線方向に垂直へ中心を置く
  for (const t of [0.8, 1.6, 2.4]) {
    const idx = Math.round((t / tMax) * N);
    const p = pts[idx];
    const ang = (t * t) / 2;
    const center: Pt = [p[0] - Math.sin(ang) / t, p[1] + Math.cos(ang) / t];
    const cScr = fit(flipPt(center));
    const pScr = fit(flipPt(p));
    const rScr = Math.hypot(pScr[0] - cScr[0], pScr[1] - cScr[1]);
    frames.push(
      frame(
        [curve, circle(cScr[0], cScr[1], rScr, "guide"), dot(pScr, "active", 1.6), label(60, 14, `曲率半径 1/${t.toFixed(1)}`)],
        `この図(A=1)では弧長 s=${t.toFixed(1)} の点で曲率 κ=s、曲率半径は 1/s。進むほど曲率半径が小さくなる`,
      ),
    );
  }
  frames.push(
    frame(
      [curve],
      "直線から円弧へ、曲率を少しずつ増やしながらつなげる緩和曲線として、道路・鉄道のカーブ入口に使われる(クロソイドパラメータ A: R×L=A²)",
    ),
  );
  return frames;
}

/** スーパー楕円(ラメ曲線)。指数 n で形が変わる。 */
export function superellipseSteps(): ShapeFrame[] {
  const sup = (n: number, a = 1, b = 0.8): Pt[] =>
    sample(360, 0, 2 * Math.PI, (t) => {
      const c = Math.cos(t);
      const s = Math.sin(t);
      return [
        a * Math.sign(c) * Math.abs(c) ** (2 / n),
        b * Math.sign(s) * Math.abs(s) ** (2 / n),
      ];
    });
  const fit = fitAll([flip(sup(10))], 10);
  const ellipse = path(mapPts(fit, flip(sup(2))), "guide");
  const frames: ShapeFrame[] = [];
  for (const [n, text] of [
    [2 / 3, "n=2/3: 内側にへこんだ星形(アステロイド型)。|x/a|^n+|y/b|^n=1 の指数 n が形を決める"],
    [1, "n=1: ひし形(直線で囲まれる)"],
    [2, "n=2: 楕円そのもの"],
    [2.5, "n=2.5: 角が丸い長方形に近づく。ピート・ハインがストックホルムのセルゲル広場に採用した指数"],
    [6, "n=6: ほぼ長方形。n→∞ で長方形そのものになる"],
  ] as [number, string][]) {
    frames.push(
      frame(
        [ellipse, path(mapPts(fit, flip(sup(n))), "final"), label(8, 12, `n=${n === 2 / 3 ? "2/3" : n}`)],
        text,
      ),
    );
  }
  return frames;
}

/** スクワークル。n=4 のスーパー楕円。円と正方形の間。 */
export function squircleSteps(): ShapeFrame[] {
  const sup = (n: number): Pt[] =>
    sample(360, 0, 2 * Math.PI, (t) => {
      const c = Math.cos(t);
      const s = Math.sin(t);
      return [Math.sign(c) * Math.abs(c) ** (2 / n), Math.sign(s) * Math.abs(s) ** (2 / n)];
    });
  const fit = fitAll([flip(sup(40))], 10);
  const circ = path(mapPts(fit, flip(sup(2))), "guide");
  const square = path(mapPts(fit, flip([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] as Pt[])), "guide");
  const squir = path(mapPts(fit, flip(sup(4))), "final");
  return [
    frame([circ, label(6, 6, "円: 面積 πr²≈3.14r²")], "まず円 |x|²+|y|²=r²"),
    frame([circ, square, label(6, 6, "正方形: 面積 4r²")], "同じ幅の正方形を重ねる。円との間には角の部分に隙間がある"),
    frame(
      [circ, square, squir, label(6, 6, "スクワークル: 面積≈3.71r²")],
      "スクワークル |x|⁴+|y|⁴=r⁴(n=4のスーパー楕円)は、その隙間を3分の2ほど埋める。面積は約3.71r²で、円と正方形の間",
    ),
    frame(
      [squir],
      "辺はほぼまっすぐで角だけが丸い。アプリのアイコンや家具・建築の角丸に近い形として使われる(定義は文献により幅がある)",
    ),
  ];
}

/** オージーカーブ。逆向きの2円弧をつないだS字。 */
export function ogeeCurveSteps(): ShapeFrame[] {
  // 数学座標: 円弧1 中心(1,0) 半径1 で (0,0)->(1,1)、円弧2 中心(1,2) 半径1 で (1,1)->(2,2)
  const arc1 = sample(60, Math.PI, Math.PI / 2, (t): Pt => [1 + Math.cos(t), Math.sin(t)]);
  const arc2 = sample(60, -Math.PI / 2, 0, (t): Pt => [1 + Math.cos(t), 2 + Math.sin(t)]);
  const sCurve = flip([...arc1, ...arc2.slice(1)]);
  // 前半は曲率円まで枠に収める fit、最終フレームは S字そのものを枠いっぱいに収める fit
  const fitGuide = fitAll([sCurve, flip([[0, -1], [2, 3]])], 10);
  const fit = fitAll([sCurve], 8);
  const c1 = fitGuide(flipPt([1, 0]));
  const c2 = fitGuide(flipPt([1, 2]));
  const rScr = Math.abs(fitGuide([1, 0])[0] - fitGuide([0, 0])[0]);
  const infl = fit(flipPt([1, 1]));
  const frames: ShapeFrame[] = [
    frame(
      [path(mapPts(fitGuide, flip(arc1)), "final"), circle(c1[0], c1[1], rScr, "guide"), dot(c1, "guide", 1.4)],
      "まず半径1の円弧を描く。中心は右側にある",
    ),
    frame(
      [
        path(mapPts(fitGuide, sCurve), "final"),
        circle(c1[0], c1[1], rScr, "guide"),
        circle(c2[0], c2[1], rScr, "guide"),
        dot(c1, "guide", 1.4),
        dot(c2, "guide", 1.4),
        dot(fitGuide(flipPt([1, 1])), "active", 1.6),
      ],
      "つなぎ目で中心が反対側へ移る。接線はつながるが、曲がる向きが逆転する(変曲点)。これがS字のオージー",
    ),
  ];
  // オージーアーチ: 左右それぞれ「下の円弧+逆向きの上の円弧」で頂点に集まる
  // 左側: 始点(-1,0)で接線が鉛直、変曲点で接線角35°、頂点(0,h)で接線角60°になるよう半径を解く
  const psi = (35 * Math.PI) / 180;
  const phi = (60 * Math.PI) / 180;
  const r2 = 0.8;
  const p1x = -(r2 * (Math.sin(phi) - Math.sin(psi))); // 変曲点のx(頂点x=0から逆算)
  const r1 = (p1x + 1) / (1 - Math.sin(psi));
  const c1a: Pt = [-1 + r1, 0];
  const p1: Pt = [c1a[0] + r1 * Math.cos(psi + Math.PI / 2), r1 * Math.sin(psi + Math.PI / 2)];
  const c2a: Pt = [p1[0] - r2 * Math.sin(psi), p1[1] + r2 * Math.cos(psi)];
  const lowerArc = sample(50, Math.PI, psi + Math.PI / 2, (t): Pt => [c1a[0] + r1 * Math.cos(t), c1a[1] + r1 * Math.sin(t)]);
  const upperArc = sample(50, psi - Math.PI / 2, phi - Math.PI / 2, (t): Pt => [c2a[0] + r2 * Math.cos(t), c2a[1] + r2 * Math.sin(t)]);
  const arch = (sign: number): Pt[] =>
    flip([...lowerArc, ...upperArc.slice(1)].map(([px, py]): Pt => [sign * px, py]));
  const archL = arch(-1);
  const archR = arch(1);
  const fitA = fitAll([archL, archR], 10);
  frames.push(
    frame(
      [path(mapPts(fitA, archL), "final"), path(mapPts(fitA, archR), "final")],
      "S字を左右対称に2本置き、頂点で交わらせるとオージーアーチ(ゴシック建築の装飾アーチ)になる",
    ),
  );
  frames.push(
    frame(
      [
        path(mapPts(fit, sCurve), "final"),
        // 変曲点での接線(45°)。向きは連続で、曲がる向きだけが反転する
        line([infl[0] - 11, infl[1] + 11], [infl[0] + 11, infl[1] - 11], "guide", true),
        dot(infl, "active", 1.8),
        line(infl, [57, 60], "guide", true),
        label(58, 64, "変曲点"),
        label(6, 14, "曲率の符号が反転"),
      ],
      "接線の向きは連続でも曲率は符号が反転する。モールディング(繰形)の断面や、道路・線路のS字カーブの考え方にも現れる",
    ),
  );
  return frames;
}

/** ディオクレスのシッソイド。y²=x³/(2a-x)。立方体倍積の作図。 */
export function cissoidSteps(): ShapeFrame[] {
  const a = 1;
  const cis = (t: number): Pt => {
    // 媒介変数 t=tanθ: x=2a t²/(1+t²), y=2a t³/(1+t²)
    return [(2 * a * t * t) / (1 + t * t), (2 * a * t ** 3) / (1 + t * t)];
  };
  const upper = flip(sample(200, 0, 1.7, cis));
  const lower = flip(sample(200, -1.7, 0, cis));
  const fit = fitAll([upper, lower, flip([[2 * a, 2.4], [2 * a, -2.4]])], 9);
  const curve: ShapeElement[] = [path(mapPts(fit, [...lower, ...upper.slice(1)]), "final")];
  const circC = fit(flipPt([a, 0]));
  const circ = circle(circC[0], circC[1], Math.abs(fit([a, 0])[0] - fit([0, 0])[0]), "guide");
  const asymptote = line(fit(flipPt([2 * a, 2.4])), fit(flipPt([2 * a, -2.4])), "guide", true);
  const frames: ShapeFrame[] = [
    frame([circ, asymptote, label(74, 12, "漸近線 x=2a")], "直径2aの円と、その端点での接線(x=2a)を用意する"),
  ];
  for (const t of [0.5, 0.9, 1.2]) {
    const p = cis(t);
    // 原点からの半直線: 円との交点 C、接線との交点 B=(2a, 2a t)。OP=CB になる
    const C: Pt = [(2 * a) / (1 + t * t), (2 * a * t) / (1 + t * t)];
    const B: Pt = [2 * a, 2 * a * t];
    frames.push(
      frame(
        [
          circ,
          asymptote,
          ...curve,
          line(fit([0, 0]), fit(flipPt(B)), "guide"),
          dot(fit(flipPt(C)), "guide", 1.4),
          dot(fit(flipPt(p)), "active", 1.7),
          label(10, 88, "OP = CB"),
        ],
        "原点からの半直線が円と交わる点C、接線と交わる点Bに対して、OP=CB となる点Pの軌跡がシッソイド",
      ),
    );
  }
  frames.push(
    frame(
      [...curve, asymptote, label(8, 12, "y²=x³/(2a-x)")],
      "原点に尖点をもち、x=2a に漸近する。曲線と漸近線の間の面積は 3πa²(円の面積の3倍)。立方体の体積を2倍にする作図に使われた",
    ),
  );
  return frames;
}

/** ストロフォイド。y²=x²(a-x)/(a+x)。輪と漸近線。枝は |y|≤1.5a で切り、輪を大きく見せる。 */
export function strophoidSteps(): ShapeFrame[] {
  const a = 1;
  // 媒介変数 t=y/x: x=a(1-t²)/(1+t²), y=a t(1-t²)/(1+t²)
  const pt = (t: number): Pt => [(a * (1 - t * t)) / (1 + t * t), (a * t * (1 - t * t)) / (1 + t * t)];
  // |y|=1.5a になる t(枝の切り口)。t≈2.244 で x≈-0.7a、漸近線 x=-a への接近が見える
  const tClip = 2.244;
  const loop = flip(sample(240, -1, 1, pt));
  const branchU = flip(sample(160, 1.02, tClip, pt));
  const branchL = flip(sample(160, -tClip, -1.02, pt));
  const fit = fitAll([loop, branchU, branchL, flip([[-a, 1.5], [-a, -1.5]])], 7);
  const curve: ShapeElement[] = [
    path(mapPts(fit, loop), "final"),
    path(mapPts(fit, branchU), "final"),
    path(mapPts(fit, branchL), "final"),
  ];
  const asymptote = line(fit(flipPt([-a, 1.5])), fit(flipPt([-a, -1.5])), "guide", true);
  const fitLoop = fitAll([loop], 12);
  return [
    frame(
      [path(mapPts(fitLoop, loop), "final"), dot(fitLoop([0, 0]), "active", 1.6), label(18, 34, "結節点")],
      "まず右側の輪。原点で自分自身と交わる(結節点)。交わる2本の接線は y=x と y=-x",
    ),
    frame(
      [...curve, asymptote, label(2, 12, "漸近線 x=-a")],
      "左側の2本の枝は、x=-a の直線に漸近しながら伸びていく",
    ),
    frame(
      [
        ...curve,
        asymptote,
        // 結節点の2接線 y=±x は原点の近くまで短く引き、輪と重ねない
        line(fit(flipPt([-0.38, -0.38])), fit(flipPt([0.38, 0.38])), "guide", true),
        line(fit(flipPt([-0.38, 0.38])), fit(flipPt([0.38, -0.38])), "guide", true),
        dot(fit([0, 0]), "active", 1.6),
        label(2, 12, "漸近線 x=-a"),
        label(52, 12, "y²=x²(a-x)/(a+x)"),
        label(61, 53, "輪"),
        label(58, 94, "輪の面積≈0.43a²"),
      ],
      "y²=x²(a-x)/(a+x)。輪の面積は a²(2-π/2)≈0.43a²。シッソイドと同じく、円と直線から作図できる3次曲線",
    ),
  ];
}

/** ニコメデスのコンコイド。r=a/cosθ±l。l と a の大小で形が変わる。枝の尾を切り、輪を大きく見せる。 */
export function conchoidSteps(): ShapeFrame[] {
  const a = 1;
  // t=tanθ で表す: 外側 (a + l/√(1+t²), a t + l t/√(1+t²))、内側は符号反転
  const branchPt = (l: number, sign: number, t: number): Pt => {
    const s = 1 / Math.sqrt(1 + t * t);
    return [a + sign * l * s, a * t + sign * l * t * s];
  };
  const branch = (l: number, sign: number, tMax: number): Pt[] =>
    sample(240, -tMax, tMax, (t) => branchPt(l, sign, t));
  // [l, 外枝の t 範囲, 内枝の t 範囲, 基準線の半分の長さ, 説明]
  // l=1.6 の内枝は t=±1.249 で原点を通って輪が閉じるので、そこまで描く
  const cases: [number, number, number, number, string][] = [
    [0.6, 1.3, 1.3, 1.9, "l<a: 内側の枝はへこむだけ(くぼみ)"],
    [1.0, 1.3, 1.3, 1.9, "l=a: 内側の枝が原点で尖る(尖点)"],
    [1.6, 0.92, 1.32, 2.0, "l>a: 内側の枝が輪を作る。角度の3等分や立方体倍積の作図に使われた"],
  ];
  const frames: ShapeFrame[] = [];
  for (const [l, tOuter, tInner, baseHalf, text] of cases) {
    const outer = flip(branch(l, 1, tOuter));
    const inner = flip(branch(l, -1, tInner));
    const fit = fitAll([outer, inner, flip([[a, baseHalf], [a, -baseHalf]])], 7);
    const elements: ShapeElement[] = [
      line(fit(flipPt([a, baseHalf])), fit(flipPt([a, -baseHalf])), "guide", true),
      path(mapPts(fit, outer), "final"),
      path(mapPts(fit, inner), "active"),
      dot(fit([0, 0]), "active", 1.6),
      label(8, 92, `l=${l}a`),
      label(24, 12, "基準線 x=a"),
    ];
    if (l > a) {
      // 作図の仕組みを1本の半直線で示す: 基準線上の点 B から前後 l の点 P(外枝)・Q(内枝)
      const t = 0.55;
      const B: Pt = [a, a * t];
      const P = branchPt(l, 1, t);
      const Q = branchPt(l, -1, t);
      elements.push(
        line(fit([0, 0]), fit(flipPt(P)), "guide"),
        dot(fit(flipPt(B)), "guide", 1.5),
        dot(fit(flipPt(P)), "final", 1.6),
        dot(fit(flipPt(Q)), "active", 1.6),
        label(64, 27, "l"),
        label(36, 42, "l"),
      );
    }
    frames.push(
      frame(
        elements,
        `原点から引いた半直線が基準線 x=a と交わる点から、一定の距離 l だけ前後に取った点の軌跡。${text}`,
      ),
    );
  }
  return frames;
}

/** アニェージの魔女。y=a³/(x²+a²)。円を使った作図。 */
export function witchOfAgnesiSteps(): ShapeFrame[] {
  const a = 1;
  const curvePts = flip(sample(240, -1.9, 1.9, (x): Pt => [x, a ** 3 / (x * x + a * a)]));
  const fit = fitAll([curvePts, flip([[-1.9, 0], [1.9, 0]])], 9);
  const curve = path(mapPts(fit, curvePts), "final");
  const circC = fit(flipPt([0, a / 2]));
  const circ = circle(circC[0], circC[1], Math.abs(fit([0, 0])[1] - circC[1]), "guide");
  const topLine = line(fit(flipPt([-1.9, a])), fit(flipPt([1.9, a])), "guide", true);
  const xAxis = line(fit(flipPt([-1.9, 0])), fit(flipPt([1.9, 0])), "guide");
  const frames: ShapeFrame[] = [
    frame([circ, topLine, xAxis], "直径aの円(中心は原点の真上 a/2)と、円の頂点を通る水平線を用意する"),
  ];
  for (const phi of [0.5, 0.9]) {
    // 半直線: 水平線との交点 B=(a tanφ, a)、円との交点 C=(a sinφcosφ, a cos²φ)、P=(x_B, y_C)
    const B: Pt = [a * Math.tan(phi), a];
    const C: Pt = [a * Math.sin(phi) * Math.cos(phi), a * Math.cos(phi) ** 2];
    const P: Pt = [B[0], C[1]];
    frames.push(
      frame(
        [
          circ,
          topLine,
          xAxis,
          curve,
          line(fit([0, 0]), fit(flipPt(B)), "guide"),
          line(fit(flipPt(B)), fit(flipPt(P)), "guide", true),
          line(fit(flipPt(C)), fit(flipPt(P)), "guide", true),
          dot(fit(flipPt(P)), "active", 1.7),
        ],
        "原点からの半直線が水平線と交わる点Bの真下、円と交わる点Cと同じ高さに点Pを取る。その軌跡がこの曲線",
      ),
    );
  }
  frames.push(
    frame(
      [curve, xAxis, label(8, 12, "y=a³/(x²+a²)")],
      "頂点 (0,a) から両側へなだらかに下がり、x軸に漸近する。曲線の下の面積は πa²(作図に使った円の面積の4倍)",
    ),
  );
  return frames;
}

/** デカルトの葉形。x³+y³=3axy。輪と漸近線。 */
export function foliumSteps(): ShapeFrame[] {
  const a = 1;
  const pt = (t: number): Pt => [(3 * a * t) / (1 + t ** 3), (3 * a * t * t) / (1 + t ** 3)];
  const loop = flip(sample(300, 0, 6, pt).concat(sample(60, 6, 60, pt)));
  const branch1 = flip(sample(160, -0.92, -0.05, pt)); // t→-1 で無限遠
  const branch2 = flip(sample(160, -8, -1.08, pt));
  const clip = (pts: Pt[]): Pt[] => pts.filter(([x, y]) => Math.abs(x) < 3.4 && Math.abs(y) < 3.4);
  const fit = fitAll([loop, clip(branch1), clip(branch2)], 9);
  const asymptote = line(fit(flipPt([-3, 2])), fit(flipPt([2, -3])), "guide", true);
  const fitLoop = fitAll([loop], 12);
  return [
    frame(
      [path(mapPts(fitLoop, loop), "final"), dot(fitLoop([0, 0]), "active", 1.6), label(22, 80, "結節点")],
      "第1象限の輪。原点で自分自身と交わり、接線は x軸と y軸。輪の面積は 3a²/2",
    ),
    frame(
      [
        path(mapPts(fit, loop), "final"),
        path(mapPts(fit, clip(branch1)), "final"),
        path(mapPts(fit, clip(branch2)), "final"),
        asymptote,
        label(8, 88, "漸近線 x+y+a=0"),
      ],
      "輪の両端は原点を抜けて伸び、直線 x+y+a=0 に漸近する。x³+y³=3axy(1638年、デカルト)",
    ),
    frame(
      [
        path(mapPts(fit, loop), "final"),
        path(mapPts(fit, clip(branch1)), "final"),
        path(mapPts(fit, clip(branch2)), "final"),
        asymptote,
        dot(fit(flipPt([1.5, 1.5])), "active", 1.6),
      ],
      "直線 y=x に対して対称で、輪の頂点は (3a/2, 3a/2)。フェルマーが接線の求め方を示した曲線としても知られる",
    ),
  ];
}

/** リマソン。r=a+b cosθ。比 a/b で形が変わる。 */
export function limaconSteps(): ShapeFrame[] {
  const b = 1;
  const lim = (a: number): Pt[] =>
    sample(360, 0, 2 * Math.PI, (t) => {
      const r = a + b * Math.cos(t);
      return [r * Math.cos(t), r * Math.sin(t)];
    });
  const cases: [number, string][] = [
    [2.5, "a>2b: 凸型(へこみなし)。楕円に似るが、左右非対称"],
    [1.5, "b<a<2b: 左側がへこむ(くぼみ型)"],
    [1.0, "a=b: カージオイドになる(尖点)"],
    [0.6, "a<b: 内側に輪ができる(内輪型)"],
  ];
  return cases.map(([a, text]) => {
    const pts = flip(lim(a));
    const fit = fitAll([pts], 10);
    return frame(
      [path(mapPts(fit, pts), "final"), dot(fit([0, 0]), "guide", 1.4), label(8, 12, `a=${a}b`)],
      `r=a+b cosθ。${text}。面積は π(a²+b²/2)(内輪型では符号込みの値)`,
    );
  });
}

/** リトゥウス。r²θ=a²。巻くほど原点に近づく。 */
export function lituusSteps(): ShapeFrame[] {
  const a = 2.2;
  const pt = (t: number): Pt => {
    const r = a / Math.sqrt(t);
    return [r * Math.cos(t), r * Math.sin(t)];
  };
  const full = flip(sample(600, 0.35, 6 * Math.PI, pt));
  const fit = fitAll([full], 9);
  const frames: ShapeFrame[] = [];
  for (const [turns, text] of [
    [1, "r=a/√θ。θが小さいと遠くにあり、巻き始める"],
    [2, "1周するごとに原点へ近づく。アルキメデスの螺旋とは逆に、内側へ巻き込む"],
    [3, "何周しても原点には届かない。θ→∞ で r→0 と近づき続ける"],
  ] as [number, string][]) {
    const pts = flip(sample(400, 0.35, 2 * Math.PI * turns, pt));
    frames.push(frame([path(mapPts(fit, pts), "final"), dot(fit([0, 0]), "active", 1.5)], text));
  }
  frames.push(
    frame(
      [path(mapPts(fit, full), "final"), dot(fit([0, 0]), "active", 1.5), label(8, 12, "r²θ=a²")],
      "θ→0 では r→∞ となり、x軸が漸近線になる。コーツ(1722年)が名付けた、司教杖(リトゥウス)に似た曲線",
    ),
  );
  return frames;
}

/** フェルマーの渦巻。r=a√θ。両方向の枝と、等角度刻みでの r² の等間隔な増加。 */
export function fermatSpiralSteps(): ShapeFrame[] {
  const a = 1;
  const branch = (sign: number, tMax: number): Pt[] =>
    sample(400, 0, tMax, (t) => {
      const r = sign * a * Math.sqrt(t);
      return [r * Math.cos(t), r * Math.sin(t)];
    });
  const tMax = 5 * Math.PI;
  const fit = fitAll([flip(branch(1, tMax)), flip(branch(-1, tMax))], 9);
  const frames: ShapeFrame[] = [
    frame(
      [path(mapPts(fit, flip(branch(1, 2 * Math.PI))), "final"), dot(fit([0, 0]), "active", 1.5)],
      "r=a√θ。角度が増えるほど半径が伸びるが、伸び方はだんだん緩やかになる",
    ),
    frame(
      [
        path(mapPts(fit, flip(branch(1, tMax))), "final"),
        path(mapPts(fit, flip(branch(-1, tMax))), "active"),
      ],
      "rの符号を反転したもう一方の枝と合わせると、原点対称の渦巻になる",
    ),
  ];
  // 等しい角度刻みの点: r²=a²θ なので r² が等間隔に増える
  const dots: ShapeElement[] = [];
  for (let k = 1; k <= 10; k++) {
    const t = (k * Math.PI) / 2;
    const r = a * Math.sqrt(t);
    dots.push(dot(fit(flipPt([r * Math.cos(t), r * Math.sin(t)])), "active", 1.5));
  }
  frames.push(
    frame(
      [path(mapPts(fit, flip(branch(1, tMax))), "final"), ...dots],
      "90°ごとに点を打つと、r² の増え方が一定になる(r²=a²θ)。黄金角刻みの点列では種1個あたりの面積が一定になり、ひまわりの種の並びのモデルにも使われる",
    ),
  );
  return frames;
}

/** 双曲渦巻。rθ=a。漸近線 y=a。a=1 とし、渦と漸近線の接近が同時に見える範囲に収める。 */
export function hyperbolicSpiralSteps(): ShapeFrame[] {
  const a = 1;
  const t0 = 0.65; // 始点は漸近線 y=a のすぐ下 (y≈0.93a) に来る
  const pt = (t: number): Pt => {
    const r = a / t;
    return [r * Math.cos(t), r * Math.sin(t)];
  };
  const full = flip(sample(700, t0, 6 * Math.PI, pt));
  const fit = fitAll([full, flip([[-0.55, a], [1.45, a]])], 7);
  const asymptote = line(fit(flipPt([-0.55, a])), fit(flipPt([1.45, a])), "guide", true);
  const frames: ShapeFrame[] = [];
  for (const [turns, text] of [
    [1, "r=a/θ。θが小さいと遠くにあり、巻き始める"],
    [2, "巻くごとに原点へ近づく。リトゥウス(r=a/√θ)より速く縮む"],
    [3, "何周しても原点には届かない。弧の長さは無限に伸びる"],
  ] as [number, string][]) {
    const pts = flip(sample(500, t0, 2 * Math.PI * turns, pt));
    frames.push(
      frame([asymptote, path(mapPts(fit, pts), "final"), dot(fit([0, 0]), "active", 1.5), label(8, 19, "漸近線 y=a")], text),
    );
  }
  const start = fit(flipPt(pt(t0)));
  frames.push(
    frame(
      [
        asymptote,
        path(mapPts(fit, full), "final"),
        dot(fit([0, 0]), "active", 1.5),
        dot(start, "active", 1.6),
        // 始点から漸近線までの短い隙間。θ→0 でこの隙間が0に近づく
        line(start, [start[0], fit(flipPt([0, a]))[1]], "guide", true),
        label(8, 19, "漸近線 y=a"),
        label(85, 36, "θ→0"),
        label(8, 92, "rθ=a"),
      ],
      "θ→0 の端は直線 y=a に漸近する。ヴァリニョン(1704年)が調べた渦巻",
    ),
  );
  return frames;
}

/** テオドロスの渦巻。直角三角形を継ぎ足して √2, √3, … を作る。 */
export function spiralOfTheodorusSteps(): ShapeFrame[] {
  // 頂点列: 原点O、P0=(1,0)。Pk は |OPk|=√(k+1)、角の増分 arctan(1/√k)
  const verts: Pt[] = [[1, 0]];
  let ang = 0;
  for (let k = 1; k <= 17; k++) {
    ang += Math.atan(1 / Math.sqrt(k));
    verts.push([Math.sqrt(k + 1) * Math.cos(ang), Math.sqrt(k + 1) * Math.sin(ang)]);
  }
  const fit = fitAll([flip(verts), [[0, 0]]], 9);
  const O = fit([0, 0]);
  const tri = (k: number): ShapeElement[] => [
    line(O, fit(flipPt(verts[k - 1])), "guide"),
    line(fit(flipPt(verts[k - 1])), fit(flipPt(verts[k])), "active"),
    line(O, fit(flipPt(verts[k])), "final"),
  ];
  const frames: ShapeFrame[] = [
    frame(
      [...tri(1), label(55, 36, "√2")],
      "辺の長さ1の直角二等辺三角形。斜辺は √2",
    ),
    frame(
      [...tri(1), ...tri(2), ...tri(3), label(58, 28, "√4=2")],
      "斜辺を底辺にして、高さ1の直角三角形を継ぎ足す。斜辺は √3、√4=2、…と増える",
    ),
  ];
  const upTo = (n: number): ShapeElement[] => {
    const els: ShapeElement[] = [];
    for (let k = 1; k <= n; k++) els.push(...tri(k));
    return els;
  };
  frames.push(
    frame(upTo(9), "√10 まで。三角形の角は arctan(1/√k) ずつ増え、渦巻状に並ぶ"),
  );
  frames.push(
    frame(
      upTo(16),
      "√17 の三角形までで、角の合計は約351°。あと少しで1周する",
    ),
  );
  frames.push(
    frame(
      [...upTo(16), ...tri(17)],
      "次の三角形(斜辺 √18)で角の合計が約365°となり、最初の三角形と重なる。プラトン『テアイテトス』では √17 までが語られる",
    ),
  );
  return frames;
}

/** ネフロイド。エピサイクロイド R=2r。尖点2つ。 */
export function nephroidSteps(): ShapeFrame[] {
  const r = 1;
  const R = 2;
  const pt = (t: number): Pt => [
    (R + r) * Math.sin(t) - r * Math.sin(((R + r) / r) * t),
    (R + r) * Math.cos(t) - r * Math.cos(((R + r) / r) * t),
  ]; // 尖点が上下に来る向きに回転(本文の式は未回転で尖点は左右)
  const full = flip(sample(360, 0, 2 * Math.PI, pt));
  const fit = fitAll([full], 10);
  const c0 = fit([0, 0]);
  const fixed = circle(c0[0], c0[1], Math.abs(fit([R, 0])[0] - c0[0]), "guide");
  const frames: ShapeFrame[] = [];
  for (const [t, text] of [
    [Math.PI / 2, "半径rの円が、半径R=2rの固定円の外側を転がる。円周上の点の軌跡を追う"],
    [Math.PI, "半周で反対側の尖点に到着する"],
    [2 * Math.PI, "1周で閉じる。尖点2つの腎臓形(ネフロイド)。弧長は 24r、面積は 12πr²"],
  ] as [number, string][]) {
    const trace = mapPts(fit, flip(sample(300, 0, t, pt)));
    const center: Pt = [(R + r) * Math.sin(t), (R + r) * Math.cos(t)];
    const cScr = fit(flipPt(center));
    const rScr = Math.abs(fit([r, 0])[0] - c0[0]);
    frames.push(
      frame(
        [fixed, circle(cScr[0], cScr[1], rScr, "guide"), path(trace, "final"), dot(fit(flipPt(pt(t))), "active", 1.5)],
        text,
      ),
    );
  }
  frames.push(
    frame(
      [path(mapPts(fit, full), "final")],
      "円形の反射面に平行光線が当たってできる火線は、ネフロイドの半分になる。カップの光の模様も、光源が遠い場合はこれに近づく",
    ),
  );
  return frames;
}

export const ZUKAN4_S1_VISUALIZERS: Record<string, () => ShapeFrame[]> = {
  epicycloid: epicycloidSteps,
  hypocycloid: hypocycloidSteps,
  tractrix: tractrixSteps,
  brachistochrone: brachistochroneSteps,
  tautochrone: tautochroneSteps,
  clothoid: clothoidSteps,
  superellipse: superellipseSteps,
  squircle: squircleSteps,
  "ogee-curve": ogeeCurveSteps,
  "cissoid-of-diocles": cissoidSteps,
  strophoid: strophoidSteps,
  "conchoid-of-nicomedes": conchoidSteps,
  "witch-of-agnesi": witchOfAgnesiSteps,
  "folium-of-descartes": foliumSteps,
  limacon: limaconSteps,
  lituus: lituusSteps,
  "fermat-spiral": fermatSpiralSteps,
  "hyperbolic-spiral": hyperbolicSpiralSteps,
  "spiral-of-theodorus": spiralOfTheodorusSteps,
  nephroid: nephroidSteps,
};
