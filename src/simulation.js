import { ARENAS, ARENA_WIDTH, BELT, ENEMIES, HEROES, ASSISTS, WAVES_PER_AREA, areaIndex, clamp, leaderPhaseAtHealth } from './config.js';
import { MOVES } from './animation.js';
import { createGuest, advanceGuest } from './assists.js';
import { signatureFor, signatureAction, signatureHits, SIGNATURE_DRINK_SECONDS, SIGNATURE_SIP_AT } from './signatures.js';
import { villainPainProfile } from './voice-profiles.js';
import { syncStage, resolveStageCollision, stageApproachY, strikeStageProps, advanceStage } from './stage.js';
import { createPerformance, recordPerformanceTime, awardScore, recordPerformanceHit, recordPerformanceDamage, recordPerformanceAlliance, recordPerformanceKo, completePerformanceVenue } from './performance.js';

export const PARTY_TETHER = 800;
export const REVIVE_SECONDS = 2;
export function partyPlayers(game) { return game.players || [game.player]; }

export function createGame(heroId = 'denim', partnerId = null, entry = null) {
  const hero = HEROES.find((entry) => entry.id === heroId);
  if (!hero) throw new Error(`Unknown hero: ${heroId}`);
  const partner = partnerId === null ? null : HEROES.find((entry) => entry.id === partnerId);
  if (partnerId !== null && !partner) throw new Error(`Unknown partner hero: ${partnerId}`);
  if (partnerId === heroId) throw new Error('Co-op players must choose different heroes.');
  if (entry !== null && (!Number.isInteger(entry.arena) || !ARENAS[entry.arena] ||
      !Number.isInteger(entry.area) || entry.area < 0 || entry.area > 2)) throw new RangeError('Unknown campaign entry area.');
  const makePlayer = (member, slot) => ({
    ...member, slot, hp: member.maxHp, x: entry ? entry.arena * ARENA_WIDTH + 150 + slot * 50 : 240 + slot * 90, y: 515 + slot * 35, facing: 1, cooldown: 0,
    invulnerable: 0, stun: 0, vx: 0, vy: 0, jump: 0, dodge: 0, dodgeCooldown: 0, combo: 0, comboTime: 0,
    hype: 35, action: null, overdrive: 0, moving: false, walkPhase: 0, landing: 0,
    downed: false, reviveProgress: 0,
  });
  const players = [makePlayer(hero, 0), ...(partner ? [makePlayer(partner, 1)] : [])];
  const game = {
    status: 'playing', arena: entry?.arena ?? 0, wave: entry ? entry.area * WAVES_PER_AREA : 0, cleared: false, enemies: [], defeated: [], pickups: [],
    score: 0, streak: 0, streakTime: 0, kills: 0, time: 0, events: [], nextId: 1,
    assists: ASSISTS.map(() => true), assistCooldown: 0, guest: null,
    mode: partner ? 'coop' : 'solo', players, player: players[0], leaderIntroKeys: [], stage: null, stageBreakKeys: [],
    performance: partner ? null : createPerformance(entry?.arena ?? 0),
  };
  spawnWave(game);
  return game;
}

function emit(game, type, data = {}) {
  if (game.events.length < 100) game.events.push({ type, ...data });
}

function spawnWave(game) {
  recordPerformanceTime(game, 0);
  syncStage(game);
  const start = game.arena * ARENA_WIDTH;
  game.enemies = ARENAS[game.arena].waves[game.wave].map((kind, index) => {
    const tuning = ENEMIES[kind];
    const hp = game.mode === 'coop' ? Math.ceil(tuning.hp * (['boss', 'miniboss'].includes(kind) ? 1.45 : 1.25)) : tuning.hp;
    return { ...tuning, hp, kind, genre: ARENAS[game.arena].genre, id: game.nextId++, maxHp: hp,
      x: start + 650 + index * 155, y: 425 + (index * 67) % 190,
      facing: -1, cooldown: 1 + index * 0.3, stun: 0, vx: 0, vy: 0,
      windupLeft: 0, attackX: 0, attackY: 0, attackFacing: -1, flash: 0,
      recovery: 0, moving: false, walkPhase: 0, phase: 1, attackCount: 0, pattern: kind === 'boss' || kind === 'miniboss' ? 'radial' : 'jab',
      guardBroken: 0, counter: 0, dashLeft: 0, dashX: 0, dashY: 0 };
  });
  emit(game, 'wave', { text: `${ARENAS[game.arena].areas[areaIndex(game)].name} / SET ${game.wave % WAVES_PER_AREA + 1}` });
}

function keepInArena(game, actor, previousX = actor.x, previousY = actor.y) {
  const start = game.arena * ARENA_WIDTH;
  actor.x = clamp(actor.x, start + 65, start + ARENA_WIDTH - 65);
  actor.y = clamp(actor.y, BELT.top + 10, BELT.bottom);
  resolveStageCollision(game, actor, previousX, previousY);
}

function hitEnemy(game, enemy, damage, direction, force, owner = game.player, gainHype = true, sound = {}) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;
  enemy.stun = 0.4;
  enemy.hurtDuration = 0.4;
  enemy.windupLeft = 0;
  enemy.recovery = 0;
  enemy.dashLeft = 0;
  enemy.cooldown = Math.max(enemy.cooldown, 0.6);
  enemy.vx = direction * force;
  enemy.flash = 0.14;
  game.streak++;
  game.streakTime = 2.5;
  recordPerformanceHit(game);
  awardScore(game, Math.round(damage * Math.min(5, 1 + Math.floor(game.streak / 6))));
  if (gainHype) owner.hype = Math.min(100, owner.hype + 11);
  emit(game, 'hit', { x: enemy.x, y: enemy.y - 65, damage, heavy: force > 300, slot: owner.slot,
    targetId: enemy.id, targetKind: enemy.kind, source: 'player', ...sound });
  emit(game, 'pain', { slot: owner.slot, targetId: enemy.id, ...sound,
    voiceProfile: villainPainProfile(enemy.genre || ARENAS[game.arena].genre, enemy.kind) });
  if (enemy.hp <= 0) {
    game.kills++;
    recordPerformanceKo(game);
    if (game.defeated.length < 10) game.defeated.push({ ...enemy, dead: true, deathTime: 0,
      stun: 0, windupLeft: 0, recovery: 0, vx: direction * Math.min(force, 320) });
    awardScore(game, enemy.kind === 'boss' ? 1200 : 150);
    if (gainHype) owner.hype = Math.min(100, owner.hype + 12);
    emit(game, 'ko', { x: enemy.x, y: enemy.y - 70, slot: owner.slot, ...sound });
    if (game.kills % 3 === 0) game.pickups.push({ x: enemy.x, y: enemy.y, age: 0 });
  }
}

export function attack(game, kind, player = game.player) {
  if (!['light', 'heavy', 'special'].includes(kind)) throw new TypeError(`Unknown attack: ${kind}`);
  if (!partyPlayers(game).includes(player)) throw new RangeError('Attack owner is not in this party.');
  if (game.status !== 'playing' || player.hp <= 0 || player.cooldown > 0 || player.stun > 0 || player.dodge > 0) return false;
  if (kind === 'special' && (player.hype < signatureFor(player.id).cost || player.jump > 0)) return false;
  const special = kind === 'special';
  const heavy = kind === 'heavy';
  player.combo = kind === 'light' ? (player.comboTime > 0 ? player.combo % 3 + 1 : 1) : 0;
  player.comboTime = 0.8;
  const move = special ? 'special' : heavy ? 'heavy' : ['jab', 'cross', 'kick'][player.combo - 1];
  const tuning = MOVES[move];
  const speed = player.overdrive > 0 ? 0.6 : 1;
  if (special) {
    const spec = signatureFor(player.id);
    player.action = signatureAction(player, speed);
    player.cooldown = player.action.duration;
    player.hype -= spec.cost;
    emit(game, 'drink', { x: player.x, y: player.y, slot: player.slot, text: `${player.name} / RETSINA THEN ${spec.name}` });
    return true;
  }
  player.cooldown = tuning.duration * speed;
  player.action = { move, elapsed: 0, duration: tuning.duration * speed, activeAt: tuning.activeAt * speed,
    resolved: false, facing: player.facing, damage: Math.round(tuning.damage * player.power + (player.jump > 0 ? 8 : 0)) };
  return true;
}

function updateSignature(game, player, action) {
  const spec = signatureFor(action.signatureId);
  if (!action.sipped && action.elapsed + 1e-9 >= SIGNATURE_SIP_AT) {
    action.sipped = true;
    emit(game, 'sip', { x: player.x, y: player.y, slot: player.slot });
  }
  while (action.nextContact < action.contacts.length && action.elapsed + 1e-9 >= action.contacts[action.nextContact].at) {
    const contact = action.contacts[action.nextContact++];
    const sound = { slot: player.slot, contactId: `${game.time}/${player.slot}/signature/${action.nextContact}`, impact: 'heavy' };
    player.invulnerable = Math.max(player.invulnerable, spec.protection);
    emit(game, 'special', { x: player.x, y: player.y, facing: action.facing, signatureId: action.signatureId,
      reach: spec.reach, lane: spec.lane, shape: spec.shape, text: spec.name, heavy: true, move: 'special', ...sound });
    for (const enemy of game.enemies) {
      if (enemy.hp <= 0 || !signatureHits(spec, enemy.x - player.x, enemy.y - player.y, action.facing)) continue;
      if (enemy.kind === 'guard') {
        if (enemy.guardBroken <= 0) emit(game, 'guard-break', { ...sound, x: enemy.x, y: enemy.y - 65, targetId: enemy.id, targetKind: enemy.kind });
        enemy.guardBroken = spec.guardBreak;
      }
      const direction = spec.shape === 'radial' ? (enemy.x >= player.x ? 1 : -1) : action.facing;
      const previousStun = enemy.stun;
      hitEnemy(game, enemy, contact.damage, direction, contact.force, player, false, sound);
      enemy.stun = Math.max(previousStun, contact.stun);
      enemy.hurtDuration = enemy.stun;
    }
    strikeStageProps(game, player, contact.damage,
      prop => signatureHits(spec, prop.x - player.x, prop.y - player.y, action.facing), emit);
    action.resolved = action.nextContact === action.contacts.length;
  }
}

function updateAttack(game, dt, player = game.player) {
  const action = player.action;
  if (!action) return;
  action.elapsed = Math.min(action.duration, action.elapsed + dt);
  if (action.signatureId) {
    updateSignature(game, player, action);
    if (action.elapsed + 1e-9 >= action.duration) player.action = null;
    return;
  }
  if (!action.resolved && action.elapsed + 1e-9 >= action.activeAt) {
    action.resolved = true;
    const tuning = MOVES[action.move];
    const special = action.move === 'special';
    const sound = { slot: player.slot, contactId: `${game.time}/${player.slot}/${action.move}`,
      impact: action.move === 'kick' ? 'finisher' : action.move === 'heavy' ? 'heavy' : 'light' };
    emit(game, special ? 'special' : 'swing', { x: player.x, y: player.y, text: player.special,
      heavy: action.move === 'heavy', move: action.move, ...sound });
    for (const enemy of game.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - player.x;
      if (Math.abs(dx) <= tuning.reach && Math.abs(enemy.y - player.y) <= tuning.lane &&
          (special || dx * action.facing >= -16)) {
        const blocked = enemy.kind === 'guard' && !special && action.move !== 'heavy' &&
          enemy.guardBroken <= 0 && enemy.windupLeft <= 0 && enemy.stun <= 0 &&
          (player.x - enemy.x) * enemy.facing >= 0;
        if (blocked) {
          enemy.counter = 1.2;
          enemy.cooldown = 0;
          emit(game, 'block', { x: enemy.x, y: enemy.y - 90, text: 'GUARD / USE HEAVY', ...sound });
          continue;
        }
        if (enemy.kind === 'guard' && (special || action.move === 'heavy')) {
          if (enemy.guardBroken <= 0) emit(game, 'guard-break', { ...sound, x: enemy.x, y: enemy.y - 65, targetId: enemy.id, targetKind: enemy.kind });
          enemy.guardBroken = 2.4;
        }
        hitEnemy(game, enemy, action.damage, special ? (dx >= 0 ? 1 : -1) : action.facing, tuning.force, player, true, sound);
      }
    }
    strikeStageProps(game, player, action.damage, prop =>
      Math.abs(prop.x - player.x) <= tuning.reach && Math.abs(prop.y - player.y) <= tuning.lane &&
      (prop.x - player.x) * action.facing >= -16, emit);
  }
  if (action.elapsed + 1e-9 >= action.duration) player.action = null;
}

export function summonAssist(game, index, player = game.player) {
  if (!Number.isInteger(index) || index < 0 || index >= ASSISTS.length) throw new RangeError('Unknown assist.');
  if (!partyPlayers(game).includes(player)) throw new RangeError('Assist owner is not in this party.');
  if (game.status !== 'playing' || player.hp <= 0 || game.assistCooldown > 0 || game.guest || !game.assists[index]) return false;
  game.assists[index] = false;
  recordPerformanceAlliance(game);
  game.assistCooldown = 5;
  if (index === 1) player.invulnerable = Math.max(player.invulnerable, 5);
  if (index === 3) player.overdrive = 6;
  game.guest = createGuest(game, index, player);
  emit(game, 'assist', { index, x: player.x, y: player.y, facing: player.facing, slot: player.slot,
    text: `${game.mode === 'coop' ? `P${player.slot + 1} / ` : ''}${ASSISTS[index].name.toUpperCase()} / ${ASSISTS[index].ability}` });
  return true;
}

function damagePlayer(game, enemy, player = game.player) {
  if (player.hp <= 0 || player.invulnerable > 0 || player.jump > 0.14 && player.jump < 0.58) return false;
  recordPerformanceDamage(game, Math.min(player.hp, enemy.damage));
  player.hp = Math.max(0, player.hp - enemy.damage);
  player.invulnerable = 0.85;
  player.stun = 0.2;
  player.hurtDuration = 0.2;
  player.action = null;
  for (const member of partyPlayers(game)) member.reviveProgress = 0;
  player.vx = (player.x >= enemy.attackX ? 1 : -1) * 210;
  game.streak = 0;
  game.streakTime = 0;
  emit(game, 'hurt', { x: player.x, y: player.y - 70, slot: player.slot, damage: enemy.damage,
    attackerKind: enemy.kind, contactId: `${game.time}/enemy/${enemy.id}/${player.slot}` });
  if (player.hp === 0) {
    player.dead = true;
    player.deathTime = 0;
    player.moving = false;
    player.vx = 0;
    player.dodge = 0;
    player.jump = 0;
    player.downed = game.mode === 'coop';
    if (partyPlayers(game).every((member) => member.hp <= 0)) {
      game.status = 'lost';
      emit(game, 'lost');
    } else emit(game, 'downed', { slot: player.slot, text: `P${player.slot + 1} DOWN / HOLD REVIVE NEAR YOUR TEAMMATE` });
  }
  return true;
}

function updateEnemy(game, enemy, dt) {
  const previousX = enemy.x, previousY = enemy.y;
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  enemy.stun = Math.max(0, enemy.stun - dt);
  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.recovery = Math.max(0, enemy.recovery - dt);
  enemy.guardBroken = Math.max(0, (enemy.guardBroken || 0) - dt);
  enemy.counter = Math.max(0, (enemy.counter || 0) - dt);
  const leader = enemy.kind === 'boss' || enemy.kind === 'miniboss';
  enemy.phase = leader ? leaderPhaseAtHealth(enemy.hp, enemy.maxHp) : 1;
  enemy.x += enemy.vx * dt;
  enemy.vx *= Math.exp(-7 * dt);
  keepInArena(game, enemy, previousX, previousY);
  if (enemy.stun > 0 || enemy.hp <= 0 || enemy.recovery > 0) return;
  const living = partyPlayers(game).filter((member) => member.hp > 0);
  const player = [...living].sort((a, b) => {
    const da = Math.hypot(a.x - enemy.x, (a.y - enemy.y) * 1.4);
    const db = Math.hypot(b.x - enemy.x, (b.y - enemy.y) * 1.4);
    return da - db || ((a.slot + enemy.id + (enemy.attackCount || 0)) % 2) - ((b.slot + enemy.id + (enemy.attackCount || 0)) % 2);
  })[0];
  if (!player) return;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  if (enemy.dashLeft > 0) {
    enemy.dashLeft = Math.max(0, enemy.dashLeft - dt);
    enemy.x += enemy.dashX * dt;
    enemy.y += enemy.dashY * dt;
    keepInArena(game, enemy, previousX, previousY);
    for (const member of living) {
      if ((member.x - enemy.x) * enemy.attackFacing >= -15 &&
          Math.abs(member.x - enemy.x) < 70 && Math.abs(member.y - enemy.y) < 42) damagePlayer(game, enemy, member);
    }
    if (!enemy.dashLeft) { enemy.recovery = 0.55; enemy.cooldown = 1.3; }
    return;
  }
  if (enemy.windupLeft > 0) {
    enemy.windupLeft = Math.max(0, enemy.windupLeft - dt);
    if (enemy.windupLeft === 0) {
      const radial = leader && (enemy.pattern === 'radial' || enemy.pattern === 'pulse');
      emit(game, 'enemy-swing', { x: enemy.attackX, y: enemy.attackY, boss: enemy.kind === 'boss' });
      if (enemy.pattern === 'charge') {
        enemy.dashLeft = 0.38;
        enemy.dashX = enemy.attackFacing * (leader ? 760 : 580);
        enemy.dashY = 0;
      } else {
        enemy.recovery = leader ? 0.65 : 0.3;
        for (const member of living) {
          const hit = radial
            ? Math.hypot((member.x - enemy.attackX) / 1.2, (member.y - enemy.attackY) * 1.4) < (enemy.pattern === 'pulse' ? 210 : 160)
            : (member.x - enemy.attackX) * enemy.attackFacing >= -15 &&
              (member.x - enemy.attackX) * enemy.attackFacing < (enemy.pattern === 'sweep' ? 230 : 100) &&
              Math.abs(member.y - enemy.attackY) < (enemy.pattern === 'sweep' ? 85 : 40);
          if (hit) damagePlayer(game, enemy, member);
        }
      }
      enemy.attackCount = (enemy.attackCount || 0) + 1;
      enemy.cooldown = enemy.kind === 'rusher' || enemy.kind === 'flanker' ? 1.0 : leader ? 1.7 - enemy.phase * 0.12 : 1.35;
    }
    return;
  }
  enemy.facing = dx >= 0 ? 1 : -1;
  const lunge = enemy.kind === 'flanker' && ['SYNTH-POP', 'EDM'].includes(enemy.genre);
  const reach = leader ? 155 : lunge ? 260 : 77;
  const aligned = Math.abs(dy) < (leader ? 100 : 30);
  if (Math.abs(dx) < reach && aligned) {
    if (enemy.cooldown === 0) {
      const patterns = { DISCO: ['radial', 'sweep', 'charge'], 'SYNTH-POP': ['radial', 'charge', 'sweep'],
        EDM: ['radial', 'pulse', 'charge'], 'GREEK POP': ['radial', 'sweep', 'pulse'] };
      enemy.pattern = leader ? patterns[enemy.genre][(enemy.attackCount || 0) % enemy.phase] : lunge ? 'charge' : 'jab';
      enemy.windupLeft = enemy.windup * (enemy.counter > 0 ? 0.7 : 1);
      enemy.windupDuration = enemy.windupLeft;
      enemy.attackX = enemy.x;
      enemy.attackY = enemy.y;
      enemy.attackFacing = enemy.facing;
      enemy.targetY = player.y;
      enemy.targetSlot = player.slot;
      if (leader) emit(game, 'boss-warn', { enemyId: enemy.id, pattern: enemy.pattern, phase: enemy.phase });
    }
  } else {
    let targetY = stageApproachY(game, enemy, player);
    if (enemy.kind === 'flanker' && Math.abs(dx) > 160) {
      targetY = clamp(player.y + (enemy.id % 2 ? 110 : -110), BELT.top + 10, BELT.bottom);
    }
    const retreat = enemy.kind === 'guard' && enemy.genre === 'SYNTH-POP' && enemy.cooldown > 0.7 && Math.abs(dx) < 135;
    const mx = retreat ? -dx : dx, my = targetY - enemy.y;
    const length = Math.hypot(mx, my * 1.4) || 1;
    enemy.x += mx / length * enemy.speed * dt;
    enemy.y += my / length * enemy.speed * dt;
    keepInArena(game, enemy, previousX, previousY);
  }
}

function updatePlayer(game, player, input, dt) {
  const previousX = player.x, previousY = player.y;
  const previousJump = player.jump;
  const jumpPressed = Boolean(input.jump) && !player.jumpHeld;
  player.jumpHeld = Boolean(input.jump);
  for (const key of ['cooldown', 'invulnerable', 'stun', 'comboTime', 'dodgeCooldown', 'jump', 'overdrive', 'landing']) {
    player[key] = Math.max(0, player[key] - dt);
  }
  if (player.hp <= 0) {
    player.deathTime = Math.min(0.6, (player.deathTime || 0) + dt);
    player.moving = false;
    return;
  }
  if (previousJump > 0 && player.jump === 0) {
    player.landing = 0.12;
    emit(game, 'land', { x: player.x, y: player.y, slot: player.slot });
  }
  const moveX = input.moveX ?? Number(Boolean(input.right)) - Number(Boolean(input.left));
  const moveY = input.moveY ?? Number(Boolean(input.down)) - Number(Boolean(input.up));
  if (![moveX, moveY].every((value) => Number.isFinite(value) && Math.abs(value) <= 1)) throw new RangeError('Movement intent must be finite and between -1 and 1.');
  const length = Math.max(1, Math.hypot(moveX, moveY));
  for (let i = 0; i < ASSISTS.length; i++) {
    if (input[`assist${i + 1}`]) { summonAssist(game, i, player); break; }
  }
  if (player.dodge > 0) {
    player.dodge = Math.max(0, player.dodge - dt);
    player.x += player.dodgeX * 690 * dt;
    player.y += player.dodgeY * 430 * dt;
  } else if (player.stun === 0 && !input.revive) {
    if (moveX && !player.action) player.facing = Math.sign(moveX);
    const drinking = player.action?.signatureId && player.action.elapsed < SIGNATURE_DRINK_SECONDS;
    const speed = (drinking ? 0 : player.action ? 0.45 : 1) * (player.overdrive > 0 ? 1.55 : 1);
    player.x += moveX / length * player.speed * speed * dt;
    player.y += moveY / length * player.speed * 0.7 * speed * dt;
    if (input.dodge && player.dodgeCooldown === 0) {
      player.dodge = 0.24;
      player.action = null;
      player.dodgeCooldown = 0.95;
      player.dodgeX = moveX || (!moveY ? player.facing : 0);
      player.dodgeY = moveY;
      const dodgeLength = Math.hypot(player.dodgeX, player.dodgeY);
      player.dodgeX /= dodgeLength;
      player.dodgeY /= dodgeLength;
      player.invulnerable = Math.max(player.invulnerable, 0.34);
      emit(game, 'dodge', { x: player.x, y: player.y, slot: player.slot });
    }
    if (jumpPressed && player.jump === 0 && !player.action?.signatureId) {
      player.jump = 0.7;
      emit(game, 'jump', { slot: player.slot });
    }
    if (input.special) attack(game, 'special', player);
    else if (input.heavy) attack(game, 'heavy', player);
    else if (input.light) attack(game, 'light', player);
  }
  if (input.revive && game.mode === 'coop') player.action = null;
  player.x += player.vx * dt;
  player.vx *= Math.exp(-9 * dt);
  keepInArena(game, player, previousX, previousY);
  if (game.mode === 'coop') {
    const other = game.players.find((member) => member !== player);
    player.x = clamp(player.x, other.x - PARTY_TETHER, other.x + PARTY_TETHER);
    resolveStageCollision(game, player, player.x, player.y,
      { left: other.x - PARTY_TETHER, right: other.x + PARTY_TETHER });
  }
  player.moving = player.stun === 0 && player.dodge === 0 &&
    Math.hypot(player.x - previousX, player.y - previousY) > 0.01;
  if (player.moving) player.walkPhase = (player.walkPhase + Math.hypot(player.x - previousX, player.y - previousY) / 22) % (Math.PI * 2);
}

function updateRevival(game, inputs, dt) {
  for (const fallen of game.players.filter((member) => member.downed)) {
    const helper = game.players.find((member) => member !== fallen && member.hp > 0 && member.stun === 0 &&
      member.jump === 0 && member.dodge === 0 && inputs[member.slot]?.revive &&
      Math.abs(member.x - fallen.x) < 110 && Math.abs(member.y - fallen.y) < 60);
    fallen.reviveProgress = helper ? fallen.reviveProgress + dt : 0;
    if (fallen.reviveProgress + 1e-9 >= REVIVE_SECONDS) {
      fallen.hp = Math.ceil(fallen.maxHp * 0.35);
      fallen.downed = false; fallen.dead = false; fallen.deathTime = 0; fallen.reviveProgress = 0;
      fallen.invulnerable = 2; fallen.stun = 0; fallen.vx = 0; fallen.jump = 0; fallen.dodge = 0;
      fallen.action = null; fallen.cooldown = 0; fallen.jumpHeld = Boolean(inputs[fallen.slot]?.jump);
      emit(game, 'revive', { x: fallen.x, y: fallen.y, slot: fallen.slot, text: `P${fallen.slot + 1} / BACK IN THE BAND` });
    }
  }
}

export function step(game, input, dt) {
  if (!Number.isFinite(dt) || dt < 0 || dt > 0.1) throw new RangeError('Simulation delta must be between 0 and 0.1 seconds.');
  if (game.status !== 'playing') return;
  const players = partyPlayers(game);
  const inputs = Array.isArray(input) ? input : [input];
  game.time += dt;
  recordPerformanceTime(game, dt);
  game.assistCooldown = Math.max(0, game.assistCooldown - dt);
  game.streakTime = Math.max(0, game.streakTime - dt);
  if (!game.streakTime) game.streak = 0;
  for (const member of players) updatePlayer(game, member, inputs[member.slot] || {}, dt);
  if (game.mode === 'coop') updateRevival(game, inputs, dt);
  for (const member of players) if (member.hp > 0) updateAttack(game, dt, member);
  advanceGuest(game, dt, (enemy, contact, guest) => {
    const owner = players.find((member) => member.slot === guest.ownerSlot) || game.player;
    hitEnemy(game, enemy, contact.damage, guest.facing, contact.force, owner, true, {
      slot: owner.slot, impact: contact.force > 300 ? 'heavy' : 'light', source: 'guest',
      contactId: `${game.time}/guest/${guest.index}/${guest.targetCursor}/${guest.strike}` });
    if (guest.index === 2 && enemy.hp > 0) {
      enemy.stun = 3;
      enemy.hurtDuration = 3;
    }
    emit(game, 'assist-contact', { index: guest.index, targetId: enemy.id, frame: contact.frame, damage: contact.damage });
  });
  for (const enemy of game.enemies) {
    const x = enemy.x, y = enemy.y;
    updateEnemy(game, enemy, dt);
    enemy.moving = enemy.stun === 0 && enemy.windupLeft === 0 && enemy.recovery === 0 &&
      Math.hypot(enemy.x - x, enemy.y - y) > 0.01;
    if (enemy.moving) enemy.walkPhase = (enemy.walkPhase + Math.hypot(enemy.x - x, enemy.y - y) / 22) % (Math.PI * 2);
    if (game.status !== 'playing') { game.guest = null; return; }
  }
  for (const fallen of game.defeated) {
    fallen.deathTime += dt;
    fallen.x += fallen.vx * dt;
    fallen.vx *= Math.exp(-7 * dt);
    keepInArena(game, fallen);
  }
  game.defeated = game.defeated.filter((fallen) => fallen.deathTime < 0.85);
  for (let i = 0; i < game.enemies.length; i++) {
    for (let j = i + 1; j < game.enemies.length; j++) {
      const a = game.enemies[i], b = game.enemies[j];
      if (Math.abs(a.x - b.x) < 35 && Math.abs(a.y - b.y) < 24) {
        const push = (a.y > b.y ? 1 : -1) * 22 * dt;
        a.y += push;
        b.y -= push;
        keepInArena(game, a);
        keepInArena(game, b);
      }
    }
  }
  game.enemies = game.enemies.filter((enemy) => enemy.hp > 0);
  advanceStage(game, dt, damagePlayer, emit);
  if (game.status !== 'playing') { game.guest = null; return; }
  for (const pickup of game.pickups) {
    pickup.age += dt;
    const player = players.filter((member) => member.hp > 0 && member.hp < member.maxHp &&
      Math.abs(pickup.x - member.x) < 42 && Math.abs(pickup.y - member.y) < 32).sort((a, b) =>
      Math.hypot(a.x - pickup.x, a.y - pickup.y) - Math.hypot(b.x - pickup.x, b.y - pickup.y) ||
      a.hp / a.maxHp - b.hp / b.maxHp || a.slot - b.slot)[0];
    if (player) {
      player.hp = Math.min(player.maxHp, player.hp + 28);
      pickup.collected = true;
      emit(game, 'pickup', { x: pickup.x, y: pickup.y, slot: player.slot });
    }
  }
  game.pickups = game.pickups.filter((pickup) => !pickup.collected);
  if (!game.enemies.length && !game.cleared) {
    if ((game.wave + 1) % WAVES_PER_AREA !== 0) {
      game.wave++;
      spawnWave(game);
    } else {
      game.cleared = true;
      const venueComplete = game.wave === ARENAS[game.arena].waves.length - 1;
      if (venueComplete) completePerformanceVenue(game);
      emit(game, 'clear', { text: venueComplete ? 'ENCORE! MOVE RIGHT >>' : 'AREA CLEAR / NEXT DOOR >>' });
      if (venueComplete && game.arena === ARENAS.length - 1) {
        game.status = 'won';
        game.guest = null;
        awardScore(game, players.reduce((sum, member) => sum + Math.ceil(member.hp), 0) * 10, true);
        emit(game, 'won');
      }
    }
  }
  if (game.cleared && game.status === 'playing' && players.every((member) => member.hp > 0 && member.x > (game.arena + 1) * ARENA_WIDTH - 115)) {
    const nextArea = game.wave < ARENAS[game.arena].waves.length - 1;
    if (nextArea) game.wave++;
    else { game.arena++; game.wave = 0; }
    game.cleared = false;
    game.pickups = [];
    game.defeated = [];
    game.guest = null;
    if (nextArea) {
      const firstUsed = game.assists.indexOf(false);
      if (firstUsed >= 0) game.assists[firstUsed] = true;
    } else game.assists.fill(true);
    game.assistCooldown = 0;
    for (const member of players) {
      member.hp = Math.min(member.maxHp, member.hp + (nextArea ? 18 : 30));
      member.x = game.arena * ARENA_WIDTH + 150 + member.slot * 50;
      member.action = null; member.cooldown = 0; member.vx = 0; member.dodge = 0; member.jump = 0;
      member.reviveProgress = 0;
    }
    spawnWave(game);
  }
}
