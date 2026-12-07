// Procedural WebAudio stadium soundscape: kicks, passes, woodwork clang, net swish, whistle, crowd roar.

export function createStadiumAudio() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdFilter = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        ctx = new AudioCtor();
        noiseBuffer = createNoiseBuffer(ctx, 2.5);
        startCrowdBed(ctx);
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function createNoiseBuffer(audioCtx, durationSec) {
    const length = Math.floor(audioCtx.sampleRate * durationSec);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 2.4 + white * 0.14;
    }
    return buffer;
  }

  function startCrowdBed(audioCtx) {
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    crowdFilter = audioCtx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 520;
    crowdFilter.Q.value = 0.7;

    crowdGain = audioCtx.createGain();
    crowdGain.gain.value = 0.03;

    src.connect(crowdFilter);
    crowdFilter.connect(crowdGain);
    crowdGain.connect(audioCtx.destination);
    src.start();
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(flag) {
      muted = flag;
      if (crowdGain && ctx) {
        crowdGain.gain.setTargetAtTime(muted ? 0 : 0.03, ctx.currentTime, 0.08);
      }
    },
    isMuted() {
      return muted;
    },
    updateCrowdAmbience(excitement) {
      if (!ctx || !crowdGain || !crowdFilter || muted) return;
      const now = ctx.currentTime;
      const targetGain = 0.025 + excitement * 0.13;
      const targetFreq = 480 + excitement * 780;
      crowdGain.gain.setTargetAtTime(targetGain, now, 0.15);
      crowdFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
    },
    playKick(power = 0.6) {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      const baseFreq = 135 + power * 65;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);

      gain.gain.setValueAtTime(0.18 + power * 0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    },
    playPass() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.07);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.085);
    },
    playPostHit() {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      for (const [freq, amp] of [[520, 0.22], [1180, 0.11], [1760, 0.06]]) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(amp, now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      }
    },
    playNetSwish() {
      const audioCtx = ensureContext();
      if (!audioCtx || !noiseBuffer) return;
      const now = audioCtx.currentTime;
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, now);
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 0.26);
    },
    playWhistle(kind = 'short') {
      const audioCtx = ensureContext();
      if (!audioCtx) return;
      const now = audioCtx.currentTime;
      const pattern = kind === 'fulltime'
        ? [[0, 0.22], [0.28, 0.22], [0.56, 0.48]]
        : kind === 'halftime'
          ? [[0, 0.2], [0.26, 0.34]]
          : [[0, 0.24]];

      for (const [offset, dur] of pattern) {
        const carrier = audioCtx.createOscillator();
        const trill = audioCtx.createOscillator();
        const trillGain = audioCtx.createGain();
        const env = audioCtx.createGain();

        carrier.type = 'sine';
        carrier.frequency.setValueAtTime(2860, now + offset);
        trill.type = 'sine';
        trill.frequency.setValueAtTime(42, now + offset);
        trillGain.gain.setValueAtTime(145, now + offset);

        env.gain.setValueAtTime(0.001, now + offset);
        env.gain.linearRampToValueAtTime(0.14, now + offset + 0.02);
        env.gain.setValueAtTime(0.12, now + offset + dur - 0.03);
        env.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

        trill.connect(trillGain);
        trillGain.connect(carrier.frequency);
        carrier.connect(env);
        env.connect(audioCtx.destination);

        carrier.start(now + offset);
        trill.start(now + offset);
        carrier.stop(now + offset + dur + 0.02);
        trill.stop(now + offset + dur + 0.02);
      }
    },
    triggerCrowdRoar() {
      const audioCtx = ensureContext();
      if (!audioCtx || !noiseBuffer) return;
      const now = audioCtx.currentTime;
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(650, now);
      bp.frequency.linearRampToValueAtTime(1250, now + 0.45);
      bp.frequency.exponentialRampToValueAtTime(520, now + 2.2);
      bp.Q.value = 0.65;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.004, now + 2.4);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + 2.45);
    },
  };
}
