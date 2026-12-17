"use client";

import { useSyncExternalStore } from "react";

/**
 * 混色ゲームの記録。端末(ブラウザ)にだけ保存する。
 * - best: 図鑑の色のお題ごとの最高の一致度(%)
 * - book: 色見本帳(作った色の履歴。新しい順に最大 BOOK_LIMIT 件)
 * - first: 各お題の1回目の一致度の合計と回数(平均の計算用。「もう一度」は練習なので入れない)
 * - sound: 音を出すか
 */
export const MIXING_STORAGE_KEY = "ce:mixing:v1";
const MIXING_VERSION = 2;
export const BOOK_LIMIT = 150;

export type BookEntry = {
  /** 作った時刻(ミリ秒)。並べ替えと、同じ記録の重複防止に使う */
  t: number;
  /** 作った色(#RRGGBB) */
  mine: string;
  /** お題の色(#RRGGBB) */
  target: string;
  /** 一致度(%) */
  score: number;
  /** 作った色に近い色の名前 */
  name: string;
  /** お題の名前 */
  targetName: string;
};

export type MixingState = {
  best: Readonly<Record<string, number>>;
  book: readonly BookEntry[];
  first: { sum: number; count: number };
  sound: boolean;
};

const EMPTY: MixingState = Object.freeze({
  best: Object.freeze({}),
  book: Object.freeze([]) as readonly BookEntry[],
  first: Object.freeze({ sum: 0, count: 0 }),
  sound: true,
});

const HEX = /^#[0-9A-Fa-f]{6}$/;
const listeners = new Set<() => void>();
let cache: { raw: string | null; state: MixingState } = { raw: null, state: EMPTY };

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(MIXING_STORAGE_KEY);
  } catch {
    return null;
  }
}

function num(v: unknown, lo: number, hi: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;
}

function sanitizeBest(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof value !== "object" || value === null) return out;
  for (const [id, v] of Object.entries(value)) {
    const n = num(v, 0, 100);
    if (n !== null) out[id] = n;
  }
  return out;
}

function sanitizeBook(value: unknown): BookEntry[] {
  if (!Array.isArray(value)) return [];
  const out: BookEntry[] = [];
  for (const e of value) {
    if (typeof e !== "object" || e === null) continue;
    const r = e as Record<string, unknown>;
    const t = num(r.t, 0, 8.64e15);
    const score = num(r.score, 0, 100);
    if (t === null || score === null) continue;
    if (typeof r.mine !== "string" || !HEX.test(r.mine) || typeof r.target !== "string" || !HEX.test(r.target)) continue;
    out.push({
      t,
      mine: r.mine.toUpperCase(),
      target: r.target.toUpperCase(),
      score,
      name: typeof r.name === "string" ? r.name.slice(0, 40) : "",
      targetName: typeof r.targetName === "string" ? r.targetName.slice(0, 40) : "",
    });
    if (out.length >= BOOK_LIMIT) break;
  }
  return out;
}

function parse(raw: string | null): MixingState {
  if (!raw) return EMPTY;
  try {
    const p = JSON.parse(raw) as {
      version?: number;
      best?: unknown;
      book?: unknown;
      first?: { sum?: unknown; count?: unknown };
      sound?: unknown;
    };
    if (p.version === 1) return { ...EMPTY, best: sanitizeBest(p.best) }; // 1版は、お題ごとの最高だけだった
    if (p.version !== MIXING_VERSION) return EMPTY;
    return {
      best: sanitizeBest(p.best),
      book: sanitizeBook(p.book),
      first: {
        sum: num(p.first?.sum, 0, 1e9) ?? 0,
        count: num(p.first?.count, 0, 1e7) ?? 0,
      },
      sound: p.sound !== false,
    };
  } catch {
    return EMPTY; // 壊れた保存値は無視して空から始める
  }
}

function getSnapshot(): MixingState {
  const raw = readRaw();
  if (raw === cache.raw) return cache.state;
  const state = parse(raw);
  cache = { raw, state };
  return state;
}

function getServerSnapshot(): MixingState {
  return EMPTY;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === MIXING_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function write(state: MixingState) {
  const raw = JSON.stringify({ version: MIXING_VERSION, ...state });
  try {
    window.localStorage.setItem(MIXING_STORAGE_KEY, raw);
  } catch {
    // 保存できない環境(プライベートモード等)では、この画面の間だけ有効な状態として扱う
  }
  cache = { raw, state };
  listeners.forEach((listener) => listener());
}

export type MixingResultInput = {
  /** 図鑑の色のお題なら、その色の id。ランダムのお題なら null(最高の記録は残さない) */
  targetId: string | null;
  entry: BookEntry;
  /** そのお題の1回目の結果か */
  first: boolean;
};

/** 結果を記録する。最高の一致度・色見本帳・平均を更新する。 */
export function recordMixingResult({ targetId, entry, first }: MixingResultInput) {
  const s = getSnapshot();
  const best =
    targetId !== null && (s.best[targetId] ?? -1) < entry.score ? { ...s.best, [targetId]: entry.score } : s.best;
  const book = [entry, ...s.book.filter((b) => b.t !== entry.t)].slice(0, BOOK_LIMIT);
  write({
    best,
    book,
    first: first ? { sum: s.first.sum + entry.score, count: s.first.count + 1 } : s.first,
    sound: s.sound,
  });
}

export function removeBookEntry(t: number) {
  const s = getSnapshot();
  write({ ...s, book: s.book.filter((b) => b.t !== t) });
}

export function setMixingSound(sound: boolean) {
  write({ ...getSnapshot(), sound });
}

/** 記録を全部消す(音の設定は残す)。 */
export function clearMixingRecords() {
  write({ ...EMPTY, sound: getSnapshot().sound });
}

/** 記録を購読するフック。サーバー描画時と最初の描画は空で、保存値は描画後に反映される。 */
export function useMixingState(): MixingState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
