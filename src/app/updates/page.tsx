import type { Metadata } from "next";
import Link from "next/link";
import styles from "./page.module.css";
import { UPDATES } from "@/lib/updates";

export const metadata: Metadata = {
  title: "更新情報",
  description: "色彩図鑑の更新履歴。色・図形の追加や、見た目・機能の変更を記録しています。",
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit" });
}

/** この図鑑自体の更新履歴(静的データ。src/lib/updates.ts) */
export default function UpdatesPage() {
  return (
    <div className={styles.page}>
      <Link href="/" className={styles.backLink}>
        ← トップに戻る
      </Link>
      <header className={styles.header}>
        <p className={styles.eyebrow}>UPDATES 更新情報</p>
        <h1 className={`${styles.title} oil-title`}>この図鑑の更新履歴</h1>
        <p className={styles.lead}>
          色・図形の追加や、見た目・機能の変更など、この図鑑自体の更新を記録しています。
        </p>
      </header>
      <ul className={styles.list}>
        {UPDATES.map((item) => (
          <li key={item.id} className={styles.card}>
            <time className={styles.cardDate} dateTime={item.date}>
              {formatDate(item.date)}
            </time>
            <h2 className={styles.cardTitle}>{item.title}</h2>
            <p className={styles.cardDescription}>{item.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
