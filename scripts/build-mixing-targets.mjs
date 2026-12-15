// 混色ゲームのお題の一覧(src/data/mixing-targets.ts)を作る。
//
// 色図鑑の色(colorValue を持つもの)のうち、絵具9色を最大 MAX_DROPS 滴まで混ぜて、
// ΔE00 が PLAYABLE_DE 以内まで近づけられる色だけを、お題にする。混ぜても作れない色(蛍光色や、
// 絵具の範囲に収まらない鮮やかな色)をお題に出さないための、事前の絞り込み。
// 各お題には、最も近づく配合(お手本)も一緒に保存する。同じくらい近い配合が複数あれば、滴数が少ない方を選ぶ。
//
// 実行: npm run mixing-targets   (絵具の色・強さや MAX_DROPS を変えたら、もう一度実行する)
// 確認: npm run verify           (お題と配合が、今の絵具で再計算した値と合っているか検査する)

import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { hexToLab } from "../src/lib/color-math.ts";
import {
  PAINTS,
  MAX_DROPS,
  enumerateMixes,
  deltaE2000,
} from "../src/lib/paint-mix.ts";

/** この ΔE00 以内まで近づけられる色だけをお題にする(一致度にして 80% 以上を狙える色)。 */
export const PLAYABLE_DE = 3;
/** 最小の ΔE00 から、この差以内の配合なら「同じくらい近い」とみなし、滴数の少ない方を選ぶ。 */
const TIE_DE = 0.15;

const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "content", "colors");
const targets = [];
for (const file of fs.readdirSync(dir).sort()) {
  if (!file.endsWith(".md")) continue;
  const { data } = matter(fs.readFileSync(path.join(dir, file), "utf8"));
  if (data.colorValue) {
    // ゲームは HEX から Lab を出して比べるので、frontmatter の lab(丸めた値)ではなく HEX から出す
    targets.push({ id: file.replace(/\.md$/, ""), lab: hexToLab(data.colorValue.hex) });
  }
}

const n = PAINTS.length;
const { count, drops, labs } = enumerateMixes(MAX_DROPS);
const total = (i) => {
  let s = 0;
  for (let p = 0; p < n; p++) s += drops[i * n + p];
  return s;
};

const out = [];
for (const t of targets) {
  const des = new Float64Array(count);
  let min = Infinity;
  for (let i = 0; i < count; i++) {
    const lab = { l: labs[i * 3], a: labs[i * 3 + 1], b: labs[i * 3 + 2] };
    // ΔE76 が大きく離れたものは、ΔE00 を測るまでもない(ΔE00 は彩度の大きい色で ΔE76 の 1/7 ほどになる)
    const rough = Math.hypot(lab.l - t.lab.l, lab.a - t.lab.a, lab.b - t.lab.b);
    des[i] = rough > min * 7 + 8 ? Infinity : deltaE2000(lab, t.lab);
    if (des[i] < min) min = des[i];
  }
  if (min > PLAYABLE_DE) continue;
  let pick = -1;
  for (let i = 0; i < count; i++) {
    if (des[i] > min + TIE_DE) continue;
    if (
      pick < 0 ||
      total(i) < total(pick) ||
      (total(i) === total(pick) && des[i] < des[pick])
    )
      pick = i;
  }
  out.push({
    id: t.id,
    recipe: Array.from(drops.slice(pick * n, pick * n + n)),
    de: Math.round(des[pick] * 100) / 100,
  });
}

const lines = out.map(
  (o) =>
    `  { id: ${JSON.stringify(o.id)}, recipe: [${o.recipe.join(", ")}], de: ${o.de} },`,
);
const body = `// このファイルは scripts/build-mixing-targets.mjs が作る。手で直さない(npm run mixing-targets で作り直す)。
//
// 混色ゲームのお題。色図鑑の色のうち、絵具 PAINTS(src/lib/paint-mix.ts)を MAX_DROPS 滴まで混ぜて、
// ΔE00 が ${PLAYABLE_DE} 以内まで近づけられるもの。recipe はお手本の配合で、PAINTS と同じ並びの滴数。
// de はそのお手本で出る色と、お題の色との ΔE00。

export type MixingTarget = { id: string; recipe: number[]; de: number };

export const MIXING_TARGETS: readonly MixingTarget[] = [
${lines.join("\n")}
];
`;
fs.writeFileSync(path.join(root, "src", "data", "mixing-targets.ts"), body);
console.log(
  `お題 ${out.length} 件 / 色 ${targets.length} 件(ΔE00 ≤ ${PLAYABLE_DE})`,
);
