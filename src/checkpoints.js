import { ARENAS, HEROES, ASSISTS, CAMPAIGN_ENEMIES, WAVES_PER_AREA, areaIndex } from './config.js';
import { createGame } from './simulation.js';
import { assertPerformanceForCheckpoint, legacyPerformance } from './performance.js';

export const TOUR_CHECKPOINT_KEY = 'drunkard-tour-checkpoint-v1';
export const TOUR_CHECKPOINT_VERSION = 2;
const checkpointFields = ['version', 'campaign', 'kind', 'heroId', 'arena', 'area', 'hp', 'hype',
  'score', 'kills', 'time', 'assists', 'leaderIntroKeys', 'stageBreakKeys', 'completedComics', 'pendingComic', 'performance'];
const checkpointKinds = ['area', 'venue-comic', 'final-comic', 'completed'];
const uniqueArray = (value, limit, accepts) => Array.isArray(value) && value.length <= limit &&
  value.every(accepts) && new Set(value).size === value.length;

export function expectedCheckpointLeaders(arena, area, terminal = false) {
  const progress = terminal ? ARENAS.length * 3 : arena * 3 + area;
  return ARENAS.flatMap((entry, index) => [
    ...(progress >= index * 3 + 2 ? [`${index}:7`] : []),
    ...(progress >= (index + 1) * 3 ? [`${index}:11`] : []),
  ]);
}

export function assertCheckpoint(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Tour checkpoint is not an object.');
  if (value.version !== TOUR_CHECKPOINT_VERSION || value.campaign !== 'ladadika-v1') {
    throw new Error('Unsupported tour checkpoint version/campaign. Start a new tour to replace it.');
  }
  if (Object.keys(value).length !== checkpointFields.length ||
      checkpointFields.some(key => !Object.hasOwn(value, key))) throw new Error('Unexpected tour checkpoint fields.');
  const hero = HEROES.find(entry => entry.id === value.heroId);
  if (!hero || !checkpointKinds.includes(value.kind) ||
      !Number.isInteger(value.arena) || !ARENAS[value.arena] ||
      !Number.isInteger(value.area) || value.area < 0 || value.area > 2) throw new Error('Invalid tour hero or destination.');
  if (!Number.isFinite(value.hp) || value.hp <= 0 || value.hp > hero.maxHp ||
      !Number.isFinite(value.hype) || value.hype < 0 || value.hype > 100 ||
      !Number.isSafeInteger(value.score) || value.score < 0 ||
      !Number.isInteger(value.kills) || value.kills < 0 || value.kills > CAMPAIGN_ENEMIES ||
      !Number.isFinite(value.time) || value.time < 0 || value.time > 1e9) throw new Error('Invalid tour health, resources or score.');
  if (!Array.isArray(value.assists) || value.assists.length !== ASSISTS.length ||
      value.assists.some(charge => typeof charge !== 'boolean')) throw new Error('Invalid tour alliance charges.');
  const terminal = ['final-comic', 'completed'].includes(value.kind);
  if (terminal && (value.arena !== 3 || value.area !== 2)) throw new Error('Final checkpoint is not at the last venue.');
  if (value.kind === 'venue-comic') {
    if (value.area !== 0 || value.arena < 1 || value.pendingComic !== value.arena - 1) throw new Error('Invalid pending venue chapter.');
  } else if (value.pendingComic !== (value.kind === 'final-comic' ? 3 : null)) throw new Error('Unexpected pending tour chapter.');
  const expectedComics = Array.from({ length: value.kind === 'completed' ? 4 :
    value.kind === 'final-comic' ? 3 : value.arena - (value.kind === 'venue-comic' ? 1 : 0) }, (_, index) => index);
  if (!uniqueArray(value.completedComics, 4, item => Number.isInteger(item) && item >= 0 && item < 4) ||
      value.completedComics.length !== expectedComics.length ||
      expectedComics.some(index => !value.completedComics.includes(index))) throw new Error('Invalid completed tour chapters.');
  const leaders = expectedCheckpointLeaders(value.arena, value.area, terminal);
  const currentLeader = value.kind === 'area' && value.area > 0 ?
    `${value.arena}:${value.area === 1 ? 7 : 11}` : null;
  if (!uniqueArray(value.leaderIntroKeys, 8, key => typeof key === 'string') ||
      value.leaderIntroKeys.some(key => !leaders.includes(key) && key !== currentLeader) ||
      leaders.some(key => !value.leaderIntroKeys.includes(key))) throw new Error('Invalid completed leader introductions.');
  const progress = terminal ? 12 : value.arena * 3 + value.area;
  if (!uniqueArray(value.stageBreakKeys, 8, key => {
    if (typeof key !== 'string' || !/^[0-3]:1:case-[01]$/.test(key)) return false;
    return Number(key[0]) * 3 + 1 < progress;
  })) throw new Error('Invalid completed stage props.');
  assertPerformanceForCheckpoint(value.performance, value);
  return value;
}

export function migrateCheckpoint(value) {
  if (!value || value.version !== 1) return assertCheckpoint(value);
  const oldFields = checkpointFields.filter(field => field !== 'performance');
  if (Object.keys(value).length !== oldFields.length || oldFields.some(field => !Object.hasOwn(value, field))) {
    throw new Error('Unexpected legacy checkpoint fields.');
  }
  if (!Number.isInteger(value.arena) || !ARENAS[value.arena]) throw new Error('Invalid legacy tour destination.');
  const terminal = ['final-comic', 'completed'].includes(value.kind);
  const migrated = { ...value, version: TOUR_CHECKPOINT_VERSION, performance: legacyPerformance(value.arena, terminal) };
  return assertCheckpoint(migrated);
}

export function checkpointFromBoundary(game, completedComics = [], pendingComic = null, completed = false) {
  if (game.mode !== 'solo' || game.players.length !== 1) throw new Error('Only solo tours can be checkpointed.');
  const terminal = game.status === 'won';
  if (!terminal && (game.status !== 'playing' || game.cleared || game.wave % WAVES_PER_AREA !== 0 ||
      game.player.action || game.guest)) throw new Error('Tour checkpoint must be captured at a safe area entry.');
  if (completed && !terminal) throw new Error('Only a won tour can be completed.');
  const checkpoint = {
    version: TOUR_CHECKPOINT_VERSION, campaign: 'ladadika-v1',
    kind: terminal ? completed ? 'completed' : 'final-comic' : pendingComic === null ? 'area' : 'venue-comic',
    heroId: game.player.id, arena: game.arena, area: areaIndex(game),
    hp: game.player.hp, hype: game.player.hype, score: game.score, kills: game.kills, time: game.time,
    assists: [...game.assists], leaderIntroKeys: [...game.leaderIntroKeys],
    stageBreakKeys: [...game.stageBreakKeys], completedComics: [...completedComics],
    pendingComic: terminal ? completed ? null : 3 : pendingComic,
    performance: JSON.parse(JSON.stringify(game.performance)),
  };
  return assertCheckpoint(checkpoint);
}

export function restoreTourCheckpoint(checkpoint) {
  assertCheckpoint(checkpoint);
  if (checkpoint.kind === 'completed') throw new Error('This tour is already complete. Start a new tour.');
  const game = createGame(checkpoint.heroId, null, { arena: checkpoint.arena, area: checkpoint.area });
  game.player.hp = checkpoint.hp; game.player.hype = checkpoint.hype;
  game.score = checkpoint.score; game.kills = checkpoint.kills; game.time = checkpoint.time;
  game.assists = [...checkpoint.assists];
  game.leaderIntroKeys = [...checkpoint.leaderIntroKeys]; game.stageBreakKeys = [...checkpoint.stageBreakKeys];
  game.events = [];
  game.performance = JSON.parse(JSON.stringify(checkpoint.performance));
  if (checkpoint.kind === 'final-comic') {
    game.status = 'won'; game.cleared = true; game.wave = ARENAS[3].waves.length - 1; game.enemies = [];
  }
  return game;
}

export function checkpointWithLeaderIntro(checkpoint, key) {
  assertCheckpoint(checkpoint);
  const expected = checkpoint.area === 1 ? `${checkpoint.arena}:7` :
    checkpoint.area === 2 ? `${checkpoint.arena}:11` : null;
  if (checkpoint.kind !== 'area' || key !== expected) throw new Error('Leader intro does not belong to this saved area.');
  if (checkpoint.leaderIntroKeys.includes(key)) return checkpoint;
  return assertCheckpoint({ ...checkpoint, leaderIntroKeys: [...checkpoint.leaderIntroKeys, key] });
}

export class TourCheckpointStore {
  constructor(storage, warn) {
    this.storage = storage; this.warn = warn;
    this.raw = null; this.checkpoint = null; this.status = 'empty'; this.message = '';
    this.load();
  }

  get canContinue() { return Boolean(this.checkpoint && this.checkpoint.kind !== 'completed'); }
  get needsReplacementConfirmation() { return this.status === 'invalid' || this.canContinue; }

  load() {
    try {
      if (!this.storage) throw new Error('Browser storage is unavailable');
      this.raw = this.storage.getItem(TOUR_CHECKPOINT_KEY);
    } catch (error) {
      this.status = 'unavailable';
      this.message = `Tour checkpoints unavailable: ${error.message}. You can still play a session-only tour.`;
      this.warn(this.message); return;
    }
    if (this.raw === null) return;
    try {
      if (this.raw.length > 8192) throw new Error('Tour checkpoint is too large');
      this.checkpoint = migrateCheckpoint(JSON.parse(this.raw));
      this.status = 'ready';
    } catch (error) {
      this.status = 'invalid';
      this.message = `Cannot read tour checkpoint: ${error.message}. It has not been erased. New Tour can replace it after confirmation.`;
      this.warn(this.message);
    }
  }

  save(checkpoint) {
    assertCheckpoint(checkpoint);
    const raw = JSON.stringify(checkpoint);
    try {
      if (!this.storage) throw new Error('Browser storage is unavailable');
      if (this.storage.getItem(TOUR_CHECKPOINT_KEY) !== this.raw) {
        throw new Error('Another tab changed the saved tour. Reload before replacing its checkpoint');
      }
      this.storage.setItem(TOUR_CHECKPOINT_KEY, raw);
    } catch (error) {
      this.message = `Cannot save tour checkpoint: ${error.message}. This session can continue; the previous saved checkpoint is unchanged.`;
      this.warn(this.message); return false;
    }
    this.raw = raw; this.checkpoint = JSON.parse(raw); this.status = 'ready'; this.message = '';
    return true;
  }
}
