---
name: "Oklab"
nameEn: "Oklab"
category: 色の仕組み
subcategory: 色空間
beyondExam: true
palette:
  - { name: "明るい青(見本)", hex: "#A8C8EC" }
  - { name: "中間の青(見本)", hex: "#5B8FD6" }
  - { name: "濃い青(見本)", hex: "#2B5EA7" }
  - { name: "中間の灰(見本)", hex: "#8A8A8A" }
summary: "2020年に提案された、見え方の差に近づけた色空間。明るさLと、緑〜赤のa、青〜黄のbで表す。"
---

## 概要

Oklabは、2020年にBjörn Ottossonが提案した色空間。明るさLと、緑〜赤の軸a、青〜黄の軸bで色を表す点は[CIE L*a*b*](/colors/cielab-color-space)に似ているが、色相がまっすぐに保たれることや、明るさの均一さを改善することを目指して設計されている。CSS Color 4で `oklab()` として採用され、グラデーションの補間や色の調整に使われる。上の見本は自作の見本で、明るさの段階のイメージである。

## 数値データ

- Lは0(黒)〜1(白)で表す。CSSではパーセントでも書ける
- aは緑(マイナス)〜赤(プラス)、bは青(マイナス)〜黄(プラス)の軸で、0に近いほど無彩色に近い
- 基準の白は[D65](/colors/illuminant-d65)である
- 円筒形に読み替えたものが[Oklch](/colors/oklch)である

## 注意

- Oklabの値はLabの値とは互換ではない。Lの範囲もLabの0〜100とは違う
- Oklabで指定した色が、画面の[色域](/colors/color-gamut)の外にある場合は、表示できる範囲に寄せて表示される
- 均一さは改善されているが、すべての色の差が見え方と完全に一致するわけではない
