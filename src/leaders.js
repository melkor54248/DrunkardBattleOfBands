import { ARENAS, LEADER_PHASE_THRESHOLDS } from './config.js';
import { villainSpriteId, VILLAIN_NAMES } from './sprites.js';

const leaderEncounterKeys = new Set(ARENAS.flatMap((arena, arenaIndex) => arena.waves.flatMap((wave, waveIndex) =>
  wave.some(kind => ['miniboss', 'boss'].includes(kind)) ? [`${arenaIndex}:${waveIndex}`] : [])));

function completedLeaderKeys(game) {
  const keys = game.leaderIntroKeys;
  // Pre-feature in-memory runs have no ledger; this does not add checkpoint loading.
  if (keys === undefined) return [];
  if (!Array.isArray(keys) || keys.some(key => !leaderEncounterKeys.has(key)) || new Set(keys).size !== keys.length) {
    throw new TypeError('Invalid leader introduction ledger.');
  }
  return keys;
}

export function currentLeader(game) {
  if (!game || game.status !== 'playing') return null;
  const leaders = game.enemies.filter(enemy => enemy.hp > 0 && ['miniboss', 'boss'].includes(enemy.kind));
  if (!leaders.length) return null;
  if (leaders.length !== 1) throw new Error('An encounter must have exactly one active leader.');
  const enemy = leaders[0], arena = ARENAS[game.arena], key = `${game.arena}:${game.wave}`;
  if (!arena || !leaderEncounterKeys.has(key) || enemy.genre !== arena.genre ||
      !arena.waves[game.wave].includes(enemy.kind)) throw new Error('Leader does not match the current venue encounter.');
  const spriteId = villainSpriteId(enemy);
  const name = VILLAIN_NAMES[spriteId];
  if (!name || !Number.isFinite(enemy.hp) || !Number.isFinite(enemy.maxHp) || enemy.maxHp <= 0 || enemy.hp > enemy.maxHp ||
      ![1, 2, 3].includes(enemy.phase)) throw new Error('Invalid leader HUD state.');
  return { key, enemy, spriteId, name, venue: arena.name, genre: arena.genre, band: arena.band,
    role: enemy.kind === 'miniboss' ? 'VENUE CAPTAIN' : 'HEADLINER', phase: enemy.phase,
    hp: enemy.hp, maxHp: enemy.maxHp, percent: Math.min(100, enemy.hp / enemy.maxHp * 100),
    thresholds: LEADER_PHASE_THRESHOLDS };
}

export function pendingLeaderIntro(game) {
  const leader = currentLeader(game);
  return leader && !completedLeaderKeys(game).includes(leader.key) ? leader : null;
}

export function completeLeaderIntro(game, key) {
  const keys = completedLeaderKeys(game);
  if (keys.includes(key)) return false;
  const leader = currentLeader(game);
  if (!leader || leader.key !== key) throw new Error('Leader introduction belongs to an obsolete encounter.');
  game.leaderIntroKeys = [...keys, key];
  return true;
}
