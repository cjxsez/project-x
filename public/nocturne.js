/* Project X · lakeside nocturne. Call set(true) from a click or key event. */
(function () {
  'use strict';

  let scene = null;
  const random = (min, max) => min + Math.random() * (max - min);

  function build(s) {
    const c = s.context;
    const bus = s.bus = c.createGain();
    bus.gain.value = 0;
    bus.connect(c.destination);

    function level(destination, gain) {
      const g = c.createGain();
      g.gain.value = gain;
      g.connect(destination);
      return g;
    }

    function tone(destination, hz) {
      const osc = c.createOscillator();
      osc.frequency.value = hz;
      osc.connect(destination);
      return osc;
    }

    function drift(param, seconds, depth) {
      tone(level(param, depth), 1 / seconds).start();
    }

    // Independent stereo air, with a crossfade across the loop boundary.
    const rate = 16000;
    const noise = c.createBuffer(2, rate * 9, rate);
    for (let ch = 0; ch < 2; ch++) {
      const samples = noise.getChannelData(ch);
      for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
      for (let i = 0; i < 256; i++) {
        const t = Math.PI * i / 512;
        const j = samples.length - 256 + i;
        samples[j] = samples[j] * Math.cos(t) + samples[i] * Math.sin(t);
      }
    }
    const breeze = c.createBufferSource();
    breeze.buffer = noise;
    breeze.loop = true;
    breeze.loopStart = 256 / rate;
    const low = c.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 460;
    low.Q.value = -4;
    drift(low.frequency, 23, 155);
    const high = c.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 105;
    const wind = level(bus, 0.068);
    drift(wind.gain, 16, 0.024);
    breeze.connect(high).connect(low).connect(wind);
    breeze.start(0, breeze.loopStart);

    // A held D/A fifth, with upper voices moving in and out at different rates.
    for (const [hz, amplitude, period] of [
      [73.416, 0.032, 47], [110, 0.038, 34], [146.832, 0.024, 29],
      [174.614, 0.018, 53], [220.22, 0.012, 41], [261.626, 0.011, 63]
    ]) {
      const voice = level(bus, amplitude);
      drift(voice.gain, period, amplitude * (hz < 120 ? 0.4 : 0.95));
      tone(voice, hz).start();
    }

    // Sparse glass strikes. One quiet reflection recedes across the water.
    const notes = [440, 587.33, 698.46, 880, 523.25, 587.33];
    let index = 0;
    function chime() {
      if (s !== scene || !s.wanted) return;
      if (c.state === 'running') {
        const hz = notes[index++ % notes.length];
        const start = c.currentTime + 0.04;
        const strength = random(0.011, 0.019);
        for (const [ratio, volume, tail, offset] of [
          [1, 1, 8, 0], [1.003, 0.35, 5, 0.02], [2.01, 0.17, 2, 0],
          [3.98, 0.036, 1, 0], [0.998, 0.29, 8, 0.81]
        ]) {
          const t = start + offset;
          const g = level(bus, 0);
          const o = tone(g, hz * ratio);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(volume * strength, t + 0.065);
          g.gain.exponentialRampToValueAtTime(0.000001, t + tail);
          o.onended = () => { o.disconnect(); g.disconnect(); };
          o.start(t);
          o.stop(t + tail);
        }
      }
      s.bell = setTimeout(chime, random(13500, 26500));
    }
    s.chime = chime;
  }

  function dispose(s) {
    if (scene === s) scene = null;
    clearTimeout(s.bell);
    clearTimeout(s.release);
    s.context.close().catch(() => {});
  }

  async function set(on) {
    if (!on) {
      const s = scene;
      if (s && s.wanted) {
        s.wanted = false;
        clearTimeout(s.bell);
        s.bus.gain.setTargetAtTime(0, s.context.currentTime, 0.085);
        s.release = setTimeout(() => dispose(s), 850);
      }
      return false;
    }

    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (scene && scene.wanted && scene.context.state === 'running') return true;
    if (window.navigator?.userActivation?.isActive === false) return false;
    let s = scene;
    try {
      if (!s) {
        s = scene = { context: new Audio() };
        build(s);
      }
      clearTimeout(s.release);
      s.wanted = true;
      await s.context.resume();
      if (scene !== s || !s.wanted) return false;
      if (s.context.state !== 'running') {
        dispose(s);
        return false;
      }
      s.bus.gain.setTargetAtTime(0.47, s.context.currentTime, 0.62);
      clearTimeout(s.bell);
      s.bell = setTimeout(s.chime, 4100);
      return true;
    } catch {
      if (s && scene === s) dispose(s);
      return false;
    }
  }

  window.nocturne = { set };
})();
