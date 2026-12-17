import { ARENAS, ARENA_WIDTH, BELT, ENEMIES, HEROES, ASSISTS, WAVES_PER_AREA, areaIndex, clamp } from './config.js';
import { MOVES } from './animation.js';
import { createGuest, advanceGuest } from './assists.js';

export function createGame(heroId = 'denim') {
  const hero = HEROES.find((entry) => entry.id === heroId);
  if (!hero) throw new Error(`Unknown hero: ${heroId}`);
  const game = {
    status: 'playing', arena: 0, wave: 0, cleared: false, enemies: [], defeated: [], pickups: [],
    score: 0, streak: 0, streakTime: 0, kills: 0, time: 0, events: [], nextId: 1,
    assists: ASSISTS.map(() => true), assistCooldown: 0, guest: null,
    player: { ...hero, hp: hero.maxHp, x: 240, y: 515, facing: 1, cooldown: 0,
      invulnerable: 0, stun: 0, vx: 0, vy: 0, jump: 0, dodge: 0,
      dodgeCooldown: 0, combo: 0, comboTime: 0, hype: 35, action: null, overdrive: 0,
      moving: false, walkPhase: 0, landing: 0 },
  };
  spawnWave(game);
  return game;
}

function emit(game, type, data = {}) {
  if (game.events.length < 100) game.events.push({ type, ...data });
}

function spawnWave(game) {
  const start = game.arena * ARENA_WIDTH;
  game.enemies = ARENAS[game.arena].waves[game.wave].map((kind, index) => {
    const tuning = ENEMIES[kind];
    return { ...tuning, kind, genre: ARENAS[game.arena].genre, id: game.nextId++, maxHp: tuning.hp,
      x: start + 650 + index * 155, y: 425 + (index * 67) % 190,
      facing: -1, cooldown: 1 + index * 0.3, stun: 0, vx: 0, vy: 0,
      windupLeft: 0, attackX: 0, attackY: 0, attackFacing: -1, flash: 0,
      recovery: 0, moving: false, walkPhase: 0, phase: 1, attackCount: 0, pattern: kind === 'boss' || kind === 'miniboss' ? 'radial' : 'jab',
      guardBroken: 0, counter: 0, dashLeft: 0, dashX: 0, dashY: 0 };
  });
  emit(game, 'wave', { text: `${ARENAS[game.arena].areas[areaIndex(game)].name} / SET ${game.wave % WAVES_PER_AREA + 1}` });
}

function keepInArena(game, actor) {
  const start = game.arena * ARENA_WIDTH;
  actor.x = clamp(actor.x, start + 65, start + ARENA_WIDTH - 65);
  actor.y = clamp(actor.y, BELT.top + 10, BELT.bottom);
}

function hitEnemy(game, enemy, damage, direction, force) {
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
  game.score += Math.round(damage * Math.min(5, 1 + Math.floor(game.streak / 6)));
  game.player.hype = Math.min(100, game.player.hype + 11);
  emit(game, 'hit', { x: enemy.x, y: enemy.y - 65, damage, heavy: force > 300 });
  if (enemy.hp <= 0) {
    game.kills++;
    if (game.defeated.length < 10) game.defeated.push({ ...enemy, dead: true, deathTime: 0,
      stun: 0, windupLeft: 0, recovery: 0, vx: direction * Math.min(force, 320) });
    game.score += enemy.kind === 'boss' ? 1200 : 150;
    game.player.hype = Math.min(100, game.player.hype + 12);
    emit(game, 'ko', { x: enemy.x, y: enemy.y - 70 });
    if (game.kills % 3 === 0) game.pickups.push({ x: enemy.x, y: enemy.y, age: 0 });
  }
}

export function attack(game, kind) {
  if (!['light', 'heavy', 'special'].includes(kind)) throw new TypeError(`Unknown attack: ${kind}`);
  const player = game.player;
  if (game.status !== 'playing' || player.cooldown > 0 || player.stun > 0 || player.dodge > 0) return false;
  if (kind === 'special' && player.hype < 100) return false;
  const special = kind === 'special';
  const heavy = kind === 'heavy';
  player.combo = kind === 'light' ? (player.comboTime > 0 ? player.combo % 3 + 1 : 1) : 0;
  player.comboTime = 0.8;
  const move = special ? 'special' : heavy ? 'heavy' : ['jab', 'cross', 'kick'][player.combo - 1];
  const tuning = MOVES[move];
  const speed = player.overdrive > 0 ? 0.6 : 1;
  player.cooldown = tuning.duration * speed;
  player.action = { move, elapsed: 0, duration: tuning.duration * speed, activeAt: tuning.activeAt * speed,
    resolved: false, facing: player.facing, damage: Math.round(tuning.damage * player.power + (player.jump > 0 ? 8 : 0)) };
  if (special) {
    player.hype = 0;
    player.invulnerable = Math.max(player.invulnerable, 0.8);
  }
  return true;
}

function updateAttack(game, dt) {
  const player = game.player, action = player.action;
  if (!action) return;
  action.elapsed = Math.min(action.duration, action.elapsed + dt);
  if (!action.resolved && action.elapsed + 1e-9 >= action.activeAt) {
    action.resolved = true;
    const tuning = MOVES[action.move];
    const special = action.move === 'special';
    emit(game, special ? 'special' : 'swing', { x: player.x, y: player.y, text: player.special,
      heavy: action.move === 'heavy', move: action.move });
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
          emit(game, 'block', { x: enemy.x, y: enemy.y - 90, text: 'GUARD / USE HEAVY' });
          continue;
        }
        if (enemy.kind === 'guard' && (special || action.move === 'heavy')) enemy.guardBroken = 2.4;
        hitEnemy(game, enemy, action.damage, special ? (dx >= 0 ? 1 : -1) : action.facing, tuning.force);
      }
    }
  }
  if (action.elapsed + 1e-9 >= action.duration) player.action = null;
}

export function summonAssist(game, index) {
  if (!Number.isInteger(index) || index < 0 || index >= ASSISTS.length) throw new RangeError('Unknown assist.');
  if (game.status !== 'playing' || game.assistCooldown > 0 || game.guest || !game.assists[index]) return false;
  const player = game.player;
  game.assists[index] = false;
  game.assistCooldown = 5;
  if (index === 1) player.invulnerable = Math.max(player.invulnerable, 5);
  if (index === 3) player.overdrive = 6;
  game.guest = createGuest(game, index);
  emit(game, 'assist', { index, x: player.x, y: player.y, facing: player.facing,
    text: `${ASSISTS[index].name.toUpperCase()} / ${ASSISTS[index].ability}` });
  return true;
}

function damagePlayer(game, enemy) {
  const player = game.player;
  if (player.invulnerable > 0 || player.jump > 0.14 && player.jump < 0.58) return;
  player.hp = Math.max(0, player.hp - enemy.damage);
  player.invulnerable = 0.85;
  player.stun = 0.2;
  player.hurtDuration = 0.2;
  player.action = null;
  player.vx = (player.x >= enemy.attackX ? 1 : -1) * 210;
  game.streak = 0;
  game.streakTime = 0;
  emit(game, 'hurt', { x: player.x, y: player.y - 70 });
  if (player.hp === 0) {
    player.dead = true;
    player.deathTime = 0;
    game.status = 'lost';
    emit(game, 'lost');
  }
}

function updateEnemy(game, enemy, dt) {
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  enemy.stun = Math.max(0, enemy.stun - dt);
  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.recovery = Math.max(0, enemy.recovery - dt);
  enemy.guardBroken = Math.max(0, (enemy.guardBroken || 0) - dt);
  enemy.counter = Math.max(0, (enemy.counter || 0) - dt);
  const leader = enemy.kind === 'boss' || enemy.kind === 'miniboss';
  enemy.phase = leader ? (enemy.hp / enemy.maxHp < 0.35 ? 3 : enemy.hp / enemy.maxHp < 0.68 ? 2 : 1) : 1;
  enemy.x += enemy.vx * dt;
  enemy.vx *= Math.exp(-7 * dt);
  keepInArena(game, enemy);
  if (enemy.stun > 0 || enemy.hp <= 0 || enemy.recovery > 0) return;
  const player = game.player;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  if (enemy.dashLeft > 0) {
    enemy.dashLeft = Math.max(0, enemy.dashLeft - dt);
    enemy.x += enemy.dashX * dt;
    enemy.y += enemy.dashY * dt;
    keepInArena(game, enemy);
    if ((player.x - enemy.x) * enemy.attackFacing >= -15 &&
        Math.abs(player.x - enemy.x) < 70 && Math.abs(player.y - enemy.y) < 42) damagePlayer(game, enemy);
    if (!enemy.dashLeft) { enemy.recovery = 0.55; enemy.cooldown = 1.3; }
    return;
  }
  if (enemy.windupLeft > 0) {
    enemy.windupLeft = Math.max(0, enemy.windupLeft - dt);
    if (enemy.windupLeft === 0) {
      const radial = leader && (enemy.pattern === 'radial' || enemy.pattern === 'pulse');
      const hit = radial
        ? Math.hypot((player.x - enemy.attackX) / 1.2, (player.y - enemy.attackY) * 1.4) < (enemy.pattern === 'pulse' ? 210 : 160)
        : (player.x - enemy.attackX) * enemy.attackFacing >= -15 &&
          (player.x - enemy.attackX) * enemy.attackFacing < (enemy.pattern === 'sweep' ? 230 : 100) &&
          Math.abs(player.y - enemy.attackY) < (enemy.pattern === 'sweep' ? 85 : 40);
      emit(game, 'enemy-swing', { x: enemy.attackX, y: enemy.attackY, boss: enemy.kind === 'boss' });
      if (enemy.pattern === 'charge') {
        enemy.dashLeft = 0.38;
        enemy.dashX = enemy.attackFacing * (leader ? 760 : 580);
        enemy.dashY = 0;
      } else {
        enemy.recovery = leader ? 0.65 : 0.3;
        if (hit) damagePlayer(game, enemy);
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
    }
  } else {
    let targetY = player.y;
    if (enemy.kind === 'flanker' && Math.abs(dx) > 160) {
      targetY = clamp(player.y + (enemy.id % 2 ? 110 : -110), BELT.top + 10, BELT.bottom);
    }
    const retreat = enemy.kind === 'guard' && enemy.genre === 'SYNTH-POP' && enemy.cooldown > 0.7 && Math.abs(dx) < 135;
    const mx = retreat ? -dx : dx, my = targetY - enemy.y;
    const length = Math.hypot(mx, my * 1.4) || 1;
    enemy.x += mx / length * enemy.speed * dt;
    enemy.y += my / length * enemy.speed * dt;
  }
}

export function step(game, input, dt) {
  if (!Number.isFinite(dt) || dt < 0 || dt > 0.1) throw new RangeError('Simulation delta must be between 0 and 0.1 seconds.');
  if (game.status !== 'playing') return;
  game.time += dt;
  game.assistCooldown = Math.max(0, game.assistCooldown - dt);
  const player = game.player;
  const previousX = player.x, previousY = player.y;
  const previousJump = player.jump;
  const jumpPressed = Boolean(input.jump) && !player.jumpHeld;
  player.jumpHeld = Boolean(input.jump);
  for (const key of ['cooldown', 'invulnerable', 'stun', 'comboTime', 'dodgeCooldown', 'jump', 'overdrive', 'landing']) {
    player[key] = Math.max(0, player[key] - dt);
  }
  if (previousJump > 0 && player.jump === 0) {
    player.landing = 0.12;
    emit(game, 'land', { x: player.x, y: player.y });
  }
  game.streakTime = Math.max(0, game.streakTime - dt);
  if (!game.streakTime) game.streak = 0;
  const moveX = Number(Boolean(input.right)) - Number(Boolean(input.left));
  const moveY = Number(Boolean(input.down)) - Number(Boolean(input.up));
  const length = Math.hypot(moveX, moveY) || 1;
  for (let i = 0; i < ASSISTS.length; i++) {
    if (input[`assist${i + 1}`]) { summonAssist(game, i); break; }
  }
  if (player.dodge > 0) {
    player.dodge = Math.max(0, player.dodge - dt);
    player.x += player.dodgeX * 690 * dt;
    player.y += player.dodgeY * 430 * dt;
  } else if (player.stun === 0) {
    if (moveX && !player.action) player.facing = Math.sign(moveX);
    const speed = (player.action ? 0.45 : 1) * (player.overdrive > 0 ? 1.55 : 1);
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
      emit(game, 'dodge', { x: player.x, y: player.y });
    }
    if (jumpPressed && player.jump === 0) {
      player.jump = 0.7;
      emit(game, 'jump');
    }
    if (input.special) attack(game, 'special');
    else if (input.heavy) attack(game, 'heavy');
    else if (input.light) attack(game, 'light');
  }
  player.x += player.vx * dt;
  player.vx *= Math.exp(-9 * dt);
  keepInArena(game, player);
  player.moving = player.stun === 0 && player.dodge === 0 &&
    Math.hypot(player.x - previousX, player.y - previousY) > 0.01;
  if (player.moving) player.walkPhase = (player.walkPhase + Math.hypot(player.x - previousX, player.y - previousY) / 22) % (Math.PI * 2);
  updateAttack(game, dt);
  advanceGuest(game, dt, (enemy, contact, guest) => {
    hitEnemy(game, enemy, contact.damage, guest.facing, contact.force);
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
  for (const pickup of game.pickups) {
    pickup.age += dt;
    if (Math.abs(pickup.x - player.x) < 42 && Math.abs(pickup.y - player.y) < 32 && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 28);
      pickup.collected = true;
      emit(game, 'pickup', { x: pickup.x, y: pickup.y });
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
      emit(game, 'clear', { text: venueComplete ? 'ENCORE! MOVE RIGHT >>' : 'AREA CLEAR / NEXT DOOR >>' });
      if (venueComplete && game.arena === ARENAS.length - 1) {
        game.status = 'won';
        game.guest = null;
        game.score += Math.ceil(player.hp) * 10;
        emit(game, 'won');
      }
    }
  }
  if (game.cleared && game.status === 'playing' && player.x > (game.arena + 1) * ARENA_WIDTH - 115) {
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
    player.hp = Math.min(player.maxHp, player.hp + (nextArea ? 18 : 30));
    player.x = game.arena * ARENA_WIDTH + 150;
    player.action = null;
    player.cooldown = 0;
    player.vx = 0;
    player.dodge = 0;
    player.jump = 0;
    spawnWave(game);
  }
}
