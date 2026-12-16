export const WIDTH = 1280;
export const HEIGHT = 720;
export const ARENA_WIDTH = 1480;
export const BELT = { top: 390, bottom: 625 };
export const HEROES = [
  { id: 'denim', name: 'ORESTIS', nickname: 'THE SHREDDER', role: 'GUITAR / ALL-ROUNDER', look: 'Denim vest. Short hair. No compromises.',
    maxHp: 140, speed: 245, power: 1, special: 'FEEDBACK FRENZY', color: 'accent', instrument: 'guitar', hair: 'short',
    stats: [3, 3, 3], tagline: 'A perfect balance of speed, power, and stubbornness.' },
  { id: 'plaid', name: 'SAKIS', nickname: 'THE ENGINE', role: 'DRUMS / SPEED', look: 'Plaid shirt. Twin sticks. Double-time fury.',
    maxHp: 120, speed: 285, power: 0.9, special: 'BLAST BEAT', color: 'warning', instrument: 'sticks', hair: 'bald',
    stats: [2, 5, 2], tagline: 'Fast feet and faster hands. Keep the whole pit moving.' },
  { id: 'beard', name: 'SAVVAS', nickname: 'THE LOW END', role: 'BASS / TANK', look: 'Bald head. Epic beard. Earth-shaking bass.',
    maxHp: 180, speed: 215, power: 1.08, special: 'SUBSONIC DOOM', color: 'success', instrument: 'bass', hair: 'beard',
    stats: [4, 2, 5], tagline: 'Built like a speaker stack. Hit like one falling over.' },
  { id: 'bandana', name: 'JOHN', nickname: 'THE OUTLAW', role: 'GUITAR / POWER', look: 'Bandana. Shades. Leather. Maximum volume.',
    maxHp: 130, speed: 235, power: 1.25, special: 'WALL OF DEATH', color: 'link', instrument: 'guitar', hair: 'bandana',
    stats: [5, 3, 2], tagline: 'Every swing is a headline act. Make it count.' },
];
export const ARENAS = [
  { name: 'DISCO INFERNO', genre: 'DISCO', band: 'THE MIRRORBALL MOB', color: 'warning', subtitle: 'Your last dance starts here.', waves: [
    ['grunt', 'grunt', 'rusher'], ['grunt', 'bruiser', 'rusher', 'grunt'],
  ] },
  { name: 'NEON BOULEVARD', genre: 'SYNTH-POP', band: 'THE VELVET SIGNAL', color: 'accent', subtitle: 'Too much gloss. Not enough distortion.', waves: [
    ['rusher', 'rusher', 'bruiser', 'grunt'], ['bruiser', 'grunt', 'rusher', 'bruiser'],
  ] },
  { name: 'BASSLINE BUNKER', genre: 'EDM', band: 'DROP SYNDICATE', color: 'success', subtitle: 'Drop the bass. Then drop the DJ.', waves: [
    ['bruiser', 'rusher', 'grunt'], ['bruiser', 'grunt', 'rusher'],
  ] },
  { name: 'BOUZOUKIA ROYALE', genre: 'GREEK POP', band: 'THE VELVET ENCORE', color: 'warning', subtitle: 'The final headline. No playback allowed.', waves: [
    ['grunt', 'rusher', 'bruiser'], ['boss', 'grunt', 'rusher'],
  ] },
];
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
  boss: { hp: 310, speed: 83, damage: 20, windup: 1.2, size: 1.55, color: 'accent', name: 'THE VELVET KING' },
};
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
