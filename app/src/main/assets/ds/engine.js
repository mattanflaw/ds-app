window.DSEngine = (function () {
  function create(ctx) {
    const sr = ctx.sampleRate;
    const master = ctx.createGain();
    master.gain.value = 0.22;

    const masterHp = ctx.createBiquadFilter();
    masterHp.type = 'highpass';
    masterHp.frequency.value = 28;

    const melBus = ctx.createBiquadFilter();
    melBus.type = 'highpass';
    melBus.frequency.value = 145;
    const melGain = ctx.createGain();
    melGain.gain.value = 0.92;
    melBus.connect(melGain).connect(master);

    const padBus = ctx.createBiquadFilter();
    padBus.type = 'highpass';
    padBus.frequency.value = 220;
    padBus.connect(master);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 12;
    comp.ratio.value = 12;

    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3.0;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.002;
    lim.release.value = 0.12;

        const bassBus = ctx.createBiquadFilter();
    bassBus.type = 'lowpass';
    bassBus.frequency.value = 340;
    bassBus.Q.value = 0.7;
    const bassShelf = ctx.createBiquadFilter();
    bassShelf.type = 'lowshelf';
    bassShelf.frequency.value = 78;
    bassShelf.gain.value = 2.5;
    const bassDuck = ctx.createGain();
    bassDuck.gain.value = 1.0;
    const bassTrim = ctx.createGain();
    bassTrim.gain.value = 0.48;
    bassBus.connect(bassShelf).connect(bassDuck).connect(bassTrim).connect(master);

    const revGain = ctx.createGain();
    revGain.gain.value = 0.14;
    const dly = ctx.createDelay(0.5);
    dly.delayTime.value = 0.16;
    const dlyLp = ctx.createBiquadFilter();
    dlyLp.type = 'lowpass';
    dlyLp.frequency.value = 1500;
    const dlyFb = ctx.createGain();
    dlyFb.gain.value = 0.20;
    revGain.connect(dly);
    dly.connect(dlyLp);
    dlyLp.connect(dlyFb);
    dlyFb.connect(dly);
    const dlyHp = ctx.createBiquadFilter();
    dlyHp.type = 'highpass';
    dlyHp.frequency.value = 280;
    dlyLp.connect(dlyHp).connect(comp);
    comp.threshold.value = -12;
    comp.ratio.value = 8;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;
    master.connect(masterHp).connect(comp).connect(ctx.destination);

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
        const punch = 1 + 1.25 * Math.exp(-sec * 92);
        const glide = slideFreq ? Math.min(1, Math.max(0, (sec - dur * 0.44) / 0.09)) : 0;
        const smooth = glide * glide * (3 - 2 * glide);
        const curFreq = (slideFreq ? freq + (slideFreq - freq) * smooth : freq) * punch;
        ph += (2 * Math.PI * curFreq) / sr;
        // Sub pur (zero bouillie)
        const sub = Math.sin(ph);
        // Couche de pression controlee (donne l'effet caisson qui va casser)
        const gritRaw = 0.42 * Math.sin(ph * 2) + 0.22 * Math.sin(ph * 3) + 0.09 * Math.sin(ph * 4);
        const k = 1.35 + Math.min(1.5, drive * 1.4);
        const grit = Math.tanh(k * gritRaw) / Math.tanh(k);
        const env = Math.min(1, sec / 0.0022) * Math.exp(-sec * (1.35 / dur));
        return Math.tanh(1.18 * (sub * 0.78 + grit * 0.46)) * env;
      });
      if (cache808.size > 96) cache808.clear();
      cache808.set(key, b);
      return b;
    }

    function playSample(buf, t, gain, dest, rate) {
      const s = ctx.createBufferSource();
      s.buffer = buf;
      if (rate) {
        /* emoExprMulti */
        const _drift = 1 + ((Math.random() - 0.5) * 0.0045);
        s.playbackRate.setValueAtTime(rate * _drift, t);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      s.connect(g).connect(dest || master);
      s.onended = () => { s.disconnect(); g.disconnect(); };
      s.start(t);
    }

    const clapBP = ctx.createBiquadFilter();
    clapBP.type = 'bandpass';
    clapBP.frequency.value = 1450;
    clapBP.Q.value = 1.1;
    clapBP.connect(master);
    const hatHP = ctx.createBiquadFilter();
    hatHP.type = 'highpass';
    hatHP.frequency.value = 6800;
    const hatBP = ctx.createBiquadFilter();
    hatBP.type = 'bandpass';
    hatBP.frequency.value = 9600;
    hatBP.Q.value = 1.4;
    hatHP.connect(hatBP).connect(master);

    function playClap(t, v) {
      playSample(clapBuf, t, 0.36 * v, clapBP, 0.96 + Math.random() * 0.08);
    }

    function playHat(t, v) {
      hatBP.frequency.setValueAtTime(9200 + Math.random() * 900, t);
      const dyn = 0.085 + Math.random() * 0.075;
      playSample(hatBuf, t, dyn * v, hatHP, 0.94 + Math.random() * 0.14);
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
      if (!slideFreq) {
        s.buffer = get808Buf(55.0, 0, dur, Math.round(drive * 5) / 5);
        s.playbackRate.setValueAtTime(Math.max(0.5, Math.min(2.5, freq / 55.0)), t);
      } else {
        s.buffer = get808Buf(Math.round(freq), Math.round(slideFreq), dur, Math.round(drive * 5) / 5);
      }
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.68 * vol, t);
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
      g.gain.linearRampToValueAtTime(0.11 * vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);

      o1.connect(lp);
      o2.connect(lp);
      o3.connect(g3).connect(lp);
      lp.connect(g);
      g.connect(melBus);
      const _rvS = ctx.createGain(); _rvS.gain.value = 0.62; g.connect(_rvS).connect(revGain);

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
      g.connect(padBus);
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

    function playPluck(t, freq, dark, vol) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 1.003, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 950 : 2100, t);
      lp.frequency.exponentialRampToValueAtTime(dark ? 220 : 320, t + 0.19);
      lp.Q.setValueAtTime(1.8, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o1.connect(lp); o2.connect(lp); lp.connect(g);
      g.connect(melBus); g.connect(revGain);
      o1.onended = () => { try { o1.disconnect(); o2.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      o1.start(t); o2.start(t);
      o1.stop(t + 0.36); o2.stop(t + 0.36);
    }

    function playKeys(t, freq, dark, vol) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 2.0, t);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.18, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 620 : 1200, t);
      lp.Q.setValueAtTime(0.6, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12 * vol, t + 0.022);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(g);
      g.connect(melBus); g.connect(revGain);
      o1.onended = () => { try { o1.disconnect(); o2.disconnect(); g2.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      o1.start(t); o2.start(t);
      o1.stop(t + 0.98); o2.stop(t + 0.98);
    }

    function playDarkBell(t, freq, dark, vol) {
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const mGain = ctx.createGain();
      car.type = 'sine';
      mod.type = 'sine';
      car.frequency.setValueAtTime(freq, t);
      mod.frequency.setValueAtTime(freq * 3.01, t);
      mGain.gain.setValueAtTime(freq * (dark ? 0.45 : 0.9), t);
      mGain.gain.exponentialRampToValueAtTime(0.5, t + 0.45);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 900 : 1850, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.10 * vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      mod.connect(mGain).connect(car.frequency);
      car.connect(lp).connect(g);
      g.connect(melBus); g.connect(revGain);
      car.onended = () => { try { car.disconnect(); mod.disconnect(); mGain.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      car.start(t); mod.start(t);
      car.stop(t + 1.08); mod.stop(t + 1.08);
    }

    function playStrings(t, freq, dark, vol) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o2.type = 'sawtooth';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq, t);
      o1.detune.setValueAtTime(-6, t);
      o2.detune.setValueAtTime(6, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 520 : 1080, t);
      lp.Q.setValueAtTime(0.8, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055 * vol, t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);
      o1.connect(lp); o2.connect(lp); lp.connect(g);
      g.connect(melBus); g.connect(revGain);
      o1.onended = () => { try { o1.disconnect(); o2.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      o1.start(t); o2.start(t);
      o1.stop(t + 0.95); o2.stop(t + 0.95);
    }

    const fluteBreathBuf = makeBuf(0.45, (t) => (Math.random() * 2 - 1) * Math.min(1, t / 0.025) * Math.exp(-t * 5.2));

    function playFlute(t, freq, dark, vol) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibG = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 2.0, t);
      vib.type = 'sine';
      vib.frequency.setValueAtTime(5.2, t);
      vibG.gain.setValueAtTime(0, t);
      vibG.gain.linearRampToValueAtTime(freq * 0.006, t + 0.22);
      vib.connect(vibG);
      vibG.connect(o1.frequency);
      vibG.connect(o2.frequency);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.11, t);

      const br = ctx.createBufferSource();
      br.buffer = fluteBreathBuf;
      const brF = ctx.createBiquadFilter();
      brF.type = 'bandpass';
      brF.frequency.setValueAtTime(Math.min(2800, freq * 2.5), t);
      brF.Q.setValueAtTime(2.6, t);
      const brG = ctx.createGain();
      brG.gain.setValueAtTime(0.16 * vol, t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 820 : 1950, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.13 * vol, t + 0.055);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);

      o1.connect(lp);
      o2.connect(g2).connect(lp);
      br.connect(brF).connect(brG).connect(lp);
      lp.connect(g);
      g.connect(melBus);
      g.connect(revGain);

      o1.onended = () => {
        try {
          o1.disconnect(); o2.disconnect(); vib.disconnect(); vibG.disconnect();
          g2.disconnect(); br.disconnect(); brF.disconnect(); brG.disconnect();
          lp.disconnect(); g.disconnect();
        } catch (_) {}
      };
      o1.start(t); o2.start(t); vib.start(t); br.start(t);
      o1.stop(t + 0.95); o2.stop(t + 0.95); vib.stop(t + 0.95);
    }

    // Moteur sampler : charge de vrais one-shots depuis assets/ds/samples/
    const SAMPLE_DEFS = {
      PIANO: { base: 261.63, files: Array.of('piano.mp3', 'piano.ogg', 'piano.wav') },
      FLUTE: { base: 261.63, files: Array.of('flute.mp3', 'flute.ogg', 'flute.wav') },
      CELLO: { base: 130.81, files: Array.of('cello.mp3', 'cello.ogg', 'cello.wav') },
      PLUCK: { base: 261.63, files: Array.of('pluck.mp3', 'pluck.ogg', 'pluck.wav') },
      KEYS: { base: 261.63, files: Array.of('keys.mp3', 'keys.ogg', 'keys.wav') },
      STRINGS: { base: 261.63, files: Array.of('strings.mp3', 'strings.ogg', 'strings.wav') },
        COWBELL: { base: 523.25, files: Array.of('cowbell.mp3', 'cowbell.wav') },
        TAPE_KEYS: { base: 261.63, files: Array.of('tape_keys.mp3', 'tape_keys.wav') }
    };
    const sampleBufs = (window._dsLoadedSampleBufs = window._dsLoadedSampleBufs || {});
    let samplesLoaded = false;

    function b64ToBuf(b64) {
      const bin = atob(b64);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    }

    function loadSamples() {
      if (samplesLoaded) return;
      samplesLoaded = true;
      if (!window.AndroidExport || !window.AndroidExport.readSampleB64) return;
      Object.keys(SAMPLE_DEFS).forEach((inst) => {
        const def = SAMPLE_DEFS[inst];
        for (let i = 0; i < def.files.length; i++) {
          const b64 = window.AndroidExport.readSampleB64(def.files[i]);
          if (b64 && b64.length > 200) {
            ctx.decodeAudioData(b64ToBuf(b64))
              .then((ab) => { sampleBufs[inst] = ab; })
              .catch(() => {});
            break;
          }
        }
      });
    }
    loadSamples();

        // === MULTISAMPLING STUDIO (Salamander C3..C5 : max ±3 demi-tons) ===
    const MULTI_DEFS = {
      PIANO: [
        { base: 130.81, file: 'p_c3.mp3' },
        { base: 185.00, file: 'p_fs3.mp3' },
        { base: 261.63, file: 'p_c4.mp3' },
        { base: 369.99, file: 'p_fs4.mp3' },
        { base: 523.25, file: 'p_c5.mp3' }
      ],
      TAPE_KEYS: [
        { base: 130.81, file: 't_c3.mp3' },
        { base: 185.00, file: 't_fs3.mp3' },
        { base: 261.63, file: 't_c4.mp3' },
        { base: 369.99, file: 't_fs4.mp3' },
        { base: 523.25, file: 't_c5.mp3' }
      ]
    };
    const multiBufs = (window._dsMultiBufs = window._dsMultiBufs || {});
    function loadMultiSamples() {
      if (!window.AndroidExport || !window.AndroidExport.readSampleB64) return;
      Object.keys(MULTI_DEFS).forEach((inst) => {
        if (!multiBufs[inst]) multiBufs[inst] = [];
        if (multiBufs[inst].length) return;
        MULTI_DEFS[inst].forEach((zone) => {
          const b64 = window.AndroidExport.readSampleB64(zone.file);
          if (b64 && b64.length > 200) {
            ctx.decodeAudioData(b64ToBuf(b64))
              .then((ab) => { multiBufs[inst].push({ base: zone.base, buf: ab }); })
              .catch(() => {});
          }
        });
      });
    }
    loadMultiSamples();

    function playMultiSample(inst, t, freq, dark, vol) {
      const zones = multiBufs[inst];
      if (!zones || !zones.length) return false;
      let best = zones[0], bestRatio = 999;
      for (let i = 0; i < zones.length; i++) {
        const r = Math.max(freq / zones[i].base, zones[i].base / freq);
        if (r < bestRatio) { bestRatio = r; best = zones[i]; }
      }
      const rate = Math.max(0.5, Math.min(2.0, freq / best.base));
      const s = ctx.createBufferSource();
      s.buffer = best.buf;
      s.playbackRate.setValueAtTime(rate, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(inst === 'TAPE_KEYS' ? (dark ? 1450 : 2400) : (dark ? 2100 : 5200), t);
      const g = ctx.createGain();
      const maxDur = Math.min(best.buf.duration / Math.max(0.7, rate), 1.48);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.46 * vol, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.28, maxDur));
      s.connect(lp).connect(g);
      g.connect(typeof melBus !== 'undefined' ? melBus : master);
      g.connect(revGain);
      s.onended = () => { try { s.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      s.start(t);
      s.stop(t + Math.max(0.35, maxDur + 0.04));
      return true;
    }

function playSampleInst(inst, t, freq, dark, vol) {
      if ((inst === 'PIANO' || inst === 'TAPE_KEYS') && playMultiSample(inst, t, freq, dark, vol)) return true;
      const buf = sampleBufs[inst];
      const def = SAMPLE_DEFS[inst];
      if (!buf || !def) return false;
      const s = ctx.createBufferSource();
      s.buffer = buf;
      /* emoExprSingle */
      const _dS = 1 + ((Math.random() - 0.5) * 0.005);
      s.playbackRate.setValueAtTime(Math.max(0.25, Math.min(3.5, (freq / def.base) * _dS)), t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(inst === 'COWBELL' ? (dark ? 3200 : 6500) : (dark ? 1800 : 4800), t);
      const g = ctx.createGain();
      const maxDur = Math.min(buf.duration / Math.max(0.5, freq / def.base), inst === 'COWBELL' ? 0.55 : 1.45);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.62 * vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.25, maxDur));
      s.connect(lp).connect(g);
      g.connect(typeof melBus !== 'undefined' ? melBus : master);
      g.connect(revGain);
      s.onended = () => { try { s.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      s.start(t);
      s.stop(t + Math.max(0.28, maxDur + 0.03));
      return true;
    }

        function playOperaOrch(t, freq, dark, vol) {
      const dur = 2.15;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.46 * vol, t + 0.095);
      out.gain.exponentialRampToValueAtTime(0.26 * vol, t + 0.55);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      // LFO vibrato léger typique d'une voix d'opéra
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(5.2, t);
      lfoG.gain.setValueAtTime(0.0001, t);
      lfoG.gain.linearRampToValueAtTime(freq * 0.008, t + 0.35);
      lfo.connect(lfoG);

      // Filtre de chaleur global (mode sombre vs orchestral ouvert)
      const masterLP = ctx.createBiquadFilter();
      masterLP.type = 'lowpass';
      masterLP.frequency.setValueAtTime(dark ? 1150 : 2300, t);
      masterLP.Q.setValueAtTime(0.7, t);

      // 3 formants vocaux fixes (voyelle sombre "O / A" de chœur classique)
      const formants = [
        { f: 420, q: 4.5, g: 0.55 },
        { f: 920, q: 5.5, g: 0.42 },
        { f: 2450, q: 6.5, g: 0.16 }
      ];
      const vMix = ctx.createGain();
      vMix.gain.value = 0.55;
      formants.forEach((fm) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fm.f, t);
        bp.Q.setValueAtTime(fm.q, t);
        const bg = ctx.createGain();
        bg.gain.value = fm.g;
        vMix.connect(bp).connect(bg).connect(masterLP);
      });

      // 3 voix de chœur légèrement désaccordées (-7, 0, +7 cents)
      const oscs = [];
      [-7, 0, 7].forEach((det) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, t);
        o.detune.setValueAtTime(det, t);
        lfoG.connect(o.frequency);
        const og = ctx.createGain();
        og.gain.value = det === 0 ? 0.42 : 0.29;
        o.connect(og).connect(vMix);
        o.start(t);
        o.stop(t + dur + 0.05);
        oscs.push(o);
      });

      // Lit orchestral grave (octave inférieure façon violoncelle/cor sombre)
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(Math.max(55, freq * 0.5), t);
      const subLP = ctx.createBiquadFilter();
      subLP.type = 'lowpass';
      subLP.frequency.setValueAtTime(dark ? 480 : 820, t);
      const subG = ctx.createGain();
      subG.gain.value = 0.34;
      sub.connect(subLP).connect(subG).connect(masterLP);
      sub.start(t);
      sub.stop(t + dur + 0.05);

      masterLP.connect(out);
      out.connect(typeof melBus !== 'undefined' ? melBus : master);
      out.connect(revGain);

      lfo.start(t);
      lfo.stop(t + dur + 0.05);
      sub.onended = () => {
        try {
          lfo.disconnect(); lfoG.disconnect(); vMix.disconnect();
          masterLP.disconnect(); out.disconnect();
        } catch (_) {}
      };
      return true;
    }

    function playOrgan(t, freq, dark, vol) {
      const dur = 1.25;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.24 * vol, t + 0.045);
      out.gain.exponentialRampToValueAtTime(0.18 * vol, t + 0.45);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 900 : 1950, t);
      lp.Q.setValueAtTime(0.7, t);

      // Tuyaux d'orgue purs : sous-octave + fondamentale + octave (zéro sawtooth)
      const pipes = [
        { mul: 0.5, type: 'sine', g: 0.34 },
        { mul: 1.0, type: 'triangle', g: 0.44 },
        { mul: 2.0, type: 'sine', g: 0.16 }
      ];
      const nodes = [];
      pipes.forEach((p) => {
        const o = ctx.createOscillator();
        const og = ctx.createGain();
        o.type = p.type;
        o.frequency.setValueAtTime(Math.max(55, freq * p.mul), t);
        og.gain.value = p.g;
        o.connect(og).connect(lp);
        o.start(t);
        o.stop(t + dur + 0.03);
        nodes.push(o, og);
      });

      lp.connect(out);
      out.connect(typeof melBus !== 'undefined' ? melBus : master);
      out.connect(revGain);
      nodes[0].onended = () => {
        try { nodes.forEach((n) => n.disconnect()); lp.disconnect(); out.disconnect(); } catch (_) {}
      };
      return true;
    }

    function playStacc(t, freq, dark, vol) {
      const dur = 0.32;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.32 * vol, t + 0.014);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 1100 : 2400, t);
      lp.Q.setValueAtTime(0.9, t);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const o3 = ctx.createOscillator();
      o1.type = 'triangle'; o2.type = 'triangle'; o3.type = 'sine';
      o1.frequency.setValueAtTime(freq, t); o1.detune.setValueAtTime(-3, t);
      o2.frequency.setValueAtTime(freq, t); o2.detune.setValueAtTime(3, t);
      o3.frequency.setValueAtTime(freq * 2, t);
      const g1 = ctx.createGain(); g1.gain.value = 0.42;
      const g2 = ctx.createGain(); g2.gain.value = 0.42;
      const g3 = ctx.createGain(); g3.gain.value = 0.14;
      o1.connect(g1).connect(lp);
      o2.connect(g2).connect(lp);
      o3.connect(g3).connect(lp);

      lp.connect(out);
      out.connect(typeof melBus !== 'undefined' ? melBus : master);
      out.connect(revGain);

      o1.start(t); o2.start(t); o3.start(t);
      o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02); o3.stop(t + dur + 0.02);
      o1.onended = () => {
        try {
          o1.disconnect(); o2.disconnect(); o3.disconnect();
          g1.disconnect(); g2.disconnect(); g3.disconnect();
          lp.disconnect(); out.disconnect();
        } catch (_) {}
      };
      return true;
    }

    function playCowbell(t, freq, dark, vol) {
      // TR-808 Memphis cowbell accordé sur la note (ratio iconique 540:800 = 1:1.481)
      const dur = 0.24;
      const baseF = Math.max(260, Math.min(920, freq * 2));
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.22 * vol, t + 0.004);
      out.gain.exponentialRampToValueAtTime(0.07 * vol, t + 0.055);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(dark ? baseF * 1.15 : baseF * 1.45, t);
      bp.Q.setValueAtTime(2.2, t);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'square'; o2.type = 'square';
      o1.frequency.setValueAtTime(baseF, t);
      o2.frequency.setValueAtTime(baseF * 1.481, t);
      const g1 = ctx.createGain(); g1.gain.value = 0.45;
      const g2 = ctx.createGain(); g2.gain.value = 0.42;

      o1.connect(g1).connect(bp);
      o2.connect(g2).connect(bp);
      bp.connect(out);
      out.connect(typeof melBus !== 'undefined' ? melBus : master);

      o1.start(t); o2.start(t);
      o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
      o1.onended = () => {
        try { o1.disconnect(); o2.disconnect(); g1.disconnect(); g2.disconnect(); bp.disconnect(); out.disconnect(); } catch (_) {}
      };
      return true;
    }

    function playTapeKeys(t, freq, dark, vol) {
      // Keys cassette Memphis sombres (léger detune + drift bande lo-fi)
      const dur = 0.68;
      const out = ctx.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.linearRampToValueAtTime(0.30 * vol, t + 0.016);
      out.gain.exponentialRampToValueAtTime(0.11 * vol, t + 0.22);
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 950 : 1700, t);
      lp.Q.setValueAtTime(0.9, t);

      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = 'triangle'; o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq * 1.006, t);
      o1.frequency.exponentialRampToValueAtTime(freq, t + 0.065);
      o2.frequency.setValueAtTime(freq * 0.996, t);
      o2.frequency.exponentialRampToValueAtTime(freq, t + 0.075);
      o1.detune.setValueAtTime(-9, t);
      o2.detune.setValueAtTime(9, t);

      const g1 = ctx.createGain(); g1.gain.value = 0.45;
      const g2 = ctx.createGain(); g2.gain.value = 0.45;

      o1.connect(g1).connect(lp);
      o2.connect(g2).connect(lp);
      lp.connect(out);
      out.connect(typeof melBus !== 'undefined' ? melBus : master);
      out.connect(revGain);

      o1.start(t); o2.start(t);
      o1.stop(t + dur + 0.02); o2.stop(t + dur + 0.02);
      o1.onended = () => {
        try { o1.disconnect(); o2.disconnect(); g1.disconnect(); g2.disconnect(); lp.disconnect(); out.disconnect(); } catch (_) {}
      };
      return true;
    }

    function playMelInst(inst, t, freq, dark, vol) {
      /* eliteOnlyMemphis */
      if (inst !== 'FLUTE' && inst !== 'PIANO' && inst !== 'TAPE_KEYS') inst = 'FLUTE';
      if (inst === 'COWBELL') return playSampleInst('COWBELL', t, freq, dark, vol * 0.85) || playCowbell(t, freq, dark, vol);
      if (inst === 'TAPE_KEYS') return playSampleInst('TAPE_KEYS', t, freq, dark, vol * 0.95) || playTapeKeys(t, freq, dark, vol);
      if (inst === 'OPERA') return playOperaOrch(t, freq, dark, vol);
      if (inst === 'ORGAN') return playOrgan(t, freq, dark, vol);
      if (inst === 'STACC') return playStacc(t, freq, dark, vol);
      if (playSampleInst(inst, t, freq, dark, vol)) return;
      if (inst === 'PLUCK') return playPluck(t, freq, dark, vol);
      if (inst === 'KEYS') return playKeys(t, freq, dark, vol);
      if (inst === 'OPERA') return playOperaOrch(t, freq, dark, vol);
      if (inst === 'STRINGS') return playStrings(t, freq, dark, vol);
      return playPiano(t, freq, dark, vol);
    }

    // Signature sonore : grande porte metallique qui se referme
    let doorPh = 0;
    const doorParts = Array.of(147, 233, 319, 467, 681, 912);
    const doorBuf = makeBuf(1.35, (t) => {
      const fSub = 31 + 88 * Math.exp(-t * 28);
      doorPh += (2 * Math.PI * fSub) / sr;
      const subEnv = Math.min(1, t / 0.004) * Math.exp(-t * 4.8);
      const sub = Math.tanh(1.65 * Math.sin(doorPh)) * subEnv * 0.72;
      const latch1 = (t > 0.004 && t < 0.032) ? Math.exp(-(t - 0.004) * 140) : 0;
      const latch2 = (t > 0.085 && t < 0.125) ? Math.exp(-(t - 0.085) * 110) * 0.55 : 0;
      const noise = Math.random() * 2 - 1;
      const latch = noise * (latch1 + latch2) * 0.52;
      let clang = 0;
      for (let i = 0; i < doorParts.length; i++) {
        const decay = 2.4 + i * 1.15;
        clang += Math.sin(2 * Math.PI * doorParts[i] * t + i * 0.7) * Math.exp(-t * decay);
      }
      clang = (clang / doorParts.length) * Math.min(1, t / 0.003) * 0.58;
      const air = noise * Math.exp(-t * 6.5) * 0.16;
      return Math.tanh(1.35 * (sub + latch + clang + air)) * 0.88;
    });

    function playDoor(t, vol) {
      const s = ctx.createBufferSource();
      s.buffer = doorBuf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, t);
      lp.frequency.exponentialRampToValueAtTime(620, t + 1.1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.72 * (vol || 1), t);
      s.connect(lp).connect(g);
      g.connect(master);
      g.connect(revGain);
      s.onended = () => {
        try { s.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {}
      };
      s.start(t);
    }


    // === MOTEUR AMBIANCE SOMBRE (NOIR / FUMÉE / PLUIE / CATHÉ / VIDE) ===
    const _ambNoiseLen = Math.floor(ctx.sampleRate * 2.5);
    const _ambNoiseBuf = ctx.createBuffer(1, _ambNoiseLen, ctx.sampleRate);
    (function fillAmbNoise() {
      const ch = _ambNoiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < _ambNoiseLen; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        ch[i] = (b0 + b1 + b2 + w * 0.02) * 0.65;
      }
    })();

    function playAmbiance(mode, t, freq, dur, vol) {
      if (!mode || mode === 'VIDE' || vol <= 0.01) return;
      const d = Math.max(1.2, Math.min(4.8, dur || 3.4));
      const v = Math.min(0.85, vol);
      const safeF = Math.max(48, Math.min(260, freq || 65.4));

      if (mode === 'NOIR' || mode === 'CATHÉ') {
        const ratios = mode === 'CATHÉ' ? [1, 1.1892, 1.4983] : [1, 1.4983];
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(mode === 'CATHÉ' ? 680 : 340, t);
        const g = ctx.createGain();
        const peak = (mode === 'CATHÉ' ? 0.11 : 0.16) * v;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.55);
        g.gain.setValueAtTime(peak * 0.88, t + Math.max(0.6, d - 0.85));
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        lp.connect(g).connect(master);
        ratios.forEach((r, idx) => {
          const osc = ctx.createOscillator();
          osc.type = (mode === 'CATHÉ' && idx === 1) ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(safeF * r * (1 + (idx - 0.5) * 0.0018), t);
          const og = ctx.createGain();
          og.gain.value = idx === 0 ? 0.72 : (idx === 1 ? 0.42 : 0.34);
          osc.connect(og).connect(lp);
          osc.start(t);
          osc.stop(t + d + 0.08);
          osc.onended = () => { try { osc.disconnect(); og.disconnect(); } catch (_) {} };
        });
        setTimeout(() => { try { lp.disconnect(); g.disconnect(); } catch (_) {} }, Math.ceil((d + 0.25) * 1000));
        return;
      }

      // Textures FUMÉE / PLUIE (noise filtré velouté, jamais strident)
      const src = ctx.createBufferSource();
      src.buffer = _ambNoiseBuf;
      src.loop = true;
      const g = ctx.createGain();
      const peak = (mode === 'PLUIE' ? 0.18 : 0.20) * v;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.45);
      g.gain.setValueAtTime(peak * 0.85, t + Math.max(0.55, d - 0.7));
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);

      if (mode === 'PLUIE') {
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.setValueAtTime(360, t);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2200, t);
        src.connect(hp).connect(lp).connect(g).connect(master);
        src.onended = () => { try { src.disconnect(); hp.disconnect(); lp.disconnect(); g.disconnect(); } catch (_) {} };
      } else {
        // FUMÉE : grain velours / cassette sombre
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
        bp.frequency.setValueAtTime(820, t);
        bp.Q.setValueAtTime(0.75, t);
        src.connect(bp).connect(g).connect(master);
        src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (_) {} };
      }
      src.start(t, Math.random() * 1.2);
      src.stop(t + d + 0.08);
    }

    return {
      ambiance: playAmbiance,
      revGain, dly, dlyLp, dlyFb, bassBus,
      kick: (t, v) => {
        if (typeof bassDuck !== 'undefined') {
          bassDuck.gain.cancelScheduledValues(t);
          bassDuck.gain.setValueAtTime(1.0, t);
          bassDuck.gain.linearRampToValueAtTime(0.32, t + 0.004);
          bassDuck.gain.exponentialRampToValueAtTime(1.0, t + 0.048);
        }
        playSample(kickBuf, t, 0.68 * v);
      },
      clap: playClap,
      hat: playHat,
      bass: play808,
      bell: playPiano,
      melInst: playMelInst,
      pad: playPad,
      door: playDoor
    };
  }
  return { create };
})();
