"use client";

import { useSyncExternalStore } from "react";

/** 混色ゲームの記録。お題ごとの最高の一致度を、端末(ブラウザ)に保存する。 */
export const MIXING_STORAGE_KEY = "ce:mixing:v1";
const MIXING_VERSION = 1;

/** お題の色図鑑 id → これまでの最高の一致度(%)。 */
export type MixingBest = Readonly<Record<string, number>>;

const EMPTY: MixingBest = Object.freeze({});
const listeners = new Set<() => void>();
let cache: { raw: string | null; best: MixingBest } = {
  raw: null,
  best: EMPTY,
};

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(MIXING_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** 保存値から、0〜100 の数値だけを取り出す。壊れた値や関係ないキーは捨てる。 */
function sanitize(value: unknown): MixingBest {
  if (typeof value !== "object" || value === null) return EMPTY;
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(value)) {
    if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100)
      out[id] = v;
  }
  return out;
}

function getSnapshot(): MixingBest {
  const raw = readRaw();
  if (raw === cache.raw) return cache.best;
  let best = EMPTY;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { version?: number; best?: unknown };
      if (parsed.version === MIXING_VERSION) best = sanitize(parsed.best);
    } catch {
      // 壊れた保存値は無視して空から始める
    }
  }
  cache = { raw, best };
  return best;
}

function getServerSnapshot(): MixingBest {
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

function write(best: MixingBest) {
  const raw = JSON.stringify({ version: MIXING_VERSION, best });
  try {
    window.localStorage.setItem(MIXING_STORAGE_KEY, raw);
  } catch {
    // 保存できない環境(プライベートモード等)では、この画面の間だけ有効な状態として扱う
  }
  cache = { raw, best };
  listeners.forEach((listener) => listener());
}

/** お題の結果を記録する。これまでより高いときだけ、最高の一致度を更新する。 */
export function recordMixingResult(targetId: string, score: number) {
  const current = getSnapshot();
  if ((current[targetId] ?? -1) >= score) return;
  write({ ...current, [targetId]: score });
}

export function clearMixingRecords() {
  write(EMPTY);
}

/** 記録を購読するフック。サーバー描画時と最初の描画は空で、保存値は描画後に反映される。 */
export function useMixingBest(): MixingBest {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
