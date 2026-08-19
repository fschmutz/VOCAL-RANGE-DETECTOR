# What is my *voice*?

**Sing two notes. See a starting Fach — range plus tessitura, not a fake percent.**

First: name, gender, age (stays in the tab). Then open the microphone, hold your lowest note, then your highest. Pitch is read in an AudioWorklet in this tab. Nothing is uploaded.

[![Live demo](https://img.shields.io/badge/live-fschmutz.github.io-C9962F?style=for-the-badge)](https://fschmutz.github.io/vocal-range-detector/)
[![License: MIT](https://img.shields.io/badge/license-MIT-EFE7DA?style=for-the-badge)](LICENSE)

<p align="center">
  <img src="assets/hero.png" alt="The tuner: a live note readout, cents needle, and a velvet concert-hall UI" width="920">
</p>

**[Open the live app →](https://fschmutz.github.io/vocal-range-detector/)** · [sample result without a mic](https://fschmutz.github.io/vocal-range-detector/?demo=1)

---

## What it measures

- **Range** — lowest saved note to highest saved note (MIDI integers only).
- **Tessitura** — time-weighted median of the notes you actually held, not just the extremes.
- **Stability** — median absolute deviation of those holds, shown in semitones.

## What it does not

- Timbre, passaggi, or a teacher’s ear.
- A calibrated probability. Runners-up are **distances** plus a softmax labelled *relative* — not “87% match”.
- A diagnosis. Fach is tessitura; range is half the story. Don’t push through pain.

| Type | Typical span |
|---|---|
| Bass | E2 – E4 |
| Baritone | A2 – A4 |
| Tenor | C3 – C5 |
| Countertenor | G3 – E5 |
| Contralto | F3 – F5 |
| Mezzo-soprano | A3 – A5 |
| Soprano | C4 – C6 |

If range and tessitura point at different types, the page says so and follows tessitura. Age and gender change the explanation (a changing voice is not a finished Fach). A **Reload latest version** button unregisters the service worker when a new `version.json` is on the server.

## How pitch is read

AudioWorklet (`js/pitch-worklet.js`). The **main thread never runs NSDF**.

1. High-pass ~52 Hz and low-pass ~2600 Hz (Biquad nodes before the worklet).
2. 4096-sample window, pair-averaged to 2048, 55–1350 Hz.
3. **McLeod NSDF** with parabolic interpolation on the peak (primary).
4. **Harmonic product spectrum** as octave referee. If NSDF and HPS disagree by ≥ 1 octave, the frame is *uncertain* and is not saved.
5. Octave hysteresis so the displayed note does not flip octaves every frame.
6. Hold ~420 ms within 2.4 semitones to auto-save, or tap **Save this note**. Clarity gate 0.68. HPS only snaps a clean octave; it never throws the note away.

No CREPE, no FCPE, no ONNX. A 20–40 MB neural model would need `connect-src`, fail this page’s CSP, and is a poor fit for a zero-network GitHub Pages tool. DSP in a worklet is the 2030 choice here: small, deterministic, offline after first load.

WASM was skipped on purpose — AudioWorklet + dual vote is the bar; a wasm32 McLeod would be extra speed, not extra truth.

## Formants and passaggio

On the same hop as pitch, the worklet runs LPC (order 14) for F1/F2 and a spectral centroid. A climb of ≥ 8 semitones with a centroid (or H1−H2) jump is the estimated **passaggio**. Those two features are a *colour* on the score, not a replacement for tessitura. Vowel still outweighs Fach — the copy says so.

## How classification works

```
score = 1.3*|rangeLow − f.low|
      + 0.9*|rangeHigh − f.high|
      + 1.1*|tessitura − mid(f)|
```

Closest type, range span in notes and octaves, tessitura note, stability, then three runners-up as **distance** and **relative** likelihood. Filter All / Male / Female types.

## Privacy

- Audio never leaves the tab. No analytics, cookies, Sentry, Google, or CDN at runtime.
- Fonts are self-hosted woff2 (Bodoni Moda, Spline Sans, Spline Sans Mono — OFL; vendored once from Google Fonts, never referenced at runtime).
- Content-Security-Policy via meta: `default-src 'self'` with `connect-src 'none'`, no inline script or style.
- `Referrer-Policy: no-referrer`. `theme-color: #17101C`.
- `getUserMedia` only after you press the button. Tracks stop on reset and `pagehide`.
- Notes saved are MIDI integers. No raw audio is stored.
- **Permissions-Policy:** GitHub Pages cannot set that HTTP header. If you serve this yourself, add `Permissions-Policy: microphone=(self)`.

## Run it locally

Microphone permission is picky on `file://`. Use a static server:

```bash
python3 -m http.server 8080
# http://localhost:8080
# http://localhost:8080/?demo=1  → sample baritone (A2–A4, tessitura ~E3), mic still available
```

Tests (no browser):

```bash
node --test test/classify.test.mjs
```

English is the default. French is offered (navigator language, then a toggle). Only the language choice is written to `localStorage`.

## License

MIT. Copyright (c) 2026 [Falco Schmutz](https://github.com/fschmutz).
