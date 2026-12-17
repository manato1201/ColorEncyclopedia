"use client";

import { useMemo, useState } from "react";
import styles from "./MixingGame.module.css";
import { hexToLab, labToLch } from "@/lib/color-math";
import { clearMixingRecords, removeBookEntry, type BookEntry } from "@/lib/mixing-store";

type Sort = "new" | "score" | "hue";

const SORTS: { id: Sort; label: string }[] = [
  { id: "new", label: "作った順" },
  { id: "score", label: "一致度順" },
  { id: "hue", label: "色相順" },
];

type Props = {
  book: readonly BookEntry[];
  /** 1回目の一致度の平均(まだなければ null)と、その回数 */
  average: number | null;
  count: number;
  onCopy: (hex: string) => void;
};

/** 色見本帳: これまでに作った色を、お題と並べて見返せる。端末(ブラウザ)にだけ保存する。 */
export function MixingBook({ book, average, count, onCopy }: Props) {
  const [sort, setSort] = useState<Sort>("new");
  const [confirmClear, setConfirmClear] = useState(false);

  const items = useMemo(() => {
    const list = book.map((b) => {
      const lch = labToLch(hexToLab(b.mine));
      return { b, hue: lch.c < 9 ? 999 : lch.h };
    });
    if (sort === "score") list.sort((x, y) => y.b.score - x.b.score || y.b.t - x.b.t);
    else if (sort === "hue") list.sort((x, y) => x.hue - y.hue || y.b.t - x.b.t);
    return list.map((x) => x.b);
  }, [book, sort]);

  return (
    <section className={styles.book} aria-label="色見本帳">
      <div className={styles.bookHead}>
        <h2 className={styles.bookTitle}>色見本帳</h2>
        <span className={styles.bookMeta}>
          <span className={styles.num}>{book.length}</span> 色
          {average !== null ? (
            <>
              {" ・ "}1回目の平均 <span className={styles.num}>{average.toFixed(1)}%</span>({count}回)
            </>
          ) : null}
        </span>
      </div>

      {book.length === 0 ? (
        <p className={styles.note}>まだ何も作っていません。「完成」を押すと、作った色がここに残ります(この端末にだけ保存されます)。</p>
      ) : (
        <>
          <div className={styles.modes} role="group" aria-label="並べ替え">
            {SORTS.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`${styles.chip} ${sort === s.id ? styles.chipOn : ""}`}
                aria-pressed={sort === s.id}
                onClick={() => setSort(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <ul className={styles.bookList}>
            {items.map((b) => (
              <li key={b.t} className={styles.bookItem}>
                <div className={styles.bookPair} aria-hidden="true">
                  <span className={styles.bookSwatch} style={{ backgroundColor: b.mine }} />
                  <span className={styles.bookSwatchSmall} style={{ backgroundColor: b.target }} />
                </div>
                <div className={styles.bookText}>
                  <span className={styles.bookName}>{b.name || b.mine}</span>
                  <button type="button" className={styles.hexBtn} onClick={() => onCopy(b.mine)} aria-label={`${b.mine}をコピー`}>
                    {b.mine}
                  </button>
                  <span className={styles.bookScore}>
                    お題「{b.targetName || b.target}」に <span className={styles.num}>{b.score}%</span>
                  </span>
                </div>
                <button type="button" className={styles.bookDel} onClick={() => removeBookEntry(b.t)} aria-label={`${b.name || b.mine}を見本帳から外す`}>
                  外す
                </button>
              </li>
            ))}
          </ul>
          <div className={styles.bookFoot}>
            {confirmClear ? (
              <>
                <span className={styles.note}>記録をすべて消します(ベスト・平均も)。よいですか?</span>
                <button
                  type="button"
                  className={styles.chip}
                  onClick={() => {
                    clearMixingRecords();
                    setConfirmClear(false);
                  }}
                >
                  消す
                </button>
                <button type="button" className={styles.chip} onClick={() => setConfirmClear(false)}>
                  やめる
                </button>
              </>
            ) : (
              <button type="button" className={styles.chip} onClick={() => setConfirmClear(true)}>
                記録を消す
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
