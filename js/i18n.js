const LANG_KEY = 'fach-lang';

export const STR = {
  en: {
    docTitle: 'Fach — find your voice type',
    skip: 'Skip to tuner',
    ruleLabel: 'Vocal range & classification',
    titleBefore: 'What is my ',
    titleEm: 'voice',
    titleAfter: '?',
    mastheadLead: 'Sing your lowest note, then your highest. This reads the pitch from your microphone and places your range on the classical voice-type chart.',
    waiting: 'waiting for the microphone',
    listening: 'listening…',
    startMic: 'Turn on the microphone',
    reset: 'Start over',
    step1: 'Step 1 of 2',
    step2: 'Step 2 of 2',
    lowTitle: 'Your lowest note',
    highTitle: 'Your highest note',
    lowHint: 'Sing a low open “ah”. When the big note is right, tap Save — or hold it half a second. Walk down if you want. Stop where there is still tone, not just air.',
    highHint: 'Climb on “ee” or “oo”. When the highest note you still control is showing, tap Save. Let the voice lighten. Never push through pain.',
    holdIdle: 'Hold half a second, or tap Save',
    holding: 'Got it — holding…',
    chipsEmpty: 'Nothing saved yet.',
    saveNote: 'Save this note',
    saveNeedPitch: 'Sing first — then tap Save',
    savedNote: 'Saved',
    nextHigh: 'Next: my highest note',
    showType: 'Show my voice type',
    clearNotes: 'Clear these notes',
    closest: 'Closest type',
    footHonest: 'Range is only half the story. A voice type is really decided by tessitura — where your voice sits comfortably for a long time — plus timbre and where your register shifts happen. Two people with identical ranges can be a tenor and a baritone. Treat this as a starting point, and don’t push into notes that hurt.',
    footHonestLead: 'Range is only half the story.',
    privacyFoot: 'Audio stays in this tab. Nothing is uploaded.',
    sourceGitHub: 'Source on GitHub',
    filterAria: 'Which voice types to compare against',
    filterAll: 'All types',
    filterMale: 'Male types',
    filterFemale: 'Female types',
    redoLow: 'Redo lowest',
    redoHigh: 'Redo highest',
    errGeneric: 'The microphone could not be opened.',
    errBlocked: 'Microphone access is blocked. Allow it for this page in the browser settings.',
    errNotFound: 'No microphone was found. Connect one and press the button again.',
    errNoWorklet: 'This browser cannot run an AudioWorklet, which the tuner needs. Try a current Firefox, Chrome, Safari, or Edge.',
    inTune: 'in tune',
    tessituraLabel: 'tessitura',
    stabilityLabel: 'stability',
    notesWord: 'notes',
    octavesWord: 'octaves',
    relative: 'relative',
    distance: 'distance',
    relativeHint: 'Runners-up (distance · relative likelihood, not a probability)',
    langAria: 'Language',
    removeNote: 'Remove',
    noscript: 'This page needs JavaScript to read the microphone.'
  },
  fr: {
    docTitle: 'Fach — trouver son type de voix',
    skip: 'Aller au tuner',
    ruleLabel: 'Ambitus et classification',
    titleBefore: 'Quelle est ma ',
    titleEm: 'voix',
    titleAfter: ' ?',
    mastheadLead: 'Chantez votre note la plus grave, puis la plus aiguë. La page lit la hauteur au microphone et place votre ambitus sur le tableau des Fach.',
    waiting: 'en attente du microphone',
    listening: 'écoute…',
    startMic: 'Allumer le microphone',
    reset: 'Recommencer',
    step1: 'Étape 1 sur 2',
    step2: 'Étape 2 sur 2',
    lowTitle: 'Votre note la plus grave',
    highTitle: 'Votre note la plus aiguë',
    lowHint: 'Chantez un « ah » grave. Quand la grande note est la bonne, touchez Enregistrer — ou tenez une demi-seconde. Descendez si vous voulez. Arrêtez-vous là où il y a encore du son.',
    highHint: 'Montez sur « i » ou « ou ». Quand la note la plus aiguë que vous contrôlez s’affiche, touchez Enregistrer. Laissez la voix s’alléger. Ne forcez jamais dans la douleur.',
    holdIdle: 'Tenez une demi-seconde, ou touchez Enregistrer',
    holding: 'C’est bon — tenue…',
    chipsEmpty: 'Rien d’enregistré pour l’instant.',
    saveNote: 'Enregistrer cette note',
    saveNeedPitch: 'Chantez d’abord — puis Enregistrer',
    savedNote: 'Enregistré',
    nextHigh: 'Ensuite : ma note la plus aiguë',
    showType: 'Voir mon type de voix',
    clearNotes: 'Effacer ces notes',
    closest: 'Type le plus proche',
    footHonest: 'L’ambitus n’est que la moitié de l’histoire. Un type de voix se décide surtout par la tessiture — là où la voix siège longtemps sans fatigue — plus le timbre et les passaggi. Deux personnes au même ambitus peuvent être ténor et baryton. Prenez ceci comme un point de départ, et ne poussez pas dans les notes qui font mal.',
    footHonestLead: 'L’ambitus n’est que la moitié de l’histoire.',
    privacyFoot: 'L’audio reste dans cet onglet. Rien n’est envoyé.',
    sourceGitHub: 'Code source sur GitHub',
    filterAria: 'Types de voix à comparer',
    filterAll: 'Tous',
    filterMale: 'Voix d’hommes',
    filterFemale: 'Voix de femmes',
    redoLow: 'Refaire les graves',
    redoHigh: 'Refaire les aiguës',
    errGeneric: 'Le microphone n’a pas pu être ouvert.',
    errBlocked: 'L’accès au microphone est bloqué. Autorisez-le pour cette page dans les réglages du navigateur.',
    errNotFound: 'Aucun microphone. Branchez-en un et réessayez.',
    errNoWorklet: 'Ce navigateur ne peut pas exécuter d’AudioWorklet, indispensable au tuner. Essayez un Firefox, Chrome, Safari ou Edge récent.',
    inTune: 'juste',
    tessituraLabel: 'tessiture',
    stabilityLabel: 'stabilité',
    notesWord: 'notes',
    octavesWord: 'octaves',
    relative: 'relatif',
    distance: 'distance',
    relativeHint: 'Autres types (distance · vraisemblance relative, pas une probabilité)',
    langAria: 'Langue',
    removeNote: 'Retirer',
    noscript: 'Cette page a besoin de JavaScript pour lire le microphone.'
  }
};

export function detectLang() {
  try {
    const s = localStorage.getItem(LANG_KEY);
    if (s === 'en' || s === 'fr') return s;
  } catch (_) { /* private mode */ }
  const n = String((typeof navigator !== 'undefined' && navigator.language) || 'en').toLowerCase();
  return n.startsWith('fr') ? 'fr' : 'en';
}

export function saveLang(lang) {
  try { localStorage.setItem(LANG_KEY, lang); } catch (_) { /* ignore */ }
}

export function t(lang, key) {
  const table = STR[lang] || STR.en;
  return table[key] || STR.en[key] || key;
}
