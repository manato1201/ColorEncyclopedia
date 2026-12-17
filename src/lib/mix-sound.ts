/**
 * 混色ゲームの音。音のファイルは使わず、Web Audio で作る(ぽちゃっ・ぬるっ・ちりん)。
 * 最初の操作(押す・なぞる)まで音の準備はしない。音を出さない設定のときは何も鳴らさない。
 */

let ctx: AudioContext | null = null;
let muted = false;
let noise: AudioBuffer | null = null;
let lastStir = 0;

export function setMixSoundMuted(value: boolean) {
  muted = value;
}

function audio(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noise) return noise;
  const len = Math.floor(c.sampleRate * 0.6);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  let s = 1;
  for (let i = 0; i < len; i++) {
    s = (s * 16807) % 2147483647;
    data[i] = (s / 2147483647) * 2 - 1;
  }
  noise = buf;
  return buf;
}

/** 低い音から高い音へ、または逆へ、すっと動く丸い音。 */
function blip(
  c: AudioContext,
  t0: number,
  f0: number,
  f1: number,
  dur: number,
  gain: number,
  type: OscillatorType = "sine",
) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

/** フィルターをかけた雑音のひと息。 */
function puff(
  c: AudioContext,
  t0: number,
  freq: number,
  q: number,
  dur: number,
  gain: number,
  sweepTo?: number,
) {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(freq, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0, Math.random() * 0.3);
  src.stop(t0 + dur + 0.02);
}

/** 絵具が皿に落ちる音。絵具ごとに少し高さを変える。 */
export function plopSound(index: number) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.2; // 落ち終わる頃(皿のアニメーションの落下時間に合わせる)
  const base = 190 + index * 14;
  blip(c, t, base * 1.9, base * 0.55, 0.16, 0.2);
  puff(c, t, 700, 1.2, 0.09, 0.07);
}

/** ナイフでなぞる音。動きが速いほど強く、間引いて鳴らす。 */
export function stirSound(speed: number) {
  const c = audio();
  if (!c) return;
  const now = performance.now();
  if (now - lastStir < 70 || speed < 0.4) return;
  lastStir = now;
  const gain = Math.min(0.1, 0.02 + speed * 0.01);
  puff(c, c.currentTime, 420 + Math.min(900, speed * 60), 0.9, 0.16, gain, 260);
}

/** 半分すてる・洗うときの、すくって流す音。 */
export function whooshSound() {
  const c = audio();
  if (!c) return;
  puff(c, c.currentTime, 380, 0.7, 0.4, 0.12, 1400);
}

/** 小さなカチッ。 */
export function tickSound() {
  const c = audio();
  if (!c) return;
  blip(c, c.currentTime, 1200, 700, 0.05, 0.08, "triangle");
}

/** 結果の音。星の数が多いほど、高く長く鳴る。 */
export function chimeSound(stars: number) {
  const c = audio();
  if (!c) return;
  const notes = [523.25, 659.25, 783.99, 1046.5].slice(
    0,
    1 + Math.min(3, stars + 1),
  );
  notes.forEach((f, i) =>
    blip(c, c.currentTime + i * 0.09, f, f * 1.003, 0.5, 0.13, "triangle"),
  );
}

/** ぴったり一致したときの音。 */
export function perfectSound() {
  const c = audio();
  if (!c) return;
  [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) =>
    blip(c, c.currentTime + i * 0.07, f, f * 1.004, 0.7, 0.12, "triangle"),
  );
  puff(c, c.currentTime + 0.3, 3200, 2, 0.5, 0.03);
}
