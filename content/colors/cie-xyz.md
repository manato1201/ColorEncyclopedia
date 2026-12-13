---
name: "CIE XYZ"
nameEn: "CIE XYZ"
category: 色の仕組み
subcategory: 色空間
beyondExam: true
summary: "1931年に定められた、色を測るための基礎の表色系。X・Y・Zの3つの値で色を表し、Yは明るさに対応する。"
---

## 概要

CIE XYZは、1931年に国際照明委員会(CIE)が定めた表色系。人の目の色の感じ方を平均した「標準観測者」の感度(等色関数)をもとに、光の[分光分布](/colors/spectral-power-distribution)を3つの値X・Y・Zに集約する。原色は実際には存在しない虚の色に置かれているため、目に見えるすべての色が正の値で表せる。多くの色空間や色差計算の出発点になる。

## 数値データ

- Yは明るさ(輝度)に対応する。色みはX・Y・Zの比率で決まる
- 明るさを除いた色みだけは、色度x = X/(X+Y+Z)、y = Y/(X+Y+Z)で表す([CIE xy色度図](/colors/cie-xy-chromaticity))
- 物体の色を測る場合は、光源の分光分布と物体の[分光反射率](/colors/reflectance-spectrum)、等色関数を波長ごとに掛けて合計する

## 学習ポイント

- XYZは機器に依存しない。ディスプレイのRGB値は、原色と[白色点](/colors/white-point)が決まって初めてXYZに変換できる
- XYZの数値の差は、見え方の差とは比例しない。見え方に近づけたのが[CIE L*a*b*](/colors/cielab-color-space)や[CIE L*u*v*](/colors/cie-luv)である
- 標準観測者には2°視野と10°視野の区別があり、どちらで測ったかで値が少し変わる
