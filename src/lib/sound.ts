let ctx: AudioContext | null = null;

/** Tiny synthesized board sounds; no audio files needed. */
export function playSound(kind: "move" | "capture" | "success" | "error") {
  if (typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const now = ctx.currentTime;
    const freq = kind === "move" ? 320 : kind === "capture" ? 210 : kind === "success" ? 660 : 140;
    o.type = kind === "success" ? "sine" : "triangle";
    o.frequency.setValueAtTime(freq, now);
    if (kind === "success") o.frequency.exponentialRampToValueAtTime(990, now + 0.18);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "success" ? 0.3 : 0.09));
    o.connect(g).connect(ctx.destination);
    o.start(now);
    o.stop(now + 0.32);
  } catch {
    // Audio is a nicety; ignore browsers that block it.
  }
}
