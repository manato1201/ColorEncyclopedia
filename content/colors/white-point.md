---
name: "白色点"
nameEn: "White Point"
category: 色の仕組み
subcategory: 測色
beyondExam: true
palette:
  - { name: "暖色寄りの白(見本)", hex: "#F3E2C7" }
  - { name: "D65に近い白(見本)", hex: "#F4F7FA" }
  - { name: "寒色寄りの白(見本)", hex: "#DCE8F5" }
  - { name: "中間の灰(見本)", hex: "#8A8A8A" }
summary: "色空間や観察条件で「白」とみなす色の位置。同じRGB値でも白色点が違えば色が違う。"
---

## 概要

白色点は、色空間や観察条件において「白」とみなされる色の位置で、[CIE xy色度図](/colors/cie-xy-chromaticity)上の座標で表される。RGBの値がすべて最大のときの色が、その色空間の白色点にあたる。上の見本は自作の見本で、暖色寄りから寒色寄りまでの白のイメージである。実際の白色点の色度をそのまま表示したものではない。

## 数値データ

- [D65](/colors/illuminant-d65)の色度(x, y)はおよそ(0.3127, 0.3290)で、[sRGB](/colors/srgb-color-space)や[Display P3](/colors/display-p3)の白色点である
- D50の色度はおよそ(0.3457, 0.3585)で、[ProPhoto RGB](/colors/prophoto-rgb)や印刷・ICCプロファイルの基準に使われる
- D50はD65より暖色寄り(黄みが強い)白である

## 注意

- 白色点が違う色空間のあいだで色を変換するときは、[色順応](/colors/chromatic-adaptation)のモデルを使って白の基準を合わせる
- ディスプレイの白色点を変えた直後は画面に色みを感じても、目が順応すると白く感じられるようになることがある
- [CIE L*a*b*](/colors/cielab-color-space)などの値は基準の白によって変わるため、どの白色点で計算したかを確認する
