// Page MONTAGE : couper, texte, logo, format. Independante du reste.
(function () {
  const el = (tag, css, text) => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    if (text) e.textContent = text;
    return e;
  };
  const toast = (t) => { if (typeof showDsToast === 'function') showDsToast(t); };
  const css = 'height:44px;border:1px solid #5c0a0a;background:#0f0506;color:#fff;font:700 11px monospace;';
  const btn = (label, fn) => {
    const b = el('button', 'flex:1;min-width:0;' + css, label);
    b.type = 'button';
    b.onclick = fn;
    return b;
  };
  const row = (...kids) => { const r = el('div', 'display:flex;gap:4px;flex:none;'); r.append(...kids); return r; };
  const FORMATS = { '9:16': [720, 1280], '1:1': [720, 720], '16:9': [1280, 720] };
  const o = { fmt: '9:16', text: '', pos: 'BAS', logo: null, start: 0, end: 0, dur: 0, rec: null };

  const page = el('div', 'position:fixed;inset:0;z-index:99990;background:#030102;display:none;flex-direction:column;gap:6px;padding:10px;box-sizing:border-box;overflow:auto;color:#fff;font:11px monospace;');
  const video = document.createElement('video');
  video.playsInline = true;
  const cv = el('canvas', 'max-width:100%;max-height:42vh;align-self:center;border:1px solid #2a1216;flex:none;');
  const g = cv.getContext('2d');

  function picker(accept, fn) {
    const f = document.createElement('input');
    f.type = 'file'; f.accept = accept; f.style.display = 'none';
    f.onchange = () => { if (f.files[0]) fn(f.files[0]); f.value = ''; };
    page.appendChild(f);
    return () => f.click();
  }
  function load(blob) {
    video.pause();
    video.src = URL.createObjectURL(blob);
    video.onloadedmetadata = () => {
      const ready = () => {
        o.dur = video.duration; o.start = 0; o.end = o.dur;
        a.max = b.max = o.dur; a.value = 0; b.value = o.dur;
        video.currentTime = 0.05;
        label();
      };
      if (isFinite(video.duration)) ready();
      else {
        video.ondurationchange = () => { if (isFinite(video.duration)) { video.ondurationchange = null; ready(); } };
        video.currentTime = 1e9;
      }
    };
  }
  const pickVideo = picker('video/*', load);
  const pickLogo = picker('image/*', (f) => { const im = new Image(); im.onload = () => { o.logo = im; }; im.src = URL.createObjectURL(f); });

  const info = el('div', 'text-align:center;color:#dc2626;');
  const label = () => { info.textContent = o.dur ? 'DÉBUT ' + o.start.toFixed(1) + ' s · FIN ' + o.end.toFixed(1) + ' s' : 'Charge une vidéo'; };
  const slider = (fn) => {
    const i = el('input', 'width:100%;accent-color:#8a0303;flex:none;');
    i.type = 'range'; i.min = 0; i.step = 0.1; i.value = 0;
    i.oninput = () => { fn(parseFloat(i.value)); video.pause(); label(); };
    return i;
  };
  const a = slider((v) => { o.start = Math.min(v, o.end - 0.5); video.currentTime = o.start; });
  const b = slider((v) => { o.end = Math.max(v, o.start + 0.5); video.currentTime = o.end; });

  const txt = el('input', css + 'padding:0 10px;width:100%;box-sizing:border-box;flex:none;');
  txt.placeholder = 'Texte sur la vidéo';
  txt.oninput = () => { o.text = txt.value; };

  const fmtRow = row(...Object.keys(FORMATS).map((k) => btn(k, () => { o.fmt = k; paint(); })));
  const posRow = row(...['HAUT', 'CENTRE', 'BAS'].map((k) => btn('TEXTE ' + k, () => { o.pos = k; paint(); })));
  function paint() {
    Array.from(fmtRow.children).forEach((x) => { x.style.background = x.textContent === o.fmt ? '#5c0202' : '#0f0506'; });
    Array.from(posRow.children).forEach((x) => { x.style.background = x.textContent === 'TEXTE ' + o.pos ? '#5c0202' : '#0f0506'; });
  }

  function draw() {
    if (page.style.display === 'none') return;
    requestAnimationFrame(draw);
    const [W, H] = FORMATS[o.fmt];
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    if (video.videoWidth) {
      const k = Math.min(W / video.videoWidth, H / video.videoHeight);
      g.drawImage(video, (W - video.videoWidth * k) / 2, (H - video.videoHeight * k) / 2, video.videoWidth * k, video.videoHeight * k);
    }
    if (o.logo) {
      const w = W * 0.18, h = w * o.logo.height / o.logo.width;
      g.drawImage(o.logo, W - w - 24, 24, w, h);
    }
    if (o.text) {
      g.font = '700 ' + Math.round(W * 0.06) + 'px monospace';
      g.textAlign = 'center';
      g.lineWidth = 6; g.strokeStyle = '#000'; g.fillStyle = '#fff';
      const y = o.pos === 'HAUT' ? H * 0.1 : o.pos === 'CENTRE' ? H / 2 : H * 0.9;
      g.strokeText(o.text, W / 2, y, W - 40);
      g.fillText(o.text, W / 2, y, W - 40);
    }
    if (!video.paused && video.currentTime >= o.end) {
      video.pause();
      if (o.rec) o.rec.stop();
    }
  }

  let audio = null, out = null;
  function wire() {
    if (audio) return;
    audio = new (window.AudioContext || window.webkitAudioContext)();
    out = audio.createMediaStreamDestination();
    const src = audio.createMediaElementSource(video);
    src.connect(out);
    src.connect(audio.destination);
  }
  function preview() {
    if (!o.dur) return;
    if (!video.paused) { video.pause(); return; }
    if (audio) audio.resume();
    video.currentTime = o.start;
    video.play();
  }
  async function exportClip(button) {
    if (o.rec) { o.rec.stop(); return; }
    if (!o.dur || !window.MediaRecorder) { toast('Charge une vidéo'); return; }
    wire();
    await audio.resume();
    video.pause();
    video.currentTime = o.start;
    await new Promise((res) => { video.onseeked = () => { video.onseeked = null; res(); }; });
    const stream = new MediaStream([...cv.captureStream(30).getVideoTracks(), ...out.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3000000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      o.rec = null;
      video.pause();
      button.textContent = 'EXPORTER';
      const mp4 = /mp4/.test(type), name = 'ds-montage-' + Date.now() + (mp4 ? '.mp4' : '.webm');
      const reader = new FileReader();
      reader.onload = () => {
        const ok = window.AndroidExport && window.AndroidExport.saveFile(name, mp4 ? 'video/mp4' : 'video/webm', reader.result.split('base64,')[1]);
        toast(ok ? '✓ Download/' + name : 'Erreur écriture vidéo');
      };
      reader.readAsDataURL(new Blob(chunks, { type }));
    };
    o.rec = rec;
    button.textContent = 'ARRÊTER';
    rec.start(1000);
    video.onended = () => { if (o.rec) o.rec.stop(); };
    video.play();
  }

  const save = btn('EXPORTER', () => exportClip(save));
  save.style.background = '#5c0202';
  page.append(
    row(btn('← STUDIO', () => { video.pause(); if (o.rec) o.rec.stop(); page.style.display = 'none'; }),
      btn('VIDÉO TÉL.', pickVideo),
      btn('DERNIER VISU', () => { if (window._dsLastClip) load(window._dsLastClip); else toast('Exporte d’abord une vidéo dans VIS'); })),
    cv, info, a, b, fmtRow, txt, posRow,
    row(btn('LOGO', pickLogo), btn('SANS LOGO', () => { o.logo = null; })),
    row(btn('▶ / ❚❚', () => { wire(); preview(); }), save));
  document.body.appendChild(page);

  const open = btn('CLIP', () => {
    const play = document.getElementById('play');
    if (/stop/i.test(play.textContent)) play.click();
    page.style.display = 'flex';
    paint(); label(); draw();
  });
  const playBtn = document.getElementById('play');
  open.style.flex = '0 0 64px';
  open.style.alignSelf = 'stretch';
  playBtn.parentNode.insertBefore(open, playBtn);
})();
