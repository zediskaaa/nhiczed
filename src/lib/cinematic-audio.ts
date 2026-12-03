/**
 * Subtle synthesized luxury metallic resonance for Phase 5 Transformation Impact.
 * Strictly zero external audio files and fails silently whenever browser autoplay
 * policy has not been unlocked by a direct user gesture (such as clicking Celebrate).
 */
let sharedAudioCtx: AudioContext | null = null;

export function unlockCinematicAudio(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtor();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume();
    }
  } catch {
    // Gracefully stay silent on restricted audio devices
  }
}

export function playTransformationImpactChime(isAnniversary: boolean): void {
  if (!sharedAudioCtx || sharedAudioCtx.state !== "running") return;

  try {
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.09, now + 0.04);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    masterGain.connect(ctx.destination);

    // Subtle deep metallic sub-bass swell
    const subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(isAnniversary ? 110 : 98, now);
    subOsc.frequency.exponentialRampToValueAtTime(55, now + 1.8);
    subOsc.connect(masterGain);
    subOsc.start(now);
    subOsc.stop(now + 2.45);

    // Crystalline fifth harmonic overtone
    const shimmerOsc = ctx.createOscillator();
    const shimmerGain = ctx.createGain();
    shimmerOsc.type = "triangle";
    shimmerOsc.frequency.setValueAtTime(isAnniversary ? 659.25 : 523.25, now);
    shimmerGain.gain.setValueAtTime(0.0001, now);
    shimmerGain.gain.exponentialRampToValueAtTime(0.032, now + 0.025);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    shimmerOsc.connect(shimmerGain);
    shimmerGain.connect(ctx.destination);
    shimmerOsc.start(now);
    shimmerOsc.stop(now + 2.0);
  } catch {
    // Never interrupt visual animation on audio error
  }
}
