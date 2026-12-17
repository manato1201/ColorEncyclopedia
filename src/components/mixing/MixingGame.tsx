"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import styles from "./MixingGame.module.css";
import { MixingBook } from "./MixingBook";
import { ActionButton } from "@/components/hud/ActionLink";
import { IconCheck, IconRefresh } from "@/components/icons/Icons";
import { Dish, GH, GW, type DishSnapshot } from "@/lib/paint-dish";
import { DishView } from "@/lib/paint-dish-view";
import { MAX_DROPS, PAINTS, mixDropsHex } from "@/lib/paint-mix";
import {
  HUE_GROUPS,
  hueGroupOf,
  labelFor,
  makeRandomRecipe,
  scoreRound,
  starsOf,
  type HueGroupId,
  type NamedColor,
  type Round,
  type Score,
} from "@/lib/mixing-round";
import { recordMixingResult, setMixingSound, useMixingState } from "@/lib/mixing-store";
import { chimeSound, perfectSound, plopSound, setMixSoundMuted, stirSound, tickSound, whooshSound } from "@/lib/mix-sound";

export type MixingTargetView = { id: string; name: string; hex: string; recipe: number[] };
export type NamedColorView = NamedColor;

type Props = {
  /** 図鑑の色のお題(絵具で近づけられる色) */
  targets: MixingTargetView[];
  /** 名前を付ける相手(色図鑑の、色の値を持つ全エントリ) */
  named: NamedColorView[];
  /** 最初に出すお題の色図鑑 id(?color= で指定)。なければランダム */
  initialId?: string | null;
};

type Mode = "named" | "random";

/** 「混ざった」とみなす、混ざり具合(0〜1)。 */
const MIXED_AT = 0.97;
const HISTORY_LIMIT = 8;
const RECENT_LIMIT = 6;

const noopSubscribe = () => () => {};

function describe(counts: readonly number[]): string {
  return PAINTS.flatMap((p, i) => (counts[i] > 0.001 ? [`${p.name} ×${trimNumber(counts[i])}`] : [])).join("・");
}

function trimNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

type Auto = {
  t: number;
  phase: "stir" | "relax";
  cx: number;
  cy: number;
  r: number;
  angle: number;
  lastX: number;
  lastY: number;
  after: (() => void) | null;
};

export function MixingGame({ targets, named, initialId = null }: Props) {
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const store = useMixingState();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dishRef = useRef<Dish | null>(null);
  const viewRef = useRef<DishView | null>(null);
  const historyRef = useRef<DishSnapshot[]>([]);
  const autoRef = useRef<Auto | null>(null);
  const pointerRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const recentRef = useRef<string[]>([]);
  const attemptsRef = useRef(0);
  const roundRef = useRef<Round | null>(null);
  const phaseRef = useRef<"mix" | "result">("mix");

  const [mode, setMode] = useState<Mode>(initialId ? "named" : "random");
  const [hue, setHue] = useState<HueGroupId>("all");
  const [round, setRound] = useState<Round>(() => pickRound(initialId ? "named" : "random", "all", targets, named, [], initialId));
  const [counts, setCounts] = useState<number[]>(() => PAINTS.map(() => 0));
  const [mixed, setMixed] = useState(1);
  const [mixing, setMixing] = useState(false);
  const [phase, setPhase] = useState<"mix" | "result">("mix");
  const [result, setResult] = useState<{ mine: string; score: Score; label: string; linkId: string; first: boolean } | null>(null);
  const [shownPct, setShownPct] = useState(0);
  const [showRecipe, setShowRecipe] = useState(false);
  const [hintN, setHintN] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    roundRef.current = round;
  }, [round]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    setMixSoundMuted(!store.sound);
  }, [store.sound]);

  const total = counts.reduce((s, n) => s + n, 0);
  const full = total >= MAX_DROPS - 0.001;
  const hintOrder = useMemo(
    () =>
      round.recipe
        .map((n, i) => ({ n, i }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .map((x) => x.i),
    [round],
  );
  const hinted = useMemo(() => new Set(hintOrder.slice(0, hintN)), [hintOrder, hintN]);

  const say = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((t) => (t === message ? "" : t)), 2400);
  }, []);

  // ---- 皿の準備と描画ループ ----
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!mounted || !canvas) return;
    const dish = new Dish();
    const view = new DishView(dish);
    dishRef.current = dish;
    viewRef.current = view;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(2, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(2, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    let last = performance.now();
    let sinceMeasure = 0;
    let lastMixed = -1;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      dish.step(dt);
      view.update(dt);
      const auto = autoRef.current;
      if (auto) stepAuto(auto, dish, view, dt);
      view.draw(ctx, canvas.width, canvas.height);
      sinceMeasure += dt;
      if (sinceMeasure > 0.12) {
        sinceMeasure = 0;
        const u = dish.isEmpty ? 1 : dish.uniformity();
        const shown = Math.min(1, u / MIXED_AT);
        if (Math.abs(shown - lastMixed) > 0.01) {
          lastMixed = shown;
          setMixed(shown);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    function stepAuto(a: Auto, d: Dish, v: DishView, dt: number) {
      a.t += dt;
      if (a.phase === "stir") {
        a.angle += dt * 9.5;
        const rad = a.r * (0.55 + 0.55 * Math.abs(Math.sin(a.t * 2.1)));
        const nx = clamp(a.cx + Math.cos(a.angle) * rad, 4, GW - 4);
        const ny = clamp(a.cy + Math.sin(a.angle) * rad * 0.8, 4, GH - 4);
        const steps = Math.max(1, Math.ceil(Math.hypot(nx - a.lastX, ny - a.lastY) / 4));
        for (let s = 1; s <= steps; s++) {
          d.stir(
            a.lastX + ((nx - a.lastX) * (s - 1)) / steps,
            a.lastY + ((ny - a.lastY) * (s - 1)) / steps,
            a.lastX + ((nx - a.lastX) * s) / steps,
            a.lastY + ((ny - a.lastY) * s) / steps,
          );
        }
        stirSound(Math.hypot(nx - a.lastX, ny - a.lastY));
        a.lastX = nx;
        a.lastY = ny;
        v.knife = { x: nx, y: ny, visible: true, down: true };
        if (a.t > 1.1 && d.uniformity() >= 0.9) a.phase = "relax";
        else if (a.t > 2.6) a.phase = "relax";
      } else {
        v.knife = { ...v.knife, visible: false };
        d.relax(0.22);
        if (a.t > 3.4 || d.uniformity() > 0.995) {
          autoRef.current = null;
          setMixing(false);
          a.after?.();
        }
      }
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dishRef.current = null;
      viewRef.current = null;
    };
  }, [mounted]);

  // ---- 1 回分の準備(お題が変わったら皿を空にする) ----
  const resetDish = useCallback(() => {
    dishRef.current?.clear();
    historyRef.current = [];
    autoRef.current = null;
    setCounts(PAINTS.map(() => 0));
    setMixing(false);
    setCanUndo(false);
    setMixed(1);
  }, []);

  const startRound = useCallback(
    (nextMode: Mode, nextHue: HueGroupId, id: string | null = null) => {
      const r = pickRound(nextMode, nextHue, targets, named, recentRef.current, id);
      recentRef.current = [r.hex, ...recentRef.current].slice(0, RECENT_LIMIT);
      attemptsRef.current = 0;
      resetDish();
      setRound(r);
      setPhase("mix");
      setResult(null);
      setShowRecipe(false);
      setHintN(0);
    },
    [targets, named, resetDish],
  );

  // ---- 操作 ----
  const syncCounts = useCallback(() => {
    const d = dishRef.current;
    if (d) setCounts([...d.counts]);
  }, []);

  const pushHistory = useCallback(() => {
    const d = dishRef.current;
    if (!d) return;
    historyRef.current.push(d.snapshot());
    if (historyRef.current.length > HISTORY_LIMIT) historyRef.current.shift();
    setCanUndo(true);
  }, []);

  const busy = mixing || phase === "result";

  const addPaint = useCallback(
    (i: number) => {
      const d = dishRef.current;
      if (!d || phaseRef.current !== "mix" || autoRef.current) return;
      if (d.totalCount >= MAX_DROPS - 0.001) return;
      pushHistory();
      d.addDrop(i);
      plopSound(i);
      syncCounts();
    },
    [pushHistory, syncCounts],
  );

  const undo = useCallback(() => {
    const d = dishRef.current;
    const snap = historyRef.current.pop();
    if (!d || !snap || phaseRef.current !== "mix" || autoRef.current) return;
    d.restore(snap);
    tickSound();
    setCanUndo(historyRef.current.length > 0);
    syncCounts();
  }, [syncCounts]);

  const wash = useCallback(() => {
    const d = dishRef.current;
    if (!d || d.isEmpty || phaseRef.current !== "mix" || autoRef.current) return;
    pushHistory();
    d.clear();
    whooshSound();
    syncCounts();
  }, [pushHistory, syncCounts]);

  const beginAuto = useCallback((after: (() => void) | null) => {
    const d = dishRef.current;
    if (!d || d.isEmpty || autoRef.current) return;
    d.settleGrowing();
    const c = d.centroid();
    autoRef.current = {
      t: 0,
      phase: "stir",
      cx: c.x,
      cy: c.y,
      r: Math.min(30, Math.max(10, c.r * 1.25)),
      angle: 0,
      lastX: c.x + c.r * 0.6,
      lastY: c.y,
      after,
    };
    setMixing(true);
  }, []);

  const doHalve = useCallback(() => {
    const d = dishRef.current;
    const v = viewRef.current;
    if (!d || !v) return;
    pushHistory();
    v.captureChunk(Math.max(0, Math.min(GW - 1, d.halveCutPreview())));
    d.halve();
    whooshSound();
    syncCounts();
  }, [pushHistory, syncCounts]);

  const halve = useCallback(() => {
    const d = dishRef.current;
    if (!d || d.isEmpty || phaseRef.current !== "mix" || autoRef.current) return;
    if (d.uniformity() >= MIXED_AT - 0.03) doHalve();
    else beginAuto(doHalve); // 混ざっていないと、半分に切ると中身が偏る。先に混ぜる
  }, [beginAuto, doHalve]);

  const mixNow = useCallback(() => {
    if (phaseRef.current !== "mix") return;
    beginAuto(null);
  }, [beginAuto]);

  const finalize = useCallback(() => {
    const d = dishRef.current;
    const r = roundRef.current;
    if (!d || !r) return;
    const mine = mixDropsHex(d.counts);
    if (!mine) return;
    const score = scoreRound(mine, r.hex);
    const lab = labelFor(mine, named);
    attemptsRef.current += 1;
    const first = attemptsRef.current === 1;
    setResult({ mine, score, label: lab.text, linkId: lab.linkId, first });
    setPhase("result");
    setShowRecipe(false);
    recordMixingResult({
      targetId: r.id,
      first,
      entry: { t: Date.now(), mine, target: r.hex, score: score.pct, name: lab.text, targetName: r.name },
    });
    if (score.exact) perfectSound();
    else chimeSound(starsOf(score.pct));
  }, [named]);

  const finish = useCallback(() => {
    const d = dishRef.current;
    if (!d || d.isEmpty || phaseRef.current !== "mix" || autoRef.current) return;
    if (d.uniformity() >= MIXED_AT - 0.03) finalize();
    else beginAuto(finalize);
  }, [beginAuto, finalize]);

  const retry = useCallback(() => {
    resetDish();
    setPhase("mix");
    setResult(null);
    setShowRecipe(false);
    whooshSound();
  }, [resetDish]);

  const hint = useCallback(() => {
    if (phaseRef.current !== "mix") return;
    setHintN((n) => Math.min(hintOrder.length, n + 1));
    tickSound();
  }, [hintOrder.length]);

  // 結果の一致度を 0 から数え上げる
  useEffect(() => {
    if (!result) return;
    const target = result.score.pct;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      setShownPct(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [result]);

  // ---- ナイフ(ポインター) ----
  const toCell = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * GW, y: ((e.clientY - rect.top) / rect.height) * GH };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current;
    if (!view) return;
    const p = toCell(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = { id: e.pointerId, x: p.x, y: p.y };
    view.knife = { x: p.x, y: p.y, visible: true, down: true };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const view = viewRef.current;
    const dish = dishRef.current;
    if (!view || !dish) return;
    const p = toCell(e);
    const ptr = pointerRef.current;
    view.knife = { x: p.x, y: p.y, visible: true, down: !!ptr };
    if (!ptr || ptr.id !== e.pointerId || phaseRef.current !== "mix" || autoRef.current) return;
    const dx = p.x - ptr.x;
    const dy = p.y - ptr.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.3) return;
    const steps = Math.ceil(dist / 5);
    for (let s = 1; s <= steps; s++) {
      dish.stir(ptr.x + (dx * (s - 1)) / steps, ptr.y + (dy * (s - 1)) / steps, ptr.x + (dx * s) / steps, ptr.y + (dy * s) / steps);
    }
    stirSound(dist);
    ptr.x = p.x;
    ptr.y = p.y;
  };

  const endPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (pointerRef.current?.id === e.pointerId) pointerRef.current = null;
    const view = viewRef.current;
    if (view) view.knife = { ...view.knife, down: false, visible: e.pointerType === "mouse" && e.type !== "pointerleave" };
  };

  // キーボード: 1〜9 で絵具を足す、Z で戻す
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[1-9]$/.test(e.key)) {
      addPaint(Number(e.key) - 1);
      e.preventDefault();
    } else if (e.key === "z" || e.key === "Z") {
      undo();
      e.preventDefault();
    }
  };

  const copyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      say(`${hex} をコピーしました`);
    } catch {
      say(`${hex}(コピーできませんでした)`);
    }
  };

  if (!mounted) {
    return (
      <p className={styles.loading} role="status">
        お題を用意しています…
      </p>
    );
  }

  const best = round.id ? store.best[round.id] : undefined;
  const avg = store.first.count > 0 ? store.first.sum / store.first.count : null;
  const mixPct = Math.round(mixed * 100);
  const stars = result ? starsOf(result.score.pct) : 0;
  const recipeHex = mixDropsHex(round.recipe);

  return (
    <div className={styles.game} onKeyDown={onKeyDown}>
      <div className={styles.bar}>
        <div className={styles.modes} role="group" aria-label="お題の種類">
          {(
            [
              ["random", "ランダム"],
              ["named", "図鑑の色"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={`${styles.chip} ${mode === m ? styles.chipOn : ""}`}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                startRound(m, hue);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <label className={styles.hue}>
          <span>色みで絞る</span>
          <select
            value={hue}
            onChange={(e) => {
              const h = e.target.value as HueGroupId;
              setHue(h);
              startRound(mode, h);
            }}
          >
            {HUE_GROUPS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={styles.soundBtn}
          aria-pressed={store.sound}
          aria-label={store.sound ? "音を消す" : "音を出す"}
          onClick={() => setMixingSound(!store.sound)}
        >
          {store.sound ? "音 ON" : "音 OFF"}
        </button>
      </div>

      <section className={styles.target} aria-label="お題">
        <div className={styles.targetSwatch} style={{ backgroundColor: round.hex }} />
        <div className={styles.targetText}>
          <span className={styles.label}>この色を作ろう</span>
          <span className={styles.targetName}>{round.name}</span>
          <button type="button" className={styles.hexBtn} onClick={() => copyHex(round.hex)} aria-label={`${round.hex}をコピー`}>
            {round.hex}
          </button>
          <span className={styles.meta}>
            {round.id ? "図鑑の色" : "ランダム"}
            {best !== undefined ? ` ・ ベスト ${best}%` : ""}
            {round.linkId ? (
              <>
                {" ・ "}
                <Link href={`/colors/${round.linkId}`} className={styles.link}>
                  図鑑で見る
                </Link>
              </>
            ) : null}
          </span>
        </div>
      </section>

      <div className={styles.dishWrap}>
        <canvas
          ref={canvasRef}
          className={styles.dish}
          role="img"
          aria-label={`絵具の皿。いまの絵具: ${total > 0 ? describe(counts) : "なし"}。ドラッグするとナイフで混ぜられます`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
          onPointerLeave={endPointer}
        />
        <p className={styles.dishHint} aria-hidden="true">
          {total === 0 ? "下の絵具を押して、皿に落とそう" : phase === "mix" ? "皿をなぞって、ぐるぐる混ぜよう" : ""}
        </p>
      </div>

      <div className={styles.paints} role="group" aria-label="絵具(押すと1滴足す。キーボードは 1〜9)">
        {PAINTS.map((paint, i) => (
          <button
            key={paint.id}
            type="button"
            className={`${styles.paint} ${hinted.has(i) ? styles.paintHint : ""}`}
            onClick={() => addPaint(i)}
            disabled={busy || full}
            aria-label={`${paint.name}を1滴足す(いま${trimNumber(counts[i])}滴)${hinted.has(i) ? "。ヒント: この色を使います" : ""}`}
          >
            <span className={styles.paintBlob} style={{ backgroundColor: paint.hex }}>
              {counts[i] > 0.001 && <span className={styles.paintCount}>×{trimNumber(counts[i])}</span>}
            </span>
            <span className={styles.paintName}>
              {paint.name}
              <span className={styles.paintKey}>{i + 1}</span>
            </span>
          </button>
        ))}
      </div>

      <div className={styles.gauges}>
        <span className={styles.num}>
          {trimNumber(total)} / {MAX_DROPS} 滴
        </span>
        <span className={styles.mixGauge} role="progressbar" aria-label="混ざり具合" aria-valuemin={0} aria-valuemax={100} aria-valuenow={mixPct}>
          <span className={styles.mixFill} style={{ width: `${mixPct}%` }} />
        </span>
        <span className={styles.mixText}>{total === 0 ? "—" : mixPct >= 100 ? "混ざった" : `混ざり具合 ${mixPct}%`}</span>
      </div>

      {phase === "mix" ? (
        <div className={styles.actions}>
          <ActionButton onClick={undo} disabled={busy || !canUndo}>
            戻す
          </ActionButton>
          <ActionButton onClick={wash} disabled={busy || total === 0} icon={<IconRefresh />}>
            洗う
          </ActionButton>
          <ActionButton onClick={halve} disabled={busy || total === 0}>
            ½ 半分すてる
          </ActionButton>
          <ActionButton onClick={mixNow} disabled={busy || total === 0}>
            自動で混ぜる
          </ActionButton>
          <ActionButton onClick={hint} disabled={busy || hintN >= hintOrder.length}>
            ヒント
          </ActionButton>
          <ActionButton onClick={finish} disabled={busy || total === 0} icon={<IconCheck />}>
            完成
          </ActionButton>
        </div>
      ) : null}

      {hintN > 0 && phase === "mix" ? (
        <p className={styles.note} role="status">
          ヒント: <strong>{hintOrder.slice(0, hintN).map((i) => PAINTS[i].name).join("・")}</strong>
          {hintN >= hintOrder.length ? "(使う絵具はこれで全部です)" : " を使います(多く使う順)"}
        </p>
      ) : null}

      {result ? (
        <section className={styles.result} aria-label="結果" aria-live="polite">
          <div className={styles.duo}>
            <figure className={styles.duoItem}>
              <div className={styles.duoColor} style={{ backgroundColor: round.hex }} />
              <figcaption>
                <span className={styles.label}>お題</span>
                <span className={styles.duoName}>{round.name}</span>
                <button type="button" className={styles.hexBtn} onClick={() => copyHex(round.hex)}>
                  {round.hex}
                </button>
              </figcaption>
            </figure>
            <figure className={styles.duoItem}>
              <div className={styles.duoColor} style={{ backgroundColor: result.mine }} />
              <figcaption>
                <span className={styles.label}>あなたの色</span>
                <span className={styles.duoName}>{result.label}</span>
                <button type="button" className={styles.hexBtn} onClick={() => copyHex(result.mine)}>
                  {result.mine}
                </button>
              </figcaption>
            </figure>
          </div>

          <p className={styles.resultHead}>
            <span className={styles.resultScore}>
              <span className={styles.num}>{shownPct}</span>
              <span className={styles.resultUnit}>%</span>
            </span>
            <span className={styles.stars} aria-label={`星${stars}つ`}>
              {[0, 1, 2].map((s) => (
                <span key={s} className={s < stars ? styles.starOn : styles.starOff} aria-hidden="true">
                  ★
                </span>
              ))}
            </span>
            <span className={`${styles.resultLabel} ${result.score.exact ? styles.resultGood : ""}`}>
              {result.score.exact ? "ぴったり!" : result.score.pct >= 95 ? "ほぼ同じ色" : result.score.pct >= 85 ? "かなり近い" : result.score.pct >= 70 ? "近い" : result.score.pct >= 50 ? "少し違う" : "まだ遠い"}
            </span>
          </p>

          <dl className={styles.facts}>
            <div>
              <dt>色差 ΔE00</dt>
              <dd className={styles.num}>{result.score.de.toFixed(2)}</dd>
            </div>
            <div>
              <dt>使った滴数</dt>
              <dd className={styles.num}>{trimNumber(total)}</dd>
            </div>
            <div>
              <dt>ヒント</dt>
              <dd className={styles.num}>{hintN}回</dd>
            </div>
            <div>
              <dt>あなたの平均</dt>
              <dd className={styles.num}>{avg === null ? "—" : `${avg.toFixed(1)}%`}</dd>
            </div>
          </dl>

          <p className={styles.note}>
            色見本帳に追加しました。作った色:{" "}
            <Link href={`/colors/${result.linkId}`} className={styles.link}>
              {result.label}
            </Link>
            。{result.first ? "" : "(2回目以降は練習なので、平均には入りません)"}
          </p>

          {showRecipe ? (
            <div className={styles.recipe}>
              <div className={styles.recipeSwatch} style={{ backgroundColor: recipeHex ?? undefined }} />
              <p className={styles.note}>
                お手本の配合は <strong>{describe(round.recipe)}</strong>
                {round.id ? `(ΔE00 ${(recipeDe(recipeHex, round.hex)).toFixed(2)} まで近づけられます)` : "(これで、ぴったり同じ色になります)"}。
              </p>
            </div>
          ) : (
            <div className={styles.actions}>
              <ActionButton onClick={() => setShowRecipe(true)}>お手本の配合を見る</ActionButton>
            </div>
          )}

          <div className={styles.actions}>
            <ActionButton onClick={retry} icon={<IconRefresh />}>
              もう一度
            </ActionButton>
            <ActionButton onClick={() => startRound(mode, hue)}>次のお題</ActionButton>
          </div>
        </section>
      ) : null}

      <p className={styles.toast} role="status" aria-live="polite">
        {toast}
      </p>

      <MixingBook
        book={store.book}
        average={avg}
        count={store.first.count}
        onCopy={copyHex}
      />
    </div>
  );
}

// ---- 部品 ----

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function recipeDe(recipeHex: string | null, targetHex: string): number {
  if (!recipeHex) return 0;
  return scoreRound(recipeHex, targetHex).de;
}

/** お題を1つ選ぶ。図鑑の色は絞り込みと直前の色を避けて、ランダムは配合から作る。 */
function pickRound(
  mode: Mode,
  hue: HueGroupId,
  targets: readonly MixingTargetView[],
  named: readonly NamedColor[],
  recent: readonly string[],
  forceId: string | null,
): Round {
  if (mode === "named" && targets.length > 0) {
    const forced = forceId ? targets.find((t) => t.id === forceId) : undefined;
    if (forced) return { id: forced.id, hex: forced.hex, name: forced.name, linkId: forced.id, recipe: forced.recipe };
    const pool = targets.filter((t) => (hue === "all" || hueGroupOf(t.hex) === hue) && !recent.includes(t.hex));
    const list = pool.length > 0 ? pool : targets.filter((t) => hue === "all" || hueGroupOf(t.hex) === hue);
    const from = list.length > 0 ? list : targets;
    const t = from[Math.floor(Math.random() * from.length)];
    return { id: t.id, hex: t.hex, name: t.name, linkId: t.id, recipe: t.recipe };
  }
  const { hex, recipe } = makeRandomRecipe(Math.random, recent, hue);
  const label = labelFor(hex, named);
  return { id: null, hex, name: label.text, linkId: label.linkId, recipe };
}

