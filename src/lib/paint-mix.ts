/**
 * 混色ゲームの計算。絵具(減法混色)を混ぜた色と、お題の色との近さを出す。
 *
 * 混色は Kubelka–Munk の考え方を、色の3チャンネルに簡略化して使う。
 * 実際の絵具は波長ごとに光を吸収・散乱するが、ここでは各絵具の反射率を RGB(線形)の3値だけで持つ。
 * そのため「青+黄=緑」「赤+白=桃」のような傾向は出るが、実物の絵具の色と一致するわけではない。
 *
 * 近さは CIEDE2000(ΔE00)で測る。知覚の差に近いように補正された色差の式で、
 * このサイトの比較ラボで使う ΔE76(Lab 上の距離)より、色相や彩度による見え方の違いを反映する。
 */

import { hexToRgb, rgbToHex, rgbToLab, type Lab, type Rgb } from "./color-math.ts";

export type Paint = {
  id: string;
  name: string;
  /** チューブから出したときの色(sRGB)。反射率の元にする。 */
  hex: string;
  /**
   * 散乱の強さ(Kubelka–Munk の S)。大きいほど、混ぜたときに色を強く引っ張る。
   * 白は光をよく散乱するので、少量でも色を淡くする。
   */
  strength: number;
};

/** 絵具は9色。並び順がそのまま画面の並びと、お題の配合(recipe)の並びになる。 */
export const PAINTS: readonly Paint[] = [
  { id: "yellow", name: "黄", hex: "#F4CE1C", strength: 1 },
  { id: "orange", name: "橙", hex: "#EE7A18", strength: 1 },
  { id: "red", name: "赤", hex: "#CF2A2B", strength: 1 },
  { id: "pink", name: "桃", hex: "#D93B86", strength: 1 },
  { id: "violet", name: "紫", hex: "#6A3FA2", strength: 1 },
  { id: "blue", name: "青", hex: "#2455C3", strength: 1 },
  { id: "cyan", name: "青緑", hex: "#10A2B3", strength: 1 },
  { id: "white", name: "白", hex: "#F6F2E7", strength: 5 },
  { id: "black", name: "黒", hex: "#1D1A19", strength: 1 },
];

/** 一度に使える絵具の滴数。これを超えて足せない。 */
export const MAX_DROPS = 12;

// ---- sRGB ⇄ 線形 ----

function toLinear(c8: number): number {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function fromLinear(l: number): number {
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
}

// ---- Kubelka–Munk ----

const R_MIN = 0.004;
const R_MAX = 0.995;

/** 反射率 R → K/S。暗い(R が小さい)ほど大きい。 */
function ksOfReflectance(r: number): number {
  const rr = Math.min(R_MAX, Math.max(R_MIN, r));
  return ((1 - rr) * (1 - rr)) / (2 * rr);
}

/** K/S → 反射率 R(無限の厚みで塗った場合)。 */
function reflectanceOfKs(ks: number): number {
  return 1 + ks - Math.sqrt(ks * ks + 2 * ks);
}

type PaintKs = { ks: [number, number, number]; s: number };

const PAINT_KS: readonly PaintKs[] = PAINTS.map((p) => {
  const { r, g, b } = hexToRgb(p.hex);
  return {
    ks: [ksOfReflectance(toLinear(r)), ksOfReflectance(toLinear(g)), ksOfReflectance(toLinear(b))],
    s: p.strength,
  };
});

/** 各絵具の滴数(PAINTS と同じ並び)。 */
export type Drops = readonly number[];

export function emptyDrops(): number[] {
  return PAINTS.map(() => 0);
}

export function totalDrops(drops: Drops): number {
  return drops.reduce((a, b) => a + b, 0);
}

/**
 * 滴数から混ざった色(sRGB)を返す。1滴もないときは null(まだ何も混ざっていない)。
 * K/S の混合は、各絵具の「散乱の強さ × 滴数」で重みを付けた平均。
 */
export function mixDrops(drops: Drops): Rgb | null {
  let weight = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i < PAINT_KS.length; i++) {
    const n = drops[i] ?? 0;
    if (n <= 0) continue;
    const w = n * PAINT_KS[i].s;
    weight += w;
    for (let c = 0; c < 3; c++) sum[c] += w * PAINT_KS[i].ks[c];
  }
  if (weight === 0) return null;
  const [r, g, b] = sum.map((v) => fromLinear(reflectanceOfKs(v / weight)));
  return { r, g, b };
}

const PAINT_COUNT = PAINTS.length;
/** 絵具ごとの 散乱の強さ × K/S(3チャンネル)。皿の描画のように、大量の混色を速く計算するための表。 */
const WEIGHTED_KS = new Float64Array(PAINT_COUNT * 3);
for (let i = 0; i < PAINT_COUNT; i++) {
  for (let c = 0; c < 3; c++) WEIGHTED_KS[i * 3 + c] = PAINT_KS[i].ks[c] * PAINT_KS[i].s;
}

/**
 * mixDrops と同じ混色を、配列の一部(amounts[offset .. offset+絵具数-1])から out[0..2](sRGB、0〜255の小数)へ書く。
 * 戻り値は絵具の量の合計(0 なら何も混ざっておらず、out は変えない)。皿の1マスずつの色に使う。
 */
export function mixAmountsInto(amounts: ArrayLike<number>, offset: number, out: Float32Array | number[]): number {
  let weight = 0;
  let total = 0;
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < PAINT_COUNT; i++) {
    const n = amounts[offset + i];
    if (n <= 0) continue;
    total += n;
    const w = n * PAINT_KS[i].s;
    weight += w;
    r += n * WEIGHTED_KS[i * 3];
    g += n * WEIGHTED_KS[i * 3 + 1];
    b += n * WEIGHTED_KS[i * 3 + 2];
  }
  if (weight === 0) return 0;
  out[0] = linearToSrgb255(reflectanceOfKs(r / weight));
  out[1] = linearToSrgb255(reflectanceOfKs(g / weight));
  out[2] = linearToSrgb255(reflectanceOfKs(b / weight));
  return total;
}

function linearToSrgb255(l: number): number {
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.min(1, Math.max(0, c)) * 255;
}

export function mixDropsHex(drops: Drops): string | null {
  const rgb = mixDrops(drops);
  return rgb ? rgbToHex(rgb) : null;
}

// ---- CIEDE2000 ----

const RAD = Math.PI / 180;

/** CIEDE2000 色差 ΔE00(Sharma らの実装ノートの式。kL=kC=kH=1)。 */
export function deltaE2000(x: Lab, y: Lab): number {
  const c1 = Math.hypot(x.a, x.b);
  const c2 = Math.hypot(y.a, y.b);
  const cBar = (c1 + c2) / 2;
  const g = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)));
  const a1 = (1 + g) * x.a;
  const a2 = (1 + g) * y.a;
  const cp1 = Math.hypot(a1, x.b);
  const cp2 = Math.hypot(a2, y.b);
  const hp = (b: number, a: number) => {
    if (a === 0 && b === 0) return 0;
    const h = Math.atan2(b, a) / RAD;
    return h < 0 ? h + 360 : h;
  };
  const h1 = hp(x.b, a1);
  const h2 = hp(y.b, a2);

  const dL = y.l - x.l;
  const dC = cp2 - cp1;
  let dh = 0;
  if (cp1 * cp2 !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(cp1 * cp2) * Math.sin((dh * RAD) / 2);

  const lBar = (x.l + y.l) / 2;
  const cpBar = (cp1 + cp2) / 2;
  let hBar = h1 + h2;
  if (cp1 * cp2 === 0) hBar = h1 + h2;
  else if (Math.abs(h1 - h2) <= 180) hBar = (h1 + h2) / 2;
  else hBar = h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;

  const t =
    1 -
    0.17 * Math.cos((hBar - 30) * RAD) +
    0.24 * Math.cos(2 * hBar * RAD) +
    0.32 * Math.cos((3 * hBar + 6) * RAD) -
    0.2 * Math.cos((4 * hBar - 63) * RAD);
  const dTheta = 30 * Math.exp(-(((hBar - 275) / 25) ** 2));
  const rc = 2 * Math.sqrt(cpBar ** 7 / (cpBar ** 7 + 25 ** 7));
  const sl = 1 + (0.015 * (lBar - 50) ** 2) / Math.sqrt(20 + (lBar - 50) ** 2);
  const sc = 1 + 0.045 * cpBar;
  const sh = 1 + 0.015 * cpBar * t;
  const rt = -Math.sin(2 * dTheta * RAD) * rc;

  return Math.sqrt(
    (dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * (dC / sc) * (dH / sh),
  );
}

/** 2つの色(HEX)の ΔE00。 */
export function hexDeltaE2000(a: string, b: string): number {
  return deltaE2000(rgbToLab(hexToRgb(a)), rgbToLab(hexToRgb(b)));
}

// ---- 一致度 ----

/**
 * ΔE00 を一致度(%)にする。100 / (1 + (ΔE00 / 6)²)。
 * ΔE00 が 1 前後なら並べても見分けにくいので 97%、6 なら違いがはっきり分かる 50%、
 * 12 以上離れると 20% 以下。0 にはならない代わりに、近づくほど満点に寄る。
 */
export function scoreOfDeltaE(de: number): number {
  return Math.round((100 / (1 + (de / 6) ** 2)) * 10) / 10;
}

/** 近さの言葉。境目は ΔE00 で、おおよそ 1.2 / 2.6 / 4 / 6。 */
export function scoreLabel(score: number): string {
  if (score >= 95) return "ほぼ同じ色";
  if (score >= 85) return "かなり近い";
  if (score >= 70) return "近い";
  if (score >= 50) return "少し違う";
  return "まだ遠い";
}

// ---- 全配合の列挙(お題が混ぜて作れるかの確認と、お手本の配合) ----

/**
 * 滴数の合計が 1〜maxDrops の全配合と、その混ざった色(Lab)を返す。重い処理なので、ゲーム中ではなく
 * scripts/build-mixing-targets.mjs(お題の一覧を作る処理)から使う。
 * drops は配合 i の各絵具の滴数が drops[i * PAINTS.length + p] に入る。
 */
export function enumerateMixes(maxDrops = MAX_DROPS): { count: number; drops: Uint8Array; labs: Float32Array } {
  const n = PAINTS.length;
  const rows: number[][] = [];
  const cur = emptyDrops();
  const walk = (i: number, left: number) => {
    if (i === n) {
      if (totalDrops(cur) > 0) rows.push([...cur]);
      return;
    }
    for (let k = 0; k <= left; k++) {
      cur[i] = k;
      walk(i + 1, left - k);
    }
    cur[i] = 0;
  };
  walk(0, maxDrops);

  const drops = new Uint8Array(rows.length * n);
  const labs = new Float32Array(rows.length * 3);
  rows.forEach((row, i) => {
    drops.set(row, i * n);
    const rgb = mixDrops(row);
    const lab = rgb ? rgbToLab(rgb) : { l: 0, a: 0, b: 0 };
    labs[i * 3] = lab.l;
    labs[i * 3 + 1] = lab.a;
    labs[i * 3 + 2] = lab.b;
  });
  return { count: rows.length, drops, labs };
}
