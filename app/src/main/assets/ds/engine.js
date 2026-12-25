window.DSEngine = (function () {
  function create(ctx) {
    const sr = ctx.sampleRate;
    const master = ctx.createGain();
    master.gain.value = 0.62;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 3.5;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2.5;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.1;

    const bassBus = ctx.createBiquadFilter();
    bassBus.type = 'lowpass';
    bassBus.frequency.value = 225;
    bassBus.connect(master);

    const revLen = Math.floor(sr * 1.8);
    const revBuf = ctx.createBuffer(2, revLen, sr);
    for (let c = 0; c < 2; c++) {
      const ch = revBuf.getChannelData(c);
      for (let i = 0; i < revLen; i++) {
        const env = Math.min(1, i / (sr * 0.015)) * Math.pow(1 - i / revLen, 2.7);
        ch.set(Float32Array.of((Math.random() * 2 - 1) * env), i);
      }
    }
    const rev = ctx.createConvolver();
    rev.buffer = revBuf;
    const revGain = ctx.createGain();
    revGain.gain.value = 0.2;

    master.connect(comp).connect(lim).connect(ctx.destination);
    revGain.connect(rev).connect(comp);

    function makeBuf(sec, fn) {
      const len = Math.floor(sr * sec);
      const b = ctx.createBuffer(1, len, sr);
      const d = b.getChannelData(0);
      const fade = Math.max(1, Math.floor(sr * 0.01));
      for (let i = 0; i < len; i++) {
        const tail = i > len - fade ? (len - i) / fade : 1;
        d.set(Float32Array.of(fn(i / sr) * tail), i);
      }
      return b;
    }

    let kickPh = 0;
    const kickBuf = makeBuf(0.24, (t) => {
      const f = 45 + 105 * Math.exp(-t * 32);
      kickPh += (2 * Math.PI * f) / sr;
      const att = Math.min(1, t / 0.004);
      return Math.tanh(1.15 * Math.sin(kickPh)) * att * Math.exp(-t * 13);
    });

    const clapBuf = makeBuf(0.16, (t) => {
      const burst = (t < 0.012 || (t > 0.018 && t < 0.03)) ? 1 : Math.exp(-(t - 0.03) * 28);
      return (Math.random() * 2 - 1) * burst * 0.65;
    });

    const hatBuf = makeBuf(0.045, (t) => {
      const metal = Math.sin(2 * Math.PI * 6400 * t) + Math.sin(2 * Math.PI * 8900 * t);
      return ((Math.random() * 2 - 1) * 0.72 + metal * 0.1) * Math.exp(-t * 68);
    });

    const cache808 = new Map();
    let last808 = null;

    function get808Buf(freq, slideFreq, dur, drive) {
      const key = freq.toFixed(2) + ':' + (slideFreq ? slideFreq.toFixed(2) : 0) + ':' + dur + ':' + drive.toFixed(2);
      const hit = cache808.get(key);
      if (hit) return hit;
      let ph = 0;
      const b = makeBuf(dur, (sec) => {
        const punch = 1 + 0.48 * Math.exp(-sec * 38);
        const glide = slideFreq ? Math.min(1, Math.max(0, (sec - dur * 0.36) / 0.12)) : 0;
        const smooth = glide * glide * (3 - 2 * glide);
        const curFreq = (slideFreq ? freq + (slideFreq - freq) * smooth : freq) * punch;
        ph += (2 * Math.PI * curFreq) / sr;
        const body = Math.sin(ph) + 0.06 * Math.sin(ph * 2);
        const k = 1 + Math.min(0.65, drive * 0.45);
        const env = Math.min(1, sec / 0.012) * Math.exp(-sec * (2.3 / dur));
        return (Math.tanh(k * body) / Math.tanh(k)) * env;
      });
      if (cache808.size > 32) cache808.clear();
      cache808.set(key, b);
      return b;
    }

    function playSample(buf, t, gain, dest) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      s.connect(g).connect(dest || master);
      s.onended = () => { s.disconnect(); g.disconnect(); };
      s.start(t);
    }

    function play808(t, freq, slideFreq, dur, drive, vol) {
      if (last808) {
        try {
          last808.g.gain.cancelScheduledValues(t);
          last808.g.gain.setTargetAtTime(0.0001, t, 0.008);
          last808.s.stop(t + 0.03);
        } catch (e) {}
      }
      const s = ctx.createBufferSource();
      s.buffer = get808Buf(freq, slideFreq, dur, drive);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.56 * vol, t);
      s.connect(g).connect(bassBus);
      s.onended = () => { s.disconnect(); g.disconnect(); };
      s.start(t);
      last808 = { s, g };
    }

    function playBell(t, freq, dark, vol) {
      const c = ctx.createOscillator();
      const m = ctx.createOscillator();
      const mg = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      c.type = 'sine';
      m.type = 'triangle';
      c.frequency.setValueAtTime(freq, t);
      m.frequency.setValueAtTime(freq * 2.0, t);
      mg.gain.setValueAtTime(freq * (dark ? 0.28 : 0.7), t);
      mg.gain.exponentialRampToValueAtTime(1, t + 0.34);
      lp.type = 'lowpass';
      lp.frequency.value = dark ? 680 : 2200;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17 * vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      m.connect(mg).connect(c.frequency);
      c.connect(lp).connect(g);
      g.connect(master);
      g.connect(revGain);
      c.onended = () => { c.disconnect(); m.disconnect(); mg.disconnect(); lp.disconnect(); g.disconnect(); };
      c.start(t);
      m.start(t);
      c.stop(t + 0.64);
      m.stop(t + 0.64);
    }

    return {
      revGain,
      kick: (t, v) => playSample(kickBuf, t, 0.68 * v),
      clap: (t, v) => playSample(clapBuf, t, 0.44 * v),
      hat: (t, v) => playSample(hatBuf, t, 0.19 * v),
      bass: play808,
      bell: playBell
    };
  }
  return { create };
})();
