/**
 * 混色ゲームの1回分(お題・採点・名前)。
 *
 * お題は2種類ある。
 *  - 図鑑の色: 色図鑑の色のうち、この絵具で ΔE00 3 以内まで近づけられるもの(src/data/mixing-targets.ts)
 *  - ランダム: 絵具の配合をでたらめに決め、混ざった色をお題にする。作った配合が同じ割合なら、必ずぴったり同じ色になる
 */

import { hexToLab, hexToRgb, labToLch, rgbToLab } from "./color-math.ts";
import { MAX_DROPS, PAINTS, deltaE2000, hexDeltaE2000, mixDropsHex, scoreOfDeltaE } from "./paint-mix.ts";

export type NamedColor = { id: string; name: string; hex: string };

export type Round = {
  /** 図鑑の色なら、その色の id。ランダムなら null */
  id: string | null;
  hex: string;
  /** 画面に出すお題の名前(図鑑の色の名前、またはいちばん近い図鑑の色から付けた名前) */
  name: string;
  /** 色図鑑の説明ページへ飛ぶ id(お題そのもの、または名前の元になった色) */
  linkId: string | null;
  /** お手本の配合(PAINTS と同じ並びの滴数) */
  recipe: number[];
};

/** 色相でお題を絞るときの区分。 */
export const HUE_GROUPS = [
  { id: "all", label: "すべて" },
  { id: "warm", label: "赤・橙" },
  { id: "yellow", label: "黄" },
  { id: "green", label: "緑" },
  { id: "blue", label: "青" },
  { id: "purple", label: "紫・桃" },
  { id: "neutral", label: "無彩色" },
] as const;
export type HueGroupId = (typeof HUE_GROUPS)[number]["id"];

/** 色の区分。彩度がほとんどなければ無彩色、それ以外は Lab の色相角で分ける。 */
export function hueGroupOf(hex: string): Exclude<HueGroupId, "all"> {
  const lch = labToLch(hexToLab(hex));
  if (lch.c < 9) return "neutral";
  const h = lch.h;
  if (h >= 330 || h < 62) return "warm";
  if (h < 112) return "yellow";
  if (h < 185) return "green";
  if (h < 285) return "blue";
  return "purple";
}

/** 図鑑の色の中から、いちばん近い色を探す。 */
export function nearestNamed(hex: string, named: readonly NamedColor[]): { color: NamedColor; de: number } {
  const lab = rgbToLab(hexToRgb(hex));
  let best = { color: named[0], de: Infinity };
  for (const c of named) {
    const de = deltaE2000(lab, rgbToLab(hexToRgb(c.hex)));
    if (de < best.de) best = { color: c, de };
  }
  return best;
}

/** 色の名前。図鑑の色とほぼ同じ(ΔE00 3 以内)ならその名前、離れていれば「〜に近い色」。 */
export function labelFor(hex: string, named: readonly NamedColor[]): { text: string; linkId: string; de: number } {
  const { color, de } = nearestNamed(hex, named);
  return { text: de <= 3 ? color.name : `${color.name}に近い色`, linkId: color.id, de };
}

// ---- 採点 ----

export type Score = { de: number; pct: number; exact: boolean };

/**
 * 一致度。作った色とお題の ΔE00 から出し(paint-mix の scoreOfDeltaE)、整数に丸める。
 * 100% になるのは、画面に出る HEX が完全に同じときだけ。ほぼ同じでも最大 99%。
 */
export function scoreRound(mineHex: string, targetHex: string): Score {
  const de = hexDeltaE2000(mineHex, targetHex);
  const exact = mineHex.toUpperCase() === targetHex.toUpperCase();
  const pct = exact ? 100 : Math.min(99, Math.round(scoreOfDeltaE(de)));
  return { de, pct, exact };
}

/** 星の数(0〜3)。 */
export function starsOf(pct: number): number {
  return pct >= 100 ? 3 : pct >= 90 ? 3 : pct >= 75 ? 2 : pct >= 50 ? 1 : 0;
}

// ---- ランダムなお題 ----

/** 重みつきで1つ選ぶ。 */
function pickWeighted(rand: () => number, weights: readonly number[], skip: ReadonlySet<number>): number {
  let total = 0;
  for (let i = 0; i < weights.length; i++) if (!skip.has(i)) total += weights[i];
  let r = rand() * total;
  for (let i = 0; i < weights.length; i++) {
    if (skip.has(i)) continue;
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.findIndex((_, i) => !skip.has(i));
}

const PAINT_WEIGHT = [1, 1, 1, 1, 1, 1, 1, 0, 0]; // 白・黒は下で別に足す
const WHITE = PAINTS.findIndex((p) => p.id === "white");
const BLACK = PAINTS.findIndex((p) => p.id === "black");

/**
 * 絵具の配合をでたらめに決めて、混ざった色をお題にする。
 * 配合は 2〜4 色・合計 3〜10 滴。色すぎる(絵具そのものに近い)・暗すぎ/明るすぎ・直前のお題に近い色は選び直す。
 * hue を指定すると、その色相の区分になるまで選び直す。
 */
export function makeRandomRecipe(
  rand: () => number,
  recent: readonly string[],
  hue: HueGroupId = "all",
): { hex: string; recipe: number[] } {
  const paintHexes = PAINTS.map((p) => p.hex);
  let last: { hex: string; recipe: number[] } | null = null;
  for (let tries = 0; tries < 400; tries++) {
    const colors = 2 + Math.floor(rand() * 3); // 2〜4 色
    const picked = new Set<number>();
    const skip = new Set<number>([WHITE, BLACK]);
    for (let i = 0; i < colors - 1 && picked.size < 6; i++) {
      const p = pickWeighted(rand, PAINT_WEIGHT, new Set([...skip, ...picked]));
      picked.add(p);
    }
    const useWhite = hue === "neutral" ? rand() < 0.6 : rand() < 0.45;
    const useBlack = hue === "neutral" ? rand() < 0.6 : rand() < 0.2;
    if (useWhite) picked.add(WHITE);
    if (useBlack) picked.add(BLACK);
    const ids = [...picked];
    const total = Math.max(ids.length, 3 + Math.floor(rand() * 8)); // 3〜10 滴
    const recipe = PAINTS.map(() => 0);
    for (const p of ids) recipe[p] = 1;
    for (let left = total - ids.length; left > 0; left--) recipe[ids[Math.floor(rand() * ids.length)]] += 1;
    if (recipe.reduce((a, b) => a + b, 0) > MAX_DROPS) continue;
    const hex = mixDropsHex(recipe);
    if (!hex) continue;
    last = { hex, recipe };
    const lab = hexToLab(hex);
    if (lab.l < 18 || lab.l > 94) continue;
    if (paintHexes.some((h) => hexDeltaE2000(h, hex) < 7)) continue; // 絵具そのままの色にならない
    if (recent.some((h) => hexDeltaE2000(h, hex) < 8)) continue; // 直前のお題と似ていない
    if (hue !== "all" && hueGroupOf(hex) !== hue) continue;
    return { hex, recipe };
  }
  return last ?? { hex: mixDropsHex([1, 0, 0, 0, 0, 1, 0, 0, 0]) ?? "#555555", recipe: [1, 0, 0, 0, 0, 1, 0, 0, 0] };
}

/** 毎回違う並びにするための乱数。 */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
