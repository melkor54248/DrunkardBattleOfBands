import { SIGNATURES } from './signatures.js';

export const WIDTH = 1280;
export const HEIGHT = 720;
export const ARENA_WIDTH = 1480;
export const BELT = { top: 390, bottom: 625 };
export const WAVES_PER_AREA = 4;
export const LEADER_PHASE_THRESHOLDS = Object.freeze([0.68, 0.35]);
export function leaderPhaseAtHealth(hp, maxHp) {
  if (!Number.isFinite(hp) || !Number.isFinite(maxHp) || maxHp <= 0) throw new RangeError('Leader health must be finite with a positive maximum.');
  const ratio = hp / maxHp;
  return ratio < LEADER_PHASE_THRESHOLDS[1] ? 3 : ratio < LEADER_PHASE_THRESHOLDS[0] ? 2 : 1;
}
export const HEROES = [
  { id: 'denim', name: 'ORESTIS', nickname: 'THE SHREDDER', role: 'GUITAR / ALL-ROUNDER', look: 'Denim vest. Short hair. No compromises.',
    maxHp: 140, speed: 245, power: 1, special: SIGNATURES.denim.name, color: 'accent', instrument: 'guitar', hair: 'short',
    stats: [3, 3, 3], tagline: 'A perfect balance of speed, power, and stubbornness.' },
  { id: 'plaid', name: 'SAKIS', nickname: 'THE ENGINE', role: 'DRUMS / SPEED', look: 'Plaid shirt. Twin sticks. Double-time fury.',
    maxHp: 120, speed: 285, power: 0.9, special: SIGNATURES.plaid.name, color: 'warning', instrument: 'sticks', hair: 'bald',
    stats: [2, 5, 2], tagline: 'Fast feet and faster hands. Keep the whole pit moving.' },
  { id: 'beard', name: 'SAVVAS', nickname: 'THE LOW END', role: 'BASS / TANK', look: 'Bald head. Epic beard. Tattooed arms. Earth-shaking bass.',
    maxHp: 180, speed: 215, power: 1.08, special: SIGNATURES.beard.name, color: 'success', instrument: 'bass', hair: 'beard',
    stats: [4, 2, 5], tagline: 'Built like a speaker stack. Hit like one falling over.' },
  { id: 'bandana', name: 'JOHN', nickname: 'THE OUTLAW', role: 'GUITAR / POWER', look: 'Bandana. Shades. Stocky build. Maximum volume.',
    maxHp: 130, speed: 235, power: 1.25, special: SIGNATURES.bandana.name, color: 'link', instrument: 'guitar', hair: 'bandana',
    stats: [5, 3, 2], tagline: 'Every swing is a headline act. Make it count.' },
];
export const ARENAS = [
  { name: 'DISCO INFERNO', genre: 'DISCO', band: 'THE MIRRORBALL MOB', color: 'warning', subtitle: 'Your last dance starts here.',
    areas: [{ name: 'GOLDEN QUEUE', mood: 'rain', detail: 'Marquee alley / rain on the pavement' },
      { name: 'MIRRORBALL FLOOR', mood: 'dance', detail: 'Amber dancefloor / Platform Titan guards the door' },
      { name: 'MIDNIGHT SHOWROOM', mood: 'headline', detail: 'Gold risers / Mirrorball Monarch headlines' }] },
  { name: 'NEON BOULEVARD', genre: 'SYNTH-POP', band: 'THE VELVET SIGNAL', color: 'accent', subtitle: 'Too much gloss. Not enough distortion.',
    areas: [{ name: 'NEON ARCADE', mood: 'rain', detail: 'City dusk / glass frontage and arcade cabinets' },
      { name: 'PRISM GALLERY', mood: 'dance', detail: 'Cold geometry / Prism Sentinel stands watch' },
      { name: 'ROOFTOP TRANSMISSION', mood: 'headline', detail: 'Night skyline / Neon Regent broadcasts live' }] },
  { name: 'BASSLINE BUNKER', genre: 'EDM', band: 'DROP SYNDICATE', color: 'success', subtitle: 'Drop the bass. Then drop the DJ.',
    areas: [{ name: 'LOADING DOCK', mood: 'rain', detail: 'Wet concrete / power cables and delivery crates' },
      { name: 'GENERATOR HALL', mood: 'dance', detail: 'Industrial green / Stackbreaker owns the grid' },
      { name: 'REACTOR STAGE', mood: 'headline', detail: 'LED towers / Circuit Sovereign controls the drop' }] },
  { name: 'BOUZOUKIA ROYALE', genre: 'GREEK POP', band: 'THE VELVET ENCORE', color: 'warning', subtitle: 'The final headline. No playback allowed.',
    areas: [{ name: 'VELVET TERRACE', mood: 'rain', detail: 'Evening courtyard / fountains and velvet ropes' },
      { name: 'GILDED BALLROOM', mood: 'dance', detail: 'Chandeliers / Golden Maestro conducts the welcome' },
      { name: 'ROYAL HEADLINE', mood: 'headline', detail: 'Crimson proscenium / the Velvet King awaits' }] },
];
function campaignWaves(index) {
  const first = [
    ['grunt', 'grunt', 'rusher'], ['grunt', 'rusher', 'grunt', 'rusher'],
    ['grunt', 'guard', 'rusher', 'grunt'], ['guard', 'rusher', 'grunt'],
    ['guard', 'flanker', 'rusher', 'grunt'], ['flanker', 'guard', 'rusher', 'flanker'],
    ['guard', 'flanker', 'grunt', 'rusher'], ['miniboss', 'grunt', 'flanker'],
    ['bruiser', 'flanker', 'grunt', 'grunt'], ['bruiser', 'flanker', 'grunt', 'bruiser'],
    ['flanker', 'grunt', 'bruiser', 'flanker'], ['boss', 'flanker', 'bruiser'],
  ];
  return first.map((wave, waveIndex) => {
    const shift = (index + waveIndex) % wave.length;
    return [...wave.slice(shift), ...wave.slice(0, shift)];
  });
}
for (const [index, arena] of ARENAS.entries()) arena.waves = campaignWaves(index);
export const CAMPAIGN_ENEMIES = ARENAS.reduce((total, arena) => total + arena.waves.reduce((sum, wave) => sum + wave.length, 0), 0);
export function areaIndex(game) { return Math.floor(game.wave / WAVES_PER_AREA); }
export function areaRoles(genre, area) {
  const arena = ARENAS.find((entry) => entry.genre === genre);
  if (!arena || !Number.isInteger(area) || area < 0 || area >= arena.areas.length) throw new RangeError('Unknown venue sub-area.');
  return [...new Set(arena.waves.slice(area * WAVES_PER_AREA, (area + 1) * WAVES_PER_AREA).flat())];
}
export const ASSISTS = [
  { id: 'riffstorm', name: 'Riffstorm', ability: 'THUNDER LINE', description: 'A guest charges down your forward lane with a 32/32/31-damage punch, kick and guitar-slam combo per target.', color: 'accent' },
  { id: 'bastion', name: 'Iron Bastion', ability: 'IRON GUARD', description: 'Five seconds of invulnerability plus a guest uppercut dealing 30 damage to nearby targets.', color: 'link' },
  { id: 'revenants', name: 'Steel Revenants', ability: 'STEEL SHOCK', description: 'A guest slams nearby targets for 20 damage and three seconds of stun on contact.', color: 'warning' },
  { id: 'redline', name: 'Redline Riot', ability: 'OVERDRIVE', description: 'A guest delivers a 12/12-damage forward dash combo; six seconds of 55% faster movement and 40% faster attack recovery.', color: 'success' },
  { id: 'requiem', name: 'Ashen Requiem', ability: 'RIFT STORM', description: 'A guest leaps between current-wave targets with 42-damage spinning strikes.', color: 'danger' },
];
export const ENEMIES = {
  grunt: { hp: 48, speed: 94, damage: 9, windup: 0.7, size: 1, color: 'danger', name: 'SUPPORT ACT' },
  rusher: { hp: 38, speed: 145, damage: 7, windup: 0.55, size: 0.9, color: 'warning', name: 'HYPE DANCER' },
  bruiser: { hp: 90, speed: 70, damage: 15, windup: 0.95, size: 1.2, color: 'link', name: 'VIP ENFORCER' },
  guard: { hp: 62, speed: 87, damage: 10, windup: 0.85, size: 1.02, color: 'link', name: 'COUNTER GUARD' },
  flanker: { hp: 44, speed: 135, damage: 9, windup: 0.8, size: 0.96, color: 'warning', name: 'CIRCLING STRIKER' },
  miniboss: { hp: 210, speed: 85, damage: 15, windup: 1.05, size: 1.28, color: 'warning', name: 'VENUE CAPTAIN' },
  boss: { hp: 330, speed: 88, damage: 20, windup: 1.2, size: 1.48, color: 'accent', name: 'HEADLINER' },
};
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
