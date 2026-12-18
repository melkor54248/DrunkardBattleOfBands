// Character intent comes from the existing sprite provenance, not appearance/name guesses.
export const VILLAIN_VOICE_PROFILES = {
  DISCO: { grunt: 'male', rusher: 'female', bruiser: 'male', guard: 'female', flanker: 'male', miniboss: 'female', boss: 'male' },
  'SYNTH-POP': { grunt: 'female', rusher: 'male', bruiser: 'female', guard: 'neutral', flanker: 'female', miniboss: 'male', boss: 'female' },
  EDM: { grunt: 'neutral', rusher: 'female', bruiser: 'male', guard: 'male', flanker: 'female', miniboss: 'female', boss: 'male' },
  'GREEK POP': { grunt: 'male', rusher: 'female', bruiser: 'male', guard: 'female', flanker: 'male', miniboss: 'male', boss: 'male' },
};

export function villainPainProfile(genre, kind) {
  if (!Object.hasOwn(VILLAIN_VOICE_PROFILES, genre) || !Object.hasOwn(VILLAIN_VOICE_PROFILES[genre], kind)) {
    throw new RangeError(`Unknown villain voice profile: ${genre}/${kind}`);
  }
  return VILLAIN_VOICE_PROFILES[genre][kind];
}
