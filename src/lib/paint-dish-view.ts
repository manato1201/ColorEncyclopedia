/**
 * 混色ゲームの皿の描画。paint-dish.ts の量の分布を、色のついた艶のある絵具として Canvas 2D に描く。
 * ブラウザの Canvas を使うので、サーバーでは呼ばない(読み込むだけなら安全)。
 *
 * 絵具の絵づくり:
 *   色  … そのマスの絵具の量から paint-mix で混色した色(混ぜる前はまだら、混ざると一色)
 *   形  … 厚みから高さを作り、その傾きで光を当てる(盛り上がった縁に艶が出る)
 *   皿  … 周りの色で見え方が変わらないよう、中立の灰色
 */

import {
  BRUSH_R,
  DROP_R,
  Dish,
  FALL_SECONDS,
  GH,
  GW,
  NP,
  PLATE_CX,
  PLATE_CY,
  PLATE_RX,
  PLATE_RY,
} from "./paint-dish.ts";
import { PAINTS, mixAmountsInto } from "./paint-mix.ts";

type Ring = { x: number; y: number; age: number; hex: string };
type Chunk = { canvas: HTMLCanvasElement; x0: number; y0: number; age: number };

/** ナイフの位置(マス座標)と状態。 */
export type KnifeState = {
  x: number;
  y: number;
  visible: boolean;
  down: boolean;
};

const LIGHT = normalize3(-0.45, -0.6, 0.66);
const HALF_VEC = normalize3(LIGHT[0], LIGHT[1], LIGHT[2] + 1);
const CHUNK_SECONDS = 0.55;

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

function smooth(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export class DishView {
  private readonly layer: HTMLCanvasElement;
  private readonly lctx: CanvasRenderingContext2D;
  private readonly img: ImageData;
  private readonly height = new Float32Array(GW * GH);
  private readonly color = new Float32Array(GW * GH * 3);
  private readonly cover = new Float32Array(GW * GH);
  private rings: Ring[] = [];
  private chunk: Chunk | null = null;
  private readonly landed = new WeakSet<object>();
  knife: KnifeState = { x: GW / 2, y: GH / 2, visible: false, down: false };

  constructor(private readonly dish: Dish) {
    this.layer = document.createElement("canvas");
    this.layer.width = GW;
    this.layer.height = GH;
    const ctx = this.layer.getContext("2d");
    if (!ctx) throw new Error("2D canvas is not available");
    this.lctx = ctx;
    this.img = ctx.createImageData(GW, GH);
  }

  /** 絵具の量から、色と艶のついた画像(GW × GH)を作る。 */
  private renderLayer() {
    const a = this.dish.a;
    const rgb = [0, 0, 0];
    const H = this.height;
    const C = this.color;
    const V = this.cover;
    for (let i = 0; i < GW * GH; i++) {
      const total = mixAmountsInto(a, i * NP, rgb);
      if (total < 0.004) {
        V[i] = 0;
        H[i] = 0;
        continue;
      }
      C[i * 3] = rgb[0];
      C[i * 3 + 1] = rgb[1];
      C[i * 3 + 2] = rgb[2];
      H[i] = 1 - Math.exp(-total * 1.15);
      V[i] = smooth(0.02, 0.09, total);
    }
    const data = this.img.data;
    const S = 11;
    for (let y = 0; y < GH; y++) {
      for (let x = 0; x < GW; x++) {
        const i = y * GW + x;
        const o = i * 4;
        const cov = V[i];
        if (cov <= 0) {
          data[o + 3] = 0;
          continue;
        }
        const xl = x > 0 ? i - 1 : i;
        const xr = x < GW - 1 ? i + 1 : i;
        const yu = y > 0 ? i - GW : i;
        const yd = y < GH - 1 ? i + GW : i;
        const gx = (H[xr] - H[xl]) * S;
        const gy = (H[yd] - H[yu]) * S;
        const nl = 1 / Math.hypot(gx, gy, 1);
        const nx = -gx * nl;
        const ny = -gy * nl;
        const nz = nl;
        const diff = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
        const spec =
          Math.pow(
            Math.max(0, nx * HALF_VEC[0] + ny * HALF_VEC[1] + nz * HALF_VEC[2]),
            34,
          ) * 0.55;
        const shade = 0.74 + 0.4 * diff;
        const add = 255 * spec * Math.min(1, H[i] * 2.2);
        data[o] = Math.min(255, C[i * 3] * shade + add);
        data[o + 1] = Math.min(255, C[i * 3 + 1] * shade + add);
        data[o + 2] = Math.min(255, C[i * 3 + 2] * shade + add);
        data[o + 3] = Math.round(cov * 255);
      }
    }
    this.lctx.putImageData(this.img, 0, 0);
  }

  /** 半分すてる の前に呼ぶ。取り除く右側の絵の具を、動かして消す絵として取っておく。 */
  captureChunk(cut: number) {
    this.renderLayer();
    const w = GW - cut;
    if (w <= 0) return;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = GH;
    c.getContext("2d")?.drawImage(this.layer, cut, 0, w, GH, 0, 0, w, GH);
    this.chunk = { canvas: c, x0: cut, y0: 0, age: 0 };
  }

  /** 経過時間(秒)を進める。着地の波紋を出し、動く演出を進める。 */
  update(dt: number) {
    for (const g of this.dish.growing) {
      if (g.delay <= 0 && !this.landed.has(g)) {
        this.landed.add(g);
        this.rings.push({ x: g.x, y: g.y, age: 0, hex: PAINTS[g.p].hex });
      }
    }
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter((r) => r.age < 0.5);
    if (this.chunk) {
      this.chunk.age += dt;
      if (this.chunk.age > CHUNK_SECONDS) this.chunk = null;
    }
  }

  /** 皿・絵具・演出を、幅 W × 高さ H(デバイスピクセル)のキャンバスへ描く。 */
  draw(ctx: CanvasRenderingContext2D, W: number, H: number) {
    ctx.clearRect(0, 0, W, H);
    const kx = W / GW;
    const ky = H / GH;
    this.drawPlate(ctx, W, H, kx, ky);
    this.renderLayer();

    // 絵具の層(下に影を落とす)
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.shadowColor = "rgba(40,30,20,0.38)";
    ctx.shadowBlur = Math.max(4, W * 0.014);
    ctx.shadowOffsetY = Math.max(2, W * 0.006);
    ctx.drawImage(this.layer, 0, 0, W, H);
    ctx.restore();

    // 取り除かれる半分
    if (this.chunk) {
      const t = this.chunk.age / CHUNK_SECONDS;
      const e = 1 - (1 - t) * (1 - t);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(e * 26 * kx, -e * 6 * ky);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        this.chunk.canvas,
        this.chunk.x0 * kx,
        this.chunk.y0 * ky,
        this.chunk.canvas.width * kx,
        this.chunk.canvas.height * ky,
      );
      ctx.restore();
    }

    // 落ちてくる絵具
    for (const g of this.dish.growing) {
      if (g.delay <= 0) continue;
      const f = 1 - g.delay / FALL_SECONDS;
      const fall = f * f;
      const x = g.x * kx;
      const y = (g.y - (1 - fall) * 70) * ky;
      const r = DROP_R * 0.42 * (0.7 + 0.3 * f) * kx;
      this.drawBlob(ctx, x, y, r, PAINTS[g.p].hex, 0.9);
    }

    // 着地の波紋
    for (const r of this.rings) {
      const t = r.age / 0.5;
      ctx.save();
      ctx.strokeStyle = r.hex;
      ctx.globalAlpha = (1 - t) * 0.65;
      ctx.lineWidth = Math.max(1.5, W * 0.006) * (1 - t * 0.6);
      ctx.beginPath();
      ctx.ellipse(
        r.x * kx,
        r.y * ky,
        (DROP_R * 0.5 + t * DROP_R * 0.9) * kx,
        (DROP_R * 0.5 + t * DROP_R * 0.9) * ky * 0.85,
        0,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.restore();
    }

    if (this.knife.visible)
      this.drawKnife(ctx, this.knife.x * kx, this.knife.y * ky, W);
  }

  private drawPlate(
    ctx: CanvasRenderingContext2D,
    W: number,
    H: number,
    kx: number,
    ky: number,
  ) {
    const cx = PLATE_CX * kx;
    const cy = PLATE_CY * ky;
    const rx = PLATE_RX * kx;
    const ry = PLATE_RY * ky;
    // 皿の縁(外側)
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = W * 0.03;
    ctx.shadowOffsetY = W * 0.012;
    const rim = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    rim.addColorStop(0, "#f4f4f2");
    rim.addColorStop(1, "#c9c9c6");
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.035, ry * 1.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 皿の内側(くぼみ)
    const bowl = ctx.createRadialGradient(
      cx - rx * 0.2,
      cy - ry * 0.3,
      ry * 0.1,
      cx,
      cy,
      ry * 1.05,
    );
    bowl.addColorStop(0, "#f7f7f5");
    bowl.addColorStop(0.7, "#e6e6e3");
    bowl.addColorStop(1, "#cfcfcb");
    ctx.fillStyle = bowl;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.995, ry * 0.995, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = Math.max(1, W * 0.003);
    ctx.stroke();
  }

  private drawBlob(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    hex: string,
    alpha: number,
  ) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(
      x - r * 0.3,
      y - r * 0.38,
      r * 0.3,
      r * 0.2,
      -0.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  /** パレットナイフ。先(0,0)が指(ポインター)の位置。 */
  private drawKnife(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    W: number,
  ) {
    const s = (BRUSH_R * 2.6 * (W / GW)) / 72; // 刃の長さが、混ざる範囲に合うように
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.55);
    ctx.scale(s, s);
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 5;
    // 柄
    const wood = ctx.createLinearGradient(0, -6, 0, 6);
    wood.addColorStop(0, "#a8713a");
    wood.addColorStop(1, "#6a4020");
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.roundRect(88, -5.5, 84, 11, 5);
    ctx.fill();
    ctx.shadowColor = "transparent";
    // 刃
    const steel = ctx.createLinearGradient(0, -12, 0, 12);
    steel.addColorStop(0, "#f1f4f7");
    steel.addColorStop(0.5, "#c3cad2");
    steel.addColorStop(1, "#8f98a3");
    ctx.fillStyle = steel;
    ctx.strokeStyle = "rgba(60,70,82,0.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -12, 34, -12);
    ctx.lineTo(60, -6);
    ctx.lineTo(90, -2.5);
    ctx.lineTo(90, 2.5);
    ctx.lineTo(60, 6);
    ctx.lineTo(34, 12);
    ctx.quadraticCurveTo(10, 12, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.fillRect(18, -8.5, 40, 1.6);
    ctx.restore();
  }
}
