export const SFX_BUDGET = { encodedBytes: 1024 * 1024, decodedBytes: 8 * 1024 * 1024, voices: 8, fetches: 2, sampleSeconds: 1.2 };
export const SFX_ASSETS = {
  'hit-light-a': "./public/assets/sfx/hit-light-a.mp3", 'hit-light-b': "./public/assets/sfx/hit-light-b.mp3",
  'hit-light-c': "./public/assets/sfx/hit-light-c.mp3", 'hit-heavy-a': "./public/assets/sfx/hit-heavy-a.mp3",
  'hit-heavy-b': "./public/assets/sfx/hit-heavy-b.mp3", 'hit-finisher-a': "./public/assets/sfx/hit-finisher-a.mp3",
  'hit-finisher-b': "./public/assets/sfx/hit-finisher-b.mp3", 'hurt-a': "./public/assets/sfx/hurt-a.mp3",
  'hurt-b': "./public/assets/sfx/hurt-b.mp3", block: "./public/assets/sfx/block.mp3",
  'guard-break': "./public/assets/sfx/guard-break.mp3", 'swing-a': "./public/assets/sfx/swing-a.mp3",
  'swing-b': "./public/assets/sfx/swing-b.mp3", jump: "./public/assets/sfx/jump.mp3", dodge: "./public/assets/sfx/dodge.mp3",
  'signature-feedback': "./public/assets/sfx/signature-feedback.mp3", 'signature-blast': "./public/assets/sfx/signature-blast.mp3",
  'signature-doom': "./public/assets/sfx/signature-doom.mp3", 'signature-wall': "./public/assets/sfx/signature-wall.mp3",
  bottle: "./public/assets/sfx/bottle.mp3", sip: "./public/assets/sfx/sip.mp3",
  pickup: "./public/assets/sfx/pickup.mp3", ko: "./public/assets/sfx/ko.mp3", assist: "./public/assets/sfx/assist.mp3",
  'boss-warn': "./public/assets/sfx/boss-warn.mp3", downed: "./public/assets/sfx/downed.mp3",
  revive: "./public/assets/sfx/revive.mp3", 'ui-confirm': "./public/assets/sfx/ui-confirm.mp3",
  'ui-back': "./public/assets/sfx/ui-back.mp3", 'wave-clear': "./public/assets/sfx/wave-clear.mp3",
  win: "./public/assets/sfx/win.mp3", lose: "./public/assets/sfx/lose.mp3",
  'pain-male-c': "./public/assets/sfx/pain-male-c.mp3", 'pain-male-d': "./public/assets/sfx/pain-male-d.mp3",
  'pain-female-a': "./public/assets/sfx/pain-female-a.mp3", 'pain-female-b': "./public/assets/sfx/pain-female-b.mp3",
  'pain-female-c': "./public/assets/sfx/pain-female-c.mp3", 'pain-female-d': "./public/assets/sfx/pain-female-d.mp3",
  'pain-neutral-a': "./public/assets/sfx/pain-neutral-a.mp3", 'pain-neutral-b': "./public/assets/sfx/pain-neutral-b.mp3",
};
const sfxCue = (assets, priority, cooldown, gain = 1, scope = 'combat') => ({ assets, priority, cooldown, gain, scope });
export const SFX_CUES = {
  light: sfxCue(['hit-light-a', 'hit-light-b', 'hit-light-c'], 50, 0.035),
  heavy: sfxCue(['hit-heavy-a', 'hit-heavy-b'], 60, 0.05),
  finisher: sfxCue(['hit-finisher-a', 'hit-finisher-b'], 65, 0.05),
  hurt: { ...sfxCue(['hurt-a', 'hurt-b', 'pain-male-c', 'pain-male-d'], 85, 0.1), vocal: true, variantGroup: 'adult-male' },
  'hurt-impact': sfxCue(['hit-light-a', 'hit-light-b', 'hit-light-c'], 80, 0.1, 0.9),
  'pain-male': { ...sfxCue(['hurt-a', 'hurt-b', 'pain-male-c', 'pain-male-d'], 40, 0.22, 0.7),
    shared: true, vocal: true, retriggerGroup: 'pain', variantGroup: 'adult-male' },
  'pain-female': { ...sfxCue(['pain-female-a', 'pain-female-b', 'pain-female-c', 'pain-female-d'], 40, 0.22, 0.7),
    shared: true, vocal: true, retriggerGroup: 'pain', variantGroup: 'adult-female' },
  'pain-neutral': { ...sfxCue(['pain-neutral-a', 'pain-neutral-b'], 40, 0.22, 0.7),
    shared: true, vocal: true, retriggerGroup: 'pain', variantGroup: 'adult-neutral' },
  block: sfxCue(['block'], 60, 0.06, 0.8), 'guard-break': sfxCue(['guard-break'], 75, 0.06),
  swing: sfxCue(['swing-a', 'swing-b'], 15, 0.07, 0.45),
  jump: sfxCue(['jump'], 20, 0.15, 0.6), dodge: sfxCue(['dodge'], 30, 0.15, 0.65),
  denim: sfxCue(['signature-feedback'], 80, 0.055), plaid: sfxCue(['signature-blast'], 80, 0.055),
  beard: sfxCue(['signature-doom'], 80, 0.055), bandana: sfxCue(['signature-wall'], 80, 0.055),
  drink: sfxCue(['bottle'], 35, 0.1, 0.6), sip: sfxCue(['sip'], 35, 0.1, 0.6),
  pickup: sfxCue(['pickup'], 45, 0.1, 0.75), ko: sfxCue(['ko'], 55, 0.08, 0.8),
  assist: sfxCue(['assist'], 70, 0.3, 0.9), 'boss-warn': sfxCue(['boss-warn'], 90, 0.4, 0.8),
  downed: sfxCue(['downed'], 95, 0.2), revive: sfxCue(['revive'], 95, 0.2),
  'ui-confirm': sfxCue(['ui-confirm'], 25, 0.07, 0.65, 'ui'), 'ui-back': sfxCue(['ui-back'], 25, 0.07, 0.6, 'ui'),
  'impact-accent': { ...sfxCue(['hit-heavy-a', 'hit-heavy-b'], 35, 0.15, 0.28), shared: true },
  wave: sfxCue(['wave-clear'], 45, 0.25, 0.55, 'outcome'),
  clear: sfxCue(['wave-clear'], 80, 0.25, 0.8, 'outcome'),
  won: sfxCue(['win'], 100, 0.5, 1, 'outcome'), lost: sfxCue(['lose'], 100, 0.5, 1, 'outcome'),
};
export function effectCue(type, event = {}) {
  if (type === 'stage-hit') return event.heavy ? 'heavy' : 'light';
  if (type === 'stage-break') return 'guard-break';
  if (type === 'stage-warn') return 'boss-warn';
  if (type === 'stage-active') return 'heavy';
  if (type === 'pain') {
    if (!['male', 'female', 'neutral'].includes(event.voiceProfile)) throw new RangeError('Opponent pain requires an authored voice profile.');
    return `pain-${event.voiceProfile}`;
  }
  if (type === 'hit') return event.impact === 'finisher' ? 'finisher' : event.impact === 'heavy' || event.heavy ? 'heavy' : 'light';
  if (type === 'special') {
    if (!['denim', 'plaid', 'beard', 'bandana'].includes(event.signatureId)) throw new RangeError('Signature sound requires its hero identity.');
    return event.signatureId;
  }
  if (['land', 'enemy-swing', 'assist-contact'].includes(type)) return null;
  if (!Object.hasOwn(SFX_CUES, type)) throw new RangeError(`Unknown effect event: ${type}`);
  return type;
}
