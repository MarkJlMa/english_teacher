export type MouthFrame = 'closed' | 'open' | 'wide' | 'round';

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
  mouth: MouthFrame;
  blinkOpacity: number;
  breathY: number;
  headX: number;
  midX: number;
  midY: number;
  nearX: number;
  nearY: number;
  glowOpacity: number;
  active: boolean;
}

function mouthForWord(word: string): MouthFrame {
  const clean = word.replace(/[^a-z]/gi, '');
  if (!clean) return 'closed';
  if (/[ou]/i.test(clean)) return 'round';
  if (/a/i.test(clean)) return 'wide';
  return 'open';
}

function wordWeights(text: string): number[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => 240 + Math.min(word.replace(/[^a-z]/gi, '').length, 10) * 24);
}

/** Determines the mouth viseme approximation from estimated speech timing. */
export function mouthFrameFor(input: Pick<PresenceInput, 'speaking' | 'speakingText' | 'elapsedMs'>): MouthFrame {
  if (!input.speaking || !input.speakingText?.trim()) return 'closed';
  const weights = wordWeights(input.speakingText);
  if (!weights.length) return 'closed';
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const scale = Math.max(total, Math.min(14000, Math.max(1200, weights.length * 420))) / total;
  const words = input.speakingText.trim().split(/\s+/);
  let elapsed = input.elapsedMs;
  for (let index = 0; index < weights.length; index += 1) {
    const duration = weights[index]! * scale;
    if (elapsed < duration) {
      const ratio = elapsed / duration;
      if (ratio < 0.18 || ratio > 0.88) return 'closed';
      return mouthForWord(words[index] ?? '');
    }
    elapsed -= duration;
  }
  return 'closed';
}

function blinkAmount(t: number, speaking: boolean): number {
  const period = speaking ? 6800 : 4200;
  const phase = t % period;
  const duration = 170;
  if (phase > duration) return 0;
  return Math.sin((phase / duration) * Math.PI);
}

export function computePresenceFrame(input: PresenceInput): PresenceFrame {
  const active = input.assetReady && !input.reducedMotion;
  const t = input.elapsedMs;
  if (!active) {
    return {
      mouth: 'closed',
      blinkOpacity: 0,
      breathY: 0,
      headX: 0,
      midX: 0,
      midY: 0,
      nearX: 0,
      nearY: 0,
      glowOpacity: 0.2,
      active: false,
    };
  }
  const speaking = input.speaking;
  const px = Math.max(-1, Math.min(1, input.pointerX));
  const py = Math.max(-1, Math.min(1, input.pointerY));
  return {
    mouth: mouthFrameFor(input),
    blinkOpacity: blinkAmount(t, speaking),
    breathY: Math.sin(t / (speaking ? 900 : 1800)) * (speaking ? 1.2 : 2.4),
    headX: Math.sin(t / (speaking ? 1400 : 3100)) * (speaking ? 2.2 : 1.6),
    midX: px * 3,
    midY: py * 2,
    nearX: px * 8,
    nearY: py * 5,
    glowOpacity: 0.2 + 0.07 * Math.sin(t / 2600),
    active: true,
  };
}
