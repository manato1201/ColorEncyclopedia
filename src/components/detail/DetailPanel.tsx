import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import styles from "./Detail.module.css";
import type { TermNote } from "@/data/term-notes";
import type { BodySection } from "@/lib/detail-sections";

/**
 * 詳細ページのパネル(ITEM・SPEC・NOTES・METHODS・RELATED)。手本はシェーダー・3Dモーション図鑑の詳細画面で、
 * 並びと中身の種類をそろえ、見た目は色彩図鑑の紙のカード(角なし・上の細い主色の線・灰の小見出し)で描く。
 * 出現は既存の .stagger(opacity と transform だけ。動きを減らす設定では最初から表示)。
 */
export function DetailPanel({
  id,
  label,
  index,
  className,
  children,
}: {
  id?: string;
  /** 帯の見出し(例: "SPEC 仕様") */
  label: string;
  /** 出現の順番(.stagger の --i) */
  index: number;
  className?: string;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section
      id={id}
      className={`${styles.panel} oil-frame stagger${className ? ` ${className}` : ""}`}
      style={{ "--i": index } as CSSProperties}
      aria-labelledby={headingId}
    >
      <h2 id={headingId} className={`${styles.panelLabel} oil-plate`}>
        {label}
      </h2>
      {children}
    </section>
  );
}

/** SPEC の表(項目名 → 値)。値は文字か部品。 */
export function SpecList({ rows }: { rows: { key: string; value: ReactNode }[] }) {
  return (
    <dl className={styles.spec}>
      {rows.map((row) => (
        <div key={row.key} className={styles.specRow}>
          <dt>{row.key}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 数値チップ(SPEC の下)。 */
export function ValueChips({ label, chips }: { label: string; chips: { key: string; content: ReactNode }[] }) {
  return (
    <ul className={styles.chips} aria-label={label}>
      {chips.map((chip) => (
        <li key={chip.key} className={styles.chip}>
          {chip.content}
        </li>
      ))}
    </ul>
  );
}

/**
 * NOTES の 2 枚のカード。見るポイント = term-notes の look、
 * 使うときの注意 = term-notes の confuse(混同しやすい点)と caution(使うときの注意)。文章はそのまま。
 */
export function NotesCards({ note }: { note: TermNote }) {
  return (
    <div className={styles.cards}>
      <section className={`${styles.card} ${styles.cardLook}`} aria-label="見るポイント">
        <h3 className={styles.cardLabel}>見るポイント</h3>
        <p className={styles.cardBody}>{note.look}</p>
      </section>
      <section className={`${styles.card} ${styles.cardCaution}`} aria-label="使うときの注意">
        <h3 className={styles.cardLabel}>使うときの注意</h3>
        <dl className={styles.cardList}>
          <div>
            <dt>混同しやすい点</dt>
            <dd className={styles.cardBody}>{note.confuse}</dd>
          </div>
          <div>
            <dt>使うときの注意</dt>
            <dd className={styles.cardBody}>{note.caution}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

/** METHODS: 本文から移した「使い方」に当たる節(見出しと中身はそのまま)。 */
export function MethodSections({ sections, bodyClassName }: { sections: BodySection[]; bodyClassName: string }) {
  return (
    <>
      {sections.map((section) => (
        <div key={section.heading} className={styles.method}>
          <h3 className={styles.subLabel}>{section.heading}</h3>
          <div
            className={bodyClassName}
            // content/*.md はリポジトリで管理する信頼済みコンテンツのみ(外部入力なし)
            dangerouslySetInnerHTML={{ __html: section.html }}
          />
        </div>
      ))}
    </>
  );
}

/** RELATED のうち「本文で触れている項目」(本文中のリンク先を拾った一覧)。 */
export function LinkedList({ items }: { items: { href: string; kind: string; name: string }[] }) {
  return (
    <ul className={styles.linked}>
      {items.map((item) => (
        <li key={item.href}>
          <Link href={item.href} className={styles.linkedLink}>
            <span className={styles.linkedKind}>{item.kind}</span>
            <span>{item.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export { styles as detailStyles };
