window.DSEngine = (function () {
  function create(ctx) {
    const sr = ctx.sampleRate;
    const master = ctx.createGain();
    master.gain.value = 0.46;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 14;
    comp.ratio.value = 3.0;

    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3.0;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.12;

    const bassBus = ctx.createBiquadFilter();
    bassBus.type = 'lowpass';
    bassBus.frequency.value = 195;
    bassBus.connect(master);

    const revLen = Math.floor(sr * 0.85);
    const revBuf = ctx.createBuffer(2, revLen, sr);
    for (let c = 0; c < 2; c++) {
      const ch = revBuf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < revLen; i++) {
        const env = Math.min(1, i / (sr * 0.03)) * Math.pow(1 - i / revLen, 2.3);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.68 + white * 0.32;
        ch[i] = lp * env;
      }
    }
    const rev = ctx.createConvolver();
    rev.buffer = revBuf;
    const revGain = ctx.createGain();
    revGain.gain.value = 0.14;

    master.connect(comp).connect(lim).connect(ctx.destination);
    revGain.connect(rev).connect(comp);

    function makeBuf(sec, fn) {
      const len = Math.floor(sr * sec);
      const b = ctx.createBuffer(1, len, sr);
      const d = b.getChannelData(0);
      const fade = Math.max(1, Math.floor(sr * 0.012));
      for (let i = 0; i < len; i++) {
        const tail = i > len - fade ? (len - i) / fade : 1;
        d[i] = fn(i / sr) * tail;
      }
      return b;
    }

    let kickPh = 0;
    const kickBuf = makeBuf(0.24, (t) => {
      const f = 46 + 112 * Math.exp(-t * 36);
      kickPh += (2 * Math.PI * f) / sr;
      const att = Math.min(1, t / 0.003);
      const click = Math.exp(-t * 240) * 0.12 * Math.sin(2 * Math.PI * 1900 * t);
      return (Math.tanh(1.18 * Math.sin(kickPh)) + click) * att * Math.exp(-t * 13.5);
    });

    const clapBuf = makeBuf(0.18, (t) => {
      const burst =
        (t < 0.009 || (t > 0.015 && t < 0.024) || (t > 0.029 && t < 0.038))
          ? 1.0
          : Math.exp(-(t - 0.038) * 24);
      return (Math.random() * 2 - 1) * burst * 0.62;
    });

    const hatRatios = Array.of(263, 400, 421, 474, 587, 845);
    const hatBuf = makeBuf(0.055, (t) => {
      let sq = 0;
      for (let i = 0; i < hatRatios.length; i++) {
        sq += Math.sin(2 * Math.PI * hatRatios[i] * 11.2 * t) >= 0 ? 1 : -1;
      }
      const metal = sq / hatRatios.length;
      const air = Math.random() * 2 - 1;
      return (metal * 0.58 + air * 0.42) * Math.exp(-t * 62);
    });

    const cache808 = new Map();
    let last808 = null;

    function get808Buf(freq, slideFreq, dur, drive) {
      const key = freq.toFixed(2) + ':' + (slideFreq ? slideFreq.toFixed(2) : 0) + ':' + dur + ':' + drive.toFixed(2);
      const hit = cache808.get(key);
      if (hit) return hit;
      let ph = 0;
      const b = makeBuf(dur, (sec) => {
        const punch = 1 + 0.45 * Math.exp(-sec * 40);
        const glide = slideFreq ? Math.min(1, Math.max(0, (sec - dur * 0.36) / 0.11)) : 0;
        const smooth = glide * glide * (3 - 2 * glide);
        const curFreq = (slideFreq ? freq + (slideFreq - freq) * smooth : freq) * punch;
        ph += (2 * Math.PI * curFreq) / sr;
        const body = Math.sin(ph) + 0.05 * Math.sin(ph * 2);
        const k = 1 + Math.min(0.6, drive * 0.4);
        const env = Math.min(1, sec / 0.011) * Math.exp(-sec * (2.25 / dur));
        return (Math.tanh(k * body) / Math.tanh(k)) * env;
      });
      if (cache808.size > 32) cache808.clear();
      cache808.set(key, b);
      return b;
    }

    function playSample(buf, t, gain, dest, rate) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      if (rate) s.playbackRate.setValueAtTime(rate, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      s.connect(g).connect(dest || master);
      s.onended = () => { s.disconnect(); g.disconnect(); };
      s.start(t);
    }

    function playClap(t, v) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t);
      bp.Q.setValueAtTime(1.1, t);
      bp.connect(master);
      bp.connect(revGain);
      playSample(clapBuf, t, 0.36 * v, bp, 0.96 + Math.random() * 0.08);
    }

    function playHat(t, v) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(6800, t);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(9200 + Math.random() * 900, t);
      bp.Q.setValueAtTime(1.4, t);
      hp.connect(bp).connect(master);
      const dyn = 0.085 + Math.random() * 0.075;
      playSample(hatBuf, t, dyn * v, hp, 0.94 + Math.random() * 0.14);
    }

    function play808(t, freq, slideFreq, dur, drive, vol) {
      if (last808) {
        try {
          last808.g.gain.cancelScheduledValues(t);
          last808.g.gain.setTargetAtTime(0.0001, t, 0.01);
          last808.s.stop(t + 0.035);
        } catch (e) {}
      }
      const s = ctx.createBufferSource();
      s.buffer = get808Buf(freq, slideFreq, dur, drive);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.58 * vol, t);
      s.connect(g).connect(bassBus);
      s.onended = () => { s.disconnect(); g.disconnect(); };
      s.start(t);
      last808 = { s, g };
    }

    function playPiano(t, freq, dark, vol) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      o1.type = 'triangle';
      o2.type = 'sine';
      o3.type = 'sine';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 1.0025, t);
      o3.frequency.setValueAtTime(freq * 2.0, t);

      const g3 = ctx.createGain();
      g3.gain.setValueAtTime(0.14, t);
      g3.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 680 : 1550, t);
      lp.frequency.exponentialRampToValueAtTime(dark ? 280 : 420, t + 0.42);
      lp.Q.setValueAtTime(0.9, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12 * vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);

      o1.connect(lp);
      o2.connect(lp);
      o3.connect(g3).connect(lp);
      lp.connect(g);
      g.connect(master);
      g.connect(revGain);

      o1.onended = () => {
        o1.disconnect(); o2.disconnect(); o3.disconnect();
        g3.disconnect(); lp.disconnect(); g.disconnect();
      };
      o1.start(t); o2.start(t); o3.start(t);
      o1.stop(t + 0.95); o2.stop(t + 0.95); o3.stop(t + 0.95);
    }

    function playPad(t, freq, dur, vol, barNum) {
      const isShift = (barNum || 0) % 4 >= 2;
      const ratios = isShift
        ? Array.of(0.7937, 1.0, 1.1892)
        : Array.of(1.0, 1.1892, 1.4983);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.linearRampToValueAtTime(760, t + dur * 0.55);
      lp.frequency.linearRampToValueAtTime(340, t + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.036 * vol, t + Math.min(0.35, dur * 0.22));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      lp.connect(g);
      g.connect(master);
      g.connect(revGain);

      ratios.forEach((r, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * r, t);
        osc.detune.setValueAtTime((idx - 1) * 7, t);
        osc.connect(lp);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      });
    }

    return {
      revGain,
      kick: (t, v) => playSample(kickBuf, t, 0.72 * v),
      clap: playClap,
      hat: playHat,
      bass: play808,
      bell: playPiano,
      pad: playPad
    };
  }
  return { create };
})();
