import {
  FACHS, DEMO_SAMPLE, midiName, freqToMidi, fachName, fachBlurb,
  classifyFromNotes, agreementCopy, explainResult, defaultGroup
} from './classify.js';
import { lpcFormants } from './timbre.js';
import { detectLang, saveLang, t } from './i18n.js';
import { APP_VERSION } from './version.js';

const K_LOW = 36, K_HIGH = 84;
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const isWhite = (m) => WHITE.indexOf(((m % 12) + 12) % 12) !== -1;

const pos = {};
let totalUnits = 0;
(function buildGeom() {
  let w = 0;
  for (let m = K_LOW; m <= K_HIGH; m++) {
    if (isWhite(m)) { pos[m] = { center: w + 0.5, left: w, w: 1, white: true }; w += 1; }
    else pos[m] = { center: w, left: w - 0.3, w: 0.6, white: false };
  }
  totalUnits = w;
})();
function pct(m) {
  const c = Math.max(K_LOW, Math.min(K_HIGH, m));
  const fl = Math.floor(c), ce = Math.ceil(c);
  const a = pos[fl].center, b = pos[ce].center;
  return ((a + (b - a) * (c - fl)) / totalUnits) * 100;
}

const $ = (id) => document.getElementById(id);
const el = {
  tuner: $('tuner'), noteName: $('noteName'), noteOct: $('noteOct'), hz: $('hz'),
  needle: $('needle'), level: $('level'), start: $('startBtn'), reset: $('resetBtn'),
  err: $('err'), stage: $('stage'), stageTag: $('stageTag'), stageTitle: $('stageTitle'),
  stageHint: $('stageHint'), holdBar: $('holdBar'), holdLabel: $('holdLabel'),
  chips: $('chips'), next: $('nextBtn'), clear: $('clearBtn'), result: $('result'),
  fachName: $('fachName'), fachSpan: $('fachSpan'), fachTimbre: $('fachTimbre'), fachBlurb: $('fachBlurb'),
  fachAgree: $('fachAgree'), eyebrow: $('eyebrow'), relativeHint: $('relativeHint'),
  alts: $('alts'), bands: $('bands'), keys: $('keys'),
  userband: $('userband'), capL: $('capL'), capR: $('capR'),
  redoLow: $('redoLow'), redoHigh: $('redoHigh'), save: $('saveBtn'), liveKeys: $('liveKeys'),
  langEn: $('langEn'), langFr: $('langFr'),
  ruleLabel: $('ruleLabel'), pageTitle: $('pageTitle'), mastheadLead: $('mastheadLead'),
  inTuneLbl: $('inTuneLbl'), privacyFoot: $('privacyFoot'), sourceLink: $('sourceLink'),
  footLead: $('footLead'), footRest: $('footRest'), filterSeg: $('filterSeg'),
  filterAll: $('filterAll'), filterMale: $('filterMale'), filterFemale: $('filterFemale'),
  profile: $('profile'), profileGo: $('profileGo'), nameInput: $('nameInput'), ageInput: $('ageInput'),
  genderSeg: $('genderSeg'), micControls: $('micControls'),
  fachExplain: $('fachExplain'), updateBanner: $('updateBanner'),
  updateText: $('updateText'), reloadBtn: $('reloadBtn'), reloadFoot: $('reloadFoot'),
  profileTag: $('profileTag'), profileTitle: $('profileTitle'), profileHint: $('profileHint'),
  nameLbl: $('nameLbl'), ageLbl: $('ageLbl'), genderLbl: $('genderLbl'),
  genderFemale: $('genderFemale'), genderMale: $('genderMale'), genderSkip: $('genderSkip'),
  profileNeed: $('profileNeed')
};

let lang = detectLang();
let ctx = null, stream = null, worklet = null, hp = null, lp = null, mute = null;
let stage = 'idle';
let lowNotes = [];
let highNotes = [];
let holds = [];
let group = 'all';
let holdSamples = [];
let lastSaved = 0;
let lastAnnounced = null;
let demoMode = false;
let liveMidi = null;
let rafFallback = null;
let timbreFrames = [];
let lastTimbre = null;
let profile = { name: '', gender: 'unspecified', age: null };
let profileDone = false;

function tr(key) { return t(lang, key); }

function applyLang() {
  document.documentElement.lang = lang;
  document.title = tr('docTitle');
  document.querySelector('.skip').textContent = tr('skip');
  const ns = document.querySelector('noscript p');
  if (ns) ns.textContent = tr('noscript');
  el.ruleLabel.textContent = tr('ruleLabel');
  el.pageTitle.replaceChildren(tr('titleBefore'), Object.assign(document.createElement('em'), { textContent: tr('titleEm') }), tr('titleAfter'));
  el.mastheadLead.textContent = tr('mastheadLead');
  if (el.tuner.classList.contains('silent') && !stream) {
    el.hz.textContent = tr('waiting');
  }

  if (el.profileTag) {
    el.profileTag.textContent = tr('profileTag');
    el.profileTitle.textContent = tr('profileTitle');
    el.profileHint.textContent = tr('profileHint');
    el.nameLbl.textContent = tr('nameLbl');
    el.ageLbl.textContent = tr('ageLbl');
    el.genderLbl.textContent = tr('genderLbl');
    el.genderFemale.textContent = tr('genderFemale');
    el.genderMale.textContent = tr('genderMale');
    el.genderSkip.textContent = tr('genderSkip');
    el.profileGo.textContent = tr('profileGo');
    el.profileNeed.textContent = tr('profileNeed');
    el.genderSeg.setAttribute('aria-label', tr('genderLbl'));
  }
  if (el.updateText) el.updateText.textContent = tr('updateText');
  if (el.reloadBtn) el.reloadBtn.textContent = tr('reloadLatest');
  if (el.reloadFoot) el.reloadFoot.textContent = tr('reloadLatest');
  el.start.textContent = tr('startMic');
  el.reset.textContent = tr('reset');
  if (el.save) el.save.textContent = tr('saveNote');
  el.inTuneLbl.textContent = tr('inTune');
  el.clear.textContent = tr('clearNotes');
  el.eyebrow.textContent = tr('closest');
  el.relativeHint.textContent = tr('relativeHint');
  el.filterAll.textContent = tr('filterAll');
  el.filterMale.textContent = tr('filterMale');
  el.filterFemale.textContent = tr('filterFemale');
  el.filterSeg.setAttribute('aria-label', tr('filterAria'));
  el.redoLow.textContent = tr('redoLow');
  el.redoHigh.textContent = tr('redoHigh');
  el.footLead.textContent = tr('footHonestLead');
  const full = tr('footHonest');
  const lead = tr('footHonestLead');
  el.footRest.textContent = full.startsWith(lead) ? full.slice(lead.length).trim() : full;
  el.privacyFoot.textContent = tr('privacyFoot');
  el.sourceLink.textContent = tr('sourceGitHub');
  document.querySelector('.lang').setAttribute('aria-label', tr('langAria'));
  el.langEn.setAttribute('aria-pressed', String(lang === 'en'));
  el.langFr.setAttribute('aria-pressed', String(lang === 'fr'));
  if (stage === 'low' || stage === 'high') setStage(stage);
  else if (stage === 'result') renderResult();
  else renderChips();
}

function showErr(msg) {
  el.err.textContent = msg;
  el.err.classList.toggle('hide', !msg);
}

function setHold(p) {
  el.holdBar.setAttribute('width', String(Math.max(0, Math.min(1, p)) * 1000));
  el.holdLabel.textContent = p > 0 ? tr('holding') : tr('holdIdle');
}

function setNeedle(cents, live) {
  const c = Math.max(-50, Math.min(50, cents));
  el.needle.setAttribute('x', String(50 + c - 0.6));
  el.needle.classList.toggle('intune', live && Math.abs(cents) < 12);
}

function setLevel(rms) {
  el.level.setAttribute('width', String(Math.max(0, Math.min(1000, rms * 4200))));
}

function silentTuner(listening) {
  el.tuner.classList.add('silent');
  el.tuner.setAttribute('aria-live', 'off');
  el.noteName.classList.remove('live');
  el.noteName.textContent = '—';
  el.noteOct.textContent = '';
  el.hz.textContent = listening ? tr('listening') : tr('waiting');
  setNeedle(0, false);
  highlightNow(null);
  lastAnnounced = null;
  liveMidi = null;
  if (el.save) el.save.disabled = true;
}

async function start() {
  showErr('');
  if (demoMode) {
    demoMode = false;
    lowNotes = [];
    highNotes = [];
    holds = [];
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
  } catch (e) {
    let msg = tr('errGeneric');
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) msg = tr('errBlocked');
    else if (e && e.name === 'NotFoundError') msg = tr('errNotFound');
    showErr(msg);
    return;
  }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') await ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 52; hp.Q.value = 0.7;
  lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000; lp.Q.value = 0.7;
  mute = ctx.createGain(); mute.gain.value = 0;
  let usedWorklet = false;
  try {
    await ctx.audioWorklet.addModule(new URL('./pitch-worklet.js', import.meta.url));
    worklet = new AudioWorkletNode(ctx, 'pitch-processor');
    src.connect(hp); hp.connect(lp); lp.connect(worklet); worklet.connect(mute); mute.connect(ctx.destination);
    worklet.port.onmessage = (ev) => onPitch(ev.data, performance.now());
    usedWorklet = true;
  } catch (e) {
    usedWorklet = false;
  }
  if (!usedWorklet) {
    // CSP / older engine: keep the app usable with an AnalyserNode fallback.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    src.connect(hp); hp.connect(lp); lp.connect(analyser);
    analyser.connect(mute); mute.connect(ctx.destination);
    const raw = new Float32Array(4096);
    const dec = new Float32Array(2048);
    const loop = (ts) => {
      rafFallback = requestAnimationFrame(loop);
      analyser.getFloatTimeDomainData(raw);
      for (let i = 0; i < 2048; i++) dec[i] = 0.5 * (raw[2 * i] + raw[2 * i + 1]);
      onPitch(fallbackDetect(dec, ctx.sampleRate / 2), ts);
    };
    rafFallback = requestAnimationFrame(loop);
  }

  el.start.classList.add('hide');
  el.reset.classList.remove('hide');
  setStage('low');
}

function stopAll() {
  if (rafFallback) { cancelAnimationFrame(rafFallback); rafFallback = null; }
  if (worklet) {
    try { worklet.port.onmessage = null; worklet.disconnect(); } catch (_) {}
  }
  if (mute) try { mute.disconnect(); } catch (_) {}
  if (hp) try { hp.disconnect(); } catch (_) {}
  if (lp) try { lp.disconnect(); } catch (_) {}
  if (stream) stream.getTracks().forEach((t) => t.stop());
  if (ctx) { try { ctx.close(); } catch (_) {} }
  ctx = null; stream = null; worklet = null; hp = null; lp = null; mute = null;
}

function onPitch(data, ts) {
  setLevel(data.rms || 0);
  if (data.f < 0) {
    silentTuner(true);
    holdSamples.length = 0;
    setHold(0);
    return;
  }
  const midi = freqToMidi(data.f);
  const near = Math.round(midi);
  const cents = (midi - near) * 100;
  const nm = midiName(midi);

  el.tuner.classList.remove('silent');
  el.noteName.classList.add('live');
  const letter = nm.replace(/-?\d+$/, '');
  const oct = (nm.match(/-?\d+$/) || [''])[0];
  if (lastAnnounced !== near) {
    el.tuner.setAttribute('aria-live', 'polite');
    el.noteName.textContent = letter;
    el.noteOct.textContent = oct;
    lastAnnounced = near;
  } else {
    el.noteName.textContent = letter;
    el.noteOct.textContent = oct;
  }
  el.hz.textContent = data.f.toFixed(1) + ' Hz  ·  ' + (cents >= 0 ? '+' : '') + cents.toFixed(0) + '¢';
  setNeedle(cents, true);
  highlightNow(near);

  liveMidi = near;
  lastTimbre = {
    m: midi,
    f1: data.f1 || 0,
    f2: data.f2 || 0,
    c: data.centroid || 0,
    h1h2: data.h1h2
  };
  if ((stage === 'low' || stage === 'high') && lastTimbre.c) {
    timbreFrames.push(lastTimbre);
    if (timbreFrames.length > 900) timbreFrames.splice(0, timbreFrames.length - 900);
  }
  if (el.save) el.save.disabled = !(stage === 'low' || stage === 'high');
  if (stage === 'low' || stage === 'high') trackHold(ts, midi);
}

function trackHold(ts, midi) {
  holdSamples.push({ t: ts, m: midi });
  while (holdSamples.length && ts - holdSamples[0].t > 900) holdSamples.shift();
  const span = holdSamples.length ? ts - holdSamples[0].t : 0;
  let lo = 99, hi = -99;
  for (const s of holdSamples) { if (s.m < lo) lo = s.m; if (s.m > hi) hi = s.m; }
  // Vibrato and untrained pitch wander ~1–2 st. 0.9 st was a brick wall.
  const steady = holdSamples.length >= 4 && (hi - lo) < 2.4;
  if (!steady) {
    holdSamples = holdSamples.slice(-5);
    setHold(0);
    return;
  }
  setHold(Math.min(1, span / 420));
  if (span >= 420 && ts - lastSaved > 380) {
    const sorted = holdSamples.map((s) => s.m).sort((a, b) => a - b);
    const med = sorted[Math.floor(sorted.length / 2)];
    for (const s of holdSamples) holds.push(s.m);
    save(Math.round(med));
    lastSaved = ts;
    holdSamples.length = 0;
    setHold(0);
  }
}

function saveLive() {
  if (liveMidi == null) return;
  if (stage !== 'low' && stage !== 'high') return;
  holds.push(liveMidi);
  save(liveMidi);
  lastSaved = performance.now();
  holdSamples.length = 0;
  setHold(0);
}

function save(m) {
  const list = stage === 'low' ? lowNotes : highNotes;
  if (list.indexOf(m) === -1) { list.push(m); list.sort((a, b) => a - b); }
  renderChips();
  el.next.disabled = list.length === 0;
}

function renderChips() {
  const list = stage === 'low' ? lowNotes : stage === 'high' ? highNotes : [];
  el.chips.replaceChildren();
  if (!list.length) {
    const s = document.createElement('span');
    s.className = 'chips-empty';
    s.textContent = tr('chipsEmpty');
    el.chips.appendChild(s);
    return;
  }
  const target = stage === 'low' ? Math.min.apply(null, list) : Math.max.apply(null, list);
  list.slice().reverse().forEach((m) => {
    const c = document.createElement('span');
    c.className = 'chip' + (m === target ? ' extreme' : '');
    const lab = document.createElement('span');
    lab.textContent = midiName(m);
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '✕';
    x.setAttribute('aria-label', tr('removeNote') + ' ' + midiName(m));
    x.addEventListener('click', () => {
      const i = list.indexOf(m);
      if (i > -1) list.splice(i, 1);
      renderChips();
      el.next.disabled = list.length === 0;
    });
    c.append(lab, x);
    el.chips.appendChild(c);
  });
}

function setStage(s) {
  stage = s;
  holdSamples.length = 0;
  setHold(0);
  if (s === 'low' || s === 'high') {
    el.stage.classList.remove('hide');
    el.result.classList.add('hide');
    const low = s === 'low';
    el.stageTag.textContent = low ? tr('step1') : tr('step2');
    el.stageTitle.textContent = low ? tr('lowTitle') : tr('highTitle');
    el.stageHint.textContent = low ? tr('lowHint') : tr('highHint');
    el.next.textContent = low ? tr('nextHigh') : tr('showType');
    const list = low ? lowNotes : highNotes;
    el.next.disabled = list.length === 0;
    renderChips();
  } else if (s === 'result') {
    el.stage.classList.add('hide');
    el.result.classList.remove('hide');
    renderResult();
    el.result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function clampMidiClass(m) {
  return Math.max(K_LOW, Math.min(K_HIGH, Math.round(m)));
}

function renderResult() {
  const r = classifyFromNotes({ lowNotes, highNotes, holds, group, timbreFrames });
  const low = r.rangeLow;
  const high = r.rangeHigh;
  const semis = high - low;
  const top = r.closest;

  el.fachName.textContent = fachName(top, lang);
  el.fachSpan.textContent =
    midiName(low) + ' – ' + midiName(high) + '   ·   ' +
    semis + ' ' + tr('notesWord') + ' (' + (semis / 12).toFixed(1) + ' ' + tr('octavesWord') + ')   ·   ' +
    tr('tessituraLabel') + ' ' + midiName(r.tessitura) + '   ·   ' +
    tr('stabilityLabel') + ' ±' + r.stability.toFixed(1) + ' st';
  if (el.fachTimbre) {
    const bits = [];
    if (r.passaggio != null) bits.push(tr('passaggioLabel') + ' ' + midiName(r.passaggio));
    if (r.f1 != null) bits.push(tr('formantsLabel') + ' F1 ' + Math.round(r.f1) + (r.f2 ? ' / F2 ' + Math.round(r.f2) : ''));
    el.fachTimbre.textContent = bits.join('   ·   ');
  }
  el.fachAgree.textContent = agreementCopy(r, lang);
  el.fachAgree.classList.toggle('disagree', !r.agree);
  el.fachBlurb.textContent = fachBlurb(top, lang);
  if (el.fachExplain) el.fachExplain.textContent = explainResult(r, profile, lang);

  el.alts.replaceChildren();
  const rest = r.scored.filter((x) => x.f.id !== top.id).slice(0, 3);
  rest.forEach((x) => {
    const d = document.createElement('div');
    d.className = 'alt';
    const b = document.createElement('b');
    b.textContent = fachName(x.f, lang);
    const sp = document.createElement('span');
    sp.textContent = tr('distance') + ' ' + x.d.toFixed(1) + ' · ' + tr('relative') + ' ' + Math.round(x.relative * 100);
    d.append(b, sp);
    el.alts.appendChild(d);
  });

  const L = pct(low), R = pct(high);
  el.userband.setAttribute('x', String(L * 10));
  el.userband.setAttribute('width', String(Math.max(6, (R - L) * 10)));
  el.capL.textContent = midiName(low);
  el.capR.textContent = midiName(high);
  el.capL.className = 'cap l at-' + clampMidiClass(low);
  el.capR.className = 'cap r at-' + clampMidiClass(high);
  el.capL.classList.remove('hide');
  el.capR.classList.remove('hide');

  el.bands.className = 'bands filter-' + group;
  el.bands.querySelectorAll('.band-row').forEach((row) => {
    const band = row.querySelector('.band');
    band.classList.toggle('best', row.dataset.id === top.id);
    const f = FACHS.find((x) => x.id === row.dataset.id);
    if (f) row.querySelector('.lbl').textContent = fachName(f, lang);
  });
  paintRange(low, high);
}

function fillKeys(node) {
  if (!node) return;
  node.replaceChildren();
  for (let m = K_LOW; m <= K_HIGH; m++) {
    const d = document.createElement('div');
    d.className = (isWhite(m) ? 'wk' : 'bk') + ' key-' + m;
    d.dataset.midi = String(m);
    node.appendChild(d);
  }
}

function showCapture() {
  profileDone = true;
  if (el.profile) el.profile.classList.add('hide');
  el.tuner.classList.remove('hide');
  if (el.micControls) el.micControls.classList.remove('hide');
}

function readProfile() {
  const name = (el.nameInput && el.nameInput.value || '').trim().slice(0, 40);
  const ageRaw = el.ageInput && el.ageInput.value;
  const age = ageRaw === '' || ageRaw == null ? null : Number(ageRaw);
  return {
    name,
    gender: profile.gender,
    age: Number.isFinite(age) && age >= 6 && age <= 100 ? Math.round(age) : null
  };
}

function applyGender(g) {
  profile.gender = g;
  if (el.genderSeg) {
    el.genderSeg.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.g === g)));
  }
}

function submitProfile() {
  profile = readProfile();
  if (profile.age == null) {
    if (el.profileNeed) el.profileNeed.textContent = tr('profileNeedAge');
    if (el.ageInput) el.ageInput.focus();
    return;
  }
  group = defaultGroup(profile.gender);
  if (el.filterSeg) {
    el.filterSeg.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.g === group)));
  }
  showCapture();
}

async function hardReload() {
  if (el.reloadBtn) el.reloadBtn.textContent = tr('reloadDone');
  if (el.reloadFoot) el.reloadFoot.textContent = tr('reloadDone');
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch (_) { /* still reload */ }
  const u = new URL(location.href);
  u.searchParams.set('v', APP_VERSION);
  location.replace(u.toString());
}

async function checkVersion() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    if (v && v.version && v.version !== APP_VERSION && el.updateBanner) {
      el.updateBanner.classList.remove('hide');
    }
  } catch (_) { /* offline */ }
}

function drawKeyboard() {
  fillKeys(el.keys);
  fillKeys(el.liveKeys);
}
function highlightNow(midi) {
  document.querySelectorAll('.keys .now, .live-keys .now').forEach((k) => k.classList.remove('now'));
  if (midi === null) return;
  document.querySelectorAll('[data-midi="' + midi + '"]').forEach((k) => k.classList.add('now'));
}
function paintRange(low, high) {
  for (const k of el.keys.children) {
    const m = +k.dataset.midi;
    k.classList.toggle('on', m >= low && m <= high);
  }
}

function resetSession() {
  lowNotes = []; highNotes = []; holds = []; holdSamples = []; timbreFrames = []; lastTimbre = null;
  stopAll();
  el.stage.classList.add('hide');
  el.result.classList.add('hide');
  el.reset.classList.add('hide');
  el.start.classList.remove('hide');
  silentTuner(false);
  setLevel(0);
  setHold(0);
  stage = 'idle';
  demoMode = false;
}

el.start.addEventListener('click', start);
if (el.save) el.save.addEventListener('click', saveLive);
el.next.addEventListener('click', () => setStage(stage === 'low' ? 'high' : 'result'));
el.clear.addEventListener('click', () => {
  if (stage === 'low') lowNotes = [];
  else highNotes = [];
  renderChips();
  el.next.disabled = true;
});
el.redoLow.addEventListener('click', () => {
  lowNotes = [];
  setStage('low');
  el.stage.scrollIntoView({ behavior: 'smooth' });
});
el.redoHigh.addEventListener('click', () => {
  highNotes = [];
  setStage('high');
  el.stage.scrollIntoView({ behavior: 'smooth' });
});
el.reset.addEventListener('click', resetSession);
el.filterSeg.querySelectorAll('button').forEach((b) => {
  b.addEventListener('click', () => {
    group = b.dataset.g;
    el.filterSeg.querySelectorAll('button').forEach((o) =>
      o.setAttribute('aria-pressed', String(o === b)));
    if (stage === 'result') renderResult();
  });
});

if (el.genderSeg) {
  el.genderSeg.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => applyGender(b.dataset.g));
  });
}
if (el.profileGo) el.profileGo.addEventListener('click', submitProfile);
if (el.reloadBtn) el.reloadBtn.addEventListener('click', hardReload);
if (el.reloadFoot) el.reloadFoot.addEventListener('click', hardReload);
el.langEn.addEventListener('click', () => { lang = 'en'; saveLang(lang); applyLang(); });
el.langFr.addEventListener('click', () => { lang = 'fr'; saveLang(lang); applyLang(); });

drawKeyboard();
applyLang();

if (/(?:^|[?&])demo(?:|=1)(?:&|$)/.test(location.search)) {
  demoMode = true;
  profile = { name: 'Demo', gender: 'male', age: 34 };
  group = 'lower';
  lowNotes = DEMO_SAMPLE.lowNotes.slice();
  highNotes = DEMO_SAMPLE.highNotes.slice();
  holds = DEMO_SAMPLE.holds.slice();
  timbreFrames = (DEMO_SAMPLE.timbreFrames || []).slice();
  showCapture();
  el.reset.classList.remove('hide');
  setStage('result');
}

checkVersion();


window.addEventListener('pagehide', stopAll);
window.addEventListener('beforeunload', stopAll);


function fallbackDetect(buf, sr) {
  const N = buf.length;
  let rms = 0;
  for (let i = 0; i < N; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / N);
  if (rms < 0.006) return { f: -1, clarity: 0, rms, uncertain: false };
  const minLag = Math.max(2, Math.floor(sr / 1350));
  const maxLag = Math.min(N - 2, Math.floor(sr / 55));
  const nsdf = new Float32Array(maxLag + 2);
  for (let tau = minLag; tau <= maxLag; tau++) {
    let ac = 0, m = 0, lim = N - tau;
    for (let j = 0; j < lim; j++) { const a = buf[j], b = buf[j + tau]; ac += a * b; m += a * a + b * b; }
    nsdf[tau] = m > 0 ? (2 * ac) / m : 0;
  }
  const peaks = [];
  let tau = minLag;
  while (tau < maxLag && nsdf[tau] > 0) tau++;
  while (tau < maxLag) {
    if (nsdf[tau] > 0 && nsdf[tau - 1] <= 0) {
      let best = tau, bestV = nsdf[tau];
      while (tau < maxLag && nsdf[tau] > 0) { if (nsdf[tau] > bestV) { bestV = nsdf[tau]; best = tau; } tau++; }
      peaks.push([best, bestV]);
    } else tau++;
  }
  if (!peaks.length) return { f: -1, clarity: 0, rms, uncertain: false };
  let hi = 0;
  for (const p of peaks) if (p[1] > hi) hi = p[1];
  let chosen = peaks[0];
  for (const p of peaks) { if (p[1] >= 0.87 * hi) { chosen = p; break; } }
  let tt = chosen[0];
  const y0 = nsdf[tt - 1], y1 = nsdf[tt], y2 = nsdf[tt + 1];
  const aa = (y0 + y2 - 2 * y1) / 2, bb = (y2 - y0) / 2;
  if (aa !== 0) tt = tt - bb / (2 * aa);
  const f = sr / tt;
  if (!isFinite(f) || f < 55 || f > 1350 || chosen[1] < 0.68) return { f: -1, clarity: chosen[1], rms, uncertain: false };
  const fo = lpcFormants(buf, sr);
  return { f, clarity: chosen[1], rms, uncertain: false, f1: fo.f1, f2: fo.f2, centroid: 0, h1h2: 0 };
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)).catch(() => {});
}
