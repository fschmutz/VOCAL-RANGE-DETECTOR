# Architecture

Static GitHub Pages from the **repo root** (not `docs/`). The app URL is `/`. Do not move Pages to `docs/` or the live URL breaks.

```
index.html          profile, tuner, result, CSP
css/                velvet UI (Bodoni Moda, Spline Sans)
js/app.js           mic, hold-to-save, profile gate, version check
js/pitch-worklet.js McLeod NSDF + HPS snap + LPC F1/F2
js/classify.js      range + tessitura + optional formant colour
js/timbre.js        LPC, centroid, passaggio
js/i18n.js          EN / FR
js/reload.js        the reload button: latest build through the service worker
js/version.js       APP_VERSION
sw.js               cache fach-<version>, deletes only fach-*; version.json is never precached
wiki/               source of truth → GitHub wiki, published by CI
test/               node --test (no browser)
```

GitHub wiki is a separate git repo (`VOCAL-RANGE-DETECTOR.wiki.git`). Edit `wiki/*.md` here; the `wiki` workflow (`.github/workflows/wiki.yml`) publishes them on every push to `main` that changes `wiki/`, once the repository variable `WIKI_SYNC` is `true`. Publishing is CI-only: `scripts/wiki-sync.sh` refuses to run outside the workflow. Edits in the GitHub wiki UI are overwritten.
