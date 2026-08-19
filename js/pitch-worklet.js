/* AudioWorklet: McLeod NSDF (primary) + harmonic product spectrum (octave referee).
   Main thread never runs NSDF. No network, no WASM fetch (connect-src is none). */

const MIN_HZ = 55;
const MAX_HZ = 1350;
const RMS_GATE = 0.006;
const CLARITY_GATE = 0.68;
const NATIVE_WIN = 4096;
const HOP = 2048;
const DS = 2048;

function fftRadix2(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = -2 * Math.PI / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1, wIm = 0;
      for (let j = 0; j < half; j++) {
        const ur = re[i + j], ui = im[i + j];
        const vr = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vi = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = ur + vr;
        im[i + j] = ui + vi;
        re[i + j + half] = ur - vr;
        im[i + j + half] = ui - vi;
        const nw = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nw;
      }
    }
  }
}

class PitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ring = new Float32Array(NATIVE_WIN);
    this.write = 0;
    this.filled = 0;
    this.hop = 0;
    this.ds = new Float32Array(DS);
    this.nsdf = new Float32Array(DS);
    this.re = new Float32Array(DS);
    this.im = new Float32Array(DS);
    this.mag = new Float32Array(DS >> 1);
    this.lastF = -1;
    this.flip = 0;
  }

  rmsOf(buf) {
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / buf.length);
  }

  nsdfPitch(buf, sr) {
    const N = buf.length;
    const minLag = Math.max(2, Math.floor(sr / MAX_HZ));
    const maxLag = Math.min(N - 2, Math.floor(sr / MIN_HZ));
    const nsdf = this.nsdf;

    for (let tau = minLag; tau <= maxLag; tau++) {
      let ac = 0, m = 0;
      const lim = N - tau;
      for (let j = 0; j < lim; j++) {
        const a = buf[j], b = buf[j + tau];
        ac += a * b;
        m += a * a + b * b;
      }
      nsdf[tau] = m > 0 ? (2 * ac) / m : 0;
    }

    const peaks = [];
    let tau = minLag;
    while (tau < maxLag && nsdf[tau] > 0) tau++;
    while (tau < maxLag) {
      if (nsdf[tau] > 0 && nsdf[tau - 1] <= 0) {
        let best = tau, bestV = nsdf[tau];
        while (tau < maxLag && nsdf[tau] > 0) {
          if (nsdf[tau] > bestV) { bestV = nsdf[tau]; best = tau; }
          tau++;
        }
        peaks.push(best, bestV);
      } else tau++;
    }
    if (!peaks.length) return { f: -1, clarity: 0 };

    let hi = 0;
    for (let i = 1; i < peaks.length; i += 2) if (peaks[i] > hi) hi = peaks[i];
    const thresh = 0.87 * hi;
    let chosenT = peaks[0], chosenV = peaks[1];
    for (let i = 0; i < peaks.length; i += 2) {
      if (peaks[i + 1] >= thresh) { chosenT = peaks[i]; chosenV = peaks[i + 1]; break; }
    }

    let t = chosenT;
    const y0 = nsdf[t - 1], y1 = nsdf[t], y2 = nsdf[t + 1];
    const a = (y0 + y2 - 2 * y1) / 2, b = (y2 - y0) / 2;
    if (a !== 0) t = t - b / (2 * a);

    const f = sr / t;
    if (!isFinite(f) || f < MIN_HZ || f > MAX_HZ) return { f: -1, clarity: 0 };
    return { f, clarity: chosenV };
  }

  hpsPitch(buf, sr) {
    const N = buf.length;
    const re = this.re, im = this.im, mag = this.mag;
    for (let i = 0; i < N; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
      re[i] = buf[i] * w;
      im[i] = 0;
    }
    fftRadix2(re, im);
    const half = N >> 1;
    for (let k = 0; k < half; k++) mag[k] = Math.hypot(re[k], im[k]);

    const kMin = Math.max(1, Math.floor((MIN_HZ * N) / sr));
    const kMax = Math.min(Math.floor((MAX_HZ * N) / sr), (half >> 2) - 1);
    let bestK = kMin, bestV = -1;
    for (let k = kMin; k <= kMax; k++) {
      const v = mag[k] * mag[2 * k] * mag[3 * k] * mag[4 * k];
      if (v > bestV) { bestV = v; bestK = k; }
    }
    return (bestK * sr) / N;
  }

  hysteresis(f) {
    if (this.lastF > 0 && f > 0) {
      const r = f / this.lastF;
      const oct =
        Math.abs(r - 2) < 0.12 || Math.abs(r - 0.5) < 0.04 ||
        Math.abs(r - 4) < 0.25 || Math.abs(r - 0.25) < 0.03;
      if (oct) {
        this.flip++;
        if (this.flip < 4) f = this.lastF;
        else this.flip = 0;
      } else {
        this.flip = 0;
      }
    }
    this.lastF = f;
    return f;
  }

  detect() {
    const ring = this.ring;
    const ds = this.ds;
    const start = this.write;
    for (let i = 0; i < DS; i++) {
      const i0 = (start + i * 2) & (NATIVE_WIN - 1);
      const i1 = (i0 + 1) & (NATIVE_WIN - 1);
      ds[i] = 0.5 * (ring[i0] + ring[i1]);
    }
    const sr = sampleRate / 2;
    const rms = this.rmsOf(ds);
    if (rms < RMS_GATE) {
      this.lastF = -1;
      this.flip = 0;
      this.port.postMessage({ f: -1, clarity: 0, rms, uncertain: false });
      return;
    }
    const ns = this.nsdfPitch(ds, sr);
    if (ns.f < 0 || ns.clarity < CLARITY_GATE) {
      this.lastF = -1;
      this.flip = 0;
      this.port.postMessage({ f: -1, clarity: ns.clarity, rms, uncertain: false });
      return;
    }
    const hps = this.hpsPitch(ds, sr);
    let f = ns.f;
    if (hps > 0 && isFinite(hps)) {
      const r = ns.f / hps;
      // HPS is a coarse octave referee, not a veto. Snap only on a clean 2× / ½×.
      if (Math.abs(r - 2) < 0.18) f = ns.f / 2;
      else if (Math.abs(r - 0.5) < 0.1) f = ns.f * 2;
    }
    f = this.hysteresis(f);
    this.port.postMessage({ f, clarity: ns.clarity, rms, uncertain: false, hps });
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    const ring = this.ring;
    for (let i = 0; i < ch.length; i++) {
      ring[this.write] = ch[i];
      this.write = (this.write + 1) & (NATIVE_WIN - 1);
      this.filled++;
      this.hop++;
    }
    if (this.filled >= NATIVE_WIN && this.hop >= HOP) {
      this.hop = 0;
      this.detect();
    }
    return true;
  }
}

registerProcessor('pitch-processor', PitchProcessor);
