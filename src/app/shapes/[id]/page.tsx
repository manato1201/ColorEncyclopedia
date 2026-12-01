import { notFound } from "next/navigation";
import { StickyFit } from "@/components/ui/StickyFit";
import styles from "./page.module.css";
import { ShapeVisualizer, hasShapeVisualizer } from "@/components/visualizer/ShapeVisualizer";
import { DetailNav } from "@/components/detail/DetailNav";
import {
  DetailPanel,
  LinkedList,
  MethodSections,
  NotesCards,
  SpecList,
  detailStyles as d,
} from "@/components/detail/DetailPanel";
import { SHAPE_TERM_NOTES } from "@/data/term-notes";
import { colorLoader } from "@/lib/content/colors";
import { shapeLoader } from "@/lib/content/shapes";
import { linkedEntries, neighbors, splitBodySections } from "@/lib/detail-sections";

type ShapeDetailPageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return shapeLoader.getAllIds().map((id) => ({ id }));
}

/** METHODS へ移す本文の節(「使い方」に当たるもの)。図形は「応用例」。 */
const isMethodHeading = (heading: string) => heading.startsWith("応用例");

export default async function ShapeDetailPage({ params }: ShapeDetailPageProps) {
  const { id } = await params;
  const shape = shapeLoader.getDetail(id);

  if (!shape) {
    notFound();
  }

  const note = SHAPE_TERM_NOTES[id];
  const allMeta = shapeLoader.getAllMeta();
  const nameOf = new Map(allMeta.map((m) => [m.id, m.name]));
  const nb = neighbors(
    allMeta.map((m) => m.id),
    id,
  );

  // 本文: 「応用例」の節を METHODS へ移し、残りを ABOUT に出す(文章はそのまま)
  const { rest: aboutHtml, picked: methods } = splitBodySections(shape.bodyHtml, isMethodHeading);
  // RELATED: 本文で触れている図鑑内の項目(本文のリンク先)
  const colorNames = new Map(colorLoader.getAllMeta().map((m) => [m.id, m.name]));
  const linked = linkedEntries(shape.bodyHtml, `/shapes/${id}`).flatMap((e) => {
    const name = e.kind === "shapes" ? nameOf.get(e.id) : colorNames.get(e.id);
    return name ? [{ href: `/${e.kind}/${e.id}`, kind: e.kind === "shapes" ? "図形" : "色", name }] : [];
  });

  return (
    <div className={styles.page}>
      <div className={d.layout}>
        <div className={d.sideTop}>
          <DetailNav
            backHref="/shapes"
            backLabel="← 図形図鑑の一覧へ"
            position={nb.position}
            total={nb.total}
            prev={{ href: `/shapes/${nb.prev}`, name: nameOf.get(nb.prev) ?? nb.prev }}
            next={{ href: `/shapes/${nb.next}`, name: nameOf.get(nb.next) ?? nb.next }}
          />

          <DetailPanel id="sec-item" label={`ITEM 項目 · ${String(nb.position).padStart(3, "0")}`} index={0}>
            <span className={d.itemCategory}>
              {shape.category} ・ {shape.subcategory}
            </span>
            <h1 className={`${d.itemTitle} oil-title`}>{shape.name}</h1>
            <p className="subtitle">{shape.nameEn}</p>
            {shape.summary ? <p className={d.itemSummary}>{shape.summary}</p> : null}
          </DetailPanel>

          <DetailPanel id="sec-spec" label="SPEC 仕様" index={1}>
            <SpecList
              rows={[
                { key: "種別", value: shape.category },
                { key: "カテゴリ", value: shape.subcategory },
              ]}
            />
          </DetailPanel>
        </div>

        <div className={d.main}>
          <StickyFit as="section" className={styles.visualPane} aria-labelledby="visual-heading">
            <h2 id="visual-heading" className={`${styles.sectionLabel} oil-plate`}>
              VISUALIZE 作図手順の可視化
            </h2>
            {hasShapeVisualizer(id) ? (
              <ShapeVisualizer shapeId={id} />
            ) : (
              <div className={styles.placeholder}>作図手順の可視化は準備中です。</div>
            )}
          </StickyFit>

        </div>

        <div className={d.sideBottom}>
          <DetailPanel id="sec-about" label="ABOUT 概要" index={2}>
            <div
              className={styles.markdownBody}
              // content/shapes/*.md はリポジトリで管理する信頼済みコンテンツのみ(外部入力なし)
              dangerouslySetInnerHTML={{ __html: aboutHtml }}
            />
          </DetailPanel>

          {note ? (
            <DetailPanel id="sec-notes" label="NOTES 見るポイントと注意" index={3}>
              <NotesCards note={note} />
            </DetailPanel>
          ) : null}

          {methods.length > 0 ? (
            <DetailPanel id="sec-methods" label="METHODS 応用例" index={4}>
              <MethodSections sections={methods} bodyClassName={styles.markdownBody} />
            </DetailPanel>
          ) : null}

          {linked.length > 0 ? (
            <DetailPanel id="sec-related" label="RELATED 関連" index={5}>
              <h3 className={d.subLabel}>本文で触れている項目</h3>
              <LinkedList items={linked} />
            </DetailPanel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
