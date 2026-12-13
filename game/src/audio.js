// Tiny synthesised sounds — no audio files, everything is an oscillator.
// The context only starts on a real gesture; screenshot runs stay silent.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }
  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // A headless run has no audio device: silence is fine.
    }
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    plip() { tone(520, 0.12, 'sine', 0.12, 180); },
    bite() { tone(880, 0.09, 'square', 0.07); tone(1320, 0.09, 'square', 0.05); },
    reel() { tone(300 + Math.random() * 120, 0.03, 'triangle', 0.03); },
    snap() { tone(220, 0.25, 'sawtooth', 0.1, 60); },
    catch() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.18, 'triangle', 0.09), i * 90);
      });
    },
  };
}
