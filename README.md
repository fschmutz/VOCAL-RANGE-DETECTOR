<div align="center">

# What is my *voice*?

**Sing two notes. See a starting Fach — range plus tessitura, not a fake percent.**

[![Live](https://img.shields.io/badge/live-fschmutz.github.io-C9962F?style=for-the-badge)](https://fschmutz.github.io/vocal-range-detector/)
[![License: MIT](https://img.shields.io/badge/license-MIT-EFE7DA?style=for-the-badge)](LICENSE)
[![Privacy](https://img.shields.io/badge/audio-stays_in_the_tab-17101C?style=for-the-badge)](https://github.com/fschmutz/vocal-range-detector/wiki/Privacy)
[![Wiki](https://img.shields.io/badge/wiki-how_it_works-6B4C7A?style=for-the-badge)](https://github.com/fschmutz/vocal-range-detector/wiki)

<img src="assets/hero.png" alt="The tuner: live note readout, cents needle, velvet concert-hall UI" width="920">

**[Open the live app →](https://fschmutz.github.io/vocal-range-detector/)**
· [sample result, no mic](https://fschmutz.github.io/vocal-range-detector/?demo=1)
· [wiki](https://github.com/fschmutz/vocal-range-detector/wiki)

</div>

First: name, gender, age (stays in the tab). Then open the microphone, hold your lowest note, then your highest. Pitch is read in an AudioWorklet in this tab. Nothing is uploaded.

## What it measures

- **Range** — lowest saved note to highest saved note (MIDI integers only).
- **Tessitura** — time-weighted median of the notes you actually held, not just the extremes.
- **Stability** — median absolute deviation of those holds, in semitones.
- **Colour** — on-device LPC F1/F2 and an estimated passaggio on a climb. Vowel still outweighs Fach; the copy says so.

## What it does not

- A teacher’s ear, or a calibrated probability. Runners-up are **distances** plus a softmax labelled *relative* — not “87% match”.
- A diagnosis. Fach is tessitura; range is half the story. Don’t push through pain.

If range and tessitura point at different types, the page says so and follows tessitura. Age and gender change the explanation (a changing voice is not a finished Fach).

Voice types, the score, and the DSP path live in the [wiki](https://github.com/fschmutz/vocal-range-detector/wiki).

## Pitch, in this tab

AudioWorklet (`js/pitch-worklet.js`). The **main thread never runs NSDF**.

1. High-pass ~52 Hz, low-pass ~5 kHz (so F2 survives).
2. 4096-sample window, pair-averaged to 2048, 55–1350 Hz.
3. **McLeod NSDF** with parabolic interpolation (primary).
4. **Harmonic product spectrum** snaps a clean octave. It never throws the note away.
5. Octave hysteresis so the displayed note does not flip every frame.
6. Hold ~420 ms within 2.4 semitones to auto-save, or tap **Save this note**. Clarity gate 0.68.

No CREPE, no FCPE, no ONNX. A 20–40 MB neural model would need extra `connect-src`, fail this page’s CSP, and is a poor fit for a zero-network GitHub Pages tool. DSP in a worklet is the 2030 choice here: small, deterministic, offline after first load.

## Privacy

Audio never leaves the tab. No analytics, cookies, Sentry, Google, or CDN at runtime. Fonts are self-hosted woff2. CSP is `default-src 'self'` with `connect-src 'self'` (worklet + service worker). Details: [wiki/Privacy](https://github.com/fschmutz/vocal-range-detector/wiki/Privacy).

## Run it locally

Microphone permission is picky on `file://`. Use a static server:

```bash
python3 -m http.server 8080
# http://localhost:8080
# http://localhost:8080/?demo=1  → sample baritone, mic still available
```

```bash
node --test test/classify.test.mjs
```

English is the default. French is offered (navigator language, then a toggle). Only the language choice is written to `localStorage`.

If the live page looks stale after a new push, tap **Reload latest version** in the footer (or hard-refresh). The service worker otherwise keeps an old build.

## License

MIT. Copyright (c) 2026 [Falco Schmutz](https://github.com/fschmutz).
