let ctx: AudioContext | null = null;
let limiter: DynamicsCompressorNode | null = null;

function getAudioDestination(): { context: AudioContext; out: AudioNode } | null {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  ctx ??= new AudioCtx();
  if (ctx.state === "suspended") {
    void ctx.resume();
  }

  if (!limiter) {
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.setValueAtTime(-10, ctx.currentTime);
    limiter.knee.setValueAtTime(12, ctx.currentTime);
    limiter.ratio.setValueAtTime(8, ctx.currentTime);
    limiter.attack.setValueAtTime(0.002, ctx.currentTime);
    limiter.release.setValueAtTime(0.08, ctx.currentTime);
    limiter.connect(ctx.destination);
  }

  return { context: ctx, out: limiter };
}

function playTone(
  context: AudioContext,
  out: AudioNode,
  opts: {
    type: OscillatorType;
    startHz: number;
    endHz: number;
    gain: number;
    duration: number;
    delay?: number;
  },
) {
  const startAt = context.currentTime + (opts.delay ?? 0);
  const o = context.createOscillator();
  const g = context.createGain();
  o.type = opts.type;
  o.frequency.setValueAtTime(opts.startHz, startAt);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endHz), startAt + opts.duration);

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(opts.gain, startAt + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + opts.duration);

  o.connect(g).connect(out);
  o.start(startAt);
  o.stop(startAt + opts.duration + 0.02);
}

/** Loud, crisp synthesized board sounds; no audio files needed. */
export function playSound(kind: "move" | "capture" | "success" | "error") {
  try {
    const audio = getAudioDestination();
    if (!audio) return;
    const { context, out } = audio;

    if (kind === "move") {
      playTone(context, out, { type: "triangle", startHz: 210, endHz: 95, gain: 0.7, duration: 0.1 });
      playTone(context, out, { type: "sine", startHz: 720, endHz: 260, gain: 0.35, duration: 0.035 });
      return;
    }

    if (kind === "capture") {
      playTone(context, out, { type: "triangle", startHz: 280, endHz: 80, gain: 0.9, duration: 0.12 });
      playTone(context, out, { type: "square", startHz: 950, endHz: 240, gain: 0.42, duration: 0.045 });
      return;
    }

    if (kind === "success") {
      playTone(context, out, { type: "sine", startHz: 587, endHz: 660, gain: 0.5, duration: 0.14 });
      playTone(context, out, { type: "sine", startHz: 880, endHz: 988, gain: 0.6, duration: 0.24, delay: 0.09 });
      return;
    }

    playTone(context, out, { type: "sawtooth", startHz: 180, endHz: 115, gain: 0.55, duration: 0.18 });
  } catch {
    // Audio is a nicety; ignore browsers that block it.
  }
}
