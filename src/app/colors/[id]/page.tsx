import { notFound } from "next/navigation";
import styles from "./page.module.css";
import { PaletteSwatches } from "@/components/colors/PaletteSwatches";
import { PracticeBadge } from "@/components/hud/PracticeBadge";
import { ExamLevelBadge } from "@/components/hud/ExamLevelBadge";
import { SwatchStage } from "@/components/hud/SwatchStage";
import { ApplyThemeButton } from "@/components/theme/ApplyThemeButton";
import { AsciiPlant } from "@/components/ui/AsciiPlant";
import { ColorEntryVisual } from "@/components/visualizer/ColorEntryVisual";
import { RelatedCarousel } from "@/components/colors/RelatedCarousel";
import { DetailNav } from "@/components/detail/DetailNav";
import {
  DetailPanel,
  LinkedList,
  MethodSections,
  NotesCards,
  SpecList,
  ValueChips,
  detailStyles as d,
} from "@/components/detail/DetailPanel";
import { SectionNav, type SectionNavItem } from "@/components/ui/SectionNav";
import { Tooltip } from "@/components/ui/Tooltip";
import { ColorMotionPreview } from "@/components/visualizer/ColorMotionPreview";
import { ColorSystemsVisualizer } from "@/components/visualizer/ColorSystemsVisualizer";
import { ContrastVisualizer } from "@/components/visualizer/ContrastVisualizer";
import { deriveColorValues } from "@/lib/color-values";
import { formatHsv, formatLab, formatRgb } from "@/lib/color-format";
import { COLOR_DEMO_HEX } from "@/lib/color-visualizers";
import { COLOR_VALUE_TERMS } from "@/lib/color-terms";
import { colorLoader } from "@/lib/content/colors";
import { shapeLoader } from "@/lib/content/shapes";
import { linkedEntries, neighbors, splitBodySections } from "@/lib/detail-sections";
import { findRelatedColors } from "@/lib/related-colors";
import { COLOR_TERM_NOTES } from "@/data/term-notes";

type ColorDetailPageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return colorLoader.getAllIds().map((id) => ({ id }));
}

/** METHODS へ移す本文の節(「使い方」に当たるもの)。見出しが「使いどころ」で始まる節。 */
const isMethodHeading = (heading: string) => heading.startsWith("使いどころ");

export default async function ColorDetailPage({ params }: ColorDetailPageProps) {
  const { id } = await params;
  const color = colorLoader.getDetail(id);

  if (!color) {
    notFound();
  }

  const { colorValue: storedValue } = color;
  // 画面の数値は、HEXからの単一の変換で出す(deriveColorValues)。記載値との一致は npm run verify が確認する
  const colorValue = storedValue ? deriveColorValues(storedValue.hex) : null;
  const note = COLOR_TERM_NOTES[id];
  const allMeta = colorLoader.getAllMeta();
  const related = findRelatedColors(id, allMeta);

  // 前後の項目(カタログの既定の並び = id 順)
  const nameOf = new Map(allMeta.map((m) => [m.id, m.name]));
  const nb = neighbors(
    allMeta.map((m) => m.id),
    id,
  );

  // 本文: 「使いどころ」の節を METHODS へ移し、残りを ABOUT に出す(文章はそのまま)
  const { rest: aboutHtml, picked: methods } = splitBodySections(color.bodyHtml, isMethodHeading);
  // RELATED: 本文で触れている図鑑内の項目(本文のリンク先)
  const shapeNames = new Map(shapeLoader.getAllMeta().map((m) => [m.id, m.name]));
  const linked = linkedEntries(color.bodyHtml, `/colors/${id}`).flatMap((e) => {
    const name = e.kind === "colors" ? nameOf.get(e.id) : shapeNames.get(e.id);
    return name ? [{ href: `/${e.kind}/${e.id}`, kind: e.kind === "colors" ? "色" : "図形", name }] : [];
  });
  const hasRelated = related.length > 0 || linked.length > 0;

  const demoHex = !colorValue ? COLOR_DEMO_HEX[id] : undefined;

  // ページ内の目次(存在する節だけ。狭い画面で縦に並ぶ順)
  const sections: SectionNavItem[] = [
    { id: "sec-item", label: "ITEM 項目" },
    { id: "sec-spec", label: "SPEC 仕様" },
    ...(color.palette ? [{ id: "sec-palette", label: "PALETTE 見本" }] : []),
    { id: "sec-visual", label: "VISUALIZE 可視化" },
    { id: "sec-about", label: "ABOUT 概要" },
    ...(note ? [{ id: "sec-notes", label: "NOTES 見る所と注意" }] : []),
    ...(methods.length > 0 ? [{ id: "sec-methods", label: "METHODS 使いどころ" }] : []),
    ...(hasRelated ? [{ id: "sec-related", label: "RELATED 関連" }] : []),
    ...(demoHex || colorValue ? [{ id: "sec-live", label: "LIVE 軸を動かす" }] : []),
    ...(colorValue
      ? [
          { id: "sec-systems", label: "SYSTEMS 方式比較" },
          { id: "sec-contrast", label: "CONTRAST" },
        ]
      : []),
  ];

  const valueChips = colorValue
    ? [
        { key: "HEX", value: colorValue.hex },
        { key: "RGB", value: formatRgb(colorValue.rgb) },
        { key: "HSV", value: formatHsv(colorValue.hsv) },
        { key: "Lab", value: formatLab(colorValue.lab) },
      ].map((v) => ({
        key: v.key,
        content: (
          <>
            <Tooltip label={COLOR_VALUE_TERMS[v.key as keyof typeof COLOR_VALUE_TERMS]}>{v.key}</Tooltip>
            <span className={`${d.chipValue} num`}>{v.value}</span>
          </>
        ),
      }))
    : (color.palette ?? []).map((p) => ({
        key: `${p.name}-${p.hex}`,
        content: (
          <>
            <span className={d.chipSwatch} style={{ backgroundColor: p.hex }} aria-hidden="true" />
            <span>{p.name}</span>
            <span className={`${d.chipValue} num`}>{p.hex}</span>
          </>
        ),
      }));

  const examValue = color.examLevel ? (
    <ExamLevelBadge level={color.examLevel} />
  ) : color.beyondExam ? (
    <PracticeBadge />
  ) : null;

  return (
    <div className={styles.page}>
      <SectionNav items={sections} />

      <div className={`${d.layout} ${styles.detail}`}>
        <div className={d.sideTop}>
          <DetailNav
            backHref="/colors"
            backLabel="← 色図鑑の一覧へ"
            position={nb.position}
            total={nb.total}
            prev={{ href: `/colors/${nb.prev}`, name: nameOf.get(nb.prev) ?? nb.prev }}
            next={{ href: `/colors/${nb.next}`, name: nameOf.get(nb.next) ?? nb.next }}
          />

          <DetailPanel id="sec-item" label={`ITEM 項目 · ${String(nb.position).padStart(3, "0")}`} index={0}>
            <span className={d.itemCategory}>
              {color.category} ・ {color.subcategory}
            </span>
            <h1 className={`${d.itemTitle} oil-title`}>{color.name}</h1>
            <p className="subtitle">{color.nameEn}</p>
            {color.summary ? <p className={d.itemSummary}>{color.summary}</p> : null}
          </DetailPanel>

          <DetailPanel id="sec-spec" label="SPEC 仕様" index={1}>
            <SpecList
              rows={[
                { key: "種別", value: color.category },
                { key: "カテゴリ", value: color.subcategory },
                ...(examValue ? [{ key: "色彩検定", value: examValue }] : []),
              ]}
            />
            {valueChips.length > 0 ? (
              <ValueChips label={colorValue ? "色の値" : "見本の色の値"} chips={valueChips} />
            ) : null}
            {colorValue ? (
              <div className={d.specAction}>
                <ApplyThemeButton hex={colorValue.hex} />
              </div>
            ) : null}
          </DetailPanel>
        </div>

        <div className={d.main}>
          <div className={styles.swatchRow}>
            {/* 見本は常に中立灰のステージの上に置く(テーマで周囲の色を変えない) */}
            <SwatchStage hex={colorValue?.hex} size={160} />
            {color.palette ? (
              <section id="sec-palette" className={styles.palette} aria-labelledby="palette-heading">
                <h2 id="palette-heading" className={`${styles.sectionLabel} oil-plate`}>
                  PALETTE 見本(自作の配色。名前とHEXを併記)
                </h2>
                <PaletteSwatches items={color.palette} />
              </section>
            ) : null}
          </div>

          <section id="sec-visual" className={styles.visualPane} aria-labelledby="visual-heading">
            <h2 id="visual-heading" className={`${styles.sectionLabel} oil-plate`}>
              VISUALIZE 可視化
            </h2>
            <ColorEntryVisual id={id} name={color.name} hex={colorValue?.hex} palette={color.palette} />
          </section>

        </div>

        <div className={d.sideBottom}>
          <DetailPanel id="sec-about" label="ABOUT 概要" index={2}>
            <div
              className={styles.markdownBody}
              // content/colors/*.md はリポジトリで管理する信頼済みコンテンツのみ(外部入力なし)
              dangerouslySetInnerHTML={{ __html: aboutHtml }}
            />
          </DetailPanel>

          {note ? (
            <DetailPanel id="sec-notes" label="NOTES 見るポイントと注意" index={3}>
              <NotesCards note={note} />
            </DetailPanel>
          ) : null}

          {methods.length > 0 ? (
            <DetailPanel id="sec-methods" label="METHODS 使いどころ" index={4}>
              <MethodSections sections={methods} bodyClassName={styles.markdownBody} />
            </DetailPanel>
          ) : null}

          {hasRelated ? (
            <DetailPanel id="sec-related" label="RELATED 関連" index={5}>
              {linked.length > 0 ? (
                <div className={d.relatedBlock}>
                  <h3 className={d.subLabel}>本文で触れている項目</h3>
                  <LinkedList items={linked} />
                </div>
              ) : null}
              {related.length > 0 ? (
                <div className={d.relatedBlock}>
                  <h3 className={d.subLabel}>近い色</h3>
                  <RelatedCarousel items={related} />
                </div>
              ) : null}
            </DetailPanel>
          ) : null}
        </div>
      </div>

      {demoHex ? (
        <div className={styles.tools}>
          <section id="sec-live" className={styles.tool} aria-labelledby="live-heading">
            <h2 id="live-heading" className={`${styles.sectionLabel} oil-plate`}>
              LIVE 3つの属性を1つずつ動かす(デモ用の色 {demoHex})
            </h2>
            <ColorMotionPreview hex={demoHex} />
          </section>
        </div>
      ) : null}

      {colorValue ? (
        <div className={styles.tools}>
          <section id="sec-live" className={styles.tool} aria-labelledby="live-heading">
            <h2 id="live-heading" className={`${styles.sectionLabel} oil-plate`}>
              LIVE 彩度・明度・色相を1つずつ動かす
            </h2>
            <ColorMotionPreview hex={colorValue.hex} />
          </section>

          <section id="sec-systems" className={styles.tool} aria-labelledby="systems-heading">
            <h2 id="systems-heading" className={`${styles.sectionLabel} oil-plate`}>
              SYSTEMS 同じ色を別の方式で並べる
            </h2>
            <ColorSystemsVisualizer hex={colorValue.hex} />
          </section>

          <section id="sec-contrast" className={styles.tool} aria-labelledby="contrast-heading">
            <h2 id="contrast-heading" className={`${styles.sectionLabel} oil-plate`}>
              CONTRAST WCAGコントラスト比を確認する
            </h2>
            <ContrastVisualizer initialForeground={colorValue.hex} initialBackground="#FFFFFF" />
          </section>
        </div>
      ) : null}

      <div className={styles.herbarium} aria-hidden="true">
        <AsciiPlant seed={id} cols={40} rows={14} />
      </div>
    </div>
  );
}
