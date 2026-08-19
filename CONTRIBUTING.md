# Contributing

PRs welcome. Audio must stay in the tab. Do not add analytics, CDNs, or a backend.

## How to run

```bash
python3 -m http.server 8080
node --test test/classify.test.mjs
```

## Layout

- `js/pitch-worklet.js` — McLeod NSDF, HPS, LPC F1/F2
- `js/classify.js` — range + tessitura score
- `js/timbre.js` — formants, centroid, passaggio
- `wiki/` — source of truth for the GitHub wiki (do not edit pages in the wiki UI; this folder overwrites them)

If you change the live app, bump `APP_VERSION` in `js/version.js` **and** `CACHE` in `sw.js` together, and `version.json`.
