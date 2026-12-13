---
name: "D65光源"
nameEn: "CIE Standard Illuminant D65"
category: 色の仕組み
subcategory: 測色
beyondExam: true
palette:
  - { name: "白(D65の白・見本)", hex: "#FFFFFF" }
  - { name: "青み寄りの白(見本)", hex: "#F4F7FA" }
  - { name: "明るい灰(見本)", hex: "#D9DEE3" }
  - { name: "中間の灰(見本)", hex: "#8A8A8A" }
summary: "平均的な昼光を代表する、CIEの標準光源。sRGBなどの白色点として使われる。"
---

## 概要

D65は、国際照明委員会(CIE)が定めた標準光源の1つで、平均的な昼光(昼間の太陽光と空の光を合わせたもの)の[分光分布](/colors/spectral-power-distribution)を表す。実在のランプそのものではなく、波長ごとの値の表として定義されている。[sRGB](/colors/srgb-color-space)や[Display P3](/colors/display-p3)、[Adobe RGB](/colors/adobe-rgb)の[白色点](/colors/white-point)として使われる。上の見本は自作の見本で、白から灰への段階のイメージである。

## 数値データ

- 相関色温度はおよそ6504Kで、一般には約6500Kと表される([色温度](/colors/color-temperature))
- 色度(x, y)はおよそ(0.3127, 0.3290)(2°視野の標準観測者)
- D50やD55など、数字の違う昼光の標準光源もあり、数字は色温度のおおよその目安に対応する

## 注意

- D65は定義された分光分布であり、市販の「6500K」の照明がD65とまったく同じ分布を持つわけではない。色温度が同じでも分布が違えば、物の色の見え方は変わりうる
- 印刷の分野ではD50が基準に使われることが多く、画面のD65とは白の基準が違う
- 物体の色の数値は、どの光源のもとで測ったかで変わる。D65で測った値かどうかを確認する
