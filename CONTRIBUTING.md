# Contributing

PRs welcome. Audio must stay in the tab. Do not add analytics, CDNs, or a backend.

## How to run

```bash
python3 -m http.server 8080
node --test
```

## Layout

- `js/pitch-worklet.js` — McLeod NSDF, HPS, LPC F1/F2
- `js/classify.js` — range + tessitura score
- `js/timbre.js` — formants, centroid, passaggio
- `wiki/` — source of truth for the GitHub wiki, published by the `wiki` workflow on push to `main` when the repository variable `WIKI_SYNC` is `true` (do not edit pages in the wiki UI, and do not publish by hand)

If you change the live app, bump `APP_VERSION` in `js/version.js` **and** `CACHE` in `sw.js` together, and `version.json`: `CACHE` is `fach-` and the version, and the reload button loads nothing new without it.
