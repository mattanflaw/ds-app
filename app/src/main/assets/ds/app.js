const semi = (base, st) => +(base * Math.pow(2, st / 12)).toFixed(2);
const pick = (arr) => arr.at(Math.floor(Math.random() * arr.length));

const KEYS = Array.of(
  { name: 'Bbm', mode: 'Phrygien', notes: 'Bb B Db Eb F Gb Ab', root: 58.27, bpm: 130, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'Gm', mode: 'Harmonique', notes: 'G A Bb C D Eb F#', root: 49.0, bpm: 149, sc: Array.of(0, 2, 3, 5, 7, 8, 11) },
  { name: 'Fm', mode: 'Phrygien', notes: 'F Gb Ab Bb C Db Eb', root: 43.65, bpm: 136, sc: Array.of(0, 1, 3, 5, 7, 8, 10) },
  { name: 'C#m', mode: 'Harmonique', notes: 'C# D# E F# G# A C', root: 69.3, bpm: 126, sc: Array.of(0, 2, 3, 5, 7, 8, 11) }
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
  { name: 'Alley Bell', mode: 'Phrygien', deg: Array.of(0, -1, 1, -1, 0, -1, 4, -1, 0, -1, 1, -1, 2, -1, 1, -1) },
  { name: 'Crypt Loop', mode: 'Phrygien', deg: Array.of(0, -1, -1, 1, 0, -1, 2, -1, 1, -1, 0, -1, 4, -1, -1, -1) },
  { name: 'Iron Tension', mode: 'Harmonique', deg: Array.of(0, -1, 2, -1, 4, -1, 5, -1, 4, -1, 2, -1, 6, -1, 0, -1) },
  { name: 'Night Chime', mode: 'Harmonique', deg: Array.of(0, -1, 4, -1, 1, -1, 4, -1, 0, -1, 2, -1, 1, -1, -1, -1) }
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
  banks: {
    '808': Array.of(P808.at(0), P808.at(1)),
    BEAT: Array.of(PBEAT.at(0)),
    MEL: Array.of(PMEL.at(0)),
    FX: Array.of(PFX.at(0))
  },
  vol: { '808': 0.9, BEAT: 0.85, MEL: 0.72, FX: 0.7 },
  mute: new Set(),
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

const audible = (id) => (st.solo.size > 0 ? st.solo.has(id) : !st.mute.has(id));
const activeItem = (id, bNum) => st.banks[id].at(bNum % st.banks[id].length);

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

function makeHypno808(base) {
  const fallback = Array.of(0, 1, 3, 5, 7, 8, 10);
  const sc = st.key.sc && st.key.sc.length ? st.key.sc : fallback;
  const grooves = Array.of(
    Array.of(0, 6, 12),
    Array.of(0, 3, 10, 14),
    Array.of(0, 7, 10),
    Array.of(0, 6, 11, 15),
    Array.of(0, 4, 10)
  );
  const hits = pick(grooves);
  const tension = sc.length > 5 && Math.random() < 0.5 ? sc.at(5) : (sc.at(1) ?? 1);
  const fifth = sc.at(4) ?? 7;
  const off = hits.map((step, i) => {
    if (i === 0) return 0;
    if (i === hits.length - 1) return Math.random() < 0.65 ? tension : fifth;
    return Math.random() < 0.35 ? fifth : 0;
  });
  return {
    ...(base || {}),
    mood: (base && base.mood) || 'dark',
    st: hits,
    off,
    sl: Math.random() < 0.75 ? hits.at(hits.length - 1) : -1,
  };
}

function makeHypnoMel(base) {
  const fallback = Array.of(0, 1, 3, 5, 7, 8, 10);
  const sc = st.key.sc && st.key.sc.length ? st.key.sc : fallback;
  const loopLen = pick(Array.of(3, 5, 6, 7, 9));
  const pool = Array.of(
    Array.of(0, 1, 4, 5),
    Array.of(0, 2, 4, 6),
    Array.of(0, 1, 3, 5),
    Array.of(2, 3, 5, 6)
  );
  const core = pick(pool).map((d) => d % sc.length);
  const rot = Math.floor(Math.random() * loopLen);
  const octShift = Math.random() < 0.45 ? sc.length : 0;
  const cell = Array.from({ length: loopLen }, (_, i) => {
    const idx = (i + rot) % loopLen;
    if (idx === 0) return core.at(0) + octShift;
    if (Math.random() < 0.52) return -1;
    return pick(core) + (Math.random() < 0.35 ? sc.length : 0);
  });
  const deg = Array.from({ length: 16 }, (_, s) => cell.at(s % loopLen));
  return {
    ...(base || {}),
    mode: st.key.mode,
    deg,
  };
}

function rndTrack(id) {
  if (st.lock.has(id)) return;
  const count = Math.min(4, Math.max(1, st.banks[id].length));
  if (id === 'MEL') {
    const match = PMEL.filter((m) => m.mode === st.key.mode);
    const base = buildBank(match.length ? match : PMEL, count);
    st.banks.MEL = base.map((m) => makeHypnoMel(m));
    return;
  }
  if (id === '808') {
    const base = buildBank(LIB_MAP['808'], count);
    st.banks['808'] = base.map((b) => makeHypno808(b));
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
  if (!st.lock.has('KEY')) {
    st.key = pick(KEYS);
    st.bpm = st.key.bpm;
  }
  rndTrack('808');
  if (!st.lock.has('BEAT')) {
    const mood = st.banks['808'].at(0).mood;
    const pool = PBEAT.filter((b) => b.mood === mood);
    const count = Math.min(4, Math.max(1, st.banks.BEAT.length));
    st.banks.BEAT = buildBank(pool.length ? pool : PBEAT, count);
  }
  rndTrack('MEL');
  rndTrack('FX');
  const hb = pick(Array.of(4, 8));
  st.song.forEach((s) => {
    s.bars = s.name.includes('Hook') || s.name.includes('Drop') ? hb : s.name === 'Verse' ? 8 : pick(Array.of(2, 4));
  });
  render();
}
function schedule(sIdx, t, bNum) {
  const sec = st.song.at(secIdx);
  const cur8 = activeItem('808', bNum);
  const curB = activeItem('BEAT', bNum);
  const curM = activeItem('MEL', bNum);
  const curF = activeItem('FX', bNum);
  const fxOn = audible('FX');
  if (eng) eng.revGain.gain.setValueAtTime(fxOn ? curF.rev * st.vol.FX : 0.04, t);
  const dark = sec.mode === 'LPF' && fxOn;
  const half = sec.mode === 'Half' && fxOn;
  const full = sec.mode === 'Full';
  const light = sec.mode === 'Light';

  if (audible('808') && (full || light)) {
    const pos = cur8.st.indexOf(sIdx);
    if (pos !== -1) {
      const turn = bNum % 4 === 3 && pos === cur8.st.length - 1;
      const degOff = turn ? (st.key.sc.at(1) ?? 1) : cur8.off.at(pos);
      const f = semi(st.key.root, degOff);
      const sl = (sIdx === cur8.sl || turn) ? semi(f, turn ? 2 : 1) : 0;
      eng.bass(t, f, sl, 0.58, fxOn ? curF.drive : 0.25, st.vol['808']);
      if (sIdx === 0 || full) eng.kick(t, st.vol.BEAT);
    }
  }
  if (audible('BEAT') && (full || light)) {
    if (sIdx === 8) eng.clap(t, st.vol.BEAT);
    const hats = light ? PBEAT.at(0).hats : curB.hats;
    if (hats.includes(sIdx)) eng.hat(t, st.vol.BEAT);
    if (full && curB.rolls.includes(sIdx)) {
      const sub = (60 / st.bpm / 4) / 3;
      eng.hat(t + sub, st.vol.BEAT * 0.72);
      eng.hat(t + sub * 2, st.vol.BEAT * 0.58);
    }
  }
  if (sIdx === 0 && audible('WAVE') && eng && eng.pad) {
    const barDur = (60 / st.bpm) * 4;
    eng.pad(t, st.key.root * 2, barDur * 0.98, st.vol.WAVE, bNum);
  }
  if (fxOn && eng && eng.fxHit && sIdx === 12 && bNum % 4 === 3) {
    eng.fxHit(t, st.vol.FX);
  }
  if (audible('MEL') && (!half || sIdx % 2 === 0)) {
    const d = curM.deg.at(half ? sIdx / 2 : sIdx);
    if (d >= 0) {
      const f = semi(st.key.root * (half ? 2 : 4), st.key.sc.at(d % st.key.sc.length));
      const inst = st.melInst || 'MIX';
      const playVoice = (freq, gainMul) => {
        if (inst === 'CLOCHE' && eng.glass) eng.glass(t, freq * 2, dark, st.vol.MEL * gainMul);
        else if (inst === 'PIANO') eng.bell(t, freq, dark, st.vol.MEL * gainMul);
        else if ((sIdx === 6 || sIdx === 14) && bNum % 2 === 1 && eng.glass) eng.glass(t, freq * 2, dark, st.vol.MEL * 0.85 * gainMul);
        else eng.bell(t, freq, dark, st.vol.MEL * gainMul);
      };
      playVoice(f, 1.0);
      if (st.melChord) {
        const sc = st.key.sc;
        const f3 = semi(st.key.root * 4, sc.at((d + 2) % sc.length));
        const f5 = semi(st.key.root * 4, sc.at((d + 4) % sc.length));
        playVoice(f3, 0.42);
        playVoice(f5, 0.36);
      }
    if (sIdx === 0 && eng.pad) {
      const barDur = (60 / st.bpm) * 4;
      eng.pad(t, st.key.root * 2, barDur * 0.96, st.vol.MEL);
    }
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
    { id: 'BEAT', c: '#3b82f6' },
    { id: 'MEL', c: '#8b5cf6' },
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
    nm.onclick = () => openLib(d.id);
    const pt = document.createElement('span');
    pt.className = 'cpat'; pt.textContent = bank.length + '/4 · ' + bank.at(0).name;
    pt.onclick = () => openLib(d.id);
    const rn = document.createElement('button');
    rn.type = 'button'; rn.className = 'mini'; rn.textContent = '🎲';
    rn.onclick = () => { rndTrack(d.id); render(); };
    const lk = document.createElement('button');
    lk.type = 'button'; lk.className = 'mini lk' + (st.lock.has(d.id) ? ' on' : '');
    lk.textContent = st.lock.has(d.id) ? '🔒' : '🔓';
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
      const insts = Array.of('PIANO', 'CLOCHE', 'MIX');
      const curInst = st.melInst || 'MIX';
      const instBtn = document.createElement('button');
      instBtn.type = 'button';
      instBtn.className = 'mini';
      instBtn.textContent = 'INST: ' + curInst;
      instBtn.onclick = () => {
        const next = insts.at((insts.indexOf(curInst) + 1) % insts.length);
        st.melInst = next;
        render();
      };
      const chBtn = document.createElement('button');
      chBtn.type = 'button';
      chBtn.className = 'mini' + (st.melChord ? ' on' : '');
      chBtn.textContent = 'ACCORD: ' + (st.melChord ? 'ON' : 'OFF');
      chBtn.onclick = () => {
        st.melChord = !st.melChord;
        render();
      };
      row.append(instBtn, chBtn);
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
    const tabs = document.createElement('div');
    tabs.className = 'dtabs';
    Array.of('808', 'BEAT', 'MEL', 'FX').forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = t + ' ' + st.banks[t].length + '/4';
      b.className = st.libTab === t ? 'on' : '';
      b.onclick = () => { st.libTab = t; render(); };
      tabs.appendChild(b);
    });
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
  let extra = document.getElementById('dsExtraBar');
  if (!extra) {
    extra = document.createElement('div');
    extra.id = 'dsExtraBar';
    extra.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;align-items:center;';
    sb.parentElement.insertBefore(extra, sb);
  }
  extra.innerHTML = '';
  const mkBtn = (txt, active, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini' + (active ? ' on' : '');
    b.textContent = txt;
    b.onclick = fn;
    return b;
  };
  const lblMel = document.createElement('span');
  lblMel.textContent = 'MELODIE:';
  lblMel.style.cssText = 'font-size:11px;opacity:0.75;';
  extra.append(
    lblMel,
    mkBtn('MEL ' + (st.vol.MEL > 0 ? 'ON' : 'OFF'), st.vol.MEL > 0, () => {
      st.vol.MEL = st.vol.MEL > 0 ? 0 : 0.78;
      render();
    })
  );
  const lblWave = document.createElement('span');
  lblWave.textContent = 'WAVE:';
  lblWave.style.cssText = 'font-size:11px;opacity:0.75;margin-left:6px;';
  extra.append(
    lblWave,
    mkBtn('PAD ' + (st.vol.PAD > 0 ? 'ON' : 'OFF'), st.vol.PAD > 0, () => {
      st.vol.PAD = st.vol.PAD > 0 ? 0 : 0.72;
      render();
    }),
    mkBtn('EXPORT AUDIO', false, async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = 'RENDER...';
      try {
        if (window.dsExportAudio) {
          await window.dsExportAudio(8);
          btn.textContent = 'SAVED';
        } else {
          btn.textContent = 'NO EXP';
        }
      } catch (e) {
        btn.textContent = 'ERR';
      } finally {
        btn.disabled = false;
        setTimeout(() => { btn.textContent = 'EXPORT AUDIO'; }, 1600);
      }
    })
  );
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
  st.keyOpen = !st.keyOpen;
  if (st.keyOpen) { st.libOpen = false; st.songOpen = false; }
  render();
};
document.getElementById('libBtn').onclick = () => {
  st.libOpen = !st.libOpen;
  if (st.libOpen) { st.songOpen = false; st.keyOpen = false; }
  render();
};
document.getElementById('songBtn').onclick = () => {
  st.songOpen = !st.songOpen;
  if (st.songOpen) { st.libOpen = false; st.keyOpen = false; }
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
    secIdx = 0; bar = 0; totalBars = 0; step = 0; nextT = ctx.currentTime + 0.05;
    pump();
    timer = setInterval(pump, 25);
  } else {
    clearInterval(timer);
    Array.from(ledsEl.children).forEach((el) => el.classList.remove('on'));
  }
};

render();
st.banks['808'] = st.banks['808'].map((b) => makeHypno808(b));
st.banks.MEL = st.banks.MEL.map((m) => makeHypnoMel(m));


if (st.melInst === undefined) st.melInst = 'MIX';
if (st.melChord === undefined) st.melChord = false;
if (st.vol && st.vol.WAVE === undefined) st.vol.WAVE = 0.72;
if (typeof LIB_MAP !== 'undefined' && !LIB_MAP.WAVE) {
  const PWAVE = Array.of(
    { name: 'Nuit I-bVI', mode: st.key.mode },
    { name: 'Velours Mineur', mode: st.key.mode }
  );
  LIB_MAP.WAVE = PWAVE;
  if (st.banks && !st.banks.WAVE) st.banks.WAVE = Array.of(PWAVE.at(0));
}

if (typeof LIB_MAP !== 'undefined' && !LIB_MAP.PAD) {
  const PPAD = Array.of(
    { name: 'Nuit I-bVI', mode: st.key.mode },
    { name: 'Velours Mineur', mode: st.key.mode }
  );
  LIB_MAP.PAD = PPAD;
  if (st.banks && !st.banks.PAD) st.banks.PAD = Array.of(PPAD.at(0));
}
(function ensurePadBtn() {
  if (typeof document === 'undefined' || document.getElementById('padTrackBtn')) return;
  const host = Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim().startsWith('MEL'));
  if (!host || !host.parentElement) return;
  const btn = document.createElement('button');
  btn.id = 'padTrackBtn';
  btn.type = 'button';
  btn.className = host.className;
  btn.textContent = 'PAD ON';
  btn.onclick = () => {
    st.vol.PAD = st.vol.PAD > 0 ? 0 : 0.72;
    btn.textContent = st.vol.PAD > 0 ? 'PAD ON' : 'PAD OFF';
  };
  host.parentElement.appendChild(btn);
})();

(function installExportBtn() {
  if (typeof document === 'undefined' || document.getElementById('exportMp3Btn')) return;

  function encodeWav16(audioBuf) {
    const numCh = Math.min(2, audioBuf.numberOfChannels);
    const sr = audioBuf.sampleRate;
    const len = audioBuf.length;
    const dataBytes = len * numCh * 2;
    const buf = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buf);
    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numCh, true);
    view.setUint32(24, sr, true);
    view.setUint32(28, sr * numCh * 2, true);
    view.setUint16(32, numCh * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    const chans = Array.from({ length: numCh }, (_, c) => audioBuf.getChannelData(c));
    let ptr = 44;
    for (let i = 0; i < len; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-1, Math.min(1, chans[c][i]));
        view.setInt16(ptr, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        ptr += 2;
      }
    }
    return new Blob(Array.of(buf), { type: 'audio/wav' });
  }

  function encodeMp3IfAvailable(audioBuf) {
    if (!window.lamejs || !window.lamejs.Mp3Encoder) return null;
    const sr = audioBuf.sampleRate;
    const numCh = Math.min(2, audioBuf.numberOfChannels);
    const enc = new window.lamejs.Mp3Encoder(numCh, sr, 192);
    const toI16 = (f32) => {
      const out = new Int16Array(f32.length);
      for (let i = 0; i < f32.length; i++) {
        const s = Math.max(-1, Math.min(1, f32[i]));
        out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
      }
      return out;
    };
    const left = toI16(audioBuf.getChannelData(0));
    const right = numCh > 1 ? toI16(audioBuf.getChannelData(1)) : left;
    const chunks = [];
    const block = 1152;
    for (let i = 0; i < left.length; i += block) {
      const l = left.subarray(i, i + block);
      const r = right.subarray(i, i + block);
      const mp3 = numCh > 1 ? enc.encodeBuffer(l, r) : enc.encodeBuffer(l);
      if (mp3.length > 0) chunks.push(new Int8Array(mp3));
    }
    const end = enc.flush();
    if (end.length > 0) chunks.push(new Int8Array(end));
    return new Blob(chunks, { type: 'audio/mpeg' });
  }

  window.dsExportAudio = async function renderAndDownload(bars = 8) {
    const sr = 44100;
    const stepDur = 60 / st.bpm / 4;
    const totalSteps = bars * 16;
    const totalSec = totalSteps * stepDur + 1.2;
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new Offline(2, Math.ceil(sr * totalSec), sr);
    const offEng = window.DSEngine.create(off);
    const fxOn = audible('FX');

    for (let step = 0; step < totalSteps; step++) {
      const bNum = Math.floor(step / 16);
      const sIdx = step % 16;
      const t = step * stepDur;
      const cur8 = activeItem('808', bNum);
      const curB = activeItem('BEAT', bNum);
      const curM = activeItem('MEL', bNum);
      const curF = activeItem('FX', bNum);

      offEng.revGain.gain.setValueAtTime(fxOn ? curF.rev * st.vol.FX : 0.04, t);

      if (sIdx === 0 && audible('PAD') && offEng.pad) {
        offEng.pad(t, st.key.root * 2, stepDur * 15.6, st.vol.PAD, bNum);
      }
      if (fxOn && offEng.fxHit && sIdx === 12 && bNum % 4 === 3) {
        offEng.fxHit(t, st.vol.FX);
      }
      if (audible('808')) {
        const pos = cur8.st.indexOf(sIdx);
        if (pos !== -1) {
          const turn = bNum % 4 === 3 && pos === cur8.st.length - 1;
          const degOff = turn ? (st.key.sc.at(1) ?? 1) : cur8.off.at(pos);
          const f = semi(st.key.root, degOff);
          const sl = (sIdx === cur8.sl || turn) ? semi(f, turn ? 2 : 1) : 0;
          offEng.bass(t, f, sl, 0.58, fxOn ? curF.drive : 0.25, st.vol['808']);
          offEng.kick(t, st.vol.BEAT);
        }
      }
      if (audible('BEAT')) {
        if (sIdx === 8) offEng.clap(t, st.vol.BEAT);
        if (curB.hats.includes(sIdx)) offEng.hat(t, st.vol.BEAT);
        if (curB.rolls.includes(sIdx)) {
          const sub = stepDur / 3;
          offEng.hat(t + sub, st.vol.BEAT * 0.72);
          offEng.hat(t + sub * 2, st.vol.BEAT * 0.58);
        }
      }
      if (audible('MEL')) {
        const d = curM.deg.at(sIdx);
        if (d >= 0) {
          const f = semi(st.key.root * 4, st.key.sc.at(d % st.key.sc.length));
          if ((sIdx === 6 || sIdx === 14) && bNum % 2 === 1 && offEng.glass) {
            offEng.glass(t, f * 2, false, st.vol.MEL * 0.85);
          } else {
            offEng.bell(t, f, false, st.vol.MEL);
          }
        }
      }
    }

    const rendered = await off.startRendering();
    const mp3Blob = encodeMp3IfAvailable(rendered);
    const blob = mp3Blob || encodeWav16(rendered);
    const ext = mp3Blob ? 'mp3' : 'wav';
    const fileName = 'ds-' + st.bpm + 'bpm.' + ext;

    if (window.AndroidExport && window.AndroidExport.saveFile) {
      const ab = await blob.arrayBuffer();
      const u8 = new Uint8Array(ab);
      let bin = '';
      for (let i = 0; i < u8.length; i += 8192) {
        bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
      }
      window.AndroidExport.saveFile(fileName, blob.type || 'audio/wav', btoa(bin));
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  }

  const host = document.getElementById('padTrackBtn')
    || Array.from(document.querySelectorAll('button')).find((b) => b.textContent.trim().startsWith('MEL'));
  if (!host || !host.parentElement) return;

  const btn = document.createElement('button');
  btn.id = 'exportMp3Btn';
  btn.type = 'button';
  btn.className = host.className;
  btn.textContent = 'EXPORT MP3';
  btn.onclick = async () => {
    btn.disabled = true;
    btn.textContent = 'RENDER...';
    try {
      await renderAndDownload(8);
      btn.textContent = 'EXPORT OK';
    } catch (e) {
      btn.textContent = 'ERR EXPORT';
    } finally {
      btn.disabled = false;
      setTimeout(() => { btn.textContent = 'EXPORT MP3'; }, 1800);
    }
  };
  host.parentElement.appendChild(btn);
})();
