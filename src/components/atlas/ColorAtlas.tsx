"use client";

import { useState, type KeyboardEvent } from "react";
import Link from "next/link";
import styles from "./ColorAtlas.module.css";
import { ActionLink } from "@/components/hud/ActionLink";
import { SwatchStage } from "@/components/hud/SwatchStage";
import { IconArrowRight } from "@/components/icons/Icons";
import { formatHsv, formatLab } from "@/lib/color-format";
import { Atlas3D } from "@/components/visualizer3d/Atlas3D";
import type { Hsv, Lab } from "@/lib/color-math";

export type AtlasPoint = {
  id: string;
  name: string;
  nameEn: string;
  hex: string;
  hsv: Hsv;
  lab: Lab;
};

type View = "wheel" | "unrolled" | "solid";

/** 2つの見方で同じ座標系(viewBox)を共有する。点は見方の切り替えでなめらかに移動する。 */
const VIEW_W = 720;
const VIEW_H = 560;
const CENTER = { x: 360, y: 280 };
const RADIUS = 226;

/** 色相(0〜360°)を、真上を起点に時計回りの座標へ。彩度が半径になる。 */
function wheelPosition({ h, s }: Hsv) {
  const angle = ((h - 90) * Math.PI) / 180;
  const r = (s / 100) * RADIUS;
  return { x: CENTER.x + r * Math.cos(angle), y: CENTER.y + r * Math.sin(angle) };
}

const UNROLLED = { left: 76, right: 696, top: 40, bottom: 500 };

/** 横=色相、縦=明度(上が明るい)。 */
function unrolledPosition({ h, v }: Hsv) {
  return {
    x: UNROLLED.left + (h / 360) * (UNROLLED.right - UNROLLED.left),
    y: UNROLLED.top + (1 - v / 100) * (UNROLLED.bottom - UNROLLED.top),
  };
}

/**
 * 色彩アトラス。全収録色を、同じ数値(HSV・Lab)から3つの見方で並べる。
 * 「色相×彩度(円)」「色相×明度(展開)」の2Dと、色立体の中に置く「立体(3D)」(three.js。選んだときに初めて読み込む)。
 * 点を選ぶと下に同じ数値が並ぶ。2Dを本体にし、3Dは同じ点を立体で見る補助にしている。
 * 点の周りは中立灰のステージにして、テーマ色で見え方が変わらないようにしている。
 */
export function ColorAtlas({ points }: { points: AtlasPoint[] }) {
  const [view, setView] = useState<View>("wheel");
  const [selectedId, setSelectedId] = useState<string>(points[0]?.id ?? "");
  const selected = points.find((p) => p.id === selectedId) ?? null;

  const onKey = (event: KeyboardEvent, id: string) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelectedId(id);
    }
  };

  // 選択中の点は最後に描いて、重なりの上に出す
  const ordered = [...points].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId));

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>COLOR ATLAS</span>
        <h1 className={`${styles.title} oil-title`}>色彩アトラス</h1>
        <p className="subtitle">Color Atlas</p>
        <p className={styles.lead}>
          収録した色(<span className="num">{points.length}</span>
          色)を、色相・彩度・明度の位置で一枚に並べます。点を選ぶと、同じ色の数値が下に出ます。
        </p>
      </header>

      <div className={styles.layout}>
        <div className={styles.plotPane}>
          <div className={styles.tabs} role="group" aria-label="表示の切り替え">
            <button
              type="button"
              className={`${styles.tab} ${view === "wheel" ? styles.tabActive : ""}`}
              aria-pressed={view === "wheel"}
              onClick={() => setView("wheel")}
            >
              色相 × 彩度(円)
            </button>
            <button
              type="button"
              className={`${styles.tab} ${view === "unrolled" ? styles.tabActive : ""}`}
              aria-pressed={view === "unrolled"}
              onClick={() => setView("unrolled")}
            >
              色相 × 明度(展開)
            </button>
            <button
              type="button"
              className={`${styles.tab} ${view === "solid" ? styles.tabActive : ""}`}
              aria-pressed={view === "solid"}
              onClick={() => setView("solid")}
            >
              立体(3D)
            </button>
          </div>

          {view === "solid" ? (
            <Atlas3D points={points} selectedId={selectedId} onSelect={setSelectedId} />
          ) : (
          <svg
            className={styles.plot}
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            role="group"
            aria-label={view === "wheel" ? "色相と彩度で並べた色の分布(円)" : "色相と明度で並べた色の分布(展開)"}
          >
            <rect x={0} y={0} width={VIEW_W} height={VIEW_H} className={styles.stage} />

            {/* 円の見方の目盛り */}
            <g className={`${styles.layer} ${view === "wheel" ? "" : styles.layerHidden}`} aria-hidden="true">
              {[0.25, 0.5, 0.75, 1].map((ratio) => (
                <circle key={ratio} cx={CENTER.x} cy={CENTER.y} r={RADIUS * ratio} className={styles.grid} />
              ))}
              {[0, 90, 180, 270].map((hue) => {
                const p = wheelPosition({ h: hue, s: 100, v: 0 });
                return <line key={hue} x1={CENTER.x} y1={CENTER.y} x2={p.x} y2={p.y} className={styles.grid} />;
              })}
              <text x={CENTER.x} y={CENTER.y - RADIUS - 12} textAnchor="middle" className={`num ${styles.axisText}`}>
                H 0°
              </text>
              <text x={CENTER.x + RADIUS + 12} y={CENTER.y + 4} textAnchor="start" className={`num ${styles.axisText}`}>
                90°
              </text>
              <text x={CENTER.x} y={CENTER.y + RADIUS + 24} textAnchor="middle" className={`num ${styles.axisText}`}>
                180°
              </text>
              <text x={CENTER.x - RADIUS - 12} y={CENTER.y + 4} textAnchor="end" className={`num ${styles.axisText}`}>
                270°
              </text>
            </g>

            {/* 展開の見方の目盛り */}
            <g className={`${styles.layer} ${view === "unrolled" ? "" : styles.layerHidden}`} aria-hidden="true">
              {[0, 25, 50, 75, 100].map((v) => {
                const y = unrolledPosition({ h: 0, s: 0, v }).y;
                return (
                  <g key={v}>
                    <line x1={UNROLLED.left} x2={UNROLLED.right} y1={y} y2={y} className={styles.grid} />
                    <text x={UNROLLED.left - 10} y={y + 4} textAnchor="end" className={`num ${styles.axisText}`}>
                      V {v}
                    </text>
                  </g>
                );
              })}
              {[0, 60, 120, 180, 240, 300, 360].map((h) => {
                const x = unrolledPosition({ h, s: 0, v: 0 }).x;
                return (
                  <g key={h}>
                    <line x1={x} x2={x} y1={UNROLLED.top} y2={UNROLLED.bottom} className={styles.grid} />
                    <text x={x} y={UNROLLED.bottom + 22} textAnchor="middle" className={`num ${styles.axisText}`}>
                      {h}°
                    </text>
                  </g>
                );
              })}
            </g>

            {/* 点: 見方を切り替えると、それぞれの座標へ移動する */}
            {ordered.map((p) => {
              const { x, y } = view === "wheel" ? wheelPosition(p.hsv) : unrolledPosition(p.hsv);
              const isSelected = p.id === selectedId;
              return (
                <g key={p.id} className={styles.dotWrap} style={{ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` }}>
                  <circle
                    r={isSelected ? 11 : 8}
                    fill={p.hex}
                    className={`${styles.dot} ${isSelected ? styles.dotSelected : ""}`}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${p.name} ${p.hex}`}
                    onClick={() => setSelectedId(p.id)}
                    onKeyDown={(event) => onKey(event, p.id)}
                  />
                </g>
              );
            })}
          </svg>
          )}

          <p className={styles.note}>
            画面上の色は環境により異なります。
            {view === "solid"
              ? "位置は、選んだ空間(HSV・Lab・RGB)の数値で決めており、見た目の色ではなく数値が基準です。"
              : "位置はHSVの値(色相=角度、彩度=中心からの距離、明度=縦位置)で決めており、見た目の色ではなく数値が基準です。"}
          </p>
        </div>

        <aside className={styles.detail} aria-live="polite">
          {selected ? (
            <>
              <SwatchStage hex={selected.hex} size={160} />
              <h2 className={styles.name}>{selected.name}</h2>
              <p className="subtitle">{selected.nameEn}</p>
              <dl className={styles.values}>
                <div>
                  <dt>HEX</dt>
                  <dd className="num">{selected.hex}</dd>
                </div>
                <div>
                  <dt>HSV</dt>
                  <dd className="num">{formatHsv(selected.hsv)}</dd>
                </div>
                <div>
                  <dt>Lab</dt>
                  <dd className="num">{formatLab(selected.lab)}</dd>
                </div>
              </dl>
              <div className={styles.actions}>
                <ActionLink href={`/colors/${selected.id}`} icon={<IconArrowRight />}>
                  詳細を見る
                </ActionLink>
                <ActionLink href={`/compare?ids=${selected.id}`} icon={<IconArrowRight />}>
                  比較に追加
                </ActionLink>
              </div>
            </>
          ) : (
            <p className={styles.note}>
              点を選ぶと、ここに数値が出ます。 <Link href="/colors">色図鑑</Link>から探すこともできます。
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
