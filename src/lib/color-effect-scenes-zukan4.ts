import type { EffectScene } from "./color-effect-scenes.ts";

/**
 * zukan4で追加した見え方・光の項目の場面(タイル型)。
 * 色は自作の見本(模式)で、実際の知覚には個人差・条件差がある。
 * 縞・線・輪郭が要る錯視は color-pattern-scenes.ts の模様型で描く。
 */
export const COLOR_EFFECT_SCENES_ZUKAN4: Record<string, EffectScene[]> = {
  "crispening-effect": [
    {
      description: "背景に近い明るさの二つの灰色(#767676と#8A8A8A)。中間の灰色の背景では差が大きく感じられる",
      tiles: [
        { bg: "#808080", bgName: "中間の灰色の背景", fg: "#767676", fgName: "灰色A" },
        { bg: "#808080", bgName: "中間の灰色の背景", fg: "#8A8A8A", fgName: "灰色B" },
      ],
    },
    {
      description: "同じ二つの灰色を黒い背景と白い背景に置くと、差は小さく感じられる",
      tiles: [
        { bg: "#1A1A1A", bgName: "黒い背景", fg: "#767676", fgName: "灰色A(同じ色)" },
        { bg: "#1A1A1A", bgName: "黒い背景", fg: "#8A8A8A", fgName: "灰色B(同じ色)" },
        { bg: "#EDEDED", bgName: "白い背景", fg: "#767676", fgName: "灰色A(同じ色)" },
        { bg: "#EDEDED", bgName: "白い背景", fg: "#8A8A8A", fgName: "灰色B(同じ色)" },
      ],
    },
  ],
  "hunt-effect": [
    {
      description: "模式: 同じ赤(#C0392B)でも、暗い環境ではくすんで、明るい環境では鮮やかに見える。画面のタイルでは絶対的な明るさは再現できない",
      tiles: [
        { bg: "#3A3A3A", bgName: "暗い環境(模式)", fg: "#C0392B", fgName: "赤(同じ色)" },
        { bg: "#F5F5F5", bgName: "明るい環境(模式)", fg: "#C0392B", fgName: "赤(同じ色)" },
      ],
    },
    {
      description: "模式: 見え方のイメージ。暗い環境ではくすんだ赤に、明るい環境では鮮やかな赤に感じられる",
      tiles: [
        { bg: "#808080", bgName: "灰色の背景", fg: "#A85A50", fgName: "暗い環境での見え方(イメージ)" },
        { bg: "#808080", bgName: "灰色の背景", fg: "#E02B1D", fgName: "明るい環境での見え方(イメージ)" },
      ],
    },
  ],
  "stevens-effect": [
    {
      description: "模式: 暗い環境での見え方のイメージ。明暗の対比が弱く平坦に感じられる",
      tiles: [
        { bg: "#2A2A2A", bgName: "暗部(イメージ)" },
        { bg: "#555555", bgName: "中間1(イメージ)" },
        { bg: "#888888", bgName: "中間2(イメージ)" },
        { bg: "#BBBBBB", bgName: "明部(イメージ)" },
      ],
    },
    {
      description: "模式: 明るい環境での見え方のイメージとして、明暗の幅を広げて描いたもの。物理的な明暗の比率が同じでも、明るい環境では対比が強く感じられる",
      tiles: [
        { bg: "#111111", bgName: "暗部(イメージ)" },
        { bg: "#555555", bgName: "中間1(イメージ)" },
        { bg: "#AAAAAA", bgName: "中間2(イメージ)" },
        { bg: "#F2F2F2", bgName: "明部(イメージ)" },
      ],
    },
  ],
  "helmholtz-kohlrausch-effect": [
    {
      description: "相対輝度Yがおよそ0.15でそろうよう選んだ模式。同じ輝度でも青と赤は明るく感じられ、黄は灰色に近い明るさに感じられることが多い",
      tiles: [
        { bg: "#808080", bgName: "灰色の背景", fg: "#3954FF", fgName: "青(Y≒0.144)" },
        { bg: "#808080", bgName: "灰色の背景", fg: "#D41E25", fgName: "赤(Y≒0.151)" },
        { bg: "#808080", bgName: "灰色の背景", fg: "#806A0E", fgName: "黄(Y≒0.149)" },
        { bg: "#808080", bgName: "灰色の背景", fg: "#6C6C6C", fgName: "灰(Y≒0.150)" },
      ],
    },
  ],
  "abney-effect": [
    {
      description: "模式: 青に白を混ぜると、水色ではなく紫みがかって見える。下の淡い青は見え方のイメージとして色相をずらして描いたもので、RGBで白を混ぜた計算結果ではない。元の実験は単色光に白い光を混ぜたもの",
      tiles: [
        { bg: "#FFFFFF", bgName: "白い背景", fg: "#2438D8", fgName: "青" },
        { bg: "#FFFFFF", bgName: "白い背景", fg: "#8080FF", fgName: "白を混ぜた青の見え方(模式)" },
      ],
    },
    {
      description: "模式: 橙に白を混ぜると赤みがかって見えることが知られる。下の淡い橙は見え方のイメージとして色相をずらして描いた模式",
      tiles: [
        { bg: "#FFFFFF", bgName: "白い背景", fg: "#E8872B", fgName: "橙" },
        { bg: "#FFFFFF", bgName: "白い背景", fg: "#F0A87E", fgName: "白を混ぜた橙の見え方(模式)" },
      ],
    },
  ],
  "bezold-brucke-shift": [
    {
      description: "模式: ほぼ同じ色度の橙を明るくすると黄みがかり、暗くすると赤みがかって見える。明暗ペアはRGB値をおよそ半分にスケールしたもの",
      tiles: [
        { bg: "#808080", bgName: "灰色の背景", fg: "#743F15", fgName: "暗い橙(模式)" },
        { bg: "#808080", bgName: "灰色の背景", fg: "#E8872B", fgName: "明るい橙(模式)" },
      ],
    },
    {
      description: "模式: ほぼ同じ色度の青緑を明るくすると青みがかり、暗くすると緑みがかって見える",
      tiles: [
        { bg: "#808080", bgName: "灰色の背景", fg: "#0D4D58", fgName: "暗い青緑(模式)" },
        { bg: "#808080", bgName: "灰色の背景", fg: "#1A9AB0", fgName: "明るい青緑(模式)" },
      ],
    },
  ],
  "chromatic-aberration": [
    {
      description: "模式: 明暗差の大きい縁に出る色のにじみ。紫や緑の細い縁が見えることがある(タイルは色の見本で、縁の形そのものではない)",
      tiles: [
        { bg: "#20242A", bgName: "暗い背景", fg: "#F2F2F2", fgName: "白い像(模式)" },
        { bg: "#20242A", bgName: "暗い背景", fg: "#B06FD8", fgName: "紫のフリンジ(模式)", fgSize: 70 },
        { bg: "#20242A", bgName: "暗い背景", fg: "#6FD3A7", fgName: "緑のフリンジ(模式)", fgSize: 70 },
      ],
    },
  ],
  iridescence: [
    {
      description: "模式: 見る角度を変えたときの色の移り変わりのイメージ。角度ごとに青、緑、紫、桃色のように色相が移る(タイルは離散的な見本)",
      tiles: [
        { bg: "#2E7FC2", bgName: "角度1(模式)" },
        { bg: "#35B5A5", bgName: "角度2(模式)" },
        { bg: "#7A5CFF", bgName: "角度3(模式)" },
        { bg: "#D65FA0", bgName: "角度4(模式)" },
      ],
    },
  ],
  "structural-color": [
    {
      description: "模式: 微細構造による色のイメージ。モルフォチョウの青や孔雀の緑など、構造を壊すと色が消えることがある",
      tiles: [
        { bg: "#1F6FD0", bgName: "構造色の青(模式)" },
        { bg: "#2FA36B", bgName: "構造色の緑(模式)" },
        { bg: "#7A5C3A", bgName: "構造を失った茶色(模式)" },
      ],
    },
  ],
  fluorescence: [
    {
      description: "模式: 紫外線を当てている間だけ光る蛍光のイメージ。励起光を止めると発光もほぼ同時に止まる",
      tiles: [
        { bg: "#1A1033", bgName: "紫外線の下(模式)", fg: "#7CFC6B", fgName: "蛍光の緑(イメージ)" },
        { bg: "#1A1033", bgName: "紫外線を止めた後(模式)", fg: "#2E3A2E", fgName: "発光しない状態(イメージ)" },
      ],
    },
  ],
  phosphorescence: [
    {
      description: "模式: 明るい場所で充電した蓄光材が、暗くした後もしばらく光り続ける残光のイメージ",
      tiles: [
        { bg: "#F5F5F5", bgName: "明るい場所で充電(模式)", fg: "#DDE8C8", fgName: "蓄光材(模式)" },
        { bg: "#0B0B14", bgName: "暗くした直後(模式)", fg: "#9FE870", fgName: "残光(イメージ)", fgOpacity: 0.8 },
        { bg: "#0B0B14", bgName: "時間がたった後(模式)", fg: "#9FE870", fgName: "弱くなった残光(イメージ)", fgOpacity: 0.25 },
      ],
    },
  ],
  dichroism: [
    {
      description: "模式: 結晶の向きや偏光の方向で二つの色に切り替わるイメージ。色の組み合わせは物質ごとに異なる",
      tiles: [
        { bg: "#F5F5F5", bgName: "白い背景", fg: "#2E7D4F", fgName: "一方向の色(模式)" },
        { bg: "#F5F5F5", bgName: "白い背景", fg: "#8A5A2B", fgName: "別方向の色(模式)" },
      ],
    },
    {
      description: "模式: ダイクロイックフィルターでは透過する色と反射する色が分かれる",
      tiles: [
        { bg: "#20242A", bgName: "暗い背景", fg: "#35B5C9", fgName: "透過する色(模式)" },
        { bg: "#20242A", bgName: "暗い背景", fg: "#E06A4F", fgName: "反射する色(模式)" },
      ],
    },
  ],
  pleochroism: [
    {
      description: "模式: 方向によって三つの色に見える三色性のイメージ。色の組み合わせは鉱物ごとに異なる",
      tiles: [
        { bg: "#F5F5F5", bgName: "白い背景", fg: "#5B4BB0", fgName: "方向1の紫(模式)" },
        { bg: "#F5F5F5", bgName: "白い背景", fg: "#2B5FAE", fgName: "方向2の青(模式)" },
        { bg: "#F5F5F5", bgName: "白い背景", fg: "#B8A86B", fgName: "方向3の黄灰色(模式)" },
      ],
    },
  ],
  "chromatic-adaptation": [
    {
      description: "暖色の照明の下では、白い紙も最初は黄みがかって見える。しばらく見ていると白く感じられるようになる(模式)",
      tiles: [
        { bg: "#D9A45B", bgName: "暖色の照明の部屋(模式)", fg: "#F3E3C2", fgName: "白い紙(黄みがかって見える)" },
        { bg: "#D9A45B", bgName: "暖色の照明の部屋(順応後・模式)", fg: "#F4F4F4", fgName: "同じ白い紙(白く感じられる)" },
      ],
    },
    {
      description: "寒色の照明の下では逆に青みがかって見える。順応が進むと白に近づいて感じられる(模式)",
      tiles: [
        { bg: "#7E97B8", bgName: "寒色の照明の部屋(模式)", fg: "#DCE8F5", fgName: "白い紙(青みがかって見える)" },
        { bg: "#7E97B8", bgName: "寒色の照明の部屋(順応後・模式)", fg: "#F4F4F4", fgName: "同じ白い紙(白く感じられる)" },
      ],
    },
  ],
  "color-constancy": [
    {
      description: "照明の色が変わっても、白い紙は白い紙として認識される。写真ではホワイトバランスの補正が合わないと照明の色の影響が残る(模式)",
      tiles: [
        { bg: "#D9A45B", bgName: "夕方の光(模式)", fg: "#F3E3C2", fgName: "白い紙" },
        { bg: "#8FA8C4", bgName: "曇り空の光(模式)", fg: "#E2ECF7", fgName: "同じ白い紙" },
      ],
    },
    {
      description: "赤いりんごも、照明が変わっても赤いりんごとして見える。恒常性は完全ではなく、程度には個人差がある(模式)",
      tiles: [
        { bg: "#D9A45B", bgName: "夕方の光(模式)", fg: "#B83A2A", fgName: "赤いりんご" },
        { bg: "#8FA8C4", bgName: "曇り空の光(模式)", fg: "#C0392B", fgName: "同じ赤いりんご" },
      ],
    },
  ],
  "von-kries-adaptation": [
    {
      description: "3種類の錐体の応答L・M・Sに、それぞれ倍率を掛けて白の基準を合わせるモデルの模式図",
      tiles: [
        { bg: "#E8E8E8", bgName: "変換前", fg: "#C0392B", fgName: "L(長波長側)の応答" },
        { bg: "#E8E8E8", bgName: "変換前", fg: "#3FA34D", fgName: "M(中波長側)の応答" },
        { bg: "#E8E8E8", bgName: "変換前", fg: "#3A5FCD", fgName: "S(短波長側)の応答" },
      ],
    },
    {
      description: "暖色の照明ではL側の倍率を下げ、S側の倍率を上げる方向に調整する(模式。倍率の数値は示していない)",
      tiles: [
        { bg: "#E8E8E8", bgName: "変換後(模式)", fg: "#D98A7A", fgName: "L側は倍率を下げる" },
        { bg: "#E8E8E8", bgName: "変換後(模式)", fg: "#3FA34D", fgName: "M側はほぼそのまま" },
        { bg: "#E8E8E8", bgName: "変換後(模式)", fg: "#2B3FA0", fgName: "S側は倍率を上げる" },
      ],
    },
  ],
};
