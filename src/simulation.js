import { ARENAS, ARENA_WIDTH, BELT, ENEMIES, HEROES, ASSISTS, clamp } from './config.js';

export function createGame(heroId = 'denim') {
  const hero = HEROES.find((entry) => entry.id === heroId);
  if (!hero) throw new Error(`Unknown hero: ${heroId}`);
  const game = {
    status: 'playing', arena: 0, wave: 0, cleared: false, enemies: [], pickups: [],
    score: 0, streak: 0, streakTime: 0, kills: 0, time: 0, events: [], nextId: 1,
    assists: ASSISTS.map(() => true), assistCooldown: 0,
    player: { ...hero, hp: hero.maxHp, x: 240, y: 515, facing: 1, cooldown: 0,
      invulnerable: 0, stun: 0, vx: 0, vy: 0, jump: 0, dodge: 0,
      dodgeCooldown: 0, combo: 0, comboTime: 0, hype: 35, pose: '', poseTime: 0, overdrive: 0, moving: false },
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
      windupLeft: 0, attackX: 0, attackY: 0, attackFacing: -1, flash: 0 };
  });
  emit(game, 'wave', { text: `${ARENAS[game.arena].name} / WAVE ${game.wave + 1}` });
}

function keepInArena(game, actor) {
  const start = game.arena * ARENA_WIDTH;
  actor.x = clamp(actor.x, start + 65, start + ARENA_WIDTH - 65);
  actor.y = clamp(actor.y, BELT.top + 10, BELT.bottom);
}

function hitEnemy(game, enemy, damage, direction, force) {
  enemy.hp -= damage;
  enemy.stun = 0.4;
  enemy.windupLeft = 0;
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
    game.score += enemy.kind === 'boss' ? 1200 : 150;
    game.player.hype = Math.min(100, game.player.hype + 12);
    emit(game, 'ko', { x: enemy.x, y: enemy.y - 70 });
    if (game.kills % 3 === 0) game.pickups.push({ x: enemy.x, y: enemy.y, age: 0 });
  }
}

export function attack(game, kind) {
  const player = game.player;
  if (game.status !== 'playing' || player.cooldown > 0 || player.stun > 0 || player.dodge > 0) return false;
  if (kind === 'special' && player.hype < 100) return false;
  const special = kind === 'special';
  const heavy = kind === 'heavy';
  player.combo = kind === 'light' ? (player.comboTime > 0 ? player.combo % 3 + 1 : 1) : 0;
  player.comboTime = 0.8;
  const finisher = player.combo === 3;
  const damage = Math.round((special ? 60 : heavy ? 34 : finisher ? 28 : 16) * player.power + (player.jump > 0 ? 8 : 0));
  const reach = special ? 255 : heavy ? 135 : finisher ? 120 : 105;
  const lane = special ? 145 : heavy ? 58 : 44;
  player.cooldown = (special ? 0.7 : heavy ? 0.58 : 0.24) * (player.overdrive > 0 ? 0.6 : 1);
  player.pose = special ? 'special' : heavy ? 'heavy' : 'light';
  player.poseTime = special ? 0.55 : 0.21;
  if (special) {
    player.hype = 0;
    player.invulnerable = 0.8;
    emit(game, 'special', { x: player.x, y: player.y, text: player.special });
  } else emit(game, 'swing', { heavy });
  for (const enemy of game.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - player.x;
    if (Math.abs(dx) <= reach && Math.abs(enemy.y - player.y) <= lane &&
        (special || dx * player.facing >= -16)) {
      hitEnemy(game, enemy, damage, special ? (dx >= 0 ? 1 : -1) : player.facing,
        special ? 800 : heavy || finisher ? 430 : 150);
    }
  }
  return true;
}

export function summonAssist(game, index) {
  if (!Number.isInteger(index) || index < 0 || index >= ASSISTS.length) throw new RangeError('Unknown assist.');
  if (game.status !== 'playing' || game.assistCooldown > 0 || !game.assists[index]) return false;
  const player = game.player;
  game.assists[index] = false;
  game.assistCooldown = 5;
  if (index === 1) player.invulnerable = Math.max(player.invulnerable, 5);
  if (index === 3) player.overdrive = 6;
  for (const enemy of game.enemies) {
    if (enemy.hp <= 0) continue;
    const dx = enemy.x - player.x, dy = Math.abs(enemy.y - player.y);
    if (index === 0 && dx * player.facing >= -16 && Math.abs(dx) < 720 && dy < 75) {
      hitEnemy(game, enemy, 95, player.facing, 500);
    } else if (index === 2 && Math.abs(dx) < 370 && dy < 160) {
      hitEnemy(game, enemy, 20, dx >= 0 ? 1 : -1, 200);
      enemy.stun = 3;
    } else if (index === 4) {
      hitEnemy(game, enemy, 42, dx >= 0 ? 1 : -1, 400);
    }
  }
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
  player.vx = (player.x >= enemy.attackX ? 1 : -1) * 210;
  game.streak = 0;
  game.streakTime = 0;
  emit(game, 'hurt', { x: player.x, y: player.y - 70 });
  if (player.hp === 0) {
    game.status = 'lost';
    emit(game, 'lost');
  }
}

function updateEnemy(game, enemy, dt) {
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);
  enemy.stun = Math.max(0, enemy.stun - dt);
  enemy.flash = Math.max(0, enemy.flash - dt);
  enemy.x += enemy.vx * dt;
  enemy.vx *= Math.exp(-7 * dt);
  keepInArena(game, enemy);
  if (enemy.stun > 0 || enemy.hp <= 0) return;
  const player = game.player;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  if (enemy.windupLeft > 0) {
    enemy.windupLeft = Math.max(0, enemy.windupLeft - dt);
    if (enemy.windupLeft === 0) {
      const hit = enemy.kind === 'boss'
        ? Math.hypot((player.x - enemy.attackX) / 1.2, (player.y - enemy.attackY) * 1.4) < 160
        : (player.x - enemy.attackX) * enemy.attackFacing >= -15 &&
          (player.x - enemy.attackX) * enemy.attackFacing < 100 && Math.abs(player.y - enemy.attackY) < 40;
      emit(game, 'enemy-swing', { x: enemy.attackX, y: enemy.attackY, boss: enemy.kind === 'boss' });
      if (hit) damagePlayer(game, enemy);
      enemy.cooldown = enemy.kind === 'rusher' ? 0.9 : 1.35;
    }
    return;
  }
  enemy.facing = dx >= 0 ? 1 : -1;
  const reach = enemy.kind === 'boss' ? 155 : 77;
  if (Math.abs(dx) < reach && Math.abs(dy) < (enemy.kind === 'boss' ? 100 : 30)) {
    if (enemy.cooldown === 0) {
      enemy.windupLeft = enemy.windup;
      enemy.attackX = enemy.x;
      enemy.attackY = enemy.y;
      enemy.attackFacing = enemy.facing;
    }
  } else {
    const length = Math.hypot(dx, dy * 1.4) || 1;
    enemy.x += dx / length * enemy.speed * dt;
    enemy.y += dy / length * enemy.speed * dt;
  }
}

export function step(game, input, dt) {
  if (!Number.isFinite(dt) || dt < 0 || dt > 0.1) throw new RangeError('Simulation delta must be between 0 and 0.1 seconds.');
  if (game.status !== 'playing') return;
  game.time += dt;
  game.assistCooldown = Math.max(0, game.assistCooldown - dt);
  const player = game.player;
  const jumpPressed = Boolean(input.jump) && !player.jumpHeld;
  player.jumpHeld = Boolean(input.jump);
  for (const key of ['cooldown', 'invulnerable', 'stun', 'comboTime', 'poseTime', 'dodgeCooldown', 'jump', 'overdrive']) {
    player[key] = Math.max(0, player[key] - dt);
  }
  game.streakTime = Math.max(0, game.streakTime - dt);
  if (!game.streakTime) game.streak = 0;
  const moveX = Number(Boolean(input.right)) - Number(Boolean(input.left));
  const moveY = Number(Boolean(input.down)) - Number(Boolean(input.up));
  const length = Math.hypot(moveX, moveY) || 1;
  player.moving = Boolean(moveX || moveY);
  for (let i = 0; i < ASSISTS.length; i++) {
    if (input[`assist${i + 1}`]) { summonAssist(game, i); break; }
  }
  if (player.dodge > 0) {
    player.dodge = Math.max(0, player.dodge - dt);
    player.x += player.dodgeX * 690 * dt;
    player.y += player.dodgeY * 430 * dt;
  } else if (player.stun === 0) {
    if (moveX) player.facing = Math.sign(moveX);
    const speed = (player.poseTime > 0 ? 0.45 : 1) * (player.overdrive > 0 ? 1.55 : 1);
    player.x += moveX / length * player.speed * speed * dt;
    player.y += moveY / length * player.speed * 0.7 * speed * dt;
    if (input.dodge && player.dodgeCooldown === 0) {
      player.dodge = 0.24;
      player.dodgeCooldown = 0.95;
      player.dodgeX = moveX || (!moveY ? player.facing : 0);
      player.dodgeY = moveY;
      const dodgeLength = Math.hypot(player.dodgeX, player.dodgeY);
      player.dodgeX /= dodgeLength;
      player.dodgeY /= dodgeLength;
      player.invulnerable = 0.34;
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
  for (const enemy of game.enemies) {
    updateEnemy(game, enemy, dt);
    if (game.status !== 'playing') return;
  }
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
    if (game.wave + 1 < ARENAS[game.arena].waves.length) {
      game.wave++;
      spawnWave(game);
    } else {
      game.cleared = true;
      emit(game, 'clear', { text: 'ENCORE! MOVE RIGHT >>' });
      if (game.arena === ARENAS.length - 1) {
        game.status = 'won';
        game.score += Math.ceil(player.hp) * 10;
        emit(game, 'won');
      }
    }
  }
  if (game.cleared && game.status === 'playing' && player.x > (game.arena + 1) * ARENA_WIDTH - 115) {
    game.arena++;
    game.wave = 0;
    game.cleared = false;
    game.pickups = [];
    game.assists.fill(true);
    game.assistCooldown = 0;
    player.hp = Math.min(player.maxHp, player.hp + 30);
    player.x = game.arena * ARENA_WIDTH + 150;
    spawnWave(game);
  }
}
