window.DSEngine = (function () {
  function create(ctx) {
    const sr = ctx.sampleRate;
    const master = ctx.createGain();
    master.gain.value = 0.65;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 3.5;
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -2;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.1;

    const revLen = Math.floor(sr * 2.0);
    const revBuf = ctx.createBuffer(2, revLen, sr);
    for (let c = 0; c < 2; c++) {
      const ch = revBuf.getChannelData(c);
      for (let i = 0; i < revLen; i++) {
        const env = Math.min(1, i / (sr * 0.015)) * Math.pow(1 - i / revLen, 2.6);
        ch.set(Float32Array.of((Math.random() * 2 - 1) * env), i);
      }
    }
    const rev = ctx.createConvolver();
    rev.buffer = revBuf;
    const revGain = ctx.createGain();
    revGain.gain.value = 0.22;

    master.connect(comp).connect(lim).connect(ctx.destination);
    revGain.connect(rev).connect(comp);

    function makeBuf(sec, fn) {
      const len = Math.floor(sr * sec);
      const b = ctx.createBuffer(1, len, sr);
      const d = b.getChannelData(0);
      const fade = Math.max(1, Math.floor(sr * 0.008));
      for (let i = 0; i < len; i++) {
        const tail = i > len - fade ? (len - i) / fade : 1;
        d.set(Float32Array.of(fn(i / sr) * tail), i);
      }
      return b;
    }

    const kickBuf = makeBuf(0.22, (t) => {
      const f = 46 + 115 * Math.exp(-t * 36);
      const att = Math.min(1, t / 0.003);
      return Math.tanh(1.4 * Math.sin(2 * Math.PI * f * t)) * att * Math.exp(-t * 14);
    });

    const clapBuf = makeBuf(0.16, (t) => {
      const burst = (t < 0.012 || (t > 0.018 && t < 0.03)) ? 1 : Math.exp(-(t - 0.03) * 28);
      return (Math.random() * 2 - 1) * burst * 0.65;
    });

    const hatBuf = makeBuf(0.045, (t) => {
      const metal = Math.sin(2 * Math.PI * 6400 * t) + Math.sin(2 * Math.PI * 8900 * t);
      return ((Math.random() * 2 - 1) * 0.72 + metal * 0.1) * Math.exp(-t * 68);
    });

    function playSample(buf, t, gain, filterType, freq) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      if (filterType) {
        const f = ctx.createBiquadFilter();
        f.type = filterType;
        f.frequency.value = freq;
        s.connect(f).connect(g).connect(master);
      } else {
        s.connect(g).connect(master);
      }
      s.start(t);
    }

    function play808(t, freq, slideFreq, dur, drive, vol) {
      const len = Math.floor(sr * dur);
      const b = ctx.createBuffer(1, len, sr);
      const d = b.getChannelData(0);
      const fadeOut = Math.floor(sr * 0.025);
      let phase = 0;
      const k = 1 + drive * 0.9;
      const norm = Math.tanh(k);
      for (let i = 0; i < len; i++) {
        const sec = i / sr;
        const punch = 1 + 0.75 * Math.exp(-sec * 42);
        const glide = slideFreq ? Math.min(1, Math.max(0, (sec - dur * 0.35) / 0.14)) : 0;
        const target = slideFreq ? freq + (slideFreq - freq) * glide : freq;
        phase += (2 * Math.PI * target * punch) / sr;
        const body = Math.sin(phase) + 0.12 * Math.sin(phase * 2);
        const tail = i > len - fadeOut ? (len - i) / fadeOut : 1;
        const env = Math.min(1, sec / 0.008) * Math.exp(-sec * (2.4 / dur)) * tail;
        d.set(Float32Array.of((Math.tanh(k * body) / norm) * env), i);
      }
      const s = ctx.createBufferSource();
      s.buffer = b;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 230;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.58 * vol, t);
      s.connect(lp).connect(g).connect(master);
      s.start(t);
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
      mg.gain.setValueAtTime(freq * (dark ? 0.3 : 0.75), t);
      mg.gain.exponentialRampToValueAtTime(1, t + 0.35);
      lp.type = 'lowpass';
      lp.frequency.value = dark ? 680 : 2300;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18 * vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.64);
      m.connect(mg).connect(c.frequency);
      c.connect(lp).connect(g);
      g.connect(master);
      g.connect(revGain);
      c.start(t);
      m.start(t);
      c.stop(t + 0.66);
      m.stop(t + 0.66);
    }

    return {
      revGain,
      kick: (t, v) => playSample(kickBuf, t, 0.7 * v),
      clap: (t, v) => playSample(clapBuf, t, 0.45 * v, 'bandpass', 1450),
      hat: (t, v) => playSample(hatBuf, t, 0.2 * v, 'highpass', 6800),
      bass: play808,
      bell: playBell
    };
  }
  return { create };
})();
