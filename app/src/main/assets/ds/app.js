window._dsAutoOctFactor = function (inst) {
  if (window._dsAutoOct === false) return 1.0;
  if (inst === 'CELLO') return 0.5;
  if (inst === 'BASS_PRO') return 0.5;
  if (inst === 'BASS_GTR') return 0.5;
  return 1.0;
};

window._dsLkSvg = function (on) {
  return on
    ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.8" style="display:block;margin:auto"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
    : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#52525b" stroke-width="1.6" style="display:block;margin:auto"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>';
};


window._dsLocks = window._dsLocks || { KEY: false, MEL: false, '808': false, BEAT: false, WAVE: false, FX: false };
function toggleDsLock(k) {
  if (!window._dsLocks) window._dsLocks = {};
  window._dsLocks[k] = !window._dsLocks[k];
  if (typeof renderNowPlayingHome === 'function') renderNowPlayingHome();
}


function flushOldNotesAndReset() {
  // 1. Coupe proprement toute 808 encore en train de résonner
  if (window._active808Gain && window._active808Src) {
    try {
      const nowT = (typeof ctx !== 'undefined' && ctx) ? ctx.currentTime : 0;
      window._active808Gain.gain.cancelScheduledValues(nowT);
      window._active808Gain.gain.setTargetAtTime(0.0001, nowT, 0.004);
      window._active808Src.stop(nowT + 0.02);
    } catch (_) {}
    window._active808Src = null;
    window._active808Gain = null;
  }
  // 2. Vide la file temps réel et remet la tête de lecture sur le temps 1
  if (Array.isArray(window._rtQueue)) window._rtQueue.length = 0;
  if (typeof step !== 'undefined') step = 0;
  if (typeof bar !== 'undefined') bar = 0;
  if (typeof secIdx !== 'undefined') secIdx = 0;
  if (typeof nextTime !== 'undefined' && typeof ctx !== 'undefined' && ctx) {
    nextTime = ctx.currentTime + 0.05;
  }
}


window._ds808Logic = window._ds808Logic || 'EMOT'; // 'PEDAL' | 'EMOT' | 'FOLLOW'
// === SOURCE DE VÉRITÉ HARMONIQUE UNIQUE (MEMPHIS COLD CINEMATIC TRAP) ===
window.getBarHarmony = function (c8, bNum) {
  const sc = (st && st.key && Array.isArray(st.key.sc) && st.key.sc.length >= 5)
    ? st.key.sc
    : [0, 2, 3, 5, 7, 8, 10];
  const len = sc.length;
  const progDegs = (c8 && Array.isArray(c8.degProg) && c8.degProg.length === 4)
    ? c8.degProg
    : ((bNum >= 8 && Math.floor(bNum / 8) % 2 === 1) ? [0, 5, 3, 4] : [0, 0, 5, 4]);
  const barIn4 = ((bNum % 4) + 4) % 4;
  const degIdx = ((progDegs[barIn4] % len) + len) % len;
  const rawSemi = sc[degIdx];
  // Descente naturelle d'octave pour ♭VI / v / VII afin que la 808 reste lourde et sombre
  const semiShift = rawSemi > 6 ? rawSemi - 12 : rawSemi;
  const chordDegs = [degIdx, (degIdx + 2) % len, (degIdx + 4) % len];
  return {
    degIdx,
    semiShift,
    rawSemi,
    chordDegs,
    isBreakBar: (bNum >= 4 && barIn4 === 3),
    isTensionBar: (barIn4 === 2 || barIn4 === 3)
  };
};
window.snapDegToChord = function (d, chordDegs, scLen) {
  if (!chordDegs || !chordDegs.length || d < 0) return d;
  const oct = Math.floor(d / scLen);
  const pc = ((d % scLen) + scLen) % scLen;
  if (chordDegs.includes(pc)) return d;
  let best = chordDegs[0], bestDist = 99;
  for (let i = 0; i < chordDegs.length; i++) {
    const c = chordDegs[i];
    const dist = Math.min(Math.abs(pc - c), scLen - Math.abs(pc - c));
    if (dist < bestDist) { bestDist = dist; best = c; }
  }
  return oct * scLen + best;
};

function get808EmoShift(c8, bNum) {
  const mode = window._ds808Logic || 'EMOT';
  if (mode === 'PEDAL') return 0;
  if (mode === 'EMOT') return [0, 0, -4, -5][bNum % 4];
  if (c8 && Array.isArray(c8.prog) && c8.prog.length === 4) return c8.prog[bNum % 4];
  return [0, 0, -4, -5][bNum % 4];
}

function ensureExtraState() {
  if (typeof st.introHats !== 'boolean') st.introHats = true;
  if (typeof st === 'undefined' || !st) return;
  if (!st.banks) st.banks = {};
  if (!st.banks.WAVE) st.banks.WAVE = Array.of({ name: 'Nuit I-bVI', mode: 'minor' });
  if (!st.vol) st.vol = {};
  if (st.vol.WAVE === undefined) st.vol.WAVE = 0.72;
  if (!st.page) st.page = 'MAIN';
  if (!st.libTab) st.libTab = 'MEL';
  if (!st.melCfg) st.melCfg = { style: 'NOIR', inst: 'FLUTE', play: 'SEUL', inv: 0 };
  if (st.padTone === undefined) st.padTone = 0.55;
  if (st.padHold === undefined) st.padHold = true;
  if (st.doorTag === undefined) st.doorTag = false;
  if (st.human === undefined) st.human = 0.65;
  if (!st.fxCfg) st.fxCfg = { drive: 0.44, rev: 0.14, dlyTime: 0.16, dlyFb: 0.20, dlyLp: 1500, subCut: 220 };
}
const semi = (base, st) => +(base * Math.pow(2, st / 12)).toFixed(2);
const pick = (arr) => arr.at(Math.floor(Math.random() * arr.length));

const KEYS = Array.of(
  { name: 'Bbm', mode: 'Phrygien', notes: 'Bb B Db Eb F Gb Ab', root: 58.27, bpm: 130, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'Gm', mode: 'Harmonique', notes: 'G A Bb C D Eb F#', root: 49.0, bpm: 149, sc: Array.of(0, 2, 3, 5, 7, 8, 11) },
  { name: 'Fm', mode: 'Phrygien', notes: 'F Gb Ab Bb C Db Eb', root: 43.65, bpm: 136, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'C#m', mode: 'Harmonique', notes: 'C# D# E F# G# A C', root: 69.3, bpm: 126, sc: Array.of(0, 2, 3, 5, 7, 8, 11) },
  { name: 'Dm', mode: 'Phrygien', notes: 'D Eb F G A Bb C', root: 73.42, bpm: 134, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'Em', mode: 'Harmonique', notes: 'E F# G A B C D#', root: 82.41, bpm: 138, sc: Array.of(0, 2, 3, 5, 7, 8, 11) },
  { name: 'Abm', mode: 'Phrygien', notes: 'Ab A B Db Eb E Gb', root: 51.91, bpm: 128, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'Bm', mode: 'Harmonique', notes: 'B C# D E F# G Bb', root: 61.74, bpm: 142, sc: Array.of(0, 2, 3, 5, 7, 8, 11) }
);
const P808 = Array.of(
  { name: 'Glock Long', mood: 's', st: Array.of(0, 10), off: Array.of(0, 1), sl: 10 },
  { name: 'Memphis Sub', mood: 's', st: Array.of(0, 7, 10), off: Array.of(0, 0, 3), sl: 10 },
  { name: 'Cash Punch', mood: 'd', st: Array.of(0, 6, 10, 13), off: Array.of(0, 0, 1, 0), sl: 13 },
  { name: 'Creep Walk', mood: 'd', st: Array.of(0, 3, 8, 11), off: Array.of(0, 1, 0, 7), sl: 11 },
  { name: 'Shadow Drop', mood: 's', st: Array.of(0, 12), off: Array.of(0, 3), sl: 12 },
  { name: 'Alley Bounce', mood: 'd', st: Array.of(0, 4, 7, 10, 14), off: Array.of(0, 0, 1, 3, 1), sl: 14 },
  { name: 'Diamant Sub', mood: 's', st: Array.of(0, 8, 14), off: Array.of(0, 0, 1), sl: 14 },
  { name: 'Picasso Glide', mood: 's', st: Array.of(0, 6, 12), off: Array.of(0, 1, 0), sl: 12 },
  { name: 'Scalpel 808', mood: 'd', st: Array.of(0, 3, 10, 15), off: Array.of(0, 0, 1, 0), sl: 15 },
  { name: 'Givre Drop', mood: 's', st: Array.of(0, 10, 15), off: Array.of(0, 0, 1), sl: 15 },
  { name: 'Carbone Slide', mood: 'd', st: Array.of(0, 7, 11, 14), off: Array.of(0, 1, 0, 3), sl: 14 },
  { name: 'Nuit Froide', mood: 's', st: Array.of(0, 4, 12), off: Array.of(0, 0, 0), sl: 12 }
);
const PBEAT = Array.of(
  { name: 'Cold Space', mood: 's', hats: Array.of(0, 2, 4, 6, 8, 10, 12, 14), rolls: Array.of(15) },
  { name: 'Late Roll', mood: 's', hats: Array.of(0, 2, 4, 6, 8, 10, 12, 14, 15), rolls: Array.of(14) },
  { name: 'Triplet Hat', mood: 'd', hats: Array.of(0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15), rolls: Array.of(3, 11, 15) },
  { name: 'Hard Memphis', mood: 'd', hats: Array.of(0, 1, 2, 4, 6, 7, 8, 10, 12, 14, 15), rolls: Array.of(7, 15) },
  { name: 'Surgical Space', mood: 's', hats: Array.of(0, 4, 6, 8, 12, 14), rolls: Array.of(14) },
  { name: 'Glass Triplet', mood: 's', hats: Array.of(0, 2, 4, 6, 8, 10, 11, 12, 14), rolls: Array.of(11) },
  { name: 'Diamant Pulse', mood: 's', hats: Array.of(0, 2, 6, 8, 10, 14, 15), rolls: Array.of(15) },
  { name: 'Ice Stutter', mood: 'd', hats: Array.of(0, 1, 2, 6, 8, 9, 10, 14, 15), rolls: Array.of(1, 9, 15) },
  { name: 'Picasso Crisp', mood: 'd', hats: Array.of(0, 2, 3, 6, 8, 10, 12, 13, 14), rolls: Array.of(3, 13) },
  { name: 'Zero Heat', mood: 's', hats: Array.of(0, 4, 8, 12, 15), rolls: Array.of(15) }
);
const PMEL = Array.of(
  { name: 'Alley Bell', mode: 'Phrygien', deg: Array.of(0, -1, 1, -1, 0, -1, 4, -1, 0, -1, 1, -1, 2, -1, 1, -1) },
  { name: 'Crypt Loop', mode: 'Phrygien', deg: Array.of(0, -1, -1, 1, 0, -1, 2, -1, 1, -1, 0, -1, 4, -1, -1, -1) },
  { name: 'Iron Tension', mode: 'Harmonique', deg: Array.of(0, -1, 2, -1, 4, -1, 5, -1, 4, -1, 2, -1, 6, -1, 0, -1) },
  { name: 'Night Chime', mode: 'Harmonique', deg: Array.of(0, -1, 4, -1, 1, -1, 4, -1, 0, -1, 2, -1, 1, -1, -1, -1) },
  { name: 'Diamant Noir', mode: 'Phrygien', deg: Array.of(0, -1, -1, 4, -1, -1, 1, -1, 0, -1, -1, -1, 5, -1, 4, -1) },
  { name: 'Picasso Glass', mode: 'Harmonique', deg: Array.of(4, -1, 0, -1, 4, -1, 1, -1, 4, -1, 2, -1, 6, -1, 0, -1) },
  { name: 'Scalpel Cut', mode: 'Phrygien', deg: Array.of(0, -1, -1, 1, -1, -1, 0, -1, -1, 4, -1, -1, 1, -1, -1, -1) },
  { name: 'Chambre Froide', mode: 'Phrygien', deg: Array.of(0, -1, -1, -1, 5, -1, 4, -1, 0, -1, -1, -1, 1, -1, 0, -1) },
  { name: 'Carbone V', mode: 'Harmonique', deg: Array.of(0, -1, 4, -1, -1, -1, 4, -1, 6, -1, -1, -1, 0, -1, 4, -1) },
  { name: 'Givre 2AM', mode: 'Phrygien', deg: Array.of(4, -1, -1, 2, -1, 1, -1, 0, -1, -1, 4, -1, 1, -1, 0, -1) },
  { name: 'Lame Grise', mode: 'Harmonique', deg: Array.of(0, -1, -1, 6, 0, -1, -1, -1, 2, -1, -1, 6, 0, -1, -1, -1) },
  { name: 'Balle Froide', mode: 'Phrygien', deg: Array.of(1, -1, 0, -1, -1, -1, 1, -1, 0, -1, 1, -1, 4, -1, 0, -1) },
  { name: 'Marbre Noir', mode: 'Harmonique', deg: Array.of(0, -1, 2, -1, 4, -1, -1, 6, 4, -1, -1, 2, 6, -1, 0, -1) },
  { name: 'Ice Drill', mode: 'Phrygien', deg: Array.of(0, -1, 1, -1, 0, -1, 5, -1, 4, -1, -1, 1, 0, -1, -1, 4) },
  { name: 'Zero Chaleur', mode: 'Harmonique', deg: Array.of(0, -1, -1, -1, -1, -1, 4, -1, 6, -1, -1, -1, 0, -1, -1, -1) },
  { name: 'Vitre Teintée', mode: 'Phrygien', deg: Array.of(2, -1, -1, 4, -1, -1, 1, -1, 0, -1, -1, 2, -1, 1, -1, -1) }
);
const PFX = Array.of(
  { name: 'Ice Vault', drive: 0.35, rev: 0.28 },
  { name: 'Dirty Tape', drive: 0.65, rev: 0.22 },
  { name: 'Raw Sub', drive: 0.85, rev: 0.14 },
  { name: 'Hollow Room', drive: 0.45, rev: 0.42 },
  { name: 'Glacial Dry', drive: 0.22, rev: 0.12 },
  { name: 'Diamant Chamber', drive: 0.40, rev: 0.34 },
  { name: 'Surgical Tape', drive: 0.55, rev: 0.10 },
  { name: 'Cryo Sub', drive: 0.72, rev: 0.18 }
);
const STRUCTURES = Array.of(
  {
    name: 'STR 1 · Classique',
    blocks: Array.of(
      { name: 'Intro', bars: 2, mode: 'LPF' },
      { name: 'Hook', bars: 4, mode: 'Full' },
      { name: 'Verse', bars: 8, mode: 'Light' },
      { name: 'Bridge', bars: 2, mode: 'Half' },
      { name: 'Hook', bars: 4, mode: 'Full' },
      { name: 'Verse', bars: 8, mode: 'Light' },
      { name: 'Outro', bars: 4, mode: 'LPF' }
    )
  },
  {
    name: 'STR 2 · Hook Direct',
    blocks: Array.of(
      { name: 'Hook', bars: 4, mode: 'Full' },
      { name: 'Verse', bars: 8, mode: 'Light' },
      { name: 'Break', bars: 2, mode: 'Half' },
      { name: 'Hook', bars: 8, mode: 'Full' },
      { name: 'Outro', bars: 2, mode: 'LPF' }
    )
  },
  {
    name: 'STR 3 · Memphis Tape',
    blocks: Array.of(
      { name: 'Intro', bars: 2, mode: 'LPF' },
      { name: 'Pre', bars: 2, mode: 'Half' },
      { name: 'Hook', bars: 8, mode: 'Full' },
      { name: 'Bridge', bars: 2, mode: 'LPF' },
      { name: 'Verse', bars: 4, mode: 'Light' },
      { name: 'Hook', bars: 4, mode: 'Full' },
      { name: 'Outro', bars: 2, mode: 'Half' }
    )
  },
  {
    name: 'STR 4 · Double Drop',
    blocks: Array.of(
      { name: 'Intro', bars: 4, mode: 'Half' },
      { name: 'Drop 1', bars: 4, mode: 'Full' },
      { name: 'Cut', bars: 2, mode: 'LPF' },
      { name: 'Drop 2', bars: 8, mode: 'Full' },
      { name: 'Verse', bars: 4, mode: 'Light' },
      { name: 'Outro', bars: 2, mode: 'LPF' }
    )
  }
);
const BARS = Array.of(2, 4, 8);
const MODES = Array.of('LPF', 'Full', 'Light', 'Half');
const PWAVE = Array.of(
  { name: 'Nuit I-bVI', mode: 'minor' },
  { name: 'Velours Mineur', mode: 'minor' },
  { name: 'Diamant Noir I-bII', mode: 'minor' },
  { name: 'Picasso Drone', mode: 'minor' },
  { name: 'Chambre Froide', mode: 'minor' },
  { name: 'Carbone Sub', mode: 'minor' },
  { name: 'Givre I-bVI', mode: 'minor' },
  { name: 'Salle Blanche', mode: 'minor' }
);
const LIB_MAP = { '808': P808, BEAT: PBEAT, MEL: PMEL, WAVE: PWAVE, FX: PFX };
const cloneSong = (idx) => STRUCTURES.at(idx).blocks.map((b) => ({ ...b }));

const st = {
  key: KEYS.at(0),
  bpm: 130,
  banks: {
    '808': Array.of(P808.at(0), P808.at(1)),
    BEAT: Array.of(PBEAT.at(0)),
    MEL: Array.of(PMEL.at(0)),
    FX: Array.of(PFX.at(0))
  },
  vol: { '808': 0.9, BEAT: 0.85, MEL: 0.72, FX: 0.7 },
  mute: new Set(['MEL']),
  solo: new Set(),
  lock: new Set(),
  strIdx: 0,
  song: cloneSong(0),
  keyOpen: false,
  libOpen: false,
  libTab: '808',
  songOpen: false
};
let ctx = null, eng = null, timer = null, playing = false;
let nextT = 0, step = 0, bar = 0, totalBars = 0, secIdx = 0;

const ledsEl = document.getElementById('leds');
for (let i = 0; i < 16; i++) {
  const d = document.createElement('div');
  d.className = 'led' + (i % 4 === 0 ? ' b' : '');
  ledsEl.appendChild(d);
}

const audible = (id) => !(st.vol && st.vol[id] === 0) && (st.solo.size > 0 ? st.solo.has(id) : !st.mute.has(id)); /* DS-ZERO */
const activeItem = (id, bNum) => st.banks[id].at(bNum % st.banks[id].length);

function openPage(pg, tab) {
  ensureExtraState();
  if (st.doorTag && eng && eng.door && sIdx === 0 && (bNum === 0 || (bar === 0 && /hook|drop/i.test(sec.name)))) {
    eng.door(t, 0.95);
  }
  st.page = pg;
  if (tab) st.libTab = tab;
  st.libOpen = pg === 'LIB';
  st.songOpen = false;
  st.keyOpen = false;
  render();
}
function openLib(tab) {
  st.libTab = tab;
  st.libOpen = true;
  st.songOpen = false;
  st.keyOpen = false;
  render();
}

function toggleBankItem(id, item) {
  const bank = st.banks[id];
  const idx = bank.indexOf(item);
  if (idx !== -1 && bank.length > 1) bank.splice(idx, 1);
  else if (idx === -1) {
    if (bank.length >= 4) bank.shift();
    bank.push(item);
  }
}

function buildBank(pool, count) {
  const res = Array.of();
  const copy = pool.slice();
  while (res.length < count && copy.length > 0) {
    res.push(copy.splice(Math.floor(Math.random() * copy.length), 1).at(0));
  }
  return res;
}

function rndTrack(id) {
  if (st.lock.has(id)) return;
  const count = Math.min(4, Math.max(1, st.banks[id].length));
  if (id === 'MEL') {
    const match = PMEL.filter((m) => m.mode === st.key.mode);
    st.banks.MEL = buildBank(match.length ? match : PMEL, count);
    return;
  }
  st.banks[id] = buildBank(LIB_MAP[id], count);
}

function rndHarmonyKey() {
  const others = KEYS.filter((k) => k !== st.key);
  st.key = pick(others.length ? others : KEYS);
  st.bpm = st.key.bpm;
  rndTrack('MEL');
  render();
}

function genAll() {
  const L = window._dsLocks || {};
  const keepMel = !!L.MEL && st.banks && st.banks.MEL && st.banks.MEL[0];
  const keep808 = !!L['808'] && st.banks && st.banks['808'] && st.banks['808'].length;
  const keepBeat = !!L.BEAT && st.banks && st.banks.BEAT && st.banks.BEAT[0];
  const keepWave = !!L.WAVE && st.banks && st.banks.WAVE && st.banks.WAVE[0];
  const keepFx = !!L.FX && st.banks && st.banks.FX && st.banks.FX[0];
  const keepKey = !!L.KEY && st.key;

  const savedKey = keepKey ? st.key : null;
  const savedBpm = keepKey ? st.bpm : null;
  const savedMelCfg = keepMel && st.melCfg ? JSON.parse(JSON.stringify(st.melCfg)) : null;
  const savedMel = keepMel ? st.banks.MEL : null;
  const saved808 = keep808 ? st.banks['808'] : null;
  const savedBeat = keepBeat ? st.banks.BEAT : null;
  const savedWave = keepWave ? st.banks.WAVE : null;
  const savedFx = keepFx ? st.banks.FX : null;
  const savedFxCfg = keepFx && st.fxCfg ? JSON.parse(JSON.stringify(st.fxCfg)) : null;

  window._last808Sig = (st.banks && st.banks['808'] && st.banks['808'][0] && Array.isArray(st.banks['808'][0].st))
    ? st.banks['808'].map((x) => (x.st || []).join('-')).join('|')
    : '';
  if (typeof flushOldNotesAndReset === 'function') flushOldNotesAndReset();

  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const prevMelSig = (st.banks && st.banks.MEL && st.banks.MEL[0] && Array.isArray(st.banks.MEL[0].deg))
    ? st.banks.MEL[0].deg.join(',')
    : '';

  // 1. KEY + BPM (si non verrouillés)
  if (!keepKey) {
    if (typeof KEYS !== 'undefined' && Array.isArray(KEYS) && KEYS.length) {
      const otherKeys = KEYS.length > 1 ? KEYS.filter((k) => !st.key || k.name !== st.key.name) : KEYS;
      st.key = pick(otherKeys.length ? otherKeys : KEYS);
    }
    const bpms = [120, 126, 130, 136, 140, 149];
    const otherBpms = bpms.filter((b) => b !== st.bpm);
    st.bpm = pick(otherBpms.length ? otherBpms : bpms);
  } else {
    st.key = savedKey;
    st.bpm = savedBpm;
  }

  // 2. MEL (si non verrouillée)
  if (!keepMel) {
    if (!st.melCfg) st.melCfg = { style: 'NOIR', inst: 'FLUTE', play: 'SEUL', inv: 0 };
    const soloInsts = ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'];
    const otherInsts = soloInsts.filter((x) => x !== st.melCfg.inst);
    st.melCfg.inst = pick(otherInsts.length ? otherInsts : soloInsts);
    st.melInst = st.melCfg.inst;
    st.melCfg.play = pick(['SEUL', 'CHORD']);
    st.melChord = st.melCfg.play === 'CHORD';
    st.melCfg.inv = pick([0, 1, 2]);
    st.melCfg.style = pick(['NOIR', 'DRILL', 'TRAP', 'CLOUD']);
    if (typeof generateHypnoticMel === 'function') {
      let m = null;
      for (let tries = 0; tries < 6; tries++) {
        m = generateHypnoticMel(null);
        if (!m || !Array.isArray(m.deg) || m.deg.join(',') !== prevMelSig) break;
      }
      if (m) st.banks.MEL = Array.of(m);
    }
  } else {
    st.banks.MEL = savedMel;
    if (savedMelCfg) { st.melCfg = savedMelCfg; st.melInst = savedMelCfg.inst; st.melChord = savedMelCfg.play === 'CHORD'; }
  }

  // 3. BEAT (si non verrouillé)
  if (!keepBeat) {
    if (typeof generateHypnoBeat === 'function') {
      const b = generateHypnoBeat(null);
      if (b) st.banks.BEAT = Array.of(b);
    } else if (typeof PBEAT !== 'undefined' && PBEAT.length) {
      st.banks.BEAT = Array.of(pick(PBEAT));
    }
  } else {
    st.banks.BEAT = savedBeat;
  }

  // 4. WAVE (si non verrouillé)
  if (!keepWave) {
    if (typeof generateHypnoWave === 'function') {
      const w = generateHypnoWave(null);
      if (w) st.banks.WAVE = Array.of(w);
    } else if (typeof PWAVE !== 'undefined' && PWAVE.length) {
      st.banks.WAVE = Array.of(pick(PWAVE));
    }
  } else {
    st.banks.WAVE = savedWave;
  }

  // 5. FX (si non verrouillé)
  if (!keepFx) {
    if (typeof PFX !== 'undefined' && Array.isArray(PFX) && PFX.length) {
      const fx = pick(PFX);
      st.banks.FX = Array.of(fx);
      if (st.fxCfg && fx) {
        if (typeof fx.rev === 'number') st.fxCfg.rev = fx.rev;
        if (typeof fx.drive === 'number') st.fxCfg.drive = fx.drive;
      }
    }
  } else {
    st.banks.FX = savedFx;
    if (savedFxCfg) st.fxCfg = savedFxCfg;
  }

  // 6. 808 (si non verrouillée) : timbre + structure 4 mesures harmonisée à MEL
  if (!keep808) {
    window._ds808Kind = pick(['LONG', 'DIST', 'LONG', 'SUB', 'PUNCH']);
    if (typeof match808WithAll === 'function') match808WithAll();
  } else {
    st.banks['808'] = saved808;
  }

  // 7. Synchro des têtes P*[0]
  if (st.banks) {
    if (st.banks.MEL && st.banks.MEL[0] && typeof PMEL !== 'undefined' && PMEL.length) PMEL[0] = st.banks.MEL[0];
    if (st.banks['808'] && st.banks['808'][0] && typeof P808 !== 'undefined' && P808.length) P808[0] = st.banks['808'][0];
    if (st.banks.BEAT && st.banks.BEAT[0] && typeof PBEAT !== 'undefined' && PBEAT.length) PBEAT[0] = st.banks.BEAT[0];
    if (st.banks.WAVE && st.banks.WAVE[0] && typeof PWAVE !== 'undefined' && PWAVE.length) PWAVE[0] = st.banks.WAVE[0];
    if (st.banks.FX && st.banks.FX[0] && typeof PFX !== 'undefined' && PFX.length) PFX[0] = st.banks.FX[0];
  }

  if (typeof render === 'function') render();
  if (typeof renderFullPages === 'function' && st.page && st.page !== 'MAIN') renderFullPages();
  if (typeof showDsToast === 'function') {
    const lockedCount = Object.values(L).filter(Boolean).length;
    const tag = (st.key && st.key.name ? st.key.name : '') + ' · ' + st.bpm + ' BPM · ' + st.melCfg.inst + (lockedCount ? ' · 🔒' + lockedCount : '');
    showDsToast('⚡ ' + tag);
  }
}

window._genAllBusy = false;
function runGenAllWithStatus(btn) {
  if (window._genAllBusy || window._hypnoBusy) return;
  window._genAllBusy = true;
  const origText = btn ? btn.textContent : '';
  const origBg = btn ? btn.style.background : '';
  const origBorder = btn ? btn.style.borderColor : '';
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = '0.6';
    btn.style.pointerEvents = 'none';
    btn.textContent = '⏳ EN COURS...';
    btn.style.background = '#7f1d1d';
    btn.style.borderColor = '#ef4444';
  }
  requestAnimationFrame(() => {
    setTimeout(() => {
      try {
        genAll();
      } finally {
        window._genAllBusy = false;
        if (btn) {
          btn.disabled = false;
          btn.style.opacity = '';
          btn.style.pointerEvents = '';
          btn.textContent = origText || 'GEN';
          btn.style.background = origBg;
          btn.style.borderColor = origBorder;
        }
      }
    }, 25);
  });
}

function schedule(sIdx, t, bNum) {
  const sec = st.song.at(secIdx);
  const cur8 = activeItem('808', bNum);
  const curB = activeItem('BEAT', bNum);
  const curM = activeItem('MEL', bNum);
  const curF = activeItem('FX', bNum);
  const fxOn = audible('FX');
  if (eng) eng.revGain.gain.setValueAtTime(fxOn ? (st.fxCfg ? st.fxCfg.rev : curF.rev) * st.vol.FX : 0.0, t);
  const dark = sec.mode === 'LPF' && fxOn;
  const half = sec.mode === 'Half' && fxOn;
  const full = sec.mode === 'Full';
  const light = sec.mode === 'Light';
  const isIntro = /intro/i.test(sec.name);
  if (!window._rtQueue) window._rtQueue = [];
  window._rtQueue.push({ t, sIdx, bar: (typeof bar !== 'undefined' ? bar : 0), secIdx: (typeof secIdx !== 'undefined' ? secIdx : 0), bNum });
  if (window._rtQueue.length > 96) window._rtQueue.splice(0, window._rtQueue.length - 96);
  const isBreakBar = (bNum >= 4 && bNum % 4 === 3);
  const preDropCut = sIdx >= 12 && bar === sec.bars - 1 && /intro|bridge|break|cut|pre/i.test(sec.name);

  if (audible('808') && (full || light)) {
    const pos = cur8.st.indexOf(sIdx);
    if (pos !== -1) {
      const _H8 = window.getBarHarmony(cur8, bNum);
      const _rawOff = cur8.off.at(pos) || 0;
      const _octJump = (_rawOff >= 10) ? 12 : (_rawOff <= -10 ? -12 : 0);
      const D = cur8.ds;
      const f = semi(st.key.root, D ? D.n[pos] : _H8.semiShift + _octJump);
      const sl = D ? (D.g[pos] === null ? 0 : semi(st.key.root, D.g[pos])) : ((sIdx === cur8.sl && _H8.isTensionBar) ? semi(f, 12) : 0);
      const len = D ? D.d[pos] * (60 / st.bpm / 4) * (sl ? 1 : Math.max(0.5, Math.min(2.5, f / 55))) : 0.72;
      eng.bass(t, f, sl, len, fxOn ? (st.fxCfg ? st.fxCfg.drive : curF.drive) : 0.35, st.vol['808']);
      if (!curB.kick && !isIntro && (sIdx === 0 || full) && !preDropCut) eng.kick(Math.max(0, t + hJitter(2.0)), hVel(st.vol.BEAT, 0.06));
    }
  }
      /* alwaysDryTransHat */
    const _isTransLive = (typeof bar !== 'undefined' && sec && bar === sec.bars - 1 && secIdx < st.song.length - 1);
    if (_isTransLive && audible('BEAT') && eng && eng.hat && (sIdx === 14 || sIdx === 15)) {
      const _s16tr = 60 / (st.bpm || 120) / 4;
      if (sIdx === 14) {
        eng.hat(Math.max(0, t), hVel(st.vol.BEAT * 0.68, 0.05));
      } else {
        eng.hat(Math.max(0, t), hVel(st.vol.BEAT * 0.86, 0.04));
        eng.hat(Math.max(0, t + _s16tr * 0.5), hVel(Math.min(1.0, st.vol.BEAT * 1.0), 0.03));
      }
    }
    if (audible('BEAT') && (full || light || (isIntro && st.introHats !== false))) {
    if (sIdx === 8 && !isIntro && !preDropCut) eng.clap(t + hSnarePocket(), hVel(st.vol.BEAT, 0.07));
      if (!isIntro && !preDropCut && bNum >= 7 && bNum % 8 === 7 && sIdx === 15) {
        eng.clap(Math.max(0, t), hVel(st.vol.BEAT * 0.34, 0.06)); // ghostClapBreak
      }
    if (curB.kick && !isIntro && !preDropCut && curB.kick.includes(sIdx)) eng.kick(Math.max(0, t + hJitter(2.0)), hVel(st.vol.BEAT, 0.06));
    const hats = (light || isIntro) ? PBEAT.at(0).hats : curB.hats;
    if (hats.includes(sIdx) && !preDropCut) eng.hat(Math.max(0, t + hSwing(sIdx) + hJitter(4)), hVel(st.vol.BEAT * (sIdx % 4 === 0 ? 1.0 : (sIdx % 2 === 0 ? 0.78 : 0.56)), 0.14));
    if (full && curB.rolls.includes(sIdx)) {
      const sub = (60 / st.bpm / 4) / 3;
      if (!preDropCut) {
        eng.hat(Math.max(0, t + sub + hSwing(sIdx) + hJitter(2)), hVel(st.vol.BEAT * 0.70, 0.12));
        eng.hat(Math.max(0, t + sub * 2 + hSwing(sIdx) + hJitter(2)), hVel(st.vol.BEAT * 0.48, 0.14));
      }
    }
  }
  ensureExtraState();
  if (!isIntro && sIdx === 0 && audible('WAVE') && eng && eng.pad) {
      const _HW = window.getBarHarmony(cur8, bNum);
      const _wFreq = semi(st.key.root * 2, _HW.semiShift);
      // Break/rebuild : sur la 4e mesure (isBreakBar), la wave coupe plus court et respire
      const _wDur = isBreakBar ? (60 / st.bpm) * 1.8 : (60 / st.bpm) * 3.6;
      const _wVol = isBreakBar ? st.vol.WAVE * 0.55 : st.vol.WAVE;
      const _wItem = activeItem('WAVE', bNum); eng.pad(t, _wFreq, _wDur, _wVol, bNum, window._dsChord(_wItem, _HW.degIdx), _wItem && _wItem.style);
    }
  if (fxOn && eng && eng.fxHit && sIdx === 12 && bNum % 4 === 3) eng.fxHit(t, st.vol.FX);
  if (audible('MEL') && (!half || sIdx % 2 === 0)) {
    const _dRaw = curM.deg.at(half ? sIdx / 2 : sIdx);
    if (_dRaw >= 0) {
      const mul = half ? 2 : 4, sc = st.key.sc;
      const _HM = window.getBarHarmony(cur8, bNum);
      const d = (sIdx === 0 || sIdx === 8) ? window.snapDegToChord(_dRaw, _HM.chordDegs, sc.length) : _dRaw;
      const _curI = (st.melCfg && st.melCfg.inst) || 'FLUTE';
      const f = semi(st.key.root * mul, sc.at(d % sc.length)) * (window._dsAutoOctFactor ? window._dsAutoOctFactor(_curI) : 1.0);
      const inst = _curI;
      const mVel = (sIdx === 0 ? 1.0 : (sIdx % 4 === 0 ? 0.86 : 0.72));
      const pv = (freq, g, strum = 0) => {
        const tm = Math.max(ctx ? ctx.currentTime + 0.004 : 0, t + hJitter(8) + strum * hAmt());
        const _melSecBoost = (isIntro || light || /break|bridge|outro/i.test(sec.name)) ? 2.65 : 1.0;
        const vg = hVel(Math.min(1.5, st.vol.MEL * g * mVel * _melSecBoost), 0.14);
        if (eng.melInst) eng.melInst((st.melCfg && st.melCfg.inst) || 'FLUTE', tm, freq, dark, vg); else eng.bell(tm, freq, dark, vg);
      };
      pv(f, 1.0, 0);
      if (sIdx === 0 && f > 180) pv(f * 0.5, 0.22, 0.012); // ombre octave grave
      const playMode = st.melCfg ? st.melCfg.play : 'SEUL';
      const inv = st.melCfg ? st.melCfg.inv : 0;
      const _raw3 = d + 2 + inv;
      const _raw5 = d + 4 + inv;
      const d3 = _raw3 % sc.length;
      const d5 = _raw5 % sc.length;
      const _oct3 = Math.floor(_raw3 / sc.length) * 12;
      const _oct5 = Math.floor(_raw5 / sc.length) * 12;
      if ((playMode === 'CHORD' || st.melChord) && (sIdx % 4 === 0)) {
        pv(semi(st.key.root * mul, sc.at(d3) + _oct3), 0.30, 0.018);
        pv(semi(st.key.root * mul, sc.at(d5) + _oct5), 0.24, 0.034);
      } else if (playMode === 'ARP') {
        const arpPick = (sIdx % 3 === 1) ? d3 : (sIdx % 3 === 2 ? d5 : d % sc.length);
        pv(semi(st.key.root * mul * 2, sc.at(arpPick)), 0.55);
      } else if (playMode === 'HOLD' && (sIdx === 0 || sIdx === 8) && eng && eng.pad) {
        eng.pad(t, f * 0.5, (60 / st.bpm) * 2.0, st.vol.MEL * 0.65, bNum);
      }
    }
  }

  const delay = Math.max(0, (t - ctx.currentTime) * 1000);
  const tag = sec.name.toUpperCase();
  setTimeout(() => {
    const lc = ledsEl.children; for (let li = 0; li < lc.length; li++) lc[li].classList.toggle('on', li === sIdx);
    document.getElementById('secTag').textContent = tag;
  }, delay);
}

function pump() {
  while (nextT < ctx.currentTime + 0.45) {
    schedule(step, nextT, totalBars);
    nextT += 60 / st.bpm / 4;
    step = (step + 1) % 16;
    if (step === 0) {
      totalBars += 1;
      if (++bar >= st.song.at(secIdx).bars) {
        bar = 0;
        secIdx = (secIdx + 1) % st.song.length;
        if (st.songOpen) setTimeout(() => render(), 0);
      }
    }
  }
}
function render() {
  setTimeout(() => { if (typeof renderNowPlayingHome === 'function') renderNowPlayingHome(); }, 0);
  setTimeout(() => { if (typeof updateMixLiveBar === 'function') updateMixLiveBar(); }, 0);
  ensureExtraState();
  document.getElementById('bpmBtn').textContent = st.bpm + ' BPM';
  const kBtn = document.getElementById('keyBtn');
  kBtn.textContent = st.key.name;
  kBtn.classList.toggle('on', st.keyOpen);
  document.getElementById('libBtn').classList.toggle('on', st.libOpen);
  document.getElementById('songBtn').classList.toggle('on', st.songOpen);

  const box = document.getElementById('cards');
  box.innerHTML = '';
  Array.of(
    { id: '808', c: '#ef4444' },
    { id: 'BEAT', c: '#dc2626' },
    { id: 'MEL', c: '#dc2626' },
    { id: 'WAVE', c: '#06b6d4' },
    { id: 'FX', c: '#e2e8f0' }
  ).forEach((d) => {
    const bank = st.banks[d.id];
    const card = document.createElement('div');
    card.className = 'card' + (audible(d.id) ? '' : ' off');
    card.style.setProperty('--c', d.c);
    const hd = document.createElement('div');
    hd.className = 'chd';
    const nm = document.createElement('span');
    nm.className = 'cname'; nm.textContent = d.id;
    nm.onclick = () => openPage(d.id === 'WAVE' ? 'PAD' : 'LIB', d.id);
    const pt = document.createElement('span');
    pt.className = 'cpat'; pt.textContent = bank.length + '/4 · ' + bank.at(0).name;
    pt.onclick = () => openPage(d.id === 'WAVE' ? 'PAD' : 'LIB', d.id);
    const rn = document.createElement('button');
    rn.type = 'button'; rn.className = 'mini'; rn.textContent = '🎲';
    rn.onclick = () => { rndTrack(d.id); render(); };
    const lk = document.createElement('button');
    lk.type = 'button'; lk.className = 'mini lk' + (st.lock.has(d.id) ? ' on' : '');
    lk.innerHTML = window._dsLkSvg(st.lock.has(d.id));
    lk.onclick = () => {
      if (st.lock.has(d.id)) st.lock.delete(d.id);
      else st.lock.add(d.id);
      render();
    };
    const m = document.createElement('button');
    m.type = 'button'; m.className = 'mini m' + (st.mute.has(d.id) ? ' on' : '');
    m.textContent = 'M';
    m.onclick = () => {
      if (st.mute.has(d.id)) st.mute.delete(d.id);
      else st.mute.add(d.id);
      render();
    };
    const s = document.createElement('button');
    s.type = 'button'; s.className = 'mini s' + (st.solo.has(d.id) ? ' on' : '');
    s.textContent = 'S';
    s.onclick = () => {
      if (st.solo.has(d.id)) st.solo.delete(d.id);
      else st.solo.add(d.id);
      render();
    };
    hd.append(nm, pt, rn, lk, m, s);
    const sl = document.createElement('input');
    sl.type = 'range'; sl.className = 'slider'; sl.min = 0; sl.max = 100;
    sl.value = Math.round(st.vol[d.id] * 100);
    sl.oninput = () => { st.vol[d.id] = Number(sl.value) / 100; };
    card.append(hd, sl);
    if (d.id === 'MEL') {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:6px;margin-top:6px;align-items:center;';
      const insts = Array.of('COWBELL', 'TAPE_KEYS', 'PIANO', 'PLUCK', 'KEYS', 'OPERA', 'ORGAN', 'STACC', 'STRINGS', 'CELLO', 'FLUTE');
      const curInst = 'FLUTE';
      const ib = document.createElement('button');
      ib.type = 'button'; ib.className = 'mini'; ib.textContent = 'INST: ' + curInst;
      ib.onclick = () => { st.melInst = insts.at((insts.indexOf(curInst) + 1) % insts.length); render(); };
      const cb = document.createElement('button');
      cb.type = 'button'; cb.className = 'mini' + (st.melChord ? ' on' : '');
      cb.textContent = 'ACCORD: ' + (st.melChord ? 'ON' : 'OFF');
      cb.onclick = () => { st.melChord = !st.melChord; render(); };
      row.append(ib, cb);
      card.appendChild(row);
    }
    box.appendChild(card);
  });
  const kb = document.getElementById('keyBox');
  kb.classList.toggle('open', st.keyOpen);
  kb.innerHTML = '';
  if (st.keyOpen) {
    const kh = document.createElement('div');
    kh.className = 'shead';
    const kt = document.createElement('span');
    kt.textContent = 'Tonalités & Gammes';
    const kr = document.createElement('button');
    kr.type = 'button'; kr.className = 'mini';
    kr.textContent = '🎲 Harmonieux';
    kr.onclick = rndHarmonyKey;
    kh.append(kt, kr);
    const tbl = document.createElement('table');
    tbl.className = 'ktable';
    tbl.innerHTML = '<thead><tr><th>Clé</th><th>Mode</th><th>Notes</th><th>BPM</th></tr></thead>';
    const tb = document.createElement('tbody');
    KEYS.forEach((k) => {
      const tr = document.createElement('tr');
      if (k === st.key) tr.className = 'on';
      tr.innerHTML = '<td>' + k.name + '</td><td>' + k.mode + '</td><td>' + k.notes + '</td><td>' + k.bpm + '</td>';
      tr.onclick = () => { st.key = k; st.bpm = k.bpm; rndTrack('MEL'); render(); };
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    kb.append(kh, tbl);
  }

  const lb = document.getElementById('libBox');
  lb.classList.toggle('open', st.libOpen);
  lb.innerHTML = '';
  if (st.libOpen) {
    const autoMixBar = document.createElement('div');
    autoMixBar.style.cssText = 'background:#050505;border:1px solid #1f0a0a;padding:6px;margin-bottom:6px;display:flex;flex-direction:column;gap:5px;font-family:monospace;';

    const amHead = document.createElement('div');
    amHead.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;';
    const amTitle = document.createElement('span');
    amTitle.style.cssText = 'font-size:9px;color:#b91c1c;letter-spacing:0.1em;font-weight:700;';
    amTitle.textContent = 'AUTO-MIX';

    const amBtns = document.createElement('div');
    amBtns.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;';

    const applyMixPreset = (mode) => {
      if (!st.vol) st.vol = {};
      const styleName = String(st.style || st.activeStyle || 'MEMPHIS').toUpperCase();
      let pset;
      if (mode === '808+') {
        pset = { '808': 0.84, BEAT: 0.90, MEL: 0.82, WAVE: 0.34, FX: 0.28 };
      } else if (mode === 'MEL+') {
        pset = { '808': 0.66, BEAT: 0.78, MEL: 1.04, WAVE: 0.54, FX: 0.40 };
      } else if (mode === 'SEC') {
        pset = { '808': 0.74, BEAT: 0.88, MEL: 0.90, WAVE: 0.30, FX: 0.14 };
      } else {
        if (styleName.includes('MAJESTY')) pset = { '808': 0.76, BEAT: 0.88, MEL: 1.00, WAVE: 0.56, FX: 0.45 };
        else if (styleName.includes('GLACIAL')) pset = { '808': 0.68, BEAT: 0.78, MEL: 0.96, WAVE: 0.62, FX: 0.55 };
        else if (styleName.includes('DRILL')) pset = { '808': 0.80, BEAT: 0.92, MEL: 0.86, WAVE: 0.36, FX: 0.30 };
        else pset = { '808': 0.72, BEAT: 0.86, MEL: 0.94, WAVE: 0.44, FX: 0.34 };
      }
      // Headroom anti-clip
      const sum = pset['808'] + pset.BEAT + pset.MEL + pset.WAVE;
      const scale = sum > 3.15 ? (3.15 / sum) : 1.0;
      Object.keys(pset).forEach((k) => {
        st.vol[k] = Math.round(pset[k] * (k === 'FX' ? 1.0 : scale) * 100) / 100;
      });
      if (typeof applyFxCfg === 'function') applyFxCfg();
      if (typeof render === 'function') render();
    };

    [['MF GEN', 'MF'], ['AUTO-MIX', 'AUTO'], ['808+', '808+'], ['MEL+', 'MEL+'], ['SEC', 'SEC']].forEach(([lbl, m]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = lbl;
      b.style.cssText = 'background:' + (m === 'AUTO' ? '#991b1b' : '#0a0a0a') + ';color:#f4f4f5;border:1px solid #3f0e0e;border-radius:0;padding:3px 7px;font-size:9px;font-family:monospace;font-weight:700;letter-spacing:0.06em;';
      b.onclick = () => { if (m === 'MF' && window.applyMafiosoBank) window.applyMafiosoBank(); else applyMixPreset(m); };
      amBtns.appendChild(b);
    });

    amHead.append(amTitle, amBtns);

    const amRead = document.createElement('div');
    amRead.style.cssText = 'font-size:9px;color:#a1a1aa;letter-spacing:0.04em;display:flex;justify-content:space-between;gap:4px;flex-wrap:wrap;';
    const vOf = (k, d) => Math.round(((st.vol && typeof st.vol[k] === 'number') ? st.vol[k] : d) * 100) + '%';
    amRead.textContent = '808 ' + vOf('808', 0.72) + ' · BEAT ' + vOf('BEAT', 0.86) + ' · MEL ' + vOf('MEL', 0.92) + ' · WAVE ' + vOf('WAVE', 0.42) + ' · FX ' + vOf('FX', 0.35);

    autoMixBar.append(amHead, amRead);
    lb.appendChild(autoMixBar);

    const tabs = document.createElement('div');
    tabs.className = 'dtabs';
    Array.of('808', 'BEAT', 'MEL', 'FX').forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = t + ' ' + st.banks[t].length + '/4';
      b.className = st.libTab === t ? 'on' : '';
      b.onclick = () => { st.libTab = t; render(); };
      tabs.appendChild(b);
    });
    if (st.libTab === 'FX') {
      const root = lb; /* DS-FX */
      const note = document.createElement('div');
      note.style.cssText = 'font-size:10px;color:#71717a;padding:2px 0 4px;letter-spacing:0.06em;';
      note.textContent = 'CLAP / HAT / 808 : 100% SEC · ÉCHO UNIQUEMENT SUR MEL / WAVE';
      root.appendChild(note);

      const pRow = document.createElement('div');
      pRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;';
      (typeof PFX !== 'undefined' ? PFX : []).forEach((fx) => {
        const b = document.createElement('button');
        b.type = 'button';
        const isOn = Math.abs(st.fxCfg.drive - fx.drive) < 0.02 && Math.abs(st.fxCfg.rev - fx.rev) < 0.02;
        b.className = 'mini' + (isOn ? ' on' : '');
        b.style.cssText = 'font-size:10px;padding:4px 8px;';
        b.textContent = fx.name;
        b.onclick = () => {
          st.fxCfg.drive = fx.drive;
          st.fxCfg.rev = fx.rev;
          st.banks.FX = Array.of(fx);
          applyFxCfg();
          if (typeof previewLibItem === 'function') previewLibItem('FX', fx);
          renderFullPages();
        };
        pRow.appendChild(b);
      });
      root.appendChild(pRow);

      const makeSlider = (label, min, max, step, val, fmt, onChange) => {
        const box = document.createElement('div');
        box.style.cssText = 'display:flex;flex-direction:column;gap:4px;padding:8px 10px;border:1px solid #2a1216;border-radius:8px;background:#0b0506;';
        const head = document.createElement('div');
        head.style.cssText = 'display:flex;justify-content:space-between;font-size:11px;color:#e4e4e7;letter-spacing:0.06em;';
        const lb = document.createElement('span');
        lb.textContent = label;
        const readout = document.createElement('span');
        readout.style.color = '#dc2626';
        readout.textContent = fmt(val);
        head.append(lb, readout);

        const inp = document.createElement('input');
        inp.type = 'range';
        inp.min = String(min);
        inp.max = String(max);
        inp.step = String(step);
        inp.value = String(val);
        inp.style.cssText = 'width:100%;accent-color:#dc2626;';
        inp.oninput = () => {
          const nv = parseFloat(inp.value);
          readout.textContent = fmt(nv);
          onChange(nv);
          applyFxCfg();
        };
        box.append(head, inp);
        return box;
      };

      const panel = document.createElement('div');
      panel.style.cssText = 'display:grid;grid-template-columns:1fr;gap:6px;';
      panel.appendChild(makeSlider('DRIVE 808', 0, 1, 0.01, st.fxCfg.drive, (v) => Math.round(v * 100) + '%', (v) => { st.fxCfg.drive = v; }));
      panel.appendChild(makeSlider('SUB CUT 808', 90, 260, 1, st.fxCfg.subCut, (v) => Math.round(v) + ' Hz', (v) => { st.fxCfg.subCut = v; }));
      panel.appendChild(makeSlider('MIX ÉCHO (MEL/WAVE)', 0, 0.6, 0.01, st.fxCfg.rev, (v) => Math.round(v * 100) + '%', (v) => { st.fxCfg.rev = v; }));
      panel.appendChild(makeSlider('TEMPS ÉCHO', 0.06, 0.38, 0.01, st.fxCfg.dlyTime, (v) => Math.round(v * 1000) + ' ms', (v) => { st.fxCfg.dlyTime = v; }));
      panel.appendChild(makeSlider('FEEDBACK ÉCHO', 0, 0.55, 0.01, st.fxCfg.dlyFb, (v) => Math.round(v * 100) + '%', (v) => { st.fxCfg.dlyFb = v; }));
      panel.appendChild(makeSlider('HUMANIZE (GROOVE)', 0, 1, 0.01, st.human, (v) => Math.round(v * 100) + '%', (v) => { st.human = v; }));
      panel.appendChild(makeSlider('FILTRE ÉCHO (LPF)', 500, 4000, 50, st.fxCfg.dlyLp, (v) => Math.round(v) + ' Hz', (v) => { st.fxCfg.dlyLp = v; }));
      root.appendChild(panel);

      const testBtn = document.createElement('button');
      testBtn.type = 'button';
      testBtn.textContent = '▶ TEST FX';
      testBtn.style.cssText = 'margin-top:6px;padding:10px;border:1px solid #dc2626;border-radius:8px;background:#18181b;color:#dc2626;font-size:12px;letter-spacing:0.1em;';
      testBtn.onclick = () => {
        if (typeof previewLibItem === 'function') previewLibItem('FX', { drive: st.fxCfg.drive, rev: st.fxCfg.rev });
        setTimeout(applyFxCfg, 20);
      };
      root.appendChild(testBtn);
      return;
    }
    const list = document.createElement('div');
    list.className = 'vlist';
    const bank = st.banks[st.libTab];
    LIB_MAP[st.libTab].forEach((item) => {
      const slot = bank.indexOf(item);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = (slot !== -1 ? (slot + 1) + ' · ' : '') + item.name;
      b.className = slot !== -1 ? 'on' : '';
      b.onclick = () => { toggleBankItem(st.libTab, item); render(); };
      list.appendChild(b);
    });
    lb.append(tabs, list);
  }

  const sb = document.getElementById('songBox');
  let ebBar = document.getElementById('dsExpBar');
  if (!ebBar) {
    ebBar = document.createElement('div');
    ebBar.id = 'dsExpBar';
    ebBar.style.cssText = 'display:flex;justify-content:flex-end;margin:6px 0;';
    const eb = document.createElement('button');
    eb.type = 'button'; eb.className = 'mini'; eb.textContent = 'EXPORT AUDIO';
    eb.onclick = async () => {
        const chosen = await askExportTitle('ds-' + st.bpm + 'bpm');
        if (chosen === null) return;
        eb.disabled = true; eb.textContent = 'RENDER...';
        try { await window.dsExportAudio(chosen); eb.textContent = 'SAVED'; }
        catch (err) { eb.textContent = 'ERR'; console.error(err); }
        setTimeout(() => { eb.disabled = false; eb.textContent = 'EXPORT AUDIO'; }, 1600);
      };
      ebBar.appendChild(eb);
    sb.parentElement.insertBefore(ebBar, sb);
  }
  const lbClose = document.getElementById('libBox');
  if (lbClose && st.page !== 'MAIN') lbClose.classList.remove('open');
  try { renderFullPages(); } catch (err) { console.error(err); }
  sb.classList.toggle('open', st.songOpen);
  sb.innerHTML = '';
  if (st.songOpen) {
    const sh = document.createElement('div');
    sh.className = 'shead';
    const title = document.createElement('span');
    title.textContent = STRUCTURES.at(st.strIdx).name;
    const sw = document.createElement('button');
    sw.type = 'button'; sw.className = 'mini';
    sw.textContent = '→ STR ' + (((st.strIdx + 1) % STRUCTURES.length) + 1);
    sw.onclick = () => {
      st.strIdx = (st.strIdx + 1) % STRUCTURES.length;
      st.song = cloneSong(st.strIdx);
      secIdx = 0; bar = 0; totalBars = 0;
      render();
    };
    sh.append(title, sw);
    sb.appendChild(sh);
    st.song.forEach((sec, i) => {
      const r = document.createElement('div');
      r.className = 'srow' + (playing && i === secIdx ? ' pl' : '');
      const sp = document.createElement('span');
      sp.textContent = sec.name;
      sp.style.cursor = 'pointer';
      sp.onclick = () => { secIdx = i; bar = 0; step = 0; render(); };
      r.appendChild(sp);
      BARS.forEach((n) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'mini'; b.textContent = n;
        b.style.borderColor = sec.bars === n ? '#dc2626' : '';
        b.onclick = () => { sec.bars = n; render(); };
        r.appendChild(b);
      });
      const md = document.createElement('button');
      md.type = 'button'; md.className = 'mini'; md.textContent = sec.mode;
      md.onclick = () => { sec.mode = MODES.at((MODES.indexOf(sec.mode) + 1) % MODES.length); render(); };
      r.appendChild(md);
      sb.appendChild(r);
    });
  }
}

document.getElementById('bpmBtn').onclick = () => {
  const list = Array.of(124, 130, 136, 142, 149);
  st.bpm = list.at((list.indexOf(st.bpm) + 1) % list.length);
  render();
};
document.getElementById('keyBtn').onclick = () => {
  st.keyOpen = !st.keyOpen;
  if (st.keyOpen) { st.libOpen = false; st.songOpen = false; }
  render();
};
document.getElementById('libBtn').onclick = () => { openPage(st.page === 'LIB' ? 'MAIN' : 'LIB'); return;
  st.libOpen = !st.libOpen;
  if (st.libOpen) { st.songOpen = false; st.keyOpen = false; }
  render();
};
document.getElementById('songBtn').onclick = () => {
  st.songOpen = !st.songOpen;
  if (st.songOpen) { st.libOpen = false; st.keyOpen = false; }
  render();
};
const _dsGenBtn = document.getElementById('gen'); if (_dsGenBtn) _dsGenBtn.onclick = function () { runGenAllWithStatus(this); };
document.getElementById('play').onclick = (e) => {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
  if (ctx.state === 'suspended') ctx.resume();
  if (!eng) eng = window.DSEngine.create(ctx);
  playing = !playing;
  e.target.textContent = playing ? 'STOP' : 'PLAY';
  e.target.classList.toggle('on', playing);
  if (playing) {
    secIdx = 0; bar = 0; totalBars = 0; step = 0; nextT = ctx.currentTime + 0.18;
    pump();
    timer = setInterval(pump, 60);
  } else {
    clearInterval(timer);
    Array.from(ledsEl.children).forEach((el) => el.classList.remove('on'));
  }
};

render();

window.dsExportAudio = async function (customName) {
    ensureExtraState();

    const sr = 44100, stepDur = 60 / st.bpm / 4;
    const totalBarsExp = st.song.reduce((sum, sec) => sum + (sec.bars || 0), 0) || 8;
    const totalSteps = totalBarsExp * 16;
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new Offline(2, Math.ceil(sr * (totalSteps * stepDur + 1.8)), sr);
    const oe = window.DSEngine.create(off);
    const fxOn = audible('FX');
    const cFx = st.fxCfg || { drive: 0.44, rev: 0.14, dlyTime: 0.16, dlyFb: 0.20, dlyLp: 1500, subCut: 220 };
    if (oe.dly) oe.dly.delayTime.setValueAtTime(cFx.dlyTime, 0);
    if (oe.dlyFb) oe.dlyFb.gain.setValueAtTime(cFx.dlyFb, 0);
    if (oe.dlyLp) oe.dlyLp.frequency.setValueAtTime(cFx.dlyLp, 0);
    if (oe.bassBus) oe.bassBus.frequency.setValueAtTime(cFx.subCut, 0);

    let bNum = 0;
    for (let si = 0; si < st.song.length; si++) {
      const sec = st.song.at(si);
      const dark = sec.mode === 'LPF' && fxOn;
      const half = sec.mode === 'Half' && fxOn;
      const full = sec.mode === 'Full';
      const light = sec.mode === 'Light';
      const isIntroE = /intro/i.test(sec.name);

      for (let bi = 0; bi < sec.bars; bi++) {
        for (let sIdx = 0; sIdx < 16; sIdx++) {
          const t = (bNum * 16 + sIdx) * stepDur;
          const c8 = activeItem('808', bNum), cB = activeItem('BEAT', bNum);
          const cM = activeItem('MEL', bNum), cF = activeItem('FX', bNum);
          if (oe.revGain) oe.revGain.gain.setValueAtTime(fxOn ? (cFx.rev !== undefined ? cFx.rev : cF.rev) * st.vol.FX : 0.0, t);

          if (st.doorTag && oe.door && sIdx === 0 && (bNum === 0 || (bi === 0 && /hook|drop/i.test(sec.name)))) {
            oe.door(t, 0.95);
          }
          if (!isIntroE && sIdx === 0 && audible('WAVE') && oe.pad) {
            oe.pad(t, semi(st.key.root * 2, window.getBarHarmony(c8, bNum).semiShift), stepDur * (window.getBarHarmony(c8, bNum).isBreakBar ? 7.6 : 15.6), window.getBarHarmony(c8, bNum).isBreakBar ? st.vol.WAVE * 0.55 : st.vol.WAVE, bNum);
          }
          if (fxOn && oe.fxHit && sIdx === 12 && bNum % 4 === 3) oe.fxHit(t, st.vol.FX);

          if (audible('808') && (full || light)) {
            const pos = c8.st.indexOf(sIdx);
            if (pos !== -1) {
              const rootProg = (c8 && Array.isArray(c8.prog) && c8.prog.length === 4) ? c8.prog : [0, 0, -4, -5];
              const emoShiftE = get808EmoShift(c8, bNum);
              const f = semi(st.key.root, c8.off.at(pos) + emoShiftE);
              const sl = (sIdx === c8.sl && emoShiftE === 0) ? semi(f, 12) : 0;
              oe.bass(t, f, sl, 0.72, fxOn ? cFx.drive : 0.30, st.vol['808']);
              if (!isIntroE && (sIdx === 0 || full) && !(sIdx >= 12 && bi === sec.bars - 1 && /intro|bridge|break|cut|pre/i.test(sec.name))) oe.kick(Math.max(0, t + hJitter(2.0)), hVel(st.vol.BEAT, 0.06));
            }
          }
          const _isTransExp = (bi === sec.bars - 1 && si < st.song.length - 1);
          const _isBreakExp = (bNum >= 4 && bNum % 4 === 3);
          const _preCutExp = (sIdx >= 12 && bi === sec.bars - 1 && /intro|bridge|break|cut|pre/i.test(sec.name));
          if (_isTransExp && audible('BEAT') && oe.hat && (sIdx === 14 || sIdx === 15)) {
            if (sIdx === 14) oe.hat(Math.max(0, t), hVel(st.vol.BEAT * 0.68, 0.05));
            else {
              oe.hat(Math.max(0, t), hVel(st.vol.BEAT * 0.86, 0.04));
              oe.hat(Math.max(0, t + stepDur * 0.5), hVel(Math.min(1.0, st.vol.BEAT * 1.0), 0.03));
            }
          }
          if (audible('BEAT') && (full || light || (isIntroE && st.introHats !== false))) {
            if (sIdx === 8 && !isIntroE && !_preCutExp) oe.clap(t + hSnarePocket(), hVel(st.vol.BEAT, 0.07));
            if (!isIntroE && !_preCutExp && bNum >= 7 && bNum % 8 === 7 && sIdx === 15) {
              oe.clap(Math.max(0, t), hVel(st.vol.BEAT * 0.34, 0.06));
            }
            const hats = (light || isIntroE) ? PBEAT.at(0).hats : cB.hats;
            if (_isBreakExp && (sIdx === 4 || sIdx === 12)) {
              /* respiration anti-routine */
            } else if (_isBreakExp && sIdx === 10 && !_preCutExp) {
              const _subE = stepDur / 3;
              oe.hat(Math.max(0, t), hVel(st.vol.BEAT * 0.82, 0.08));
              oe.hat(Math.max(0, t + _subE), hVel(st.vol.BEAT * 0.64, 0.08));
              oe.hat(Math.max(0, t + _subE * 2), hVel(st.vol.BEAT * 0.90, 0.06));
            } else if (hats.includes(sIdx) && !_preCutExp && !(_isTransExp && sIdx >= 14)) {
              oe.hat(Math.max(0, t + hSwing(sIdx) + hJitter(4)), hVel(st.vol.BEAT * (sIdx % 4 === 0 ? 1.0 : (sIdx % 2 === 0 ? 0.78 : 0.56)), 0.14));
            }
            if (full && cB.rolls.includes(sIdx) && !_preCutExp) {
              const sub = stepDur / 3;
              oe.hat(Math.max(0, t + sub + hSwing(sIdx) + hJitter(2)), hVel(st.vol.BEAT * 0.70, 0.12));
              oe.hat(Math.max(0, t + sub * 2 + hSwing(sIdx) + hJitter(2)), hVel(st.vol.BEAT * 0.48, 0.14));
            }
          }
          if (audible('MEL') && (!half || sIdx % 2 === 0)) {
            const _dRawE = cM.deg.at(half ? sIdx / 2 : sIdx);
            if (_dRawE >= 0) {
              const mul = half ? 2 : 4, sc = st.key.sc;
              const _HME = window.getBarHarmony(c8, bNum);
              const d = (sIdx === 0 || sIdx === 8) ? window.snapDegToChord(_dRawE, _HME.chordDegs, sc.length) : _dRawE;
              const inst = (st.melCfg && st.melCfg.inst) || 'FLUTE';
              const f = semi(st.key.root * mul, sc.at(d % sc.length)) * (window._dsAutoOctFactor ? window._dsAutoOctFactor(inst) : 1.0);
              const mVelE = (sIdx === 0 ? 1.0 : (sIdx % 4 === 0 ? 0.86 : 0.72));
              const pv = (freq, g, strum = 0) => {
                const tm = Math.max(0, t + hJitter(8) + strum * hAmt());
                const _melSecBoostE = (isIntroE || light || /break|bridge|outro/i.test(sec.name)) ? 2.65 : 1.0;
                const vg = hVel(Math.min(1.5, st.vol.MEL * g * mVelE * _melSecBoostE), 0.14);
                if (oe.melInst) oe.melInst(inst, tm, freq, dark, vg); else oe.bell(tm, freq, dark, vg);
              };
              pv(f, 1.0, 0);
              if (sIdx === 0 && f > 180) pv(f * 0.5, 0.22, 0.012); // meme ombre octave grave qu'en live
              const playMode = st.melCfg ? st.melCfg.play : 'SEUL';
              const inv = st.melCfg ? st.melCfg.inv : 0;
              const _raw3e = d + 2 + inv;
              const _raw5e = d + 4 + inv;
              const d3 = _raw3e % sc.length;
              const d5 = _raw5e % sc.length;
              const _oct3e = Math.floor(_raw3e / sc.length) * 12;
              const _oct5e = Math.floor(_raw5e / sc.length) * 12;
              if ((playMode === 'CHORD' || st.melChord) && (sIdx % 4 === 0)) {
                pv(semi(st.key.root * mul, sc.at(d3) + _oct3e), 0.30);
                pv(semi(st.key.root * mul, sc.at(d5) + _oct5e), 0.24);
              } else if (playMode === 'ARP') {
                const arpPick = (sIdx % 3 === 1) ? d3 : (sIdx % 3 === 2 ? d5 : d % sc.length);
                pv(semi(st.key.root * mul * 2, sc.at(arpPick)), 0.55);
              }
            }
          }
        }
        bNum++;
      }
    }
    const ren = await off.startRendering();
  const nCh = Math.min(2, ren.numberOfChannels), len = ren.length, bytes = len * nCh * 2;
  const buf = new ArrayBuffer(44 + bytes), v = new DataView(buf);
  const ws = (o, str) => { for (let k = 0; k < str.length; k++) v.setUint8(o + k, str.charCodeAt(k)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); ws(8, 'WAVE'); ws(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nCh, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nCh * 2, true); v.setUint16(32, nCh * 2, true);
  v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, bytes, true);
  const ch = Array.from({ length: nCh }, (_, c) => ren.getChannelData(c));
  let ptr = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < nCh; c++) {
    const val = Math.max(-1, Math.min(1, ch[c][i]));
    v.setInt16(ptr, val < 0 ? val * 0x8000 : val * 0x7fff, true); ptr += 2;
  }
  if (window.AndroidExport && window.AndroidExport.saveFile) {
    const u8 = new Uint8Array(buf); let bin = '';
    for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    const safe = String(customName || '').trim().replace(/\.(wav|mp3|m4a)$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      const fname = (safe || ('ds-' + st.bpm + 'bpm')) + '.wav';
      if (window.lamejs && window.lamejs.Mp3Encoder && typeof ren !== 'undefined') {
        const mp3Name = String(fname).replace(/\.wav$/i, '') + '.mp3';
        const mp3B64 = encodeAudioBufferToMp3B64(ren, 192);
        const _okMp3 = window.AndroidExport.saveFile(mp3Name, 'audio/mpeg', mp3B64);
        if (typeof showDsToast === 'function') showDsToast(_okMp3 ? ('✓ Download/' + mp3Name) : 'Erreur écriture MP3');
      } else {
        if (typeof showDsToast === 'function') showDsToast('Erreur: lamejs indisponible (MP3 annulé)');
        throw new Error('lamejs non chargé');
      }
  }
};

function renderFullPages() {
  ensureExtraState();
  let root = document.getElementById('dsFullPage');
  if (!root) {
    root = document.createElement('div');
    root.id = 'dsFullPage';
    document.body.appendChild(root);
  }
  if (st.page === 'MAIN') {
    root.style.display = 'none';
    root.innerHTML = '';
    if (typeof renderNowPlayingHome === 'function') renderNowPlayingHome();
    return;
  }
  { const _np = document.getElementById('dsNowPlaying'); if (_np) _np.style.display = 'none'; }
  const topBarEl = document.querySelector('.term-top');
  const topH = topBarEl ? Math.ceil(topBarEl.getBoundingClientRect().height) : 136;
  const dockEl = document.querySelector('.dock');
  const botH = dockEl ? Math.ceil(dockEl.getBoundingClientRect().height) : 58;
  document.body.style.paddingTop = (topH + 8) + 'px';
  document.body.style.paddingBottom = (botH + 10) + 'px';
  root.style.cssText = 'position:fixed;top:' + topH + 'px;left:0;right:0;bottom:' + botH + 'px;width:100%;height:auto;z-index:900;background:#050304;color:#e2e8f0;display:flex;flex-direction:column;padding:10px 10px 16px;gap:6px;overflow-y:auto;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;border-top:1px solid #2a1216;border-bottom:1px solid #2a1216;';
  root.innerHTML = '';

  const top = document.createElement('div');
  top.style.cssText = 'display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #2a1216;padding-bottom:6px;';
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'mini';
  back.textContent = '← STUDIO';
  back.onclick = () => openPage('MAIN');
  const ttl = document.createElement('span');
  ttl.style.cssText = 'font-size:11px;letter-spacing:0.14em;color:#a1a1aa;';
  ttl.textContent = st.page === 'LIB' ? ('LIB · ' + st.libTab) : (st.page === 'KEY' ? 'KEY / BPM' : (st.page === 'STR' ? 'STRUCTURE' : (st.page === 'MIXER' ? 'MIXER' : 'PAD / WAVE')));
  const toOther = document.createElement('button');
  toOther.type = 'button';
  toOther.className = 'mini';
  toOther.textContent = st.page === 'LIB' ? 'PAD' : 'LIB';
  toOther.onclick = () => openPage(st.page === 'LIB' ? 'PAD' : 'LIB');
  top.append(back, ttl, toOther);
  root.appendChild(top);

  const chipRow = (label, items, active, onPick) => {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;align-items:center;gap:4px;flex-wrap:wrap;';
    const lb = document.createElement('span');
    lb.style.cssText = 'font-size:10px;color:#71717a;width:44px;letter-spacing:0.08em;';
    lb.textContent = label;
    r.appendChild(lb);
    items.forEach((it) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini' + (active === it ? ' on' : '');
      b.style.cssText = 'font-size:10px;padding:3px 7px;';
      b.textContent = it;
      b.onclick = () => { onPick(it); render(); };
      r.appendChild(b);
    });
    return r;
  };

  if (st.page === 'KEY') {
    if (typeof renderKeyPage === 'function') renderKeyPage(root);
    return;
  }
  if (st.page === 'STR') {
    if (typeof renderStrPage === 'function') renderStrPage(root);
    return;
  }
  if (st.page === 'MIXER') {
    if (typeof renderMixerPage === 'function') renderMixerPage(root);
    return;
  }
  if (st.page === 'LIB') {
    root.appendChild(chipRow('CAT', Array.of('BEAT', '808', 'MEL', 'WAVE', 'FX'), st.libTab, (t) => { st.libTab = t; }));
    if (st.libTab === '808' || st.libTab === 'BEAT' || st.libTab === 'WAVE') {
      const gBar = document.createElement('div');
      gBar.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin:4px 0 6px;flex-shrink:0;';
      const runTabGen = (style) => {
        const it = st.libTab === '808' ? generateHypno808(style) : (st.libTab === 'BEAT' ? generateHypnoBeat(style) : generateHypnoWave());
        if ((typeof playing === 'undefined' || !playing) && typeof previewLibItem === 'function') {
          previewLibItem(st.libTab, it);
        }
        if (typeof render === 'function') render();
        renderFullPages();
      };
      const gb = document.createElement('button');
      gb.type = 'button';
      gb.textContent = '⚡ GEN ' + st.libTab;
      gb.style.cssText = 'padding:5px 8px;border:1px solid #dc2626;background:#2b0b10;color:#fff;font-size:10px;border-radius:3px;font-weight:700;';
      gb.onclick = () => runTabGen(null);
      
      const presets = st.libTab === '808' ? Array.of() : (st.libTab === 'BEAT' ? Array.of() || Array.of('COLD', 'TRIPLET', 'SPACE', 'HARD') : Array.of());
      presets.forEach((ps) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'mini';
        b.style.cssText = 'font-size:9px;padding:4px 6px;';
        b.textContent = ps;
        b.onclick = () => runTabGen(ps);
        gBar.appendChild(b);
      });
      const tb = document.createElement('button');
      tb.type = 'button'; tb.className = 'mini';
      tb.style.cssText = 'font-size:9px;padding:4px 7px;border-color:#dc2626;color:#dc2626;';
      tb.textContent = '▶ TEST';
      tb.onclick = () => {
        const cur = (st.banks[st.libTab] && st.banks[st.libTab][0]) ? st.banks[st.libTab][0] : null;
        if (cur && typeof previewLibItem === 'function') previewLibItem(st.libTab, cur);
      };
      gBar.appendChild(tb);
      root.appendChild(gBar);
    }
    if (st.libTab === 'MEL') {
      const hBar = document.createElement('div');
        const hStatus = document.createElement('span');
        hStatus.style.cssText = 'display:none;align-self:center;margin-left:4px;font-size:9px;font-weight:700;color:#fca5a5;letter-spacing:0.06em;';
              hBar.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin:4px 0 6px;flex-shrink:0;';
      const runHypno = (arch, triggerBtn) => {
          if (window._hypnoBusy) return;
          window._hypnoBusy = true;
          hBar.querySelectorAll('button').forEach((btn) => {
            btn.disabled = true;
            btn.style.opacity = '0.55';
            btn.style.pointerEvents = 'none';
          });
          if (triggerBtn) {
            triggerBtn.dataset.origLabel = triggerBtn.textContent;
            triggerBtn.textContent = '⏳ EN COURS...';
            triggerBtn.style.background = '#7f1d1d';
            triggerBtn.style.borderColor = '#ef4444';
          }
          if (typeof hStatus !== 'undefined' && hStatus) {
            hStatus.textContent = '⏳ GÉNÉRATION EN COURS...';
            hStatus.style.display = 'inline-block';
          }
          requestAnimationFrame(() => {
            setTimeout(() => {
              try {
                const m = generateHypnoticMel(arch);
                if ((typeof playing === 'undefined' || !playing) && typeof previewLibItem === 'function') {
                  previewLibItem('MEL', m);
                }
                if (typeof render === 'function') render();
              } finally {
                window._hypnoBusy = false;
                renderFullPages();
              }
            }, 25);
          });
        };
      const mainGen = document.createElement('button');
      mainGen.type = 'button';
      mainGen.textContent = '⚡ GEN HYPNO';
      mainGen.style.cssText = 'padding:5px 8px;border:1px solid #dc2626;background:#2b0b10;color:#fff;font-size:10px;border-radius:3px;font-weight:700;';
      mainGen.onclick = () => runHypno(null, mainGen);
      
      Array.of().forEach((arch) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mini';
        b.style.cssText = 'font-size:9px;padding:4px 6px;';
        b.textContent = arch;
        b.onclick = () => runHypno(arch, b);
        hBar.appendChild(b);
      });
      const testM = document.createElement('button');
      testM.type = 'button';
      testM.className = 'mini';
      testM.style.cssText = 'font-size:9px;padding:4px 7px;border-color:#dc2626;color:#dc2626;';
      const _melSelN = (st.banks.MEL && st.banks.MEL.length) ? st.banks.MEL.length : 0;
      testM.textContent = _melSelN > 1 ? ('▶ TEST (' + _melSelN + ')') : '▶ TEST';
      testM.onclick = () => {
        if (typeof previewAllSelectedMels === 'function') previewAllSelectedMels();
      };
      hBar.appendChild(testM);
      hBar.appendChild(hStatus);
        root.appendChild(hBar);

      const curMel = (st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0] : null;
      if (curMel && curMel.deg) {
        const prWrap = document.createElement('div');
        prWrap.style.cssText = 'margin:2px 0 6px;padding:6px;border:1px solid #2a1216;border-radius:4px;background:#080405;flex-shrink:0;';
        const prHead = document.createElement('div');
        prHead.style.cssText = 'display:flex;justify-content:space-between;font-size:9px;color:#94a3b8;letter-spacing:0.08em;margin-bottom:4px;';
        const phL = document.createElement('span');
        phL.textContent = 'LECTEUR · ' + (curMel.name || 'MEL');
        const phR = document.createElement('span');
        phR.style.color = '#dc2626';
        phR.textContent = ((st.melCfg && st.melCfg.inst) || 'FLUTE') + ' · TAP = ÉDITER';
        prHead.append(phL, phR);
        prWrap.appendChild(prHead);
        const prGrid = document.createElement('div');
        prGrid.style.cssText = 'display:grid;grid-template-columns:repeat(16,1fr);gap:2px;';
        for (let rowDeg = 6; rowDeg >= 0; rowDeg--) {
          for (let col = 0; col < 16; col++) {
            const cell = document.createElement('button');
            cell.type = 'button';
            const on = curMel.deg[col] === rowDeg;
            const isBeat = col % 4 === 0;
            cell.style.cssText = 'height:13px;padding:0;border-radius:1px;border:1px solid ' + (on ? '#dc2626' : (isBeat ? '#3b181f' : '#1b0b0e')) + ';background:' + (on ? '#dc2626' : (isBeat ? '#120709' : '#090405')) + ';';
            cell.onclick = () => {
              curMel.deg[col] = (curMel.deg[col] === rowDeg) ? -1 : rowDeg;
              if (curMel.deg[col] >= 0) {
                if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
                if (ctx.state === 'suspended') ctx.resume();
                if (!eng && window.DSEngine) eng = window.DSEngine.create(ctx);
                if (eng) {
                  const f = semi(st.key.root * 4, st.key.sc.at(rowDeg % st.key.sc.length));
                  if (eng.melInst) eng.melInst((st.melCfg && st.melCfg.inst) || 'FLUTE', ctx.currentTime + 0.01, f, false, 0.72);
                  else eng.bell(ctx.currentTime + 0.01, f, false, 0.72);
                }
              }
              renderFullPages();
            };
            prGrid.appendChild(cell);
          }
        }
        prWrap.appendChild(prGrid);
        root.appendChild(prWrap);
      }
    }
    if (st.libTab === 'MEL') {
      
      root.appendChild(chipRow('INST', Array.of('PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'), st.melCfg.inst, (v) => { st.melCfg.inst = v; st.melInst = v; }));
      root.appendChild(chipRow('JEU', Array.of('SEUL', 'CHORD'), st.melCfg.play, (v) => {
        st.melCfg.play = v;
        st.melChord = v === 'CHORD';
      }));
      root.appendChild(chipRow('VOIC', Array.of('R', '1ST', '2ND'), Array.of('R', '1ST', '2ND').at(st.melCfg.inv), (v) => {
        st.melCfg.inv = Array.of('R', '1ST', '2ND').indexOf(v);
      }));
    }
    const list = document.createElement('div');
    list.style.cssText = 'display:grid;grid-template-columns:1fr;gap:4px;margin-top:4px;';
    const pool = (typeof LIB_MAP !== 'undefined' && LIB_MAP[st.libTab]) ? LIB_MAP[st.libTab] : Array.of();
    const bank = st.banks[st.libTab] || Array.of();
    const bInfo = document.createElement('div');
    bInfo.style.cssText = 'font-size:10px;color:#94a3b8;letter-spacing:0.08em;padding:2px 2px 4px;';
    bInfo.textContent = 'BANQUE ' + st.libTab + ' : ' + bank.length + '/4  ·  TAP NOM = LOAD  ·  + = VARIANTES';
    root.appendChild(bInfo);

    const mf = (x) => x.style === 'MAJESTY' || /^MF /.test(x.name || '');
    let group = '';
    const sorted = st.libTab === 'FX' ? pool : [...pool].sort((a, b) => mf(b) - mf(a));
    sorted.forEach((item) => {
      const name = st.libTab === 'FX' ? '' : (mf(item) ? 'MAFIEUX' : 'MEMPHIS');
      if (name !== group) {
        group = name;
        const h = document.createElement('div');
        h.textContent = name;
        h.style.cssText = 'margin:8px 0 2px;padding-bottom:3px;border-bottom:1px solid #8a0303;color:#dc2626;font:700 11px monospace;letter-spacing:.15em;';
        list.appendChild(h);
      }
      const active = bank.includes(item);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;align-items:stretch;gap:5px;';

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.textContent = '▶';
      playBtn.style.cssText = 'min-width:38px;border:1px solid #3f3f46;background:#090506;color:#dc2626;font-size:12px;border-radius:4px;cursor:pointer;';
      playBtn.onclick = (ev) => {
        ev.stopPropagation();
        previewLibItem(st.libTab, item);
        playBtn.style.borderColor = '#dc2626';
        setTimeout(() => { playBtn.style.borderColor = '#3f3f46'; }, 260);
      };

      const row = document.createElement('button');
      row.type = 'button';
      row.style.cssText = 'flex:1;display:flex;justify-content:space-between;align-items:center;padding:8px 9px;border:1px solid ' + (active ? '#dc2626' : '#2a1216') + ';background:' + (active ? '#16090b' : 'transparent') + ';color:#e2e8f0;font-size:11px;border-radius:4px;text-align:left;';
      const left = document.createElement('span');
      left.textContent = item.name || 'Pattern';
      const right = document.createElement('span');
      right.style.cssText = 'font-size:9px;color:' + (active ? '#dc2626' : '#71717a') + ';';
      right.textContent = active ? 'ACTIF' : 'LOAD';
      row.append(left, right);
      row.onclick = () => {
        st.banks[st.libTab] = Array.of(item);
        if ((typeof playing === 'undefined' || !playing) && typeof previewLibItem === 'function') {
          previewLibItem(st.libTab, item);
        }
        if (typeof render === 'function') render();
        renderFullPages();
      };

      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.textContent = active ? '✓' : '+';
      addBtn.style.cssText = 'min-width:38px;border:1px solid ' + (active ? '#dc2626' : '#3f3f46') + ';background:' + (active ? '#2b0b10' : '#090506') + ';color:' + (active ? '#dc2626' : '#e2e8f0') + ';font-size:14px;border-radius:4px;cursor:pointer;';
      addBtn.onclick = (ev) => {
        ev.stopPropagation();
        if (typeof toggleBankItem === 'function') toggleBankItem(st.libTab, item);
        if (typeof render === 'function') render();
        renderFullPages();
      };

      wrap.append(playBtn, row, addBtn);
      list.appendChild(wrap);
    });
    root.appendChild(list);
  } else {
    root.appendChild(chipRow('MODE', Array.of('HOLD', 'TRIG'), st.padHold ? 'HOLD' : 'TRIG', (v) => { st.padHold = v === 'HOLD'; }));
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:6px;flex:1;align-content:start;';
    const degs = Array.of(
      { lbl: 'i · TONIQUE', semi: 0, bar: 0 },
      { lbl: 'bVI · SOMBRE', semi: -4, bar: 2 },
      { lbl: 'iv · TENSION', semi: 5, bar: 0 },
      { lbl: 'v · SUSP', semi: 7, bar: 2 },
      { lbl: 'bIII · AIR', semi: 3, bar: 0 },
      { lbl: 'bII · PHRYG', semi: 1, bar: 2 },
      { lbl: 'i -8 · SUB', semi: -12, bar: 0 },
      { lbl: 'bVI -8 · NUIT', semi: -16, bar: 2 }
    );
    degs.forEach((pDef) => {
      const pad = document.createElement('button');
      pad.type = 'button';
      pad.style.cssText = 'min-height:68px;border:1px solid #2a1216;background:#0b0506;color:#e4e4e7;border-radius:6px;font-size:11px;letter-spacing:0.08em;';
      pad.textContent = pDef.lbl;
      pad.onclick = () => {
        if (typeof eng !== 'undefined' && eng && eng.pad && typeof ctx !== 'undefined' && ctx) {
          const f = semi(st.key.root * 2, pDef.semi);
          eng.pad(ctx.currentTime, f, st.padHold ? 2.6 : 0.9, st.vol.WAVE, pDef.bar);
        }
      };
      grid.appendChild(pad);
    });
    root.appendChild(grid);
  }
}

function previewAllSelectedMels() {
  const list = (st.banks && Array.isArray(st.banks.MEL)) ? st.banks.MEL.filter(Boolean) : [];
  if (!list.length) return;
  if (typeof ensureExtraState === 'function') ensureExtraState();
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
  if (ctx.state === 'suspended') ctx.resume();
  if (!eng && window.DSEngine) eng = window.DSEngine.create(ctx);
  if (!eng) return;

  const stepDur = 60 / (st.bpm || 130) / 4;
  const barDur = stepDur * 16;
  const tStart = ctx.currentTime + 0.03;
  const sc = st.key.sc;
  const root = st.key.root;
  const inst = (st.melCfg && st.melCfg.inst) || 'FLUTE';
  const playMode = (st.melCfg && st.melCfg.play) || 'SEUL';
  const inv = (st.melCfg && st.melCfg.inv) || 0;

  list.forEach((item, barIdx) => {
    const t0 = tStart + barIdx * barDur;
    const degs = Array.isArray(item.deg) ? item.deg : [];
    for (let i = 0; i < degs.length; i++) {
      const d = degs[i];
      if (d < 0) continue;
      const t = t0 + i * stepDur;
      const notes = [0];
      if (playMode === 'CHORD') { notes.push(2, 4); }
      notes.forEach((off, ni) => {
        const degIdx = (d + off) % sc.length;
        const octShift = Math.floor((d + off) / sc.length) + (inv && ni < inv ? 1 : 0);
        const f = semi(root * 4, sc.at(degIdx) + octShift * 12);
        const g = (playMode === 'CHORD' ? 0.58 : 0.72);
        if (eng.melInst) eng.melInst(inst, t, f, false, g);
        else eng.bell(t, f, false, g);
      });
    }
  });
}

function previewLibItem(tab, item) {
  if (!item) return;
  ensureExtraState();
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
  if (ctx.state === 'suspended') ctx.resume();
  if (!eng && window.DSEngine) eng = window.DSEngine.create(ctx);
  if (!eng) return;

  const t0 = ctx.currentTime + 0.03;
  const stepDur = 60 / (st.bpm || 130) / 4;
  const sc = st.key.sc;
  const root = st.key.root;

  if (tab === 'MEL') {
    const inst = (st.melCfg && st.melCfg.inst) || 'FLUTE';
    const playMode = (st.melCfg && st.melCfg.play) || 'SEUL';
    const inv = (st.melCfg && st.melCfg.inv) || 0;
    const degs = item.deg || [];
    for (let i = 0; i < degs.length; i++) {
      const d = degs[i];
      if (d < 0) continue;
      const t = t0 + i * stepDur;
      const f = semi(root * 4, sc.at(d % sc.length));
      const pv = (freq, g) => {
        if (false && eng.glass) eng.glass(t, freq * 2, false, 0.72 * g);
        else if (false && eng.glass) eng.glass(t, freq * 2, false, 0.65 * g);
        else if (eng.melInst) eng.melInst((st.melCfg && st.melCfg.inst) || 'FLUTE', t, freq, false, 0.72 * g); else eng.bell(t, freq, false, 0.72 * g);
      };
      pv(f, 1.0);
      const d3 = (d + 2 + inv * 2) % sc.length;
      const d5 = (d + 4 + inv * 2) % sc.length;
      if (playMode === 'CHORD' || st.melChord) {
        pv(semi(root * 4, sc.at(d3)), 0.42);
        pv(semi(root * 4, sc.at(d5)), 0.36);
      } else if (playMode === 'ARP') {
        const arpPick = (i % 3 === 1) ? d3 : (i % 3 === 2 ? d5 : d % sc.length);
        pv(semi(root * 8, sc.at(arpPick)), 0.55);
      }
    }
  } else if (tab === '808') {
    const stArr = item.st || [];
    const offArr = item.off || [];
    eng.kick(t0, 0.75);
    for (let i = 0; i < stArr.length; i++) {
      const sIdx = stArr[i];
      const t = t0 + sIdx * stepDur;
      const f = semi(root, offArr[i] || 0);
      const sl = sIdx === item.sl ? semi(f, 3) : 0;
      eng.bass(t, f, sl, 0.55, 0.35, 0.85);
    }
  } else if (tab === 'BEAT') {
    eng.kick(t0, 0.8);
    eng.clap(t0 + 8 * stepDur, 0.85);
    const hats = item.hats || [];
    const rolls = item.rolls || [];
    hats.forEach((h) => {
      const t = t0 + h * stepDur;
      eng.hat(t, 0.85);
      if (rolls.includes(h)) {
        const sub = stepDur / 3;
        eng.hat(t + sub, 0.65);
        eng.hat(t + sub * 2, 0.50);
      }
    });
  } else if (tab === 'WAVE') {
    if (eng.pad) eng.pad(t0, root * 2, stepDur * 14, 0.85, 0);
  } else if (tab === 'FX') {
    if (eng.revGain) eng.revGain.gain.setValueAtTime((item.rev || 0.2) * 0.85, t0);
    eng.clap(t0, 0.75);
    eng.bell(t0 + stepDur * 2, semi(root * 4, sc.at(0)), false, 0.7);
    eng.bass(t0 + stepDur * 4, root, 0, 0.5, item.drive || 0.4, 0.7);
  }
}

function applyFxCfg() {
  ensureExtraState();
  if (!eng || !ctx) return;
  const now = ctx.currentTime;
  const c = st.fxCfg;
  if (eng.revGain) eng.revGain.gain.setValueAtTime(audible('FX') ? c.rev * st.vol.FX : 0.0, now);
  if (eng.dly) eng.dly.delayTime.setValueAtTime(c.dlyTime, now);
  if (eng.dlyFb) eng.dlyFb.gain.setValueAtTime(c.dlyFb, now);
  if (eng.dlyLp) eng.dlyLp.frequency.setValueAtTime(c.dlyLp, now);
  if (eng.bassBus) eng.bassBus.frequency.setValueAtTime(c.subCut, now);
}
function toggleDoorTag() {
  ensureExtraState();
  st.doorTag = !st.doorTag;
  const btn = document.getElementById('doorBtn');
  if (btn) {
    btn.classList.toggle('on', st.doorTag);
    btn.textContent = st.doorTag ? 'DOOR ON' : 'DOOR';
  }
  if (st.doorTag) {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    if (ctx.state === 'suspended') ctx.resume();
    if (!eng && window.DSEngine) eng = window.DSEngine.create(ctx);
    if (eng && eng.door) eng.door(ctx.currentTime + 0.02, 0.95);
  }
}

function hAmt() { return (typeof st !== 'undefined' && st.human !== undefined) ? st.human : 0.65; }
function hJitter(ms) { return ((Math.random() * 2 - 1) * ms * hAmt()) / 1000; }
function hVel(base, spread) {
  const f = 1 + (Math.random() * 2 - 1) * spread * hAmt();
  return base <= 0 ? 0 : Math.max(Math.min(0.18, base), Math.min(1.12, base * f));
}
function hSwing(sIdx) {
  return (sIdx % 2 === 1) ? (0.013 * hAmt()) : 0;
}
function hSnarePocket() {
  return (0.008 + Math.random() * 0.004) * hAmt();
}

function askExportTitle(defaultName) {
  return new Promise((resolve) => {
    const old = document.getElementById('dsExpModal');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'dsExpModal';
    ov.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:20000;background:rgba(0,0,0,0.82);display:flex;align-items:center;justify-content:center;padding:18px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;';
    const box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:340px;background:#090506;border:1px solid #dc2626;border-radius:4px;padding:14px;display:flex;flex-direction:column;gap:10px;color:#e2e8f0;';
    const ttl = document.createElement('div');
    ttl.style.cssText = 'font-size:11px;letter-spacing:0.14em;color:#dc2626;font-weight:700;';
    ttl.textContent = 'TITRE DE L\'EXPORT';
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = defaultName;
    inp.placeholder = 'Ex: Diamant-Noir';
    inp.style.cssText = 'width:100%;padding:9px 10px;border:1px solid #3f1820;border-radius:3px;background:#050304;color:#fff;font:12px ui-monospace,SFMono-Regular,Menlo,monospace;outline:none;';
    const btns = document.createElement('div');
    btns.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'ANNULER';
    cancel.style.cssText = 'padding:9px;border:1px solid #2a1216;border-radius:3px;background:#0d0608;color:#94a3b8;font:11px ui-monospace,monospace;';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = 'EXPORTER';
    ok.style.cssText = 'padding:9px;border:1px solid #dc2626;border-radius:3px;background:#2b0b10;color:#fff;font:11px ui-monospace,monospace;font-weight:700;';
    const close = (val) => { ov.remove(); resolve(val); };
    cancel.onclick = () => close(null);
    ok.onclick = () => close(inp.value.trim() || defaultName);
    inp.onkeydown = (ev) => { if (ev.key === 'Enter') ok.click(); if (ev.key === 'Escape') cancel.click(); };
    btns.append(cancel, ok);
    box.append(ttl, inp, btns);
    ov.appendChild(box);
    document.body.appendChild(ov);
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  });
}

function generateHypnoticMel(arch) {
  const mode = (st.key && st.key.mode) ? st.key.mode : 'Phrygien';
  const tens = mode === 'Harmonique' ? 6 : 1; // demi-ton glacial vers la tonique
  const deg = Array(16).fill(-1);
  const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const kinds = Array.of('PENDULE', 'DESCENTE', 'TRANCE', 'CHUTE', 'JP');
  const k = arch || pickOne(kinds);

  if (k === 'JP') {
    // Style hypnotique japonais (In-Sen / Hirajoshi : 0 <-> 1 + quarte/quinte 3/4 + vides)
    const jpLines = Array.of(
      [0, 1, 4, 3, 1, 0],
      [4, 3, 1, 0, 1, 4],
      [0, 4, 1, 0, 3, 1],
      [1, 0, 3, 4, 3, 0]
    );
    const jpSlots = pickOne(Array.of(
      [0, 3, 6, 10, 12, 14],
      [0, 2, 6, 9, 12, 14],
      [0, 4, 6, 10, 12, 15],
      [0, 3, 7, 10, 12, 14]
    ));
    const line = pickOne(jpLines);
    jpSlots.forEach((s, i) => { deg[s] = line[i % line.length]; });
    if (Math.random() > 0.45) deg[10] = -1; // respiration zen
  } else if (k === 'PENDULE') {
    const anchor = pickOne(Array.of(0, 4));
    const upper = anchor === 0 ? pickOne(Array.of(tens, 2, 4)) : pickOne(Array.of(5, tens, 0));
    const slots = pickOne(Array.of([0, 3, 6, 8, 11, 14], [0, 2, 6, 8, 10, 14], [0, 4, 6, 8, 12, 14]));
    slots.forEach((s, i) => {
      deg[s] = (i % 2 === 0) ? anchor : upper;
    });
    if (Math.random() > 0.35) deg[14] = tens;
  } else if (k === 'DESCENTE') {
    const lines = Array.of(
      [4, 2, tens, 0],
      [5, 4, 2, 0],
      [4, 3, 2, tens],
      [6, 4, 2, 0]
    );
    const line = pickOne(lines);
    const steps = pickOne(Array.of([0, 4, 8, 12], [0, 3, 8, 12], [0, 4, 7, 12], [0, 6, 10, 14]));
    steps.forEach((s, i) => { deg[s] = line[i] % 7; });
    if (Math.random() > 0.4) deg[pickOne(Array.of(14, 15))] = tens;
  } else if (k === 'TRANCE') {
    // Polyrythmie 3 contre 4 (effet transe immediate)
    const motif = pickOne(Array.of([0, 4, tens], [0, 2, 4], [4, tens, 0], [0, 5, 4]));
    const poly = [0, 3, 6, 9, 12, 14];
    poly.forEach((s, i) => { deg[s] = motif[i % motif.length]; });
    if (Math.random() > 0.5) deg[9] = -1; // respiration
  } else {
    // CHUTE : grands vides + tension grave en fin de mesure
    const top = pickOne(Array.of(4, 5, 2));
    deg[0] = 0;
    deg[pickOne(Array.of(3, 4, 6))] = top;
    deg[8] = pickOne(Array.of(0, top));
    deg[pickOne(Array.of(12, 13))] = tens;
    if (Math.random() > 0.4) deg[14] = 0;
  }

  const label = 'HYP · ' + k + ' #' + Math.floor(10 + Math.random() * 89);
  const mel = { name: label, mode: mode, deg: deg };
  if (typeof PMEL !== 'undefined') {
    const hypCount = PMEL.filter((x) => x && String(x.name || '').startsWith('HYP ·')).length;
    if (hypCount >= 4) {
      for (let hi = PMEL.length - 1; hi >= 0; hi--) {
        if (String(PMEL[hi].name || '').startsWith('HYP ·')) { PMEL.splice(hi, 1); break; }
      }
    }
    PMEL.unshift(mel);
  }
  if (!st.banks) st.banks = {};
  st.banks.MEL = Array.of(mel);
  return mel;
}

function generateHypno808(style) {
  const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const k = style || pickOne(Array.of('SUB', 'GLIDE', 'BOUNCE', 'DRILL'));
  let stArr, offArr, sl;
  if (k === 'SUB') {
    stArr = pickOne(Array.of([0, 10], [0, 8], [0, 12], [0, 6, 12]));
    offArr = stArr.map((_, i) => i === 0 ? 0 : pickOne(Array.of(0, 1, 3, -4)));
    sl = stArr[stArr.length - 1];
  } else if (k === 'GLIDE') {
    stArr = pickOne(Array.of([0, 7, 14], [0, 6, 12], [0, 10, 14]));
    offArr = stArr.map((_, i) => i === 0 ? 0 : (i === stArr.length - 1 ? 12 : pickOne(Array.of(0, 3, 7))));
    sl = stArr[stArr.length - 1];
  } else if (k === 'DRILL') {
    stArr = pickOne(Array.of([0, 3, 6, 10, 13], [0, 3, 10, 14], [0, 4, 7, 10, 14]));
    offArr = stArr.map((_, i) => i === 0 ? 0 : pickOne(Array.of(0, 1, 3, 5, 7)));
    sl = stArr[stArr.length - 1];
  } else {
    // BOUNCE
    stArr = pickOne(Array.of([0, 6, 10, 14], [0, 3, 8, 11], [0, 4, 10, 13]));
    offArr = stArr.map((_, i) => i === 0 ? 0 : pickOne(Array.of(0, 0, 1, 3, 7)));
    sl = stArr[stArr.length - 1];
  }
  const it = { name: 'HYP 808 · ' + k + ' #' + Math.floor(10 + Math.random() * 89), mood: k === 'SUB' ? 's' : 'd', st: stArr, off: offArr, sl: sl };
  if (typeof P808 !== 'undefined') P808.unshift(it);
  st.banks['808'] = Array.of(it);
  return it;
}

function generateHypnoBeat(style) {
  const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const k = style || pickOne(Array.of('COLD', 'TRIPLET', 'SPACE', 'HARD'));
  let hats, rolls;
  if (k === 'COLD') {
    hats = pickOne(Array.of([0, 2, 4, 6, 8, 10, 12, 14], [0, 2, 4, 6, 8, 10, 12, 14, 15]));
    rolls = pickOne(Array.of([14], [15], [6, 15]));
  } else if (k === 'TRIPLET') {
    hats = [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15];
    rolls = pickOne(Array.of([3, 11, 15], [3, 14], [11, 15]));
  } else if (k === 'SPACE') {
    hats = pickOne(Array.of([0, 4, 6, 8, 12, 14], [0, 2, 6, 8, 12, 15], [0, 4, 8, 12, 15]));
    rolls = pickOne(Array.of([14], [15]));
  } else {
    hats = [0, 1, 2, 4, 6, 7, 8, 10, 12, 13, 14, 15];
    rolls = pickOne(Array.of([7, 15], [1, 7, 15], [6, 13, 15]));
  }
  const it = { name: 'HYP BEAT · ' + k + ' #' + Math.floor(10 + Math.random() * 89), mood: (k === 'COLD' || k === 'SPACE') ? 's' : 'd', hats: hats, rolls: rolls };
  if (typeof PBEAT !== 'undefined') PBEAT.unshift(it);
  st.banks.BEAT = Array.of(it);
  return it;
}

function generateHypnoWave() {
  const names = Array.of('Nuit In-Sen', 'Oméga Sub', 'Chambre Glacée', 'Diamant Sombre', 'Givre Noir', 'Brume Lourde');
  const it = { name: 'HYP · ' + names[Math.floor(Math.random() * names.length)] + ' #' + Math.floor(10 + Math.random() * 89), mode: 'minor' };
  if (typeof PWAVE !== 'undefined') PWAVE.unshift(it);
  st.banks.WAVE = Array.of(it);
  return it;
}


function match808WithAll() {
  try {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const sc = (st.key && Array.isArray(st.key.sc) && st.key.sc.length) ? st.key.sc : [0, 1, 3, 5, 7, 8, 10];
    const bMel = (st.banks && st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0] : null;
    const rawDeg = (bMel && Array.isArray(bMel.deg)) ? bMel.deg : [];
    const melDeg = rawDeg.filter((d) => typeof d === 'number' && d >= 0);

    // 1. Progression harmonique 4 mesures strictement grave (36-70 Hz)
    const freqDeg = {};
    melDeg.forEach((d) => {
      const n = d % sc.length;
      freqDeg[n] = (freqDeg[n] || 0) + 1;
    });
    const toBassSemi = (deg) => {
      const raw = sc[((deg % sc.length) + sc.length) % sc.length];
      let s = raw > 5 ? raw - 12 : raw;
      while (s > 3) s -= 12;
      while (s < -7) s += 12;
      return s;
    };
    const bar3Cand = [5, 3, 2].filter((d) => d < sc.length);
    bar3Cand.sort((a, b) => (freqDeg[b] || 0) - (freqDeg[a] || 0));
    const deg3 = (freqDeg[bar3Cand[0]] || 0) > 0 ? bar3Cand[0] : 5;
    const bar4Cand = ((st.key && st.key.mode === 'Phrygien') ? [1, 4, 3] : [4, 3, 1]).filter((d) => d < sc.length && d !== deg3);
    bar4Cand.sort((a, b) => (freqDeg[b] || 0) - (freqDeg[a] || 0));
    const deg4 = bar4Cand.length ? bar4Cand[0] : 4;
    const prog = [0, 0, toBassSemi(deg3), toBassSemi(deg4)];

    // 2. Construit un motif 1-mesure extrait de la mélodie (clap sur pas 8 évité)
    const melHits = [];
    for (let i = 1; i < 16; i++) {
      if (i === 8) continue;
      if (typeof rawDeg[i] === 'number' && rawDeg[i] >= 0) melHits.push(i);
    }
    const buildBar = (targetCount, extraStep, forbid) => {
      const set = new Set([0]);
      if (extraStep !== null && extraStep !== 8) set.add(extraStep);
      const pool = melHits.slice().sort(() => Math.random() - 0.5)
        .concat([3, 6, 10, 12, 13, 14, 15, 2, 5].sort(() => Math.random() - 0.5));
      for (const s of pool) {
        if (set.size >= targetCount) break;
        if (forbid && forbid.includes(s)) continue;
        const tooClose = Array.from(set).some((ex) => Math.abs(ex - s) < 2 && s < 14);
        if (!tooClose) set.add(s);
      }
      return Array.from(set).sort((a, b) => a - b);
    };

    const prevFullSig = window._last808Sig || '';
    let barsSteps = [];
    for (let tries = 0; tries < 8; tries++) {
      const b1 = buildBar(pick([3, 4]), pick([6, 10]), null);
      const b2 = buildBar(pick([2, 3]), pick([10, 14, null]), b1.filter((x) => x !== 0 && x !== 10).slice(0, 1));
      const b3 = buildBar(pick([3, 4]), pick([6, 10, 12]), null);
      const b4 = buildBar(pick([3, 4, 5]), pick([14, 15]), null);
      barsSteps = [b1, b2, b3, b4];
      const sig = barsSteps.map((x) => x.join('-')).join('|');
      if (sig !== prevFullSig) break;
    }

    const kind = window._ds808Kind || 'LONG';
    const bank4 = barsSteps.map((stepsArr, barIdx) => {
      const last = stepsArr[stepsArr.length - 1];
      const allowOct = barIdx === 3 && last >= 13 && Math.random() > 0.45;
      const off = stepsArr.map((s, i) => (allowOct && i === stepsArr.length - 1 ? 12 : 0));
      const sl = (!allowOct && (barIdx === 1 || barIdx === 3) && last >= 11 && Math.random() > 0.45) ? last : -1;
      return {
        name: kind + ' · M' + (barIdx + 1) + ' (' + stepsArr.join('-') + ')',
        st: stepsArr,
        off: off,
        sl: sl,
        pedal: false,
        prog: prog,
        matched: true
      };
    });

    if (!st.banks) st.banks = {};
    st.banks['808'] = bank4; // Vraie banque de 4 mesures évolutives
    if (typeof P808 !== 'undefined' && Array.isArray(P808) && P808.length) {
      P808[0] = bank4[0];
    }
    window._last808Sig = barsSteps.map((x) => x.join('-')).join('|');
  } catch (e) {
    console.warn('match808WithAll err:', e);
  }
}

(function bindDockGenHypno() {
  const apply = () => {
    const btns = Array.from(document.querySelectorAll('.dock button, #genBtn, [data-dock="GEN"]'));
    const g = btns.find((b) =>
      b.id === 'genBtn' ||
      b.getAttribute('data-dock') === 'GEN' ||
      ['GEN', 'GEN HYPNO', '⚡ GEN HYPNO'].includes((b.textContent || '').trim().toUpperCase())
    );
    if (g && !g.dataset.hypnoDockBound) {
      g.dataset.hypnoDockBound = '1';
      g.textContent = '⚡ GEN HYPNO';
      g.style.fontSize = '10px';
      g.style.fontWeight = '700';
      g.style.borderColor = '#dc2626';
      g.onclick = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        runGenAllWithStatus(g);
      };
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
  setInterval(apply, 600);
})();


function isPreTransitionBar(bNum) {
  try {
    if (!st.song || !st.song.length) return false;
    let cursor = 0;
    for (let i = 0; i < st.song.length; i++) {
      const sec = st.song[i];
      const bars = Math.max(1, sec.bars || 4);
      const endBar = cursor + bars - 1;
      if (bNum === endBar && i < st.song.length - 1) {
        return true;
      }
      cursor += bars;
    }
    return false;
  } catch (e) {
    return false;
  }
}

function playDryDoubleHatTransition(engRef, t, s16) {
  if (!engRef || typeof engRef.hat !== 'function') return;
  // Double-hat sec / chirurgical (100% dry, montée de vélocité avant la transition)
  engRef.hat(t, 0.72, false);
  engRef.hat(t + s16 * 0.5, 0.96, false);
}


function updateMixLiveBar() {
  try {
    if (st.page && st.page !== 'MAIN') {
      const old = document.getElementById('dsMixLiveBar');
      if (old) old.style.display = 'none';
      return;
    }
    let barEl = document.getElementById('dsMixLiveBar');
    if (!barEl) {
      barEl = document.createElement('div');
      barEl.id = 'dsMixLiveBar';
      barEl.style.cssText = 'margin:6px 8px 4px;padding:6px 8px;border:1px solid #3b181f;border-radius:4px;background:#090506;font-family:monospace;font-size:9px;color:#e2e8f0;letter-spacing:0.04em;line-height:1.45;';
      const host = document.querySelector('#mixList, #tracks, main, .wrap') || document.body;
      if (host === document.body) {
        const top = document.querySelector('.term-top');
        if (top && top.parentNode) top.parentNode.insertBefore(barEl, top.nextSibling);
        else document.body.insertBefore(barEl, document.body.firstChild);
      } else {
        host.insertBefore(barEl, host.firstChild);
      }
    }
    barEl.style.display = 'block';
    const nameOf = (k) => {
      const arr = st.banks && st.banks[k];
      return (arr && arr[0] && arr[0].name) ? arr[0].name : '—';
    };
    const keyName = (st.key && st.key.name) ? st.key.name : '—';
    const bpmVal = st.bpm || 120;
    const inst = (st.melCfg && st.melCfg.inst) || 'FLUTE';
    const playM = (st.melCfg && st.melCfg.play) || 'SEUL';
    barEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;">' +
        '<span style="color:#dc2626;font-weight:700;">' + keyName + ' · ' + bpmVal + ' BPM</span>' +
        '<span style="color:#fca5a5;font-weight:700;">' + inst + ' · ' + playM + '</span>' +
      '</div>' +
      '<div style="color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
        'MEL: <span style="color:#fff;">' + nameOf('MEL') + '</span> · ' +
        '808: <span style="color:#fff;">' + nameOf('808') + '</span> · ' +
        'BEAT: <span style="color:#fff;">' + nameOf('BEAT') + '</span>' +
      '</div>' +
      '<div style="color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
        'WAVE: <span style="color:#fff;">' + nameOf('WAVE') + '</span> · ' +
        'FX: <span style="color:#fff;">' + nameOf('FX') + '</span>' +
      '</div>';
  } catch (e) {
    console.warn('updateMixLiveBar:', e);
  }
}

setTimeout(() => { if (typeof updateMixLiveBar === 'function') updateMixLiveBar(); }, 180);


function renderNowPlayingHome() {
  const isMain = !st.page || st.page === 'MAIN';
  let home = document.getElementById('dsNowPlaying');
  // Masque l'ancien mix inline sur MAIN pour garder la page ultra propre
  const oldLive = document.getElementById('dsMixLiveBar');
  if (oldLive) oldLive.style.display = 'none';
  document.querySelectorAll('#mixList, #tracks, .tracks, .channels').forEach((el) => {
    if (el.id !== 'dsNowPlaying' && el.id !== 'dsFullPage') {
      el.style.display = isMain ? 'none' : '';
    }
  });

  if (!isMain) {
    if (home) home.style.display = 'none';
    return;
  }

  const topBarEl = document.querySelector('.term-top');
  const topH = topBarEl ? Math.ceil(topBarEl.getBoundingClientRect().height) : 136;
  const dockEl = document.querySelector('.dock');
  const botH = dockEl ? Math.ceil(dockEl.getBoundingClientRect().height) : 58;

  if (!home) {
    home = document.createElement('div');
    home.id = 'dsNowPlaying';
    document.body.appendChild(home);
  }
  home.style.cssText =
    'position:fixed;left:0;right:0;top:' + topH + 'px;bottom:' + botH + 'px;' +
    'overflow-y:auto;padding:10px;background:#050304;color:#e2e8f0;font-family:monospace;' +
    'z-index:850;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;';

  const isPlay = (typeof playing !== 'undefined' && playing);
  const sec = (st.song && st.song[typeof secIdx !== 'undefined' ? secIdx : 0]) ? st.song[typeof secIdx !== 'undefined' ? secIdx : 0] : { name: '—', mode: 'Full', bars: 4 };
  const curBar = (typeof bar !== 'undefined' ? bar : 0) + 1;
  const keyName = (st.key && st.key.name) ? st.key.name : '—';
  const bpmVal = st.bpm || 120;
  const inst = (st.melCfg && st.melCfg.inst) || 'FLUTE';
  const playM = (st.melCfg && st.melCfg.play) || 'SEUL';
  const isIntro = /intro/i.test(sec.name || '');

  const getItem = (k) => {
    const arr = st.banks && st.banks[k];
    return (arr && arr[0]) ? arr[0] : null;
  };
  const mItem = getItem('MEL');
  const b8Item = getItem('808');
  const beatItem = getItem('BEAT');
  const wItem = getItem('WAVE');
  const fxItem = getItem('FX');

  const isAud = (k) => (typeof audible === 'function' ? audible(k) : true);
  const LKS = window._dsLocks || {};
  const rowHtml = (code, title, badge, active) => { /* DS-PURGED-ROWHTML */ return '';
    const lk = !!LKS[code];
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;' +
      'border:1px solid ' + (lk ? '#dc2626' : (active ? '#3b181f' : '#180c0f')) + ';border-radius:4px;' +
      'background:' + (lk ? '#1a070a' : (active ? '#0d0608' : '#070405')) + ';opacity:' + (active ? '1' : '0.5') + ';">' +
      '<div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">' +
        '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;flex-shrink:0;' +
          'background:' + (active ? '#dc2626' : '#334155') + ';box-shadow:' + (active ? '0 0 6px #dc2626' : 'none') + ';"></span>' +
        '<span style="color:#dc2626;font-weight:700;font-size:10px;width:34px;flex-shrink:0;">' + code + '</span>' +
        '<span style="color:#fff;font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + title + '</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;margin-left:4px;">' +
        '<span style="color:#fca5a5;font-size:8px;letter-spacing:0.05em;">' + badge + '</span>' +
        '<button type="button" data-lock="' + code + '" style="padding:2px 5px;border-radius:3px;font-size:9px;border:1px solid ' + (lk ? '#dc2626' : '#2a1216') + ';background:' + (lk ? '#7f1d1d' : '#090506') + ';color:' + (lk ? '#fff' : '#64748b') + ';">' + window._dsLkSvg(!!lk) + '</button>' +
      '</div>' +
    '</div>';
  };

  // Mini visualiseur 16 pas de la mélodie active
  const curStep = (typeof step !== 'undefined' ? step : -1);
  let vizHtml = '<div style="display:grid;grid-template-columns:repeat(16,1fr);gap:2px;margin-top:4px;">';
  const degs = (mItem && Array.isArray(mItem.deg)) ? mItem.deg : Array(16).fill(-1);
  for (let i = 0; i < 16; i++) {
    const on = degs[i] >= 0;
    const now = isPlay && (curStep % 16 === i);
    const bg = now ? '#ef4444' : (on ? '#991b1b' : '#14090b');
    const brd = now ? '#fca5a5' : (on ? '#dc2626' : '#241014');
    const h = on ? (10 + (degs[i] % 6) * 4) : 6;
    vizHtml += '<div style="height:32px;display:flex;align-items:flex-end;">' +
      '<div style="width:100%;height:' + h + 'px;border-radius:1px;background:' + bg + ';border:1px solid ' + brd + ';"></div>' +
    '</div>';
  }
  vizHtml += '</div>';

  home.innerHTML =
    '<div style="padding:10px;border:1px solid #3b181f;border-radius:5px;background:#0a0406;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<span style="font-size:9px;letter-spacing:0.12em;color:' + (isPlay ? '#ef4444' : '#94a3b8') + ';font-weight:700;">' +
          (isPlay ? '● LIVE' : '○ PAUSE') +
        '</span>' +
        '<span style="font-size:9px;color:#94a3b8;letter-spacing:0.08em;">' + (sec.name || '—').toUpperCase() + ' · ' + curBar + '/' + (sec.bars || 4) + '</span>' +
      '</div>' +
      '<div style="font-size:18px;font-weight:800;color:#fff;letter-spacing:0.03em;">' + keyName + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:3px;font-size:10px;color:#fca5a5;">' +
        '<span>' + bpmVal + ' BPM · ' + inst + ' (' + playM + ')</span>' +
        '<span style="color:#94a3b8;">' + (isIntro ? (st.introHats !== false ? 'INTRO: MEL + HATS' : 'INTRO: MEL SEULE') : (sec.mode || 'Full').toUpperCase()) + '</span>' +
      '</div>' +
      vizHtml +
    '</div>' +
    '<div style="display:flex;flex-direction:column;gap:5px;">' +
      rowHtml('MEL', mItem ? (mItem.name || 'MEL') : '—', inst, isAud('MEL')) +
      rowHtml('808', (st.banks && st.banks['808'] && st.banks['808'].length >= 4) ? ('4M: ' + st.banks['808'][0].st.join('-') + ' / ' + st.banks['808'][3].st.join('-')) : (b8Item ? (b8Item.name || '808') : '—'), (b8Item && b8Item.matched ? 'MATCHÉ' : 'DRY'), isAud('808') && !isIntro) +
      rowHtml('BEAT', beatItem ? (beatItem.name || 'BEAT') : '—', isIntro ? (st.introHats !== false ? 'HATS SEULS' : 'OFF INTRO') : 'DRY', isAud('BEAT') && (!isIntro || st.introHats !== false)) +
      rowHtml('WAVE', wItem ? (wItem.name || 'WAVE') : '—', isIntro ? 'OFF INTRO' : 'PAD', isAud('WAVE') && !isIntro) +
      rowHtml('FX', fxItem ? (fxItem.name || 'FX') : '—', 'ÉCHO MEL/WAVE', isAud('FX')) +
    '</div>' +
    '<div id="dsQuick808Bar" style="padding:6px;border:1px solid #2a1216;border-radius:4px;background:#090506;display:flex;flex-direction:column;gap:4px;">' +
      '<div style="display:flex;gap:3px;">' +
        ['PEDAL', 'EMOT', 'FOLLOW'].map((lg) => {
          const on = (window._ds808Logic || 'EMOT') === lg;
          return '<button type="button" data-qlogic="' + lg + '" style="flex:1;padding:4px 2px;border-radius:3px;font-size:8px;font-weight:700;font-family:monospace;border:1px solid ' + (on ? '#dc2626' : '#2a1216') + ';background:' + (on ? '#7f1d1d' : '#0d0608') + ';color:' + (on ? '#fff' : '#94a3b8') + ';">' + lg + '</button>';
        }).join('') +
        '<button type="button" id="dsReroll808Btn" style="padding:4px 7px;border-radius:3px;font-size:8px;font-weight:700;font-family:monospace;border:1px solid #dc2626;background:#2b0b10;color:#fca5a5;">↻ 808</button>' +
      '</div>' +
      '<div style="display:flex;gap:3px;">' +
        ['LONG', 'DIST', 'SUB', 'PUNCH'].map((kd) => {
          const on = (window._ds808Kind || 'LONG') === kd;
          return '<button type="button" data-qkind="' + kd + '" style="flex:1;padding:4px 2px;border-radius:3px;font-size:8px;font-weight:700;font-family:monospace;border:1px solid ' + (on ? '#dc2626' : '#2a1216') + ';background:' + (on ? '#2b0b10' : '#0d0608') + ';color:' + (on ? '#fca5a5' : '#64748b') + ';">' + kd + '</button>';
        }).join('') +
      '</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;margin-top:auto;">' +
      '<button type="button" id="dsOpenMixerBtn" style="flex:1;height:34px;padding:0 8px;border:1px solid #7f1d1d;border-radius:0;background:#120406;color:#f1f5f9;font-family:monospace;font-size:10px;font-weight:700;letter-spacing:0.12em;display:flex;align-items:center;justify-content:center;gap:6px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.6"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="2" y1="14" x2="6" y2="14"/><line x1="10" y1="8" x2="14" y2="8"/><line x1="18" y1="16" x2="22" y2="16"/></svg>MIXER</button>' +
      '<button type="button" id="dsOpenLibBtn" style="flex:1;height:34px;padding:0 8px;border:1px solid #3b1216;border-radius:0;background:#070304;color:#cbd5e1;font-family:monospace;font-size:10px;font-weight:700;letter-spacing:0.12em;display:flex;align-items:center;justify-content:center;gap:6px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#991b1b" stroke-width="1.6"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>LIB</button>' +
      '<button type="button" id="dsFavBtn" style="padding:9px 11px;border:1px solid #dc2626;border-radius:4px;background:#2b0b10;color:#fca5a5;font-family:monospace;font-size:10px;font-weight:700;">★ ' + (typeof getFavs === 'function' ? getFavs().length : 0) + '</button>' +
    '</div>';
    '<button type="button" id="dsExportHomeBtn" style="width:100%;padding:9px;border:1px solid #dc2626;border-radius:4px;background:#7f1d1d;color:#fff;font-family:monospace;font-size:10px;font-weight:700;letter-spacing:0.1em;">⬇ EXPORT MP3 (192 KBPS)</button>';

  home.querySelectorAll('[data-qlogic]').forEach((el) => {
    el.onclick = () => {
      window._ds808Logic = el.dataset.qlogic;
      renderNowPlayingHome();
    };
  });
  home.querySelectorAll('[data-qkind]').forEach((el) => {
    el.onclick = () => {
      window._ds808Kind = el.dataset.qkind;
      if (typeof ctx !== 'undefined' && ctx && window.dsEnsure808Samples) window.dsEnsure808Samples(ctx);
      renderNowPlayingHome();
    };
  });
  const rr8 = document.getElementById('dsReroll808Btn');
  if (rr8) rr8.onclick = () => {
    if (typeof match808WithAll === 'function') match808WithAll();
    renderNowPlayingHome();
  };
  home.querySelectorAll('[data-lock]').forEach((el) => {
    el.onclick = () => { if (typeof toggleDsLock === 'function') toggleDsLock(el.dataset.lock); };
  });
  const mixB = document.getElementById('dsOpenMixerBtn');
  if (mixB) mixB.onclick = () => openPage('MIXER');
  const libB = document.getElementById('dsOpenLibBtn');
  if (libB) libB.onclick = () => openPage('LIB');
  const expB = document.getElementById('dsExportHomeBtn');
  if (expB) expB.onclick = () => triggerDsExport();
  const favB = document.getElementById('dsFavBtn');
  if (favB) favB.onclick = () => { if (typeof renderFavsModal === 'function') renderFavsModal(); };
}

function renderMixerPage(root) {} // defini plus bas (DS-MAIN)

(function bindTopMixAsSection() {
  const hook = () => {
    const btns = Array.from(document.querySelectorAll('.term-top button'));
    const mixBtn = btns.find((b) => (b.textContent || '').trim().toUpperCase() === 'MIX');
    if (mixBtn && !mixBtn.dataset.mixerSecBound) {
      mixBtn.dataset.mixerSecBound = '1';
      mixBtn.onclick = (e) => {
        if (e && e.preventDefault) e.preventDefault();
        openPage(st.page === 'MIXER' ? 'MAIN' : 'MIXER');
      };
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
  setInterval(hook, 700);
  setInterval(() => {
    if ((!st.page || st.page === 'MAIN') && typeof renderNowPlayingHome === 'function') {
      /* géré sans lag par tickLiveMonitor() */
    }
  }, 180);
})();

setTimeout(() => { if (typeof renderNowPlayingHome === 'function') renderNowPlayingHome(); }, 220);


function renderStrPage(root) {
  if (!Array.isArray(st.song) || !st.song.length) {
    st.song = [
      { name: 'Intro', bars: 4, mode: 'Light' },
      { name: 'Couplet', bars: 8, mode: 'Full' },
      { name: 'Refrain', bars: 8, mode: 'Full' },
      { name: 'Outro', bars: 4, mode: 'LPF' }
    ];
  }

  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:4px 0 14px;';

  const STR_PRESETS = [
    { label: 'OMEGA', song: [
      { name: 'Intro', bars: 4, mode: 'Light' },
      { name: 'Couplet', bars: 8, mode: 'Full' },
      { name: 'Refrain', bars: 8, mode: 'Full' },
      { name: 'Couplet', bars: 8, mode: 'Full' },
      { name: 'Refrain', bars: 8, mode: 'Full' },
      { name: 'Outro', bars: 4, mode: 'LPF' }
    ]},
    { label: 'COURT', song: [
      { name: 'Intro', bars: 2, mode: 'Light' },
      { name: 'Refrain', bars: 8, mode: 'Full' },
      { name: 'Couplet', bars: 4, mode: 'Full' },
      { name: 'Outro', bars: 2, mode: 'LPF' }
    ]},
    { label: 'MEMPHIS', song: [
      { name: 'Intro', bars: 4, mode: 'Light' },
      { name: 'Couplet', bars: 8, mode: 'LPF' },
      { name: 'Bridge', bars: 4, mode: 'Half' },
      { name: 'Hook', bars: 8, mode: 'Full' },
      { name: 'Outro', bars: 4, mode: 'LPF' }
    ]},
    { label: 'DRILL', song: [
      { name: 'Intro', bars: 4, mode: 'Light' },
      { name: 'Drop', bars: 8, mode: 'Full' },
      { name: 'Couplet', bars: 8, mode: 'Full' },
      { name: 'Drop', bars: 8, mode: 'Full' },
      { name: 'Outro', bars: 4, mode: 'LPF' }
    ]},
    { label: 'FREESTYLE', song: [
      { name: 'Intro', bars: 4, mode: 'Light' },
      { name: 'Couplet', bars: 16, mode: 'Full' },
      { name: 'Outro', bars: 4, mode: 'LPF' }
    ]}
  ];

  const pHdr = document.createElement('div');
  pHdr.style.cssText = 'font-size:9px;color:#94a3b8;letter-spacing:0.08em;';
  pHdr.textContent = 'PRESETS (1 CLIC) :';
  wrap.appendChild(pHdr);

  const pRow = document.createElement('div');
  pRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:2px;';
  STR_PRESETS.forEach((pr) => {
    const pb = document.createElement('button');
    pb.type = 'button';
    pb.textContent = pr.label;
    pb.style.cssText = 'padding:5px 8px;border-radius:3px;border:1px solid #dc2626;background:#1a070a;color:#fca5a5;font-size:9px;font-weight:700;font-family:monospace;';
    pb.onclick = () => {
      st.song = pr.song.map((x) => ({ name: x.name, bars: x.bars, mode: x.mode }));
      if (typeof secIdx !== 'undefined') secIdx = 0;
      if (typeof bar !== 'undefined') bar = 0;
      if (typeof step !== 'undefined') step = 0;
      renderFullPages();
      if (typeof renderNowPlayingHome === 'function') renderNowPlayingHome();
    };
    pRow.appendChild(pb);
  });
  wrap.appendChild(pRow);

  const hdr = document.createElement('div');
  hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#fca5a5;letter-spacing:0.08em;padding:2px 2px 6px;border-bottom:1px solid #2a1216;';
  const totalBars = st.song.reduce((sum, s) => sum + (s.bars || 4), 0);
  hdr.innerHTML = '<span>🧱 STRUCTURE (' + st.song.length + ' BLOCS)</span><span style="color:#dc2626;font-weight:700;">' + totalBars + ' MES.</span>';
  wrap.appendChild(hdr);

  const expStr = document.createElement('button');
  expStr.type = 'button';
  expStr.id = 'dsExportStrBtn';
  expStr.textContent = '⬇ EXPORT MP3 (' + totalBars + ' MESURES)';
  expStr.style.cssText = 'width:100%;padding:9px;border:1px solid #dc2626;border-radius:4px;background:#7f1d1d;color:#fff;font-family:monospace;font-size:10px;font-weight:700;letter-spacing:0.08em;';
  expStr.onclick = () => triggerDsExport(expStr);
  wrap.appendChild(expStr);

  const modes = ['Full', 'Light', 'LPF', 'Half'];
  st.song.forEach((sec, idx) => {
    const isNow = (typeof secIdx !== 'undefined' && secIdx === idx);
    const card = document.createElement('div');
    card.dataset.secIdx = String(idx);
    card.style.cssText = 'padding:8px;border:1px solid ' + (isNow ? '#dc2626' : '#2a1216') + ';border-radius:4px;background:' + (isNow ? '#190609' : '#0d0608') + ';display:flex;flex-direction:column;gap:6px;';

    const top = document.createElement('div');
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;';
    const nm = document.createElement('span');
    nm.style.cssText = 'color:#fff;font-weight:700;font-size:11px;letter-spacing:0.04em;';
    nm.textContent = (idx + 1) + '. ' + (sec.name || 'BLOC') + (/intro/i.test(sec.name || '') ? (st.introHats !== false ? ' (MEL+HATS)' : ' (MEL SEULE)') : '');

    const ctrl = document.createElement('div');
    ctrl.style.cssText = 'display:flex;gap:4px;align-items:center;';

    const mkBtn = (txt, fn, red) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = txt;
      b.style.cssText = 'padding:3px 7px;border-radius:3px;font-size:9px;font-weight:700;font-family:monospace;border:1px solid ' + (red ? '#dc2626' : '#3b181f') + ';background:' + (red ? '#2b0b10' : '#090506') + ';color:' + (red ? '#fca5a5' : '#e2e8f0') + ';';
      b.onclick = fn;
      return b;
    };

    const minus = mkBtn('−', () => { sec.bars = Math.max(2, (sec.bars || 4) - 2); renderFullPages(); });
    const barLbl = document.createElement('span');
    barLbl.style.cssText = 'font-size:10px;color:#fca5a5;min-width:26px;text-align:center;';
    barLbl.textContent = (sec.bars || 4) + 'm';
    const plus = mkBtn('+', () => { sec.bars = Math.min(16, (sec.bars || 4) + 2); renderFullPages(); });
    const del = mkBtn('✕', () => {
      if (st.song.length > 1) {
        st.song.splice(idx, 1);
        if (typeof secIdx !== 'undefined' && secIdx >= st.song.length) secIdx = 0;
        renderFullPages();
      }
    }, true);

    ctrl.append(minus, barLbl, plus, del);
    top.append(nm, ctrl);

    const modeRow = document.createElement('div');
    modeRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;';
    modes.forEach((m) => {
      const active = sec.mode === m;
      const mb = document.createElement('button');
      mb.type = 'button';
      mb.textContent = m.toUpperCase();
      mb.style.cssText = 'flex:1;padding:4px 6px;border-radius:3px;font-size:9px;font-weight:700;font-family:monospace;border:1px solid ' + (active ? '#dc2626' : '#2a1216') + ';background:' + (active ? '#7f1d1d' : '#080405') + ';color:' + (active ? '#fff' : '#94a3b8') + ';';
      mb.onclick = () => { sec.mode = m; renderFullPages(); };
      modeRow.appendChild(mb);
    });

    card.append(top, modeRow);
    if (/intro/i.test(sec.name || '')) {
      const hBtn = document.createElement('button');
      hBtn.type = 'button';
      hBtn.className = 'dsIntroHatsToggle';
      const hOn = st.introHats !== false;
      hBtn.textContent = hOn ? 'HATS EN INTRO : ON' : 'HATS EN INTRO : OFF';
      hBtn.style.cssText = 'width:100%;padding:5px;border-radius:3px;font-size:9px;font-weight:700;font-family:monospace;border:1px solid ' + (hOn ? '#dc2626' : '#3b181f') + ';background:' + (hOn ? '#2b0b10' : '#080405') + ';color:' + (hOn ? '#fca5a5' : '#94a3b8') + ';';
      hBtn.onclick = () => {
        st.introHats = !hOn;
        renderFullPages();
        if (typeof renderNowPlayingHome === 'function') renderNowPlayingHome();
      };
      card.appendChild(hBtn);
    }
    wrap.appendChild(card);
  });

  // Boutons d'ajout rapide
  const addRow = document.createElement('div');
  addRow.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;';
  [['+ INTRO', 'Intro', 4, 'Light'], ['+ COUPLET', 'Couplet', 8, 'Full'], ['+ REFRAIN', 'Refrain', 8, 'Full'], ['+ PONT', 'Bridge', 4, 'LPF'], ['+ OUTRO', 'Outro', 4, 'LPF']].forEach(([lbl, n, br, md]) => {
    const ab = document.createElement('button');
    ab.type = 'button';
    ab.textContent = lbl;
    ab.style.cssText = 'flex:1;min-width:68px;padding:6px 4px;border-radius:3px;border:1px solid #3b181f;background:#120608;color:#fca5a5;font-size:9px;font-weight:700;font-family:monospace;';
    ab.onclick = () => {
      st.song.push({ name: n, bars: br, mode: md });
      renderFullPages();
    };
    addRow.appendChild(ab);
  });
  wrap.appendChild(addRow);

  root.appendChild(wrap);
}

(function bindAllStrButtons() {
  const hook = () => {
    const btns = Array.from(document.querySelectorAll('.term-top button, .dock button, #strBtn'));
    btns.forEach((b) => {
      const txt = (b.textContent || '').trim().toUpperCase();
      if ((b.id === 'strBtn' || txt === 'STR') && !b.dataset.strPageBound) {
        b.dataset.strPageBound = '1';
        b.onclick = (e) => {
          if (e && e.preventDefault) e.preventDefault();
          openPage(st.page === 'STR' ? 'MAIN' : 'STR');
        };
      }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
  setInterval(hook, 700);
})();


function noteNameFromHz(hz) {
  if (!hz || !isFinite(hz)) return '—';
  const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  return names[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
}

function ensureLiveMonitorDom() {
  const home = document.getElementById('dsNowPlaying');
  if (!home) return null;
  let mon = document.getElementById('dsRtMonitor');
  if (!mon) {
    mon = document.createElement('div');
    mon.id = 'dsRtMonitor';
    mon.style.cssText = 'padding:7px 8px;border:1px solid #dc2626;border-radius:4px;background:#100406;display:flex;flex-direction:column;gap:5px;flex-shrink:0;';
    mon.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:9px;font-family:monospace;">' +
        '<span id="rtStatus" style="color:#ef4444;font-weight:700;letter-spacing:0.1em;">○ EN DIRECT</span>' +
        '<span id="rtMeta" style="color:#fca5a5;font-weight:700;">—</span>' +
      '</div>' +
      '<div id="rtLeds" style="display:grid;grid-template-columns:repeat(6,1fr);gap:3px;">' +
        '<div data-l="MEL" style="text-align:center;font-size:8px;padding:3px 0;border-radius:2px;border:1px solid #2a1216;background:#080405;color:#64748b;font-weight:700;">MEL</div>' +
        '<div data-l="808" style="text-align:center;font-size:8px;padding:3px 0;border-radius:2px;border:1px solid #2a1216;background:#080405;color:#64748b;font-weight:700;">808</div>' +
        '<div data-l="KICK" style="text-align:center;font-size:8px;padding:3px 0;border-radius:2px;border:1px solid #2a1216;background:#080405;color:#64748b;font-weight:700;">KICK</div>' +
        '<div data-l="CLAP" style="text-align:center;font-size:8px;padding:3px 0;border-radius:2px;border:1px solid #2a1216;background:#080405;color:#64748b;font-weight:700;">CLAP</div>' +
        '<div data-l="HAT" style="text-align:center;font-size:8px;padding:3px 0;border-radius:2px;border:1px solid #2a1216;background:#080405;color:#64748b;font-weight:700;">HAT</div>' +
        '<div data-l="WAVE" style="text-align:center;font-size:8px;padding:3px 0;border-radius:2px;border:1px solid #2a1216;background:#080405;color:#64748b;font-weight:700;">WAVE</div>' +
      '</div>' +
      '<div id="rtStepRow" style="display:grid;grid-template-columns:repeat(16,1fr);gap:2px;">' +
        Array(16).fill('<div class="rt-s" style="height:5px;border-radius:1px;background:#1a0a0d;"></div>').join('') +
      '</div>';
    home.insertBefore(mon, home.firstChild);
  }
  return mon;
}

function tickLiveMonitor() {
  const isPlay = (typeof playing !== 'undefined' && playing);
  if (!isPlay && Array.isArray(window._rtQueue) && window._rtQueue.length) {
    window._rtQueue.length = 0;
  }

  let s = (typeof step !== 'undefined' ? ((step % 16) + 16) % 16 : 0);
  let b = (typeof bar !== 'undefined' ? bar : 0);
  let si = (typeof secIdx !== 'undefined' ? secIdx : 0);

  if (isPlay && typeof ctx !== 'undefined' && ctx && Array.isArray(window._rtQueue) && window._rtQueue.length) {
    const nowT = ctx.currentTime;
    let hit = null;
    for (let qi = window._rtQueue.length - 1; qi >= 0; qi--) {
      if (window._rtQueue[qi].t <= nowT + 0.015) { hit = window._rtQueue[qi]; break; }
    }
    if (hit) {
      s = hit.sIdx;
      b = hit.bar;
      si = hit.secIdx;
    }
  }

  const sec = (st.song && st.song[si]) ? st.song[si] : { name: '—', bars: 4, mode: 'Full' };

  // 1. Met à jour le badge de section dans la barre du haut (#secTag)
  const secTagEl = document.getElementById('secTag');
  if (secTagEl) {
    const txt = (sec.name || '—').toUpperCase() + ' ' + (b + 1) + '/' + (sec.bars || 4);
    if (secTagEl.textContent !== txt) secTagEl.textContent = txt;
  }

  // 2. Met à jour en direct le surlignage rouge des blocs sur la page STR
  if (st.page === 'STR') {
    document.querySelectorAll('[data-sec-idx]').forEach((card) => {
      const idx = parseInt(card.dataset.secIdx, 10);
      const active = (idx === si);
      card.style.borderColor = active ? '#dc2626' : '#2a1216';
      card.style.background = active ? '#190609' : '#0d0608';
    });
  }

  // 3. Met à jour le moniteur EN DIRECT sur MAIN
  if (!st.page || st.page === 'MAIN') {
    const mon = ensureLiveMonitorDom();
    if (mon) {
      const isIntro = /intro/i.test(sec.name || '');
      const _c8rt = (st.banks && st.banks['808'] && st.banks['808'][0]) ? st.banks['808'][0] : null; const rootProg = (_c8rt && Array.isArray(_c8rt.prog) && _c8rt.prog.length === 4) ? _c8rt.prog : [0, 0, -4, -5];
      const emoShift = get808EmoShift(_c8rt, b);
      const bassHz = (st.key && st.key.root) ? st.key.root * Math.pow(2, emoShift / 12) : 0;
      const bassNote = noteNameFromHz(bassHz);

      const stEl = document.getElementById('rtStatus');
      if (stEl) {
        const _secLbl = (sec.name || '—').toUpperCase() + ' ' + (b + 1) + '/' + (sec.bars || 4);
        stEl.textContent = (isPlay ? '● LIVE · ' : '○ PAUSE · ') + _secLbl;
        stEl.style.color = isPlay ? '#ef4444' : '#94a3b8';
      }
      const metaEl = document.getElementById('rtMeta');
      if (metaEl) {
        const _kLbl = (st.key && st.key.name) ? st.key.name.split(' ')[0] : '—';
        metaEl.textContent = _kLbl + ' · ' + (st.bpm || 120) + ' BPM · 808: ' + bassNote + ' · ' + ((st.melCfg && st.melCfg.inst) || 'FLUTE') + ' · ' + ((sec.mode || 'FULL').toUpperCase());
      }

      const curM = (st.banks && st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0] : null;
      const cur8 = (st.banks && st.banks['808'] && st.banks['808'][0]) ? st.banks['808'][0] : null;
      const curB = (st.banks && st.banks.BEAT && st.banks.BEAT[0]) ? st.banks.BEAT[0] : null;
      const hatsArr = (isIntro || sec.mode === 'Light') ? ((typeof PBEAT !== 'undefined' && PBEAT[0] && PBEAT[0].hats) || []) : ((curB && curB.hats) || []);

      const active = {
        MEL: isPlay && !!(curM && curM.deg && curM.deg[s] >= 0),
        '808': isPlay && !isIntro && !!(cur8 && cur8.st && cur8.st.includes(s)),
        KICK: isPlay && !isIntro && !!(cur8 && cur8.st && cur8.st.includes(s)),
        CLAP: isPlay && !isIntro && s === 8,
        HAT: isPlay && (!isIntro || st.introHats !== false) && hatsArr.includes(s),
        WAVE: isPlay && !isIntro && s < 4
      };
      mon.querySelectorAll('#rtLeds [data-l]').forEach((el) => {
        const on = !!active[el.dataset.l];
        el.style.background = on ? '#dc2626' : '#080405';
        el.style.borderColor = on ? '#fca5a5' : '#2a1216';
        el.style.color = on ? '#fff' : '#64748b';
      });
      const stepEls = mon.querySelectorAll('#rtStepRow .rt-s');
      for (let i = 0; i < stepEls.length; i++) {
        const isNow = isPlay && i === s;
        const hasM = !!(curM && curM.deg && curM.deg[i] >= 0);
        stepEls[i].style.background = isNow ? '#ef4444' : (hasM ? '#7f1d1d' : '#1a0a0d');
      }
    }
  }
  requestAnimationFrame(tickLiveMonitor);
}
if (!window._rtMonitorStarted) {
  window._rtMonitorStarted = true;
  requestAnimationFrame(tickLiveMonitor);
}


const DS_FAV_KEY = 'ds_favorites_v1';
function getFavs() {
  try {
    const raw = localStorage.getItem(DS_FAV_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (_) { return []; }
}
function saveFavs(arr) {
  try { localStorage.setItem(DS_FAV_KEY, JSON.stringify(arr)); } catch (_) {}
}
function addCurrentToFavs() {
  const favs = getFavs();
  const m0 = (st.banks && st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0] : null;
  const label = ((st.key && st.key.name) ? st.key.name.split(' ')[0] : 'KEY') + ' · ' + (st.bpm || 120) + ' · ' + ((st.melCfg && st.melCfg.inst) || 'FLUTE');
  const snap = {
    id: Date.now(),
    label,
    key: st.key ? JSON.parse(JSON.stringify(st.key)) : null,
    bpm: st.bpm || 120,
    melCfg: st.melCfg ? JSON.parse(JSON.stringify(st.melCfg)) : null,
    banks: st.banks ? JSON.parse(JSON.stringify(st.banks)) : null,
    song: Array.isArray(st.song) ? JSON.parse(JSON.stringify(st.song)) : null,
    fxCfg: st.fxCfg ? JSON.parse(JSON.stringify(st.fxCfg)) : null,
    melName: m0 ? (m0.name || 'MEL') : 'MEL'
  };
  favs.unshift(snap);
  saveFavs(favs.slice(0, 30));
  if (typeof render === 'function') render();
  showDsToast('★ AJOUTÉ AUX FAVORIS (' + favs.length + ')');
}
function loadFav(fav) {
  if (!fav) return;
  if (fav.key) st.key = JSON.parse(JSON.stringify(fav.key));
  if (fav.bpm) st.bpm = fav.bpm;
  if (fav.melCfg) {
    st.melCfg = JSON.parse(JSON.stringify(fav.melCfg));
    st.melInst = st.melCfg.inst;
    st.melChord = st.melCfg.play === 'CHORD';
  }
  if (fav.banks) {
    st.banks = JSON.parse(JSON.stringify(fav.banks));
    if (st.banks.BEAT && st.banks.BEAT[0] && typeof PBEAT !== 'undefined' && PBEAT.length) PBEAT[0] = st.banks.BEAT[0];
    if (st.banks['808'] && st.banks['808'][0] && typeof P808 !== 'undefined' && P808.length) P808[0] = st.banks['808'][0];
  }
  if (Array.isArray(fav.song)) st.song = JSON.parse(JSON.stringify(fav.song));
  if (fav.fxCfg) st.fxCfg = JSON.parse(JSON.stringify(fav.fxCfg));
  if (typeof playing !== 'undefined' && !playing) {
    if (typeof step !== 'undefined') step = 0;
    if (typeof bar !== 'undefined') bar = 0;
    if (typeof secIdx !== 'undefined') secIdx = 0;
  }
  if (typeof render === 'function') render();
  if (typeof openPage === 'function') openPage('MAIN');
  showDsToast('★ CHARGÉ : ' + fav.label);
}
function showDsToast(txt) {
  try {
    let toast = document.getElementById('dsGenToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'dsGenToast';
      toast.style.cssText = 'position:fixed;left:50%;bottom:66px;transform:translateX(-50%);z-index:10050;padding:5px 10px;border-radius:0;background:#0a0303;border:1px solid #7f1d1d;color:#fca5a5;font-size:10px;font-weight:700;letter-spacing:0.06em;white-space:nowrap;pointer-events:none;transition:opacity 0.25s;';
      document.body.appendChild(toast);
    }
    toast.textContent = txt;
    toast.style.opacity = '1';
    clearTimeout(window._dsGenToastTimer);
    window._dsGenToastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2000);
  } catch (_) {}
}
function renderFavsModal() {
  let ov = document.getElementById('dsFavOverlay');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'dsFavOverlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10020;background:rgba(5,3,4,0.92);display:flex;align-items:center;justify-content:center;padding:14px;';
    document.body.appendChild(ov);
  }
  const favs = getFavs();
  const listHtml = favs.length ? favs.map((f, i) =>
    '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px;border:1px solid #3b181f;border-radius:4px;background:#0d0608;gap:6px;">' +
      '<div data-load="' + i + '" style="flex:1;min-width:0;cursor:pointer;">' +
        '<div style="color:#fff;font-size:10px;font-weight:700;">' + f.label + '</div>' +
        '<div style="color:#94a3b8;font-size:8px;">' + (f.melName || 'MEL') + '</div>' +
      '</div>' +
      '<button type="button" data-del="' + i + '" style="padding:4px 7px;border:1px solid #dc2626;background:#2b0b10;color:#fca5a5;border-radius:3px;font-size:9px;font-weight:700;">✕</button>' +
    '</div>'
  ).join('') : '<div style="color:#94a3b8;font-size:10px;text-align:center;padding:18px 0;">Aucun favori enregistré.<br>Appuie sur ★ AJOUTER pour garder un beat.</div>';

  ov.innerHTML =
    '<div style="width:100%;max-width:360px;max-height:78vh;display:flex;flex-direction:column;gap:8px;padding:12px;border:1px solid #dc2626;border-radius:6px;background:#090506;font-family:monospace;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="color:#fca5a5;font-weight:700;font-size:11px;letter-spacing:0.08em;">★ MES FAVORIS (' + favs.length + ')</span>' +
        '<button type="button" id="dsFavClose" style="padding:3px 8px;border:1px solid #3b181f;background:#120608;color:#e2e8f0;border-radius:3px;font-size:10px;">✕</button>' +
      '</div>' +
      '<button type="button" id="dsFavAddNow" style="padding:7px;border:1px solid #dc2626;background:#7f1d1d;color:#fff;border-radius:4px;font-size:10px;font-weight:700;font-family:monospace;">★ SAUVEGARDER LE BEAT ACTUEL</button>' +
      '<div style="overflow-y:auto;display:flex;flex-direction:column;gap:5px;">' + listHtml + '</div>' +
    '</div>';
  ov.style.display = 'flex';
  ov.querySelector('#dsFavClose').onclick = () => { ov.style.display = 'none'; };
  ov.querySelector('#dsFavAddNow').onclick = () => { addCurrentToFavs(); renderFavsModal(); };
  ov.querySelectorAll('[data-load]').forEach((el) => {
    el.onclick = () => {
      const idx = parseInt(el.dataset.load, 10);
      loadFav(getFavs()[idx]);
      ov.style.display = 'none';
    };
  });
  ov.querySelectorAll('[data-del]').forEach((el) => {
    el.onclick = (e) => {
      e.stopPropagation();
      const idx = parseInt(el.dataset.del, 10);
      const arr = getFavs();
      arr.splice(idx, 1);
      saveFavs(arr);
      renderFavsModal();
    };
  });
}

// Au démarrage : ne garde QUE les favoris (efface tout état non-favori résiduel)
(function purgeNonFavStateOnBoot() {
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k !== DS_FAV_KEY && /^ds[_-]/i.test(k)) localStorage.removeItem(k);
    });
  } catch (_) {}
})();


async function triggerDsExport(btn) {
  if (window._dsExportBusy) return;
  const defName = ((st.key && st.key.name) ? st.key.name.split(' ')[0] : 'DS') + '_' + (st.bpm || 120) + 'bpm';
  let chosen = defName;
  if (typeof askExportTitle === 'function') {
    chosen = await askExportTitle(defName);
    if (!chosen) return;
  }
  if (typeof window.dsExportAudio !== 'function') {
    if (typeof showDsToast === 'function') showDsToast('Export indisponible');
    return;
  }
  /* pauseBeforeExport */
  if (typeof playing !== 'undefined' && playing) {
    const playBtn = document.getElementById('play') || document.getElementById('playBtn');
    if (playBtn) playBtn.click();
  }
  window._dsExportBusy = true;
  const orig = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.style.opacity = '0.6';
    btn.textContent = '⏳ ENCODAGE MP3...';
  }
  if (typeof showDsToast === 'function') showDsToast('⏳ Rendu MP3 en cours...');
  try {
    await new Promise((r) => setTimeout(r, 40));
    await window.dsExportAudio(chosen);
    if (typeof showDsToast === 'function') showDsToast('✓ MP3 exporté dans Download/');
  } catch (err) {
    if (typeof showDsToast === 'function') showDsToast('Erreur export: ' + (err && err.message ? err.message : err));
  } finally {
    window._dsExportBusy = false;
    if (btn) {
      btn.disabled = false;
      btn.style.opacity = '';
      btn.textContent = orig || '⬇ EXPORT MP3';
    }
  }
}


function encodeAudioBufferToMp3B64(audioBuf, kbps) {
  const L = audioBuf.getChannelData(0);
  const R = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : L;
  const n = L.length;

  // Mesure du peak global puis normalisation à -0.8 dBFS (0.912)
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const al = Math.abs(L[i]);
    const ar = Math.abs(R[i]);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  const targetPeak = Math.pow(10, -0.8 / 20); // 0.9120
  const gain = peak > targetPeak ? targetPeak / peak : 1.0; /* DS-NIVEAU : meme volume que le studio */
  const normT = Math.tanh(1.12);

  const lInt = new Int16Array(n);
  const rInt = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    let lv = L[i] * gain;
    let rv = R[i] * gain;
    // Soft-clip ultra doux pour garder du punch sans saturer
    lv = Math.max(-1, Math.min(1, lv));
    rv = Math.max(-1, Math.min(1, rv));
    lInt[i] = lv < 0 ? lv * 0x8000 : lv * 0x7FFF;
    rInt[i] = rv < 0 ? rv * 0x8000 : rv * 0x7FFF;
  }
  const _dsHardCeil = 0.871; // -1.2 dBFS anti inter-sample clip
  const _ch0 = audioBuf.getChannelData(0);
  const _ch1 = audioBuf.numberOfChannels > 1 ? audioBuf.getChannelData(1) : _ch0;
  let _pk = 0;
  for (let i = 0; i < _ch0.length; i++) {
    const a0 = Math.abs(_ch0[i]), a1 = Math.abs(_ch1[i]);
    if (a0 > _pk) _pk = a0;
    if (a1 > _pk) _pk = a1;
  }
  if (_pk > _dsHardCeil) {
    const _sc = _dsHardCeil / _pk;
    for (let i = 0; i < _ch0.length; i++) {
      _ch0[i] *= _sc;
      if (_ch1 !== _ch0) _ch1[i] *= _sc;
    }
  }
  const encoder = new window.lamejs.Mp3Encoder(2, audioBuf.sampleRate, kbps || 192);
  const chunk = 1152;
  const parts = [];
  for (let i = 0; i < n; i += chunk) {
    const buf = encoder.encodeBuffer(lInt.subarray(i, i + chunk), rInt.subarray(i, i + chunk));
    if (buf.length > 0) parts.push(buf);
  }
  const end = encoder.flush();
  if (end.length > 0) parts.push(end);

  let total = 0;
  for (let i = 0; i < parts.length; i++) total += parts[i].length;
  const merged = new Uint8Array(total);
  let off = 0;
  for (let i = 0; i < parts.length; i++) {
    merged.set(parts[i], off);
    off += parts[i].length;
  }
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < merged.length; i += step) {
    bin += String.fromCharCode.apply(null, merged.subarray(i, i + step));
  }
  return btoa(bin);
}


function renderKeyPage(root) {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:4px 0 12px;';

  // BPM contrôles
  const bpmBox = document.createElement('div');
  bpmBox.style.cssText = 'padding:8px;border:1px solid #2a1216;background:#0d0608;border-radius:4px;display:flex;flex-direction:column;gap:6px;';
  const bpmTop = document.createElement('div');
  bpmTop.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
  const bpmLbl = document.createElement('span');
  bpmLbl.style.cssText = 'font-size:11px;letter-spacing:0.12em;color:#e5e7eb;font-weight:700;';
  bpmLbl.textContent = 'BPM · ' + (st.bpm || 120);
  const bpmCtrl = document.createElement('div');
  bpmCtrl.style.cssText = 'display:flex;gap:6px;';
  const mkB = (txt, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini';
    b.textContent = txt;
    b.onclick = fn;
    return b;
  };
  bpmCtrl.append(
    mkB('−1', () => { st.bpm = Math.max(80, (st.bpm || 120) - 1); render(); renderFullPages(); }),
    mkB('+1', () => { st.bpm = Math.min(180, (st.bpm || 120) + 1); render(); renderFullPages(); }),
    mkB('↻ HARMONIE', () => { if (typeof rndHarmonyKey === 'function') rndHarmonyKey(); renderFullPages(); })
  );
  bpmTop.append(bpmLbl, bpmCtrl);
  bpmBox.appendChild(bpmTop);

  const presets = document.createElement('div');
  presets.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;';
  [120, 126, 130, 136, 140, 149].forEach((v) => {
    const pb = document.createElement('button');
    pb.type = 'button';
    const on = st.bpm === v;
    pb.style.cssText = 'padding:4px 8px;border-radius:3px;font-size:10px;border:1px solid ' + (on ? '#dc2626' : '#2a1216') + ';background:' + (on ? '#2b0b10' : '#080405') + ';color:' + (on ? '#fff' : '#94a3b8') + ';';
    pb.textContent = String(v);
    pb.onclick = () => { st.bpm = v; render(); renderFullPages(); };
    presets.appendChild(pb);
  });
  bpmBox.appendChild(presets);
  wrap.appendChild(bpmBox);

  // Grille des tonalités (KEYS)
  const kTitle = document.createElement('div');
  kTitle.style.cssText = 'font-size:10px;letter-spacing:0.12em;color:#94a3b8;margin-top:2px;';
  kTitle.textContent = 'TONALITÉ / GAMME';
  wrap.appendChild(kTitle);

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;';
  (typeof KEYS !== 'undefined' ? KEYS : []).forEach((k) => {
    const on = st.key && st.key.name === k.name;
    const card = document.createElement('button');
    card.type = 'button';
    card.style.cssText = 'text-align:left;padding:8px;border-radius:4px;border:1px solid ' + (on ? '#dc2626' : '#2a1216') + ';background:' + (on ? '#23080d' : '#090506') + ';color:#fff;font-family:monospace;';
    card.innerHTML = '<div style="font-size:11px;font-weight:700;color:' + (on ? '#fca5a5' : '#e5e7eb') + ';">' + k.name + '</div>'
      + '<div style="font-size:9px;color:#94a3b8;margin-top:2px;">' + (k.mode || '') + ' · ' + (k.bpm || st.bpm) + ' BPM</div>';
    card.onclick = () => {
      st.key = k;
      if (k.bpm) st.bpm = k.bpm;
      if (typeof rndTrack === 'function') rndTrack('MEL');
      if (typeof render === 'function') render();
      renderFullPages();
    };
    grid.appendChild(card);
  });
  wrap.appendChild(grid);
  root.appendChild(wrap);
}


setInterval(() => {
  try {
    const rack = document.getElementById('termRack');
    if (!rack || typeof st === 'undefined') return;
    const cur = (st.page === 'MAIN' || !st.page) ? 'MAIN'
      : (st.page === 'LIB' ? st.libTab
      : (st.page === 'STR' ? 'SONG'
      : st.page));
    rack.querySelectorAll('.rbtn').forEach((b) => {
      const dt = b.getAttribute('data-t');
      b.classList.toggle('on', dt === cur);
    });
  } catch (_) {}
}, 250);


// === PACK HIT PROFILES & NOUVELLES VARIANTES (sans modifier generateHypnoticMel) ===
(function initHitProfiles() {
  if (window._dsHitPackLoaded) return;
  window._dsHitPackLoaded = true;

  if (typeof PMEL !== 'undefined' && Array.isArray(PMEL)) {
    [
      { name: 'Pyramide Loop', mode: 'Mineur', deg: [0, -1, 4, -1, 3, -1, 1, -1, 0, -1, 2, -1, 1, -1, -1, -1] },
      { name: 'Superhero Motif', mode: 'Phrygien', deg: [0, -1, -1, 4, -1, -1, 3, -1, 0, -1, 1, -1, 0, -1, -1, -1] },
      { name: 'Void Drone', mode: 'Phrygien', deg: [0, -1, -1, -1, -1, -1, 1, -1, 0, -1, -1, -1, 4, -1, 1, -1] },
      { name: 'Midnight 11A', mode: 'Harmonique', deg: [4, -1, 3, -1, 2, -1, 0, -1, 4, -1, 6, -1, 4, -1, 0, -1] }
    ].forEach((m) => {
      if (!PMEL.some((x) => x && x.name === m.name)) PMEL.push(m);
    });
  }

  if (typeof P808 !== 'undefined' && Array.isArray(P808)) {
    [
      { name: 'Pyramide Pulse', st: [0, 6, 10, 14], off: [0, 0, 1, -4], sl: 14, prog: [0, 0, -4, -5] },
      { name: 'Superhero Drop', st: [0, 3, 10, 13], off: [0, 0, -4, 1], sl: 13, prog: [0, -2, -4, -5] },
      { name: 'Void Crush', st: [0, 10], off: [0, -4], sl: 10, prog: [0, 0, 1, -4] },
      { name: 'Nocturne Bounce', st: [0, 4, 9, 12, 14], off: [0, 0, 3, -4, 1], sl: 14, prog: [0, -4, -5, -2] }
    ].forEach((b) => {
      if (!P808.some((x) => x && x.name === b.name)) P808.push(b);
    });
  }

  if (typeof PBEAT !== 'undefined' && Array.isArray(PBEAT)) {
    [
      { name: 'Pyramide Tight', hats: [0, 2, 4, 6, 8, 10, 12, 14], rolls: [6, 14] },
      { name: 'Superhero Pocket', hats: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15], rolls: [10, 15] },
      { name: 'Void Dry', hats: [0, 4, 8, 12, 14], rolls: [14] },
      { name: 'Glacial Roll', hats: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14], rolls: [2, 10, 14] }
    ].forEach((bt) => {
      if (!PBEAT.some((x) => x && x.name === bt.name)) PBEAT.push(bt);
    });
  }
})();

window.DS_HIT_PROFILES = [
  { id: 'PYRAMIDE', bpm: 125, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Mineur', beatName: 'Pyramide Tight', b808Name: 'Pyramide Pulse', melName: 'Pyramide Loop' },
  { id: 'OMEGA', bpm: 120, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Phrygien', beatName: 'Void Dry', b808Name: 'Void Crush', melName: 'Void Drone' },
  { id: 'SUPERHERO', bpm: 117, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Phrygien', beatName: 'Superhero Pocket', b808Name: 'Superhero Drop', melName: 'Superhero Motif' },
  { id: 'VOID', bpm: 130, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Phrygien', beatName: 'Void Dry', b808Name: 'Void Crush', melName: 'Void Drone' },
  { id: 'MEMPHIS 130', bpm: 130, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Harmonique', beatName: 'Glacial Roll', b808Name: 'Nocturne Bounce', melName: 'Midnight 11A' }
];

function applyHitProfileOnGenAll() {
  try {
    const L = window._dsLocks || {};
    const list = window.DS_HIT_PROFILES || [];
    if (!list.length) return;
    const prev = window._lastHitProfile || '';
    const choices = list.length > 1 ? list.filter((p) => p.id !== prev) : list;
    const prof = choices[Math.floor(Math.random() * choices.length)];
    window._lastHitProfile = prof.id;

    if (!L.KEY) {
      st.bpm = prof.bpm;
      if (typeof KEYS !== 'undefined' && Array.isArray(KEYS) && KEYS.length) {
        const km = KEYS.filter((k) => k && k.mode === prof.mode);
        if (km.length) st.key = km[Math.floor(Math.random() * km.length)];
      }
    }
    if (!L.MEL && st.melCfg) {
      const inst = prof.insts[Math.floor(Math.random() * prof.insts.length)];
      const play = prof.plays[Math.floor(Math.random() * prof.plays.length)];
      st.melCfg.inst = inst;
      st.melInst = inst;
      st.melCfg.play = play;
      st.melChord = (play === 'CHORD');
    }
    if (!L.BEAT && typeof PBEAT !== 'undefined' && Array.isArray(PBEAT)) {
      const bt = PBEAT.find((x) => x && x.name === prof.beatName);
      if (bt) st.banks.BEAT = Array.of(bt);
    }
    if (!L['808'] && typeof P808 !== 'undefined' && Array.isArray(P808)) {
      const b8 = P808.find((x) => x && x.name === prof.b808Name);
      if (b8) st.banks['808'] = Array.of(b8);
    }
    if (typeof showDsToast === 'function') showDsToast('⚡ ' + prof.id + ' · ' + st.bpm + ' BPM · ' + (st.key ? st.key.name.split(' ')[0] : ''));
  } catch (_) {}
}


(function installMainSurgicalPadUI() {
  if (document.getElementById('dsMainPadCSS')) return;
  const stEl = document.createElement('style');
  stEl.id = 'dsMainPadCSS';
  stEl.textContent = `
    #dsNowPlaying #rtLeds {
      display: grid !important;
      grid-template-columns: repeat(3, 1fr) !important;
      gap: 6px !important;
    }
    #dsNowPlaying #rtLeds [data-l] {
      padding: 12px 6px !important;
      font-size: 11px !important;
      font-weight: 700 !important;
      letter-spacing: 0.14em !important;
      border-radius: 5px !important;
      text-align: center !important;
      transition: background 0.06s, border-color 0.06s, transform 0.06s !important;
    }
    #dsNowPlaying #rtStepRow {
      display: grid !important;
      grid-template-columns: repeat(16, 1fr) !important;
      gap: 2px !important;
      margin: 2px 0 !important;
    }
    #dsNowPlaying #dsQuick808Bar {
      border: 1px solid #4c141c !important;
      background: #0b0507 !important;
      padding: 8px !important;
      gap: 6px !important;
    }
    #dsMainGen808Btn {
      width: 100%;
      padding: 11px 10px;
      border: 1px solid #dc2626;
      background: linear-gradient(180deg, #320a10, #1c0508);
      color: #fff;
      font-family: monospace;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.12em;
      border-radius: 4px;
      cursor: pointer;
    }
    #dsMainGen808Btn:active { transform: scale(0.98); background: #4b0d16; }
  `;
  document.head.appendChild(stEl);
})();

setInterval(() => {
  try {
    if (typeof st !== 'undefined' && st.page && st.page !== 'MAIN') return;
    const bar808 = document.getElementById('dsQuick808Bar');
    if (!bar808) return;
    if (!document.getElementById('dsMainGen808Btn')) {
      const btn = document.createElement('button');
      btn.id = 'dsMainGen808Btn';
      btn.type = 'button';
      btn.textContent = '⚡ GEN HYPNO + 808';
      btn.onclick = () => {
        if (typeof runGenAllWithStatus === 'function') runGenAllWithStatus(btn);
        else if (typeof genAll === 'function') genAll();
      };
      bar808.insertBefore(btn, bar808.firstChild);
    }
  } catch (_) {}
}, 250);


// === CONSOLE TERMINAL DSP LIVE (MAIN — minimaliste noir & rouge sang, minimisable) ===
(function installRawTerminalUI() {
  const oldCss = document.getElementById('dsRawTermCSS');
  if (oldCss) oldCss.remove();
  const oldPad = document.getElementById('dsMainPadCSS');
  if (oldPad) oldPad.remove();

  const stEl = document.createElement('style');
  stEl.id = 'dsRawTermCSS';
  stEl.textContent = `
    #dsNowPlaying {
      background: #020202 !important;
      font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace !important;
      padding: 6px 8px !important;
      gap: 6px !important;
      box-shadow: none !important;
    }
    #dsNowPlaying * {
      box-shadow: none !important;
      text-shadow: none !important;
    }
    #dsNowPlaying #rtLeds {
      display: grid !important;
      grid-template-columns: repeat(6, 1fr) !important;
      gap: 2px !important;
    }
    #dsNowPlaying #rtLeds [data-l] {
      padding: 5px 2px !important;
      font-size: 9px !important;
      font-weight: 700 !important;
      letter-spacing: 0.06em !important;
      border-radius: 0 !important;
      border: 1px solid #1f0a0a !important;
      background: #060606 !important;
      text-align: center !important;
    }
    #dsNowPlaying #rtStepRow {
      display: grid !important;
      grid-template-columns: repeat(16, 1fr) !important;
      gap: 1px !important;
    }
    #dsNowPlaying #dsQuick808Bar {
      border: 1px solid #1f0a0a !important;
      border-left: 2px solid #991b1b !important;
      background: #050505 !important;
      border-radius: 0 !important;
      padding: 6px !important;
      gap: 5px !important;
    }
    #dsMainGen808Btn {
      width: 100%;
      padding: 8px;
      border: 1px solid #991b1b;
      border-radius: 0;
      background: #0c0304;
      color: #dc2626;
      font-family: monospace;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-align: left;
    }
    #dsMainGen808Btn:active { background: #7f1d1d; color: #fff; }
    
/* KILL_OLD_TERM */
#dsTermPanel { display: none !important; pointer-events: none !important; visibility: hidden !important; height: 0 !important; overflow: hidden !important; }
#dsTermPanel { display: none !important; }
/* dead */
#dsTermPanelDead {
      border: 1px solid #1f0a0a;
      border-left: 2px solid #7f1d1d;
      background: #030303;
      font-family: monospace;
      display: flex;
      flex-direction: column;
    }
    #dsTermHead {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 6px;
      border-bottom: 1px solid #160707;
      background: #060303;
      font-size: 9px;
      letter-spacing: 0.1em;
      color: #71717a;
    }
    #dsTermToggleBtn {
      border: 1px solid #3f1010;
      background: #090303;
      color: #b91c1c;
      font-family: monospace;
      font-size: 9px;
      padding: 2px 6px;
      border-radius: 0;
    }
    #dsTermLogWrap {
      padding: 6px;
      font-size: 9.5px;
      line-height: 1.38;
      color: #71717a;
      min-height: 120px;
      max-height: 230px;
      overflow-y: auto;
      white-space: pre;
    }
    #dsTermLogWrap.min { display: none !important; }
    .t-row { display: block; overflow: hidden; text-overflow: ellipsis; }
    .t-ts { color: #3f3f46; }
    .t-sec { color: #b91c1c; font-weight: 700; }
    .t-hot { color: #dc2626; }
    .t-ok { color: #a1a1aa; }
    .t-cmd { color: #dc2626; font-weight: 700; }
    @keyframes dsBlink { 0%,49% { opacity: 1; } 50%,100% { opacity: 0; } }
    #dsTermCursor { color: #991b1b; animation: dsBlink 1s infinite; }
  `;
  document.head.appendChild(stEl);

  window._dsTermLines = window._dsTermLines || [];
  window._dsTermLastKey = '';
  if (typeof window._dsTermMin === 'undefined') window._dsTermMin = false;

  window._dsLogEvent = function (tag, msg, cls) { return; // disabled

    try {
      const t = (typeof ctx !== 'undefined' && ctx) ? ctx.currentTime : 0;
      const mm = String(Math.floor(t / 60)).padStart(2, '0');
      const ss = (t % 60).toFixed(2).padStart(5, '0');
      const line = '<span class="t-row"><span class="t-ts">[' + mm + ':' + ss + ']</span> '
        + '<span class="' + (cls || 't-ok') + '">' + String(tag).padEnd(4, ' ') + '</span> ' + msg + '</span>';
      window._dsTermLines.push(line);
      if (window._dsTermLines.length > 60) window._dsTermLines.splice(0, window._dsTermLines.length - 60);
    } catch (_) {}
  };
  if (!window._dsTermLines.length) {
    window._dsLogEvent('SYS', 'D.S // TERM DSP READY', 't-cmd');
  }
})();

setInterval(() => {
  try {
    if (typeof st === 'undefined' || (st.page && st.page !== 'MAIN')) return;
    const home = document.getElementById('dsNowPlaying');
    if (!home) return;

    const gBtn = document.getElementById('dsMainGen808Btn');
    if (gBtn && !gBtn.dataset.termStyled) {
      gBtn.dataset.termStyled = '1';
      gBtn.textContent = '> ./gen_hypno --808 --sync';
      const origClick = gBtn.onclick;
      gBtn.onclick = () => {
        if (window._dsLogEvent) window._dsLogEvent('CMD', '> ./gen_hypno --808 --sync', 't-cmd');
        if (origClick) origClick();
      };
    }

    let panel = document.getElementById('dsTermPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'dsTermPanel';
      const head = document.createElement('div');
      head.id = 'dsTermHead';
      const title = document.createElement('span');
      return; // OLD DSP // LOG DISABLED
      const tgl = document.createElement('button');
      tgl.id = 'dsTermToggleBtn';
      tgl.type = 'button';
      tgl.onclick = () => {
        window._dsTermMin = !window._dsTermMin;
        const lw = document.getElementById('dsTermLogWrap');
        if (lw) lw.classList.toggle('min', window._dsTermMin);
        tgl.textContent = window._dsTermMin ? '[+] TERM' : '[–] TERM';
      };
      tgl.textContent = window._dsTermMin ? '[+] TERM' : '[–] TERM';
      head.append(title, tgl);

      const wrap = document.createElement('div');
      wrap.id = 'dsTermLogWrap';
      if (window._dsTermMin) wrap.classList.add('min');
      const out = document.createElement('div');
      out.id = 'dsTermOut';
      const cur = document.createElement('div');
      cur.innerHTML = '<span style="color:#3f3f46;">ds:~$ </span><span id="dsTermCursor">▌</span>';
      wrap.append(out, cur);
      panel.append(head, wrap);
      home.appendChild(panel);
    }

    const q = window._rtQueue;
    if (q && q.length && typeof playing !== 'undefined' && playing && typeof ctx !== 'undefined' && ctx) {
      const now = ctx.currentTime;
      let ev = null;
      for (let i = q.length - 1; i >= 0; i--) {
        if (q[i].t <= now + 0.02) { ev = q[i]; break; }
      }
      if (ev) {
        const key = ev.secIdx + ':' + ev.bar + ':' + ev.sIdx + ':' + ev.bNum;
        if (key !== window._dsTermLastKey) {
          window._dsTermLastKey = key;
          const sec = (st.song && st.song[ev.secIdx]) ? st.song[ev.secIdx] : { name: '—', mode: 'Full', bars: 4 };
          const isIntro = /intro/i.test(sec.name || '');
          const isBrk = (ev.bNum >= 4 && ev.bNum % 4 === 3);
          const c8 = (st.banks && st.banks['808'] && st.banks['808'][0]) ? st.banks['808'][0] : null;
          const cM = (st.banks && st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0] : null;
          const cB = (st.banks && st.banks.BEAT && st.banks.BEAT[0]) ? st.banks.BEAT[0] : null;
          const s = ev.sIdx;
          const parts = [];
          if (!isIntro && c8 && Array.isArray(c8.st) && c8.st.includes(s)) {
            parts.push('<span class="t-hot">808' + (c8.sl === s ? ':SL' : '') + '</span>');
          }
          if (!isIntro && s === 8) parts.push('CLAP');
          if (cB && Array.isArray(cB.hats) && cB.hats.includes(s) && (!isIntro || st.introHats !== false)) {
            parts.push(cB.rolls && cB.rolls.includes(s) ? 'HAT×3' : 'HAT');
          }
          if (cM && Array.isArray(cM.deg) && cM.deg[s] >= 0) {
            parts.push('MEL:d' + cM.deg[s]);
          }
          if (isBrk && s === 0) parts.push('<span class="t-hot">BRK</span>');
          const head = '<span class="t-sec">' + String(sec.name || 'SEC').toUpperCase().slice(0, 6).padEnd(6, ' ')
            + '</span> b' + String((ev.bar || 0) + 1).padStart(2, '0') + '/' + String(sec.bars || 4).padStart(2, '0')
            + ' s' + String(s).padStart(2, '0');
          if (parts.length || s % 4 === 0) {
            window._dsLogEvent('DSP', head + '  ' + (parts.join(' ') || '·'), 't-ok');
          }
        }
      }
    }

    const outEl = document.getElementById('dsTermOut');
    const wrapEl = document.getElementById('dsTermLogWrap');
    if (outEl && wrapEl && !window._dsTermMin && window._dsTermLines) {
      outEl.innerHTML = window._dsTermLines.join('');
      wrapEl.scrollTop = wrapEl.scrollHeight;
    }
  } catch (_) {}
}, 75);


// === PACK MAJESTY (APASHE) + BIBLIOTHÈQUE CLASSÉE PAR STYLE EN PADS (▶ SÉPARÉ) ===
(function initMajestyPack() {
  if (window._dsMajestyLoaded) return;
  window._dsMajestyLoaded = true;
  window._dsGenStyle = window._dsGenStyle || 'MEMPHIS';
  window._dsLibStyleFilter = window._dsLibStyleFilter || 'TOUT';

  if (typeof PMEL !== 'undefined' && Array.isArray(PMEL)) {
    [
      { name: 'Majesty Fanfare', style: 'MAJESTY', mode: 'Mineur', deg: [0, -1, 0, -1, 4, -1, 3, -1, 0, -1, 2, -1, 4, -1, 3, -1] },
      { name: 'Requiem Ostinato', style: 'MAJESTY', mode: 'Harmonique', deg: [0, 4, 2, 4, 0, 4, 3, 4, 1, 4, 2, 4, 6, 4, 0, -1] },
      { name: 'Crown March', style: 'MAJESTY', mode: 'Phrygien', deg: [0, -1, -1, -1, 1, -1, 4, -1, 0, -1, -1, -1, 3, -1, 1, -1] }
    ].forEach((m) => { if (!PMEL.some((x) => x && x.name === m.name)) PMEL.push(m); });
  }
  if (typeof P808 !== 'undefined' && Array.isArray(P808)) {
    [
      { name: 'Imperial Drop', style: 'MAJESTY', st: [0, 6, 12], off: [0, 0, -4], sl: 12, prog: [0, 0, -4, -5] },
      { name: 'Majesty Pulse', style: 'MAJESTY', st: [0, 4, 10, 14], off: [0, 0, -4, -2], sl: 14, prog: [0, -2, -4, -5] }
    ].forEach((b) => { if (!P808.some((x) => x && x.name === b.name)) P808.push(b); });
  }
  if (typeof PBEAT !== 'undefined' && Array.isArray(PBEAT)) {
    [
      { name: 'Cathedral Roll', style: 'MAJESTY', hats: [0, 2, 4, 6, 8, 10, 12, 13, 14, 15], rolls: [6, 13, 15] },
      { name: 'Imperial March', style: 'MAJESTY', hats: [0, 4, 6, 8, 12, 14], rolls: [14] }
    ].forEach((bt) => { if (!PBEAT.some((x) => x && x.name === bt.name)) PBEAT.push(bt); });
  }

  // Classement automatique par style de toutes les variantes existantes
  window._dsInferStyle = function (item) {
    if (!item) return 'MEMPHIS';
    if (item.style) return item.style;
    const n = String(item.name || '').toLowerCase();
    if (n.startsWith('hyp ·')) return 'HYPNO';
    if (/majest|requiem|crown|imperial|cathedr/.test(n)) return 'MAJESTY';
    if (/drill|uk|slide/.test(n)) return 'DRILL';
    if (/void|glacial|ice|frost|noir|alley|midnight/.test(n)) return 'GLACIAL';
    return 'MEMPHIS';
  };
})();

// Ajoute le mode MAJESTY séparé (144 / 160 BPM) dans applyHitProfileOnGenAll()
window._dsMajestyProfiles = [
  { id: 'MAJESTY 144', bpm: 144, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Harmonique', beatName: 'Cathedral Roll', b808Name: 'Imperial Drop', melName: 'Requiem Ostinato' },
  { id: 'MAJESTY 160', bpm: 160, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Mineur', beatName: 'Imperial March', b808Name: 'Majesty Pulse', melName: 'Majesty Fanfare' },
  { id: 'CROWN 144', bpm: 144, insts: ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'], plays: ['SEUL'], mode: 'Phrygien', beatName: 'Cathedral Roll', b808Name: 'Majesty Pulse', melName: 'Crown March' }
];

(function hookMajestyIntoProfiles() {
  if (typeof applyHitProfileOnGenAll !== 'function' || window._dsMajestyHooked) return;
  window._dsMajestyHooked = true;
  const _origProf = applyHitProfileOnGenAll;
  applyHitProfileOnGenAll = function () {
    if (window._dsGenStyle === 'MAJESTY') { if (window.applyMafiosoBank) { window.applyMafiosoBank(); return; }
      const L = window._dsLocks || {};
      const list = window._dsMajestyProfiles;
      const prof = list[Math.floor(Math.random() * list.length)];
      if (!L.KEY) {
        st.bpm = prof.bpm;
        if (typeof KEYS !== 'undefined' && Array.isArray(KEYS)) {
          const km = KEYS.filter((k) => k && k.mode === prof.mode);
          if (km.length) st.key = km[Math.floor(Math.random() * km.length)];
        }
      }
      if (!L.MEL && st.melCfg) {
        const inst = prof.insts[Math.floor(Math.random() * prof.insts.length)];
        st.melCfg.inst = inst; st.melInst = inst;
        st.melCfg.play = 'SEUL'; st.melChord = false;
        const ml = typeof PMEL !== 'undefined' ? PMEL.find((x) => x && x.name === prof.melName) : null;
        if (ml) st.banks.MEL = Array.of(ml);
      }
      if (!L.BEAT && typeof PBEAT !== 'undefined') {
        const bt = PBEAT.find((x) => x && x.name === prof.beatName);
        if (bt) st.banks.BEAT = Array.of(bt);
      }
      if (!L['808'] && typeof P808 !== 'undefined') {
        const b8 = P808.find((x) => x && x.name === prof.b808Name);
        if (b8) st.banks['808'] = Array.of(b8);
      }
      if (window._dsLogEvent) window._dsLogEvent('CMD', '> STYLE ' + prof.id + ' (' + prof.bpm + ' BPM)', 't-cmd');
      if (typeof showDsToast === 'function') showDsToast('♛ ' + prof.id);
      return;
    }
    return _origProf();
  };
})();

// UI : sélecteur [MEMPHIS | MAJESTY] sur MAIN + vue bibliothèque classée par style en pads avec bouton ▶ séparé
setInterval(() => {
  try {
    // A. Switch style sur MAIN (BPM séparé)
    const bar808 = document.getElementById('dsQuick808Bar');
    if (bar808 && !document.getElementById('dsStyleSplitRow')) {
      const row = document.createElement('div');
      row.id = 'dsStyleSplitRow';
      row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:3px;';
      ['MEMPHIS', 'MAJESTY'].forEach((sv) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.sv = sv;
        b.textContent = sv === 'MAJESTY' ? 'LUXE MAFIEUX (118-128)' : 'MEMPHIS COLD (120/130)';
        b.style.cssText = 'padding:5px 4px;font-family:monospace;font-size:9px;font-weight:700;letter-spacing:0.06em;border-radius:0;border:1px solid #1f0a0a;background:#050505;color:#71717a;';
        b.onclick = () => {
          window._dsGenStyle = sv;
          if (window._dsLogEvent) window._dsLogEvent('SYS', 'GEN MODE -> ' + sv, 't-cmd');
          row.querySelectorAll('button').forEach((x) => {
            const on = x.dataset.sv === sv;
            x.style.borderColor = on ? '#991b1b' : '#1f0a0a';
            x.style.background = on ? '#140406' : '#050505';
            x.style.color = on ? '#dc2626' : '#71717a';
          });
        };
        row.appendChild(b);
      });
      bar808.insertBefore(row, bar808.firstChild);
    }
    const sRow = document.getElementById('dsStyleSplitRow');
    if (sRow) {
      sRow.querySelectorAll('button').forEach((x) => {
        const on = x.dataset.sv === (window._dsGenStyle || 'MEMPHIS');
        x.style.borderColor = on ? '#991b1b' : '#1f0a0a';
        x.style.background = on ? '#140406' : '#050505';
        x.style.color = on ? '#dc2626' : '#71717a';
      });
    }

    // B. Bibliothèque LIB : filtre par style + grille de pads (tap = sélection, ▶ séparé = pré-écoute)
    if (typeof st === 'undefined' || st.page !== 'LIB') return;
    const root = document.getElementById('dsFullPage');
    if (!root) return;
    const tab = st.libTab || '808';
    const srcMap = {
      MEL: (typeof PMEL !== 'undefined' ? PMEL : []),
      '808': (typeof P808 !== 'undefined' ? P808 : []),
      BEAT: (typeof PBEAT !== 'undefined' ? PBEAT : []),
      WAVE: (typeof PWAVE !== 'undefined' ? PWAVE : []),
      FX: (typeof PFX !== 'undefined' ? PFX : [])
    };
    const pool = Array.isArray(srcMap[tab]) ? srcMap[tab] : [];
    const filter = window._dsLibStyleFilter || 'TOUT';

    let padSec = document.getElementById('dsLibPadSection');
    const sig = tab + '|' + filter + '|' + pool.length + '|' + ((st.banks[tab] || []).map((x) => x && x.name).join(','));
    if (padSec && padSec.dataset.sig === sig) return;

    if (!padSec) {
      padSec = document.createElement('div');
      padSec.id = 'dsLibPadSection';
      padSec.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin:6px 0;padding:6px;border:1px solid #1f0a0a;background:#030303;';
      root.appendChild(padSec);
    }
    padSec.dataset.sig = sig;
    padSec.innerHTML = '';

    // Barre filtres style
    const fBar = document.createElement('div');
    fBar.style.cssText = 'display:flex;gap:3px;flex-wrap:wrap;';
    ['TOUT', 'MEMPHIS', 'MAJESTY', 'GLACIAL', 'DRILL', 'HYPNO'].forEach((sf) => {
      const fb = document.createElement('button');
      fb.type = 'button';
      const on = filter === sf;
      fb.style.cssText = 'padding:4px 7px;font-family:monospace;font-size:9px;font-weight:700;border-radius:0;border:1px solid ' + (on ? '#991b1b' : '#1f0a0a') + ';background:' + (on ? '#140406' : '#050505') + ';color:' + (on ? '#dc2626' : '#71717a') + ';';
      fb.textContent = sf;
      fb.onclick = () => { window._dsLibStyleFilter = sf; padSec.dataset.sig = ''; };
      fBar.appendChild(fb);
    });
    padSec.appendChild(fBar);

    // Grille de pads minimalistes (2 colonnes, bouton ▶ séparé à droite)
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;';
    const filtered = pool.filter((it) => filter === 'TOUT' || window._dsInferStyle(it) === filter);
    filtered.forEach((it) => {
      const sel = Array.isArray(st.banks[tab]) && st.banks[tab].includes(it);
      const cell = document.createElement('div');
      cell.style.cssText = 'display:flex;border:1px solid ' + (sel ? '#991b1b' : '#1f0a0a') + ';background:' + (sel ? '#140406' : '#060606') + ';';

      const main = document.createElement('button');
      main.type = 'button';
      main.style.cssText = 'flex:1;min-width:0;text-align:left;padding:7px 6px;border:0;background:transparent;color:' + (sel ? '#f87171' : '#a1a1aa') + ';font-family:monospace;font-size:9.5px;';
      main.innerHTML = '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:700;">' + (it.name || tab) + '</div>'
        + '<div style="font-size:8px;color:#52525b;">' + window._dsInferStyle(it) + '</div>';
      main.onclick = () => {
        if (typeof toggleBankItem === 'function') toggleBankItem(tab, it);
        padSec.dataset.sig = '';
      };

      const pv = document.createElement('button');
      pv.type = 'button';
      pv.textContent = '▶';
      pv.style.cssText = 'width:28px;border:0;border-left:1px solid #1f0a0a;background:#090303;color:#b91c1c;font-family:monospace;font-size:10px;';
      pv.onclick = (e) => {
        e.stopPropagation();
        if (typeof previewLibItem === 'function') previewLibItem(tab, it);
      };

      cell.append(main, pv);
      grid.appendChild(cell);
    });
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'grid-column:1/-1;font-family:monospace;font-size:9px;color:#52525b;padding:6px;';
      empty.textContent = 'Aucune variante dans ' + filter;
      grid.appendChild(empty);
    }
    padSec.appendChild(grid);
  } catch (_) {}
}, 300);


// === POSTE UNIQUE TERMINAL + PAD VISUEL GÉNÉRAL (MAIN) ===
(function initUnifiedTerminalHub() {
  if (window._dsUnifiedHubLoaded) return;
  window._dsUnifiedHubLoaded = true;
  window._dsGenStyle = window._dsGenStyle || 'MEMPHIS';
  window._dsExpandedTrack = window._dsExpandedTrack || '';

  if (typeof window._dsLocks === 'undefined') window._dsLocks = {};

  // CSS minimaliste pur (noir mat + rouge sang, zéro néon / glow / gradient)
  const css = document.createElement('style');
  css.id = 'dsUnifiedHubCSS';
  css.textContent = `
    #dsUnifiedHub {
      display: flex;
      flex-direction: column;
      gap: 5px;
      font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
    }
    #dsUnifiedHub * { box-shadow: none !important; text-shadow: none !important; border-radius: 0 !important; }
    .uh-styles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; }
    .uh-st {
      padding: 6px 2px;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.06em;
      border: 1px solid #1f0a0a;
      background: #050505;
      color: #71717a;
      font-family: monospace;
    }
    .uh-st.on { border-color: #991b1b; background: #140406; color: #dc2626; }
    .uh-gen {
      width: 100%;
      padding: 9px 10px;
      border: 1px solid #b91c1c;
      border-left: 3px solid #dc2626;
      background: #0d0304;
      color: #f87171;
      font-family: monospace;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-align: left;
    }
    .uh-gen:active { background: #7f1d1d; color: #fff; }
    .uh-matrix { display: flex; flex-direction: column; border: 1px solid #1f0a0a; background: #030303; }
    .uh-row {
      display: grid;
      grid-template-columns: 10px 44px 1fr auto auto;
      align-items: center;
      gap: 4px;
      padding: 5px 6px;
      border-bottom: 1px solid #120606;
    }
    .uh-row:last-child { border-bottom: 0; }
    .uh-dot { width: 6px; height: 6px; background: #1f0a0a; border: 1px solid #3f1010; }
    .uh-dot.hot { background: #dc2626; border-color: #dc2626; }
    .uh-name { font-size: 10px; font-weight: 700; color: #e4e4e7; letter-spacing: 0.08em; }
    .uh-info { font-size: 9px; color: #71717a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .uh-act {
      padding: 3px 6px;
      font-size: 9px;
      font-family: monospace;
      border: 1px solid #261010;
      background: #070404;
      color: #a1a1aa;
    }
    .uh-act.lk { border-color: #991b1b; background: #180507; color: #dc2626; }
    .uh-grid {
      display: grid;
      grid-template-columns: repeat(16, 1fr);
      gap: 2px;
      padding: 6px;
      background: #020202;
      border-bottom: 1px solid #1f0a0a;
    }
    .uh-step {
      height: 24px;
      padding: 0;
      border: 1px solid #1f0a0a;
      background: #070707;
      color: #52525b;
      font-size: 8px;
      font-family: monospace;
    }
    .uh-step.beat { border-color: #321313; }
    .uh-step.on { background: #991b1b; border-color: #dc2626; color: #fff; font-weight: 700; }
    .uh-chips { display: flex; flex-wrap: wrap; gap: 3px; padding: 6px; background: #020202; border-bottom: 1px solid #1f0a0a; }
    .uh-chip {
      padding: 4px 6px;
      font-size: 8.5px;
      font-family: monospace;
      border: 1px solid #1f0a0a;
      background: #060606;
      color: #71717a;
    }
    .uh-chip.on { border-color: #991b1b; background: #140406; color: #dc2626; }
  `;
  document.head.appendChild(css);

  // Étend le générateur par style aux 4 modes (MEMPHIS / MAJESTY / GLACIAL / DRILL)
  if (typeof applyHitProfileOnGenAll === 'function' && !window._dsStyleHookV2) {
    window._dsStyleHookV2 = true;
    const _baseProf = applyHitProfileOnGenAll;
    applyHitProfileOnGenAll = function () {
      const sv = window._dsGenStyle || 'MEMPHIS';
      const L = window._dsLocks || {};
      if (sv === 'GLACIAL') {
        if (!L.KEY) {
          st.bpm = 126;
          if (typeof KEYS !== 'undefined' && Array.isArray(KEYS)) {
            const km = KEYS.filter((k) => k && (k.mode === 'Phrygien' || k.mode === 'Harmonique'));
            if (km.length) st.key = km[Math.floor(Math.random() * km.length)];
          }
        }
        if (!L.MEL && st.melCfg) {
          const insts = ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'];
          const inst = insts[Math.floor(Math.random() * insts.length)];
          st.melCfg.inst = inst; st.melInst = inst;
          st.melCfg.play = 'SEUL'; st.melChord = false;
        }
        if (window._dsLogEvent) window._dsLogEvent('CMD', '> ./gen GLACIAL 126 BPM', 't-cmd');
        if (typeof showDsToast === 'function') showDsToast('❄ GLACIAL · 126 BPM');
        return;
      }
      if (sv === 'DRILL') {
        if (!L.KEY) {
          st.bpm = 140;
          if (typeof KEYS !== 'undefined' && Array.isArray(KEYS)) {
            const km = KEYS.filter((k) => k && k.mode === 'Phrygien');
            if (km.length) st.key = km[Math.floor(Math.random() * km.length)];
          }
        }
        if (!L.MEL && st.melCfg) {
          const insts = ['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'];
          const inst = insts[Math.floor(Math.random() * insts.length)];
          st.melCfg.inst = inst; st.melInst = inst;
          st.melCfg.play = 'SEUL'; st.melChord = false;
        }
        if (!L.BEAT && typeof PBEAT !== 'undefined' && Array.isArray(PBEAT)) {
          const bt = PBEAT.find((x) => x && /drill|roll/i.test(x.name || ''));
          if (bt) st.banks.BEAT = Array.of(bt);
        }
        if (window._dsLogEvent) window._dsLogEvent('CMD', '> ./gen DRILL 140 BPM', 't-cmd');
        if (typeof showDsToast === 'function') showDsToast('DRILL · 140 BPM');
        return;
      }
      return _baseProf();
    };
  }
})();

function renderUnifiedHub() {
  if (typeof st === 'undefined' || (st.page && st.page !== 'MAIN')) return;
  const home = document.getElementById('dsNowPlaying');
  if (!home) return;

  // Masque l'ancien #dsStyleSplitRow / #dsMainGen808Btn pour éviter les doublons
  const oldRow = document.getElementById('dsStyleSplitRow');
  if (oldRow) oldRow.style.display = 'none';
  const oldGen = document.getElementById('dsMainGen808Btn');
  if (oldGen) oldGen.style.display = 'none';

  let hub = document.getElementById('dsUnifiedHub');
  if (!hub) {
    hub = document.createElement('div');
    hub.id = 'dsUnifiedHub';
    const termPanel = document.getElementById('dsTermPanel');
    if (termPanel) home.insertBefore(hub, termPanel);
    else home.appendChild(hub);
  }

  const sv = window._dsGenStyle || 'MEMPHIS';
  const exp = window._dsExpandedTrack || '';
  const L = window._dsLocks || {};
  const sig = sv + '|' + exp + '|' + (st.bpm || 0) + '|' + (st.key ? st.key.name : '') + '|'
    + ((st.melCfg && st.melCfg.inst) || '') + '|' + JSON.stringify(L) + '|'
    + ['MEL', '808', 'BEAT', 'WAVE', 'FX'].map((k) => {
      const it = st.banks && st.banks[k] && st.banks[k][0];
      return it ? ((it.name || '') + ':' + (it.deg ? it.deg.join(',') : (it.st ? it.st.join(',') : (it.hats ? it.hats.join(',') : '')))) : '';
    }).join('|');
  if (hub.dataset.sig === sig) return;
  hub.dataset.sig = sig;
  hub.innerHTML = '';

  // 1. Styles (4 pastilles plates)
  const sRow = document.createElement('div');
  sRow.className = 'uh-styles';
  ['MEMPHIS', 'MAJESTY'].forEach((id) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'uh-st' + (sv === id ? ' on' : '');
    b.textContent = id;
    b.onclick = () => {
      window._dsGenStyle = id;
      hub.dataset.sig = '';
      if (window._dsLogEvent) window._dsLogEvent('SYS', 'STYLE -> ' + id, 't-cmd');
      renderUnifiedHub();
    };
    sRow.appendChild(b);
  });
  hub.appendChild(sRow);

  // 2. Bouton maître unique
  const gBtn = document.createElement('button');
  gBtn.type = 'button';
  gBtn.className = 'uh-gen';
  gBtn.textContent = '> ./gen ' + sv + '  [' + (st.bpm || 120) + ' BPM · ' + (st.key ? st.key.name.split(' ')[0] : '—') + ']';
  gBtn.onclick = () => {
    if (window._dsLogEvent) window._dsLogEvent('CMD', '> ./gen ' + sv, 't-cmd');
    if (typeof runGenAllWithStatus === 'function') runGenAllWithStatus(gBtn);
    else if (typeof genAll === 'function') genAll();
    hub.dataset.sig = '';
    setTimeout(renderUnifiedHub, 80);
  };
  hub.appendChild(gBtn);

  // 3. Matrice des 5 pistes liées + pad visuel dépliable
  const mat = document.createElement('div');
  mat.className = 'uh-matrix';

  const tracks = ['MEL', '808', 'BEAT', 'WAVE', 'FX'];
  tracks.forEach((tid) => {
    const it = (st.banks && st.banks[tid] && st.banks[tid][0]) ? st.banks[tid][0] : null;
    const row = document.createElement('div');
    row.className = 'uh-row';

    const dot = document.createElement('span');
    dot.className = 'uh-dot';
    dot.dataset.uhDot = tid;

    const nm = document.createElement('span');
    nm.className = 'uh-name';
    nm.textContent = tid;

    const info = document.createElement('span');
    info.className = 'uh-info';
    if (tid === 'MEL') info.textContent = ((st.melCfg && st.melCfg.inst) || 'FLUTE') + ' · ' + (it ? (it.name || 'MEL') : '—');
    else info.textContent = it ? (it.name || tid) : '—';

    const toggleExpand = () => {
      window._dsExpandedTrack = (exp === tid) ? '' : tid;
      hub.dataset.sig = '';
      renderUnifiedHub();
    };
    nm.onclick = toggleExpand;
    info.onclick = toggleExpand;

    const lk = document.createElement('button');
    lk.type = 'button';
    lk.className = 'uh-act' + (L[tid] ? ' lk' : '');
    lk.innerHTML = window._dsLkSvg(!!L[tid]);
    lk.onclick = () => {
      window._dsLocks = window._dsLocks || {};
      window._dsLocks[tid] = !window._dsLocks[tid];
      if (window._dsLogEvent) window._dsLogEvent('SYS', 'LOCK ' + tid + ' ' + (window._dsLocks[tid] ? 'ON' : 'OFF'), 't-ok');
      hub.dataset.sig = '';
      renderUnifiedHub();
    };

    const rr = document.createElement('button');
    rr.type = 'button';
    rr.className = 'uh-act';
    rr.textContent = '↻';
    rr.onclick = () => {
      if (tid === '808' && typeof match808WithAll === 'function') match808WithAll();
      else if (typeof rndTrack === 'function') rndTrack(tid);
      if (typeof render === 'function') render();
      if (window._dsLogEvent) window._dsLogEvent('SYS', 'REROLL ' + tid, 't-ok');
      hub.dataset.sig = '';
      renderUnifiedHub();
    };

    row.append(dot, nm, info, lk, rr);
    mat.appendChild(row);

    // Pad visuel général inline (déplié au clic sur le nom de la piste)
    if (exp === tid && it) {
      if (tid === 'MEL' && Array.isArray(it.deg)) {
        const g = document.createElement('div');
        g.className = 'uh-grid';
        for (let s = 0; s < 16; s++) {
          const sb = document.createElement('button');
          sb.type = 'button';
          const on = it.deg[s] >= 0;
          sb.className = 'uh-step' + (s % 4 === 0 ? ' beat' : '') + (on ? ' on' : '');
          sb.textContent = on ? String(it.deg[s]) : '';
          sb.onclick = () => {
            it.deg[s] = on ? -1 : ([0, 1, 2, 4][s % 4] % ((st.key && st.key.sc) ? st.key.sc.length : 7));
            hub.dataset.sig = '';
            renderUnifiedHub();
          };
          g.appendChild(sb);
        }
        mat.appendChild(g);
      } else if (tid === '808' && Array.isArray(it.st)) {
        const g = document.createElement('div');
        g.className = 'uh-grid';
        for (let s = 0; s < 16; s++) {
          const sb = document.createElement('button');
          sb.type = 'button';
          const on = it.st.includes(s);
          sb.className = 'uh-step' + (s % 4 === 0 ? ' beat' : '') + (on ? ' on' : '');
          sb.textContent = (it.sl === s) ? 'S' : (on ? '●' : '');
          sb.onclick = () => {
            const idx = it.st.indexOf(s);
            if (idx >= 0) {
              it.st.splice(idx, 1);
              if (Array.isArray(it.off)) it.off.splice(idx, 1);
            } else {
              it.st.push(s);
              it.st.sort((a, b) => a - b);
              const ni = it.st.indexOf(s);
              if (Array.isArray(it.off)) it.off.splice(ni, 0, 0);
            }
            hub.dataset.sig = '';
            renderUnifiedHub();
          };
          g.appendChild(sb);
        }
        mat.appendChild(g);
      } else if (tid === 'BEAT' && Array.isArray(it.hats)) {
        const g = document.createElement('div');
        g.className = 'uh-grid';
        for (let s = 0; s < 16; s++) {
          const sb = document.createElement('button');
          sb.type = 'button';
          const on = it.hats.includes(s);
          const rl = Array.isArray(it.rolls) && it.rolls.includes(s);
          sb.className = 'uh-step' + (s % 4 === 0 ? ' beat' : '') + (on ? ' on' : '');
          sb.textContent = rl ? '3' : (on ? 'H' : '');
          sb.onclick = () => {
            const idx = it.hats.indexOf(s);
            if (idx >= 0) it.hats.splice(idx, 1);
            else { it.hats.push(s); it.hats.sort((a, b) => a - b); }
            hub.dataset.sig = '';
            renderUnifiedHub();
          };
          g.appendChild(sb);
        }
        mat.appendChild(g);
      } else if (tid === 'WAVE' || tid === 'FX') {
        const pool = tid === 'WAVE' ? (typeof PWAVE !== 'undefined' ? PWAVE : []) : (typeof PFX !== 'undefined' ? PFX : []);
        const ch = document.createElement('div');
        ch.className = 'uh-chips';
        pool.slice(0, 8).forEach((p) => {
          const cb = document.createElement('button');
          cb.type = 'button';
          cb.className = 'uh-chip' + (it === p ? ' on' : '');
          cb.textContent = p.name || tid;
          cb.onclick = () => { st.banks[tid] = Array.of(p); hub.dataset.sig = ''; renderUnifiedHub(); };
          ch.appendChild(cb);
        });
        mat.appendChild(ch);
      }
    }
  });
  hub.appendChild(mat);
}

setInterval(() => {
  try {
    renderUnifiedHub();
    // Voyants rouges synchronisés sur la lecture live
    const q = window._rtQueue;
    if (q && q.length && typeof playing !== 'undefined' && playing && typeof ctx !== 'undefined' && ctx) {
      const now = ctx.currentTime;
      let ev = null;
      for (let i = q.length - 1; i >= 0; i--) { if (q[i].t <= now + 0.02) { ev = q[i]; break; } }
      if (ev) {
        const s = ev.sIdx;
        const cM = st.banks && st.banks.MEL && st.banks.MEL[0];
        const c8 = st.banks && st.banks['808'] && st.banks['808'][0];
        const cB = st.banks && st.banks.BEAT && st.banks.BEAT[0];
        const hot = {
          MEL: !!(cM && Array.isArray(cM.deg) && cM.deg[s] >= 0),
          '808': !!(c8 && Array.isArray(c8.st) && c8.st.includes(s)),
          BEAT: !!(s === 8 || (cB && Array.isArray(cB.hats) && cB.hats.includes(s))),
          WAVE: s === 0,
          FX: s === 12
        };
        document.querySelectorAll('#dsUnifiedHub [data-uh-dot]').forEach((d) => {
          d.classList.toggle('hot', !!hot[d.dataset.uhDot]);
        });
      }
    }
  } catch (_) {}
}, 180);


setTimeout(() => {
  try {
    const sb = document.getElementById('songBtn');
    if (sb) sb.onclick = () => { if (typeof openPage === 'function') openPage(st.page === 'STR' ? 'MAIN' : 'STR'); };
  } catch (_) {}
}, 120);


// === MOTEUR MEMPHIS 100% (mélodie, 808, beat, fond, structure synchronisés) ===
window.generateMemphis100 = function generateMemphis100() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const L = window._dsLocks || {};

  // 1. BPM & Gamme Memphis (strictement sombre : Phrygien / Harmonique)
  if (!L.KEY) {
    const bpms = [120, 124, 126, 128, 130, 132];
    const otherBpms = bpms.filter((b) => b !== st.bpm);
    st.bpm = pick(otherBpms.length ? otherBpms : bpms);
    if (typeof KEYS !== 'undefined' && Array.isArray(KEYS) && KEYS.length) {
      const darkKeys = KEYS.filter((k) => k && (k.mode === 'Phrygien' || k.mode === 'Harmonique'));
      const pool = darkKeys.length ? darkKeys : KEYS;
      const otherKeys = pool.filter((k) => !st.key || k.name !== st.key.name);
      st.key = pick(otherKeys.length ? otherKeys : pool);
    }
  }

  const mode = (st.key && st.key.mode) ? st.key.mode : 'Phrygien';
  const tens = mode === 'Harmonique' ? 6 : 1; // demi-ton glacial vers la tonique

  // 2. Mélodie Memphis 4 mesures (cellules hypnotiques + break/rebuild mesure 4)
  if (!L.MEL) {
    const cells = [
      { name: 'Memphis Creep', deg: [0, -1, tens, -1, 0, -1, 4, -1, 0, -1, tens, -1, 3, -1, tens, -1] },
      { name: 'Memphis Poly3', deg: [0, -1, -1, 4, -1, -1, tens, -1, 0, -1, -1, 4, -1, -1, 0, -1] },
      { name: 'Memphis Cold',  deg: [0, -1, 3, -1, 0, -1, -1, tens, 0, -1, 4, -1, tens, -1, 0, -1] },
      { name: 'Memphis Ghost', deg: [4, -1, -1, tens, -1, 0, -1, -1, 4, -1, 3, -1, tens, -1, 0, -1] }
    ];
    const prevMelName = (st.banks && st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0].name : '';
    const mPool = cells.filter((c) => !prevMelName.startsWith(c.name));
    const base = pick(mPool.length ? mPool : cells);

    const b1 = base.deg.slice();
    const b2 = base.deg.slice();
    // Mesure 2 : respiration sur pas 14 ou renvoi vers la tension
    b2[14] = Math.random() > 0.5 ? tens : -1;

    const b3 = base.deg.slice();
    // Mesure 3 : léger glissement haut sur pas 6 ou 10
    if (b3[6] >= 0) b3[6] = 4; else b3[10] = 3;

    const b4 = base.deg.slice();
    // Mesure 4 : vrai BREAK puis tension avant reconstruction
    b4[10] = -1; b4[11] = -1; b4[12] = -1; b4[13] = -1;
    b4[14] = tens; b4[15] = -1;

    const id = Math.floor(10 + Math.random() * 89);
    const melBank = [
      { name: base.name + ' A#' + id, style: 'MEMPHIS', mode, deg: b1 },
      { name: base.name + ' B#' + id, style: 'MEMPHIS', mode, deg: b2 },
      { name: base.name + ' C#' + id, style: 'MEMPHIS', mode, deg: b3 },
      { name: base.name + ' BRK#' + id, style: 'MEMPHIS', mode, deg: b4 }
    ];
    st.banks.MEL = melBank;

    if (typeof PMEL !== 'undefined' && Array.isArray(PMEL)) {
      const idx = PMEL.findIndex((x) => x && String(x.name || '').startsWith('Memphis '));
      if (idx >= 0) PMEL[idx] = melBank[0];
      else PMEL.unshift(melBank[0]);
    }

    const inst = pick(['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE']);
    if (!st.melCfg) st.melCfg = {};
    st.melCfg.inst = inst;
    st.melInst = inst;
    st.melCfg.play = 'SEUL';
    st.melChord = false;
  }

  // 3. 808 Memphis 4 mesures (lourde, sèche, espacée, 1 slide subtil en fin de cycle)
  if (!L['808']) {
    const prog = pick([
      [0, 0, tens === 1 ? 1 : -2, 0],
      [0, 0, -4, -5],
      [0, -2, -4, 0],
      [0, 0, -4, -2]
    ]);
    const grooves = [
      { name: 'Memphis Sub',    st: [0, 10],         off: [0, 0],          sl: -1 },
      { name: 'Memphis Dread',  st: [0, 6, 12],      off: [0, 0, -4],      sl: 12 },
      { name: 'Memphis Bounce', st: [0, 4, 10, 14],  off: [0, 0, 0, -4],   sl: 14 },
      { name: 'Memphis Knock',  st: [0, 7, 10],      off: [0, 0, -5],      sl: -1 }
    ];
    const gBase = pick(grooves);
    const makeBar = (bi, stArr, offArr, slVal) => ({
      name: gBase.name + ' #' + (bi + 1),
      style: 'MEMPHIS',
      st: stArr.slice(),
      off: offArr.slice(),
      sl: slVal,
      prog: prog.slice()
    });
    // Mesure 4 : coupe la dernière frappe pour laisser le break respirer
    const b4St = gBase.st.filter((s) => s < 12);
    const b4Off = b4St.map((_, i) => gBase.off[i] || 0);
    st.banks['808'] = [
      makeBar(0, gBase.st, gBase.off, -1),
      makeBar(1, gBase.st, gBase.off, gBase.sl),
      makeBar(2, gBase.st, gBase.off, -1),
      makeBar(3, b4St.length ? b4St : [0], b4Off.length ? b4Off : [0], b4St.length ? b4St[b4St.length - 1] : -1)
    ];
  }

  // 4. BEAT Memphis 100% dry (clap sur 8, rolls chirurgicaux sur 6 / 14)
  if (!L.BEAT) {
    const beats = [
      { name: 'Memphis Classic', style: 'MEMPHIS', hats: [0, 2, 4, 6, 8, 10, 12, 14], rolls: [14] },
      { name: 'Memphis Stutter', style: 'MEMPHIS', hats: [0, 2, 4, 6, 8, 10, 12, 14, 15], rolls: [6, 14] },
      { name: 'Memphis Triplet', style: 'MEMPHIS', hats: [0, 2, 4, 6, 7, 8, 10, 12, 14], rolls: [6, 10] },
      { name: 'Memphis Sparse',  style: 'MEMPHIS', hats: [0, 4, 6, 8, 12, 14], rolls: [14] }
    ];
    const bPick = pick(beats);
    // Mesure 4 : respiration (enlève le hat 4 & 12, garde la relance 14)
    const bBrk = {
      name: bPick.name + ' BRK',
      style: 'MEMPHIS',
      hats: bPick.hats.filter((h) => h !== 4 && h !== 12),
      rolls: [14]
    };
    st.banks.BEAT = [bPick, bPick, bPick, bBrk];
  }

  // 5. Fond sombre (WAVE + FX propres, écho uniquement MEL/WAVE)
  if (!L.WAVE && typeof PWAVE !== 'undefined' && Array.isArray(PWAVE) && PWAVE.length) {
    st.banks.WAVE = Array.of(pick(PWAVE));
    if (st.vol) st.vol.WAVE = 0.28;
  }
  if (!L.FX) {
    if (st.fxCfg) {
      st.fxCfg.rev = 0.22;
      if (typeof st.fxCfg.delayMix !== 'undefined') st.fxCfg.delayMix = 0.16;
    }
  }

  // 6. Structure Memphis authentique (si pas de verrou STR)
  if (!L.STR && Array.isArray(st.song)) {
    st.song = [
      { name: 'Intro',   bars: 4, mode: 'Light' },
      { name: 'Hook 1',  bars: 8, mode: 'Full' },
      { name: 'Verse 1', bars: 8, mode: 'Full' },
      { name: 'Bridge',  bars: 4, mode: 'LPF' },
      { name: 'Hook 2',  bars: 8, mode: 'Full' },
      { name: 'Outro',   bars: 4, mode: 'LPF' }
    ];
  }

  if (typeof playing !== 'undefined' && !playing) {
    if (typeof step !== 'undefined') step = 0;
    if (typeof bar !== 'undefined') bar = 0;
    if (typeof secIdx !== 'undefined') secIdx = 0;
  }

  if (window._dsLogEvent) {
    window._dsLogEvent('MEM', '100% · ' + st.bpm + ' BPM · ' + (st.key ? st.key.name : '') + ' · ' + ((st.melCfg && st.melCfg.inst) || 'FLUTE'), 't-cmd');
  }
  if (typeof showDsToast === 'function') {
    showDsToast('MEMPHIS · ' + st.bpm + ' BPM · ' + (st.key ? st.key.name.split(' ')[0] : ''));
  }
  if (typeof render === 'function') render();
  if (typeof renderUnifiedHub === 'function') {
    const h = document.getElementById('dsUnifiedHub');
    if (h) h.dataset.sig = '';
    renderUnifiedHub();
  }
};

// Branche generateMemphis100() sur le bouton maître > ./gen MEMPHIS
(function hookMemphisMasterBtn() {
  if (window._dsMemphisHooked) return;
  window._dsMemphisHooked = true;
  const _origGenAll = typeof genAll === 'function' ? genAll : null;
  if (_origGenAll) {
    genAll = function () {
      if ((window._dsGenStyle || 'MEMPHIS') === 'MEMPHIS') {
        return window.generateMemphis100();
      }
      return _origGenAll();
    };
  }
})();


// === ROUTAGE CENTRAL #termRack (capture : répare tous les boutons de la barre supérieure) ===
(function installTermRackRouter() {
  if (window._dsRackRouterInstalled) return;
  window._dsRackRouterInstalled = true;
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('#termRack .rbtn') : null;
    if (!btn) return;
    const t = btn.getAttribute('data-t');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();

    const rack = document.getElementById('termRack');
    if (rack) {
      rack.querySelectorAll('.rbtn').forEach((b) => b.classList.toggle('on', b === btn));
    }

    if (t === 'MAIN' || t === 'MIX') {
      if (typeof openPage === 'function') openPage('MAIN');
    } else if (t === '808' || t === 'BEAT' || t === 'MEL' || t === 'WAVE' || t === 'FX') {
      if (typeof openPage === 'function') openPage('LIB', t);
    } else if (t === 'PAD') {
      if (typeof openPage === 'function') openPage('PAD');
    } else if (t === 'KEY') {
      if (typeof openPage === 'function') openPage('KEY');
    } else if (t === 'SONG' || t === 'STR') {
      if (typeof openPage === 'function') openPage('STR');
    }
    if (window._dsLogEvent) window._dsLogEvent('NAV', '> open ' + t, 't-ok');
  }, true);
})();


// === COMPOSITEUR MEMPHIS COLD CINEMATIC — "LUXE MAFIEUX" (PILIERS 1, 2, 3) ===
window.generateMafiosoMel = function (variantIdx) {
  // Cellules courtes éprouvées (4 à 6 notes max sur 16 pas = silences lourds & tension froide)
  // Degrés mineurs naturels/harmoniques: 0=i, 1=♭2/2, 2=♭3, 3=iv, 4=v, 5=♭6, 6=VII/7
  const archetypes = [
    // 1. Chute mélancolique ♭6 -> v avec grand silence
    { name: 'MF · Ombre ♭6', deg: [0, -1, -1, -1, 5, -1, 4, -1, 0, -1, -1, -1, 5, -1, 4, -1] },
    // 2. Tension glaciale i -> v -> ♭6 -> v (retenue mafieuse)
    { name: 'MF · Marbre', deg: [0, -1, -1, 4, -1, -1, 5, -1, 4, -1, -1, -1, 2, -1, 0, -1] },
    // 3. Phrase hypnotique lente question/réponse
    { name: 'MF · Sentence', deg: [0, -1, 2, -1, -1, -1, 4, -1, 0, -1, 2, -1, 5, -1, 4, -1] },
    // 4. Gravité minimale 4 notes (tension demi-ton 1 -> 0)
    { name: 'MF · Silence', deg: [0, -1, -1, -1, -1, -1, 1, -1, 0, -1, -1, -1, 5, -1, 4, -1] },
    // 5. Escalade froide puis chute
    { name: 'MF · Froid IV', deg: [0, -1, 3, -1, -1, -1, 5, -1, 4, -1, -1, -1, 3, -1, 2, -1] },
    // 6. Répétition obsessionnelle sombre
    { name: 'MF · Veille', deg: [4, -1, 5, -1, 4, -1, -1, -1, 0, -1, 2, -1, 1, -1, 0, -1] }
  ];
  const pick = archetypes[(typeof variantIdx === 'number' ? variantIdx : Math.floor(Math.random() * archetypes.length)) % archetypes.length];
  const deg = pick.deg.slice();
  // Micro-variation probabiliste (jamais plus d'1 note modifiée -> garde le motif intact)
  if (Math.random() < 0.65) {
    const tail = [12, 13, 14].filter((i) => deg[i] >= 0);
    if (tail.length) {
      const idx = tail[tail.length - 1];
      const opts = [0, 2, 4, 5].filter((d) => d !== deg[idx]);
      deg[idx] = opts[Math.floor(Math.random() * opts.length)];
    }
  }
  return { name: pick.name, style: 'MEMPHIS', mode: 'Mineur', deg: deg };
};

// Bouton discret dans la lib/hub pour générer un lot de 4 mélodies "Luxe Mafieux"
window.applyMafiosoBank = function () {
  if (typeof st === 'undefined' || !st || !st.banks) return;
  const ids = [0, 1, 2, 3, 4, 5].sort(() => Math.random() - 0.5).slice(0, 4);
  st.banks.MEL = ids.map((i) => window.generateMafiosoMel(i));
  st.bpm = [118, 120, 124, 128][Math.floor(Math.random() * 4)];
  if (st.melCfg) {
    st.melCfg.play = 'SEUL';
    if (!['PIANO', 'FLUTE', 'GUITARE', 'VIOLON', 'SAXO', 'HARPE'].includes(st.melCfg.inst)) st.melCfg.inst = 'FLUTE';
  }
  st.melChord = false;
  if (typeof render === 'function') render();
  if (typeof showDsToast === 'function') showDsToast('LUXE MAFIEUX · ' + st.bpm + ' BPM');
};






// === MOTEUR SAMPLE LOOP (VRAIES BOUCLES AUDIO .mp3 / .wav / .m4a) ===
window._dsLoop = {
  buf: null, src: null, gain: null, lp: null, ctx: null,
  name: '', vol: 0.52, dark: true, playing: false
};

window._dsLoopEnsureCtx = function () {
  if (typeof ctx !== 'undefined' && ctx) { window._dsLoop.ctx = ctx; return ctx; }
  if (window._dsLoop.ctx) return window._dsLoop.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  window._dsLoop.ctx = new AC();
  return window._dsLoop.ctx;
};

window.dsLoopStop = function () {
  const L = window._dsLoop;
  try { if (L.src) { L.src.stop(); L.src.disconnect(); } } catch (_) {}
  L.src = null;
  L.playing = false;
};

window.dsLoopStart = function () {
  const L = window._dsLoop;
  if (!L.buf) return;
  const c = window._dsLoopEnsureCtx();
  if (!c) return;
  if (c.state === 'suspended') { try { c.resume(); } catch (_) {} }
  window.dsLoopStop();
  const src = c.createBufferSource();
  src.buffer = L.buf;
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(L.dark ? 1400 : 3800, c.currentTime);
  const g = c.createGain();
  g.gain.setValueAtTime(L.vol, c.currentTime);
  src.connect(lp).connect(g);
  // Connecter au même AnalyserNode & destination pour réactivité visuelle réelle
  if (window._dsAnalyser && window._dsAnalyser.context === c) {
    g.connect(window._dsAnalyser);
  }
  g.connect(c.destination);
  src.start(0);
  L.src = src; L.lp = lp; L.gain = g; L.playing = true;
};

window.dsLoopLoadFile = function (file) {
  if (!file) return;
  const c = window._dsLoopEnsureCtx();
  if (!c) return;
  const fr = new FileReader();
  fr.onload = (ev) => {
    const ab = ev.target && ev.target.result;
    if (!ab) return;
    c.decodeAudioData(ab.slice(0))
      .then((buf) => {
        window._dsLoop.buf = buf;
        window._dsLoop.name = file.name.replace(/\.[^.]+$/, '').slice(0, 18);
        if (typeof showDsToast === 'function') showDsToast('LOOP · ' + window._dsLoop.name);
        const pb = document.getElementById('play');
        if (pb && /stop|pause/i.test(pb.textContent || '')) window.dsLoopStart();
        if (window._dsRefreshLoopUI) window._dsRefreshLoopUI();
      })
      .catch(() => {
        if (typeof showDsToast === 'function') showDsToast('Format audio non supporté');
      });
  };
  fr.readAsArrayBuffer(file);
};

// Synchro auto avec PLAY / STOP
(function syncLoopWithPlay() {
  let lastOn = false;
  setInterval(() => {
    const pb = document.getElementById('play');
    const isOn = !!(pb && /stop|pause/i.test(pb.textContent || '')) || (typeof st !== 'undefined' && !!st.playing);
    if (isOn !== lastOn) {
      lastOn = isOn;
      if (isOn) window.dsLoopStart();
      else window.dsLoopStop();
    }
  }, 180);
})();

// === DS-VISU : visuel plein ecran ===
(function () {
  const V = { img: null, sub: 0, hi: 0, on: false, raf: 0, spin: 0, bars: new Float32Array(48), data: new Uint8Array(128), sparks: [], waves: [], last: 0 };
  const host = document.createElement('div');
  host.id = 'dsVisHost';
  host.style.cssText = 'position:fixed;left:0;right:0;bottom:56px;z-index:950;display:none;background:#030102;';
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
  const ui = document.createElement('div');
  ui.style.cssText = 'position:absolute;left:8px;right:8px;bottom:8px;display:flex;flex-direction:column;gap:5px;';
  host.append(cv, ui);
  document.body.appendChild(host);
  const g = cv.getContext('2d');

  function row() {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:4px;';
    ui.appendChild(r);
    return r;
  }
  function btn(r, txt, fn) {
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = txt;
    x.style.cssText = 'flex:1;min-width:0;padding:8px 2px;background:rgba(12,4,6,.75);color:#d4d4d8;border:1px solid #3a1418;font:700 9px monospace;letter-spacing:.06em;';
    x.onclick = (e) => { e.stopPropagation(); fn(x); };
    r.appendChild(x);
    return x;
  }
  function file(accept, fn) {
    const f = document.createElement('input');
    f.type = 'file'; f.accept = accept; f.style.display = 'none';
    f.onchange = () => { if (f.files[0]) fn(f.files[0]); f.value = ''; };
    host.appendChild(f);
    return f;
  }
  const photo = file('image/*', (f) => {
    const im = new Image();
    im.onload = () => { V.img = im; };
    im.src = URL.createObjectURL(f);
  });
  const loop = file('audio/*', (f) => window.dsLoopLoadFile(f));

  const tracks = row();
  const chans = ['MEL', '808', 'BEAT', 'WAVE', 'FX'];
  function paint() {
    chans.forEach((ch, i) => {
      const on = !(st.mute instanceof Set) || !st.mute.has(ch);
      const x = tracks.children[i];
      x.style.background = on ? '#5c0202' : 'rgba(12,4,6,.75)';
      x.style.color = on ? '#fff' : '#71717a';
    });
  }
  chans.forEach((ch) => btn(tracks, ch, () => {
    if (!(st.mute instanceof Set)) st.mute = new Set();
    if (!st.mute.delete(ch)) st.mute.add(ch);
    paint();
    try { render(); } catch (_) {}
  }));
  const tools = row();
  btn(tools, 'PHOTO', () => photo.click());
  btn(tools, 'SANS PHOTO', () => { V.img = null; });
  btn(tools, 'LOOP', () => loop.click());
  btn(tools, 'STOP LOOP', () => { window.dsLoopStop(); window._dsLoop.buf = null; });
  btn(tools, 'MP3', () => { if (typeof dsExportAudio === 'function') dsExportAudio(); });

  function draw(now) {
    if (!V.on) { V.raf = 0; return; }
    V.raf = requestAnimationFrame(draw);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = host.clientWidth, H = host.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const d = V.data;
    if (window._dsAnalyser) window._dsAnalyser.getByteFrequencyData(d); else d.fill(0);
    let sub = 0, hi = 0;
    for (let i = 1; i < 6; i++) sub += d[i] / 1275;
    for (let i = 40; i < 128; i++) hi += d[i] / 22440;
    const hit = hi - V.hi;
    V.sub += (sub - V.sub) * (sub > V.sub ? 0.5 : 0.12);
    V.hi += (hi - V.hi) * 0.35;
    const cx = W / 2, cy = (H - 90) / 2, m = Math.min(W, H - 90);
    const R = m * 0.23 * (1 + V.sub * 0.28);
    V.spin += 0.002 + V.sub * 0.006;

    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(3,1,2,.6)';
    g.fillRect(0, 0, W, H);
    const halo = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, Math.max(W, H) * 0.6);
    halo.addColorStop(0, 'rgba(138,3,3,' + (0.02 + V.sub * 0.1) + ')');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    

    if (hit > 0.035 && now - V.last > 110) {
      V.last = now;
      V.waves.push({ r: R * 1.15, a: 0.7 });
      for (let i = 0; i < 0; i++) {
        const t = Math.random() * 6.283;
        V.sparks.push({ x: cx + Math.cos(t) * R, y: cy + Math.sin(t) * R, vx: Math.cos(t) * (1 + Math.random() * 3), vy: Math.sin(t) * (1 + Math.random() * 3), a: 1 });
      }
    }
    V.waves = V.waves.filter((w) => w.a > 0.02);
    V.waves.forEach((w) => {
      g.strokeStyle = 'rgba(138,3,3,' + w.a + ')';
      g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy, w.r, 0, 6.283); g.stroke();
      w.r += 5; w.a *= 0.92;
    });

    // Couronne de barres en miroir
    g.lineCap = 'round';
    g.lineWidth = 1.2;
    for (let i = 0; i < 48; i++) {
      const v = d[1 + Math.floor(Math.pow(i / 48, 1.6) * 110)] / 255;
      V.bars[i] += (v - V.bars[i]) * (v > V.bars[i] ? 0.6 : 0.15);
      const len = 3 + Math.pow(V.bars[i], 1.7) * m * 0.2;
      g.strokeStyle = 'hsl(0,96%,' + (27 + V.bars[i] * 16) + '%)';
      [1, -1].forEach((side) => {
        const t = 1.5708 + side * (i + 0.5) / 48 * 3.14159 + V.spin;
        const x = Math.cos(t), y = Math.sin(t), r0 = R + 9;
        g.beginPath(); g.moveTo(cx + x * r0, cy + y * r0); g.lineTo(cx + x * (r0 + len), cy + y * (r0 + len)); g.stroke();
      });
    }

    V.sparks = V.sparks.filter((p) => p.a > 0.03);
    V.sparks.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.a *= 0.95;
      g.fillStyle = 'rgba(252,165,165,' + p.a + ')';
      g.fillRect(p.x, p.y, 2, 2);
    });

    // Coeur : photo ou orbe
    g.globalCompositeOperation = 'source-over';
    g.save();
    g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.clip();
    if (V.img) {
      const k = Math.max(2 * R / V.img.width, 2 * R / V.img.height);
      g.drawImage(V.img, cx - V.img.width * k / 2, cy - V.img.height * k / 2, V.img.width * k, V.img.height * k);
    } else {
      const orb = g.createRadialGradient(cx, cy - R * 0.35, R * 0.1, cx, cy, R);
      orb.addColorStop(0, 'hsl(0,90%,' + (7 + V.sub * 10) + '%)');
      orb.addColorStop(1, '#080203');
      g.fillStyle = orb;
      g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      g.fillStyle = '#f4f4f5';
      g.font = '300 ' + Math.round(R * 0.5) + 'px monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('D.S', cx, cy);
    }
    g.restore();
    g.strokeStyle = '#8a0303';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
  }

  function show(on) {
    if (on) {
      const rack = document.getElementById('termRack');
      host.style.zIndex = '9990';
      paint();
    }
    host.style.display = on ? 'block' : 'none';
    V.on = on;
    if (on && !V.raf) V.raf = requestAnimationFrame(draw);
  }

  document.addEventListener('click', (ev) => {
    const x = ev.target.closest ? ev.target.closest('#termRack .rbtn') : null;
    if (!x) { if (V.on && ev.target.closest && ev.target.closest('.dock') && !ev.target.closest('#play')) show(false); return; }
    const tag = (x.getAttribute('data-t') || '').toUpperCase();
    if (tag === 'VIS' || tag === 'PAD') {
      ev.preventDefault(); ev.stopPropagation();
      document.querySelectorAll('#termRack .rbtn').forEach((q) => q.classList.toggle('on', q === x));
      st.libOpen = st.songOpen = st.keyOpen = false;
      st.page = 'VIS';
      show(true);
    } else {
      show(false);
    }
  }, true);

  setInterval(() => {
    const old = document.getElementById('dsTermPanel');
    if (old) old.style.setProperty('display', 'none', 'important');
  }, 800);
})();

// DS-FIX : reconstruit le panneau dans la meme image que le redessin (plus de flash)
(function () {
  const redraw = renderNowPlayingHome;
  renderNowPlayingHome = function () {
    redraw.apply(this, arguments);
    if (typeof renderUnifiedHub === 'function') renderUnifiedHub();
  };
})();

// DS-FIX2 : l'ancien generateur reste toujours cache (plus de flash)
document.head.insertAdjacentHTML('beforeend', '<style>#dsStyleSplitRow,#dsMainGen808Btn{display:none!important}</style>');

// DS-LIB : les 6 melodies mafieuses dans la bibliotheque
for (let i = 0; i < 6; i++) PMEL.push(window.generateMafiosoMel(i));

// DS-MIX : l'onglet FX ouvre le mixeur (les effets restent dans LIB > FX)
window.addEventListener('click', (e) => {
  const tab = e.target.closest && e.target.closest('#termRack [data-t="FX"]');
  if (!tab) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  document.querySelectorAll('#termRack .rbtn').forEach((q) => q.classList.toggle('on', q === tab));
  openPage('MIXER');
}, true);

const dsMixPreset = (mode) => {
      if (!st.vol) st.vol = {};
      const styleName = String(st.style || st.activeStyle || 'MEMPHIS').toUpperCase();
      let pset;
      if (mode === '808+') {
        pset = { '808': 0.84, BEAT: 0.90, MEL: 0.82, WAVE: 0.34, FX: 0.28 };
      } else if (mode === 'MEL+') {
        pset = { '808': 0.66, BEAT: 0.78, MEL: 1.04, WAVE: 0.54, FX: 0.40 };
      } else if (mode === 'SEC') {
        pset = { '808': 0.74, BEAT: 0.88, MEL: 0.90, WAVE: 0.30, FX: 0.14 };
      } else {
        if (styleName.includes('MAJESTY')) pset = { '808': 0.76, BEAT: 0.88, MEL: 1.00, WAVE: 0.56, FX: 0.45 };
        else if (styleName.includes('GLACIAL')) pset = { '808': 0.68, BEAT: 0.78, MEL: 0.96, WAVE: 0.62, FX: 0.55 };
        else if (styleName.includes('DRILL')) pset = { '808': 0.80, BEAT: 0.92, MEL: 0.86, WAVE: 0.36, FX: 0.30 };
        else pset = { '808': 0.72, BEAT: 0.86, MEL: 0.94, WAVE: 0.44, FX: 0.34 };
      }
      // Headroom anti-clip
      const sum = pset['808'] + pset.BEAT + pset.MEL + pset.WAVE;
      const scale = sum > 3.15 ? (3.15 / sum) : 1.0;
      Object.keys(pset).forEach((k) => {
        st.vol[k] = Math.round(pset[k] * (k === 'FX' ? 1.0 : scale) * 100) / 100;
      });
      if (typeof applyFxCfg === 'function') applyFxCfg();
      if (typeof render === 'function') render();
    };

// DS-MAIN : mixeur = effets, boutons MF et grille 808 sur MAIN
(function () {
  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const btn = (txt, fn) => {
    const b = el('button', 'flex:1;min-width:0;padding:9px 2px;border:1px solid #8a0303;background:#1a0505;color:#fff;font:700 10px monospace;', txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };

  renderMixerPage = function (root) {
    const wrap = el('div', 'display:flex;flex-direction:column;gap:6px;padding:4px 0 12px;');
    const presets = el('div', 'display:flex;gap:4px;flex-wrap:wrap;');
    PFX.forEach((fx) => presets.appendChild(btn(fx.name, () => {
      st.fxCfg.drive = fx.drive;
      st.fxCfg.rev = fx.rev;
      st.banks.FX = [fx];
      applyFxCfg();
      openPage('MIXER');
    })));
    wrap.appendChild(presets);
    const pct = (v) => Math.round(v * 100) + '%';
    const hz = (v) => Math.round(v) + ' Hz';
    const slider = (label, min, max, step, val, fmt, set) => {
      const box = el('div', 'padding:8px 10px;border:1px solid #2a1216;background:#0b0506;');
      const head = el('div', 'display:flex;justify-content:space-between;font:11px monospace;color:#e4e4e7;');
      const out = el('span', 'color:#dc2626;', fmt(val));
      head.append(el('span', '', label), out);
      const inp = el('input', 'width:100%;accent-color:#8a0303;');
      inp.type = 'range';
      inp.min = min; inp.max = max; inp.step = step; inp.value = val;
      inp.oninput = () => {
        const v = parseFloat(inp.value);
        out.textContent = fmt(v);
        set(v);
        applyFxCfg();
      };
      box.append(head, inp);
      wrap.appendChild(box);
    };
    const c = st.fxCfg;
    slider('DRIVE 808', 0, 1, 0.01, c.drive, pct, (v) => { c.drive = v; });
    slider('SUB CUT 808', 90, 260, 1, c.subCut, hz, (v) => { c.subCut = v; });
    slider('MIX ECHO (MEL/WAVE)', 0, 0.6, 0.01, c.rev, pct, (v) => { c.rev = v; });
    slider('TEMPS ECHO', 0.06, 0.38, 0.01, c.dlyTime, (v) => Math.round(v * 1000) + ' ms', (v) => { c.dlyTime = v; });
    slider('FEEDBACK ECHO', 0, 0.55, 0.01, c.dlyFb, pct, (v) => { c.dlyFb = v; });
    slider('FILTRE ECHO', 500, 4000, 50, c.dlyLp, hz, (v) => { c.dlyLp = v; });
    slider('HUMANIZE', 0, 1, 0.01, st.human, pct, (v) => { st.human = v; });
    wrap.appendChild(btn('TEST FX', () => previewLibItem('FX', { drive: c.drive, rev: c.rev })));
    root.appendChild(wrap);
  };

  const redraw = renderNowPlayingHome;
  renderNowPlayingHome = function () {
    redraw.apply(this, arguments);
    const bar = document.getElementById('dsQuick808Bar');
    if (!bar) return;
    const old = document.getElementById('dsMfRow');
    if (old) old.remove();
    const box = el('div', 'display:flex;flex-direction:column;gap:5px;margin:6px 0;');
    box.id = 'dsMfRow';
    (st.banks['808'] || []).slice(0, 4).forEach((p, i) => {
      const line = el('div', 'display:flex;gap:2px;align-items:center;');
      line.appendChild(el('span', 'width:22px;font:9px monospace;color:#71717a;', 'M' + (i + 1)));
      for (let n = 0; n < 16; n++) {
        const on = (p.st || []).includes(n);
        line.appendChild(el('span', 'flex:1;height:9px;background:' + (on ? '#8a0303' : '#160b0d') + ';'));
      }
      box.appendChild(line);
    });
    const row = el('div', 'display:flex;gap:4px;');
    [['MF GEN', 'MF'], ['AUTO-MIX', 'AUTO'], ['808+', '808+'], ['MEL+', 'MEL+'], ['SEC', 'SEC']].forEach(([label, m]) => {
      row.appendChild(btn(label, () => {
        if (m === 'MF') window.applyMafiosoBank(); else dsMixPreset(m);
        renderNowPlayingHome();
      }));
    });
    box.appendChild(row);
    bar.after(box);
  };
  setTimeout(() => renderNowPlayingHome(), 400);
})();

// DS-GEN : trois generateurs sur MAIN
(function () {
  const lock = { MEL: false, '808': false, BEAT: false };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const chance = (p) => Math.random() < p;
  // progressions mineures, en degres de la gamme
  const PROGS = [[0, 0, 5, 6], [0, 5, 3, 4], [0, 0, 3, 4], [0, 6, 5, 4], [0, 5, 2, 6]];
  let prog = PROGS[0];
  const scale = () => (st.key && st.key.sc && st.key.sc.length ? st.key.sc : [0, 2, 3, 5, 7, 8, 10]);
  const low = (deg) => {
    const x = scale()[((deg % 7) + 7) % scale().length];
    return x > 5 ? x - 12 : x;
  };

  function genMel() {
    if (!lock['808']) prog = pick(PROGS);
    const cells = [[0, 6, 8], [0, 4, 10], [0, 3, 6, 12], [0, 8, 12, 14], [0, 6, 10, 12]];
    const phrase = (chord, cell, end) => {
      const d = Array(16).fill(-1);
      const tones = [chord, chord + 2, chord + 4].map((x) => x % 7);
      let cur = pick(tones);
      cell.forEach((step, i) => {
        if (i) cur = (step % 8 === 0 || chance(0.35)) ? pick(tones) : (cur + pick([-1, -1, 1, 2, -2]) + 7) % 7;
        d[step] = cur;
      });
      if (end !== undefined) d[cell[cell.length - 1]] = end;
      return d;
    };
    const a = pick(cells), b = pick(cells);
    const m1 = phrase(prog[0], a);
    const m3 = m1.slice();
    a.slice(-2).forEach((step) => { if (chance(0.7)) m3[step] = (m3[step] + pick([1, 6, 2])) % 7; });
    const bars = [m1, phrase(prog[1], b), m3, phrase(prog[3], pick(cells), 0)];
    st.banks.MEL = bars.map((deg, i) => ({ name: 'Q Melo ' + (i + 1), style: 'MEMPHIS', mode: 'Mineur', deg }));
    st.melChord = false;
    if (!lock['808']) gen808(st.banks['808'] && st.banks['808'][0] && st.banks['808'][0].ds ? st.banks['808'] : null);
  }

  // keep : garde le rythme existant et suit la nouvelle progression
  function _genSparseBar() {
    const roll = Math.random();
    const target = roll < 0.35 ? 1 : (roll < 0.90 ? 2 : 3);
    const steps = [0];
    if (target >= 2) {
      const p1 = Math.random() < 0.62 ? pick([10, 12]) : (Math.random() < 0.72 ? pick([6, 8, 14]) : pick([3, 7, 11, 13]));
      steps.push(p1);
    }
    if (target >= 3) {
      const cand = [3, 6, 7, 8, 10, 11, 12, 13, 14].filter((x) => steps.every((y) => Math.abs(y - x) >= 3));
      if (cand.length) steps.push(pick(cand));
    }
    return steps.sort((a, b) => a - b);
  }
  const _808PROGS = [
    { lbl: 'i-i-VI-v',   deg: [0, 0, 5, 4] },
    { lbl: 'i-VI-iv-v',  deg: [0, 5, 3, 4] },
    { lbl: 'i-i-II-i',   deg: [0, 0, 1, 0] },
    { lbl: 'i-VII-VI-v', deg: [0, 6, 5, 4] }
  ];
  const _808KINDS = ['SUB', 'LONG', 'DIST', 'PUNCH'];
  const _MAFIA_BARS = [
    { main: [0, 10],    ghost: [15] },
    { main: [0, 8, 10], ghost: [14] },
    { main: [0, 12],    ghost: [7] },
    { main: [0, 6, 10], ghost: [15] },
    { main: [0, 10],    ghost: [11] },
    { main: [0, 14],    ghost: [10] }
  ];
  function gen808(keep) {
    let curProg = prog;
    let pLbl = '';
    if (!keep) {
      const kIdx = (_808KINDS.indexOf(window._ds808Kind || 'SUB') + 1) % _808KINDS.length;
      window._ds808Kind = _808KINDS[kIdx];
      let pIdx = Math.floor(Math.random() * _808PROGS.length);
      if (pIdx === window._last808ProgIdx) pIdx = (pIdx + 1) % _808PROGS.length;
      window._last808ProgIdx = pIdx;
      curProg = _808PROGS[pIdx].deg.slice();
      pLbl = _808PROGS[pIdx].lbl;
    }
    const forceGlide = !keep && chance(0.50);
    const isPedal = !keep && chance(0.25);
    const semis = curProg.map(low);
    const b1 = pick(_MAFIA_BARS);
    const b2 = pick(_MAFIA_BARS);
    const barsDef = [b1, b2, b1, pick(_MAFIA_BARS)];
    const kind = window._ds808Kind || 'SUB';
    st.banks['808'] = curProg.map((chord, bar) => {
      let steps, n, g, d;
      if (keep) {
        steps = keep[bar % keep.length].st.slice();
        const root = isPedal ? semis[0] : semis[bar];
        n = steps.map(() => root);
        g = steps.map(() => null);
        d = steps.map((x, i) => (i + 1 < steps.length ? steps[i + 1] : 16) - x);
      } else {
        const def = barsDef[bar];
        const useGhost = chance(0.75);
        const raw = def.main.concat(useGhost ? def.ghost : []).sort((a, b) => a - b);
        steps = raw.filter((x, i, a) => i === 0 || x !== a[i - 1]);
        const root = isPedal ? semis[0] : semis[bar];
        const next = isPedal ? semis[0] : semis[(bar + 1) % 4];
        n = steps.map((x) => {
          if (def.ghost.includes(x) && useGhost) return root;
          if (x === 0) return root;
          return (!isPedal && chance(0.32)) ? low(chord + 4) : root;
        });
        g = steps.map((x, i) => (i === steps.length - 1 && !def.ghost.includes(x) && next !== n[i] && forceGlide) ? next : null);
        d = steps.map((x, i) => {
          if (def.ghost.includes(x) && useGhost) return 1;
          return Math.max(2, (i + 1 < steps.length ? steps[i + 1] : 16) - x);
        });
      }
      const tag = kind + ' · ' + (isPedal ? 'PEDAL' : (pLbl || 'LUX'));
      return { name: tag + ' M' + (bar + 1), st: steps, off: steps.map(() => 0), sl: -1, prog: semis, degProg: curProg.slice(), pedal: isPedal, matched: true, ds: { n, g, d }, _kind: kind, _tag: tag };
    });
  }

  function genBeat() {
    const bass = st.banks['808'] || [], mel = st.banks.MEL || [];
    const base = pick([[0, 2, 4, 6, 8, 10, 12, 14], [0, 2, 4, 6, 8, 10, 11, 12, 14], [0, 2, 4, 7, 8, 10, 12, 14]]);
    st.banks.BEAT = [0, 1, 2, 3].map((bar) => {
      const b = bass.length ? bass[bar % bass.length] : { st: [0, 10] };
      const m = mel.length ? mel[bar % mel.length].deg : [];
      const hats = base.slice();
      const free = [3, 7, 11, 13, 15].filter((x) => !(m[x] >= 0) && !(m[x - 1] >= 0));
      const rolls = (free.length && bar === 3) ? [pick(free)] : [];
      rolls.forEach((r) => { if (!hats.includes(r)) hats.push(r); });
      const kick = b.st.filter((x, i) => x !== 8 && (!b.ds || b.ds.d[i] > 1) && true);
      return { name: 'Q Drums ' + (bar + 1), mood: 'd', hats, rolls, kick };
    });
  }

  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const button = (txt, css, fn) => {
    const b = el('button', 'padding:10px 4px;border:1px solid #8a0303;background:#1a0505;color:#fff;font:700 11px monospace;' + css, txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  window._dsGenHist = window._dsGenHist || [];
  function _dsPushUndo() {
    try {
      const snap = JSON.stringify({
        MEL: st.banks.MEL,
        '808': st.banks['808'],
        BEAT: st.banks.BEAT,
        WAVE: st.banks.WAVE
      });
      window._dsGenHist.push(snap);
      if (window._dsGenHist.length > 20) window._dsGenHist.shift();
    } catch (_) {}
  }
  window._dsUndoGen = function () {
    if (!window._dsGenHist || !window._dsGenHist.length) return;
    try {
      const prev = JSON.parse(window._dsGenHist.pop());
      if (prev.MEL) st.banks.MEL = prev.MEL;
      if (prev['808']) st.banks['808'] = prev['808'];
      if (prev.BEAT) st.banks.BEAT = prev.BEAT;
      if (prev.WAVE) st.banks.WAVE = prev.WAVE;
      if (typeof render === 'function') render();
      renderNowPlayingHome();
    } catch (_) {}
  };
  function _dsTag(kind) {
    const N = ['C','C#','D','D#','E','F','F#','G','G#','A','Bb','B'];
    try {
      const b = st.banks[kind] && st.banks[kind][0];
      if (!b) return '—';
      if (kind === 'MEL') {
        const sc = (st.key && st.key.sc) || [0,2,3,5,7,8,10];
        const r = (st.key && typeof st.key.root === 'number') ? st.key.root : 10;
        const notes = (b.deg || []).filter((d) => d >= 0).slice(0, 4).map((d) => N[((r + sc[d % sc.length]) % 12 + 12) % 12]);
        return notes.length ? notes.join('·') : '—';
      }
      if (kind === '808') {
        return b._tag || (window._ds808Kind || 'SUB');
      }
      if (kind === 'BEAT') {
        return 'K' + ((b.kick || []).length) + ' · H' + ((b.hats || []).length);
      }
      if (kind === 'WAVE') return b.name || 'WAVE';
    } catch (_) {}
    return '—';
  }
  function run(kind) {
    if (lock[kind]) return;
    _dsPushUndo();
    if (kind === 'MEL') genMel(); else if (kind === '808') gen808(); else genBeat();
    renderNowPlayingHome();
  }
  function cells(kind, p) {
    return Array.from({ length: 16 }, (_, i) => {
      if (kind === 'MEL') return p.deg && p.deg[i] >= 0 ? 0.45 + p.deg[i] * 0.09 : 0;
      if (kind === 'BEAT') return (p.kick || []).includes(i) ? 1 : ((p.hats || []).includes(i) ? 0.45 : 0);
      return (p.st || []).includes(i) ? 1 : 0;
    });
  }

  const redraw = renderNowPlayingHome;
  renderNowPlayingHome = function () {
    redraw.apply(this, arguments);
    const bar = document.getElementById('dsQuick808Bar'), box = document.getElementById('dsMfRow');
    if (!bar || !box) return;
    bar.style.display = 'none';
    box.textContent = '';
    box.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:2px 0;';
    const _uCnt = (window._dsGenHist || []).length;
    const _uBtn = el('button', 'grid-column:1 / -1;justify-self:end;padding:3px 8px;margin-bottom:1px;border:1px solid ' + (_uCnt ? '#991b1b' : '#2a0d10') + ';background:' + (_uCnt ? '#160507' : 'transparent') + ';color:' + (_uCnt ? '#ef4444' : '#52525b') + ';font:700 9px monospace;letter-spacing:0.1em;', '↩ CTRL+Z' + (_uCnt ? ' (' + _uCnt + ')' : ''));
    _uBtn.type = 'button';
    _uBtn.onclick = () => { if (window._dsUndoGen) window._dsUndoGen(); };
    box.appendChild(_uBtn);
    const _lkSvg = (on) => on
      ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.8"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
      : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#52525b" stroke-width="1.6"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>';
    [['MEL', 'MEL'], ['808', '808'], ['BEAT', 'DRUMS']].forEach(([kind, label]) => {
      const card = el('div', 'display:flex;flex-direction:column;gap:0;border:1px solid ' + (lock[kind] ? '#991b1b' : '#3b0e12') + ';background:#070304;');
      const head = el('div', 'display:flex;height:32px;align-items:stretch;');
      const gb = el('button', 'flex:1;background:transparent;border:0;color:#e2e8f0;font:700 10px monospace;letter-spacing:0.14em;padding:0 6px;text-align:left;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:4px;', '');
      gb.appendChild(el('span', '', label));
      gb.appendChild(el('span', 'color:#94a3b8;font:600 8px monospace;letter-spacing:0.04em;', _dsTag(kind)));
      gb.type = 'button'; gb.onclick = () => run(kind);
      const lb = el('button', 'width:28px;background:' + (lock[kind] ? '#1a0507' : 'transparent') + ';border:0;border-left:1px solid #2a0d10;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;');
      lb.type = 'button'; lb.innerHTML = _lkSvg(lock[kind]); lb.onclick = () => { lock[kind] = !lock[kind]; renderNowPlayingHome(); };
      head.appendChild(gb); head.appendChild(lb); card.appendChild(head);
      const p0 = (st.banks[kind] || [])[0];
      if (p0) {
        const line = el('div', 'display:flex;gap:1px;padding:0 0 1px;');
        cells(kind, p0).forEach((v) => line.appendChild(el('span', 'flex:1;height:2px;background:' + (v ? 'rgba(185,28,28,' + Math.min(1, v) + ')' : '#12080a') + ';')));
        card.appendChild(line);
      }
      box.appendChild(card);
    });
    const row = el('div', 'display:flex;gap:4px;margin-top:4px;');
    [['AUTO-MIX', 'AUTO'], ['808+', '808+'], ['MEL+', 'MEL+'], ['SEC', 'SEC']].forEach(([label, m]) => {
      row.appendChild(button(label, 'flex:1;', () => { dsMixPreset(m); renderNowPlayingHome(); }));
    });
    box.appendChild(row);
  };
  window._dsGen = { mel: genMel, bass: () => gen808(), beat: genBeat };
  setTimeout(() => renderNowPlayingHome(), 500);
})();

// DS-PRO : MF GEN et GEN WAVE sur MAIN, auto-mix dans le mixeur, boutons egaux
const _WAVE_VOICINGS = [
  { key: 'power',  lbl: 'Power 5th',   fn: (u) => [0, u(4), 12] },
  { key: 'minor',  lbl: 'Minor i',     fn: (u) => [0, u(2), u(4)] },
  { key: 'add9',   lbl: 'Min add9',    fn: (u) => [0, u(2), u(4), u(1) + 12] },
  { key: 'm7',     lbl: 'Minor 7',     fn: (u) => [0, u(2), u(4), u(6)] },
  { key: 'sus2',   lbl: 'Sus2 Froide', fn: (u) => [0, u(1), u(4)] },
  { key: 'sus4',   lbl: 'Sus4 Ombre',  fn: (u) => [0, u(3), u(4)] },
  { key: 'wide',   lbl: 'Wide Noir',   fn: (u) => [-12, 0, u(2), u(4) + 12] },
  { key: 'shell7', lbl: 'Shell 7th',   fn: (u) => [0, u(2), u(6)] }
];
window._dsChord = function (wave, deg) {
  const sc = st.key.sc, n = sc.length;
  const up = (k) => (sc[(deg + k) % n] - sc[deg] + 12) % 12;
  const vKey = (wave && wave.vKey) || 'minor';
  const vDef = _WAVE_VOICINGS.find((v) => v.key === vKey) || _WAVE_VOICINGS[1];
  const notes = vDef.fn(up);
  if (wave && wave.inv && notes.length >= 3) notes[2] -= 12;
  return notes.map((x) => Math.pow(2, x / 12));
};
(function () {
  let waveLock = false;
  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const button = (txt, css, fn) => {
    const b = el('button', 'height:44px;box-sizing:border-box;padding:0 4px;border:1px solid #8a0303;background:#1a0505;color:#fff;font:700 11px monospace;' + css, txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  function genWave() {
    if (waveLock) return;
    if (window._dsGenHist) {
      try {
        window._dsGenHist.push(JSON.stringify({ MEL: st.banks.MEL, '808': st.banks['808'], BEAT: st.banks.BEAT, WAVE: st.banks.WAVE }));
        while (window._dsGenHist.length > 5) window._dsGenHist.shift();
      } catch (_) {}
    }
    let idx = Math.floor(Math.random() * _WAVE_VOICINGS.length);
    if (idx === window._lastWaveVIdx) idx = (idx + 1) % _WAVE_VOICINGS.length;
    window._lastWaveVIdx = idx;
    const v = _WAVE_VOICINGS[idx];
    const useAlt = Math.random() < 0.4;
    const _STYLES = ['VELOURS', 'ACIER', 'CATHEDRALE', 'FANTOME'];
    const sIdx = (_STYLES.indexOf(window._lastWaveStyle || 'VELOURS') + 1) % _STYLES.length;
    const wStyle = _STYLES[sIdx];
    window._lastWaveStyle = wStyle;
    const vAlt = useAlt ? _WAVE_VOICINGS[(idx + 2) % _WAVE_VOICINGS.length] : v;
    st.banks.WAVE = [0, 1, 2, 3].map((i) => {
      const cur = (i === 1 || i === 3) ? vAlt : v;
      return { name: wStyle + ' · ' + cur.lbl, vKey: cur.key, style: wStyle, mode: 'minor', q: true, inv: i % 2 };
    });
    renderNowPlayingHome();
  }
  document.head.insertAdjacentHTML('beforeend', '<style>#dsOpenMixerBtn,#dsOpenLibBtn,#dsFavBtn,#dsUnifiedHub button{min-height:32px;height:34px;border-radius:0!important;box-sizing:border-box}#dsMfRow button:active{background:#3b0a0e!important;color:#fff!important}</style>');

  const redraw = renderNowPlayingHome;
  renderNowPlayingHome = function () {
    redraw.apply(this, arguments);
    const box = document.getElementById('dsMfRow');
    if (!box || !box.lastChild) return;
    box.lastChild.remove(); // ancienne rangee auto-mix
    const _wSvg = (on) => on
      ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="1.8"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
      : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#52525b" stroke-width="1.6"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/></svg>';
    const wCard = el('div', 'display:flex;flex-direction:column;gap:0;border:1px solid ' + (waveLock ? '#991b1b' : '#3b0e12') + ';background:#070304;');
    const wHead = el('div', 'display:flex;height:32px;align-items:stretch;');
    const wb = el('button', 'flex:1;background:transparent;border:0;color:#e2e8f0;font:700 10px monospace;letter-spacing:0.14em;padding:0 6px;text-align:left;cursor:pointer;', 'WAVE');
    wb.type = 'button'; wb.onclick = genWave;
    const wlb = el('button', 'width:28px;background:' + (waveLock ? '#1a0507' : 'transparent') + ';border:0;border-left:1px solid #2a0d10;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;');
    wlb.type = 'button'; wlb.innerHTML = _wSvg(waveLock); wlb.onclick = () => { waveLock = !waveLock; renderNowPlayingHome(); };
    wHead.appendChild(wb); wHead.appendChild(wlb); wCard.appendChild(wHead);
    const wLine = el('div', 'display:flex;gap:1px;padding:0 0 1px;');
    for (let i = 0; i < 16; i++) wLine.appendChild(el('span', 'flex:1;height:2px;background:' + (i % 4 === 0 ? 'rgba(185,28,28,0.85)' : '#1a080b') + ';'));
    wCard.appendChild(wLine);
    box.appendChild(wCard);
    const mf = el('button', 'grid-column:1 / -1;height:34px;width:100%;box-sizing:border-box;border:1px solid #991b1b;border-radius:0;background:#120406;color:#f8fafc;font:700 10px monospace;letter-spacing:0.22em;cursor:pointer;', 'MF GEN');
    mf.type = 'button'; mf.onclick = () => { window.applyMafiosoBank(); renderNowPlayingHome(); };
    box.appendChild(mf);
  };
  const mixer = renderMixerPage;
  renderMixerPage = function (root) {
    const row = el('div', 'display:flex;gap:4px;margin:4px 0;');
    [['AUTO-MIX', 'AUTO'], ['808+', '808+'], ['MEL+', 'MEL+'], ['SEC', 'SEC']].forEach(([label, m]) => {
      row.appendChild(button(label, 'flex:1;', () => { dsMixPreset(m); openPage('MIXER'); }));
    });
    root.appendChild(row);
    mixer(root);
  };
  setTimeout(() => renderNowPlayingHome(), 700);
})();


// === DS-MAIN-CLEAN v2.03 : 1 seule couche propre (0 doublon cree, 1 grande carte Bbm LIVE) ===
(function () {
  if (!document.getElementById('dsMainCleanV203Css')) {
    const stEl = document.createElement('style');
    stEl.id = 'dsMainCleanV203Css';
    stEl.textContent =
      '#dsNowPlaying, #dsNowPlaying * { border-radius: 0 !important; }' +
      '#dsUnifiedHub, #dsUnifiedHub * { border-radius: 0 !important; }' +
      '#dsUnifiedHub .uh-gen { height: 36px !important; min-height: 36px !important; padding: 0 10px !important; border: 1px solid #991b1b !important; background: #120406 !important; color: #f8fafc !important; font: 700 10px monospace !important; letter-spacing: 0.14em !important; }' +
      '#dsUnifiedHub .uh-gen:active { background: #3b0a0e !important; }' +
      '#dsUnifiedHub button { border-color: #3b0e12 !important; }' +
      '#dsMfRow { margin: 5px 0 !important; }';
    document.head.appendChild(stEl);
  }

  function arrangeMain() {
    try {
      const home = document.getElementById('dsNowPlaying');
      const mfRow = document.getElementById('dsMfRow');
      const hub = document.getElementById('dsUnifiedHub');
      const mixBtn = document.getElementById('dsOpenMixerBtn');
      const mixRow = mixBtn ? mixBtn.parentElement : null;
      if (!home || !mfRow || !hub) return;
      const parent = mfRow.parentElement;
      if (!parent) return;

      // Deplacer [MEMPHIS | MAJESTY] + > ./GEN au-dessus de la grille 2x2
      const genBtn = hub.querySelector('.uh-gen');
      const styleRow = hub.querySelector('.uh-styles, [data-style-row]') || (genBtn ? genBtn.previousElementSibling : null);
      let genDock = document.getElementById('dsGenDock');
      if (!genDock) {
        genDock = document.createElement('div');
        genDock.id = 'dsGenDock';
        genDock.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin:4px 0 6px;';
        parent.insertBefore(genDock, mfRow);
      } else if (genDock.nextElementSibling !== mfRow) {
        parent.insertBefore(genDock, mfRow);
      }
      if (styleRow && styleRow !== genBtn && styleRow.parentElement !== genDock && !styleRow.classList.contains('uh-list')) {
        genDock.appendChild(styleRow);
      }
      if (genBtn && genBtn.parentElement !== genDock) genDock.appendChild(genBtn);
      if (mixRow && mixRow.previousElementSibling !== mfRow) mfRow.after(mixRow);
      if (mixRow && hub.previousElementSibling !== mixRow) mixRow.after(hub);

      // Supprimer physiquement l'ancien #dsTermPanel du DOM s'il existe
      const deadTerm = document.getElementById('dsTermPanel');
      if (deadTerm) deadTerm.remove();
    } catch (_) {}
  }

  function syncHeroLive() {
    try {
      const home = document.getElementById('dsNowPlaying');
      if (!home) return;
      const rtLeds = home.querySelector('#rtLeds');
      const rtStepRow = home.querySelector('#rtStepRow');
      const hero = Array.from(home.children).find((c) => {
        const t = c.textContent || '';
        return (t.includes('EN LECTURE') || t.includes('EN PAUSE') || t.includes('● LIVE') || t.includes('○ PAUSE')) && c.querySelectorAll('div').length >= 10;
      });
      if (!hero) return;

      // Recuperer les textes live depuis le bandeau d'origine avant de deplacer #rtLeds
      let liveStatus = '', liveMeta = '';
      if (rtLeds && rtLeds.parentElement && rtLeds.parentElement !== hero) {
        const src = rtLeds.parentElement;
        src.querySelectorAll('span, div').forEach((el) => {
          if (el === rtLeds || el === rtStepRow || rtLeds.contains(el) || (rtStepRow && rtStepRow.contains(el))) return;
          const tx = (el.textContent || '').trim();
          if (/LIVE|PAUSE/.test(tx) && tx.length < 40 && !liveStatus) liveStatus = tx;
          if (/808:|BPM/.test(tx) && tx.length < 64 && !liveMeta) liveMeta = tx;
        });
        rtLeds.style.cssText = (rtLeds.style.cssText || '') + ';margin-top:8px;padding-top:6px;border-top:1px solid #2a0d10;';
        /* removed duplicate rtLeds append */
        /* keep original single rtLeds box */
      }

      if (liveStatus) {
        for (const n of hero.querySelectorAll('span, div')) {
          if (n.children.length > 0 || (rtLeds && rtLeds.contains(n))) continue;
          const t = (n.textContent || '').trim();
          if (t.includes('EN LECTURE') || t.includes('EN PAUSE') || t.includes('● LIVE') || t.includes('○ PAUSE')) {
            if (n.textContent !== liveStatus) n.textContent = liveStatus;
            n.style.color = liveStatus.includes('LIVE') ? '#ef4444' : '#94a3b8';
            break;
          }
        }
      }
      if (liveMeta) {
        for (const n of hero.querySelectorAll('span, div')) {
          if (n.children.length > 0 || (rtLeds && rtLeds.contains(n))) continue;
          if ((n.textContent || '').includes('BPM')) {
            if (n.textContent !== liveMeta) n.textContent = liveMeta;
            break;
          }
        }
      }

      // Synchroniser les grandes barres de la carte hero sur le pas audio en cours
      const barRows = Array.from(hero.querySelectorAll('div')).filter((d) =>
        !(rtLeds && (d === rtLeds || rtLeds.contains(d))) &&
        d.children.length >= 8 && d.children.length <= 16 && (d.textContent || '').trim() === ''
      );
      if (barRows.length) {
        const cur = (typeof step !== 'undefined' ? step : -1);
        const playing = (typeof st !== 'undefined' && !!st.playing);
        const br = barRows[0];
        for (let i = 0; i < br.children.length; i++) {
          const inner = br.children[i].firstElementChild || br.children[i];
          const isNow = playing && cur >= 0 && (i === cur % br.children.length);
          inner.style.filter = isNow ? 'brightness(1.4)' : '';
          inner.style.outline = isNow ? '1px solid #fca5a5' : 'none';
        }
      }
    } catch (_) {}
  }

  if (typeof renderNowPlayingHome === 'function' && !window._dsMainCleanV203) {
    window._dsMainCleanV203 = true;
    const _orig = renderNowPlayingHome;
    renderNowPlayingHome = function () {
      _orig.apply(this, arguments);
      arrangeMain();
      /* clean */
    };
  }
  if (window._dsHeroCleanTimer) { clearInterval(window._dsHeroCleanTimer); window._dsHeroCleanTimer = null; }
  setTimeout(() => { arrangeMain(); /* clean */ }, 700);
})();


// === DS-HERO-LIVE-20FPS v2.06 (WebView-proof, zero CSS string match) ===
(function () {
  if (window._dsHero20Timer) clearInterval(window._dsHero20Timer);

  function getActiveStepFromRt(rtStepRow) {
    if (rtStepRow && rtStepRow.children && rtStepRow.children.length >= 16) {
      let best = -1, bestScore = 0;
      for (let i = 0; i < 16; i++) {
        const bg = (rtStepRow.children[i].style.background || rtStepRow.children[i].style.backgroundColor || '').toLowerCase();
        // Le pas actif est le plus lumineux (fca5a5 / ef4444 / 252,165 / 239,68 / rgb(255)
        let sc = 0;
        if (bg.includes('fca5a5') || bg.includes('252, 165') || bg.includes('248, 113')) sc = 3;
        else if (bg.includes('ef4444') || bg.includes('239, 68')) sc = 2;
        else if (bg.includes('dc2626') || bg.includes('220, 38')) sc = 1;
        if (sc > bestScore) { bestScore = sc; best = i; }
      }
      if (best >= 0) return best;
    }
    if (typeof step !== 'undefined' && Number.isFinite(step) && step >= 0) return step % 16;
    return -1;
  }

  function tickHero() {
    try {
      const home = document.getElementById('dsNowPlaying');
      if (!home) return;

      // 1. Etat PLAY fiable a 100% (bouton dock STOP vs PLAY + texte ● LIVE)
      const playBtn = document.getElementById('play');
      const btnIsStop = !!(playBtn && (playBtn.textContent || '').trim().toUpperCase().includes('STOP'));
      const playing = btnIsStop || (home.textContent || '').includes('● LIVE');

      const rtStepRow = home.querySelector('#rtStepRow');
      const cur = playing ? getActiveStepFromRt(rtStepRow) : -1;

      // 2. Recuperer la section live depuis le bandeau du haut
      let liveSec = '';
      home.querySelectorAll('div, span').forEach((el) => {
        if (el.children.length > 0) return;
        const tx = (el.textContent || '').trim();
        if (tx.startsWith('● LIVE · ') && !liveSec) liveSec = tx.replace('● LIVE · ', '').trim();
      });

      // 3. Trouver la grille de 16 grandes barres (sans dependre de repeat(16))
      const grid = Array.from(home.querySelectorAll('div')).find((d) =>
        d.id !== 'rtStepRow' &&
        !(rtStepRow && rtStepRow.contains(d)) &&
        d.children.length === 16 &&
        (d.textContent || '').trim() === ''
      );
      if (!grid) return;
      const hero = grid.parentElement;
      if (!hero) return;

      // 4. Mettre a jour instantanement les textes de la carte Bbm
      const keyLbl = (typeof st !== 'undefined' && st.key && st.key.name) ? st.key.name.split(' ')[0] : '';
      const bpmLbl = (typeof st !== 'undefined' && st.bpm) ? st.bpm : 120;
      const instLbl = (typeof st !== 'undefined' && st.melCfg && st.melCfg.inst) ? st.melCfg.inst : 'FLUTE';

      hero.querySelectorAll('div, span').forEach((el) => {
        if (el.children.length > 0 || grid.contains(el)) return;
        const t = (el.textContent || '').trim();
        if (t === '○ EN PAUSE' || t === '● EN LECTURE') {
          const want = playing ? '● LIVE' : '○ PAUSE';
          if (el.textContent !== want) el.textContent = want;
          el.style.color = playing ? '#ef4444' : '#94a3b8';
        } else if (liveSec && /INTRO|HOOK|VERSE|DROP|BREAK|OUTRO|BRIDGE/i.test(t) && t.includes('/')) {
          if (el.textContent !== liveSec) el.textContent = liveSec;
        } else if (keyLbl && t.length <= 4 && /^[A-G][#b]?m?$/.test(t)) {
          if (el.textContent !== keyLbl) el.textContent = keyLbl;
        } else if (t.includes('BPM')) {
          const wantM = bpmLbl + ' BPM · ' + instLbl;
          if (el.textContent !== wantM) el.textContent = wantM;
        }
      });

      // 5. Animer les 16 grandes barres rouges en temps reel
      const mItem = (typeof st !== 'undefined' && st.banks && st.banks.MEL && st.banks.MEL[0]) ? st.banks.MEL[0] : null;
      const degs = (mItem && Array.isArray(mItem.deg)) ? mItem.deg : null;
      for (let i = 0; i < 16; i++) {
        const cell = grid.children[i];
        const bar = cell.firstElementChild || cell;
        const on = degs ? (degs[i] >= 0) : false;
        const isNow = playing && cur === i;
        if (isNow) {
          bar.style.background = '#ef4444';
          bar.style.borderColor = '#fca5a5';
          bar.style.opacity = '1';
        } else if (on) {
          bar.style.background = '#991b1b';
          bar.style.borderColor = '#dc2626';
          bar.style.opacity = playing ? '0.8' : '0.95';
        } else {
          bar.style.background = '#14090b';
          bar.style.borderColor = '#241014';
          bar.style.opacity = '1';
        }
        if (degs) bar.style.height = (on ? (10 + (degs[i] % 6) * 4) : 6) + 'px';
      }
    } catch (_) {}
  }

  window._dsHero20Timer = setInterval(tickHero, 45);
  document.addEventListener('click', (e) => {
    if (e.target && (e.target.id === 'play' || (e.target.closest && e.target.closest('#play')))) {
      setTimeout(tickHero, 30);
      setTimeout(tickHero, 120);
    }
  }, true);
  setTimeout(tickHero, 250);
})();


// === DS-ASSISE-SUB v2.08 : filtre lowshelf 52 Hz dans le Mixeur (LIVE + EXPORT) ===
(function () {
  try {
    const saved = localStorage.getItem('ds_sub_db_v1');
    if (typeof window._dsSubDb !== 'number') window._dsSubDb = saved !== null ? Math.max(0, Math.min(6, parseFloat(saved) || 0)) : 3.0;
  } catch (_) {
    if (typeof window._dsSubDb !== 'number') window._dsSubDb = 3.0;
  }
  if (typeof renderMixerPage === 'function' && !window._dsSubMixerHooked) {
    window._dsSubMixerHooked = true;
    const _prevMix = renderMixerPage;
    renderMixerPage = function (root) {
      const box = document.createElement('div');
      box.style.cssText = 'display:flex;align-items:center;gap:10px;padding:8px 10px;margin:4px 0 6px;border:1px solid #4a0e12;background:#070304;font-family:monospace;';
      const lbl = document.createElement('span');
      lbl.textContent = 'ASSISE SUB · 52Hz';
      lbl.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:0.12em;color:#f1f5f9;white-space:nowrap;';
      const sl = document.createElement('input');
      sl.type = 'range'; sl.min = '0'; sl.max = '6'; sl.step = '0.5'; sl.value = String(window._dsSubDb);
      sl.style.cssText = 'flex:1;accent-color:#dc2626;height:16px;';
      const val = document.createElement('span');
      val.textContent = '+' + window._dsSubDb.toFixed(1) + ' dB';
      val.style.cssText = 'font-size:10px;font-weight:700;color:#dc2626;width:54px;text-align:right;';
      sl.oninput = () => {
        const db = parseFloat(sl.value) || 0;
        window._dsSubDb = db;
        val.textContent = '+' + db.toFixed(1) + ' dB';
        if (window._dsSubShelf && window._dsSubShelf.gain) window._dsSubShelf.gain.value = db;
        try { localStorage.setItem('ds_sub_db_v1', String(db)); } catch (_) {}
      };
      box.appendChild(lbl); box.appendChild(sl); box.appendChild(val);
      root.appendChild(box);
      _prevMix(root);
    };
  }
})();


// === DS-OCTAVE-AUTO-SWITCH v2.09 ===
(function () {
  try {
    const s = localStorage.getItem('ds_auto_oct_v1');
    if (typeof window._dsAutoOct !== 'boolean') window._dsAutoOct = (s === null ? true : s === '1');
  } catch (_) {
    if (typeof window._dsAutoOct !== 'boolean') window._dsAutoOct = true;
  }
  if (typeof renderMixerPage === 'function' && !window._dsOctMixerHooked) {
    window._dsOctMixerHooked = true;
    const _prev = renderMixerPage;
    renderMixerPage = function (root) {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:7px 10px;margin:0 0 6px;border:1px solid #4a0e12;background:#070304;font-family:monospace;';
      const lbl = document.createElement('span');
      lbl.textContent = 'OCTAVE AUTO (CELLO / BASS)';
      lbl.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:0.10em;color:#f1f5f9;';
      const btn = document.createElement('button');
      btn.type = 'button';
      const paint = () => {
        const on = window._dsAutoOct !== false;
        btn.textContent = on ? 'ON' : 'OFF';
        btn.style.cssText = 'min-width:54px;height:26px;border:1px solid ' + (on ? '#dc2626' : '#3f3f46') + ';background:' + (on ? '#2a0709' : '#0b0b0c') + ';color:' + (on ? '#fca5a5' : '#94a3b8') + ';font:700 10px monospace;letter-spacing:0.12em;';
      };
      btn.onclick = () => {
        window._dsAutoOct = !(window._dsAutoOct !== false);
        try { localStorage.setItem('ds_auto_oct_v1', window._dsAutoOct ? '1' : '0'); } catch (_) {}
        paint();
      };
      paint();
      row.appendChild(lbl); row.appendChild(btn);
      root.appendChild(row);
      _prev(root);
    };
  }
})();


// === DS-VIS-FINE-EYE v2.21 (centrage absolu + spectre circulaire + œil humain HD) ===
(function () {
  window._dsVisMode = window._dsVisMode || 'AUTO';
  const BG='#000000', DK='#3b090d', MD='#691117', RD='#b91c1c', HI='#dc2626';
  const TRACKS = ['MEL', '808', 'BEAT', 'WAVE', 'FX'];

  // Machine d'état humaine: CLOSED -> OPENING -> GAZE -> HYPNO -> CLOSING
  let openCur = 0;           // 0..1 ouverture réelle des paupières
  let stage = 'CLOSED';
  let stageStart = performance.now();
  let hypnoCount = 0;
  let maxHypno = 2 + (Math.random() < 0.5 ? 1 : 0);
  let fxType = 1;            // 0=spirale, 1=anneaux, 2=losange fendu
  let fxBlend = 0;           // transition douce iris normal <-> hypnotique

  // Clignotements humains
  let blinkVal = 0;          // 0=ouvert, 1=fermé
  let blinkPhase = 0;        // 0=idle, 1=close, 2=open
  let blinkT = 0, closeMs = 68, openMs = 128, dblBlink = false;
  let nextBlinkAt = performance.now() + 2100;

  // Micro-saccades du regard
  let gx = 0, gy = 0, gxT = 0, gyT = 0;
  let nextGazeAt = performance.now() + 1400;

  // Audio FFT
  let subS = 0, midS = 0, hiS = 0, glitch = 0, spPh = 0, rgPh = 0;
  let freqData = null;
  let specSmooth = new Float32Array(72);

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  function detectSection() {
    const m = window._dsVisMode || 'AUTO';
    if (m !== 'AUTO') return m;
    try {
      const top = document.querySelector('.term-top');
      const home = document.getElementById('dsNowPlaying');
      const t = ((top ? top.textContent : '') + ' ' + (home ? home.textContent : '')).toUpperCase();
      if (/INTRO|OUTRO/.test(t)) return 'CLOSE';
      return 'OPEN';
    } catch (_) { return 'CLOSE'; }
  }

  function pickNextFx() { fxType = (fxType === 1) ? 2 : 1; }

  function triggerBlink(now, allowDbl) {
    if (blinkPhase !== 0 || openCur < 0.25) return;
    blinkPhase = 1; blinkT = now;
    closeMs = 58 + Math.random() * 26;
    openMs = 108 + Math.random() * 52;
    dblBlink = !!allowDbl && Math.random() < 0.28;
  }

  function ensureHost() {
    const isVis = (typeof st !== 'undefined' && (st.page === 'PAD' || st.page === 'VIS'));
    let host = document.getElementById('dsVisHost');
    if (isVis && !host) {
      host = document.createElement('div');
      host.id = 'dsVisHost';
      document.body.appendChild(host);
    }
    if (!host) return null;
    if (isVis) {
      const tb = document.querySelector('.term-top');
      const dk = document.querySelector('.dock');
      const topY = tb ? Math.ceil(tb.getBoundingClientRect().bottom) : 112;
      const botH = dk ? Math.max(56, Math.ceil(window.innerHeight - dk.getBoundingClientRect().top)) : 66;
      host.style.position = 'fixed';
      host.style.top = topY + 'px';
      host.style.left = '0'; host.style.right = '0';
      host.style.bottom = botH + 'px';
      host.style.zIndex = '9990';
      host.style.display = 'flex';
    } else if (host.style.position === 'fixed') {
      host.style.display = 'none';
    }
    return host;
  }

  function eyeClip(ctx, cx, cy, halfW, upH, loH) {
    ctx.beginPath();
    ctx.moveTo(cx - halfW, cy);
    ctx.bezierCurveTo(cx - halfW * 0.42, cy - upH, cx + halfW * 0.42, cy - upH, cx + halfW, cy);
    ctx.bezierCurveTo(cx + halfW * 0.42, cy + loH, cx - halfW * 0.42, cy + loH, cx - halfW, cy);
    ctx.closePath();
  }

  function drawScene(ctx, W, H, dpr, now) {
    const cx = W * 0.5, cy = H * 0.5;
    const S = Math.min(W, H);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    // DS-TRAITS : chaque instrument pilote les traits
    const an = window._dsAnalyser;
    const F = window._dsRing || (window._dsRing = {});
    if (!F.e) { F.d = new Uint8Array(512); F.v = new Float32Array(60); F.e = { b: 0, k: 0, m: 0, w: 0 }; F.waves = []; }
    if (an) an.getByteFrequencyData(F.d); else F.d.fill(0);
    const E = F.e;
    E.b *= 0.93; E.k *= 0.84; E.m *= 0.9; E.w *= 0.985;
    const heard = an ? an.context.currentTime - (an.context.outputLatency || an.context.baseLatency || 0) : 0;
    const hits = window._dsHits || [];
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (h.t > heard) continue;
      if (heard - h.t < 0.25) {
        E[h.z] = Math.max(E[h.z], h.p);
        if (h.z === 'b') F.waves.push(0);
      }
      hits.splice(i, 1);
    }
    const R = S * (0.30 + E.b * 0.022 + E.w * 0.012);
    ctx.save();
    ctx.lineWidth = Math.max(1, 0.7 * dpr);
    ctx.strokeStyle = '#8a0303';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    F.waves = F.waves.filter((p) => p < 1);
    for (let i = 0; i < F.waves.length; i++) {
      ctx.strokeStyle = 'rgba(185,28,28,' + (0.5 * (1 - F.waves[i])) + ')';
      ctx.beginPath();
      ctx.arc(cx, cy, R + S * 0.19 * F.waves[i], 0, Math.PI * 2);
      ctx.stroke();
      F.waves[i] += 0.03;
    }
    // bas = 808, cotes = beat, haut = melodie, la wave fait respirer l ensemble
    ctx.strokeStyle = '#b91c1c';
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const t = F.d[1 + Math.floor(Math.pow(i / 59, 1.7) * 130)] / 255;
      F.v[i] += (t * t - F.v[i]) * (t * t > F.v[i] ? 0.6 : 0.18);
      const zone = i < 20 ? E.b : (i < 40 ? E.k : E.m);
      const grain = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.9 + now * 0.004));
      const len = S * (0.012 + F.v[i] * 0.06 + zone * 0.11 * grain + E.w * 0.022);
      for (let side = -1; side <= 1; side += 2) {
        const a = Math.PI / 2 + side * (i + 0.5) / 60 * Math.PI;
        const c = Math.cos(a), q = Math.sin(a), r0 = R + 4 * dpr;
        ctx.moveTo(cx + c * r0, cy + q * r0);
        ctx.lineTo(cx + c * (r0 + len), cy + q * (r0 + len));
      }
    }
    ctx.stroke();
    ctx.restore();
    // Ouverture effective combinant respiration humaine + clignotement
    const effOpen = Math.max(0, Math.min(1, openCur * (1 - blinkVal)));
    const halfW = S * 0.275;
    // Paupière supérieure légèrement plus ample que l'inférieure (naturel)
    const upH = S * (0.175 + subS * 0.016) * effOpen;
    const loH = S * (0.135 + subS * 0.012) * effOpen;

    // 2) Intérieur de l'œil + iris (strictement découpé par les paupières)
    if (effOpen > 0.03) {
      const glX = glitch > 0.25 ? (Math.random() - 0.5) * glitch * 8 * dpr : 0;
      const ix = cx + gx * S * 0.035 + glX;
      const iy = cy + gy * S * 0.014;
      const irisR = S * (0.118 + subS * 0.014);

      ctx.save();
      eyeClip(ctx, cx, cy, halfW, upH, loH);
      ctx.clip();

      // Sclérotique sombre minimaliste + fines stries radiales
      ctx.fillStyle = '#070102';
      ctx.fillRect(cx - halfW, cy - S * 0.25, halfW * 2, S * 0.5);

      ctx.strokeStyle = DK;
      ctx.lineWidth = Math.max(0.7, 0.75 * dpr);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(a) * irisR * 0.96, iy + Math.sin(a) * irisR * 0.96);
        ctx.lineTo(ix + Math.cos(a) * halfW, iy + Math.sin(a) * halfW);
        ctx.stroke();
      }

      // Contour de l'iris
      ctx.beginPath();
      ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
      ctx.fillStyle = BG;
      ctx.fill();
      ctx.strokeStyle = RD;
      ctx.lineWidth = Math.max(1, 1.2 * dpr);
      ctx.stroke();

      // Anneau normal fin + pupille réactive
      const pR = irisR * (0.28 + subS * 0.14) * (1 - fxBlend * 0.6);
      if (fxBlend < 0.96) {
        ctx.save();
        ctx.globalAlpha = 1 - fxBlend;
        ctx.strokeStyle = MD;
        ctx.lineWidth = Math.max(0.8, 0.9 * dpr);
        ctx.beginPath();
        ctx.arc(ix, iy, irisR * 0.66, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = BG;
        ctx.strokeStyle = HI;
        ctx.lineWidth = Math.max(1, 1.3 * dpr);
        ctx.beginPath();
        ctx.arc(ix, iy, Math.max(2, pR), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Effet hypnotique fin (fondu progressif)
      if (fxBlend > 0.04) {
        ctx.save();
        ctx.globalAlpha = fxBlend;
        if (false) {
          ctx.strokeStyle = HI;
          ctx.lineWidth = Math.max(0.9, 1.25 * dpr);
          for (let arm = 0; arm < 2; arm++) {
            ctx.beginPath();
            const a0 = spPh + arm * Math.PI;
            for (let t = 0; t <= 1; t += 0.015) {
              const rr = t * irisR * 0.95;
              const aa = a0 + t * Math.PI * 5.4;
              const px = ix + Math.cos(aa) * rr, py = iy + Math.sin(aa) * rr;
              if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
        } else if (fxType === 1 || fxType === 0) {
          const cnt = 6;
          for (let i = 0; i < cnt; i++) {
            const ph = (rgPh * 0.22 + i / cnt) % 1;
            const rr = Math.max(1, ph * irisR * 0.96);
            ctx.strokeStyle = ph > 0.72 ? DK : (ph > 0.35 ? RD : HI);
            ctx.lineWidth = Math.max(0.8, (1.5 - ph * 0.7) * dpr);
            ctx.beginPath();
            ctx.arc(ix, iy, rr, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          const slH = irisR * (0.80 + subS * 0.14);
          const slW = irisR * (0.14 + subS * 0.18);
          ctx.strokeStyle = RD;
          ctx.lineWidth = Math.max(0.9, 1.0 * dpr);
          ctx.beginPath();
          ctx.arc(ix, iy, irisR * 0.72, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ix, iy - slH); ctx.lineTo(ix + slW, iy);
          ctx.lineTo(ix, iy + slH); ctx.lineTo(ix - slW, iy);
          ctx.closePath();
          ctx.fillStyle = BG; ctx.fill();
          ctx.strokeStyle = HI;
          ctx.lineWidth = Math.max(1.0, 1.45 * dpr);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(ix, iy, Math.max(1.2, 1.9 * dpr), 0, Math.PI * 2);
          ctx.fillStyle = HI; ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 3) Paupières chirurgicales fines (jamais en rotation)
    ctx.save();
    ctx.lineCap = 'round';
    if (effOpen < 0.03) {
      ctx.strokeStyle = RD;
      ctx.lineWidth = Math.max(1, 1.25 * dpr);
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy);
      ctx.bezierCurveTo(cx - halfW * 0.35, cy + 1.5 * dpr, cx + halfW * 0.35, cy + 1.5 * dpr, cx + halfW, cy);
      ctx.stroke();
    } else {
      ctx.strokeStyle = HI;
      ctx.lineWidth = Math.max(1.1, 1.45 * dpr);
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy);
      ctx.bezierCurveTo(cx - halfW * 0.42, cy - upH, cx + halfW * 0.42, cy - upH, cx + halfW, cy);
      ctx.stroke();

      ctx.strokeStyle = RD;
      ctx.lineWidth = Math.max(0.9, 1.05 * dpr);
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy);
      ctx.bezierCurveTo(cx - halfW * 0.42, cy + loH, cx + halfW * 0.42, cy + loH, cx + halfW, cy);
      ctx.stroke();

      // Fins cils géométriques
      ctx.strokeStyle = MD;
      ctx.lineWidth = Math.max(0.7, 0.8 * dpr);
      for (let i = -6; i <= 6; i++) {
        const t = (i / 7) * 0.88;
        const px = cx + t * halfW;
        const pyTop = cy - (1 - t * t) * upH * 0.76;
        const lash = (0.022 + (1 - Math.abs(t)) * 0.034) * S * effOpen;
        const ang = -Math.PI / 2 + t * 0.6;
        ctx.beginPath();
        ctx.moveTo(px, pyTop - 1 * dpr);
        ctx.lineTo(px + Math.cos(ang) * lash, pyTop - 1 * dpr + Math.sin(ang) * lash);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function mount() {
    const host = ensureHost();
    if (!host || host.dataset.dsFineV221 === '1') return;
    host.dataset.dsFineV221 = '1';
    host.style.cssText = (host.style.cssText || '') + ';background:#000;flex-direction:column;overflow:hidden;border-top:1px solid #2a0d10;box-sizing:border-box;';
    host.innerHTML = '';

    // Barre mute MEL | 808 | BEAT | WAVE | FX
    const trkBar = document.createElement('div');
    trkBar.id = 'dsVisMuteBar';
    trkBar.style.cssText = 'display:flex;width:100%;background:#050304;border-bottom:1px solid #2a0d10;flex-shrink:0;z-index:2;';
    const tBtns = {};
    TRACKS.forEach((id) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = id;
      b.style.cssText = 'flex:1;height:36px;border:0;border-right:1px solid #1f0a0a;background:transparent;font:700 10px monospace;letter-spacing:.08em;';
      b.onclick = (ev) => {
        ev.stopPropagation();
        if (typeof st === 'undefined' || !st.mute) return;
        if (st.mute.has(id)) st.mute.delete(id); else st.mute.add(id);
        if (typeof render === 'function') render();
        paintTrks();
      };
      tBtns[id] = b; trkBar.appendChild(b);
    });
    function paintTrks() {
      TRACKS.forEach((id) => {
        const on = (typeof audible === 'function') ? audible(id) : true;
        tBtns[id].style.color = on ? '#ef4444' : '#475569';
        tBtns[id].style.background = on ? '#1a0507' : 'transparent';
        tBtns[id].style.textDecoration = on ? 'none' : 'line-through';
      });
    }
    paintTrks(); host.appendChild(trkBar);

    // Wrapper verrouillé: empêche le canvas DPR de repousser le layout
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;flex:1;min-height:0;width:100%;overflow:hidden;background:#000;';
    const cv = document.createElement('canvas');
    cv.id = 'dsEyeCanvas';
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;background:#000;';
    cv.onclick = () => {
      const now = performance.now();
      triggerBlink(now, true);
      pickNextFx();
      stage = 'HYPNO'; stageStart = now;
    };
    wrap.appendChild(cv);
    host.appendChild(wrap);

    // Barre mode
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;width:100%;background:#050304;border-top:1px solid #2a0d10;flex-shrink:0;z-index:2;';
    const mBtns = {};
    ['AUTO', 'BLINK', 'CLOSE', 'OPEN', 'HYPNO'].forEach((m) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = m;
      b.style.cssText = 'flex:1;height:36px;border:0;border-right:1px solid #1f0a0a;background:transparent;font:700 9px monospace;letter-spacing:.1em;';
      b.onclick = () => {
        const now = performance.now();
        if (m === 'BLINK') { triggerBlink(now, true); return; }
        if (m === 'HYPNO') { window._dsVisMode = 'OPEN'; pickNextFx(); stage = 'HYPNO'; stageStart = now; paintMode(); return; }
        window._dsVisMode = m; paintMode();
      };
      mBtns[m] = b; bar.appendChild(b);
    });
    function paintMode() {
      Object.keys(mBtns).forEach((m) => {
        const on = (window._dsVisMode || 'AUTO') === m;
        mBtns[m].style.color = on ? '#ef4444' : '#64748b';
        mBtns[m].style.background = on ? '#1a0507' : 'transparent';
      });
    }
    paintMode(); host.appendChild(bar);

    const ctx = cv.getContext('2d');
    function loop(now) {
      const h = ensureHost();
      if (h && h.style.display !== 'none') {
        if (!loop.trkAt || now - loop.trkAt > 500) { paintTrks(); loop.trkAt = now; }
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (!loop.r || now - loop.rAt > 500 || loop.r.width < 10) { loop.r = wrap.getBoundingClientRect(); loop.rAt = now; }
        const r = loop.r;
        const w = Math.max(200, Math.floor(r.width * dpr));
        const hh = Math.max(200, Math.floor(r.height * dpr));
        if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }

        // Audio FFT + lissage spectre circulaire
        let sub = 0, mid = 0, hi = 0;
        const an = window._dsAnalyser;
        if (an && an.frequencyBinCount) {
          if (!freqData || freqData.length !== an.frequencyBinCount) freqData = new Uint8Array(an.frequencyBinCount);
          an.getByteFrequencyData(freqData);
          const n = freqData.length;
          for (let i = 0; i < Math.min(8, n); i++) sub += freqData[i];
          sub /= (Math.min(8, n) * 255);
          for (let i = 10; i < Math.min(64, n); i++) mid += freqData[i];
          mid /= (Math.max(1, Math.min(64, n) - 10) * 255);
          for (let i = 64; i < Math.min(200, n); i++) hi += freqData[i];
          hi /= (Math.max(1, Math.min(200, n) - 64) * 255);

          const half = specSmooth.length >> 1;
          for (let i = 0; i < half; i++) {
            const bi = Math.min(n - 1, Math.floor(Math.pow(i / half, 1.55) * Math.min(200, n)));
            const val = freqData[bi] / 255;
            specSmooth[i] += (val - specSmooth[i]) * 0.34;
            specSmooth[specSmooth.length - 1 - i] = specSmooth[i];
          }
        } else {
          for (let i = 0; i < specSmooth.length; i++) specSmooth[i] *= 0.88;
        }
        subS += (sub - subS) * 0.28;
        midS += (mid - midS) * 0.2;
        hiS += (hi - hiS) * 0.25;
        if (hi > 0.35) glitch = Math.min(1, hi * 1.25);
        glitch *= 0.72;
        spPh += 0.04 + midS * 0.22;
        rgPh += 0.04 + subS * 0.24;

        // Machine d'état humaine
        if (!loop.sec || now - loop.secAt > 400 || window._dsVisMode !== 'AUTO') { loop.sec = detectSection(); loop.secAt = now; }
        const sec = loop.sec;
        const el = now - stageStart;
        if (sec === 'CLOSE') {
          if (stage !== 'CLOSED' && stage !== 'CLOSING') { stage = 'CLOSING'; stageStart = now; }
        } else if (stage === 'CLOSED') {
          stage = 'OPENING'; stageStart = now; hypnoCount = 0; maxHypno = 2 + (Math.random() < 0.5 ? 1 : 0);
        }

        if (stage === 'CLOSED') {
          openCur = 0; fxBlend *= 0.9;
        } else if (stage === 'OPENING') {
          const p = Math.min(1, el / 650);
          openCur = easeOutCubic(p); fxBlend *= 0.9;
          if (p >= 1) { stage = 'GAZE'; stageStart = now; }
        } else if (stage === 'GAZE') {
          openCur = 1; fxBlend += (0 - fxBlend) * 0.08;
          if (el > 4600 + Math.random() * 1800) {
            pickNextFx(); stage = 'HYPNO'; stageStart = now;
          }
        } else if (stage === 'HYPNO') {
          openCur = 1; fxBlend += (1 - fxBlend) * 0.09;
          if (el > 5600) {
            hypnoCount++;
            if (hypnoCount >= maxHypno) {
              stage = 'CLOSING'; stageStart = now;
            } else {
              triggerBlink(now, false);
              pickNextFx();
              stageStart = now;
            }
          }
        } else if (stage === 'CLOSING') {
          const p = Math.min(1, el / 440);
          openCur = 1 - easeInOut(p);
          fxBlend *= 0.85;
          if (p >= 1) {
            openCur = 0;
            stage = 'CLOSED';
            stageStart = now;
          }
        }

        // Clignotements humains
        if (blinkPhase === 0) {
          blinkVal = 0;
          if (stage !== 'CLOSED' && stage !== 'CLOSING' && now >= nextBlinkAt) {
            triggerBlink(now, true);
            nextBlinkAt = now + 1800 + Math.random() * 2400;
          }
        } else if (blinkPhase === 1) {
          const p = Math.min(1, (now - blinkT) / closeMs);
          blinkVal = p;
          if (p >= 1) { blinkPhase = 2; blinkT = now; }
        } else {
          const p = Math.min(1, (now - blinkT) / openMs);
          blinkVal = 1 - easeOutCubic(p);
          if (p >= 1) {
            blinkPhase = 0; blinkVal = 0;
            if (dblBlink) { dblBlink = false; setTimeout(() => triggerBlink(performance.now(), false), 85); }
          }
        }

        // Micro-saccades naturelles du regard
        if (now >= nextGazeAt) {
          if (Math.random() < 0.45) { gxT = 0; gyT = 0; }
          else { gxT = (Math.random() - 0.5) * 1.4; gyT = (Math.random() - 0.5) * 0.7; }
          nextGazeAt = now + 900 + Math.random() * 1600;
        }
        gx += (gxT - gx) * 0.16;
        gy += (gyT - gy) * 0.16;

        drawScene(ctx, w, hh, dpr, now);
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }

  setInterval(mount, 250);
  mount();
})();

// DS-MIXUI : volumes par piste et page FX rangee par sections
(function () {
  document.head.insertAdjacentHTML('beforeend', '<style>'
    + '#dsMix{display:flex;flex-direction:column;gap:6px;padding-bottom:12px}'
    + '#dsMix button{min-height:44px;margin:0;box-sizing:border-box;border:1px solid #5c0a0a;background:#0f0506;color:#e4e4e7;font:700 10px monospace;letter-spacing:.06em}'
    + '#dsMix input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:22px;background:transparent}'
    + '#dsMix input[type=range]::-webkit-slider-runnable-track{height:2px;background:#4a1114}'
    + '#dsMix input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:22px;margin-top:-10px;background:#8a0303;border:1px solid #dc2626}'
    + '</style>');
  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const title = (t) => el('div', 'margin-top:8px;padding-bottom:3px;border-bottom:1px solid #5c0a0a;color:#dc2626;font:700 10px monospace;letter-spacing:.18em;', t);
  function volume(label, key) {
    const box = el('div', 'padding:6px 10px;border:1px solid #2a1216;background:#0b0506;');
    const head = el('div', 'display:flex;justify-content:space-between;font:700 11px monospace;color:#e4e4e7;');
    const val = st.vol[key] === undefined ? 0.72 : st.vol[key];
    const out = el('span', 'color:#dc2626;', Math.round(val * 100) + '%');
    head.append(el('span', '', label), out);
    const inp = document.createElement('input');
    inp.type = 'range';
    inp.min = 0; inp.max = 1; inp.step = 0.01; inp.value = val;
    inp.oninput = () => {
      st.vol[key] = parseFloat(inp.value);
      out.textContent = Math.round(st.vol[key] * 100) + '%';
    };
    box.append(head, inp);
    return box;
  }

  const previous = renderMixerPage;
  renderMixerPage = function (root) {
    const before = new Set(root.children);
    previous.apply(this, arguments);
    const added = Array.from(root.children).filter((c) => !before.has(c));
    const page = el('div', '');
    page.id = 'dsMix';
    const find = (re) => added.find((c) => re.test(c.textContent));
    const oct = find(/OCTAVE AUTO/), sub = find(/ASSISE SUB/), auto = find(/AUTO-MIX/), fx = find(/DRIVE 808/);
    const parts = fx ? Array.from(fx.children) : [];
    const part = (t) => parts.find((c) => c.textContent.startsWith(t));

    page.appendChild(title('VOLUMES'));
    [['MELO', 'MEL'], ['808', '808'], ['BEAT', 'BEAT'], ['WAVE', 'WAVE']].forEach(([l, k]) => page.appendChild(volume(l, k)));
    if (auto) { page.appendChild(auto); auto.style.margin = '0'; }
    const group = (name, list) => {
      const ok = list.filter(Boolean);
      if (!ok.length) return;
      page.appendChild(title(name));
      ok.forEach((c) => { c.style.margin = '0'; page.appendChild(c); });
    };
    if (parts[0]) parts[0].style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px;';
    group('PRESETS FX', [parts[0]]);
    group('808', [part('DRIVE 808'), part('SUB CUT'), sub, oct]);
    group('ECHO', [part('MIX ECHO'), part('TEMPS ECHO'), part('FEEDBACK'), part('FILTRE')]);
    group('FINITION', [part('HUMANIZE'), part('TEST FX')]);
    added.forEach((c) => { if (c.parentNode === root && c !== fx) page.appendChild(c); });
    if (fx) fx.remove();
    root.appendChild(page);
  };
})();

// DS-CLIP : barre de progression, export video du visuel, bouton HARMONISER
(function () {
  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const toast = (t) => { if (typeof showDsToast === 'function') showDsToast(t); };
  const btnCss = 'height:44px;border:1px solid #8a0303;background:rgba(15,5,6,.85);color:#fff;font:700 11px monospace;letter-spacing:.08em;';

  // ---------- position dans le morceau (0..1) ----------
  function progress() {
    const playing = /stop/i.test((document.getElementById('play') || {}).textContent || '');
    const an = window._dsAnalyser, q = window._rtQueue || [];
    if (!playing || !an || !q.length) return { p: 0, name: '' };
    const now = an.context.currentTime;
    let ev = null;
    for (const x of q) if (x.t <= now) ev = x;
    if (!ev || !st.song[ev.secIdx]) return { p: 0, name: '' };
    const total = st.song.reduce((a, x) => a + x.bars, 0);
    const before = st.song.slice(0, ev.secIdx).reduce((a, x) => a + x.bars, 0);
    return { p: Math.min(1, (before + ev.bar + ev.sIdx / 16) / total), name: st.song[ev.secIdx].name };
  }
  function drawBar(g, W, H, unit, info) {
    const x = 16 * unit, w = W - 32 * unit, y = H - 18 * unit;
    const total = st.song.reduce((a, v) => a + v.bars, 0);
    g.fillStyle = '#2a0b0e';
    g.fillRect(x, y, w, 2 * unit);
    g.fillStyle = '#8a0303';
    g.fillRect(x, y, w * info.p, 2 * unit);
    let acc = 0;
    g.fillStyle = '#6b1a1f';
    st.song.forEach((sec) => { g.fillRect(x + w * acc / total, y - 3 * unit, unit, 8 * unit); acc += sec.bars; });
    g.fillStyle = '#f4f4f5';
    g.fillRect(x + w * info.p - unit, y - 5 * unit, 2 * unit, 12 * unit);
    g.font = '700 ' + Math.round(10 * unit) + 'px monospace';
    g.textAlign = 'left';
    g.fillText(info.name.toUpperCase(), x, y - 9 * unit);
  }

  // ---------- enregistrement ----------
  let rec = null;
  function stopRec() { if (rec && rec.mr.state !== 'inactive') rec.mr.stop(); }
  function startRec(source, button) {
    const play = document.getElementById('play');
    if (!window.MediaRecorder || !source.captureStream) { toast('Vidéo non disponible sur ce téléphone'); return; }
    if (/stop/i.test(play.textContent)) play.click();
    step = 0; bar = 0; secIdx = 0; totalBars = 0;
    window._rtQueue = [];
    play.click();
    const an = window._dsAnalyser;
    if (!an) { toast('Lance PLAY puis réessaie'); return; }
    const out = document.createElement('canvas');
    const k = Math.min(1, 1080 / source.width);
    out.width = Math.round(source.width * k / 2) * 2;
    out.height = Math.round(source.height * k / 2) * 2;
    const dest = an.context.createMediaStreamDestination();
    an.connect(dest);
    const stream = new MediaStream([...out.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const mr = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6000000, audioBitsPerSecond: 320000 });
    const chunks = [];
    rec = { mr, out, source, last: 0 };
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    mr.onstop = () => {
      try { an.disconnect(dest); } catch (_) {}
      rec = null;
      button.textContent = '⬇ EXPORT VIDÉO';
      const mp4 = /mp4/.test(type);
      const name = 'ds-visu-' + Date.now() + (mp4 ? '.mp4' : '.webm');
      const reader = new FileReader();
      reader.onload = () => {
        const ok = window.AndroidExport && window.AndroidExport.saveFile(name, mp4 ? 'video/mp4' : 'video/webm', reader.result.split('base64,')[1]);
        toast(ok ? '✓ Download/' + name : 'Erreur écriture vidéo');
      };
      reader.readAsDataURL(new Blob(chunks, { type }));
    };
    mr.start(1000);
    button.textContent = '■ ARRÊTER ET SAUVER';
  }

  // ---------- couche ajoutee sur le visuel ----------
  let layer = null, bar2 = null, exp = null;
  function tick() {
    requestAnimationFrame(tick);
    const host = document.getElementById('dsVisHost');
    const visible = host && host.offsetParent !== null || (host && host.style.display !== 'none');
    if (!visible) { stopRec(); return; }
    const source = Array.from(host.querySelectorAll('canvas')).find((c) => c !== bar2);
    if (!source) return;
    if (!layer || layer.parentNode !== host) {
      layer = el('div', 'position:absolute;left:0;right:0;bottom:0;z-index:9995;');
      bar2 = el('canvas', 'display:block;width:100%;height:44px;');
      exp = el('button', btnCss + 'display:block;width:calc(100% - 32px);margin:4px 16px 8px;', '⬇ EXPORT VIDÉO');
      exp.type = 'button';
      exp.onclick = (e) => { e.stopPropagation(); if (rec) stopRec(); else startRec(source, exp); };
      layer.append(bar2, exp);
      host.appendChild(layer);
    }
    // se placer au-dessus des boutons de l'oeil
    layer.n = (layer.n || 0) + 1;
    const hypno = layer.n % 30 === 1 && Array.from(host.querySelectorAll('button')).find((b) => b.textContent.trim() === 'HYPNO');
    if (hypno) layer.style.bottom = Math.max(0, host.getBoundingClientRect().bottom - hypno.getBoundingClientRect().top) + 'px';
    const dpr = window.devicePixelRatio || 1, w = Math.round(bar2.clientWidth * dpr), h = Math.round(44 * dpr);
    if (!w) return;
    if (bar2.width !== w || bar2.height !== h) { bar2.width = w; bar2.height = h; }
    const info = progress(), g = bar2.getContext('2d');
    g.clearRect(0, 0, w, h);
    drawBar(g, w, h, dpr, info);
    if (rec) {
      const o = rec.out.getContext('2d'), u = rec.out.width / 390;
      o.fillStyle = '#030102';
      o.fillRect(0, 0, rec.out.width, rec.out.height);
      o.drawImage(rec.source, 0, 0, rec.out.width, rec.out.height);
      drawBar(o, rec.out.width, rec.out.height, u, info);
      if (info.p < rec.last - 0.5) stopRec(); // un tour complet du morceau
      else if (rec) rec.last = info.p;
    }
  }
  requestAnimationFrame(tick);

  // ---------- harmoniser ----------
  let backup = null;
  const mod = (x, n) => ((x % n) + n) % n;
  function harmonize() {
    const banks = st.banks, sc = st.key.sc, n = sc.length;
    backup = { MEL: banks.MEL, '808': banks['808'], WAVE: banks.WAVE };
    const src = banks['808'].find((x) => x.degProg && x.degProg.length === 4);
    const prog = src ? src.degProg.slice() : [0, 0, 5, 4];
    const low = (d) => { const x = sc[mod(d, n)]; return x > 6 ? x - 12 : x; };
    // 808 : reste grave, fondamentale sur les appuis, quinte en passage
    banks['808'] = [0, 1, 2, 3].map((i) => {
      const old = banks['808'][i % banks['808'].length];
      const notes = old.st.map((step2, j) => (j === 0 || step2 % 8 === 0 || j % 2 === 0) ? low(prog[i]) : low(prog[i] + 4));
      const dur = old.st.map((step2, j) => (j + 1 < old.st.length ? old.st[j + 1] : 16) - step2);
      return Object.assign({}, old, { degProg: prog, sl: -1, ds: { n: notes, d: dur, g: notes.map(() => null) } });
    });
    // melodie : notes d'accord sur les temps, mouvement conjoint ailleurs, motif repete
    const motif = banks.MEL[0].deg;
    banks.MEL = [0, 1, 2, 3].map((i) => {
      const old = banks.MEL[i % banks.MEL.length];
      const chord = [0, 2, 4].map((k) => mod(prog[i] + k, n));
      const near = (d) => chord.reduce((a, c) => Math.min(mod(d - c, n), mod(c - d, n)) < Math.min(mod(d - a, n), mod(a - d, n)) ? c : a, chord[0]);
      const base = i === 2 ? motif : old.deg;
      let prev = null;
      const deg = base.map((d, step2) => {
        if (d < 0) return -1;
        let v = mod(d, n);
        if (step2 % 4 === 0) v = near(v);
        else if (prev !== null && Math.min(mod(v - prev, n), mod(prev - v, n)) > 2) v = near(v);
        prev = v;
        return v;
      });
      const used = deg.map((d, j) => (d >= 0 ? j : -1)).filter((j) => j >= 0);
      if (i === 3 && used.length) deg[used[used.length - 1]] = mod(prog[0], n); // resolution
      return Object.assign({}, old, { deg });
    });
    banks.WAVE = [0, 1, 2, 3].map((i) => ({ name: 'Q Wave ' + (i + 1), mode: 'minor', q: true, inv: i % 2 }));
  }

  // harmonise aussi le beat : kick cale sur la 808 (melodie et 808 : logique inchangee)
  window._dsHarmonize = function () {
    const beat = st.banks.BEAT;
    harmonize();
    const bass = st.banks['808'];
    st.banks.BEAT = beat.map((b, i) => {
      const x = bass[i % bass.length];
      return Object.assign({}, b, { kick: x.st.filter((p, j) => p !== 8 && (!x.ds || x.ds.d[j] > 1)) });
    });
  };
  const previous = renderMixerPage;
  renderMixerPage = function (root) {
    previous.apply(this, arguments);
    const page = root.querySelector('#dsMix');
    if (!page) return;
    const octave = Array.from(page.children).find((c) => /OCTAVE AUTO/.test(c.textContent));
    const row = el('div', 'display:flex;gap:4px;');
    const go = el('button', btnCss + 'flex:1;', 'HARMONISER');
    go.type = 'button';
    go.onclick = () => { harmonize(); toast('✓ Harmonisé'); openPage('MIXER'); };
    row.appendChild(go);
    if (backup) {
      const undo = el('button', btnCss + 'width:110px;', 'ANNULER');
      undo.type = 'button';
      undo.onclick = () => { Object.assign(st.banks, backup); backup = null; openPage('MIXER'); };
      row.appendChild(undo);
    }
    if (octave) octave.replaceWith(row); else page.appendChild(row);
  };
})();

// DS-EXPORT : le MP3 est enregistre depuis la sortie du studio (ce qu'on entend)
window.dsExportAudio = async function (customName) {
  if (window._dsExporting) return;
  const play = document.getElementById('play');
  const playing = () => /stop/i.test(play.textContent);
  const toast = (t) => { if (typeof showDsToast === 'function') showDsToast(t); };
  if (!window.MediaRecorder || !window.AndroidExport) { toast('Export impossible sur ce téléphone'); return; }
  window._dsExporting = true;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(3,1,2,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;font:700 13px monospace;text-align:center;';
  const label = document.createElement('div');
  const stop = document.createElement('button');
  stop.type = 'button';
  stop.textContent = 'ANNULER';
  stop.style.cssText = 'height:44px;width:200px;border:1px solid #8a0303;background:#1a0505;color:#fff;font:700 11px monospace;';
  box.append(label, stop);
  let cancelled = false;
  stop.onclick = () => { cancelled = true; };
  let an = null, dest = null;
  try {
    if (playing()) play.click();
    step = 0; bar = 0; secIdx = 0; totalBars = 0;
    window._rtQueue = [];
    play.click();
    an = window._dsAnalyser;
    if (!an) throw new Error('audio non prêt');
    document.body.appendChild(box);
    dest = an.context.createMediaStreamDestination();
    an.connect(dest);
    const chunks = [];
    const mr = new MediaRecorder(dest.stream, { audioBitsPerSecond: 256000 });
    mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise((res) => { mr.onstop = res; });
    mr.start(1000);
    const bars = st.song.reduce((a, x) => a + x.bars, 0);
    const total = bars * 16 * (60 / st.bpm / 4) + 0.3;
    const t0 = an.context.currentTime;
    while (!cancelled && an.context.currentTime - t0 < total) {
      label.textContent = 'EXPORT MP3 · ' + Math.floor((an.context.currentTime - t0) / total * 100) + ' % (garde l’appli ouverte)';
      await new Promise((res) => setTimeout(res, 100));
    }
    if (playing()) play.click();
    mr.stop();
    await done;
    if (!cancelled) {
      label.textContent = 'CONVERSION…';
      await new Promise((res) => setTimeout(res, 50));
      const audio = await an.context.decodeAudioData(await new Blob(chunks).arrayBuffer());
      const safe = String(customName || '').trim().replace(/\.(wav|mp3|m4a)$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-');
      const name = (safe || ('ds-' + st.bpm + 'bpm-' + Date.now())) + '.mp3';
      const ok = window.AndroidExport.saveFile(name, 'audio/mpeg', encodeAudioBufferToMp3B64(audio, 192));
      toast(ok ? '✓ Download/' + name : 'Erreur écriture MP3');
    }
  } catch (err) {
    toast('Erreur export : ' + err.message);
  } finally {
    if (an && dest) { try { an.disconnect(dest); } catch (_) {} }
    box.remove();
    window._dsExporting = false;
  }
};

// DS-TRAITS : note l instant exact de chaque son joue
(function () {
  const map = { bass: ['b', 1], kick: ['k', 1], clap: ['k', 0.9], hat: ['k', 0.45], melInst: ['m', 1], bell: ['m', 0.8], pad: ['w', 1] };
  window._dsHits = [];
  setInterval(() => {
    if (typeof eng === 'undefined' || !eng || eng._dsTap) return;
    eng._dsTap = true;
    Object.keys(map).forEach((name) => {
      const original = eng[name];
      if (typeof original !== 'function') return;
      eng[name] = function () {
        const t = typeof arguments[0] === 'number' ? arguments[0] : arguments[1];
        if (typeof t === 'number') {
          window._dsHits.push({ t, z: map[name][0], p: map[name][1] });
          if (window._dsHits.length > 200) window._dsHits.shift();
        }
        return original.apply(this, arguments);
      };
    });
  }, 100);
})();

// DS-SCORE : grand tableau de MAIN, synchro avec les sons reellement joues
(function () {
  const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const ROWS = [['MELO', 'melInst'], ['808', 'bass'], ['KICK', 'kick'], ['CLAP', 'clap'], ['HAT', 'hat'], ['WAVE', 'pad']];
  const hits = [];
  const name = (f) => (f > 20 ? NOTES[((Math.round(69 + 12 * Math.log2(f / 440)) % 12) + 12) % 12] : '');
  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  setInterval(() => {
    if (typeof eng === 'undefined' || !eng || eng._dsScore) return;
    eng._dsScore = true;
    ROWS.forEach(([row, fn]) => {
      const original = eng[fn];
      if (typeof original !== 'function') return;
      eng[fn] = function () {
        const nums = Array.from(arguments).filter((v) => typeof v === 'number');
        const q = window._rtQueue || [];
        let ev = null;
        for (const x of q) if (x.t <= nums[0] + 0.03) ev = x;
        if (ev) {
          hits.push({ row, t: ev.t, sIdx: ev.sIdx, key: ev.secIdx + ':' + ev.bar, note: (fn === 'melInst' || fn === 'bass' || fn === 'pad') ? name(nums[1]) : '' });
          if (hits.length > 300) hits.shift();
        }
        return original.apply(this, arguments);
      };
    });
  }, 100);

  const panel = el('div', 'display:flex;flex-direction:column;gap:3px;padding:8px 6px;border:1px solid #3a0d10;background:#060203;margin:4px 0;');
  panel.id = 'dsScore';
  const head = el('div', 'display:flex;justify-content:space-between;font:700 11px monospace;color:#e4e4e7;');
  const title = el('span', ''), pos = el('span', 'color:#dc2626;');
  head.append(title, pos);
  panel.appendChild(head);
  const cells = {};
  ROWS.forEach(([row]) => {
    const line = el('div', 'display:flex;gap:1px;align-items:stretch;');
    line.appendChild(el('span', 'width:34px;font:700 9px/22px monospace;color:#8b8b93;', row));
    cells[row] = [];
    for (let i = 0; i < 16; i++) {
      const c = el('span', 'flex:1;min-width:0;height:22px;font:700 8px/22px monospace;text-align:center;overflow:hidden;color:#fff;');
      line.appendChild(c);
      cells[row].push(c);
    }
    panel.appendChild(line);
  });
  const harm = el('button', 'height:40px;border:1px solid #8a0303;background:#1a0505;color:#fff;font:700 11px monospace;margin-top:4px;', 'HARMONISER');
  harm.type = 'button';
  harm.onclick = () => {
    window._dsHarmonize();
    if (typeof showDsToast === 'function') showDsToast('✓ Harmonisé');
    renderNowPlayingHome();
  };
  panel.appendChild(harm);

  // DS-EDIT : toucher une case modifie le motif de la mesure affichee
  let sel = 0, rev = 0;
  const pickRow = el('div', 'display:flex;gap:3px;');
  const picks = [0, 1, 2, 3].map((i) => {
    const b = el('button', 'flex:1;height:32px;border:1px solid #3a0d10;color:#fff;font:700 10px monospace;', 'M' + (i + 1));
    b.type = 'button';
    b.onclick = () => { sel = i; rev++; };
    pickRow.appendChild(b);
    return b;
  });
  head.after(pickRow);
  const bankKey = { MELO: 'MEL', '808': '808', KICK: 'BEAT', CLAP: 'BEAT', HAT: 'BEAT' };
  const item = (k, bar) => { const b = st.banks[k]; return b && b.length ? b[bar % b.length] : null; };
  const sc = () => st.key.sc;
  const chordOf = (bar) => getBarHarmony(item('808', bar), bar);
  const bassNotes = (x, bar) => (x.ds ? x.ds.n : x.st.map(() => chordOf(bar).semiShift));
  const hz = (semis) => 440 * Math.pow(2, Math.round(69 + 12 * Math.log2(semi(st.key.root, semis) / 440) - 69) / 12);
  function planned(row, i, bar) {
    if (row === 'CLAP') return i === 8 ? ' ' : null;
    if (row === 'WAVE') return null;
    const x = item(bankKey[row], bar);
    if (!x) return null;
    if (row === 'MELO') return x.deg[i] >= 0 ? name(semi(st.key.root, sc()[x.deg[i] % sc().length])) : null;
    if (row === '808') { const j = x.st.indexOf(i); return j < 0 ? null : name(hz(bassNotes(x, bar)[j])); }
    if (row === 'HAT') return (x.hats || []).includes(i) ? ' ' : null;
    const bass = item('808', bar);
    return (x.kick || (bass ? bass.st : [])).includes(i) ? ' ' : null;
  }
  // copie avant modification : la bibliotheque d origine reste intacte
  function edit(k, bar, change) {
    const bank = st.banks[k].slice();
    while (bank.length < 4) bank.push(bank[bank.length % st.banks[k].length]);
    const i = bar % bank.length;
    bank[i] = Object.assign({}, bank[i]);
    change(bank[i]);
    st.banks[k] = bank;
    rev++;
  }
  function tap(row, i) {
    const bar = sel;
    if (row === 'CLAP' || row === 'WAVE') {
      if (typeof showDsToast === 'function') showDsToast(row === 'CLAP' ? 'Le clap reste sur le 3e temps' : 'Wave : utilise GEN WAVE');
      return;
    }
    if (row === 'MELO') edit('MEL', bar, (x) => {
      const deg = x.deg.slice(), n = sc().length;
      const strong = i === 0 || i === 8;
      const c = chordOf(bar).degIdx;
      const choices = strong ? [c % n, (c + 2) % n, (c + 4) % n] : sc().map((_, d) => d);
      const at = deg[i] < 0 ? -1 : choices.indexOf(deg[i] % n);
      deg[i] = at + 1 < choices.length ? choices[at + 1] : -1;
      x.deg = deg;
    });
    else if (row === '808') {
      const bank808 = item('808', bar), h = chordOf(bar);
      const notes = bassNotes(bank808, bar).slice();
      const map = new Map(bank808.st.map((p, j) => [p, notes[j]]));
      let fifth = sc()[(h.degIdx + 4) % sc().length];
      if (fifth > 6) fifth -= 12;
      if (!map.has(i)) map.set(i, h.semiShift);
      else if (map.get(i) === h.semiShift) map.set(i, fifth);
      else map.delete(i);
      edit('808', bar, (x) => {
        const steps = Array.from(map.keys()).sort((a, b) => a - b);
        x.st = steps;
        x.off = steps.map(() => 0);
        x.sl = -1;
        x.ds = { n: steps.map((p) => map.get(p)), d: steps.map((p, j) => (j + 1 < steps.length ? steps[j + 1] : 16) - p), g: steps.map(() => null) };
      });
    } else if (row === 'HAT') edit('BEAT', bar, (x) => {
      const h = (x.hats || []).slice();
      x.hats = h.includes(i) ? h.filter((p) => p !== i) : h.concat(i);
      x.rolls = (x.rolls || []).filter((p) => x.hats.includes(p));
    });
    else edit('BEAT', bar, (x) => {
      const k = (x.kick || item('808', bar).st).slice();
      x.kick = k.includes(i) ? k.filter((p) => p !== i) : k.concat(i);
    });
  }
  ROWS.forEach(([row]) => cells[row].forEach((c, i) => { c.onclick = () => tap(row, i); }));

  let last = '';
  function frame() {
    requestAnimationFrame(frame);
    const home = document.getElementById('dsNowPlaying');
    if (!home || !home.getClientRects().length) return;
    const monitor = home.querySelector('#dsRtMonitor');
    if (panel.parentNode !== home) {
      if (monitor && monitor.parentNode === home) monitor.after(panel); else home.prepend(panel);
    }
    Array.from(home.children).forEach((c) => {
      if (c !== panel && c.style.display !== 'none' && /EN PAUSE|● LIVE|INTRO:|PIANO|FLUTE/.test(c.textContent) && !c.querySelector('button') && c.id !== 'dsRtMonitor' && !c.querySelector('#rtStepRow')) c.style.display = 'none';
    });
    const an = window._dsAnalyser;
    const playing = /stop/i.test(document.getElementById('play').textContent);
    let ev = null;
    if (playing && an) {
      const now = an.context.currentTime - (an.context.outputLatency || an.context.baseLatency || 0);
      for (const x of window._rtQueue || []) if (x.t <= now) ev = x;
    }
    const key = ev ? ev.secIdx + ':' + ev.bar : '';
    const step = ev ? ev.sIdx : -1;
    const shown = ev ? hits.filter((h) => h.key === key && h.t <= ev.t) : [];
    if (ev) sel = ev.bNum % 4;
    const state = key + '/' + step + '/' + shown.length + '/' + sel + '/' + rev + '/' + st.banks.MEL[0].name + st.banks['808'][0].st.join();
    if (state === last) return;
    last = state;
    title.textContent = ev ? (st.song[ev.secIdx] || {}).name || '' : 'PAUSE';
    pos.textContent = ev ? 'MESURE ' + (ev.bar + 1) + ' · ' + st.bpm + ' BPM' : st.bpm + ' BPM';
    picks.forEach((b, n) => { b.style.background = n === sel ? '#5c0202' : '#12080a'; });
    ROWS.forEach(([row]) => {
      cells[row].forEach((c, i) => {
        const found = shown.filter((h) => h.row === row && h.sIdx === i);
        const plan = planned(row, i, sel);
        c.textContent = found.length ? found[found.length - 1].note : (plan || '');
        c.style.background = found.length ? (i === step ? '#ef4444' : '#8a0303') : (plan !== null ? '#3d0a0d' : (i === step ? '#3f1216' : (i % 4 === 0 ? '#1c0d10' : '#12080a')));
      });
    });
  }
  requestAnimationFrame(frame);
})();

// DS-CARTE : carte principale calee sur le son entendu
(function () {
  const el = (tag, css, txt) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (txt) e.textContent = txt;
    return e;
  };
  const FR = { verse: 'COUPLET', hook: 'REFRAIN', bridge: 'PONT' };
  const card = el('div', 'padding:10px;border:1px solid #3b181f;background:#0a0406;font-family:monospace;margin:4px 0;');
  card.id = 'dsNowSync';
  const line = (css) => { const r = el('div', 'display:flex;justify-content:space-between;' + css); const l = el('span', ''), x = el('span', ''); r.append(l, x); card.appendChild(r); return [l, x]; };
  const [status, section] = line('font-size:10px;font-weight:700;color:#94a3b8;');
  const key = el('div', 'font-size:20px;font-weight:800;color:#fff;');
  card.appendChild(key);
  const [meta, mode] = line('font-size:10px;color:#fca5a5;');
  const grid = el('div', 'display:flex;gap:3px;height:34px;align-items:flex-end;margin-top:6px;');
  const bars = [];
  for (let i = 0; i < 16; i++) bars.push(grid.appendChild(el('span', 'flex:1;height:6px;')));
  card.appendChild(grid);
  const marker = el('button', 'display:none;'); // evite que la carte soit masquee par le tableau
  card.appendChild(marker);

  let last = '';
  function frame() {
    requestAnimationFrame(frame);
    const home = document.getElementById('dsNowPlaying');
    if (!home || !home.getClientRects().length) return;
    const old = Array.from(home.children).find((c) => c !== card && c.id !== 'dsScore' && c.id !== 'dsRtMonitor'
      && /EN LECTURE|EN PAUSE/.test(c.textContent) && /BPM/.test(c.textContent));
    if (old) {
      if (old.style.display !== 'none') old.style.setProperty('display', 'none', 'important');
      if (old.nextSibling !== card) old.after(card);
    } else if (card.parentNode !== home) home.prepend(card);

    const playing = /stop/i.test(document.getElementById('play').textContent);
    const an = window._dsAnalyser;
    let ev = null;
    if (playing && an) {
      const now = an.context.currentTime - (an.context.outputLatency || an.context.baseLatency || 0);
      for (const x of window._rtQueue || []) if (x.t <= now) ev = x;
    }
    const sec = st.song[ev ? ev.secIdx : 0] || {};
    const mel = st.banks.MEL[(ev ? ev.bNum : 0) % st.banks.MEL.length] || {};
    const deg = mel.deg || [];
    const step = ev ? ev.sIdx : -1;
    const inst = (st.melCfg && st.melCfg.inst) || 'FLUTE';
    const state = [playing, ev && ev.bar, step, sec.name, st.key.name, st.bpm, inst, deg.join()].join('|');
    if (state === last) return;
    last = state;
    const name = String(sec.name || '');
    status.textContent = playing ? '● LIVE' : '○ PAUSE';
    status.style.color = playing ? '#ef4444' : '#94a3b8';
    section.textContent = (FR[name.toLowerCase()] || name.toUpperCase()) + ' ' + ((ev ? ev.bar : 0) + 1) + '/' + (sec.bars || 4);
    key.textContent = String(st.key.name || '').split(' ')[0];
    meta.textContent = st.bpm + ' BPM · ' + inst;
    mode.textContent = String(sec.mode || 'Full').toUpperCase();
    bars.forEach((b, i) => {
      const on = deg[i] >= 0;
      b.style.height = (on ? 10 + (deg[i] % 7) * 3.5 : 5) + 'px';
      b.style.background = i === step ? '#ef4444' : (on ? '#8a0303' : '#1c0d10');
    });
  }
  requestAnimationFrame(frame);
})();
