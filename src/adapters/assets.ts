import type { Persona } from '../session/types.ts';

const PORTRAITS: Record<string, string> = {
  female: '/assets/teacher-female.png',
  male: '/assets/teacher-male.png',
};

export function personaPortrait(persona: Pick<Persona, 'id' | 'image'> | null | undefined): string {
  if (persona?.image) return persona.image;
  return PORTRAITS[persona?.id ?? 'female'] ?? PORTRAITS.female!;
}
