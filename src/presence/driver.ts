export interface PresenceInput {
  speaking: boolean;
  speakingText: string | null;
  reducedMotion: boolean;
  assetReady: boolean;
  elapsedMs: number;
  pointerX: number;
  pointerY: number;
}

export interface PresenceFrame {
  /** Continuous opacity of the single soft mouth-open patch, not a discrete frame switch. */
  mouthOpacity: number;
  mouthScaleY: number;
  blinkOpacity: number;
  breathY: number;
  headX: number;
  headY: number;
  midX: number;
  midY: number;
  nearX: number;
  nearY: number;
  glowOpacity: number;
  active: boolean;
}

function estimateSpeechMs(text: string | null): number {
  const words = text?.trim().split(/\s+/).filter(Boolean).length ?? 0;
  return Math.min(14000, Math.max(1200, words * 420));
}

function smoothEnvelope(progress: number): number {
  if (progress <= 0 || progress >= 1) return 0;
  const fadeIn = Math.min(1, progress / 0.08);
  const fadeOut = Math.min(1, (1 - progress) / 0.12);
  return fadeIn * fadeOut;
}

/**
 * Soft continuous lip movement driven by speech cadence rather than hard frame switching.
 * Browser TTS provides no phoneme timestamps, so exaggerated discrete mouth shapes look
 * visibly synthetic; subtle continuous motion plus head and breathing cues reads more naturally.
 */
export function mouthIntensityFor(input: Pick<PresenceInput, 'speaking' | 'speakingText' | 'elapsedMs'>): number {
  if (!input.speaking || !input.speakingText?.trim()) return 0;
  const duration = estimateSpeechMs(input.speakingText);
  const envelope = smoothEnvelope(input.elapsedMs / duration);
  if (envelope <= 0) return 0;
  const t = input.elapsedMs;
  const phrase = 0.5 + 0.5 * Math.sin(t * 0.0042);
  const syllable = 0.5 + 0.5 * Math.sin(t * 0.019);
  return envelope * (0.42 + 0.35 * phrase + 0.23 * syllable);
}

function blinkAmount(t: number, speaking: boolean): number {
  const period = speaking ? 7200 : 5200;
  const phase = t % period;
  const duration = 220;
  if (phase > duration) return 0;
  return Math.sin((phase / duration) * Math.PI) * 0.85;
}

export function computePresenceFrame(input: PresenceInput): PresenceFrame {
  const active = input.assetReady && !input.reducedMotion;
  const t = input.elapsedMs;
  if (!active) {
    return {
      mouthOpacity: 0,
      mouthScaleY: 1,
      blinkOpacity: 0,
      breathY: 0,
      headX: 0,
      headY: 0,
      midX: 0,
      midY: 0,
      nearX: 0,
      nearY: 0,
      glowOpacity: 0.2,
      active: false,
    };
  }
  const speaking = input.speaking;
  const intensity = mouthIntensityFor(input);
  const px = Math.max(-1, Math.min(1, input.pointerX));
  const py = Math.max(-1, Math.min(1, input.pointerY));
  return {
    mouthOpacity: intensity * 0.48,
    mouthScaleY: 0.96 + intensity * 0.07,
    blinkOpacity: blinkAmount(t, speaking),
    breathY: Math.sin(t / (speaking ? 1100 : 1900)) * (speaking ? 1 : 2.2),
    headX: Math.sin(t / (speaking ? 2200 : 3400)) * (speaking ? 1.8 : 1.2),
    headY: speaking ? Math.sin(t / 1500) * 2.4 + intensity * 1.2 : Math.sin(t / 2100) * 1.2,
    midX: px * 3,
    midY: py * 2,
    nearX: px * 8,
    nearY: py * 5,
    glowOpacity: 0.2 + 0.07 * Math.sin(t / 2600),
    active: true,
  };
}
