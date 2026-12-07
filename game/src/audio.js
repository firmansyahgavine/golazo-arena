// All sound is synthesised with WebAudio: a referee's whistle, the thump of
// a kick, a post's ping and a crowd that murmurs, gasps and erupts. There
// are no audio files. The context is created lazily on the first user
// gesture, and every call is safe before that (it simply stays silent).

export function createAudio() {
  let ctx = null;
  let crowdGain = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      startCrowd();
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  // A looping bed of crowd murmur: filtered noise, kept very low.
  function startCrowd() {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(2.5);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.016;
    src.connect(filter).connect(crowdGain).connect(ctx.destination);
    src.start();
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function cheer(big) {
    if (!ensure() || !crowdGain) return;
    const t0 = ctx.currentTime;
    const peak = big ? 0.30 : 0.10;
    crowdGain.gain.cancelScheduledValues(t0);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t0);
    crowdGain.gain.linearRampToValueAtTime(peak, t0 + 0.12);
    crowdGain.gain.exponentialRampToValueAtTime(0.016, t0 + (big ? 2.6 : 1.1));
    if (big) {
      // A ragged air-horn over the roar.
      tone(392, 0.9, 'sawtooth', 0.045, 0.05);
      tone(523, 0.9, 'sawtooth', 0.035, 0.09);
    }
  }

  return {
    unlock() {
      ensure();
    },
    kick(power = 0.5) {
      tone(120 - power * 40, 0.09, 'sine', 0.25, 0, 45);
    },
    bounce() {
      tone(210, 0.05, 'triangle', 0.08);
    },
    post() {
      tone(1240, 0.35, 'sine', 0.12);
      tone(1860, 0.22, 'sine', 0.05);
    },
    whistle(times = 1) {
      for (let i = 0; i < times; i++) {
        tone(2350, 0.16, 'square', 0.05, i * 0.22);
        tone(2350, 0.16, 'square', 0.05, i * 0.22 + 0.02);
      }
    },
    cheer,
    gasp() {
      cheer(false);
    },
  };
}
