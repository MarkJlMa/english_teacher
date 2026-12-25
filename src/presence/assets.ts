export interface PatchRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PersonaAssets {
  cutout: string;
  mouthOpen: string;
  mouthWide: string;
  mouthRound: string;
  eyesBlink: string;
  mouthRect: PatchRect;
  eyesRect: PatchRect;
}

export interface SceneAssets {
  far: string;
  mid: string;
  near: string;
}

/** Percentages are relative to the 1024x1024 cutout baseline. */
const PERSONA_ASSETS: Record<string, PersonaAssets> = {
  female: {
    cutout: '/assets/presence/female-cutout.png',
    mouthOpen: '/assets/presence/female-mouth-open.png',
    mouthWide: '/assets/presence/female-mouth-wide.png',
    mouthRound: '/assets/presence/female-mouth-round.png',
    eyesBlink: '/assets/presence/female-eyes-blink.png',
    mouthRect: { left: 41.5, top: 34.67, width: 16.6, height: 8.3 },
    eyesRect: { left: 38.09, top: 24.41, width: 23.44, height: 7.32 },
  },
  male: {
    cutout: '/assets/presence/male-cutout.png',
    mouthOpen: '/assets/presence/male-mouth-open.png',
    mouthWide: '/assets/presence/male-mouth-wide.png',
    mouthRound: '/assets/presence/male-mouth-round.png',
    eyesBlink: '/assets/presence/male-eyes-blink.png',
    mouthRect: { left: 41.02, top: 41.02, width: 17.58, height: 9.28 },
    eyesRect: { left: 36.62, top: 28.81, width: 26.37, height: 8.3 },
  },
};

const SCENE_IDS = ['cafe-order', 'hotel-checkin', 'job-interview', 'business-meeting'] as const;

export function personaAssetsFor(personaId: string | null): PersonaAssets | null {
  if (!personaId) return null;
  return PERSONA_ASSETS[personaId] ?? PERSONA_ASSETS.female ?? null;
}

export function sceneAssetsFor(scenarioId: string | null): SceneAssets | null {
  if (!scenarioId || !(SCENE_IDS as readonly string[]).includes(scenarioId)) return null;
  return {
    far: `/assets/scenes/${scenarioId}-far.webp`,
    mid: `/assets/scenes/${scenarioId}-mid.webp`,
    near: `/assets/scenes/${scenarioId}-near.webp`,
  };
}

export function presenceAssetUrls(personaId: string | null, scenarioId: string | null): string[] {
  const persona = personaAssetsFor(personaId);
  const scene = sceneAssetsFor(scenarioId);
  return [
    ...(persona
      ? [persona.cutout, persona.mouthOpen, persona.mouthWide, persona.mouthRound, persona.eyesBlink]
      : []),
    ...(scene ? [scene.far, scene.mid, scene.near] : []),
  ];
}
