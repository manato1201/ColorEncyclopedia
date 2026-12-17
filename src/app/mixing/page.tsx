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
      ? [{ id: t.id, name: found.meta.name, hex: found.hex, recipe: t.recipe }]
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
          お題の色を見て、皿に絵具を落とし、ナイフでぐるぐる混ぜて同じ色を作ります。お題は、色図鑑の色か、ランダムに作った色です。
        </p>
      </header>

      <ol className={styles.howto}>
        <li>「この色を作ろう」のお題の色を見ます。</li>
        <li>
          {PAINTS.length}色の絵具を押して、皿に1滴ずつ落とします(皿には{MAX_DROPS}滴まで)。皿をなぞるとナイフで混ざり、色が変わっていきます。
        </li>
        <li>
          「½ 半分すてる」で量を減らして、また足せます。「ヒント」で使う絵具が分かり、「自動で混ぜる」でぐるぐる混ぜてくれます。
        </li>
        <li>お題に近づいたら「完成」。作った色との色差から、一致度(%)が出ます。100%になるのは、画面の色(HEX)が完全に同じときだけです。</li>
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
        <p>画面の色は、ディスプレイや設定によって見え方が変わります。「図鑑の色」のお題は、この計算の絵具で ΔE00 が 3 以内まで近づけられる色だけ、「ランダム」のお題は、絵具の配合から作るので必ずぴったり作れます。</p>
      </footer>
    </div>
  );
}
