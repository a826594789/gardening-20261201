// EMBERGARDEN — all sounds are synthesized with WebAudio, no audio files.
// The context is created on the first user gesture (browsers block sound
// before one), and M toggles mute.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq || 1200;
    const gain = ctx.createGain();
    gain.gain.value = vol || 0.4;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    click() { tone(800, 0.06, 'triangle', 0.25); },
    plant() { tone(520, 0.12, 'sine', 0.4, 880); },
    water() { noise(0.35, 0.35, 900); },
    harvest() { tone(660, 0.1, 'sine', 0.4); setTimeout(() => tone(880, 0.14, 'sine', 0.4), 70); },
    coin() { tone(1240, 0.08, 'square', 0.18); setTimeout(() => tone(1560, 0.12, 'square', 0.18), 70); },
    error() { tone(140, 0.18, 'sawtooth', 0.25, 90); },
    crow() { tone(420, 0.25, 'sawtooth', 0.3, 180); },
    shoo() { noise(0.2, 0.4, 2400); },
    sleep() {
      tone(523, 0.25, 'sine', 0.3);
      setTimeout(() => tone(392, 0.25, 'sine', 0.3), 180);
      setTimeout(() => tone(330, 0.4, 'sine', 0.3), 360);
    },
    fair() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.35), i * 130));
    },
  };
}
