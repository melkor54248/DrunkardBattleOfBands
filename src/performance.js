import { ARENAS, HEROES, ASSISTS, CAMPAIGN_ENEMIES } from './config.js';

export const PERFORMANCE_VERSION = 1;
export const PERFORMANCE_HISTORY_KEY = 'drunkard-performance-v1';
export const RANK_RULES_TEXT = 'Performance = 60 x max(0, 1 - damage taken / (4 x hero max HP)) + 40 x min(best hit streak / 20, 1). S >=85; A >=70; B >=50; C <50. Time, score, alliance calls and audiovisual/input preferences do not change rank.';
const metricFields = ['score', 'activeSeconds', 'damageTaken', 'bestStreak', 'allianceCalls', 'kills'];
const performanceFields = ['version', 'runId', 'preset', 'gameplayAssists', 'venues', 'victoryBonus'];
const rowFields = ['arena', 'knownFromStart', 'completed', ...metricFields];
const exactFields = (value, fields) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
const nonnegative = value => Number.isFinite(value) && value >= 0 && value <= 1e9;
const count = value => Number.isSafeInteger(value) && value >= 0 && value <= 1e9;
const validRunId = id => typeof id === 'string' && /^[A-Za-z0-9-]{1,80}$/.test(id);
const emptyVenue = arena => ({ arena, knownFromStart: true, completed: false,
  score: 0, activeSeconds: 0, damageTaken: 0, bestStreak: 0, allianceCalls: 0, kills: 0 });

export function createPerformance(arena = 0) {
  return { version: PERFORMANCE_VERSION, runId: null, preset: 'standard', gameplayAssists: [],
    venues: [emptyVenue(arena)], victoryBonus: 0 };
}

export function legacyPerformance(arena, terminal = false) {
  const performance = createPerformance(arena);
  performance.victoryBonus = null;
  performance.venues = Array.from({ length: arena + 1 }, (_, index) => ({
    arena: index, knownFromStart: false, completed: index < arena || terminal,
    ...Object.fromEntries(metricFields.map(field => [field, null])),
  }));
  return performance;
}

export function assertPerformance(performance) {
  if (!exactFields(performance, performanceFields) || performance.version !== PERFORMANCE_VERSION ||
      performance.runId !== null && !validRunId(performance.runId) || performance.preset !== 'standard' ||
      !Array.isArray(performance.gameplayAssists) || performance.gameplayAssists.length !== 0 ||
      performance.victoryBonus !== null && !count(performance.victoryBonus) ||
      !Array.isArray(performance.venues) || performance.venues.length < 1 || performance.venues.length > ARENAS.length) {
    throw new Error('Invalid performance schema, rules or run identity.');
  }
  let previous = -1;
  for (const venue of performance.venues) {
    if (!exactFields(venue, rowFields) || !Number.isInteger(venue.arena) || !ARENAS[venue.arena] ||
        venue.arena <= previous || typeof venue.knownFromStart !== 'boolean' || typeof venue.completed !== 'boolean') {
      throw new Error('Invalid performance venue order/state.');
    }
    for (const field of metricFields) {
      if (venue[field] === null && !venue.knownFromStart) continue;
      if (!(field === 'activeSeconds' || field === 'damageTaken' ? nonnegative(venue[field]) : count(venue[field]))) {
        throw new Error(`Invalid venue metric: ${field}`);
      }
    }
    if (venue.kills > CAMPAIGN_ENEMIES) throw new Error('Invalid venue knockout count.');
    previous = venue.arena;
  }
  if (performance.venues.every(venue => venue.knownFromStart) && performance.victoryBonus === null) {
    throw new Error('Tracked tour is missing its victory-bonus record.');
  }
  return performance;
}

function currentPerformanceVenue(game) {
  if (game.mode !== 'solo') return null;
  const performance = game.performance;
  if (!performance) throw new Error('Solo run is missing performance state.');
  let venue = performance.venues.find(entry => entry.arena === game.arena);
  if (!venue) {
    venue = emptyVenue(game.arena); performance.venues.push(venue);
  }
  return venue;
}

export function recordPerformanceTime(game, dt) {
  const venue = currentPerformanceVenue(game);
  if (venue && venue.activeSeconds !== null) venue.activeSeconds += dt;
}

export function awardScore(game, points, victoryBonus = false) {
  if (!count(points)) throw new RangeError('Score award must be a nonnegative safe integer.');
  game.score += points;
  const venue = currentPerformanceVenue(game);
  if (!venue) return;
  if (victoryBonus) {
    if (game.performance.victoryBonus !== null) game.performance.victoryBonus += points;
  } else if (venue.score !== null) venue.score += points;
}

export function recordPerformanceHit(game) {
  const venue = currentPerformanceVenue(game);
  if (venue && venue.bestStreak !== null) venue.bestStreak = Math.max(venue.bestStreak, game.streak);
}

export function recordPerformanceDamage(game, damage) {
  const venue = currentPerformanceVenue(game);
  if (venue && venue.damageTaken !== null) venue.damageTaken += damage;
}

export function recordPerformanceAlliance(game) {
  const venue = currentPerformanceVenue(game);
  if (venue && venue.allianceCalls !== null) venue.allianceCalls++;
}

export function recordPerformanceKo(game) {
  const venue = currentPerformanceVenue(game);
  if (venue && venue.kills !== null) venue.kills++;
}

export function completePerformanceVenue(game) {
  const venue = currentPerformanceVenue(game);
  if (venue) venue.completed = true;
}

export function rankPerformance(damageTaken, bestStreak, maxHp) {
  if (!nonnegative(damageTaken) || !count(bestStreak) || !Number.isFinite(maxHp) || maxHp <= 0) throw new RangeError('Invalid rank inputs.');
  const damagePoints = 60 * Math.max(0, 1 - damageTaken / (4 * maxHp));
  const streakPoints = 40 * Math.min(bestStreak / 20, 1);
  const points = damagePoints + streakPoints;
  return { points, damagePoints, streakPoints, rank: points >= 85 ? 'S' : points >= 70 ? 'A' : points >= 50 ? 'B' : 'C' };
}

export function performanceSummary(game) {
  if (game.mode !== 'solo') return null;
  const performance = assertPerformance(game.performance);
  const venues = performance.venues.map(venue => ({ ...venue }));
  const totals = Object.fromEntries(metricFields.map(field => [field,
    venues.some(venue => venue[field] === null) ? null :
      field === 'bestStreak' ? Math.max(...venues.map(venue => venue[field])) : venues.reduce((sum, venue) => sum + venue[field], 0)]));
  const complete = game.status === 'won' && venues.length === ARENAS.length &&
    venues.every((venue, arena) => venue.arena === arena && venue.completed && venue.knownFromStart);
  const rank = complete ? rankPerformance(totals.damageTaken, totals.bestStreak, game.player.maxHp) : null;
  return { venues, totals, rank, complete, victoryBonus: performance.victoryBonus,
    label: game.status === 'won' ? rank ? 'TOUR COMPLETE' : 'TOUR COMPLETE / EARLIER STATS UNAVAILABLE' : 'PARTIAL TOUR / UNRANKED',
    preset: performance.preset, gameplayAssists: [...performance.gameplayAssists] };
}

export function assertPerformanceForCheckpoint(performance, checkpoint) {
  assertPerformance(performance);
  const terminal = ['final-comic', 'completed'].includes(checkpoint.kind);
  if (performance.venues.at(-1).arena !== checkpoint.arena ||
      performance.venues.some(venue => venue.arena < checkpoint.arena && !venue.completed) ||
      performance.venues.at(-1).completed !== terminal ||
      !terminal && performance.victoryBonus !== null && performance.victoryBonus !== 0) throw new Error('Performance does not match checkpoint destination.');
  const known = performance.venues.every(venue => venue.knownFromStart);
  if (known && performance.venues[0].arena !== 0) throw new Error('Complete statistics must begin at venue one.');
  if (performance.venues.length !== checkpoint.arena + 1 ||
      performance.venues.some((venue, arena) => venue.arena !== arena)) throw new Error('Checkpoint statistics skipped a played venue.');
  if (known) {
    const sum = field => performance.venues.reduce((total, venue) => total + venue[field], 0);
    if (sum('score') + performance.victoryBonus !== checkpoint.score || sum('kills') !== checkpoint.kills ||
        Math.abs(sum('activeSeconds') - checkpoint.time) > 1e-5) throw new Error('Performance totals disagree with checkpoint.');
  }
  return performance;
}

const historyFields = ['id', 'heroId', 'finishedAt', 'score', 'performance'];
function assertHistoryEntry(entry) {
  if (!exactFields(entry, historyFields) || !validRunId(entry.id) || !HEROES.some(hero => hero.id === entry.heroId) ||
      !Number.isSafeInteger(entry.finishedAt) || entry.finishedAt < 0 || entry.finishedAt > 8640000000000000 ||
      !count(entry.score)) throw new Error('Invalid local tour history entry.');
  const performance = assertPerformance(entry.performance);
  if (performance.runId !== entry.id) throw new Error('History run identity mismatch.');
  const hero = HEROES.find(member => member.id === entry.heroId);
  const summary = performanceSummary({ mode: 'solo', status: 'won', performance, player: hero });
  if (!summary.rank || summary.venues.reduce((sum, row) => sum + row.score, 0) + summary.victoryBonus !== entry.score) {
    throw new Error('Incomplete history cannot be ranked.');
  }
  return entry;
}

function bestEntry(a, b) {
  if (!a) return b;
  const points = entry => performanceSummary({ mode: 'solo', status: 'won', performance: entry.performance,
    player: HEROES.find(hero => hero.id === entry.heroId) }).rank.points;
  return points(b) > points(a) || points(b) === points(a) && b.score > a.score ? b : a;
}

export class PerformanceHistory {
  constructor(storage, warn) {
    this.storage = storage; this.warn = warn; this.message = ''; this.blocked = false; this.raw = null;
    this.data = { version: 1, recent: [], bests: [] }; this.recorded = new Set();
    try {
      if (!storage) throw new Error('Browser storage is unavailable');
      this.raw = storage.getItem(PERFORMANCE_HISTORY_KEY);
      if (this.raw === null) return;
      if (this.raw.length > 65536) throw new Error('Performance history is too large');
      const value = JSON.parse(this.raw);
      if (!exactFields(value, ['version', 'recent', 'bests']) || value.version !== 1 ||
          !Array.isArray(value.recent) || value.recent.length > 10 || !Array.isArray(value.bests) || value.bests.length > HEROES.length) {
        throw new Error('Unsupported or invalid performance history schema');
      }
      value.recent.forEach(assertHistoryEntry); value.bests.forEach(assertHistoryEntry);
      if (new Set(value.recent.map(entry => entry.id)).size !== value.recent.length ||
          new Set(value.bests.map(entry => entry.heroId)).size !== value.bests.length ||
          new Set(value.bests.map(entry => entry.id)).size !== value.bests.length) throw new Error('Duplicate performance history records');
      for (const best of value.bests) {
        const sameRun = value.recent.find(entry => entry.id === best.id);
        const canonical = entry => JSON.stringify(historyFields.map(field => field !== 'performance' ? entry[field] :
          performanceFields.map(key => key !== 'venues' ? entry.performance[key] :
            entry.performance.venues.map(venue => rowFields.map(metric => venue[metric])))));
        if (sameRun && canonical(sameRun) !== canonical(best)) throw new Error('Conflicting performance history records');
      }
      this.data = value;
      for (const entry of [...value.recent, ...value.bests]) this.recorded.add(entry.id);
    } catch (error) {
      this.blocked = true;
      this.message = `Performance history unavailable: ${error.message}. Existing records/settings have not been erased; session results still work.`;
      warn(this.message);
    }
  }

  record(game, finishedAt = Date.now()) {
    const summary = performanceSummary(game);
    if (!summary?.rank || !game.performance.runId) return false;
    if (this.recorded.has(game.performance.runId)) return true;
    if (this.blocked) return false;
    const entry = assertHistoryEntry({ id: game.performance.runId, heroId: game.player.id, finishedAt,
      score: game.score, performance: JSON.parse(JSON.stringify(game.performance)) });
    const recent = [...this.data.recent, entry].slice(-10);
    const previousBest = this.data.bests.find(previous => previous.heroId === entry.heroId);
    const bests = [...this.data.bests.filter(previous => previous.heroId !== entry.heroId), bestEntry(previousBest, entry)];
    const next = { version: 1, recent, bests };
    try {
      if (!this.storage) throw new Error('Browser storage is unavailable');
      if (this.storage.getItem(PERFORMANCE_HISTORY_KEY) !== this.raw) throw new Error('Another tab changed local performance history; reload before saving');
      const raw = JSON.stringify(next);
      this.storage.setItem(PERFORMANCE_HISTORY_KEY, raw);
      this.raw = raw; this.data = next; this.recorded.add(entry.id); this.message = '';
      return true;
    } catch (error) {
      this.message = `Cannot save performance history: ${error.message}. Previous local records are unchanged; session results still work.`;
      this.warn(this.message); return false;
    }
  }
}
