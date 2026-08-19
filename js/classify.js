/* Pure Fach scoring. No DOM, no audio. Importable from the page and from node:test. */

export const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

export const FACHS = [
  {
    id: 'bass', name: 'Bass', nameFr: 'Basse',
    low: 40, high: 64, group: 'lower', span: 'E2 – E4',
    blurb: 'The deepest voice. Dark, weighty tone with real presence at the bottom of the stave.',
    blurbFr: 'La voix la plus grave. Timbre sombre et dense, avec une vraie présence au bas de la portée.'
  },
  {
    id: 'baritone', name: 'Baritone', nameFr: 'Baryton',
    low: 45, high: 69, group: 'lower', span: 'A2 – A4',
    blurb: 'The most common male voice — warm and solid through the middle, neither very dark nor very bright.',
    blurbFr: 'La voix d’homme la plus courante — chaude et solide au milieu, ni très sombre ni très claire.'
  },
  {
    id: 'tenor', name: 'Tenor', nameFr: 'Ténor',
    low: 48, high: 72, group: 'lower', span: 'C3 – C5',
    blurb: 'High and ringing. Cuts through an ensemble and lives near the top of the male range.',
    blurbFr: 'Aiguë et sonore. Traverse un ensemble et vit vers le haut de l’ambitus masculin.'
  },
  {
    id: 'countertenor', name: 'Countertenor', nameFr: 'Contre-ténor',
    low: 55, high: 76, group: 'lower', span: 'G3 – E5',
    blurb: 'A male voice singing mainly in the alto range, usually in a developed head register.',
    blurbFr: 'Voix d’homme chantant surtout dans le registre d’alto, en général en voix de tête travaillée.'
  },
  {
    id: 'contralto', name: 'Contralto', nameFr: 'Contralto',
    low: 53, high: 77, group: 'upper', span: 'F3 – F5',
    blurb: 'The lowest and rarest female voice — dark and full, strong well below middle C.',
    blurbFr: 'La voix de femme la plus grave et la plus rare — sombre et pleine, solide bien sous le do médium.'
  },
  {
    id: 'mezzo', name: 'Mezzo-soprano', nameFr: 'Mezzo-soprano',
    low: 57, high: 81, group: 'upper', span: 'A3 – A5',
    blurb: 'Rich in the lower register and comfortable in the middle; the most common female voice.',
    blurbFr: 'Riche dans le grave et à l’aise au milieu ; la voix de femme la plus courante.'
  },
  {
    id: 'soprano', name: 'Soprano', nameFr: 'Soprano',
    low: 60, high: 84, group: 'upper', span: 'C4 – C6',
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
  ]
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

export function buildFeatures({ lowNotes, highNotes, holds }) {
  const lows = lowNotes && lowNotes.length ? lowNotes : [48];
  const highs = highNotes && highNotes.length ? highNotes : [60];
  const rangeLow = Math.min.apply(null, lows);
  const rangeHigh = Math.max.apply(null, highs);
  const pool = (holds && holds.length) ? holds : lows.concat(highs);
  return {
    rangeLow,
    rangeHigh,
    tessitura: median(pool),
    stability: mad(pool)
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

export function fachScore(rangeLow, rangeHigh, tessitura, f) {
  return rangeDistance(rangeLow, rangeHigh, f) + 1.1 * tessDistance(tessitura, f);
}

/**
 * Score = 1.3*|rangeLow-f.low| + 0.9*|rangeHigh-f.high| + 1.1*|tessitura - mid(f)|
 * Headline type is tessitura when range and tessitura disagree (Fach is tessitura).
 * `relative` is a softmax of exp(-d/5) — labelled relative, not a calibrated %.
 */
export function classify({ rangeLow, rangeHigh, tessitura, group = 'all' }) {
  const pool = poolFor(group);
  const scored = pool.map((f) => {
    const d = fachScore(rangeLow, rangeHigh, tessitura, f);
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
    tessitura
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

export function classifyFromNotes({ lowNotes, highNotes, holds, group = 'all' }) {
  const feat = buildFeatures({ lowNotes, highNotes, holds });
  const result = classify({
    rangeLow: feat.rangeLow,
    rangeHigh: feat.rangeHigh,
    tessitura: feat.tessitura,
    group
  });
  result.stability = feat.stability;
  return result;
}
