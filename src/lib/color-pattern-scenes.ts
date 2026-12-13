/**
 * 模様そのもので見え方を確かめる項目の登録表(zukan4で新設)。
 * タイル(正方形の面の並び)では実演できない錯視・現象のために作った型で、
 * 縞・線分・二重輪郭・注視点・段階状の明るさといった「模様の構造」を描く。
 * 色は自作の見本であり、見え方には個人差・表示条件による差がある。
 */
export type ColorPatternKind =
  | "white-stripes"
  | "munker-stripes"
  | "mach-bands"
  | "neon-spreading"
  | "watercolor"
  | "troxler"
  | "bezold-lines";

export type ColorPatternScene = {
  kind: ColorPatternKind;
  description: string;
};

export const COLOR_PATTERN_SCENES: Record<string, ColorPatternScene[]> = {
  "white-illusion": [
    {
      kind: "white-stripes",
      description:
        "左の灰色は黒い縞の一部を置き換えたもの(上下は白い縞)で明るく、右の灰色は白い縞の一部を置き換えたもの(上下は黒い縞)で暗く見える。灰色はどちらも同じ#808080",
    },
  ],
  "munker-white-illusion": [
    {
      kind: "munker-stripes",
      description:
        "青と黄が交互に並ぶ縞の一部を同じ灰色(#9A9A9A)に置き換えた。左の青い縞の中の灰色は黄みに、右の黄い縞の中の灰色は青みに寄って見えることがある。灰色はどちらも同じ色",
    },
  ],
  "mach-bands": [
    {
      kind: "mach-bands",
      description:
        "明るさが階段状に変わる面を隙間なく並べた。各段の境目では、明るい側のすぐ内側が一段と明るく、暗い側のすぐ内側が一段と暗く見えることがある。帯そのものは描かれていない",
    },
  ],
  "neon-color-spreading": [
    {
      kind: "neon-spreading",
      description:
        "黒い放射線の内側部分を、同じ太さの赤い線分に置き換えた。赤と黒の境目で囲まれた白い円盤に、薄い赤の光が広がって見えることがある。その円盤は物理的には白",
    },
  ],
  "watercolor-illusion": [
    {
      kind: "watercolor",
      description:
        "外側の暗い紫の輪郭に接して、その内側に明るい橙の輪郭を描いた。囲まれた面は白なのに、薄い橙に塗られたように見えることがある。広がるのは内側の橙である",
    },
  ],
  "troxler-fading": [
    {
      kind: "troxler",
      description:
        "中央の十字を動かさずに見つめ続けると、周辺の輪郭のぼやけた淡い色の面が薄れて背景に溶け込むことがある。目を動かすとすぐに戻る",
    },
  ],
  "bezold-effect": [
    {
      kind: "bezold-lines",
      description:
        "同じ灰色の地に、細い赤の線と細い青の線を入れた。少し離れて見ると、地の灰色全体が線の色の方向に色づいて見えることがある。地はどちらも同じ灰色",
    },
  ],
};
