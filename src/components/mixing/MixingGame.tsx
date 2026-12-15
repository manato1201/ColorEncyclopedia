"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import styles from "./MixingGame.module.css";
import { ActionButton } from "@/components/hud/ActionLink";
import { IconCheck, IconRefresh } from "@/components/icons/Icons";
import {
  MAX_DROPS,
  PAINTS,
  emptyDrops,
  hexDeltaE2000,
  mixDropsHex,
  scoreLabel,
  scoreOfDeltaE,
  totalDrops,
} from "@/lib/paint-mix";
import { recordMixingResult, useMixingBest } from "@/lib/mixing-store";

export type MixingTargetView = {
  id: string;
  name: string;
  nameEn: string;
  hex: string;
  /** お手本の配合(PAINTS と同じ並びの滴数) */
  recipe: number[];
};

export type NamedColorView = { id: string; name: string; hex: string };

type Props = {
  targets: MixingTargetView[];
  /** 「あなたの色に近い色」を探す相手(色図鑑の、色の値を持つ全エントリ) */
  named: NamedColorView[];
};

type Result = { hex: string; de: number; score: number };

const noopSubscribe = () => () => {};

/** 滴数を「黄 ×2・青 ×1」の形にする。 */
function describeDrops(drops: readonly number[]): string {
  return PAINTS.flatMap((p, i) => (drops[i] > 0 ? [`${p.name} ×${drops[i]}`] : [])).join("・");
}

/**
 * 混色ゲーム。お題の色(色図鑑の色)を見て、絵具を1滴ずつ足して同じ色を作り、「完成」で一致度を見る。
 * 一致度は、作った色とお題の色の CIEDE2000(ΔE00)から出す(src/lib/paint-mix.ts)。
 * 完成するまで一致度は出さない: 並べた色を目で見比べて、足りない色を考えるのが練習になるため。
 */
export function MixingGame({ targets, named }: Props) {
  // サーバーの描画では、お題がまだ決まっていない(お題は端末ごとにランダム)。
  // ブラウザが描画を引き継いだ後に true になり、そこで初めてお題を描く
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [index, setIndex] = useState(() => Math.floor(Math.random() * targets.length));
  const [drops, setDrops] = useState<number[]>(emptyDrops);
  const [history, setHistory] = useState<number[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [showRecipe, setShowRecipe] = useState(false);
  const best = useMixingBest();

  const target = targets[index];
  const total = totalDrops(drops);
  const mixHex = mixDropsHex(drops);
  const finished = result !== null;
  const full = total >= MAX_DROPS;

  const nearest = useMemo(() => {
    if (!result) return null;
    let pick: { color: NamedColorView; de: number } | null = null;
    for (const color of named) {
      const de = hexDeltaE2000(result.hex, color.hex);
      if (!pick || de < pick.de) pick = { color, de };
    }
    return pick;
  }, [result, named]);

  const recipeHex = useMemo(() => (target ? mixDropsHex(target.recipe) : null), [target]);
  const recipeDe = recipeHex && target ? hexDeltaE2000(recipeHex, target.hex) : null;

  if (!mounted || !target) {
    return (
      <p className={styles.loading} role="status">
        お題を用意しています…
      </p>
    );
  }

  const addDrop = (paintIndex: number) => {
    if (finished || full) return;
    setDrops((d) => d.map((n, i) => (i === paintIndex ? n + 1 : n)));
    setHistory((h) => [...h, paintIndex]);
  };

  const undo = () => {
    if (finished || history.length === 0) return;
    const last = history[history.length - 1];
    setDrops((d) => d.map((n, i) => (i === last ? n - 1 : n)));
    setHistory((h) => h.slice(0, -1));
  };

  const reset = () => {
    setDrops(emptyDrops());
    setHistory([]);
    setResult(null);
    setShowRecipe(false);
  };

  const finish = () => {
    if (!mixHex || finished) return;
    const de = hexDeltaE2000(mixHex, target.hex);
    const score = scoreOfDeltaE(de);
    recordMixingResult(target.id, score);
    setResult({ hex: mixHex, de, score });
  };

  const nextTarget = () => {
    if (targets.length > 1) {
      // いまと同じお題は続けて出さない
      let next = index;
      while (next === index) next = Math.floor(Math.random() * targets.length);
      setIndex(next);
    }
    reset();
  };

  const bestScore = best[target.id];
  const playedCount = targets.filter((t) => best[t.id] !== undefined).length;

  return (
    <div className={styles.game}>
      <div className={styles.compare}>
        <figure className={styles.chip}>
          <div className={styles.chipColor} style={{ backgroundColor: target.hex }} />
          <figcaption className={styles.chipCaption}>
            <span className={styles.chipLabel}>お題</span>
            <span className={styles.chipName}>{target.name}</span>
            <span className={styles.chipHex}>{target.hex}</span>
          </figcaption>
        </figure>
        <figure className={styles.chip}>
          {mixHex ? (
            <div
              // 滴数が変わるたびに作り直し、色が落ち着く短い動きをやり直す
              key={total}
              className={`${styles.chipColor} ${styles.settle}`}
              style={{ backgroundColor: mixHex }}
            />
          ) : (
            <div className={`${styles.chipColor} ${styles.chipEmpty}`}>絵具を押して混ぜる</div>
          )}
          <figcaption className={styles.chipCaption}>
            <span className={styles.chipLabel}>いまの色</span>
            <span className={styles.chipName}>{mixHex ? describeDrops(drops) : "まだ混ざっていません"}</span>
            <span className={styles.chipHex}>{mixHex ?? "—"}</span>
          </figcaption>
        </figure>
      </div>

      <div className={styles.paints} role="group" aria-label="絵具(押すと1滴足す)">
        {PAINTS.map((paint, i) => (
          <button
            key={paint.id}
            type="button"
            className={styles.paint}
            onClick={() => addDrop(i)}
            disabled={finished || full}
            aria-label={`${paint.name}を1滴足す(いま${drops[i]}滴)`}
          >
            <span className={styles.paintBlob} style={{ backgroundColor: paint.hex }}>
              {drops[i] > 0 && <span className={styles.paintCount}>×{drops[i]}</span>}
            </span>
            <span className={styles.paintName}>{paint.name}</span>
          </button>
        ))}
      </div>

      <p className={styles.status}>
        <span className={styles.num}>
          {total} / {MAX_DROPS}
        </span>{" "}
        滴{full && !finished ? "(これ以上は足せません)" : ""}
      </p>

      <div className={styles.actions}>
        <ActionButton onClick={undo} disabled={finished || history.length === 0}>
          ひとつ戻す
        </ActionButton>
        <ActionButton onClick={reset} disabled={total === 0 && !finished} icon={<IconRefresh />}>
          やり直す
        </ActionButton>
        <ActionButton onClick={finish} disabled={finished || !mixHex} icon={<IconCheck />}>
          完成
        </ActionButton>
      </div>

      {result && nearest && (
        <section className={styles.result} aria-live="polite" aria-label="結果">
          <p className={styles.resultHead}>
            <span className={styles.resultScore}>
              <span className={styles.num}>{result.score.toFixed(1)}</span>
              <span className={styles.resultUnit}>%</span>
            </span>
            <span className={`${styles.resultLabel} ${result.score >= 95 ? styles.resultGood : ""}`}>
              {scoreLabel(result.score)}
            </span>
          </p>
          <dl className={styles.facts}>
            <div>
              <dt>色差 ΔE00</dt>
              <dd className={styles.num}>{result.de.toFixed(2)}</dd>
            </div>
            <div>
              <dt>このお題の最高</dt>
              <dd className={styles.num}>{bestScore === undefined ? "—" : `${bestScore.toFixed(1)}%`}</dd>
            </div>
            <div>
              <dt>使った滴数</dt>
              <dd className={styles.num}>{total}</dd>
            </div>
          </dl>
          <p className={styles.note}>
            作った色 {result.hex} は、色図鑑の
            <Link href={`/colors/${nearest.color.id}`} className={styles.link}>
              {nearest.color.name}
            </Link>
            ({nearest.color.hex}・ΔE00 {nearest.de.toFixed(2)})に近い色です。
            <Link href={`/colors/${target.id}`} className={styles.link}>
              お題の「{target.name}」
            </Link>
            の説明も見られます。
          </p>

          {showRecipe ? (
            <div className={styles.recipe}>
              <div className={styles.recipeSwatch} style={{ backgroundColor: recipeHex ?? undefined }} />
              <p className={styles.note}>
                お手本の配合は <strong>{describeDrops(target.recipe)}</strong>({totalDrops(target.recipe)}滴)。
                この配合で出る色 {recipeHex} は、お題との ΔE00 が {recipeDe?.toFixed(2)} です。
              </p>
            </div>
          ) : (
            <div className={styles.actions}>
              <ActionButton onClick={() => setShowRecipe(true)}>お手本の配合を見る</ActionButton>
            </div>
          )}

          <div className={styles.actions}>
            <ActionButton onClick={() => setResult(null)}>もう少し混ぜる</ActionButton>
            <ActionButton onClick={nextTarget}>次のお題</ActionButton>
          </div>
        </section>
      )}

      <section className={styles.book} aria-label="色見本帳">
        <h2 className={styles.bookTitle}>
          色見本帳 <span className={styles.num}>{playedCount} / {targets.length}</span>
        </h2>
        {playedCount === 0 ? (
          <p className={styles.note}>完成させたお題が、ここに並びます。記録はこの端末のブラウザにだけ保存されます。</p>
        ) : (
          <ul className={styles.bookList}>
            {targets
              .filter((t) => best[t.id] !== undefined)
              .map((t) => (
                <li key={t.id} className={styles.bookItem}>
                  <Link href={`/colors/${t.id}`} className={styles.bookLink}>
                    <span className={styles.bookSwatch} style={{ backgroundColor: t.hex }} />
                    <span className={styles.bookName}>{t.name}</span>
                    <span className={`${styles.bookScore} ${styles.num}`}>{best[t.id].toFixed(1)}%</span>
                  </Link>
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
