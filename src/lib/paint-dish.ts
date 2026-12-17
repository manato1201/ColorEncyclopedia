/**
 * 混色ゲームの「皿」。皿の上の絵具を、マス目ごとの絵具の量(9色分)で持つ。
 *
 * - 絵具を足すと、落ちた場所にこんもりした山(量の分布)ができる。
 * - ナイフでなぞると、絵具がナイフの動きに引かれて動き、まわりと混ざる。量は増えも減りもしない
 *   (なぞるたびに、絵具ごとの合計を元の量に戻して、ずれをなくしている)。
 * - 1マスの色は、そのマスにある絵具の量から paint-mix の混色で決める。だから、混ぜる前は絵具の色が
 *   まだらに見え、混ざるほど、配合どおりの色(mixDrops の色)に近づく。
 *
 * ここは計算だけで、画面には触らない(描画は paint-dish-view.ts)。
 */

import { PAINTS } from "./paint-mix.ts";

/** 皿のマス目。横 × 縦。 */
export const GW = 160;
export const GH = 120;
export const NP = PAINTS.length;
const CELLS = GW * GH;

/** 絵具1滴の山の半径(マス)と、ナイフの半径(マス)。 */
export const DROP_R = 15;
export const BRUSH_R = 20;

/** 皿(楕円)の中心と半径(マス)。絵具は楕円の外へ出ない。 */
export const PLATE_CX = GW / 2;
export const PLATE_CY = GH / 2;
export const PLATE_RX = GW * 0.455;
export const PLATE_RY = GH * 0.445;

/** 絵具が落ちてから山になりきるまでの秒数と、落ちるまでの秒数。 */
const GROW_SECONDS = 0.22;
export const FALL_SECONDS = 0.26;

/** 1滴の山のマスごとの重み(中心が 1)。合計は W0。 */
function dropWeight(d2: number): number {
  if (d2 >= DROP_R * DROP_R) return 0;
  const k = 1 - d2 / (DROP_R * DROP_R);
  return k * k;
}

export const W0: number = (() => {
  let s = 0;
  for (let y = -DROP_R; y <= DROP_R; y++)
    for (let x = -DROP_R; x <= DROP_R; x++) s += dropWeight(x * x + y * y);
  return s;
})();

export type Spot = { x: number; y: number };

type Growing = { p: number; x: number; y: number; delay: number; done: number };

export type DishSnapshot = {
  a: Float32Array;
  mass: number[];
  counts: number[];
};

export class Dish {
  /** マス × 絵具 の量。a[(y * GW + x) * NP + p] */
  readonly a = new Float32Array(CELLS * NP);
  private readonly prev = new Float32Array(CELLS * NP);
  /** 皿の中なら 1 */
  readonly mask = new Uint8Array(CELLS);
  /** 絵具ごとの、マスの量の合計がこの値になるべき、という目標(落ち終えた分)。 */
  readonly mass: number[] = new Array(NP).fill(0);
  /** 足した絵具の滴数(落ちている途中の分も含む)。半分すてると 0.5 倍になる。 */
  counts: number[] = new Array(NP).fill(0);
  readonly growing: Growing[] = [];
  private spots: Spot[] = [];
  private seed = 12345;

  constructor() {
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++)
        this.mask[y * GW + x] = Dish.inPlate(x, y) ? 1 : 0;
    }
  }

  static inPlate(x: number, y: number): boolean {
    const dx = (x + 0.5 - PLATE_CX) / PLATE_RX;
    const dy = (y + 0.5 - PLATE_CY) / PLATE_RY;
    return dx * dx + dy * dy <= 0.97;
  }

  /** 決まった並びの乱数(同じ手順なら、同じ場所に落ちる)。 */
  private rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  get totalCount(): number {
    return this.counts.reduce((s, n) => s + n, 0);
  }

  get isEmpty(): boolean {
    return this.totalCount <= 0;
  }

  clear() {
    this.a.fill(0);
    this.mass.fill(0);
    this.counts = new Array(NP).fill(0);
    this.growing.length = 0;
    this.spots = [];
  }

  snapshot(): DishSnapshot {
    this.settleGrowing();
    return {
      a: this.a.slice(),
      mass: [...this.mass],
      counts: [...this.counts],
    };
  }

  restore(s: DishSnapshot) {
    this.a.set(s.a);
    for (let p = 0; p < NP; p++) this.mass[p] = s.mass[p];
    this.counts = [...s.counts];
    this.growing.length = 0;
  }

  /** 落ちている途中の絵具を、すぐ落ち終えたことにする(取り消しや半分すてるの前に使う)。 */
  settleGrowing() {
    for (const g of this.growing) this.deposit(g.p, g.x, g.y, 1 - g.done);
    this.growing.length = 0;
  }

  /** 絵具を1滴足す。落ちる場所を決めて返す(落ちる動きを描くため)。 */
  addDrop(p: number): Spot {
    const spot = this.pickSpot();
    this.spots.push(spot);
    this.counts[p] += 1;
    this.growing.push({
      p,
      x: spot.x,
      y: spot.y,
      delay: FALL_SECONDS,
      done: 0,
    });
    return spot;
  }

  /** 皿の真ん中あたりで、いまある山から少し離れた場所を選ぶ。 */
  private pickSpot(): Spot {
    const rx = PLATE_RX - DROP_R * 0.9;
    const ry = PLATE_RY - DROP_R * 0.9;
    let best: Spot = { x: PLATE_CX, y: PLATE_CY };
    let bestD = -1;
    for (let i = 0; i < 14; i++) {
      const ang = this.rand() * Math.PI * 2;
      const rad = Math.sqrt(this.rand()) * 0.62;
      const s = {
        x: PLATE_CX + Math.cos(ang) * rx * rad,
        y: PLATE_CY + Math.sin(ang) * ry * rad,
      };
      let d = Infinity;
      for (const o of this.spots)
        d = Math.min(d, Math.hypot(s.x - o.x, s.y - o.y));
      if (d > bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  /** 時間を進める。落ちた絵具が山になっていく。 */
  step(dt: number) {
    for (let i = this.growing.length - 1; i >= 0; i--) {
      const g = this.growing[i];
      if (g.delay > 0) {
        g.delay -= dt;
        if (g.delay > 0) continue;
        dt = Math.max(0, -g.delay);
        g.delay = 0;
      }
      const delta = Math.min(1 - g.done, dt / GROW_SECONDS);
      if (delta > 0) this.deposit(g.p, g.x, g.y, delta);
      g.done += delta;
      if (g.done >= 0.9999) this.growing.splice(i, 1);
    }
  }

  private deposit(p: number, cx: number, cy: number, fraction: number) {
    if (fraction <= 0) return;
    const x0 = Math.max(0, Math.floor(cx - DROP_R));
    const x1 = Math.min(GW - 1, Math.ceil(cx + DROP_R));
    const y0 = Math.max(0, Math.floor(cy - DROP_R));
    const y1 = Math.min(GH - 1, Math.ceil(cy + DROP_R));
    let added = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const idx = y * GW + x;
        if (!this.mask[idx]) continue;
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const w = dropWeight(dx * dx + dy * dy) * fraction;
        if (w <= 0) continue;
        this.a[idx * NP + p] += w;
        added += w;
      }
    }
    this.mass[p] += added;
  }

  /** ナイフを (x0,y0) から (x1,y1) まで動かす(マス座標)。絵具がナイフに引かれて動き、まわりと混ざる。 */
  stir(x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 0.02) return;
    const R = BRUSH_R;
    const a = this.a;
    const prev = this.prev;
    prev.set(a);
    const minX = Math.max(1, Math.floor(Math.min(x0, x1) - R - 1));
    const maxX = Math.min(GW - 2, Math.ceil(Math.max(x0, x1) + R + 1));
    const minY = Math.max(1, Math.floor(Math.min(y0, y1) - R - 1));
    const maxY = Math.min(GH - 2, Math.ceil(Math.max(y0, y1) + R + 1));
    const len2 = len * len;
    const R2 = R * R;

    // 1) 引く: ナイフの動きの分だけ手前(動く向きの反対側)にある絵具を、いまの場所へ持ってくる
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * GW + x;
        if (!this.mask[idx]) continue;
        const px = x + 0.5;
        const py = y + 0.5;
        const t = Math.min(
          1,
          Math.max(0, ((px - x0) * dx + (py - y0) * dy) / len2),
        );
        const ex = px - (x0 + t * dx);
        const ey = py - (y0 + t * dy);
        const d2 = ex * ex + ey * ey;
        if (d2 >= R2) continue;
        const k = 1 - d2 / R2;
        const m = Math.min(1, k * k * 0.95 + k * 0.05);
        const sx = px - dx;
        const sy = py - dy;
        // 手前の場所の量を、4マスから補間して取る
        const fx = sx - 0.5;
        const fy = sy - 0.5;
        const ix = Math.floor(fx);
        const iy = Math.floor(fy);
        const wx = fx - ix;
        const wy = fy - iy;
        const i00 =
          (clampInt(iy, 0, GH - 1) * GW + clampInt(ix, 0, GW - 1)) * NP;
        const i10 =
          (clampInt(iy, 0, GH - 1) * GW + clampInt(ix + 1, 0, GW - 1)) * NP;
        const i01 =
          (clampInt(iy + 1, 0, GH - 1) * GW + clampInt(ix, 0, GW - 1)) * NP;
        const i11 =
          (clampInt(iy + 1, 0, GH - 1) * GW + clampInt(ix + 1, 0, GW - 1)) * NP;
        const o = idx * NP;
        for (let p = 0; p < NP; p++) {
          const v =
            prev[i00 + p] * (1 - wx) * (1 - wy) +
            prev[i10 + p] * wx * (1 - wy) +
            prev[i01 + p] * (1 - wx) * wy +
            prev[i11 + p] * wx * wy;
          a[o + p] = prev[o + p] * (1 - m) + v * m;
        }
      }
    }

    // 2) 混ぜる: ナイフの先のまわりの平均へ、少しずつ寄せる
    const mean = new Float64Array(NP);
    let wsum = 0;
    const bx0 = Math.max(1, Math.floor(x1 - R));
    const bx1 = Math.min(GW - 2, Math.ceil(x1 + R));
    const by0 = Math.max(1, Math.floor(y1 - R));
    const by1 = Math.min(GH - 2, Math.ceil(y1 + R));
    for (let y = by0; y <= by1; y++) {
      for (let x = bx0; x <= bx1; x++) {
        const idx = y * GW + x;
        if (!this.mask[idx]) continue;
        const ex = x + 0.5 - x1;
        const ey = y + 0.5 - y1;
        const d2 = ex * ex + ey * ey;
        if (d2 >= R2) continue;
        const w = 1 - d2 / R2;
        wsum += w;
        for (let p = 0; p < NP; p++) mean[p] += a[idx * NP + p] * w;
      }
    }
    if (wsum > 0) {
      const pace = Math.min(1, 0.35 + len / 4) * 0.6;
      for (let y = by0; y <= by1; y++) {
        for (let x = bx0; x <= bx1; x++) {
          const idx = y * GW + x;
          if (!this.mask[idx]) continue;
          const ex = x + 0.5 - x1;
          const ey = y + 0.5 - y1;
          const d2 = ex * ex + ey * ey;
          if (d2 >= R2) continue;
          const b = (1 - d2 / R2) * pace;
          for (let p = 0; p < NP; p++) {
            a[idx * NP + p] = a[idx * NP + p] * (1 - b) + (mean[p] / wsum) * b;
          }
        }
      }
    }
    this.renormalize();
  }

  /** 絵具ごとの合計を、目標(mass)に戻す。ナイフの計算で出る、わずかなずれを消す。 */
  private renormalize() {
    const sums = new Float64Array(NP);
    const a = this.a;
    for (let i = 0; i < CELLS; i++) {
      const o = i * NP;
      for (let p = 0; p < NP; p++) sums[p] += a[o + p];
    }
    const scale = new Float64Array(NP).fill(1);
    let need = false;
    for (let p = 0; p < NP; p++) {
      if (sums[p] > 1e-9 && this.mass[p] > 0) {
        scale[p] = this.mass[p] / sums[p];
        if (Math.abs(scale[p] - 1) > 1e-4) need = true;
      }
    }
    if (!need) return;
    for (let i = 0; i < CELLS; i++) {
      const o = i * NP;
      for (let p = 0; p < NP; p++) a[o + p] *= scale[p];
    }
  }

  /** マスごとの絵具の量の合計(厚み)。 */
  thickness(idx: number): number {
    const o = idx * NP;
    let t = 0;
    for (let p = 0; p < NP; p++) t += this.a[o + p];
    return t;
  }

  /**
   * どれだけ混ざったか(0〜1)。マスごとの絵具の割合が、皿全体の割合からどれだけ離れているかを、厚みで重みを付けて平均し、
   * 「絵具が一滴ずつ混ざらずに残っているとき」の値で割って、1 から引く。1色しか使っていなければ、混ぜるものがないので 1。
   */
  uniformity(): number {
    let massTotal = 0;
    for (let p = 0; p < NP; p++) massTotal += this.mass[p];
    if (massTotal <= 0) return 1;
    const g = this.mass.map((m) => m / massTotal);
    let unmixed = 1;
    for (let p = 0; p < NP; p++) unmixed -= g[p] * g[p];
    if (unmixed < 0.02) return 1;
    let dev = 0;
    let weight = 0;
    const a = this.a;
    for (let i = 0; i < CELLS; i++) {
      const o = i * NP;
      let t = 0;
      for (let p = 0; p < NP; p++) t += a[o + p];
      if (t < 0.02) continue;
      let tv = 0;
      for (let p = 0; p < NP; p++) tv += Math.abs(a[o + p] / t - g[p]);
      dev += (tv / 2) * t;
      weight += t;
    }
    if (weight <= 0) return 1;
    return Math.min(1, Math.max(0, 1 - dev / weight / unmixed));
  }

  /** 全体を、どのマスも配合どおりの割合へ近づける(厚みはそのまま)。f は 0〜1 の寄せる割合。 */
  relax(f: number) {
    let massTotal = 0;
    for (let p = 0; p < NP; p++) massTotal += this.mass[p];
    if (massTotal <= 0) return;
    const a = this.a;
    for (let i = 0; i < CELLS; i++) {
      const o = i * NP;
      let t = 0;
      for (let p = 0; p < NP; p++) t += a[o + p];
      if (t <= 0) continue;
      for (let p = 0; p < NP; p++)
        a[o + p] = a[o + p] * (1 - f) + ((t * this.mass[p]) / massTotal) * f;
    }
  }

  /** 絵具がある場所の重心と、広がり(マス)。自動で混ぜるナイフの通り道に使う。 */
  centroid(): { x: number; y: number; r: number } {
    let sx = 0;
    let sy = 0;
    let w = 0;
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const t = this.thickness(y * GW + x);
        if (t < 0.02) continue;
        sx += x * t;
        sy += y * t;
        w += t;
      }
    }
    if (w <= 0) return { x: PLATE_CX, y: PLATE_CY, r: 10 };
    const cx = sx / w;
    const cy = sy / w;
    let v = 0;
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const t = this.thickness(y * GW + x);
        if (t < 0.02) continue;
        v += t * ((x - cx) ** 2 + (y - cy) ** 2);
      }
    }
    return { x: cx, y: cy, r: Math.sqrt(v / w) };
  }

  /** 半分すてる の切れ目(マス)。絵具の量が左右で半分ずつになる縦の線の x。落ちている途中の分は含まない。 */
  halveCutPreview(): number {
    const col = new Float64Array(GW);
    let total = 0;
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const t = this.thickness(y * GW + x);
        col[x] += t;
        total += t;
      }
    }
    let acc = 0;
    for (let x = 0; x < GW; x++) {
      acc += col[x];
      if (acc >= total / 2) return x + 1;
    }
    return Math.floor(GW / 2);
  }

  /**
   * 半分すてる: 絵具の量が半分になる縦の線を引き、右側を取り除く。滴数は 0.5 倍。
   * 戻り値は線の x(マス)。右側の絵具は全部なくなる(取り除いた分の絵のアニメーションは view が作る)。
   */
  halve(): number {
    this.settleGrowing();
    const cut = this.halveCutPreview();
    for (let y = 0; y < GH; y++) {
      for (let x = cut; x < GW; x++) {
        const o = (y * GW + x) * NP;
        for (let p = 0; p < NP; p++) this.a[o + p] = 0;
      }
    }
    for (let p = 0; p < NP; p++) {
      this.mass[p] *= 0.5;
      this.counts[p] *= 0.5;
    }
    this.renormalize();
    this.spots = this.spots.filter((s) => s.x < cut);
    return cut;
  }
}

function clampInt(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
