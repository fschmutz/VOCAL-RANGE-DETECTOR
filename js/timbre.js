/* On-device timbre: LPC formants, spectral centroid, passaggio.
   Pure functions. The worklet has a twin of lpcFormants (no module import there). */

export function preemphasis(buf, k = 0.97) {
  const o = new Float32Array(buf.length);
  o[0] = buf[0];
  for (let i = 1; i < buf.length; i++) o[i] = buf[i] - k * buf[i - 1];
  return o;
}

export function autocorr(x, p) {
  const r = new Float32Array(p + 1);
  const n = x.length;
  for (let lag = 0; lag <= p; lag++) {
    let s = 0;
    for (let i = 0; i < n - lag; i++) s += x[i] * x[i + lag];
    r[lag] = s;
  }
  return r;
}

/** Levinson–Durbin. Returns LPC coeffs a[1..p] (a[0] unused). */
export function levinson(r, p) {
  const a = new Float32Array(p + 1);
  const t = new Float32Array(p + 1);
  let e = r[0];
  if (!(e > 1e-12)) return a;
  for (let i = 1; i <= p; i++) {
    let acc = r[i];
    for (let j = 1; j < i; j++) acc -= a[j] * r[i - j];
    const k = acc / e;
    t[i] = k;
    for (let j = 1; j < i; j++) t[j] = a[j] - k * a[i - j];
    for (let j = 1; j <= i; j++) a[j] = t[j];
    e *= Math.max(1e-8, 1 - k * k);
  }
  return a;
}

function fftRadix2(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let tmp = re[i]; re[i] = re[j]; re[j] = tmp;
      tmp = im[i]; im[i] = im[j]; im[j] = tmp;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = -2 * Math.PI / len;
    const wlenRe = Math.cos(ang), wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1, wIm = 0;
      for (let j = 0; j < half; j++) {
        const ur = re[i + j], ui = im[i + j];
        const vr = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vi = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = ur + vr; im[i + j] = ui + vi;
        re[i + j + half] = ur - vr; im[i + j + half] = ui - vi;
        const nw = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nw;
      }
    }
  }
}

/** LPC envelope peaks → F1, F2 in Hz. Nulls if the envelope is junk. */
export function lpcFormants(buf, sr, order = 14) {
  if (!buf || buf.length < 64 || !(sr > 0)) return { f1: null, f2: null };
  const x = preemphasis(buf);
  const r = autocorr(x, order);
  const a = levinson(r, order);
  const N = 512;
  const re = new Float32Array(N);
  const im = new Float32Array(N);
  re[0] = 1;
  for (let i = 1; i <= order; i++) re[i] = -a[i];
  fftRadix2(re, im);
  const mag = new Float32Array(N >> 1);
  for (let k = 0; k < mag.length; k++) {
    const d = Math.hypot(re[k], im[k]);
    mag[k] = d > 1e-12 ? 1 / d : 0;
  }
  const peaks = [];
  for (let k = 2; k < mag.length - 2; k++) {
    if (mag[k] > mag[k - 1] && mag[k] >= mag[k + 1] && mag[k] > mag[k - 2]) {
      const y0 = mag[k - 1], y1 = mag[k], y2 = mag[k + 1];
      const den = (y0 + y2 - 2 * y1);
      const d = den !== 0 ? (0.5 * (y0 - y2) / den) : 0;
      const hz = ((k + d) * sr) / N;
      peaks.push([hz, mag[k]]);
    }
  }
  peaks.sort((p, q) => q[1] - p[1]);
  let f1 = null, f2 = null;
  for (const [hz] of peaks) {
    if (f1 == null && hz >= 180 && hz <= 1100) f1 = hz;
  }
  for (const [hz] of peaks) {
    if (f1 != null && hz >= f1 + 250 && hz <= 3200) { f2 = hz; break; }
  }
  if (f1 != null && !isFinite(f1)) f1 = null;
  if (f2 != null && !isFinite(f2)) f2 = null;
  return { f1, f2 };
}

export function spectralCentroid(mag, sr, nfft) {
  let num = 0, den = 0;
  const half = mag.length;
  for (let k = 1; k < half; k++) {
    const f = (k * sr) / nfft;
    if (f > 5000) break;
    const m = mag[k];
    num += f * m;
    den += m;
  }
  return den > 1e-9 ? num / den : null;
}

export function h1h2(mag, f0, sr, nfft) {
  if (!(f0 > 50) || !(f0 < 1200)) return null;
  const bin = (f) => Math.round((f * nfft) / sr);
  const at = (b) => {
    let s = 0, n = 0;
    for (let k = Math.max(1, b - 1); k <= Math.min(mag.length - 1, b + 1); k++) {
      s += mag[k]; n++;
    }
    return n ? s / n : 0;
  };
  const a1 = at(bin(f0));
  const a2 = at(bin(2 * f0));
  if (!(a1 > 0) || !(a2 > 0)) return null;
  return 20 * Math.log10(a1 / a2);
}

export function median(arr) {
  if (!arr.length) return null;
  const s = arr.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]);
}

export function medianFormants(frames) {
  const f1s = [];
  const f2s = [];
  const cs = [];
  for (const fr of frames || []) {
    if (fr.f1 > 180 && fr.f1 < 1100) f1s.push(fr.f1);
    if (fr.f2 > 500 && fr.f2 < 3200) f2s.push(fr.f2);
    if (fr.c > 200 && fr.c < 4000) cs.push(fr.c);
  }
  return {
    f1: f1s.length >= 4 ? median(f1s) : null,
    f2: f2s.length >= 4 ? median(f2s) : null,
    centroid: cs.length >= 4 ? median(cs) : null
  };
}

/**
 * Passaggio ≈ MIDI where spectral centroid (or H1−H2) jumps while climbing.
 * Needs a climb of ≥ 8 semitones and a jump ≥ threshold.
 */
export function findPassaggio(frames) {
  if (!frames || frames.length < 12) return null;
  const by = new Map();
  for (const fr of frames) {
    const m = Math.round(fr.m);
    if (!isFinite(m)) continue;
    if (!by.has(m)) by.set(m, { c: [], h: [] });
    if (fr.c > 0) by.get(m).c.push(fr.c);
    if (fr.h1h2 != null) by.get(m).h.push(fr.h1h2);
  }
  const keys = [...by.keys()].sort((a, b) => a - b);
  if (keys.length < 6 || keys[keys.length - 1] - keys[0] < 8) return null;
  let best = null, bestV = 0;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (b - a > 3) continue;
    const c0 = median(by.get(a).c);
    const c1 = median(by.get(b).c);
    if (c0 && c1) {
      const rel = (c1 - c0) / c0;
      if (rel > bestV && rel > 0.12) { bestV = rel; best = b; }
    }
    const h0 = median(by.get(a).h);
    const h1 = median(by.get(b).h);
    if (h0 != null && h1 != null) {
      const drop = h0 - h1; // chest → head: H1-H2 often falls
      if (drop / 8 > bestV && drop > 3) { bestV = drop / 8; best = b; }
    }
  }
  return best;
}
