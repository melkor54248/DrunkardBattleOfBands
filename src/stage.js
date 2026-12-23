import { ARENAS, ARENA_WIDTH, BELT, areaIndex, clamp } from './config.js';
import { awardScore } from './performance.js';

export const STAGE_RULES = Object.freeze({
  propHp: 40, propScore: 50, propHalfWidth: 36, propHalfDepth: 22,
  footHalfWidth: 18, footHalfDepth: 12,
  warningSeconds: 1.2, activeSeconds: 0.25, cooldownSeconds: 3,
  hazardDamage: 12, hazardHalfWidth: 110, hazardHalfDepth: 40,
});

export function syncStage(game) {
  const area = areaIndex(game), key = `${game.arena}:${area}`;
  if (!ARENAS[game.arena]?.areas[area]) throw new RangeError('Unknown stage subarea.');
  if (!Array.isArray(game.stageBreakKeys) || game.stageBreakKeys.length > 8 ||
      new Set(game.stageBreakKeys).size !== game.stageBreakKeys.length ||
      game.stageBreakKeys.some(id => typeof id !== 'string' || !/^[0-3]:1:case-[01]$/.test(id))) throw new Error('Invalid stage break ledger.');
  if (game.stage?.key === key) return;
  const start = game.arena * ARENA_WIDTH;
  const props = area === 1 ? [[560, 450], [1040, 580]].map(([x, y], index) => ({
    id: `${key}:case-${index}`, stageProp: true, x: start + x, y,
    hp: game.stageBreakKeys.includes(`${key}:case-${index}`) ? 0 : STAGE_RULES.propHp,
    hitAt: null, brokenAt: null, hitFacing: 1,
  })) : [];
  const hazards = area === 1 ? [{
    id: `${key}:speaker`, x: start + 800, y: 525,
    phase: 'cooldown', left: STAGE_RULES.cooldownSeconds, hitSlots: [],
  }] : [];
  game.stage = { key, props, hazards };
}

export function propBounds(prop) {
  return { left: prop.x - STAGE_RULES.propHalfWidth - STAGE_RULES.footHalfWidth,
    right: prop.x + STAGE_RULES.propHalfWidth + STAGE_RULES.footHalfWidth,
    top: prop.y - STAGE_RULES.propHalfDepth - STAGE_RULES.footHalfDepth,
    bottom: prop.y + STAGE_RULES.propHalfDepth + STAGE_RULES.footHalfDepth };
}

export function resolveStageCollision(game, actor, previousX, previousY, xLimits = null) {
  for (const prop of game.stage.props) {
    if (prop.hp <= 0) continue;
    const b = propBounds(prop);
    if (previousY > b.top && previousY < b.bottom) {
      if (previousX <= b.left && actor.x > b.left) actor.x = b.left;
      else if (previousX >= b.right && actor.x < b.right) actor.x = b.right;
    }
    if (xLimits) actor.x = clamp(actor.x, xLimits.left, xLimits.right);
    if (actor.x > b.left && actor.x < b.right) {
      if (previousY <= b.top && actor.y > b.top) actor.y = b.top;
      else if (previousY >= b.bottom && actor.y < b.bottom) actor.y = b.bottom;
      else if (actor.y > b.top && actor.y < b.bottom) {
        const exits = [
          { distance: actor.x - b.left, axis: 'x', value: b.left },
          { distance: b.right - actor.x, axis: 'x', value: b.right },
          { distance: actor.y - b.top, axis: 'y', value: b.top },
          { distance: b.bottom - actor.y, axis: 'y', value: b.bottom },
        ];
        const exit = exits.filter(entry => !xLimits || entry.axis !== 'x' ||
          entry.value >= xLimits.left && entry.value <= xLimits.right).sort((a, c) => a.distance - c.distance)[0];
        actor[exit.axis] = exit.value;
      }
    }
  }
}

export function stageApproachY(game, actor, target) {
  const dx = target.x - actor.x;
  if (Math.abs(dx) < 1) return target.y;
  for (const prop of game.stage.props) {
    if (prop.hp <= 0) continue;
    const b = propBounds(prop);
    if (Math.max(actor.x, target.x) < b.left || Math.min(actor.x, target.x) > b.right) continue;
    const fraction = clamp((prop.x - actor.x) / dx, 0, 1);
    const y = actor.y + (target.y - actor.y) * fraction;
    if (y > b.top - 8 && y < b.bottom + 8) {
      return clamp(actor.y <= prop.y ? b.top - 20 : b.bottom + 20, BELT.top + 10, BELT.bottom);
    }
  }
  return target.y;
}

export function strikeStageProps(game, player, damage, contains, emit) {
  if (!Number.isFinite(damage) || damage <= 0) throw new RangeError('Stage impact damage must be positive.');
  for (const prop of game.stage.props) {
    if (prop.hp <= 0 || !contains(prop)) continue;
    prop.hp = Math.max(0, prop.hp - damage);
    prop.hitAt = game.time;
    prop.hitFacing = player.facing;
    emit(game, 'stage-hit', { x: prop.x, y: prop.y - 30, slot: player.slot, heavy: damage >= 28 });
    if (prop.hp > 0) continue;
    if (game.stageBreakKeys.includes(prop.id)) throw new Error('Stage prop resolved twice.');
    game.stageBreakKeys.push(prop.id);
    prop.brokenAt = game.time;
    awardScore(game, STAGE_RULES.propScore);
    const pickup = { x: prop.x, y: prop.y + 42, age: 0, propId: prop.id };
    game.pickups.push(pickup);
    emit(game, 'stage-break', { x: prop.x, y: prop.y - 30, slot: player.slot, text: 'CASE BROKEN / HEALTH GIFT' });
  }
}

export function hazardContains(hazard, actor) {
  return Math.abs(actor.x - hazard.x) <= STAGE_RULES.hazardHalfWidth &&
    Math.abs(actor.y - hazard.y) <= STAGE_RULES.hazardHalfDepth;
}

export function advanceStage(game, dt, damagePlayer, emit) {
  if (dt === 0) return;
  for (const hazard of game.stage.hazards) {
    if (!['cooldown', 'warning', 'active'].includes(hazard.phase)) throw new Error(`Unknown stage hazard phase: ${hazard.phase}`);
    if (game.cleared || !game.enemies.some(enemy => enemy.hp > 0)) {
      hazard.phase = 'cooldown'; hazard.left = STAGE_RULES.cooldownSeconds; hazard.hitSlots = [];
      continue;
    }
    hazard.left -= dt;
    if (hazard.left <= 1e-9) {
      if (hazard.phase === 'cooldown') {
        hazard.phase = 'warning'; hazard.left = STAGE_RULES.warningSeconds;
        emit(game, 'stage-warn', { x: hazard.x, y: hazard.y, text: 'SPEAKER OVERLOAD / LEAVE THE MARKED ZONE' });
      } else if (hazard.phase === 'warning') {
        hazard.phase = 'active'; hazard.left = STAGE_RULES.activeSeconds; hazard.hitSlots = [];
        emit(game, 'stage-active', { x: hazard.x, y: hazard.y });
      } else if (hazard.phase === 'active') {
        hazard.phase = 'cooldown'; hazard.left = STAGE_RULES.cooldownSeconds;
      } else throw new Error(`Unknown stage hazard phase: ${hazard.phase}`);
    }
    if (hazard.phase !== 'active') continue;
    for (const player of game.players) {
      if (hazard.hitSlots.includes(player.slot) || !hazardContains(hazard, player)) continue;
      if (damagePlayer(game, { damage: STAGE_RULES.hazardDamage, attackX: hazard.x,
        kind: 'hazard', id: hazard.id }, player)) hazard.hitSlots.push(player.slot);
    }
  }
}
