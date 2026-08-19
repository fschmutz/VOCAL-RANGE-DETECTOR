import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classify,
  classifyFromNotes,
  agreementCopy,
  buildFeatures,
  DEMO_SAMPLE,
  FACHS
} from '../js/classify.js';

test('bass-like range classifies Bass', () => {
  const r = classify({ rangeLow: 40, rangeHigh: 64, tessitura: 52, group: 'all' });
  assert.equal(r.closest.name, 'Bass');
  assert.equal(r.agree, true);
  assert.equal(r.rangeType.name, 'Bass');
  assert.equal(r.tessType.name, 'Bass');
});

test('soprano-like range classifies Soprano', () => {
  const r = classify({ rangeLow: 60, rangeHigh: 84, tessitura: 72, group: 'all' });
  assert.equal(r.closest.name, 'Soprano');
  assert.equal(r.agree, true);
  assert.equal(r.rangeType.name, 'Soprano');
  assert.equal(r.tessType.name, 'Soprano');
});

test('tenor-wide range with baritone-low tessitura flags disagreement', () => {
  // Exact tenor span (C3–C5) but tessitura around E3 — Bass/baritone seat.
  const r = classify({ rangeLow: 48, rangeHigh: 72, tessitura: 52, group: 'all' });
  assert.equal(r.agree, false);
  assert.equal(r.rangeType.name, 'Tenor');
  assert.equal(r.tessType.name, 'Bass');
  // Fach is tessitura, so the headline follows tessitura, not the wide top.
  assert.equal(r.closest.name, 'Bass');
  const copy = agreementCopy(r, 'en');
  assert.match(copy, /range says Tenor/i);
  assert.match(copy, /tessitura sits in Bass/i);
  assert.match(copy, /Fach is tessitura/i);
  const copyFr = agreementCopy(r, 'fr');
  assert.match(copyFr, /Ténor/);
  assert.match(copyFr, /Basse/);
});

test('demo baritone sample classifies Baritone and agrees', () => {
  const r = classifyFromNotes({ ...DEMO_SAMPLE, group: 'all' });
  assert.equal(r.closest.name, 'Baritone');
  assert.equal(r.agree, true);
  assert.equal(r.rangeLow, 45);
  assert.equal(r.rangeHigh, 69);
  assert.ok(r.tessitura >= 52 && r.tessitura <= 57, `tessitura ${r.tessitura} should sit E3–A3`);
  assert.ok(r.stability >= 0);
});

test('buildFeatures uses min low, max high, median holds', () => {
  const f = buildFeatures({
    lowNotes: [45, 47],
    highNotes: [67, 69],
    holds: [52, 52, 52, 50, 69]
  });
  assert.equal(f.rangeLow, 45);
  assert.equal(f.rangeHigh, 69);
  assert.equal(f.tessitura, 52);
});

test('male filter never returns a female type as closest', () => {
  const r = classify({ rangeLow: 60, rangeHigh: 84, tessitura: 72, group: 'lower' });
  assert.equal(r.closest.group, 'lower');
  assert.ok(FACHS.some((f) => f.name === r.closest.name));
});

test('relative likelihoods are labelled relative and sum to ~1', () => {
  const r = classify({ rangeLow: 45, rangeHigh: 69, tessitura: 57, group: 'all' });
  const sum = r.scored.reduce((s, x) => s + x.relative, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.equal(r.closest.name, 'Baritone');
  assert.ok(r.scored[0].d <= r.scored[1].d);
});

import { explainResult, defaultGroup, ageBand } from '../js/classify.js';

test('defaultGroup follows gender', () => {
  assert.equal(defaultGroup('male'), 'lower');
  assert.equal(defaultGroup('female'), 'upper');
  assert.equal(defaultGroup('unspecified'), 'all');
});

test('ageBand buckets', () => {
  assert.equal(ageBand(10), 'child');
  assert.equal(ageBand(14), 'changing');
  assert.equal(ageBand(18), 'settling');
  assert.equal(ageBand(34), 'adult');
  assert.equal(ageBand(70), 'older');
});

test('explainResult names the person and flags a changing voice', () => {
  const r = classify({ rangeLow: 45, rangeHigh: 69, tessitura: 57, group: 'lower' });
  const copy = explainResult(r, { name: 'Falco', gender: 'male', age: 14 }, 'en');
  assert.match(copy, /Falco/);
  assert.match(copy, /changing/i);
  assert.match(copy, /Baritone/);
  const fr = explainResult(r, { name: 'Falco', gender: 'male', age: 14 }, 'fr');
  assert.match(fr, /Falco/);
  assert.match(fr, /mue/);
});

import { lpcFormants, findPassaggio } from '../js/timbre.js';

test('LPC recovers two resonances of a synthetic ah', () => {
  const sr = 16000, n = 2048, f0 = 120, F1 = 700, F2 = 1200;
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let h = 1; h <= 30; h++) {
      const f = f0 * h;
      const e = Math.exp(-0.5 * ((f - F1) / 90) ** 2) + 0.8 * Math.exp(-0.5 * ((f - F2) / 130) ** 2);
      s += e * Math.sin(2 * Math.PI * f * i / sr);
    }
    buf[i] = s;
  }
  const r = lpcFormants(buf, sr);
  assert.ok(r.f1 != null && Math.abs(r.f1 - F1) < 150, `F1 ${r.f1}`);
  assert.ok(r.f2 != null && Math.abs(r.f2 - F2) < 220, `F2 ${r.f2}`);
});

test('findPassaggio picks the centroid jump', () => {
  const frames = [];
  for (let m = 50; m <= 70; m++) {
    const c = m < 64 ? 800 : 1400;
    for (let i = 0; i < 4; i++) frames.push({ m, c, f1: 700, h1h2: m < 64 ? 8 : 1 });
  }
  const p = findPassaggio(frames);
  assert.equal(p, 64);
});

test('passaggio near E4 pulls baritone over tenor on a shared range', () => {
  const tenorish = classify({
    rangeLow: 48, rangeHigh: 70, tessitura: 57, group: 'lower',
    passaggio: 64, f1: 670
  });
  assert.equal(tenorish.closest.name, 'Baritone');
});
