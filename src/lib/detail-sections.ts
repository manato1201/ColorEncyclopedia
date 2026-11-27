/**
 * 詳細ページのパネル分け(DETAIL_LAYOUT_UNIFY_DESIGN_2026-11-27 段階 A)。
 * 記事の .md は書き換えず、変換済みの HTML を h2 の節ごとに切り分けて、
 * 「作り方・使い方」に当たる節を METHODS パネルへ移すだけ(文章は足さない・変えない)。
 */

export type BodySection = { heading: string; html: string };

const stripTags = (html: string) => html.replace(/<[^>]*>/g, "").trim();

/**
 * 本文の HTML を h2 で区切り、見出しが `match` に合う節を取り出す。
 * 残りは元の順のまま `rest` に戻す。h2 より前の部分(あれば)は `rest` の先頭に残す。
 */
export function splitBodySections(
  bodyHtml: string,
  match: (heading: string) => boolean,
): { rest: string; picked: BodySection[] } {
  const parts = bodyHtml.split(/(?=<h2[\s>])/);
  const rest: string[] = [];
  const picked: BodySection[] = [];
  for (const part of parts) {
    const m = part.match(/^<h2[^>]*>([\s\S]*?)<\/h2>\s*/);
    if (m && match(stripTags(m[1]))) {
      picked.push({ heading: stripTags(m[1]), html: part.slice(m[0].length) });
    } else {
      rest.push(part);
    }
  }
  return { rest: rest.join(""), picked };
}

/** 本文の中から図鑑内の項目へのリンク(/colors/xxx・/shapes/xxx)を、出てきた順に重複なく拾う。 */
export function linkedEntries(
  bodyHtml: string,
  selfHref: string,
): { kind: "colors" | "shapes"; id: string }[] {
  const seen = new Set<string>([selfHref]);
  const out: { kind: "colors" | "shapes"; id: string }[] = [];
  for (const m of bodyHtml.matchAll(
    /href="\/(colors|shapes)\/([a-z0-9-]+)"/g,
  )) {
    const href = `/${m[1]}/${m[2]}`;
    if (seen.has(href)) continue;
    seen.add(href);
    out.push({ kind: m[1] as "colors" | "shapes", id: m[2] });
  }
  return out;
}

/** 一覧の並び(id の昇順 = カタログの既定の並び)での前後と位置。端は反対の端へ回る。 */
export function neighbors(ids: string[], id: string) {
  const index = ids.indexOf(id);
  const n = ids.length;
  return {
    position: index + 1,
    total: n,
    prev: ids[(index - 1 + n) % n],
    next: ids[(index + 1) % n],
  };
}
