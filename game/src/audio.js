// audio.js — all sound is synthesized with WebAudio. No audio files.
// One clear job: whistle, kick thump and goal cheer, created on demand.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch (e) {
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    const c = ensure();
    if (!c || !enabled) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, when = 0, lowpass = 1200) {
    const c = ensure();
    if (!c || !enabled) return;
    const t0 = c.currentTime + when;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.12);
    },
    kick(power = 1) {
      noiseBurst(0.09, 0.22 * power, 0, 900);
      tone(150, 0.1, 'sine', 0.28 * power, 0, 70);
    },
    pass() {
      noiseBurst(0.05, 0.1, 0, 1400);
    },
    whistle(long = false) {
      tone(2350, long ? 0.55 : 0.22, 'square', 0.055);
      tone(2480, long ? 0.55 : 0.22, 'square', 0.04, 0.02);
      if (long) {
        tone(2350, 0.5, 'square', 0.055, 0.62);
        tone(2480, 0.5, 'square', 0.04, 0.64);
      }
    },
    goalCheer() {
      noiseBurst(1.4, 0.22, 0, 2600);
      tone(523, 0.16, 'triangle', 0.14, 0.05);
      tone(659, 0.16, 'triangle', 0.14, 0.2);
      tone(784, 0.34, 'triangle', 0.16, 0.35);
      tone(1047, 0.4, 'triangle', 0.12, 0.55);
    },
    bounce() {
      tone(190, 0.06, 'sine', 0.1, 0, 120);
    },
  };
}
