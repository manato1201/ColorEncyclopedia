import type { Metadata } from "next";
import Link from "next/link";
import styles from "./page.module.css";
import { MixingGame, type MixingTargetView, type NamedColorView } from "@/components/mixing/MixingGame";
import { colorLoader } from "@/lib/content/colors";
import { MIXING_TARGETS } from "@/data/mixing-targets";
import { MAX_DROPS, PAINTS } from "@/lib/paint-mix";

export const metadata: Metadata = {
  title: "混色ゲーム",
  description:
    "お題の色と同じ色を、絵具を混ぜて作るミニゲーム。作った色がお題にどれだけ近いかを、色差ΔE00から一致度で見られます。",
};

/** お題の色と同じ色を、絵具を混ぜて作る。お題は色図鑑の色(絵具で作れるもの)から出す。 */
export default function MixingPage() {
  const metas = colorLoader.getAllMeta();
  const withValue = metas.flatMap((m) => (m.colorValue ? [{ meta: m, hex: m.colorValue.hex }] : []));

  const named: NamedColorView[] = withValue.map(({ meta, hex }) => ({ id: meta.id, name: meta.name, hex }));
  const byId = new Map(withValue.map(({ meta, hex }) => [meta.id, { meta, hex }]));
  const targets: MixingTargetView[] = MIXING_TARGETS.flatMap((t) => {
    const found = byId.get(t.id);
    return found
      ? [{ id: t.id, name: found.meta.name, nameEn: found.meta.nameEn, hex: found.hex, recipe: t.recipe }]
      : [];
  });

  return (
    <div className={styles.page}>
      <Link href="/" className={styles.backLink}>
        ← トップに戻る
      </Link>
      <header className={styles.header}>
        <p className={styles.eyebrow}>MIXING 混色ゲーム</p>
        <h1 className={`${styles.title} oil-title`}>お題の色を、絵具で作る</h1>
        <p className={styles.lead}>
          色図鑑の色がお題として出ます。絵具を1滴ずつ足して同じ色を作り、「完成」で一致度を見ましょう。
        </p>
      </header>

      <ol className={styles.howto}>
        <li>左の「お題」の色を見ます。</li>
        <li>
          {PAINTS.length}色の絵具を押して、1滴ずつ足します(合計{MAX_DROPS}滴まで)。足すたびに「いまの色」が変わります。
        </li>
        <li>お題に近づいたと思ったら「完成」。作った色との色差から、一致度(%)が出ます。</li>
      </ol>

      <MixingGame targets={targets} named={named} />

      <footer className={styles.foot}>
        <p>
          混ぜた色は、絵具の色を3つの数値(赤・緑・青)で持つ簡易な計算で出しています。実物の絵具とは混ざり方が違うので、
          傾向を楽しむための近似です。白は少しでよく効きます。混ぜ方の考え方は
          <Link href="/colors/subtractive-mixing">減法混色</Link>、一致度に使う色差は
          <Link href="/colors/delta-e">色差ΔE</Link>
          (このゲームでは、色相や彩度による見え方の違いを加味した ΔE00 を使います)を見てください。
        </p>
        <p>画面の色は、ディスプレイや設定によって見え方が変わります。お題に出る色は、この計算の絵具で ΔE00 が 3 以内まで近づけられるものだけです。</p>
      </footer>
    </div>
  );
}
