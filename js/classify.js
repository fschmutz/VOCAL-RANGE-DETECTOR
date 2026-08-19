/* Pure Fach scoring. No DOM, no audio. Importable from the page and from node:test. */
import { findPassaggio, medianFormants } from './timbre.js';

export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export const FACHS = [
  {
    id: 'bass', name: 'Bass', nameFr: 'Basse',
    low: 40, high: 64, group: 'lower', span: 'E2 – E4', pass: 61, f1: 620,
    blurb: 'The deepest voice. Dark, weighty tone with real presence at the bottom of the stave.',
    blurbFr: 'La voix la plus grave. Timbre sombre et dense, avec une vraie présence au bas de la portée.'
  },
  {
    id: 'baritone', name: 'Baritone', nameFr: 'Baryton',
    low: 45, high: 69, group: 'lower', span: 'A2 – A4', pass: 64, f1: 680,
    blurb: 'The most common male voice — warm and solid through the middle, neither very dark nor very bright.',
    blurbFr: 'La voix d’homme la plus courante — chaude et solide au milieu, ni très sombre ni très claire.'
  },
  {
    id: 'tenor', name: 'Tenor', nameFr: 'Ténor',
    low: 48, high: 72, group: 'lower', span: 'C3 – C5', pass: 67, f1: 740,
    blurb: 'High and ringing. Cuts through an ensemble and lives near the top of the male range.',
    blurbFr: 'Aiguë et sonore. Traverse un ensemble et vit vers le haut de l’ambitus masculin.'
  },
  {
    id: 'countertenor', name: 'Countertenor', nameFr: 'Contre-ténor',
    low: 55, high: 76, group: 'lower', span: 'G3 – E5', pass: 72, f1: 780,
    blurb: 'A male voice singing mainly in the alto range, usually in a developed head register.',
    blurbFr: 'Voix d’homme chantant surtout dans le registre d’alto, en général en voix de tête travaillée.'
  },
  {
    id: 'contralto', name: 'Contralto', nameFr: 'Contralto',
    low: 53, high: 77, group: 'upper', span: 'F3 – F5', pass: 74, f1: 800,
    blurb: 'The lowest and rarest female voice — dark and full, strong well below middle C.',
    blurbFr: 'La voix de femme la plus grave et la plus rare — sombre et pleine, solide bien sous le do médium.'
  },
  {
    id: 'mezzo', name: 'Mezzo-soprano', nameFr: 'Mezzo-soprano',
    low: 57, high: 81, group: 'upper', span: 'A3 – A5', pass: 76, f1: 860,
    blurb: 'Rich in the lower register and comfortable in the middle; the most common female voice.',
    blurbFr: 'Riche dans le grave et à l’aise au milieu ; la voix de femme la plus courante.'
  },
  {
    id: 'soprano', name: 'Soprano', nameFr: 'Soprano',
    low: 60, high: 84, group: 'upper', span: 'C4 – C6', pass: 78, f1: 920,
    blurb: 'The highest voice, bright and easy above the stave with a light bottom end.',
    blurbFr: 'La voix la plus aiguë, claire et aisée au-dessus de la portée, avec un grave léger.'
  }
];

/** Sample baritone for ?demo=1 — low ~A2, high ~A4, tessitura around E3. */
export const DEMO_SAMPLE = {
  lowNotes: [45, 47, 48],
  highNotes: [64, 67, 69],
  // Seat around E3–G3 (52–55): still a low baritone tessitura, median on G3 so
  // tessitura type is Baritone (mid 57) rather than Bass (mid 52).
  holds: [
    55, 55, 55, 55, 55, 55, 55, 55, 55, 55,
    55, 55, 55, 55, 55, 55,
    52, 52, 52, 52, 52, 52, 52, 52,
    57, 57, 57, 57, 57, 57, 57,
    53, 53, 53, 53,
    50, 50,
    45, 45, 45, 47, 47, 48,
    64, 64, 67, 67, 69, 69
  ],
  timbreFrames: [{"m": 50, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 50, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 50, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 51, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 51, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 51, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 52, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 52, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 52, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 53, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 53, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 53, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 54, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 54, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 54, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 55, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 55, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 55, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 56, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 56, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 56, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 57, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 57, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 57, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 58, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 58, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 58, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 59, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 59, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 59, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 60, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 60, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 60, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 61, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 61, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 61, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 62, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 62, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 62, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 63, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 63, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 63, "c": 800, "f1": 680, "f2": 1180, "h1h2": 8}, {"m": 64, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 64, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 64, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 65, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 65, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 65, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 66, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 66, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 66, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 67, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 67, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 67, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 68, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 68, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 68, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 69, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 69, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}, {"m": 69, "c": 1400, "f1": 680, "f2": 1180, "h1h2": 1}]
};

export function midiName(m) {
  const r = Math.round(m);
  return NAMES[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1);
}

export function freqToMidi(f) {
  return 69 + 12 * Math.log2(f / 440);
}

export function fachMid(f) {
  return (f.low + f.high) / 2;
}

export function fachName(f, lang) {
  return lang === 'fr' ? f.nameFr : f.name;
}

export function fachBlurb(f, lang) {
  return lang === 'fr' ? f.blurbFr : f.blurb;
}

export function median(arr) {
  if (!arr.length) return NaN;
  const s = arr.slice().sort((a, b) => a - b);
  const n = s.length;
  const mid = Math.floor(n / 2);
  return n % 2 ? s[mid] : 0.5 * (s[mid - 1] + s[mid]);
}

/** Median absolute deviation in the same units as `arr` (semitones if MIDI). */
export function mad(arr) {
  if (!arr.length) return 0;
  const med = median(arr);
  return median(arr.map((x) => Math.abs(x - med)));
}

export function buildFeatures({ lowNotes, highNotes, holds, timbreFrames }) {
  const lows = lowNotes && lowNotes.length ? lowNotes : [48];
  const highs = highNotes && highNotes.length ? highNotes : [60];
  const rangeLow = Math.min.apply(null, lows);
  const rangeHigh = Math.max.apply(null, highs);
  const pool = (holds && holds.length) ? holds : lows.concat(highs);
  const form = medianFormants(timbreFrames);
  return {
    rangeLow,
    rangeHigh,
    tessitura: median(pool),
    stability: mad(pool),
    f1: form.f1,
    f2: form.f2,
    centroid: form.centroid,
    passaggio: findPassaggio(timbreFrames)
  };
}

function poolFor(group) {
  return FACHS.filter((f) => group === 'all' || f.group === group);
}

export function rangeDistance(rangeLow, rangeHigh, f) {
  return 1.3 * Math.abs(rangeLow - f.low) + 0.9 * Math.abs(rangeHigh - f.high);
}

export function tessDistance(tessitura, f) {
  return Math.abs(tessitura - fachMid(f));
}

export function fachScore(rangeLow, rangeHigh, tessitura, f, extra = {}) {
  let d = rangeDistance(rangeLow, rangeHigh, f) + 1.1 * tessDistance(tessitura, f);
  if (extra.passaggio != null && f.pass != null) {
    d += 0.85 * Math.abs(extra.passaggio - f.pass) / 3;
  }
  if (extra.f1 != null && f.f1 != null) {
    d += 0.4 * Math.abs(extra.f1 - f.f1) / 80;
  }
  return d;
}

/**
 * Score = 1.3*|rangeLow-f.low| + 0.9*|rangeHigh-f.high| + 1.1*|tessitura - mid(f)|
 * Headline type is tessitura when range and tessitura disagree (Fach is tessitura).
 * `relative` is a softmax of exp(-d/5) — labelled relative, not a calibrated %.
 */
export function classify({ rangeLow, rangeHigh, tessitura, group = 'all', f1 = null, passaggio = null }) {
  const extra = { f1, passaggio };
  const pool = poolFor(group);
  const scored = pool.map((f) => {
    const d = fachScore(rangeLow, rangeHigh, tessitura, f, extra);
    return {
      f,
      d,
      rangeD: rangeDistance(rangeLow, rangeHigh, f),
      tessD: tessDistance(tessitura, f),
      raw: Math.exp(-d / 5)
    };
  });
  const tot = scored.reduce((s, x) => s + x.raw, 0) || 1;
  scored.forEach((x) => {
    x.relative = x.raw / tot;
  });
  scored.sort((a, b) => a.d - b.d);

  const rangeType = pool.slice().sort((a, b) =>
    rangeDistance(rangeLow, rangeHigh, a) - rangeDistance(rangeLow, rangeHigh, b)
  )[0];
  const tessType = pool.slice().sort((a, b) =>
    tessDistance(tessitura, a) - tessDistance(tessitura, b)
  )[0];
  const agree = rangeType.id === tessType.id;
  const closest = agree ? scored[0].f : tessType;

  return {
    closest,
    scored,
    rangeType,
    tessType,
    agree,
    rangeLow,
    rangeHigh,
    tessitura,
    f1,
    passaggio
  };
}

export function agreementCopy(result, lang = 'en') {
  if (result.agree) {
    return lang === 'fr'
      ? 'L’ambitus et la tessiture concordent.'
      : 'Range and tessitura agree.';
  }
  const x = fachName(result.rangeType, lang);
  const y = fachName(result.tessType, lang);
  return lang === 'fr'
    ? `L’ambitus indique ${x}, la tessiture se situe en ${y} — le Fach, c’est la tessiture ; prenez ceci comme un point de départ.`
    : `Range says ${x}, tessitura sits in ${y} — Fach is tessitura, treat this as a starting point.`;
}

export function classifyFromNotes({ lowNotes, highNotes, holds, group = 'all', timbreFrames }) {
  const feat = buildFeatures({ lowNotes, highNotes, holds, timbreFrames });
  const result = classify({
    rangeLow: feat.rangeLow,
    rangeHigh: feat.rangeHigh,
    tessitura: feat.tessitura,
    group,
    f1: feat.f1,
    passaggio: feat.passaggio
  });
  result.stability = feat.stability;
  result.f1 = feat.f1;
  result.f2 = feat.f2;
  result.centroid = feat.centroid;
  result.passaggio = feat.passaggio;
  return result;
}


export function ageBand(age) {
  if (age == null || !Number.isFinite(age)) return 'unknown';
  if (age < 12) return 'child';
  if (age < 17) return 'changing';
  if (age < 20) return 'settling';
  if (age >= 60) return 'older';
  return 'adult';
}

export function defaultGroup(gender) {
  if (gender === 'male') return 'lower';
  if (gender === 'female') return 'upper';
  return 'all';
}

/** Extra copy that uses name / gender / age. Does not change the score. */
export function explainResult(result, profile, lang = 'en') {
  const fr = lang === 'fr';
  const name = String((profile && profile.name) || '').trim();
  const gender = (profile && profile.gender) || 'unspecified';
  const age = profile && profile.age;
  const band = ageBand(age);
  const type = fachName(result.closest, lang);
  const parts = [];

  if (name) {
    parts.push(fr ? `${name}, lecture pour vous.` : `${name}, this is your reading.`);
  }

  if (band === 'child') {
    parts.push(fr
      ? `À ${age} ans, les étiquettes d’adulte (soprano, ténor…) sont un croquis, pas un Fach. La voix va encore beaucoup bouger.`
      : `At ${age}, adult labels (soprano, tenor…) are a sketch, not a Fach. The voice will move a lot.`);
  } else if (band === 'changing') {
    parts.push(fr
      ? `À ${age} ans la voix est souvent en mue. Ce que vous tenez aujourd’hui peut être un autre type dans un an.`
      : `At ${age} the voice is often still changing. What you hold today can be another type in a year.`);
  } else if (band === 'settling' && gender === 'male') {
    parts.push(fr
      ? `Vers ${age} ans une voix d’homme n’est pas encore figée. Le grave peut encore descendre.`
      : `Around ${age} a male voice is not finished. The bottom can still drop.`);
  } else if (band === 'older') {
    parts.push(fr
      ? `Après 60 ans l’ambitus se rétrécit souvent. C’est l’instrument d’aujourd’hui, pas celui d’il y a vingt ans.`
      : `After 60 the range often narrows. This is today’s instrument, not twenty years ago.`);
  }

  if (gender === 'male' && result.closest.group === 'upper') {
    parts.push(fr
      ? `En voix d’homme, un ambitus aussi aigu se lit plutôt côté contre-ténor / tête, pas comme un soprano de plateau.`
      : `On a male voice, a range this high reads as countertenor / head voice, not as a stage soprano.`);
  } else if (gender === 'female' && result.closest.group === 'lower' && result.closest.id !== 'countertenor') {
    parts.push(fr
      ? `En voix de femme, un grave aussi bas se situe plutôt côté contralto que baryton de plateau.`
      : `On a female voice, a bottom this low sits in contralto territory, not stage baritone.`);
  }

  if (result.passaggio != null) {
    const p = midiName(result.passaggio);
    parts.push(fr
      ? `Le passaggio estimé se situe vers ${p} (saut de timbre en montant).`
      : `Estimated passaggio around ${p} (timbre jump on the way up).`);
  }
  if (result.f1 != null) {
    const f1 = Math.round(result.f1);
    const f2 = result.f2 != null ? Math.round(result.f2) : null;
    parts.push(fr
      ? `Formants (voyelle tenue) : F1 ≈ ${f1} Hz${f2 ? `, F2 ≈ ${f2} Hz` : ''}. La voyelle pèse plus que le Fach — lisez ça comme une couleur, pas une preuve.`
      : `Held-vowel formants: F1 ≈ ${f1} Hz${f2 ? `, F2 ≈ ${f2} Hz` : ''}. Vowel outweighs Fach — treat this as colour, not proof.`);
  }
  parts.push(agreementCopy(result, lang));
  if (name) {
    parts.push(fr ? `Type le plus proche pour ${name} : ${type}.` : `Closest type for ${name}: ${type}.`);
  }
  return parts.join(' ');
}
