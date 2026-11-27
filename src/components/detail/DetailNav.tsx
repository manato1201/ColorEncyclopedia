"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import styles from "./Detail.module.css";

type Neighbor = { href: string; name: string };

type DetailNavProps = {
  /** 一覧へ戻るリンク */
  backHref: string;
  backLabel: string;
  position: number;
  total: number;
  prev: Neighbor;
  next: Neighbor;
};

/** キー操作を横取りしない要素(入力・スライダー・タブ・ボタンの組・3D の操作面など) */
const KEEP_KEYS =
  "input, textarea, select, [contenteditable], [role=tablist], [role=group], [role=radiogroup], [role=slider], [role=listbox], [role=menu], canvas";

/**
 * ITEM パネルの上の操作帯: 前の項目・n / N・次の項目・一覧へ戻る。
 * ← / → でも前後へ移る(入力欄・スライダー・タブなど、矢印キーを使う部品の上では何もしない)。
 * 並びはカタログの既定の並び(id 順)で、端は反対の端へ回る(手本: シェーダー・3Dモーション図鑑)。
 */
export function DetailNav({
  backHref,
  backLabel,
  position,
  total,
  prev,
  next,
}: DetailNavProps) {
  const router = useRouter();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      )
        return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const target = e.target as Element | null;
      if (target?.closest?.(KEEP_KEYS)) return;
      e.preventDefault();
      router.push(e.key === "ArrowLeft" ? prev.href : next.href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prev.href, next.href]);

  return (
    <nav className={styles.nav} aria-label="前後の項目">
      <Link
        href={prev.href}
        className={styles.navButton}
        aria-label={`前の項目: ${prev.name}(←)`}
        title={`前: ${prev.name}`}
      >
        <span aria-hidden="true">←</span>
      </Link>
      <span className={`${styles.navPos} num`}>
        {position} / {total}
      </span>
      <Link
        href={next.href}
        className={styles.navButton}
        aria-label={`次の項目: ${next.name}(→)`}
        title={`次: ${next.name}`}
      >
        <span aria-hidden="true">→</span>
      </Link>
      <span className={styles.grow} />
      <Link href={backHref} className={styles.navBack}>
        {backLabel}
      </Link>
    </nav>
  );
}
