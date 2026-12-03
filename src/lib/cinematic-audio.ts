import type { SculptureEdition } from "@/editions/types";

export type SoundProfileId =
  | "titanium"
  | "liquid-metal"
  | "crystal"
  | "obsidian"
  | "iridescent"
  | "anniversary";

export interface EditionSoundProfile {
  id: SoundProfileId;
  /** Fundamental pitch (Hz) for ambient tension & resolution harmony. */
  rootHz: number;
  /** Secondary harmonic interval multiplier. */
  harmonicRatio: number;
  /** Metallic FM modulator ratio shaping strike timbre. */
  metallicRatio: number;
  /** Impact sub-bass drop start -> end Hz. */
  impactSubStartHz: number;
  impactSubEndHz: number;
  /** Material evolution filter sweep range Hz. */
  evolveFilterLowHz: number;
  evolveFilterHighHz: number;
  /** Reverb wet send level [0.15..0.55]. */
  reverbSend: number;
  /** Final milestone reveal chime pitch multiplier. */
  chimeScale: number;
}

/**
 * Modular Material Sound Profiles
 * ----------------------------------------------------------------------------
 * Independently customizable sonic identities mapped from each edition's
 * metallurgical family so future monthly evolutions remain sonically fresh.
 */
export const EDITION_SOUND_PROFILES: Record<SoundProfileId, EditionSoundProfile> = {
  titanium: {
    id: "titanium",
    rootHz: 110, // A2 — clean precision architectural resonance
    harmonicRatio: 1.5, // Pure fifth
    metallicRatio: 2.756,
    impactSubStartHz: 118,
    impactSubEndHz: 36,
    evolveFilterLowHz: 260,
    evolveFilterHighHz: 2600,
    reverbSend: 0.3,
    chimeScale: 1.0,
  },
  "liquid-metal": {
    id: "liquid-metal",
    rootHz: 98, // G2 — fluid warm mercury resonance
    harmonicRatio: 1.333, // Perfect fourth
    metallicRatio: 2.14,
    impactSubStartHz: 110,
    impactSubEndHz: 32,
    evolveFilterLowHz: 180,
    evolveFilterHighHz: 2100,
    reverbSend: 0.38,
    chimeScale: 0.94,
  },
  crystal: {
    id: "crystal",
    rootHz: 130.81, // C3 — luminous crystalline overtone spectrum
    harmonicRatio: 1.5,
    metallicRatio: 3.41,
    impactSubStartHz: 126,
    impactSubEndHz: 40,
    evolveFilterLowHz: 420,
    evolveFilterHighHz: 4200,
    reverbSend: 0.44,
    chimeScale: 1.18,
  },
  obsidian: {
    id: "obsidian",
    rootHz: 82.41, // E2 — dark weighty architectural sub-tension
    harmonicRatio: 1.5,
    metallicRatio: 1.93,
    impactSubStartHz: 102,
    impactSubEndHz: 29,
    evolveFilterLowHz: 140,
    evolveFilterHighHz: 1650,
    reverbSend: 0.34,
    chimeScale: 0.88,
  },
  iridescent: {
    id: "iridescent",
    rootHz: 123.47, // B2 — shimmering harmonic spatial sweep
    harmonicRatio: 1.618,
    metallicRatio: 3.08,
    impactSubStartHz: 120,
    impactSubEndHz: 38,
    evolveFilterLowHz: 320,
    evolveFilterHighHz: 3600,
    reverbSend: 0.42,
    chimeScale: 1.12,
  },
  anniversary: {
    id: "anniversary",
    rootHz: 110, // A2 — grand sovereign orchestral harmonic fifth + octave
    harmonicRatio: 1.5,
    metallicRatio: 2.98,
    impactSubStartHz: 124,
    impactSubEndHz: 31,
    evolveFilterLowHz: 240,
    evolveFilterHighHz: 3800,
    reverbSend: 0.48,
    chimeScale: 1.25,
  },
};

export function resolveSoundProfileForEdition(
  edition: SculptureEdition
): EditionSoundProfile {
  if (edition.hasInnerSovereignRing || edition.family === "Anniversary Crystal") {
    return EDITION_SOUND_PROFILES.anniversary;
  }
  const fam = edition.family.toLowerCase();
  if (fam.includes("obsidian") || fam.includes("carbon") || fam.includes("damascus")) {
    return EDITION_SOUND_PROFILES.obsidian;
  }
  if (
    fam.includes("emerald") ||
    fam.includes("diamond") ||
    fam.includes("quartz") ||
    fam.includes("amethyst")
  ) {
    return EDITION_SOUND_PROFILES.crystal;
  }
  if (fam.includes("iridescent") || fam.includes("opalescent") || fam.includes("pearl")) {
    return EDITION_SOUND_PROFILES.iridescent;
  }
  if (
    fam.includes("silver") ||
    fam.includes("gold") ||
    fam.includes("rose") ||
    fam.includes("copper") ||
    fam.includes("bronze") ||
    fam.includes("crimson")
  ) {
    return EDITION_SOUND_PROFILES["liquid-metal"];
  }
  return EDITION_SOUND_PROFILES.titanium;
}

export interface EvolutionAudioSchedule {
  /** Rewind duration in seconds (0 for standard forward evolution; ~1.65s for Celebrate Again). */
  rewindDurationSec: number;
  /** Total forward evolution duration in seconds (e.g. 7.8s). */
  forwardDurationSec: number;
  /** Normalized progress [0..1] where Material Transformation ignites directly on the rings (e.g. 0.30). */
  impactNorm: number;
  /** Normalized progress [0..1] where the Refractive Shockwave releases AFTER color reveal (e.g. 0.65). */
  rippleReleaseNorm: number;
  /** Normalized progress [0..1] where Phase 5 Final Settlement begins (e.g. 0.89). */
  resolveNorm: number;
}

const MUTE_STORAGE_KEY = "nhiczed:v1:audio-muted";

// Minimal valid 44-byte header + 160-sample silent 8kHz 8-bit mono PCM WAV (~20ms).
// Playing this once inside a direct user touchend/click gesture switches iOS Safari &
// Brave/Chrome WKWebView from AVAudioSessionCategoryAmbient (muted by side Silent switch)
// into AVAudioSessionCategoryPlayback so Web Audio plays audibly like YouTube/Spotify.
const SILENT_IOS_PLAYBACK_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

class CinematicSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetSendBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private reverbBuffer: AudioBuffer | null = null;
  private silentUnlockBuffer: AudioBuffer | null = null;
  private iosSessionAudioEl: HTMLAudioElement | null = null;
  private activeSessionGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private muted = false;
  private hasWarmedIOSHardware = false;
  private hasActivatedIOSPlaybackSession = false;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, nextMuted ? "1" : "0");
      } catch {
        // Ignore private browsing restriction
      }
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(nextMuted ? 0 : 1.0, now, 0.035);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Initializes & resumes the Web Audio mastering graph inside a direct user gesture.
   * iOS / iPadOS WebKit hardening:
   * - Sets navigator.audioSession.type = "playback" (iOS 17+ WebKit standard) so Web Audio
   *   is NOT silenced by the physical iPhone side ringer/silent switch.
   * - Plays a tiny silent WAV <audio> element once inside touchend/click to switch iOS 12–16
   *   & WKWebView browsers (Brave iOS / Chrome iOS) into AVAudioSessionCategoryPlayback.
   * - Resumes both "suspended" AND iOS-specific "interrupted" AudioContext states.
   * - Synchronously plays a 1-sample silent buffer inside the gesture to wake AVAudioSession.
   */
  public unlock(): boolean {
    if (typeof window === "undefined") return false;
    try {
      // 1. Official iOS 17+ Safari Audio Session API -> bypasses hardware ringer switch cleanly
      const navWithSession = navigator as Navigator & {
        audioSession?: { type: string };
      };
      if (navWithSession.audioSession && navWithSession.audioSession.type !== "playback") {
        try {
          navWithSession.audioSession.type = "playback";
        } catch {
          // Ignore if read-only in a specific browser
        }
      }

      // 2. Classic iOS 12–16 / WKWebView (Brave iOS, Chrome iOS) AVAudioSessionCategoryPlayback bridge
      if (
        (!this.hasActivatedIOSPlaybackSession ||
          (this.ctx !== null && this.ctx.state !== "running")) &&
        typeof Audio !== "undefined"
      ) {
        try {
          if (!this.iosSessionAudioEl) {
            const el = new Audio(SILENT_IOS_PLAYBACK_WAV_DATA_URI);
            el.preload = "auto";
            el.setAttribute("playsinline", "true");
            el.setAttribute("webkit-playsinline", "true");
            el.volume = 0.01;
            this.iosSessionAudioEl = el;
          }
          const playPromise = this.iosSessionAudioEl.play();
          if (playPromise && typeof playPromise.then === "function") {
            void playPromise
              .then(() => {
                this.hasActivatedIOSPlaybackSession = true;
              })
              .catch(() => {
                // Will retry automatically on next touchend/click gesture
              });
          } else {
            this.hasActivatedIOSPlaybackSession = true;
          }
        } catch {
          // Ignore if media playback restricted outside gesture
        }
      }

      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return false;

      if (!this.ctx) {
        this.ctx = new AudioCtor();
        this.buildMasteringGraph(this.ctx);
      }

      if (this.ctx.state !== "running") {
        void this.ctx.resume().catch(() => {
          // Ignore if invoked outside a user gesture
        });
      }

      // 3. Synchronously fire a 1-sample silent buffer inside the gesture to wake iOS audio graph
      if (!this.hasWarmedIOSHardware || this.ctx.state !== "running") {
        try {
          if (!this.silentUnlockBuffer) {
            this.silentUnlockBuffer = this.ctx.createBuffer(
              1,
              1,
              this.ctx.sampleRate || 44100
            );
          }
          const src = this.ctx.createBufferSource();
          src.buffer = this.silentUnlockBuffer;
          src.connect(this.ctx.destination);
          src.start(0);
          this.hasWarmedIOSHardware = true;
        } catch {
          // Ignore silent warm-up errors on locked contexts
        }
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Ensures a cue runs immediately if the AudioContext is already "running", or right
   * as soon as `ctx.resume()` resolves on a cold-start iOS tap so first-tap sounds never drop.
   */
  private withRunningContext(fn: (ctx: AudioContext) => void): void {
    if (this.muted) return;
    if (!this.ctx || !this.dryBus || !this.wetSendBus) {
      if (!this.unlock() || !this.ctx || !this.dryBus || !this.wetSendBus) {
        return;
      }
    }
    const ctx = this.ctx;
    if (ctx.state === "running") {
      fn(ctx);
      return;
    }
    void ctx
      .resume()
      .then(() => {
        if (!this.muted && this.ctx === ctx && ctx.state === "running") {
          fn(ctx);
        }
      })
      .catch(() => {
        // Ignore if browser blocked audio outside user gesture
      });
  }

  /**
   * Safe stereo panner helper: uses native StereoPannerNode when supported, or
   * gracefully falls back to a passthrough GainNode on older iOS WebKit builds.
   */
  private createSafePanner(
    ctx: AudioContext,
    initialPan = 0
  ): {
    node: AudioNode;
    setPan: (val: number, time?: number) => void;
    rampPan: (val: number, time: number) => void;
  } {
    if (typeof ctx.createStereoPanner === "function") {
      const p = this.track(ctx.createStereoPanner());
      p.pan.value = initialPan;
      return {
        node: p,
        setPan: (val, time) => {
          if (time !== undefined) p.pan.setValueAtTime(val, time);
          else p.pan.value = val;
        },
        rampPan: (val, time) => {
          p.pan.linearRampToValueAtTime(val, time);
        },
      };
    }
    const passthrough = this.track(ctx.createGain());
    passthrough.gain.value = 1;
    return {
      node: passthrough,
      setPan: () => {},
      rampPan: () => {},
    };
  }

  private buildMasteringGraph(ctx: AudioContext): void {
    // 1. Pre-generate stereo pink-tinted noise buffer (3 seconds)
    const sampleRate = ctx.sampleRate;
    const noiseLen = Math.floor(sampleRate * 3.0);
    const noiseBuf = ctx.createBuffer(2, noiseLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = noiseBuf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let seed = ch === 0 ? 13371 : 98213;
      for (let i = 0; i < noiseLen; i++) {
        seed = (seed * 16807) % 2147483647;
        const white = ((seed - 1) / 2147483646) * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.14) * 0.8;
      }
    }
    this.noiseBuffer = noiseBuf;

    // 2. Pre-generate lush dark studio hall impulse response (2.6 seconds, damped high frequencies)
    const irLen = Math.floor(sampleRate * 2.6);
    const irBuf = ctx.createBuffer(2, irLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = irBuf.getChannelData(ch);
      let lp = 0;
      let seed = ch === 0 ? 44119 : 71933;
      for (let i = 0; i < irLen; i++) {
        seed = (seed * 16807) % 2147483647;
        const white = ((seed - 1) / 2147483646) * 2 - 1;
        const progress = i / irLen;
        const decay = Math.pow(1 - progress, 2.8);
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * decay * 0.65;
      }
    }
    this.reverbBuffer = irBuf;

    // 3. Pro Mastering Chain:
    //    Sub-Rumble HPF -> Warm Presence EQ (clarity on phone/iPad/laptop speakers) ->
    //    Silky Air Shelf -> Clean Makeup Gain (+8.8 dB) -> Transparent Mastering Limiter -> Master Gain
    const hpf = ctx.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = 32;
    hpf.Q.value = 0.7;

    const presenceEq = ctx.createBiquadFilter();
    presenceEq.type = "peaking";
    presenceEq.frequency.value = 1500;
    presenceEq.Q.value = 0.9;
    presenceEq.gain.value = 2.8;

    const airShelf = ctx.createBiquadFilter();
    airShelf.type = "highshelf";
    airShelf.frequency.value = 5600;
    airShelf.gain.value = -1.2; // Keeps high chimes silky without harshness

    const makeupGain = ctx.createGain();
    makeupGain.gain.value = 2.75; // ~+8.8 dB clean level so audio is clear at 40-50% device volume

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4.5;
    limiter.knee.value = 8;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.14;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : 1.0;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 1.0;

    const wetSendBus = ctx.createGain();
    wetSendBus.gain.value = 0.42;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.reverbBuffer;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = "lowpass";
    wetFilter.frequency.value = 4000;

    dryBus.connect(hpf);
    wetSendBus.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(hpf);

    hpf.connect(presenceEq);
    presenceEq.connect(airShelf);
    airShelf.connect(makeupGain);
    makeupGain.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.dryBus = dryBus;
    this.wetSendBus = wetSendBus;
    this.masterGain = masterGain;
  }

  /**
   * Gracefully fades out and disconnects any currently playing sequence so audio
   * can never overlap, double-trigger, or leak resources on interruption or replay.
   */
  public stopActiveSequence(fadeSec = 0.14): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (this.activeSessionGain) {
      const oldSession = this.activeSessionGain;
      const oldNodes = this.activeNodes;
      this.activeSessionGain = null;
      this.activeNodes = [];

      try {
        oldSession.gain.cancelScheduledValues(now);
        oldSession.gain.setValueAtTime(
          Math.max(0.0001, oldSession.gain.value),
          now
        );
        oldSession.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
      } catch {
        // Ignore ramp errors on completed nodes
      }

      setTimeout(() => {
        for (const n of oldNodes) {
          try {
            if ("stop" in n && typeof (n as OscillatorNode).stop === "function") {
              (n as OscillatorNode).stop();
            }
          } catch {
            // Already stopped
          }
          try {
            n.disconnect();
          } catch {
            // Already disconnected
          }
        }
        try {
          oldSession.disconnect();
        } catch {
          // Ignore
        }
      }, Math.ceil((fadeSec + 0.08) * 1000));
    }
  }

  private track<T extends AudioNode>(node: T): T {
    this.activeNodes.push(node);
    return node;
  }

  /**
   * Schedules the complete, sample-accurate 6-stage cinematic soundscape synchronized
   * directly to the authoritative evolution timeline clock.
   */
  public playEvolutionSequence(
    targetEdition: SculptureEdition,
    schedule: EvolutionAudioSchedule
  ): void {
    if (!this.ctx || !this.dryBus || !this.wetSendBus || !this.noiseBuffer) {
      if (!this.unlock() || !this.ctx || !this.dryBus || !this.wetSendBus || !this.noiseBuffer) {
        return;
      }
    }
    const runSchedule = (ctx: AudioContext) => {
      if (!this.dryBus || !this.wetSendBus || !this.noiseBuffer) return;
      this.stopActiveSequence(0.12);
      this.scheduleEvolutionGraph(ctx, targetEdition, schedule);
    };

    if (this.ctx.state === "running") {
      runSchedule(this.ctx);
    } else {
      const targetCtx = this.ctx;
      void targetCtx
        .resume()
        .then(() => {
          if (this.ctx === targetCtx && targetCtx.state === "running") {
            runSchedule(targetCtx);
          }
        })
        .catch(() => {});
    }
  }

  private scheduleEvolutionGraph(
    ctx: AudioContext,
    targetEdition: SculptureEdition,
    schedule: EvolutionAudioSchedule
  ): void {
    if (!this.dryBus || !this.wetSendBus || !this.noiseBuffer) return;
    const profile = resolveSoundProfileForEdition(targetEdition);
    const t0 = ctx.currentTime + 0.02;

    // Dedicated session bus routed into dry + edition-specific reverb send
    const sessionGain = ctx.createGain();
    sessionGain.gain.setValueAtTime(1.0, t0);
    sessionGain.connect(this.dryBus);

    const sessionWet = this.track(ctx.createGain());
    sessionWet.gain.setValueAtTime(profile.reverbSend, t0);
    sessionGain.connect(sessionWet);
    sessionWet.connect(this.wetSendBus);

    this.activeSessionGain = sessionGain;
    this.activeNodes = [sessionWet];

    const forwardStart = t0 + schedule.rewindDurationSec;
    const impactTime = forwardStart + schedule.forwardDurationSec * schedule.impactNorm;
    const rippleTime =
      forwardStart + schedule.forwardDurationSec * schedule.rippleReleaseNorm;
    const resolveTime = forwardStart + schedule.forwardDurationSec * schedule.resolveNorm;
    const endTime = forwardStart + schedule.forwardDurationSec;

    // ------------------------------------------------------------------------
    // Optional Stage 0 (Celebrate Again): Smooth Reverse Metallic Rewind Swell
    // ------------------------------------------------------------------------
    if (schedule.rewindDurationSec > 0.1) {
      const rwDur = schedule.rewindDurationSec;
      const rwNoise = this.track(ctx.createBufferSource());
      rwNoise.buffer = this.noiseBuffer;
      rwNoise.loop = true;

      const rwFilter = this.track(ctx.createBiquadFilter());
      rwFilter.type = "bandpass";
      rwFilter.Q.value = 3.2;
      rwFilter.frequency.setValueAtTime(2400, t0);
      rwFilter.frequency.exponentialRampToValueAtTime(220, t0 + rwDur * 0.92);

      const rwGain = this.track(ctx.createGain());
      rwGain.gain.setValueAtTime(0.0001, t0);
      rwGain.gain.linearRampToValueAtTime(0.16, t0 + rwDur * 0.65);
      rwGain.gain.exponentialRampToValueAtTime(0.0001, t0 + rwDur);

      rwNoise.connect(rwFilter);
      rwFilter.connect(rwGain);
      rwGain.connect(sessionGain);
      rwNoise.start(t0);
      rwNoise.stop(t0 + rwDur + 0.05);

      // Reverse harmonic pitch glide downward into anticipation
      const rwOsc = this.track(ctx.createOscillator());
      rwOsc.type = "triangle";
      rwOsc.frequency.setValueAtTime(profile.rootHz * 2.5, t0);
      rwOsc.frequency.exponentialRampToValueAtTime(profile.rootHz, t0 + rwDur);

      const rwOscGain = this.track(ctx.createGain());
      rwOscGain.gain.setValueAtTime(0.0001, t0);
      rwOscGain.gain.linearRampToValueAtTime(0.08, t0 + rwDur * 0.55);
      rwOscGain.gain.exponentialRampToValueAtTime(0.0001, t0 + rwDur);

      rwOsc.connect(rwOscGain);
      rwOscGain.connect(sessionGain);
      rwOsc.start(t0);
      rwOsc.stop(t0 + rwDur + 0.05);
    }

    // ------------------------------------------------------------------------
    // Phase 1 & 2: Deep Atmospheric Anticipation + Continuous Energy Buildup Riser
    // ------------------------------------------------------------------------
    const buildupDur = Math.max(0.5, impactTime - forwardStart);

    // 1A: Deep atmospheric sub-drone anchoring anticipation
    const droneOsc = this.track(ctx.createOscillator());
    droneOsc.type = "sine";
    droneOsc.frequency.setValueAtTime(profile.rootHz * 0.5, forwardStart);
    droneOsc.frequency.linearRampToValueAtTime(
      profile.rootHz * 0.56,
      impactTime
    );

    const droneGain = this.track(ctx.createGain());
    droneGain.gain.setValueAtTime(0.0001, forwardStart);
    droneGain.gain.exponentialRampToValueAtTime(0.15, forwardStart + buildupDur * 0.45);
    droneGain.gain.linearRampToValueAtTime(0.24, impactTime - 0.04);
    droneGain.gain.exponentialRampToValueAtTime(0.0001, impactTime + 0.08);

    droneOsc.connect(droneGain);
    droneGain.connect(sessionGain);
    droneOsc.start(forwardStart);
    droneOsc.stop(impactTime + 0.12);

    // 1B: Layered harmonic tension riser (two stereo-spread detuned saw/triangle layers)
    const riserPans = [-0.45, 0.45];
    const riserDetunes = [-7, 7];
    for (let i = 0; i < 2; i++) {
      const osc = this.track(ctx.createOscillator());
      osc.type = i === 0 ? "sawtooth" : "triangle";
      osc.detune.value = riserDetunes[i];
      osc.frequency.setValueAtTime(profile.rootHz, forwardStart);
      osc.frequency.exponentialRampToValueAtTime(
        profile.rootHz * 2.0 * profile.harmonicRatio,
        impactTime
      );

      const lpf = this.track(ctx.createBiquadFilter());
      lpf.type = "lowpass";
      lpf.Q.value = 3.8;
      lpf.frequency.setValueAtTime(160, forwardStart);
      lpf.frequency.exponentialRampToValueAtTime(3400, impactTime);

      const g = this.track(ctx.createGain());
      g.gain.setValueAtTime(0.0001, forwardStart);
      g.gain.exponentialRampToValueAtTime(0.045, forwardStart + buildupDur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.135, impactTime - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, impactTime + 0.06);

      const pan = this.createSafePanner(ctx, riserPans[i]);

      osc.connect(lpf);
      lpf.connect(g);
      g.connect(pan.node);
      pan.node.connect(sessionGain);

      osc.start(forwardStart);
      osc.stop(impactTime + 0.1);
    }

    // 2B: Filtered metallic air riser building straight into impact
    const riseNoise = this.track(ctx.createBufferSource());
    riseNoise.buffer = this.noiseBuffer;
    riseNoise.loop = true;

    const riseBp = this.track(ctx.createBiquadFilter());
    riseBp.type = "bandpass";
    riseBp.Q.value = 2.4;
    riseBp.frequency.setValueAtTime(240, forwardStart + buildupDur * 0.25);
    riseBp.frequency.exponentialRampToValueAtTime(4200, impactTime);

    const riseNoiseGain = this.track(ctx.createGain());
    riseNoiseGain.gain.setValueAtTime(0.0001, forwardStart);
    riseNoiseGain.gain.linearRampToValueAtTime(0.02, forwardStart + buildupDur * 0.45);
    riseNoiseGain.gain.exponentialRampToValueAtTime(0.22, impactTime - 0.02);
    riseNoiseGain.gain.exponentialRampToValueAtTime(0.0001, impactTime + 0.05);

    riseNoise.connect(riseBp);
    riseBp.connect(riseNoiseGain);
    riseNoiseGain.connect(sessionGain);
    riseNoise.start(forwardStart);
    riseNoise.stop(impactTime + 0.08);

    // ------------------------------------------------------------------------
    // Phase 3: Powerful, Cleanly Controlled Transformation Impact (Synchronized at impactTime)
    // ------------------------------------------------------------------------
    // 3A: Deep cinematic sub-bass drop
    const subOsc = this.track(ctx.createOscillator());
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(profile.impactSubStartHz, impactTime);
    subOsc.frequency.exponentialRampToValueAtTime(
      profile.impactSubEndHz,
      impactTime + 0.85
    );

    const subGain = this.track(ctx.createGain());
    subGain.gain.setValueAtTime(0.0001, impactTime);
    subGain.gain.linearRampToValueAtTime(0.46, impactTime + 0.014);
    subGain.gain.exponentialRampToValueAtTime(0.14, impactTime + 0.45);
    subGain.gain.exponentialRampToValueAtTime(0.0001, impactTime + 1.55);

    subOsc.connect(subGain);
    subGain.connect(sessionGain);
    subOsc.start(impactTime);
    subOsc.stop(impactTime + 1.6);

    // 3B: Crisp FM metallic strike transient
    const fmCarrier = this.track(ctx.createOscillator());
    const fmMod = this.track(ctx.createOscillator());
    const fmModGain = this.track(ctx.createGain());
    fmCarrier.type = "sine";
    fmMod.type = "sine";
    fmCarrier.frequency.setValueAtTime(profile.rootHz * 4, impactTime);
    fmMod.frequency.setValueAtTime(
      profile.rootHz * 4 * profile.metallicRatio,
      impactTime
    );
    fmModGain.gain.setValueAtTime(profile.rootHz * 5.2, impactTime);
    fmModGain.gain.exponentialRampToValueAtTime(10, impactTime + 0.55);

    const strikeGain = this.track(ctx.createGain());
    strikeGain.gain.setValueAtTime(0.0001, impactTime);
    strikeGain.gain.linearRampToValueAtTime(0.22, impactTime + 0.008);
    strikeGain.gain.exponentialRampToValueAtTime(0.0001, impactTime + 1.15);

    fmMod.connect(fmModGain);
    fmModGain.connect(fmCarrier.frequency);
    fmCarrier.connect(strikeGain);
    strikeGain.connect(sessionGain);
    fmMod.start(impactTime);
    fmCarrier.start(impactTime);
    fmMod.stop(impactTime + 1.2);
    fmCarrier.stop(impactTime + 1.2);

    // 3C: Short wide atmospheric energy burst
    const burstNoise = this.track(ctx.createBufferSource());
    burstNoise.buffer = this.noiseBuffer;
    const burstLp = this.track(ctx.createBiquadFilter());
    burstLp.type = "lowpass";
    burstLp.frequency.setValueAtTime(4800, impactTime);
    burstLp.frequency.exponentialRampToValueAtTime(380, impactTime + 0.9);

    const burstGain = this.track(ctx.createGain());
    burstGain.gain.setValueAtTime(0.0001, impactTime);
    burstGain.gain.linearRampToValueAtTime(0.28, impactTime + 0.016);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, impactTime + 1.05);

    burstNoise.connect(burstLp);
    burstLp.connect(burstGain);
    burstGain.connect(sessionGain);
    burstNoise.start(impactTime);
    burstNoise.stop(impactTime + 1.1);

    // ------------------------------------------------------------------------
    // Phase 4 (rippleTime -> resolveTime): Post-Reveal Refractive Shockwave Spatial Release
    // Fires ONLY after the rings have revealed their new color (zero premature audio cues!).
    // ------------------------------------------------------------------------
    const rippleDur = Math.max(1.0, resolveTime - rippleTime);

    // 4A: Clean crystalline spatial energy-release pulse (distinct from Phase 2 sub-bass impact)
    const releaseOsc = this.track(ctx.createOscillator());
    releaseOsc.type = "sine";
    releaseOsc.frequency.setValueAtTime(profile.rootHz * 3.0, rippleTime);
    releaseOsc.frequency.exponentialRampToValueAtTime(
      profile.rootHz * 2.0,
      rippleTime + 0.55
    );

    const releaseGain = this.track(ctx.createGain());
    releaseGain.gain.setValueAtTime(0.0001, rippleTime);
    releaseGain.gain.linearRampToValueAtTime(0.14, rippleTime + 0.022);
    releaseGain.gain.exponentialRampToValueAtTime(0.0001, rippleTime + 0.95);

    releaseOsc.connect(releaseGain);
    releaseGain.connect(sessionGain);
    releaseOsc.start(rippleTime);
    releaseOsc.stop(rippleTime + 1.0);

    // 4B: Expanding Spatial Optical Wave Whoosh tracking the screen-space shockwave dissipation
    const rippleNoise = this.track(ctx.createBufferSource());
    rippleNoise.buffer = this.noiseBuffer;
    rippleNoise.loop = true;

    const rippleBp = this.track(ctx.createBiquadFilter());
    rippleBp.type = "bandpass";
    rippleBp.Q.value = 3.6;
    rippleBp.frequency.setValueAtTime(2200, rippleTime + 0.015);
    rippleBp.frequency.exponentialRampToValueAtTime(260, resolveTime);

    const ripplePan = this.createSafePanner(ctx, 0.42);
    ripplePan.setPan(0.42, rippleTime);
    ripplePan.rampPan(-0.42, resolveTime);

    const rippleGain = this.track(ctx.createGain());
    rippleGain.gain.setValueAtTime(0.0001, rippleTime);
    rippleGain.gain.linearRampToValueAtTime(0.19, rippleTime + 0.11);
    rippleGain.gain.exponentialRampToValueAtTime(0.045, rippleTime + rippleDur * 0.62);
    rippleGain.gain.exponentialRampToValueAtTime(0.0001, resolveTime + 0.22);

    rippleNoise.connect(rippleBp);
    rippleBp.connect(ripplePan.node);
    ripplePan.node.connect(rippleGain);
    rippleGain.connect(sessionGain);
    rippleNoise.start(rippleTime);
    rippleNoise.stop(resolveTime + 0.28);

    // ------------------------------------------------------------------------
    // Phase 2-3 (impactTime -> rippleTime): Continuous Material Transformation Texture on the Rings
    // ------------------------------------------------------------------------
    const evolveDur = Math.max(0.8, rippleTime - impactTime);

    const texNoise = this.track(ctx.createBufferSource());
    texNoise.buffer = this.noiseBuffer;
    texNoise.loop = true;

    const texFilter = this.track(ctx.createBiquadFilter());
    texFilter.type = "bandpass";
    texFilter.Q.value = profile.id === "crystal" ? 8.5 : 4.2;
    texFilter.frequency.setValueAtTime(profile.evolveFilterLowHz, impactTime + 0.08);
    texFilter.frequency.exponentialRampToValueAtTime(
      profile.evolveFilterHighHz,
      impactTime + evolveDur * 0.68
    );
    texFilter.frequency.exponentialRampToValueAtTime(
      profile.evolveFilterLowHz * 1.5,
      rippleTime + 0.25
    );

    const texPan = this.createSafePanner(ctx, -0.48);
    texPan.setPan(-0.48, impactTime);
    texPan.rampPan(0.48, rippleTime);

    const texGain = this.track(ctx.createGain());
    texGain.gain.setValueAtTime(0.0001, impactTime);
    texGain.gain.linearRampToValueAtTime(0.14, impactTime + 0.3);
    texGain.gain.linearRampToValueAtTime(0.11, rippleTime - 0.18);
    texGain.gain.exponentialRampToValueAtTime(0.0001, rippleTime + 0.35);

    texNoise.connect(texFilter);
    texFilter.connect(texPan.node);
    texPan.node.connect(texGain);
    texGain.connect(sessionGain);
    texNoise.start(impactTime);
    texNoise.stop(rippleTime + 0.4);

    // Evolving harmonic shimmer voice following the metallic reconstruction directly into ripple release
    const evolveOsc = this.track(ctx.createOscillator());
    evolveOsc.type = "sine";
    evolveOsc.frequency.setValueAtTime(profile.rootHz * 2, impactTime + 0.1);
    evolveOsc.frequency.exponentialRampToValueAtTime(
      profile.rootHz * 2 * profile.harmonicRatio,
      rippleTime
    );

    const evolveGain = this.track(ctx.createGain());
    evolveGain.gain.setValueAtTime(0.0001, impactTime + 0.08);
    evolveGain.gain.linearRampToValueAtTime(0.115, impactTime + evolveDur * 0.5);
    evolveGain.gain.exponentialRampToValueAtTime(0.0001, rippleTime + 0.45);

    evolveOsc.connect(evolveGain);
    evolveGain.connect(sessionGain);
    evolveOsc.start(impactTime + 0.08);
    evolveOsc.stop(rippleTime + 0.5);

    // ------------------------------------------------------------------------
    // Phase 5: Final Material Resolution (Lush Consonant Harmonic Release)
    // ------------------------------------------------------------------------
    const resRatios =
      profile.id === "anniversary" ? [1, 1.5, 2, 3] : [1, 1.5, 2];
    const resPans = [-0.38, 0.38, 0, -0.18];

    for (let i = 0; i < resRatios.length; i++) {
      const osc = this.track(ctx.createOscillator());
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(profile.rootHz * 2 * resRatios[i], resolveTime);

      const g = this.track(ctx.createGain());
      const peakAmp = i === 0 ? 0.115 : 0.08;
      g.gain.setValueAtTime(0.0001, resolveTime);
      g.gain.linearRampToValueAtTime(peakAmp, resolveTime + 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, endTime + 1.45);

      const p = this.createSafePanner(ctx, resPans[i] ?? 0);

      osc.connect(g);
      g.connect(p.node);
      p.node.connect(sessionGain);
      osc.start(resolveTime);
      osc.stop(endTime + 1.55);
    }
  }

  /**
   * Phase 6: Restrained Luxury Audio Signature Synchronized Exactly to the Milestone Number Reveal (13 -> 14th).
   */
  public playMilestoneRevealSignature(edition: SculptureEdition): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const profile = resolveSoundProfileForEdition(edition);
      const t = ctx.currentTime + 0.015;

      const baseFreq = profile.rootHz * 4 * profile.chimeScale;
      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(1, t);
      voiceGain.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.46, t);
      voiceGain.connect(wet);
      wet.connect(this.wetSendBus);

      // Warm resonant foundation + delicate fifth harmonic bloom (zero arcade-beep harshness)
      const tones = [
        { freq: baseFreq, amp: 0.11, delay: 0, dur: 1.9 },
        { freq: baseFreq * 1.5, amp: 0.078, delay: 0.08, dur: 2.1 },
        { freq: baseFreq * 2.0, amp: 0.046, delay: 0.16, dur: 1.8 },
      ];

      for (const tone of tones) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(tone.freq, t + tone.delay);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + tone.delay);
        g.gain.linearRampToValueAtTime(tone.amp, t + tone.delay + 0.024);
        g.gain.exponentialRampToValueAtTime(0.0001, t + tone.delay + tone.dur);

        osc.connect(g);
        g.connect(voiceGain);
        osc.start(t + tone.delay);
        osc.stop(t + tone.delay + tone.dur + 0.05);
      }
    });
  }

  /**
   * Subtle tactile horological click + damped metallic resonance when selecting a color swatch.
   */
  public playSwatchSelect(slotIndex = 0): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const t = ctx.currentTime + 0.005;
      // Restrained pentatonic luxury chime cluster across the 6 swatches
      const pitchTable = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25];
      const freq = pitchTable[Math.abs(slotIndex) % pitchTable.length];

      const voice = ctx.createGain();
      voice.gain.setValueAtTime(1.0, t);
      voice.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.32, t);
      voice.connect(wet);
      wet.connect(this.wetSendBus);

      // Micro tactile mechanical detent transient
      const clickOsc = ctx.createOscillator();
      clickOsc.type = "triangle";
      clickOsc.frequency.setValueAtTime(1480, t);
      clickOsc.frequency.exponentialRampToValueAtTime(420, t + 0.022);

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime(0.0001, t);
      clickGain.gain.linearRampToValueAtTime(0.072, t + 0.003);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);

      clickOsc.connect(clickGain);
      clickGain.connect(voice);
      clickOsc.start(t);
      clickOsc.stop(t + 0.035);

      // Warm muted harmonic shimmer tail
      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = "sine";
      bodyOsc.frequency.setValueAtTime(freq, t);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, t);
      bodyGain.gain.linearRampToValueAtTime(0.095, t + 0.012);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

      bodyOsc.connect(bodyGain);
      bodyGain.connect(voice);
      bodyOsc.start(t);
      bodyOsc.stop(t + 0.32);
    });
  }

  /**
   * Refined confirmation swell bridging smoothly from the Guess overlay into Phase 1 Awakening.
   */
  public playGuessConfirm(): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const t = ctx.currentTime + 0.008;

      const voice = ctx.createGain();
      voice.gain.setValueAtTime(1.0, t);
      voice.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.44, t);
      voice.connect(wet);
      wet.connect(this.wetSendBus);

      // Smooth open-fifth confirmation resonance that hands off cleanly into the evolution sub-drone
      const intervals = [
        { freq: 220.0, amp: 0.11, delay: 0, dur: 0.92 },
        { freq: 329.63, amp: 0.082, delay: 0.045, dur: 0.95 },
        { freq: 440.0, amp: 0.056, delay: 0.095, dur: 0.86 },
      ];

      for (const item of intervals) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(item.freq, t + item.delay);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + item.delay);
        g.gain.linearRampToValueAtTime(item.amp, t + item.delay + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + item.delay + item.dur);

        osc.connect(g);
        g.connect(voice);
        osc.start(t + item.delay);
        osc.stop(t + item.delay + item.dur + 0.06);
      }
    });
  }

  /**
   * Restrained tonal accent accompanying the Guess Result inside the Celebration Modal.
   * - Correct: luminous consonant harmonic bloom synchronized to the revealed edition.
   * - Incorrect: warm, calm, neutral velvet resolution (never a harsh buzzer or failure cue).
   */
  public playGuessResultCue(
    edition: SculptureEdition,
    isCorrect: boolean
  ): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const profile = resolveSoundProfileForEdition(edition);
      const t = ctx.currentTime + 0.02;

      const voice = ctx.createGain();
      voice.gain.setValueAtTime(1.0, t);
      voice.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(isCorrect ? 0.5 : 0.36, t);
      voice.connect(wet);
      wet.connect(this.wetSendBus);

      if (isCorrect) {
        const root = profile.rootHz * 4 * profile.chimeScale;
        const chord = [
          { freq: root, amp: 0.092, delay: 0, dur: 1.55 },
          { freq: root * 1.25, amp: 0.072, delay: 0.07, dur: 1.65 },
          { freq: root * 1.5, amp: 0.082, delay: 0.14, dur: 1.8 },
          { freq: root * 2.25, amp: 0.044, delay: 0.21, dur: 1.75 },
        ];
        for (const note of chord) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(note.freq, t + note.delay);

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t + note.delay);
          g.gain.linearRampToValueAtTime(note.amp, t + note.delay + 0.028);
          g.gain.exponentialRampToValueAtTime(0.0001, t + note.delay + note.dur);

          osc.connect(g);
          g.connect(voice);
          osc.start(t + note.delay);
          osc.stop(t + note.delay + note.dur + 0.06);
        }
      } else {
        const root = profile.rootHz * 3;
        const lpf = ctx.createBiquadFilter();
        lpf.type = "lowpass";
        lpf.frequency.value = 1500;
        lpf.connect(voice);

        const notes = [
          { freq: root * 1.125, amp: 0.072, delay: 0, dur: 0.72 },
          { freq: root, amp: 0.084, delay: 0.13, dur: 1.15 },
        ];
        for (const note of notes) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(note.freq, t + note.delay);

          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t + note.delay);
          g.gain.linearRampToValueAtTime(note.amp, t + note.delay + 0.035);
          g.gain.exponentialRampToValueAtTime(0.0001, t + note.delay + note.dur);

          osc.connect(g);
          g.connect(lpf);
          osc.start(t + note.delay);
          osc.stop(t + note.delay + note.dur + 0.06);
        }
      }
    });
  }

  /**
   * Optional restrained metallic resonance for the initial website entrance.
   * Plays ONLY if the AudioContext is already permitted/running and audio is unmuted —
   * never forces autoplay or shows activation prompts.
   */
  public playEntranceResonance(edition: SculptureEdition): void {
    if (this.muted || !this.ctx || !this.dryBus || !this.wetSendBus) return;
    if (this.ctx.state !== "running") return;

    const ctx = this.ctx;
    const profile = resolveSoundProfileForEdition(edition);
    const t = ctx.currentTime + 0.04;

    const voice = ctx.createGain();
    voice.gain.setValueAtTime(1.0, t);
    voice.connect(this.dryBus);

    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.42, t);
    voice.connect(wet);
    wet.connect(this.wetSendBus);

    const tones = [
      { freq: profile.rootHz * 1.0, amp: 0.032, delay: 0.0, dur: 2.4 },
      { freq: profile.rootHz * 2.0, amp: 0.022, delay: 0.35, dur: 2.1 },
      { freq: profile.rootHz * 3.0, amp: 0.014, delay: 0.75, dur: 1.8 },
    ];

    for (const item of tones) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(item.freq, t + item.delay);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + item.delay);
      g.gain.linearRampToValueAtTime(item.amp, t + item.delay + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, t + item.delay + item.dur);

      osc.connect(g);
      g.connect(voice);
      osc.start(t + item.delay);
      osc.stop(t + item.delay + item.dur + 0.08);
    }
  }

  /**
   * Subtle, intimate metallic ring resonance when clicking NHIC, ZED, or & in the wordmark.
   */
  public playRingTouchChime(
    target: "zed" | "nhic" | "both",
    edition: SculptureEdition
  ): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const profile = resolveSoundProfileForEdition(edition);
      const t = ctx.currentTime + 0.008;

      const voice = ctx.createGain();
      voice.gain.setValueAtTime(1.0, t);
      voice.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.48, t);
      voice.connect(wet);
      wet.connect(this.wetSendBus);

      const notes =
        target === "zed"
          ? [
              { freq: profile.rootHz * 2.0, amp: 0.092, delay: 0, dur: 1.45 },
              { freq: profile.rootHz * 3.0, amp: 0.056, delay: 0.05, dur: 1.35 },
            ]
          : target === "nhic"
            ? [
                { freq: profile.rootHz * 3.0, amp: 0.084, delay: 0, dur: 1.45 },
                { freq: profile.rootHz * 4.5, amp: 0.048, delay: 0.05, dur: 1.35 },
              ]
            : [
                { freq: profile.rootHz * 2.0, amp: 0.078, delay: 0, dur: 1.6 },
                { freq: profile.rootHz * 3.0, amp: 0.068, delay: 0.06, dur: 1.6 },
                { freq: profile.rootHz * 4.0, amp: 0.048, delay: 0.12, dur: 1.5 },
              ];

      for (const item of notes) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(item.freq, t + item.delay);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + item.delay);
        g.gain.linearRampToValueAtTime(item.amp, t + item.delay + 0.035);
        g.gain.exponentialRampToValueAtTime(0.0001, t + item.delay + item.dur);

        osc.connect(g);
        g.connect(voice);
        osc.start(t + item.delay);
        osc.stop(t + item.delay + item.dur + 0.06);
      }
    });
  }

  /**
   * Whisper-subtle tactile harmonic cue when switching between Dark and Light mode.
   */
  public playThemeToggleChime(nextTheme: "dark" | "light"): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const t = ctx.currentTime + 0.006;
      const voice = ctx.createGain();
      voice.gain.setValueAtTime(1, t);
      voice.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.32, t);
      voice.connect(wet);
      wet.connect(this.wetSendBus);

      const startHz = nextTheme === "light" ? 440 : 523.25;
      const endHz = nextTheme === "light" ? 587.33 : 392.0;

      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(startHz, t);
      osc.frequency.exponentialRampToValueAtTime(endHz, t + 0.14);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc.connect(g);
      g.connect(voice);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  /**
   * Poised, non-spoiler harmonic bell chime played when a live visitor watches the
   * countdown cross 12:00:00 AM into a new Monthsary or Anniversary Day.
   */
  public playMidnightArrivalChime(): void {
    if (this.muted || !this.ctx || !this.dryBus || !this.wetSendBus) return;
    if (this.ctx.state !== "running") return;

    const ctx = this.ctx;
    const t = ctx.currentTime + 0.02;

    const voice = ctx.createGain();
    voice.gain.setValueAtTime(1.0, t);
    voice.connect(this.dryBus);

    const wet = ctx.createGain();
    wet.gain.setValueAtTime(0.56, t);
    voice.connect(wet);
    wet.connect(this.wetSendBus);

    // Pure open-fifth + octave celestial midnight cadence (A3 -> E4 -> A4 -> E5)
    const tones = [
      { freq: 220.0, amp: 0.068, delay: 0.0, dur: 2.3 },
      { freq: 329.63, amp: 0.058, delay: 0.09, dur: 2.4 },
      { freq: 440.0, amp: 0.052, delay: 0.19, dur: 2.5 },
      { freq: 659.25, amp: 0.028, delay: 0.31, dur: 2.2 },
    ];

    for (const item of tones) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(item.freq, t + item.delay);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + item.delay);
      g.gain.linearRampToValueAtTime(item.amp, t + item.delay + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, t + item.delay + item.dur);

      osc.connect(g);
      g.connect(voice);
      osc.start(t + item.delay);
      osc.stop(t + item.delay + item.dur + 0.08);
    }
  }

  /**
   * Whisper-quiet horological tick when tapping the countdown to peek at total Days Together.
   */
  public playSubtlePeekTick(): void {
    this.withRunningContext((ctx) => {
      if (!this.dryBus || !this.wetSendBus) return;
      const t = ctx.currentTime + 0.004;

      const voice = ctx.createGain();
      voice.gain.setValueAtTime(1.0, t);
      voice.connect(this.dryBus);

      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.24, t);
      voice.connect(wet);
      wet.connect(this.wetSendBus);

      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, t);
      osc.frequency.exponentialRampToValueAtTime(523.25, t + 0.12);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.058, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

      osc.connect(g);
      g.connect(voice);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }
}

export const cinematicAudio = new CinematicSoundEngine();
