const semi = (base, st) => +(base * Math.pow(2, st / 12)).toFixed(2);
const pick = (arr) => arr.at(Math.floor(Math.random() * arr.length));

const KEYS = Array.of(
  { name: 'Bbm', root: 58.27, bpm: 130, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'Gm', root: 49.0, bpm: 149, sc: Array.of(0, 2, 3, 5, 7, 8, 11) },
  { name: 'Fm', root: 43.65, bpm: 136, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'C#m', root: 69.3, bpm: 126, sc: Array.of(0, 2, 3, 5, 7, 8, 11) }
);
const P808 = Array.of(
  { name: 'Glock Long', mood: 's', st: Array.of(0, 10), off: Array.of(0, 1), sl: 10 },
  { name: 'Memphis Sub', mood: 's', st: Array.of(0, 7, 10), off: Array.of(0, 0, 3), sl: 10 },
  { name: 'Cash Punch', mood: 'd', st: Array.of(0, 6, 10, 13), off: Array.of(0, 0, 1, 0), sl: 13 },
  { name: 'Creep Walk', mood: 'd', st: Array.of(0, 3, 8, 11), off: Array.of(0, 1, 0, 7), sl: 11 },
  { name: 'Shadow Drop', mood: 's', st: Array.of(0, 12), off: Array.of(0, 3), sl: 12 },
  { name: 'Alley Bounce', mood: 'd', st: Array.of(0, 4, 7, 10, 14), off: Array.of(0, 0, 1, 3, 1), sl: 14 }
);
const PBEAT = Array.of(
  { name: 'Cold Space', mood: 's', hats: Array.of(0, 2, 4, 6, 8, 10, 12, 14), rolls: Array.of(15) },
  { name: 'Late Roll', mood: 's', hats: Array.of(0, 2, 4, 6, 8, 10, 12, 14, 15), rolls: Array.of(14) },
  { name: 'Triplet Hat', mood: 'd', hats: Array.of(0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15), rolls: Array.of(3, 11, 15) },
  { name: 'Hard Memphis', mood: 'd', hats: Array.of(0, 1, 2, 4, 6, 7, 8, 10, 12, 14, 15), rolls: Array.of(7, 15) }
);
const PMEL = Array.of(
  { name: 'Alley Bell', deg: Array.of(0, -1, 1, -1, 0, -1, 4, -1, 0, -1, 1, -1, 2, -1, 1, -1) },
  { name: 'Crypt Loop', deg: Array.of(0, -1, -1, 1, 0, -1, 2, -1, 1, -1, 0, -1, 4, -1, -1, -1) },
  { name: 'Iron Tension', deg: Array.of(0, -1, 2, -1, 4, -1, 5, -1, 4, -1, 2, -1, 6, -1, 0, -1) },
  { name: 'Night Chime', deg: Array.of(0, -1, 4, -1, 1, -1, 4, -1, 0, -1, 2, -1, 1, -1, -1, -1) }
);
const PFX = Array.of(
  { name: 'Ice Vault', drive: 0.35, rev: 0.28 },
  { name: 'Dirty Tape', drive: 0.65, rev: 0.22 },
  { name: 'Raw Sub', drive: 0.85, rev: 0.14 },
  { name: 'Hollow Room', drive: 0.45, rev: 0.42 }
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
const LIB_MAP = { '808': P808, BEAT: PBEAT, MEL: PMEL, FX: PFX };
const cloneSong = (idx) => STRUCTURES.at(idx).blocks.map((b) => ({ ...b }));

const st = {
  key: KEYS.at(0),
  bpm: 130,
  p808: P808.at(0),
  pBeat: PBEAT.at(0),
  pMel: PMEL.at(0),
  pFx: PFX.at(0),
  vol: { '808': 0.9, BEAT: 0.85, MEL: 0.72, FX: 0.7 },
  mute: new Set(),
  solo: new Set(),
  lock: new Set(),
  strIdx: 0,
  song: cloneSong(0),
  libOpen: false,
  libTab: '808',
  songOpen: false
};
let ctx = null, eng = null, timer = null, playing = false;
let nextT = 0, step = 0, bar = 0, secIdx = 0;

const ledsEl = document.getElementById('leds');
for (let i = 0; i < 16; i++) {
  const d = document.createElement('div');
  d.className = 'led' + (i % 4 === 0 ? ' b' : '');
  ledsEl.appendChild(d);
}

const audible = (id) => (st.solo.size > 0 ? st.solo.has(id) : !st.mute.has(id));
const getCur = (id) => (id === '808' ? st.p808 : id === 'BEAT' ? st.pBeat : id === 'MEL' ? st.pMel : st.pFx);
const setCur = (id, v) => {
  if (id === '808') st.p808 = v;
  if (id === 'BEAT') st.pBeat = v;
  if (id === 'MEL') st.pMel = v;
  if (id === 'FX') st.pFx = v;
};

function openLib(tab) {
  st.libTab = tab;
  st.libOpen = true;
  st.songOpen = false;
  render();
}

function rndTrack(id) {
  if (st.lock.has(id)) return;
  setCur(id, pick(LIB_MAP[id]));
}

function genAll() {
  if (!st.lock.has('KEY')) {
    st.key = pick(KEYS);
    st.bpm = st.key.bpm;
  }
  rndTrack('808');
  if (!st.lock.has('BEAT')) {
    st.pBeat = pick(PBEAT.filter((b) => b.mood === st.p808.mood));
  }
  rndTrack('MEL');
  rndTrack('FX');
  const hb = pick(Array.of(4, 8));
  st.song.forEach((s) => { s.bars = s.name.includes('Hook') || s.name.includes('Drop') ? hb : s.name === 'Verse' ? 8 : pick(Array.of(2, 4)); });
  render();
}

function schedule(sIdx, t) {
  const sec = st.song.at(secIdx);
  const fxOn = audible('FX');
  if (eng) eng.revGain.gain.setValueAtTime(fxOn ? st.pFx.rev * st.vol.FX : 0.04, t);
  const dark = sec.mode === 'LPF' && fxOn;
  const half = sec.mode === 'Half' && fxOn;
  const full = sec.mode === 'Full';
  const light = sec.mode === 'Light';

  if (audible('808') && (full || light)) {
    const pos = st.p808.st.indexOf(sIdx);
    if (pos !== -1) {
      const f = semi(st.key.root, st.p808.off.at(pos));
      const sl = sIdx === st.p808.sl ? semi(f, 3) : 0;
      eng.bass(t, f, sl, 0.58, fxOn ? st.pFx.drive : 0.25, st.vol['808']);
      if (sIdx === 0 || full) eng.kick(t, st.vol.BEAT);
    }
  }
  if (audible('BEAT') && (full || light)) {
    if (sIdx === 8) eng.clap(t, st.vol.BEAT);
    const hats = light ? PBEAT.at(0).hats : st.pBeat.hats;
    if (hats.includes(sIdx)) eng.hat(t, st.vol.BEAT);
    if (full && st.pBeat.rolls.includes(sIdx)) {
      const sub = (60 / st.bpm / 4) / 3;
      eng.hat(t + sub, st.vol.BEAT * 0.72);
      eng.hat(t + sub * 2, st.vol.BEAT * 0.58);
    }
  }
  if (audible('MEL') && (!half || sIdx % 2 === 0)) {
    const d = st.pMel.deg.at(half ? sIdx / 2 : sIdx);
    if (d >= 0) {
      const f = semi(st.key.root * (half ? 2 : 4), st.key.sc.at(d % st.key.sc.length));
      eng.bell(t, f, dark, st.vol.MEL);
    }
  }

  const delay = Math.max(0, (t - ctx.currentTime) * 1000);
  const tag = sec.name.toUpperCase();
  setTimeout(() => {
    Array.from(ledsEl.children).forEach((el, i) => el.classList.toggle('on', i === sIdx));
    document.getElementById('secTag').textContent = tag;
  }, delay);
}

function pump() {
  while (nextT < ctx.currentTime + 0.14) {
    schedule(step, nextT);
    nextT += 60 / st.bpm / 4;
    step = (step + 1) % 16;
    if (step === 0 && ++bar >= st.song.at(secIdx).bars) {
      bar = 0;
      secIdx = (secIdx + 1) % st.song.length;
    }
  }
}

function render() {
  document.getElementById('bpmBtn').textContent = st.bpm + ' BPM';
  document.getElementById('keyBtn').textContent = st.key.name;
  document.getElementById('libBtn').classList.toggle('on', st.libOpen);
  document.getElementById('songBtn').classList.toggle('on', st.songOpen);

  const box = document.getElementById('cards');
  box.innerHTML = '';
  Array.of(
    { id: '808', c: '#ef4444', pat: st.p808.name },
    { id: 'BEAT', c: '#3b82f6', pat: st.pBeat.name },
    { id: 'MEL', c: '#8b5cf6', pat: st.pMel.name },
    { id: 'FX', c: '#e2e8f0', pat: st.pFx.name }
  ).forEach((d) => {
    const card = document.createElement('div');
    card.className = 'card' + (audible(d.id) ? '' : ' off');
    card.style.setProperty('--c', d.c);
    const hd = document.createElement('div');
    hd.className = 'chd';
    const nm = document.createElement('span');
    nm.className = 'cname'; nm.textContent = d.id;
    nm.onclick = () => openLib(d.id);
    const pt = document.createElement('span');
    pt.className = 'cpat'; pt.textContent = d.pat;
    pt.onclick = () => openLib(d.id);
    const rn = document.createElement('button');
    rn.type = 'button'; rn.className = 'mini'; rn.textContent = '🎲';
    rn.onclick = () => { rndTrack(d.id); render(); };
    const lk = document.createElement('button');
    lk.type = 'button'; lk.className = 'mini lk' + (st.lock.has(d.id) ? ' on' : '');
    lk.textContent = st.lock.has(d.id) ? '🔒' : '🔓';
    lk.onclick = () => { if (st.lock.has(d.id)) st.lock.delete(d.id); else st.lock.add(d.id); render(); };
    const m = document.createElement('button');
    m.type = 'button'; m.className = 'mini m' + (st.mute.has(d.id) ? ' on' : '');
    m.textContent = 'M';
    m.onclick = () => { if (st.mute.has(d.id)) st.mute.delete(d.id); else st.mute.add(d.id); render(); };
    const s = document.createElement('button');
    s.type = 'button'; s.className = 'mini s' + (st.solo.has(d.id) ? ' on' : '');
    s.textContent = 'S';
    s.onclick = () => { if (st.solo.has(d.id)) st.solo.delete(d.id); else st.solo.add(d.id); render(); };
    hd.append(nm, pt, rn, lk, m, s);
    const sl = document.createElement('input');
    sl.type = 'range'; sl.className = 'slider'; sl.min = 0; sl.max = 100;
    sl.value = Math.round(st.vol[d.id] * 100);
    sl.oninput = () => { st.vol[d.id] = Number(sl.value) / 100; };
    card.append(hd, sl);
    box.appendChild(card);
  });

  const lb = document.getElementById('libBox');
  lb.classList.toggle('open', st.libOpen);
  lb.innerHTML = '';
  if (st.libOpen) {
    const tabs = document.createElement('div');
    tabs.className = 'dtabs';
    Array.of('808', 'BEAT', 'MEL', 'FX').forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = t;
      b.className = st.libTab === t ? 'on' : '';
      b.onclick = () => { st.libTab = t; render(); };
      tabs.appendChild(b);
    });
    const list = document.createElement('div');
    list.className = 'vlist';
    const cur = getCur(st.libTab);
    LIB_MAP[st.libTab].forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = item.name;
      b.className = cur === item ? 'on' : '';
      b.onclick = () => { setCur(st.libTab, item); render(); };
      list.appendChild(b);
    });
    lb.append(tabs, list);
  }

  const sb = document.getElementById('songBox');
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
      secIdx = 0; bar = 0;
      render();
    };
    sh.append(title, sw);
    sb.appendChild(sh);
    st.song.forEach((sec, i) => {
      const r = document.createElement('div');
      r.className = 'srow' + (playing && i === secIdx ? ' pl' : '');
      const sp = document.createElement('span');
      sp.textContent = sec.name;
      r.appendChild(sp);
      BARS.forEach((n) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'mini'; b.textContent = n;
        b.style.borderColor = sec.bars === n ? '#3b82f6' : '';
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
  st.key = KEYS.at((KEYS.indexOf(st.key) + 1) % KEYS.length);
  render();
};
document.getElementById('libBtn').onclick = () => {
  st.libOpen = !st.libOpen;
  if (st.libOpen) st.songOpen = false;
  render();
};
document.getElementById('songBtn').onclick = () => {
  st.songOpen = !st.songOpen;
  if (st.songOpen) st.libOpen = false;
  render();
};
document.getElementById('gen').onclick = genAll;
document.getElementById('play').onclick = (e) => {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
  if (ctx.state === 'suspended') ctx.resume();
  if (!eng) eng = window.DSEngine.create(ctx);
  playing = !playing;
  e.target.textContent = playing ? 'STOP' : 'PLAY';
  e.target.classList.toggle('on', playing);
  if (playing) {
    secIdx = 0; bar = 0; step = 0; nextT = ctx.currentTime + 0.05;
    pump();
    timer = setInterval(pump, 25);
  } else {
    clearInterval(timer);
    Array.from(ledsEl.children).forEach((el) => el.classList.remove('on'));
  }
};

render();
